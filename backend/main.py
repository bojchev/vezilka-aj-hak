"""Глас uses LiteLLM for transcription and OmniVoice for reading."""

from __future__ import annotations

import io
import math
import wave
from typing import List, Literal

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import gateway

TARGET_SAMPLE_RATE = 16000

app = FastAPI(
    title="Глас API",
    description="Backend сервис за персонализирано препознавање македонски говор (vezilka-moonshine-base-mk + акустично совпаѓање)",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def _decode_wav_to_16k_mono(raw_bytes: bytes) -> np.ndarray:
    """Decodes a PCM WAV file in memory to a 16 kHz mono float32 waveform."""
    try:
        with wave.open(io.BytesIO(raw_bytes), "rb") as wf:
            n_channels = wf.getnchannels()
            sampwidth = wf.getsampwidth()
            framerate = wf.getframerate()
            n_frames = wf.getnframes()
            pcm_bytes = wf.readframes(n_frames)
    except (wave.Error, EOFError, ValueError) as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Невалиден WAV аудио формат ({exc}). Испратете 16-bit PCM WAV.",
        ) from exc

    if not framerate or n_frames > 30 * framerate or len(pcm_bytes) != n_frames * n_channels * sampwidth:
        raise HTTPException(400, "Невалидна или предолга снимка.")
    if sampwidth == 2:
        audio = np.frombuffer(pcm_bytes, dtype=np.int16).astype(np.float32) / 32768.0
    elif sampwidth == 4:
        audio = np.frombuffer(pcm_bytes, dtype=np.int32).astype(np.float32) / 2147483648.0
    elif sampwidth == 1:
        audio = (np.frombuffer(pcm_bytes, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
    else:
        raise HTTPException(status_code=400, detail="Неподдржана ширина на аудио примерок.")

    if n_channels > 1:
        audio = audio.reshape(-1, n_channels).mean(axis=1)

    if len(audio) == 0:
        raise HTTPException(status_code=400, detail="Аудио снимката е празна.")

    if framerate != TARGET_SAMPLE_RATE:
        duration_sec = len(audio) / float(framerate)
        target_len = max(1, int(round(duration_sec * TARGET_SAMPLE_RATE)))
        old_idx = np.linspace(0.0, len(audio) - 1, num=len(audio), dtype=np.float64)
        new_idx = np.linspace(0.0, len(audio) - 1, num=target_len, dtype=np.float64)
        audio = np.interp(new_idx, old_idx, audio).astype(np.float32)

    return audio


class AcousticTemplate(BaseModel):
    phraseId: str
    phraseText: str
    frames: List[List[float]]


class AcousticMatchRequest(BaseModel):
    queryFrames: List[List[float]]
    templates: List[AcousticTemplate]


class AcousticCandidate(BaseModel):
    phraseId: str
    phraseText: str
    distance: float


class AcousticMatchResponse(BaseModel):
    engine: str
    candidates: List[AcousticCandidate]


def _cosine_distance(a: np.ndarray, b: np.ndarray) -> float:
    na = float(np.linalg.norm(a))
    nb = float(np.linalg.norm(b))
    if na < 1e-8 or nb < 1e-8:
        return 1.0
    sim = float(np.dot(a, b) / (na * nb))
    return max(0.0, 1.0 - sim)


def _dtw_distance(seq_a: np.ndarray, seq_b: np.ndarray) -> float:
    n, m = len(seq_a), len(seq_b)
    if n == 0 or m == 0:
        return math.inf

    dp = np.full((n + 1, m + 1), math.inf, dtype=np.float64)
    dp[0, 0] = 0.0

    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost = _cosine_distance(seq_a[i - 1], seq_b[j - 1])
            dp[i, j] = cost + min(dp[i - 1, j], dp[i, j - 1], dp[i - 1, j - 1])

    return float(dp[n, m] / (n + m))


@app.middleware("http")
async def private_responses(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/health")
@app.get("/api/health")
def health() -> dict:
    configured = bool(gateway.KEY)
    return {
        "status": "ok" if configured else "unconfigured",
        "service": "glas-backend",
        "gateway": configured,
        "provider": "vezilka",
        "moonshineAvailable": configured,
        "moonshineModel": gateway.STT,
        "voice": gateway.TTS,
        "ttsProvider": "vezilka",
        "message": ("Клучот за VEZILKA LiteLLM е поставен." if configured
                    else "Недостига API клуч за VEZILKA LiteLLM."),
    }


def require_gateway():
    if not gateway.KEY:
        raise HTTPException(503, "Недостига API клуч за VEZILKA LiteLLM.")


@app.post("/api/acoustic-match", response_model=AcousticMatchResponse)
def acoustic_match(payload: AcousticMatchRequest) -> AcousticMatchResponse:
    if not payload.queryFrames or not payload.templates:
        return AcousticMatchResponse(engine="backend-dtw", candidates=[])

    query = np.array(payload.queryFrames, dtype=np.float64)
    best_by_phrase: dict[str, AcousticCandidate] = {}

    for tpl in payload.templates:
        if not tpl.frames:
            continue
        ref = np.array(tpl.frames, dtype=np.float64)
        dist = _dtw_distance(query, ref)
        existing = best_by_phrase.get(tpl.phraseId)
        if existing is None or dist < existing.distance:
            best_by_phrase[tpl.phraseId] = AcousticCandidate(
                phraseId=tpl.phraseId,
                phraseText=tpl.phraseText,
                distance=round(dist, 4),
            )

    sorted_candidates = sorted(best_by_phrase.values(), key=lambda c: c.distance)
    return AcousticMatchResponse(engine="backend-dtw", candidates=sorted_candidates[:4])


def prepare(samples: np.ndarray):
    """20 ms energy gate with 100 ms of context on each side."""
    frames = np.pad(samples, (0, -len(samples) % 320)).reshape(-1, 320)
    energy = np.sqrt(np.mean(frames ** 2, axis=1))
    peak = energy.max()
    active = np.flatnonzero(energy >= max(.003, peak * .08))
    if peak < .008 or len(active) < 5:
        return None, "quiet"
    if len(energy) > 40 and np.percentile(energy, 10) > peak * .65:
        return None, "noise"
    clip = samples[max(0, active[0] - 5) * 320:(active[-1] + 6) * 320]
    return clip * (.9 / np.max(np.abs(clip))), None


def split_on_pauses(clip: np.ndarray) -> list[np.ndarray]:
    """Split only on clear pauses (at least 240 ms). Skip uncertain boundaries."""
    frames = np.pad(clip, (0, -len(clip) % 320)).reshape(-1, 320)
    energy = np.sqrt(np.mean(frames ** 2, axis=1))
    active = np.flatnonzero(energy >= max(.003, energy.max() * .05))
    gaps = np.flatnonzero(np.diff(active) > 12)
    if not 1 <= len(gaps) < 12:
        return []
    cuts = (active[gaps] + active[gaps + 1]) // 2 * 320
    parts = [prepare(chunk)[0] for chunk in np.split(clip, cuts)]
    return [] if any(piece is None for piece in parts) else parts


def analyze(raw: bytes, transcribe: bool = True):
    samples = _decode_wav_to_16k_mono(raw)
    clip, reason = prepare(samples)
    result = dict(model=gateway.STT, language="mk", transcript=None, confidence=None,
                  duration_ms=round(len(samples) / 16), speech_detected=clip is not None,
                  too_quiet=reason == "quiet", reason=reason)
    if clip is None or not transcribe:
        return result
    require_gateway()
    text = gateway.transcribe(raw)
    if text is None:
        raise HTTPException(502, "Препознавањето преку LiteLLM е недостапно. Обиди се повторно.")
    result.update(transcript=text, provider="vezilka")
    return result


@app.post("/api/recognize")
def recognize_speech(audio: UploadFile = File(...), transcribe: bool = Form(True),
                     segments: bool = Form(False)):
    if segments:
        raise HTTPException(410, "Локалното кодирање на сегменти е отстрането.")
    raw = audio.file.read(4_000_001)
    if len(raw) > 4_000_000:
        raise HTTPException(413, "Предолга снимка.")
    return analyze(raw, transcribe)


class Utterance(BaseModel):
    text: str = Field(min_length=1, max_length=180, pattern=r"^[А-Яа-яЃѓЅѕЈјЉљЊњЌќЏџѐЀѝЍ0-9 .,!?„“'–—:()/-]+$")
    remote: bool = True
    speed: Literal["slow", "normal", "fast"] = "normal"


@app.post("/tts")
@app.post("/api/tts")
def read_aloud(request: Utterance):
    if not any(char.isalnum() for char in request.text):
        raise HTTPException(422, "Внеси текст.")
    if not request.remote:
        raise HTTPException(409, "За OmniVoice е потребна дозвола за испраќање текст.")
    require_gateway()
    speed = {"slow": .8, "normal": 1., "fast": 1.2}[request.speed]
    audio = gateway.speak(request.text.strip(), speed)
    if audio is None:
        raise HTTPException(502, "OmniVoice преку LiteLLM е недостапен. Обиди се повторно.")
    return Response(audio, media_type="audio/wav", headers={"X-Glas-Provider": "vezilka"})


class Composition(BaseModel):
    situation: Literal["doctor", "pharmacy", "shop", "home", "learned"]
    words: list[str] = Field(min_length=1, max_length=8)
    address: Literal["formal", "informal"] = Field(default="formal", alias="register")
    approved: list[str] = Field(default_factory=list, max_length=3)


@app.post("/compose")
@app.post("/api/compose")
def compose(payload: Composition):
    """Only LiteLLM can rank the approved choices."""
    if any(not word.strip() or len(word) > 48 for word in payload.words):
        raise HTTPException(422, "Невалидни зборови.")
    choices = [s for s in payload.approved if 0 < len(s.split()) <= 12 and len(s) <= 180]
    if not choices:
        choices = ["Сакам да кажам „" + ", ".join(payload.words) + "“."]
    if len(choices) == 1 or not gateway.QWEN:
        return {"source": "template", "sentences": choices}
    require_gateway()
    prompt = ("Rank the supplied approved Macedonian expressions for this intent. "
              "Return only a JSON array of zero-based indices, best first. " + payload.model_dump_json())
    order = gateway.rank(prompt)
    if (isinstance(order, list) and all(type(i) is int for i in order)
            and sorted(order) == list(range(len(choices)))):
        return {"source": "model", "sentences": [choices[i] for i in order]}
    return {"source": "template", "sentences": choices}
