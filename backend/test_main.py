import io
import wave
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from main import app


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.api = TestClient(app)

    def test_silence_is_rejected_before_encoding(self):
        buf = io.BytesIO()
        with wave.open(buf, 'wb') as clip:
            clip.setparams((1, 2, 16000, 0, 'NONE', 'NONE'))
            clip.writeframes(bytes(32000))
        with patch('main._get_moonshine_model') as encoder:
            res = self.api.post('/api/embed', files={'audio': ('silence.wav', buf.getvalue())})
            self.assertFalse(res.json()['speech_detected'])
            self.assertEqual(res.json()['embedding'], [])
            encoder.assert_not_called()

    def test_invalid_input(self):
        res = self.api.post('/embed', files={'audio': ('bad.wav', b'bad')})
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.api.post('/tts', json={'text': '[laugh]'}).status_code, 422)
        self.assertEqual(self.api.post('/tts', json={'text': 'а'*181}).status_code, 422)

    def test_private_synthesis(self):
        with patch('main.synthesize', return_value=b'RIFF') as voice:
            response = self.api.post('/api/tts', json={'text': 'Вода', 'speed': 'slow'})
            voice.assert_called_once_with('Вода', .8)
            self.assertEqual(response.headers['cache-control'], 'no-store')
            self.assertEqual(response.headers['content-type'], 'audio/wav')

    def test_health_and_fallback(self):
        self.assertEqual(self.api.get('/health').json()['voice'], 'k2-fsa/OmniVoice')
        result = self.api.post('/api/compose', json={'words': ['вода'], 'situation': 'home'}).json()
        self.assertIn('вода', result['sentences'][0])
        self.assertEqual(result['source'], 'template')

class GatewayTests(unittest.TestCase):
    def test_gateway_recognition_skips_local_encoder_and_falls_back_on_failure(self):
        from pathlib import Path
        wav = (Path(__file__).resolve().parents[1] / 'frontend/public/audio/drink.wav').read_bytes()
        api = TestClient(app)
        with patch('main._get_moonshine_model', side_effect=RuntimeError) as encoder, \
             patch('gateway.transcribe', return_value='Вода.') as remote:
            files = {'audio': ('sample.wav', wav)}
            response = api.post('/api/recognize', files=files, data={'remote': 'true'})
            self.assertEqual(response.json()['provider'], 'vezilka')
            encoder.assert_not_called()
            remote.assert_called_once_with(wav)
            remote.reset_mock()
            api.post('/api/recognize', files=files)
            remote.assert_not_called()
            encoder.assert_called_once()
            encoder.reset_mock()
            remote.return_value = None
            api.post('/api/recognize', files=files, data={'remote': 'true'})
            encoder.assert_called_once()

    @patch('gateway.KEY', 'test-key')
    @patch('gateway.httpx.post')
    def test_gateway_formats(self, post):
        import httpx
        import gateway
        request = httpx.Request('POST', gateway.BASE)
        wav = b'RIFF' + bytes(4) + b'WAVE' + bytes(60)
        post.return_value = httpx.Response(200, content=wav, request=request)
        result = TestClient(app).post('/api/tts', json={'text': 'Вода', 'remote': True})
        self.assertEqual(result.content, wav)
        self.assertEqual(post.call_args.args[0], gateway.BASE + '/audio/speech')
        self.assertEqual(post.call_args.kwargs['json']['model'], 'omnivoice')
        self.assertIn('voice', post.call_args.kwargs['json'])
        self.assertEqual(post.call_args.kwargs['json']['response_format'], 'wav')
        self.assertEqual(post.call_args.kwargs['headers']['Authorization'], 'Bearer test-key')
        post.return_value = httpx.Response(200, json={'text': 'Вода'}, request=request)
        self.assertEqual(gateway.transcribe(wav), 'Вода')
        self.assertEqual(post.call_args.args[0], gateway.BASE + '/audio/transcriptions')
        self.assertEqual(post.call_args.kwargs['data']['model'], 'moonshine-base')
        self.assertEqual(post.call_args.kwargs['files']['file'][1], wav)

    @patch('gateway.KEY', 'test-key')
    @patch('gateway.httpx.post')
    def test_no_remote_without_consent_or_on_enrolment(self, post):
        import httpx
        import gateway
        with patch('main.synthesize', return_value=b'RIFF'):
            TestClient(app).post('/tts', json={'text':'Вода'})
            post.assert_not_called()
            post.side_effect = httpx.ReadTimeout('timeout')
            self.assertIsNone(gateway.transcribe(b'RIFF'))
            response = TestClient(app).post('/tts', json={'text':'Вода', 'remote':True})
            self.assertEqual(response.content, b'RIFF')

    def test_ranking_cannot_invent_sentences(self):
        payload = {'situation':'learned','remote':True,'words':['Сакам','вода','леб'],
                   'approved':['Сакам вода и леб.', 'Сакам вода леб.']}
        with patch('gateway.QWEN','test'), patch('gateway.rank',return_value=['Нова реченица']):
            result = TestClient(app).post('/compose', json=payload).json()
            self.assertEqual(result['sentences'], payload['approved'])
            self.assertEqual(result['source'], 'template')

class PauseTests(unittest.TestCase):
    def test_split_only_at_clear_word_boundaries(self):
        import numpy as np
        from main import split_on_pauses
        word = np.sin(np.arange(8000) * .1).astype('float32')
        self.assertEqual(len(split_on_pauses(np.r_[word, np.zeros(6400), word])), 2)
        self.assertEqual(split_on_pauses(np.r_[word, np.zeros(1600), word]), [])
        self.assertEqual(split_on_pauses(np.zeros(6400)), [])
