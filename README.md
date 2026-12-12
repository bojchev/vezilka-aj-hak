# Глас

This is the single-word and phrase interface. See [Како работат снимањето, препознавањето и читањето](design/recording.md) for the current flow. The older diagrams and `PRODUCT.md` describe other prototypes.

1. Open http://127.0.0.1:4173 in the browser you used for training. Use the same address each time to keep access to your saved recordings.
2. Open **Мој профил** and enter a name if needed.
3. In **Обука на говор**, select a word such as **Вода**. Record it, press **Запри и зачувај снимка** and repeat for three examples.
4. In **Комуникација**, record one saved word or whole phrase. Review the message and press **Прочитај на глас**. If you see **Те молам, повтори**, record again. You can also type a message manually.

Recognition and quick choices use only phrases with at least one usable recording. Three examples with different speaking speeds are helpful. The browser compares the sound of each utterance with saved examples using dynamic time warping. It also checks the transcript against saved phrases and earlier pronunciations.

## Recognition via VEZILKA LiteLLM

Set `VEZILKA_API_KEY` in `backend/.env` and restart FastAPI. The key stays on the backend. The `gateway` field in `GET /api/health` indicates whether a key is configured. A successful transcription returns `provider: "vezilka"`.

The browser sends new recordings from training, profile and communication to `POST /api/recognize` as mono 16 kHz WAV. The backend checks for speech and sends usable recordings to `moonshine-base` via LiteLLM. These actions require internet. A gateway failure shows a connection error. Existing samples remain stored in the browser and opening a profile does not upload them.

## Local Macedonian playback

Common and emergency phrases use bundled WAV files. For other text, the browser tries an installed local Macedonian voice. If unavailable, `POST /api/tts` runs `k2-fsa/OmniVoice` with language `mk` on the FastAPI host and returns WAV with `X-Glas-Provider: local`. This endpoint accepts up to 180 characters of Macedonian Cyrillic text. LiteLLM is never used for playback.

The first OmniVoice request on a fresh installation needs internet to download model files. Once cached, the model can run offline. The first synthesis after starting FastAPI may take longer while the model loads. Replaying a saved example plays the original recording directly.

## Run locally

Start the frontend from the project root.

```sh
cd frontend
npm ci
npm run build
npm run preview -- --host 127.0.0.1
```

The production service worker caches the interface and bundled audio after an online load. API responses are never cached by it. Development uses `npm run dev` on port 5173. Use HTTPS for microphone access off localhost.

Start FastAPI in a second terminal with the gateway key configured.

```sh
cd backend
python3 -m venv .venv  # only on a new checkout
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8010 --no-access-log
```

Run `npm test` in `frontend` with Chrome installed after building. The tests use isolated profiles, simulated microphones and mocked network responses. Run `GLAS_TEST_LITELLM=1 npm test` for live tests with synthetic speech and the configured backend. Run `.venv/bin/python -m unittest` in `backend` for API tests.
