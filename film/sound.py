"""Film 3: music and sound made from scratch (nothing sampled), plus the three spoken lines from voice.py.
uv run --with numpy,scipy sound.py out.wav      100 bpm, so one beat is 0.6 s: the same pulse as B in film.html."""
import numpy as np, sys, wave
from scipy.signal import butter, sosfilt, fftconvolve
SR, TOTAL, BT = 48000, 54.2, .6; N = int(TOTAL * SR); rng = np.random.default_rng(21)
dry, wet, duck = np.zeros((N + SR * 6, 2)), np.zeros((N + SR * 6, 2)), np.ones(N + SR * 6)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def filt(x, f, kind='low', o=2): return sosfilt(butter(o, np.array(f) / (SR / 2), kind, output='sos'), x, axis=0)
SH = lambda t: t - 100 if t >= 100 else t + 3.6 if t >= 35.3 else t  # the feedback section is six beats longer; 100 + t means film time t inside it
def put(x, t, g=1, pan=0, send=.3, d=1):
    t = SH(t)
    i = int(t * SR); x = x if x.ndim == 2 else np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.2
    n = min(len(x), len(dry) - i); dry[i:i+n] += x[:n] * g * d; wet[i:i+n] += x[:n] * g * send
T = lambda s: np.arange(int(s * SR)) / SR
def keys(m, s=2.6, bright=1):  # soft felt piano
    t, f = T(s), hz(m); x = sum(a * np.sin(2*np.pi*f*k*(1+.0004*k*k)*t) * np.exp(-t*(1.3+.9*k)) for k, a in ((1,1),(2,.42*bright),(3,.2*bright),(4,.09*bright),(6,.04*bright)))
    x += .04 * filt(rng.standard_normal(len(t)), 1800) * np.exp(-t*90); return x * np.minimum(t/.004, 1) * np.minimum((s-t)/.2, 1)
def pluck(m, s=.9): t, f = T(s), hz(m); return (np.sin(2*np.pi*f*t + 1.3*np.exp(-t*22)*np.sin(2*np.pi*2*f*t))) * np.exp(-t*6.5) * np.minimum(t/.003, 1)
def pad(ms, s, a=1.2, r=1.4, cut=1500):
    t = T(s + r); L, R = np.zeros(len(t)), np.zeros(len(t))
    for m in ms:
        for ch, sg in ((L, 1), (R, -1)):
            for dt in (-.07, .0, .06): f = hz(m + dt * sg); p = rng.random()*6.28; ch += sum(np.sin(2*np.pi*f*k*t + p*k) / k**1.5 for k in (1, 2, 3, 4, 5))
    e = np.minimum(t/a, 1) ** 1.3 * np.minimum((s + r - t) / r, 1); return filt(np.stack([L, R], 1), cut) * e[:, None] / len(ms) / 3
def bass(m, s): t = T(s); f = hz(m); return (np.sin(2*np.pi*f*t) + .25*np.sin(4*np.pi*f*t)) * np.minimum(t/.015, 1) * np.minimum((s-t)/.12, 1) * np.exp(-t*.5)
def kick(): t = T(.45); return np.sin(2*np.pi*(46*t + 22*(1-np.exp(-t*32))/6)) * np.exp(-t*9) * np.minimum(t/.002, 1)
def hat(d=45): t = T(.16); return filt(rng.standard_normal(len(t)), 7500, 'high') * np.exp(-t*d)
def clap(): t = T(.35); x = filt(rng.standard_normal(len(t)), [900, 4200], 'band'); e = sum(np.exp(-np.maximum(t-o, 0)*60)*(t >= o) for o in (0, .011, .023)) * .4 + np.exp(-t*16)*.5; return x * e
def hit(): t = T(2.4); return np.sin(2*np.pi*(36*t + 9*(1-np.exp(-t*9)))) * np.exp(-t*2.2) + .12 * filt(rng.standard_normal(len(t)), 900) * np.exp(-t*7)
def air(s, lo, hi, peak=.6):  # a movement of air: pitch band follows the move
    n = int(s*SR); x = rng.standard_normal((n, 2)); u = np.arange(n)/n; e = np.where(u < peak, (u/peak)**2.2, ((1-u)/(1-peak))**1.8); o = np.zeros((n, 2)); K = 14
    for j in range(K): c = lo*(hi/lo)**(j/(K-1)); w = np.exp(-((np.where(u < peak, u/peak, 1-.5*(u-peak)/(1-peak)) - j/(K-1))*5)**2); o += filt(x, [c*.75, min(c*1.35, 20000)], 'band') * w[:, None]
    return o * e[:, None]
