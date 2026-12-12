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

## Macedonian playback

Common and emergency phrases use bundled WAV files. Other messages use an installed Macedonian voice when available. Otherwise the browser sends the text to FastAPI at `/api/tts`. FastAPI forwards up to 180 characters to VEZILKA LiteLLM at `/v1/audio/speech` using `omnivoice` and returns WAV with `X-Glas-Provider: vezilka`. This requires internet and the same backend key as recognition. Leave `OMNIVOICE_VOICE` empty for the default voice. Replaying saved examples stays local.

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

## Deploy on FINKI RepoRun

The Dockerfile builds the React interface and copies it into the FastAPI image.
RepoRun serves the interface and API on one HTTPS origin. Use the repository root.

1. Sign in to [RepoRun](https://reporun.finki.net.mk) and open your team stack in `ajhak`.
2. Add the stack's public deploy key under GitHub Settings → Deploy keys with write access disabled.
3. Set the repository to `git@github.com:bojchev/vezilka-aj-hak.git`, branch `main`. Leave repo path empty and run **Test access**.
4. In **Environment**, set `VEZILKA_API_KEY` to the team's LiteLLM key. Optionally set `QWEN_MODEL` to the assigned instance for ranking. Keep secrets out of Git.
5. Run **Validate**, then **Deploy**. Check runtime logs and open `/api/health` on the primary URL. Expect `status` to be `ok` and `gateway` to be true. This checks key presence only.
6. Open the primary URL as a signed-in team member, allow microphone access, record a test phrase and try reading a new message. Browser storage is separate for each origin, so create demo samples on the deployed site.

The endpoint is team-only. After two days of inactivity, open the primary URL to wake the stack and retry if it returns 503.
