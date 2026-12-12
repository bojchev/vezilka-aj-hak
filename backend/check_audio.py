"""Send synthetic test fixtures to VEZILKA LiteLLM for a transcription check."""
import json
import re
from pathlib import Path
from main import analyze

root = Path(__file__).resolve().parents[1] / "frontend/tests/fixtures"
def normalize(text):
    return re.findall(r"[а-яѓѕјљњќџѐѝ]+|[0-9]+", (text or "").lower())

if __name__ == "__main__":
    for key, phrase in json.loads((root / "voice.json").read_text()).items():
        path = root / "audio" / (key + ".wav")
        if not path.exists():
            print("missing", key)
            continue
        result = analyze(path.read_bytes(), True)
        print(key, result["duration_ms"], result["transcript"],
              "review" if normalize(result["transcript"]) != normalize(phrase) else "ok")