def crowd(s):
    n = int(s*SR); t = np.arange(n)/SR; o = np.zeros((n, 2))
    for f, g in ((450, 1), (900, .8), (1500, .5), (2600, .22)): a = filt(rng.standard_normal((n, 2)), [f*.8, f*1.25], 'band'); m = 1 + .35*filt(rng.standard_normal((n, 2)), 5)*60; o += a*g*np.clip(m, .3, 2)
    for _ in range(int(s*260)):  # clapping hands
        i = rng.integers(0, n-900); e = np.exp(-np.arange(900)/110); o[i:i+900, rng.integers(0, 2)] += filt(rng.standard_normal(900), [900, 3800], 'band') * e * rng.uniform(.1, .5)
    return o * np.minimum(np.minimum(t/.45, 1), np.maximum((s-t)/.7, 0))[:, None]


from scipy.signal import resample_poly
Dm, F, C, Bb, Gm, Am = [38, 57, 62, 65, 69], [41, 57, 60, 65, 69], [36, 55, 60, 64, 67], [34, 58, 62, 65, 70], [43, 58, 62, 67, 70], [45, 57, 60, 64, 69]
# nerves: a thin high note, a low hum and her heartbeat
t = T(4.4); e = np.minimum(t/1.2, 1) * np.minimum((4.4-t)/.5, 1)
put((np.sin(2*np.pi*hz(81)*t) + .6*np.sin(2*np.pi*hz(81)*1.004*t)) * e * (1 + .3*np.sin(t*5)), 0, .014, .2, .9)
put(filt(sum(np.sin(2*np.pi*hz(26)*k*t)/k for k in (1, 2, 3)), 260) * e, 0, .16, 0, .1)
thud = lambda: (lambda t: np.sin(2*np.pi*(44*t + 12*(1-np.exp(-t*30))/30)) * np.exp(-t*15) * np.minimum(t/.004, 1))(T(.35))
for b in (.5, 1.35, 2.15, 2.9): put(thud(), b, .36, 0, .05); put(thud(), b + .2, .21, 0, .05)
# the music: (start, length, chord, how open). It stops when the headset comes off, and comes back with the stage
CH = [(3.6, 3.6, F, .6), (7.2, 2.4, C, .85), (9.6, 1.8, Dm, 1.05), (11.4, 3.0, Bb, .8), (14.4, 3.0, Dm, .42), (17.4, 2.4, F, .4), (19.8, 2.4, C, .4), (22.2, 3.6, Gm, .45),
  (25.8, 1.8, F, .7), (27.6, 1.2, C, .9), (28.8, 1.2, Dm, 1.05), (30.0, 2.4, Bb, 1.25), (32.4, 1.2, F, .7), (33.6, 2.4, Dm, .3), (136.0, 1.8, Bb, 1.0), (137.8, 1.6, C, 1.0), (36.0, 3.0, Dm, .28),
  (39.0, 1.2, F, 1.5), (40.2, 1.2, C, 1.5), (41.4, 1.2, Dm, 1.5), (42.6, 1.2, Bb, 1.6), (43.8, 1.2, C, 1.6), (45.0, 1.2, Bb, .9), (46.2, 4.4, F, .9)]
for t, s, c, o in CH:
    put(pad(c[1:], s, .25 if 25 < t < 32 or 38 < t < 45 else .7, 1.2, 900 + 1300*o), t, .27*o, send=.5)
    if not 35 < t < 38: put(bass(c[0] + (12 if c[0] < 36 else 0), min(s, 2.4)), t, .13 + .16*o, send=.02)
    for m in c[1:4]: put(keys(m, 2.6, .7), t, .075*o, 0, .4)
