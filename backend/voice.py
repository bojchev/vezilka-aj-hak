"""Local, reference-free Macedonian OmniVoice synthesis."""
import io
import os
import re
import threading
from functools import lru_cache

VOICE = "k2-fsa/OmniVoice"
lock = threading.Lock()


@lru_cache(maxsize=1)
def load_voice():
    import torch
    from omnivoice import OmniVoice

    device = os.getenv("GLAS_DEVICE") or ("cuda" if torch.cuda.is_available() else
                                         "mps" if torch.backends.mps.is_available() else "cpu")
    return OmniVoice.from_pretrained(
        VOICE, device_map=device, dtype=torch.float32 if device == "cpu" else torch.float16
    ).eval()


def synthesize(text: str, speed=1.0, seed=42) -> bytes:
    import numpy as np
    import soundfile as sf
    import torch

    with lock, torch.inference_mode():
        voice = load_voice()
        torch.manual_seed(seed)
        numerals = "нула еден два три четири пет шест седум осум девет десет".split()
        text = re.sub(r"\b(10|[0-9]) од 10\b", lambda m: numerals[int(m[1])] + " од десет", text)
        signal = voice.generate(
            text=text if text.endswith((".", "!", "?")) else text + ".",
            language="mk", instruct="female, middle-aged", speed=speed,
            duration=1.1 / speed if len(text) <= 5 else None,
            num_step=int(os.getenv("GLAS_STEPS", "24")),
        )[0]
        if len(signal) < 2400 or not np.isfinite(signal).all() or np.max(np.abs(signal)) < .01:
            raise ValueError("Empty audio")
        out = io.BytesIO()
        sf.write(out, signal, voice.sampling_rate, format="WAV", subtype="PCM_16")
        return out.getvalue()


def render_fixed(phrase: str, seed: int):
    # Keep a clear word boundary for this easily misheard negation.
    if phrase == "Немам лекови.":
        import numpy as np
        import soundfile as sf
        parts = [sf.read(io.BytesIO(synthesize(w, seed=seed)))[0] for w in ("Немам", "лекови")]
        out = io.BytesIO()
        sf.write(out, np.concatenate(parts), 24000, format="WAV", subtype="PCM_16")
        return out.getvalue()
    return synthesize(phrase, seed=seed)


if __name__ == "__main__":
    import json
    from pathlib import Path

    root = Path(__file__).resolve().parents[1] / "frontend"
    folder = root / "public/audio"
    folder.mkdir(parents=True, exist_ok=True)
    for key, phrase in json.loads((root / "src/constants/voice.json").read_text()).items():
        path = folder / (key + ".wav")
        if not path.exists():
            for seed in ({"help": 7, "assist": 7, "no": 15}.get(key, 42), 7, 123):
                try:
                    path.write_bytes(render_fixed(phrase, seed))
                    break
                except ValueError:
                    continue
            if not path.exists():
                print("Failed", key)
                continue
            print(key, path.stat().st_size, flush=True)
