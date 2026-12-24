// Films the real demo frame by frame with our own clock, camera and cues. One long boardroom take, the hall, the stage.
// node plates.mjs <out folder> <width> <shot> [every nth frame]
import { spawn } from 'node:child_process'; import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, statSync } from 'node:fs'; import { join, extname } from 'node:path'; import { tmpdir } from 'node:os';
const [OUT, W, name, NTH = '1'] = process.argv.slice(2), HERE = new URL('.', import.meta.url).pathname.replaceAll('%20', ' '), ROOT = join(HERE, '../../website'), z = (t) => new Promise((r) => setTimeout(r, t));
const SHOTS = { dark: { scene: 'pitch', t0: 0, n: 135 }, room: { scene: 'pitch', t0: 3.2, n: 702, q1: 15.6, q2: 22 }, hall: { scene: 'lesson', t0: 25.4, n: 258 }, stage: { scene: 'liveset', t0: 35.7, n: 306 } }, s = SHOTS[name], PORT = 9400 + process.pid % 500;
const LINES = readFileSync(new URL('./voice/lines.json', import.meta.url)).toString();
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const swap = (t, pairs) => { for (const [a, b] of pairs) { if (!t.includes(a)) throw Error('demo changed: ' + a); t = t.replace(a, b); } return t; };
const srv = createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/prototype/hero.js' ? join(HERE, 'hero.js') : join(ROOT, u === '/prototype/simapp.js' ? '/prototype/app.js' : u); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  let b = readFileSync(p); if (p.endsWith('prototype/index.html')) b = b.toString().replace('src="app.js"', 'src="simapp.js"');
  // full detail for everyone: the headset needs the savings, a film does not
  if (u.endsWith('simapp.js')) b = swap(b.toString(), [['clips[gender], seatInfo.z < -4.6)', 'clips[gender], false)'], ["id === 'boardroom' || id === 'meeting' ? 1 : .5", '1'], ['clips[castName(a.id)], i > 11)', 'clips[castName(a.id)], false)'], ['if (i > 11 && (frameNo + i) % 2) return;', ''], ['if (p.slow && (frameNo + i) % 2) return;', ''], ['poses = 6, w = 170, h = 340', 'poses = 10, w = 340, h = 680'], ['p.update(k ? .22 : .4', 'p.update(k ? .13 : .4']]) + '\nwindow.S_=()=>({S,camera,rig,renderer,scene,room,sky,key});window.T_={THREE,Person,loadCast,loadMoves};';
  r.writeHead(200, { 'Content-Type': TY[extname(p)] || 'application/octet-stream' }); r.end(b); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const URL0 = `http://127.0.0.1:${srv.address().port}/prototype/index.html`;
const prof = join(tmpdir(), 'unshell-film3-' + name), c = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + prof, '--mute-audio', '--use-angle=metal', '--window-size=1920,1080', 'about:blank'], { stdio: 'ignore' });
const gone = new Promise((r) => c.on('exit', r));
const SHIM = `(()=>{let s=20261221;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 const pn=performance.now.bind(performance),raf=window.requestAnimationFrame.bind(window);let virt=null,q=[];
 performance.now=()=>virt===null?pn():virt; window.requestAnimationFrame=(f)=>{if(virt===null)return raf((t)=>virt===null?f(t):q.push(f));q.push(f);return q.length};
 window.__freeze=()=>{virt=pn()};window.__step=(ms)=>{virt+=ms;const r=q;q=[];r.forEach(f=>f(virt))}})()`;