# the tune: on "practise first", quietly and alone when the headset comes off, big on the stage, again at the logo
for t0, g in ((4.8, .19), (36.6, .13), (42.0, .2), (46.2, .22)):
    for d, m in ((0, 77), (.3, 81), (.6, 84), (1.2, 79), (1.8, 81)): put(keys(m, 2.4, .9), t0 + d, g * (.8 if d else 1), .2*np.sin(d*4), .6)
put(keys(89, 3.2, .5), 48.0, .08, .2, .7)
for t, s, c, o in CH:
    if t >= 45 or 35 < t < 38 or t < 7: continue
    if 33 < t < 35: continue
    lv = .06 + .03*(t-7.2)/2.4 if t < 11 else .08 if t < 14 else .03 if t < 25 else .06 + .022*(t - 25.8)/1.2 if t < 32 else .07 if t < 36 else .13
    up = 12 if 28 < t < 32 or t > 38 else 0
    for i in range(int(round(s/.3))): put(pluck([c[1], c[3], c[4], c[2]][i % 4] + (12 if i % 4 == 2 else 0) + (up if i % 2 else 0)), t + i*.3, lv * (1 if i % 2 == 0 else .7), .5*np.sin(i*1.9), .45)
for i in range(10): put(pluck([58, 65, 70, 62, 58, 65, 60, 67, 72, 64][i] + (12 if i % 2 else 0)), 136 + i*.3, .07, .5*np.sin(i*1.9), .45)
put(keys(82, 2.4), 136.0, .14, -.1, .5); put(keys(84, 2.4), 137.8, .14, .1, .5)
k = kick()
def beat(a, b, kg, cg, hg):
    for i in range(int(round((b-a)/BT))):
        t = a + i*BT
        if kg: put(k, t, kg, send=.03); j = int(SH(t)*SR); duck[j:j+int(.3*SR)] = np.minimum(duck[j:j+int(.3*SR)], 1 - .38*kg/.6*np.exp(-np.arange(int(.3*SR))/(.09*SR)))
        if cg and i % 2: put(clap(), t, cg, 0, .35)
        if hg: put(hat(), t + .3, hg, .25, .12); put(hat(70), t + .15, hg*.4, -.3, .1); put(hat(70), t + .45, hg*.4, -.2, .1)
beat(8.4, 11.4, .34, .08, .05); beat(11.4, 14.4, .4, .1, .06); beat(25.8, 27.6, .34, 0, .04); beat(27.6, 28.8, .4, .1, .06); beat(28.8, 30.0, .46, .15, .08); beat(30.0, 32.4, .54, .2, .1); beat(32.4, 33.6, .3, .07, .04); beat(136.0, 139.0, .4, .12, .06); beat(39.0, 45.0, .62, .25, .11)
for i, t in enumerate((27.6, 28.8, 30.0)): put(keys(77 + (0, 2, 7)[i], 1.8), t - .1, .17, -.3 + .3*i, .5); put(air(.55, 200, 900 + 300*i, .3), t, .13 + .03*i, send=.2)
# movement, placed on the picture
for t, s, lo, hi, g, p in ((3.25, 1.1, 260, 5200, .26, .5), (5.0, .5, 1800, 500, .07, .5), (7.1, 4.0, 160, 3000, .22, .75), (13.8, .7, 300, 1800, .24, .85), (14.45, .8, 2600, 260, .2, .15), (14.6, .5, 400, 1500, .06, .4), (25.5, 1.0, 260, 3600, .26, .45), (32.4, 1.0, 300, 3000, .2, .5), (135.5, .85, 240, 3200, .2, .55), (35.3, 1.1, 3000, 180, .24, .25), (37.2, .9, 900, 300, .05, .4), (38.1, .95, 200, 5200, .3, .95), (45.0, .9, 300, 6000, .28, .75), (46.2, 1.0, 400, 2200, .09, .4)): put(air(s, lo, hi, p), t, g, send=.15)
for t, g in ((7.2, .34), (14.42, .3), (136.0, .3), (39.0, .8), (46.2, .4)): put(hit(), t, g, send=.25)
for t, f in ((5.42, 900), (5.5, 1700)): put(filt(rng.standard_normal(int(.06*SR)), f)*np.exp(-T(.06)*90), t, .16, .1, .15)  # the headset settles
put(crowd(3.6), 38.95, .13, send=.25); put(crowd(4.2), 42.0, .28, send=.25)
for a, s, g in ((7.6, 6.7, .02), (14.4, 11.4, .032), (25.9, 6.4, .03)): n = int(s*SR); u = np.arange(n)/SR; put(filt(rng.standard_normal((n, 2)), [110, 700], 'band') * (np.minimum(u/.5, 1)*np.minimum((s-u)/.5, 1))[:, None], a, g, send=0)

