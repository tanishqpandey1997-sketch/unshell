"""The film's spoken lines, full quality. Kokoro-82M (Apache 2.0), on this computer.
uv run --python 3.12 --with kokoro-onnx,soundfile python voice.py"""
import os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
H=os.path.expanduser('~/.cache/kokoro/'); k=Kokoro(H+'kokoro-v1.0.onnx',H+'voices-v1.0.bin')
L={'w1':('We think... they\'d probably say yes faster.','af_heart',.98),'s1':('Because two careers teams already asked for it.','af_heart',1.0)}
o={}
for n,(t,v,s) in L.items():
    a,sr=k.create(t,voice=v,speed=s,lang='en-gb' if v[0]=='b' else 'en-us'); l=np.flatnonzero(np.abs(a)>.012); a=a[max(0,l[0]-480):l[-1]+1900].copy(); a[:240]*=np.linspace(0,1,240); a[-480:]*=np.linspace(1,0,480)
    a*=.13/np.sqrt(np.mean(a[np.abs(a)>.02]**2)); a=np.tanh(a*1.05)/1.05; sf.write(f'voice/{n}.wav',a,sr)
    h=sr//30; e=np.array([np.sqrt(np.mean(a[i:i+h]**2)) for i in range(0,len(a),h)]); e=np.clip(e/np.percentile(e,92),0,1); o[n]={'dur':round(len(a)/sr,2),'env':[round(float(x),2) for x in e]}
    print(n,o[n]['dur'])
json.dump(o,open('voice/lines2.json','w'))
