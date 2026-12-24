"""Records every line with Kokoro-82M (Apache 2.0, runs on this computer) into one MP3 per scenario plus a list of times.
uv run --python 3.12 --with kokoro-onnx,soundfile python record.py lines.json <out folder> [scenario ...]"""
import json, os, subprocess, sys
import numpy as np
from kokoro_onnx import Kokoro
H = os.path.expanduser('~/.cache/kokoro/')
k = Kokoro(H + 'kokoro-v1.0.onnx', H + 'voices-v1.0.bin')
ASK = [('f', 'af_bella'), ('f', 'bf_emma'), ('m', 'am_michael'), ('m', 'bm_george')]  # two women, two men
ME = 'af_heart'
lines, out = json.load(open(sys.argv[1])), sys.argv[2]
os.makedirs(out, exist_ok=True)
SR, GAP = 24000, .14
def speak(text, v):
    a, sr = k.create(text, voice=v, speed=1.0, lang='en-gb' if v[0] == 'b' else 'en-us')
    assert sr == SR
    loud = np.flatnonzero(np.abs(a) > .012)
    a = a[max(0, loud[0] - 480): loud[-1] + 1900].copy()
    n = 240; a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n)
    rms = np.sqrt(np.mean(a[np.abs(a) > .02] ** 2))
    a *= .13 / rms
    return np.tanh(a * 1.05) / 1.05
for name in sys.argv[3:] or lines:
    buf, t, times = [], 0., []
    def add(text, v):
        global t
        a = speak(text, v); buf.extend([a, np.zeros(int(GAP * SR))])
        r = [round(t, 2), round(len(a) / SR, 2)]; t += len(a) / SR + GAP
        return r
    L = lines[name]
    ask = [[add(s, v) for _, s in L['ask']] for _, v in ASK]
    me = [add(s, ME) for _, s in L['me']]
    pcm = (np.clip(np.concatenate(buf), -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', f'{out}/{name}.mp3'], input=pcm, check=True)
    json.dump({'ask': [a for a, _ in L['ask']], 'me': [a for a, _ in L['me']], 'f': ask[:2], 'm': ask[2:], 'own': me}, open(f'{out}/{name}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(name, round(t), 's', os.path.getsize(f'{out}/{name}.mp3') // 1024, 'KB', flush=True)