t = T(2.8); ir = rng.standard_normal((len(t), 2)) * np.exp(-t*2.6)[:, None] * np.minimum(t/.012, 1)[:, None]; ir = filt(filt(ir, 5200), 220, 'high'); ir /= np.sqrt((ir**2).sum(0))
rev = np.stack([fftconvolve(wet[:, i], ir[:, i])[:len(wet)] for i in (0, 1)], 1)
m = (dry + rev * .75)[:N] * duck[:N, None]; m = filt(m, 28, 'high')
g = np.interp(np.arange(N)/SR, [0, 42.0, 42.54, 42.6, 52.8, 54.1, 54.2], [1, 1, .3, 1, 1, 0, 0]); m *= g[:, None]
m /= np.percentile(np.abs(m), 99.9)

# the voices: the investor sits to the left in a room, you are close and in the middle. The music steps back for them
def voice(n, at, pan, room):
    with wave.open(f'voice/{n}.wav') as w: v = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768; assert w.getframerate() == 24000
    v = filt(resample_poly(v, 2, 1), 85, 'high'); v /= np.sqrt(np.mean(v[np.abs(v) > .02]**2)); s = np.stack([v*np.cos((pan+1)*np.pi/4), v*np.sin((pan+1)*np.pi/4)], 1) * 1.414
    t = T(.5); r = filt(rng.standard_normal((len(t), 2)) * np.exp(-t*11)[:, None], 3800); r /= np.sqrt((r**2).sum(0)); o = np.zeros((N, 2)); L = len(v) + len(t) - 1; i = int(at*SR)
    w_ = np.stack([fftconvolve(v, r[:, c]) for c in (0, 1)], 1); w_[:len(v)] += s / room; o[i:i+L] = (w_ * room)[:N-i]; return o
vo = voice('q1', 15.6, -.3, .22) + voice('a1', 17.7, .05, .07) + voice('q2', 22.0, -.3, .22) + voice('w1', 33.45, .0, .07) + voice('s1', 36.25, .0, .07)
env = np.abs(vo).max(1); env = np.maximum.reduceat(env, np.arange(0, N, 480)); from scipy.ndimage import maximum_filter1d, gaussian_filter1d
dk = gaussian_filter1d(maximum_filter1d((env > .12).astype(float), 60), 14); dk = np.interp(np.arange(N), np.arange(len(dk))*480, dk)
m = m * (1 - .52*dk)[:, None] * .8 + vo * .155
m = np.tanh(m * .95); m *= 10**(-1.6/20) / np.abs(m).max()
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((m*32767).astype('<i2').tobytes()); w.close()
for a, b in ((0, 3.3), (3.6, 7.2), (7.2, 11.4), (11.4, 14.4), (15.6, 17.4), (17.7, 21.8), (22, 24.9), (25.8, 32.4), (33.5, 35.6), (36.3, 38.8), (39.8, 41.8), (42.6, 45.6), (45.6, 48.6), (49.8, 52.6)): s = slice(int(a*SR), int(b*SR)); print(f'{a}-{b}: all {20*np.log10(np.sqrt((m[s]**2).mean())):.1f} dB' + (f', music {20*np.log10(np.sqrt(((m-vo*.155)[s]**2).mean())):.1f}' if 15 < a < 23 or 33 < a < 37 else ''))
