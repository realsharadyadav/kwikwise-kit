"""The Hindi voice of the demo at the start. python3 launch/voice.py MODEL_DIR   (needs piper-tts, soundfile)
MODEL_DIR is vits-piper-hi_IN-rohan-medium from the tts-models release of k2-fsa/sherpa-onnx. It runs on this computer.
To use your own voice, record each line as launch/voice/NAME.wav (mono) and leave this script out."""
import os, sys
import numpy as np, soundfile as sf
from piper_tts import PiperVoice, SynthesisConfig
LINES = {
    'ask': 'क्या आप भी वीडियो बनाना चाहते हैं?',
    'easy': 'बहुत आसान है। बस, तीन काम।',
    'one': 'पहला। कोई भी वीडियो चुन लीजिए।',
    'two': 'दूसरा। अपनी बात लिख दीजिए।',
    'live': 'देखिए, वीडियो अपने आप बदल गया।',
    'three': 'तीसरा। यह गोल बटन दबा दीजिए।',
    'done': 'लो जी! आपका वीडियो तैयार।',
    'send': 'अब इसे सबको भेजिए।',
    'free': 'एक भी पैसा नहीं लगेगा।',
    'where': 'स्क्रीन पर लिखे इस पते पर जाइए, और बनाइए।',
}
here, model = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voice'), sys.argv[1]
os.makedirs(here, exist_ok=True)
voice = PiperVoice.load(next(os.path.join(model, f) for f in os.listdir(model) if f.endswith('.onnx')))
for name, line in LINES.items():
    parts = list(voice.synthesize(line, SynthesisConfig(length_scale=1.06, noise_scale=0.45, noise_w_scale=0.5))); rate = parts[0].sample_rate
    x = np.concatenate([np.concatenate([p.audio_float_array, np.zeros(int(rate * 0.12))]) for p in parts]); loud = np.flatnonzero(np.abs(x) > 0.01)
    x = x[max(0, loud[0] - 400):loud[-1] + 1600]; x = x / np.abs(x).max() * 0.9
    sf.write(f'{here}/{name}.wav', x, rate); print(f'{name} {len(x) / rate:.2f}')
