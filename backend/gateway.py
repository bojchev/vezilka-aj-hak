"""VEZILKA's OpenAI-compatible LiteLLM gateway. The only inference provider."""
import json
import os
import threading
from pathlib import Path

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))
BASE = "https://litellm.vezilka.ai/v1"
KEY = os.getenv("VEZILKA_API_KEY") or os.getenv("LITELLM_API_KEY")
QWEN = os.getenv("QWEN_MODEL")
STT = "moonshine-base"
TTS = "omnivoice"
_locks = {model: threading.Lock() for model in (STT, TTS, QWEN)}


def _call(model, path, timeout, **kwargs):
    if not KEY or not model or not _locks[model].acquire(timeout=.25):
        return None
    try:
        response = httpx.post(BASE + path, headers={"Authorization": f"Bearer {KEY}"},
                              timeout=timeout, **kwargs)
        return response.raise_for_status()
    except httpx.HTTPError:
        return None
    finally:
        _locks[model].release()


def transcribe(wav: bytes):
    response = _call(STT, "/audio/transcriptions", 15, data={"model": STT},
                     files={"file": ("clip.wav", wav, "audio/wav")})
    if response is not None:
        try:
            text = response.json()["text"]
            if isinstance(text, str):
                return text.strip()
        except (ValueError, KeyError, TypeError):
            pass
    return None


def speak(text: str):
    response = _call(TTS, "/audio/speech", 30, json={
        "model": TTS, "voice": os.getenv("OMNIVOICE_VOICE", ""),
        "input": text, "response_format": "wav",
    })
    if response is not None:
        data = response.content
        if len(data) > 44 and data[:4] == b"RIFF" and data[8:12] == b"WAVE":
            return data
    return None


def rank(prompt: str):
    response = _call(QWEN, "/chat/completions", 1.8, json={
        "model": QWEN, "messages": [{"role": "user", "content": prompt}],
        "temperature": 0, "max_tokens": 80, "chat_template_kwargs": {"enable_thinking": False},
    })
    if response is not None:
        try:
            return json.loads(response.json()["choices"][0]["message"]["content"])
        except (ValueError, IndexError, KeyError, TypeError):
            pass
    return None


if __name__ == "__main__":
    if not KEY:
        raise SystemExit("No VEZILKA_API_KEY in backend/.env")
    try:
        result = httpx.get(BASE + "/models", headers={"Authorization": f"Bearer {KEY}"}, timeout=10)
        names = {row["id"] for row in result.raise_for_status().json()["data"]}
        print("Assigned models:", sorted(n for n in names if n in (STT, TTS) or n.startswith("qwen4-")))
    except (ValueError, KeyError, TypeError, httpx.HTTPError):
        raise SystemExit("Model list unavailable. Check the team key and network.") from None
    # Public synthetic test phrase only. Never read a user recording.
    sample = speak("Сакам вода.")
    print("Speech output:", "WAV received" if sample else "unavailable")
    if sample:
        print("Transcript:", transcribe(sample))
