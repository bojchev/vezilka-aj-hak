# Глас

This is the original single-word and phrase interface. The files in `design/` and the experiment in `PRODUCT.md` describe later prototypes.

1. Open http://127.0.0.1:4173 in the browser you used for training. Use the same address each time to keep access to your saved recordings.
2. Open **Мој профил** and enter a name if needed.
3. In **Обука на говор**, select a word such as **Вода**. Record it, press **Запри и зачувај снимка** and repeat for three examples.
4. In **Комуникација**, record one saved word or whole phrase. Review the message and press **Прочитај на глас**. If you see **Те молам, повтори**, record again. You can also type a message manually.

Recognition and the quick choices use only phrases with at least one usable recording. The browser compares the entire recording against saved examples using dynamic time warping. When available, local Moonshine checks the full utterance against the saved phrase or a pronunciation heard during training. Without the server, the browser requires a closer acoustic match. Silence, weak matches and close ties leave the message blank and prompt a retry. A similar sound can still be mistaken for a saved phrase.

By default, playback uses a Macedonian system voice when installed. Otherwise it uses bundled Macedonian clips or sends new text to local OmniVoice. Profiles and recordings stay in browser storage. The first load can take longer when rebuilding acoustic features from the later prototype's IndexedDB profile. Clearing all data in Settings also clears that profile.

## Optional VEZILKA LiteLLM connection

Set `VEZILKA_API_KEY` in `backend/.env` and restart FastAPI. Open **Поставки → VEZILKA LiteLLM** and turn on the switch for this browser. The switch is off by default. The key stays on the backend. The health endpoint reports whether a key is configured, not whether the gateway has accepted it.

With the switch on, the backend sends new communication audio to `moonshine-base` and text from communication playback and voice tests to `omnivoice` via VEZILKA. Training, stored recordings, matching and the emergency shortcuts stay local. If the gateway fails, the backend tries the local models. The transcription response identifies the provider in `provider` and playback uses the `X-Glas-Provider` response header. The value `vezilka` confirms a gateway response.

To run a live check using only a bundled synthetic clip and its label, run `GLAS_TEST_LITELLM=1 npm test -- -g 'opt in to VEZILKA'` from `frontend` with the backend running.

## Run locally

For the browser app, personal sound matching and 35 bundled spoken phrases, run the following commands.

```sh
cd frontend
npm ci
npm run build
npm run preview -- --host 127.0.0.1
```

The production service worker caches the app and fixed WAVs after an online load. API responses are never cached by it. Development uses `npm run dev` on port 5173. Use HTTPS for microphone access off localhost.

For **Moonshine recognition and OmniVoice playback of new text**, run FastAPI in a second terminal. The first voice request needs the OmniVoice weights from Hugging Face or a local cache.

```sh
cd backend
python3 -m venv .venv  # only on a new checkout
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8010 --no-access-log
```

Run `npm test` in `frontend` with Chrome installed after building. The tests use isolated profiles and a simulated microphone.
