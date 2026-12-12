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
        with patch('gateway.transcribe') as encoder:
            res = self.api.post('/api/recognize', files={'audio': ('silence.wav', buf.getvalue())})
            self.assertFalse(res.json()['speech_detected'])
            encoder.assert_not_called()

    def test_invalid_input(self):
        res = self.api.post('/api/recognize', files={'audio': ('bad.wav', b'bad')})
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.api.post('/tts', json={'text': '[laugh]'}).status_code, 422)
        self.assertEqual(self.api.post('/tts', json={'text': 'а'*181}).status_code, 422)

    @patch('gateway.KEY', 'test-key')
    @patch('gateway.httpx.post')
    def test_omnivoice(self, post):
        import gateway
        import httpx
        url = gateway.BASE + '/audio/speech'
        wav = b'RIFF' + bytes(4) + b'WAVE' + bytes(60)
        post.return_value = httpx.Response(200, content=wav, request=httpx.Request('POST', url))
        with patch.dict('os.environ', OMNIVOICE_VOICE=''):
            response = self.api.post('/api/tts', json={'text':'Вода','speed':'slow'})
        self.assertEqual(post.call_args.args[0], url)
        self.assertEqual(post.call_args.kwargs['json'], {
            'model':'omnivoice', 'voice':'', 'language':'mk',
            'instructions':'male, middle-aged',
            'input':'<|lang_start|>mk<|lang_end|>Вода.', 'response_format':'wav', 'speed':.8})
        with patch.dict('os.environ', OMNIVOICE_VOICE='configured'):
            gateway.speak('Добро утро, како си денес?')
        self.assertNotIn('instructions', post.call_args.kwargs['json'])
        self.assertEqual(post.call_args.kwargs['json']['input'],
                         '<|lang_start|>mk<|lang_end|>Добро утро, како си денес?')
        self.assertEqual(response.content, wav)
        self.assertEqual(response.headers['X-Glas-Provider'], 'vezilka')
        self.assertEqual(response.headers['cache-control'], 'no-store')
        self.assertEqual(response.headers['content-type'], 'audio/wav')
        post.return_value = httpx.Response(200, content=b'bad', request=httpx.Request('POST', url))
        self.assertEqual(self.api.post('/tts', json={'text':'Вода'}).status_code, 502)

    @patch('gateway.KEY', None)
    @patch('gateway.httpx.post')
    def test_missing_key_or_local_only(self, post):
        self.assertEqual(self.api.post('/tts', json={'text':'Вода'}).status_code, 503)
        self.assertEqual(self.api.post('/tts', json={'text':'Вода','remote':False}).status_code, 409)
        post.assert_not_called()

    def test_health_and_fallback(self):
        health = self.api.get('/health').json()
        self.assertEqual(health['voice'], 'omnivoice')
        self.assertEqual(health['ttsProvider'], 'vezilka')
        result = self.api.post('/api/compose', json={'words': ['вода'], 'situation': 'home'}).json()
        self.assertIn('вода', result['sentences'][0])
        self.assertEqual(result['source'], 'template')

class GatewayTests(unittest.TestCase):
    @patch('gateway.KEY', 'test-key')
    def test_recognition_uses_gateway_even_for_old_clients(self):
        from pathlib import Path
        wav = (Path(__file__).resolve().parents[1] / 'frontend/tests/fixtures/audio/drink.wav').read_bytes()
        api = TestClient(app)
        files = {'audio': ('sample.wav', wav)}
        for flags in [{}, {'remote': 'false'}, {'remote': 'true'}]:
            with patch('gateway.transcribe', return_value='Вода.') as remote:
                response = api.post('/api/recognize', files=files, data=flags)
                self.assertEqual(response.json()['provider'], 'vezilka')
                remote.assert_called_once_with(wav)
            with patch('gateway.transcribe', return_value=None):
                self.assertEqual(api.post('/api/recognize', files=files, data=flags).status_code, 502)
        for path in ['/api/embed', '/embed', '/api/load-model']:
            self.assertEqual(api.post(path).status_code, 404)

    @patch('gateway.KEY', 'test-key')
    @patch('gateway.httpx.post')
    def test_gateway_formats(self, post):
        import httpx
        import gateway
        request = httpx.Request('POST', gateway.BASE)
        wav = b'RIFF' + bytes(4) + b'WAVE' + bytes(60)
        post.return_value = httpx.Response(200, json={'text': 'Вода'}, request=request)
        self.assertEqual(gateway.transcribe(wav), 'Вода')
        self.assertEqual(post.call_args.args[0], gateway.BASE + '/audio/transcriptions')
        self.assertEqual(post.call_args.kwargs['data']['model'], 'moonshine-base')
        self.assertEqual(post.call_args.kwargs['files']['file'][1], wav)

    @patch('gateway.KEY', 'test-key')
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