async function direct(name, s, W, LINES) { // runs in the page
  const { camera, rig, renderer, scene, room, sky, key } = S_(), { THREE, Person, loadCast, loadMoves } = T_, { makeHero, growable } = await import('/prototype/hero.js'), V = THREE.Vector3, P = room.people;
  document.querySelectorAll('body > :not(#stage):not(script)').forEach((e) => { e.style.display = 'none'; }); renderer.setPixelRatio(W / 1920); camera.clearViewOffset();
  const cl = (x) => Math.max(0, Math.min(1, x)), io = (x) => { x = cl(x); return x * x * x * (x * (6 * x - 15) + 10); }, mx = (a, b, k) => a + (b - a) * k, sm = (a, b, t) => io((t - a) / (b - a)), lerp3 = (A, B, k) => A.map((v, i) => Array.isArray(v) ? lerp3(v, B[i], k) : mx(v, B[i], k));
  // one smooth curve through keys, never past them (monotone cubic)
  const curve = (K, c) => { const n = K.length, x = K.map((k) => k[0]), y = K.map((k) => k[c]), d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i])); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) { const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i], a = 2 * h1 + h0, b = h1 + 2 * h0; m[i] = d[i - 1] * d[i] <= 0 ? 0 : (a + b) / (a / d[i - 1] + b / d[i]); } return (t) => { if (t <= x[0]) return y[0]; if (t >= x[n - 1]) return y[n - 1]; let i = 0; while (t > x[i + 1]) i++; const h = x[i + 1] - x[i], u = (t - x[i]) / h; return y[i] * (1 + 2 * u) * (1 - u) ** 2 + m[i] * h * u * (1 - u) ** 2 + y[i + 1] * u * u * (3 - 2 * u) + m[i + 1] * h * u * u * (u - 1); }; };
  const HOME = { dark: [0, .5], room: [0, .5], hall: [0, .1], stage: [.1, -.4] }[name];
  // time, angle round her (0 = in front), distance, height, look x y z, lens, then a slide x z
  const KEYS = { room: [[0, 17, 1.28, 1.6, 0, 1.53, .5, 30, 0, 0], [3.6, 25, 1.14, 1.61, 0, 1.54, .5, 30, 0, 0], [5.7, 36, 1.0, 1.64, 0, 1.56, .49, 33, 0, 0], [7.2, 58, 1.35, 1.7, 0, 1.5, .45, 37, 0, 0], [9.2, 112, 2.75, 2.1, 0, 1.15, -.4, 47, 0, 0], [11.2, 143, 3.2, 2.3, -.05, 1.02, -1.7, 50, 0, 0], [12.8, 155, 2.0, 1.92, -.1, 1.2, -2, 49, 0, 0], [13.9, 170, 1.05, 1.72, -.1, 1.25, -2.4, 50, 0, 0], [14.55, 180, .12, 1.6, -.1, 1.2, -2.8, 54, 0, 0], [15.1, 180, 0, 1.5, -.3, 1.15, -2.4, 52, -.04, -.2], [17.6, 180, 0, 1.36, -.84, 1.17, -1.68, 37, -.40, -.60], [27, 180, 0, 1.34, -.86, 1.17, -1.64, 31, -.42, -.62]],
    hall: [[25.4, 143, 1.42, 1.86, -.05, 1.25, -3, 57, 0, 0], [34, 158, 1.30, 1.80, -.02, 1.28, -3, 53, 0, 0]],
    stage: [[35.6, -10, 1.72, 1.46, .1, 1.40, -.4, 37, 0, 0], [38.4, -34, 1.56, 1.5, .1, 1.46, -.5, 33, 0, 0], [40.2, -100, 1.62, 1.52, .16, 1.42, -.9, 44, 0, 0], [41.7, -146, 1.9, 1.55, .2, 1.4, -2.4, 48, 0, 0], [43.2, -172, 2.7, 1.5, .1, 1.3, -5, 49, 0, 0], [46, -183, 3.35, 1.42, .05, 1.22, -6, 49, 0, 0]] };
  KEYS.dark = KEYS.room; const tr = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => curve(KEYS[name], c));
  const asset = await loadCast('f15', 1.0001), H = makeHero({ THREE, Person, asset: { ...asset, mat: asset.mat.clone() }, clips: (await loadMoves()).f, renderer, scene }), G = growable(THREE, room.group), BG = scene.background.clone();
  const spot = new THREE.SpotLight('#ffe9d2', 0, 0, .4, .7, 0), rim = new THREE.DirectionalLight('#7fb4ff', 0); scene.add(spot, spot.target, rim, rim.target); const SKY = sky.intensity, KEY = key.intensity;
  const cones = []; let crowdMat = null; room.group.traverse((o) => { if (o.geometry?.type === 'ConeGeometry') cones.push(o); if (o.isInstancedMesh) crowdMat = o.material; }); if (cones[0]) cones[0].material.opacity = .055;
  const pts = []; room.group.traverse((o) => { if (o.isPoints) pts.push(o); });
  let T = s.t0;
  const SHY = { L: [[.16, -1, .10], [-.30, -.45, .85], [-.7, -.2, .6]], R: [[-.16, -1, .10], [.30, -.45, .85], [.7, -.2, .6]] }, REST = { L: [[.16, -1, .02], [.06, -1, .22], [0, -1, .2]], R: [[-.16, -1, .02], [-.06, -1, .22], [0, -1, .2]] }, OPEN = { L: [[.38, -.85, .35], [.55, .05, .8], [.5, .25, .8]], R: [[-.38, -.85, .35], [-.55, .05, .8], [-.5, .25, .8]] }, WIDE = { L: [[.80, -.42, .15], [.85, .35, .25], [.7, .6, .25]], R: [[-.80, -.42, .15], [-.85, .35, .25], [-.7, .6, .25]] };
  const mixP = (A, B, k) => ({ L: lerp3(A.L, B.L, k), R: lerp3(A.R, B.R, k) });
  const talkHands = (p, a) => { const n = { L: lerp3(p.L, p.L, 0), R: lerp3(p.R, p.R, 0) }; n.L[1][1] += a * (.28 * Math.sin(T * 2.3) + .14 * Math.sin(T * 3.9 + 1)); n.R[1][1] += a * (.28 * Math.sin(T * 2.05 + 1.7) + .14 * Math.sin(T * 4.3)); n.L[1][0] += a * .16 * Math.sin(T * 1.7 + .6); n.R[1][0] += a * .16 * Math.sin(T * 1.5 + 2.2); return n; };
  const eye = new V();
  const light = (l, i, x, y, z) => { l.intensity = i; l.position.set(x, y + rig.position.y, z); l.target.position.set(HOME[0], 1.4 + rig.position.y, HOME[1]); };
  const heroNow = (dt) => {
    const o = { blinks: [1.7, 2.9, 36.9, 38.2, 40.6], lean: 0, nod: 0 }; let p = REST; const breath = Math.sin(T * 2.1);
    if (name === 'dark' || name === 'room') {
      const up = sm(3.5, 4.6, T); p = mixP(SHY, REST, sm(3.4, 4.2, T)); p = mixP(p, talkHands(OPEN, 1), sm(8.2, 10, T)); eye.set(mx(.25, 0, up), mx(1.0, 1.62, up), mx(-.6, -4, up)); o.lean = mx(.09, 0, up) + .008 * breath;
      o.hs = T > 3.45 ? 'face' : null; o.put = cl((T - 3.45) / 2.05); o.hold = sm(3.35, 3.7, T) * (1 - sm(5.65, 6.6, T)); if (T > 11) eye.set(-.6 * Math.sin((T - 11) * .8), 1.4, -4);
    } else if (name === 'hall') { const k = (sm(27.5, 28.2, T) + sm(28.7, 29.4, T) + 1.3 * sm(29.9, 30.8, T)) / 3.3; p = mixP(SHY, talkHands(OPEN, 1), k); p = mixP(p, talkHands(WIDE, .4), .45 * sm(30, 31.4, T)); eye.set(.5 * Math.sin(T * .9) * k, mx(.9, 1.5, k), -5); o.lean = mx(.11, -.02, k); o.hs = 'face'; o.put = 1; o.hold = 0;
    } else { const k = sm(36.6, 38.3, T), w = sm(41.6, 43, T); p = mixP(REST, talkHands(OPEN, 1), sm(38.7, 40, T)); p = mixP(p, WIDE, w); eye.set(mx(-.15, -.4 * Math.sin((T - 38) * .8) * sm(38, 39, T), k), mx(.98, 1.72, k), mx(-1.25, -8, k)); o.lean = mx(.05, -.025, k) + .006 * breath; o.hs = T < 39.05 ? 'hand' : null; const d = sm(37.2, 38.7, T); o.tip = mx(.35, -1.5, sm(37.0, 38.3, T)); o.hand = lerp3([-.12, 1.26, .32], [-.25, .80, .0], d); }
    o.eye = eye.clone().setY(eye.y + rig.position.y); Object.assign(o, p); if (dt) H.pose(dt, T, o); };
  const set = () => {
    H.g.position.set(HOME[0], rig.position.y, HOME[1]); H.g.rotation.y = Math.PI; H.g.updateMatrixWorld(true); G.gC.value.set(HOME[0], rig.position.y + .5, HOME[1]); H.mats.forEach((m) => { m.envMapRotation.y = -1.5 + T * .62; });
    if (name === 'dark') { room.group.visible = false; H.shadow.visible = false; scene.background = new THREE.Color('#05070d'); const k = sm(0, 1.6, T); sky.intensity = .22 * k; key.intensity = 0; light(spot, 1.9 * k, 1.6, 2.7, -1.2); light(rim, 4.5 * k, -2, 2.4, 2.0); H.mats.forEach((m) => { m.envMapIntensity = .25; }); }
    else if (name === 'room') { const g = cl((T - 7.1) / 4.2); room.group.visible = T > 7.1; G.gR.value = g >= 1 ? 999 : .12 + 5.2 * g ** 1.5 + 60 * cl((g - .55) / .45) ** 4; scene.background = T > 11.2 ? BG : new THREE.Color('#f4f6fa'); sky.intensity = SKY; key.intensity = KEY; H.g.visible = T < 14.5; H.mats.forEach((m, i) => { m.envMapIntensity = i === 0 || i === 3 ? .5 : .85; }); }
    else if (name === 'stage') { const on = T < 39 ? 0 : 1, f = on ? 1 + 1.1 * Math.exp(-(T - 39) * 5) : 0; G.gL.value = f; scene.background = new THREE.Color(on ? '#05081f' : '#000000'); H.shadow.visible = !!on; const k = .25 + .75 * sm(35.7, 36.5, T); sky.intensity = mx(.45 * k, SKY, on); key.intensity = on * KEY; spot.color.set('#fff0de'); light(spot, 2.2 * k + on * .5, -1.6, 2.9, -3.2); light(rim, on ? 3.2 : 4.5 * k, 2.2, 3, 2.8); H.mats.forEach((m) => { m.envMapIntensity = .4; }); if (crowdMat) crowdMat.uniforms.uLight.value.multiplyScalar(f); for (const q of pts) q.visible = !!on;
      cones.forEach((c, i) => { const x = [-6, -3, 3, 6][i], A = new V(x, 7, -1.5), B = new V(x * 1.4 + 4.2 * Math.sin(T * 1.15 + i * 1.9), 0, -14), d = A.clone().sub(B).normalize(); c.quaternion.setFromUnitVectors(new V(0, 1, 0), d); c.position.copy(A).addScaledVector(d, -8); }); }
  };
  const real = renderer.render.bind(renderer);
  renderer.render = (sc, c) => { if (c === camera) { rig.rotation.set(0, 0, 0); const [a, r, y, lx, ly, lz, f, dx, dz] = tr.map((q) => q(T)), t = a * Math.PI / 180, F = rig.position.y; c.rotation.order = 'YXZ'; c.position.set(HOME[0] + Math.sin(t) * r + dx, y + .006 * Math.sin(T * .9), HOME[1] - Math.cos(t) * r + dz); c.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(new V(c.position.x, c.position.y, c.position.z), new V(lx, ly, lz), new V(0, 1, 0))); c.fov = f; c.aspect = 16 / 9; c.near = .02; c.updateProjectionMatrix(); c.updateMatrixWorld(true); set(); } real(sc, c); };
  // the audience
  const at = new V(HOME[0], 1.55, HOME[1]), I = { x: -1.22, y: 1.27, z: -1.64 }, ask = new V(I.x + .05, I.y, I.z), eyeNow = new V(), turnAt = [11.4, 12.7, 11.7, 13.0, 12.0, 12.4, 13.2, 12.2, 13.4], Q1 = s.q1, Q2 = s.q2, env = (n, t) => { const e = LINES[n].env, i = (T - t) * 30; if (i < 0 || i >= e.length) return 0; const j = Math.floor(i); return mx(e[j], e[j + 1] ?? 0, i - j); };
  P.forEach((p, i) => {
    p.until = p.moveAt = p.glanceAt = 1e9; p.glance = 0; p.state = 'attentive'; const base = p.g.position.clone(), head = p.body.localPoint(p.body.b.Head, new V()); p.g.updateMatrixWorld(true);
    const down = p.g.localToWorld(head.clone().add(new V([.25, -.2, .1][i % 3], -.42, .7))), side = p.g.localToWorld(head.clone().add(new V(i % 2 ? .9 : -.9, -.05, .8))), orig = p.body.update.bind(p.body); p.body.play(['neutral1', 'breathe', 'neutral2', 'breathe'][i % 4], { fade: 0, at: i * .7 });
    const show = name === 'hall' ? (i < 10 ? -9 : i < 18 ? 27.6 + (i - 10) * .035 : i < 26 ? 28.8 + (i - 18) * .035 : 30 + (i - 26) * .035) : -9;
    p.body.update = (dt) => { const o = { look: .92, nod: 0, talk: 0, raise: 0, phone: 0, lean: 0 }, cues = [];
      if (name === 'room') { const j = i * .06; cues.push([-9, i % 3 === 1 ? side : down], [turnAt[i], at]);
        if (i) { cues.push([15.3 + j, ask], [17.5 + j, at], [22 + j, ask]); o.nod = [2, 4].includes(i) ? Math.max(0, Math.sin((T - 19) * 6)) * .1 * sm(18.9, 19.2, T) * (1 - sm(20.6, 21, T)) : 0; }
        else { const e = env('q1', Q1) + env('q2', Q2); o.raise = T > 14.35 && T < 15.7 ? 1 : 0; o.look = 1; o.lean = .07 * sm(15.4, 16.2, T); o.nod = e * .03 * Math.sin(T * 7) + Math.max(0, Math.sin((T - 20.2) * 5.5)) * .08 * sm(20, 20.3, T) * (1 - sm(21.2, 21.5, T)); p.jawTo = e; }
      } else { cues.push([-9, i % 5 === 3 ? side : at]); if (i % 5 === 3) cues.push([27 + (i % 7) * .4, at]); o.phone = [13, 20, 27].includes(i) ? 1 - sm(30.2, 30.8, T) : 0; o.nod = i % 6 === 1 ? Math.max(0, Math.sin(T * 5 + i)) * .09 : 0; const k = cl((T - show) / .6), e = 1 - (1 - k) ** 4; p.g.position.y = base.y - 1.55 * (1 - e); p.g.visible = k > 0; }
      eyeNow.copy(cues[0][1]); for (const [t, to] of cues.slice(1)) eyeNow.lerp(to, sm(t, t + .75, T)); o.eye = eyeNow; orig(dt, o); if (!i && name === 'room') p.body.face('MJaw', .1 * (p.jawTo || 0));
      if (name === 'hall') for (const q of ['R_', 'L_']) { p.body.aim(p.body.b[q + 'Calf'], p.body.b[q + 'Foot'], 0, -1, -.28, 1); p.body.aim(p.body.b[q + 'Foot'], p.body.b[q + 'Toe0'], 0, -.35, 1, 1); } };
  });
  if (room.crowd) { const up = room.crowd.update.bind(room.crowd); room.crowd.update = (dt) => { room.crowd.energy = T < 41.4 ? .7 : 1.15; up(dt); }; }
  window.SHOOT = (i) => { T = s.t0 + i / 30; heroNow(1 / 30); __step(1000 / 30); return renderer.domElement.toDataURL('image/jpeg', .9).split(',')[1]; };
  return { people: P.length, fans: room.fans?.length };
}
try {
  let t; for (let i = 0; i < 100 && !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.type === 'page'); } catch { await z(150); } }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; }); let id = 0; const P = {}, R = {}; const lost = () => { for (const k of Object.keys(R)) R[k](Error('the browser closed')); }; ws.onclose = lost; c.on('exit', lost);
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') console.log('PAGE', m.params.exceptionDetails.exception?.description); if (m.method === 'Inspector.targetCrashed') lost(); P[m.id]?.(m); };
  const send = (method, params = {}) => new Promise((r, no) => { const n = ++id, t = setTimeout(() => R[n]?.(Error('no answer in 60 s: ' + method)), 60000), end = (f) => (v) => { clearTimeout(t); delete P[n]; delete R[n]; f(v); }; P[n] = end(r); R[n] = end(no); if (ws.readyState !== 1) return R[n](Error('the browser closed')); ws.send(JSON.stringify({ id: n, method, params })); });
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{const $=i=>document.getElementById(i);const w=async f=>{const t=Date.now();while(!(()=>{try{return f()}catch{}})()){if(Date.now()-t>40000)throw Error('timeout '+f);await new Promise(r=>setTimeout(r,40))}};${x}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result.exceptionDetails) throw Error(r.result.exceptionDetails.exception.description); return r.result.result.value; };
  await send('Inspector.enable'); await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: W / 1920, mobile: false }); await send('Page.addScriptToEvaluateOnNewDocument', { source: SHIM });
  mkdirSync(join(OUT, name), { recursive: true });
  await send('Page.navigate', { url: `${URL0}?scene=${s.scene}` }); await z(400);
  await ev(`await w(()=>$('loading').hidden);document.querySelector('[name=level][value="3"]').click();await w(()=>S_().S.level===3&&$('switching').hidden);await new Promise(r=>setTimeout(r,900));await w(()=>$('switching').hidden);
    const r=await (${direct})('${name}',${JSON.stringify(s)},${W},${LINES});__freeze();await new Promise(r=>setTimeout(r,120));for(let i=0;i<45;i++)SHOOT(0);return r`).then((r) => console.log(name, JSON.stringify(r)));
  for (let i = 0, end = String(NTH).includes(',') ? Math.max(...NTH.split(',').map(Number)) + 1 : s.n; i < end; i++) { const b = await ev(`const r=SHOOT(${i});return ${String(NTH).includes(',') ? NTH.split(',').includes(String(i)) : i % NTH === 0} ? r : ''`); if (b) writeFileSync(join(OUT, name, String(i).padStart(4, '0') + '.jpg'), Buffer.from(b, 'base64')); }
  console.log('done', name);
} catch (e) { console.error('FAILED', name, e.message); process.exitCode = 1; } finally { if (c.exitCode === null && c.signalCode === null) { c.kill(); await gone; } srv.close(); rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
