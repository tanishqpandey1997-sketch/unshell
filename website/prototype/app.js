import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PATHS, SCENES, REACT, JOIN, CUT_IN } from './content.js';
import { SIM } from './simulation.js';
import { Person, geometry, movesFrom } from './people.js';
import { roomMaterial, reflections, dress, peopleLook, beamMaterial, finest, mirrors } from './surfaces.js';

/* ================= Helpers ================= */
const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ================= Content ================= */
// depth = how many follow-ups one question can get. help and mode are the suggested support at that level.
const LEVELS = [
  { name: 'Comfort', hint: 'A small, friendly audience. Your full script stays in view.', phone: 0, bored: .04, nod: .55, lean: .2, firstQ: 28, gap: 30, interrupt: 0, depth: 1, help: 'full', mode: 'single', limit: 0, energy: .8 },
  { name: 'Normal', hint: 'A mixed room. Key points only, and one follow-up per question.', phone: .12, bored: .22, nod: .3, lean: .2, firstQ: 24, gap: 26, interrupt: 0, depth: 1, help: 'points', mode: 'cross', limit: 0, energy: .6 },
  { name: 'Pressure', hint: 'A bigger crowd, phones out, harder questions, two follow-ups each.', phone: .3, bored: .32, nod: .12, lean: .25, firstQ: 18, gap: 20, interrupt: .012, depth: 2, help: 'points', mode: 'cross', limit: 0, energy: .45 },
  { name: 'Hot seat', hint: 'No notes. Interruptions, three follow-ups each and 45 seconds to answer.', phone: .2, bored: .28, nod: .05, lean: .35, firstQ: 12, gap: 15, interrupt: .03, depth: 3, help: 'off', mode: 'cross', limit: 45, energy: .3 }
];
const FEELINGS = ['Calm', 'Fine', 'Uneasy', 'Nervous', 'Very nervous'];
const HELP = { full: 'Full script', points: 'Key points', off: 'No notes' };
const MODE = { cross: 'Cross-questions', single: 'One at a time', off: 'None' };

const ROOMS = {
  boardroom: { name: 'Boardroom', counts: [4, 6, 8, 9] },
  classroom: { name: 'Lecture hall', counts: [10, 18, 26, 36] },
  meeting: { name: 'Meeting room', counts: [3, 5, 6, 6] },
  stage: { name: 'Stage', counts: [160, 380, 700, 1100] }
};
const SC = () => SCENES[S.scene];

const FILLERS = ['um', 'umm', 'uh', 'uhh', 'er', 'like', 'basically', 'actually', 'literally'];
const STOP = new Set('about after again against because before being between could doesn their there these thing things think those through which while would should really something everything people actually basically'.split(' '));

/* 3D cast, one file per person in assets/people3d. f = woman, m = man: the voice follows it.
   Every seat gets a different person until the room's cast runs out. */
const ROOM_CAST = {
  boardroom: ['m7', 'f1', 'm2', 'f3', 'm5', 'f4', 'm4', 'f2', 'm3'],
  classroom: ['f13', 'm10', 'f7', 'm14', 'f12', 'm16', 'f8', 'm19', 'f10', 'm20', 'f15', 'm13', 'f5', 'm12', 'f9', 'm15', 'f14', 'm8', 'f11', 'm17', 'f16', 'm18', 'f6', 'm9'],
  meeting: ['f11', 'm6', 'f15', 'm12', 'f1', 'm9'],
  stage: ['f16', 'm10', 'f7', 'm16', 'f12', 'm20', 'f13', 'm14', 'f10', 'm19', 'f8', 'm13']
};
const castName = (id) => (id[0] === 'f' ? 'f' : 'm');
const MEETING_SEATS = { 3: [1, 2, 4], 4: [1, 2, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
// The rooms carry their own baked light; these lights are for the people. The key comes from the windows.
// [sky, bounce, strength, key colour, strength, from, looks at, half the size its shadows cover, rim colour, rim strength]
const ROOM_LIGHT = {
  boardroom: ['#fffaf2', '#a98f78', 2.0, '#fff0da', 2.5, [-4.2, 3.6, .8], [0, .7, -3.6], 4.6, '#fff3e2', .2],
  classroom: ['#fffaf2', '#b8a68f', 2.05, '#fff3e2', 2.3, [6, 6.5, 2.2], [0, 1.1, -4.8], 7, '#eaf2ff', .18],
  meeting: ['#ffffff', '#b8aa98', 2.05, '#f3f6ff', 2.3, [4.4, 3.6, .6], [0, .7, -2.7], 3.6, '#eef5ff', .2],
  stage: ['#5a74e6', '#10143a', 1.25, '#dfe8ff', 2.3, [1.5, 6, 5], [0, 1, -5], 6, '#6aa8ff', 2.2]
};
// where each room's reflections are taken from, and the box they are fitted to
const ROOM_BOX = {
  boardroom: [[-3.55, 0, -8.9], [3.5, 3.1, 1.6], [0, 1.35, -3.6]],
  classroom: [[-5.5, 0, -11.2], [5.55, 4.2, 1.8], [0, 2.2, -4]],
  meeting: [[-3.5, 0, -6.8], [3.55, 3, 1.6], [0, 1.4, -2.6]],
  stage: [[-22, 0, -32], [22, 14, 8], [0, 3, -4]]
};

/* ================= Renderer, scene, camera ================= */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.xr.enabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement);
const ANISO = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, .05, 200);
camera.rotation.order = 'YXZ';
const rig = new THREE.Group();
rig.add(camera);
scene.add(rig);

function frameView() {
  camera.aspect = innerWidth / innerHeight;
  const hfov = THREE.MathUtils.degToRad(camera.aspect < .8 ? 96 : 84);
  camera.fov = camera.aspect < 1.25 ? Math.min(105, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / camera.aspect))) : 68;
  const lobby = document.getElementById('lobby');
  const open = lobby && !lobby.hidden;
  const r = open ? lobby.getBoundingClientRect() : null;
  if (open && innerWidth > 760) camera.setViewOffset(innerWidth + r.right, innerHeight, 0, 0, innerWidth, innerHeight);
  else if (open) { const sheet = Math.max(0, innerHeight - r.top); camera.setViewOffset(innerWidth, innerHeight + sheet, 0, sheet, innerWidth, innerHeight); }
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; renderer.setSize(innerWidth, innerHeight); frameView(); });

/* ================= Assets ================= */
const castCache = {}, roomCache = {}, faces = {};
let moves = null;

function setProgress(label, f) {
  $('loading-label').textContent = label;
  $('loading-bar').style.width = Math.round(clamp(f, 0, 1) * 100) + '%';
}
// Headset Wi-Fi drops requests, and sometimes goes silent without an error. If nothing at all
// arrives for ten seconds, give up on the request and ask again. A slow download is left alone.
const retry = (get, left = 4) => get().catch((e) => { if (!left) throw e; return new Promise((go) => setTimeout(go, 700)).then(() => retry(get, left - 1)); });
const SILENT = 10000;
let lastByte = 0;
const grab = (u) => retry(async () => {
  const stop = new AbortController(), began = performance.now();
  const watch = setInterval(() => { if (performance.now() - Math.max(lastByte, began) > SILENT) stop.abort(); }, 1000);
  try {
    const x = await fetch(u, { signal: stop.signal });
    if (!x.ok) throw new Error(x.status + ' ' + u);
    const parts = [], body = x.body.getReader();
    for (;;) {
      lastByte = performance.now();
      const { done, value } = await body.read();
      if (done) break;
      parts.push(value);
    }
    return new Blob(parts, { type: x.headers.get('content-type') || '' });
  } finally { clearInterval(watch); }
});
const getJson = (u) => grab(u).then((b) => b.text()).then(JSON.parse);
const getPicture = (u) => grab(u).then((b) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(b); }));
async function getScene(dir, file) {
  const text = await (await grab(dir + file)).text(), urls = {};
  await Promise.all((JSON.parse(text).images || []).map(async (i) => { urls[dir + i.uri] = URL.createObjectURL(await grab(dir + i.uri)); }));
  const from = new THREE.LoadingManager();
  from.setURLModifier((u) => urls[u] || u);
  try { return await new GLTFLoader(from).parseAsync(text, dir); } finally { Object.values(urls).forEach((u) => URL.revokeObjectURL(u)); }
}
function loadMoves() {
  moves ||= Promise.all(['f', 'm'].map((x) => getJson(`assets/people3d/moves-${x}.json`))).then(([f, m]) => ({ f: movesFrom(f), m: movesFrom(m) }));
  moves.catch(() => { moves = null; });
  return moves;
}
// big rooms use smaller pictures, so a headset's memory is never the problem
function loadCast(id, size = 1) {
  const key = id + '@' + size;
  castCache[key] ||= Promise.all([getJson(`assets/people3d/${id}.json`), getPicture(`assets/people3d/${id}.webp`),
    getPicture(`assets/people3d/${id}-face.webp`).catch(() => null)]).then(([json, im, face]) => { // the portrait comes too, so a question card is never blank
    URL.revokeObjectURL(im.src);
    if (face) faces[id] = face.src;
    const c = document.createElement('canvas');
    c.width = im.width * size; c.height = im.height * size;
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, ANISO);
    return { id, json, geo: { near: geometry(json.near), mid: geometry(json.mid) }, mat: dress(new THREE.MeshLambertMaterial({ map: t, alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide, toneMapped: false,
      // soft hair edges without letting the page behind the canvas shine through
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })) };
  });
  castCache[key].catch(() => { delete castCache[key]; });
  return castCache[key];
}
const castOf = (room, level) => ROOM_CAST[room].slice(0, room === 'stage' ? 99 : ROOMS[room].counts[level]);
function loadRoom(id) {
  if (!roomCache[id]) {
    roomCache[id] = Promise.all([
      getScene('assets/rooms/', `${id}.scene.json`),
      getJson(`assets/rooms/${id}.json`)
    ]).then(([gltf, info]) => {
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const map = o.material.map || o.material.emissiveMap;
        if (map) map.anisotropy = ANISO;
        if (/^view/.test(o.name)) o.material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
        else {
          const g = o.geometry, surf = g.attributes.color || new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 3), 3, true);
          g.setAttribute('surf', surf); g.deleteAttribute('color');
          o.material = roomMaterial(map, { hall: id === 'stage' }); o.receiveShadow = true;
        }
        if (/^view/.test(o.name) && !/screen/.test(o.name)) { // the skyline must fill the window from every seat and angle
          o.scale.x *= 3; map.wrapS = THREE.MirroredRepeatWrapping; map.repeat.x = 3; map.offset.x = -1; map.needsUpdate = true;
        }
      });
      const [lo, hi, at] = ROOM_BOX[id].map((a) => new THREE.Vector3(...a));
      return { scene: gltf.scene, info, see: () => { info.mirror ||= reflections(renderer, gltf.scene, new THREE.Box3(lo, hi), at); } };
    });
    roomCache[id].catch(() => { delete roomCache[id]; });
  }
  return roomCache[id];
}

/* ================= People ================= */
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false });
const shadowGeo = new THREE.PlaneGeometry(.95, .6).rotateX(-Math.PI / 2);
const sky = new THREE.HemisphereLight(), key = new THREE.DirectionalLight();
scene.add(sky, key, key.target);
function lightPeople(room) {
  const [a, b, n, c, m, at, to, half, rim, rimK] = ROOM_LIGHT[room];
  sky.color.set(a); sky.groundColor.set(b); sky.intensity = n;
  key.color.set(c); key.intensity = m; key.position.set(...at); key.target.position.set(...to);
  peopleLook.uRim.value.set(rim); peopleLook.uRimK.value = rimK; peopleLook.uDeep.value = room === 'stage' ? .35 : .22;
  Object.assign(key.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: .5, far: 22 });
  key.shadow.camera.updateProjectionMatrix();
  castShadows();
}
// Real shadows are the costliest part of the picture, so a headset keeps the soft ones under each person instead
key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .018; key.shadow.radius = 3;
const pace = { sum: 0, n: 0, slow: 0, eased: 0 };
function castShadows() {
  const vrOn = renderer.xr.isPresenting;
  finest.value = vrOn || pace.eased > 1 ? 0 : 1; mirrors.value = pace.eased > 2 ? 0 : 1;
  key.castShadow = !pace.eased && !vrOn;
}
const phoneGeo = new THREE.BoxGeometry(.075, .15, .009), phoneMat = [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshBasicMaterial({ color: i === 5 ? '#dbe8ff' : '#16181d', toneMapped: false }));
function person(asset, clips, seatInfo, persona, n) {
  const gender = castName(asset.id), body = new Person(asset, clips[gender], seatInfo.z < -4.6), g = body.group;
  g.position.set(seatInfo.x + Math.sin(seatInfo.ry) * SIT.out, seatInfo.y + SIT.up, seatInfo.z + Math.cos(seatInfo.ry) * SIT.out);
  g.rotation.y = seatInfo.ry;
  const s = rand(.97, 1.02);
  g.scale.setScalar(s);
  const sh = new THREE.Mesh(shadowGeo, shadowMat);
  sh.position.set(0, .006 - SIT.up, .12);
  g.add(sh);
  const phone = new THREE.Mesh(phoneGeo, phoneMat);
  phone.visible = false;
  g.add(phone);
  const p = { g, body, phone, id: asset.id, persona: { ...persona, gender, idx: n }, seat: n, phase: Math.random() * 10, state: 'attentive', until: 0, moveAt: 0, glance: 0, glanceAt: rand(2, 12), slow: seatInfo.z < -4.6, owed: 0 };
  body.play(pick(CALM), { fade: 0 });
  p.moveAt = now + rand(4, 16);
  return p;
}
const SIT = { out: .06, up: 0 };
const CALM = ['breathe', 'neutral1', 'neutral2', 'relaxed'], RESTLESS = ['look', 'face', 'waiting', 'think'];
// just above the hair, where the voice, the dots and the ring belong
function headPos(p, v) { p.body.localPoint(p.body.b.Head, v); v.y += .2; return p.g.localToWorld(v); }

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _cam = new THREE.Vector3();
function nextState(p, L) {
  const w = [['attentive', 1], ['nod', L.nod], ['lean', L.lean], ['phone', L.phone + L.bored * .6]];
  let r = Math.random() * w.reduce((a, b) => a + b[1], 0);
  let s = 'attentive';
  for (const [n, x] of w) { if ((r -= x) <= 0) { s = n; break; } }
  p.state = s;
  p.until = now + (s === 'phone' ? rand(6, 14) : rand(3, 9));
}
const _eye = new THREE.Vector3(), _askEye = new THREE.Vector3();
function updatePerson(p, dt, L, asker, i) {
  if (p !== asker && p.state !== 'raise' && p.state !== 'ask' && now > p.until) nextState(p, L);
  // the back rows move at half the rate; nobody can tell, and the headset keeps up
  p.owed += dt;
  if (p.slow && (frameNo + i) % 2) return;
  dt = p.owed; p.owed = 0;
  const asking = p.state === 'raise' || p.state === 'ask';
  if (now > p.moveAt) {
    p.body.play(pick(Math.random() < .25 + L.bored ? RESTLESS : CALM), { fade: .9 });
    p.moveAt = now + rand(7, 15);
  }
  // eyes drift off now and then, more so in a tougher room
  if (now > p.glanceAt) { p.glance = now + rand(1.2, 3); p.side = rand(-2.4, 2.4); p.glanceAt = now + rand(6, 16) * (1.3 - L.bored * 2); }
  _eye.copy(_cam);
  if (asker?.g && asker !== p && S.q?.phase === 'speak' && (p.seat * 7 + (S.q.n || 0)) % 5 < 3) _eye.copy(_askEye);
  else if (!asking && now < p.glance) { _eye.x += p.side; _eye.y -= .5; }
  const nod = p.state === 'nod' && !REDUCED ? Math.max(0, Math.sin(now * 5 + p.phase)) * .11 : 0;
  const speaking = p === asker && S.q?.phase === 'speak' && !S.paused;
  p.body.update(REDUCED ? dt * .4 : dt, {
    eye: _eye, look: asking ? 1 : .85, nod: nod + (speaking && !REDUCED ? Math.sin(now * 3.1) * .035 : 0), talk: speaking ? 1 : 0,
    raise: p.state === 'raise' ? 1 : 0, phone: p.state === 'phone' ? 1 : 0, lean: p.state === 'lean' || asking ? .1 : 0
  });
  const ph = p.phone;
  ph.visible = p.body.arm.phone > .55;
  if (ph.visible) { const h = p.body.b.R_Hand; p.body.localPoint(h, ph.position); p.body.global(h, ph.quaternion); p.body.localPoint(p.body.b.R_Finger2, _v); ph.position.lerp(_v, .85); ph.position.y += .035; ph.position.z += .022; ph.rotation.set(-.55, .1, .12); }
}

/* ================= Rooms ================= */
let room = null, buildToken = 0, floorY = 0, frameNo = 0;

function seatedRoom(g, info, n, cast, clips) {
  const roles = SC().roles;
  let seats = info.seats;
  if (S.room === 'meeting') seats = MEETING_SEATS[n].map((i) => seats[i]);
  const people = [];
  seats.slice(0, n).forEach((s, k) => {
    const p = person(cast[k % cast.length], clips, s, { role: roles[k % roles.length] }, k + 1);
    g.add(p.g); people.push(p);
  });
  return { people };
}

function buildStage(g, n, level, cast, clips) {
  scene.background = new THREE.Color('#05081f');
  scene.fog = null;
  // light beams over the crowd: four from the stage, five from the rig above it
  const beams = [];
  const beam = (x, y, z, tx, tz, wide, tint, k) => {
    const P = new THREE.Vector3(x, y, z), dir = P.clone().sub(new THREE.Vector3(tx, 0, tz)), len = dir.length(), mat = beamMaterial();
    mat.uniforms.uTint.value.set(tint); mat.uniforms.uK.value = k;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.13, wide, len, 28, 1, true).translate(0, -len / 2, 0), mat);
    c.position.copy(P); c.quaternion.setFromUnitVectors(_v.set(0, 1, 0), dir.normalize()); c.renderOrder = 5; g.add(c);
    beams.push({ c, mat, home: c.quaternion.clone(), at: Math.random() * 6 });
  };
  for (const x of [-6, -3, 3, 6]) beam(x, 6.85, -1.5, x * 1.5, -15, 1.7, Math.abs(x) === 6 ? '#3d86ff' : '#e4edff', .2);
  for (const i of [-4, -2, 0, 2, 4]) beam(i * 2.875, 7.7, -9, i * 2.4, -11.5, 1.25, i % 4 ? '#e4edff' : '#3d86ff', .17);
  // The front rows are full 3D people. Further back, each fan is a moving picture of one of them, taken when the stage opens.
  const { tex, aspect, cells, poses } = crowdPictures(cast, clips);
  const fans = [], FRONT = Math.min(26, Math.round(n * .22));
  n -= FRONT;
  for (let i = 0; i < FRONT; i++) {
    const a = cast[i % cast.length], body = new Person(a, clips[castName(a.id)], i > 11), row = i < 8 ? 0 : i < 16 ? 1 : 2, k = i - [0, 8, 16][row], of = [8, 8, 10][row];
    body.group.position.set((k + .5 - of / 2) * [.95, 1.05, 1.1][row] + rand(-.16, .16) + (row % 2) * .4, 0, -3.8 - row * .95 + rand(-.2, .2));
    body.group.scale.setScalar(rand(.96, 1.04));
    body.play(pick(STAND), { fade: 0 });
    g.add(body.group);
    fans.push({ body, at: rand(1, 6), phase: Math.random() * 9 });
  }
  const FH = 2.3;
  const geo = new THREE.PlaneGeometry(FH * aspect, FH).translate(0, FH / 2, 0);
  const cell = new Float32Array(n), shade = new Float32Array(n);
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uT: { value: 0 }, uCells: { value: new THREE.Vector2(cells, poses) }, uLight: { value: new THREE.Color('#c9cfee') }, uFog: { value: new THREE.Color('#05081f') } },
    vertexShader: `attribute float aCell; attribute float aShade; uniform vec2 uCells; uniform float uT; varying vec2 vUv; varying float vShade; varying float vFog; varying vec3 vAt;
      void main(){ float f = mod(uT + aShade * 97.0, uCells.y * 2.0 - 2.0); f = floor(f > uCells.y - 1.0 ? uCells.y * 2.0 - 2.0 - f : f); vUv = vec2((uv.x + aCell) / uCells.x, (uv.y + f) / uCells.y); vShade = aShade;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vFog = smoothstep(5.0, 30.0, -mv.z); vAt = vec3(instanceMatrix[3].xz, uv.y);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 uLight; uniform vec3 uFog; varying vec2 vUv; varying float vShade; varying float vFog; varying vec3 vAt; uniform vec2 uCells;
      float a(float x, float y){ return texture2D(map, vUv + vec2(x, y) / uCells).a; }
      void main(){ vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard; c.rgb /= c.a;
        float edge = clamp(1. - a(0., .014), 0., 1.) + .55 * clamp(2. - a(.022, .004) - a(-.022, .004), 0., 1.); // the rig behind draws a thin line of light around them
        float pool = .72 + .5 * smoothstep(.2, 1., sin(vAt.x * .92 + 1.2) * sin(vAt.y * .8 + .6)); // some stand in a beam, some between
        vec3 lit = c.rgb * uLight * vShade * pool * mix(.35, 1., smoothstep(.05, .6, vAt.z)) + mix(vec3(.12, .32, 1.), vec3(.75, .87, 1.), step(.5, fract(vAt.x * .37))) * edge * smoothstep(.35, .7, vAt.z) * .22;
        gl_FragColor = vec4(mix(lit, uFog, vFog * 0.72), 1.0);
        #include <colorspace_fragment>
      }`
  });
  const crowdMesh = new THREE.InstancedMesh(geo, mat, n);
  const base = [], phase = [], size = [];
  const depth = Math.min(24, 6 + n / 30);
  for (let i = 0; i < n; i++) {
    const z = -6.9 - Math.pow(Math.random(), 1.2) * depth;
    const spread = Math.min(19, 3.6 + (-z) * .6);
    base.push([rand(-spread, spread), z]); phase.push(Math.random() * 6.28); size.push(rand(.92, 1.08));
    cell[i] = Math.floor(Math.random() * cells);
    shade[i] = rand(.55, 1) * (z > -8 ? 1 : .85);
  }
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1));
  geo.setAttribute('aShade', new THREE.InstancedBufferAttribute(shade, 1));
  crowdMesh.frustumCulled = false;
  g.add(crowdMesh);
  // phone lights
  const pts = Math.floor(n * .18);
  const pg = new THREE.BufferGeometry();
  const arr = new Float32Array(pts * 3);
  for (let i = 0; i < pts; i++) { const b = base[i * 5 % n]; arr.set([b[0] + .18, 1.95, b[1] + .05], i * 3); }
  pg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const pm = new THREE.PointsMaterial({ color: '#eaf3ff', size: .16, map: glowDot(), depthWrite: false, blending: THREE.AdditiveBlending, transparent: true, opacity: .8, toneMapped: false });
  g.add(new THREE.Points(pg, pm));

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const crowd = {
    energy: LEVELS[level].energy, boost: 0, quietUntil: 0,
    update(dt) {
      this.boost = Math.max(0, this.boost - dt * .25);
      let e = this.energy + this.boost + (mic.level || 0) * 2;
      if (now < this.quietUntil) e = .05;
      e = clamp(e, 0, 1.4);
      const amp = REDUCED ? 0 : e * .07;
      mat.uniforms.uT.value += REDUCED ? 0 : dt * (2 + e * 9);
      if (!REDUCED) beams.forEach((b) => { b.mat.uniforms.uT.value = now; b.c.quaternion.copy(b.home).multiply(q.setFromAxisAngle(_v.set(0, 0, 1), Math.sin(now * .25 + b.at) * .07)); });
      fans.forEach((f, i) => {
        if (now > f.at) { const hot = now > this.quietUntil && Math.random() < e * .95; f.body.play(pick(hot ? WILD : STAND), { fade: .5 }); f.at = now + rand(3, 7); }
        f.owed = (f.owed || 0) + dt;
        if (i > 11 && (frameNo + i) % 2) return;
        f.body.update(REDUCED ? f.owed * .3 : f.owed, { eye: _cam, look: .8 }); f.owed = 0;
      });
      for (let i = 0; i < n; i++) {
        const [x, z] = base[i];
        const y = Math.max(0, Math.sin(now * (3 + e * 2) + phase[i])) * amp;
        q.setFromAxisAngle(_v.set(0, 1, 0), Math.atan2(_cam.x - x, _cam.z - z) * .6);
        m4.compose(ps.set(x, y, z), q, sc.set(size[i], size[i], 1));
        crowdMesh.setMatrixAt(i, m4);
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
      mat.uniforms.uLight.value.set(now < this.quietUntil ? '#8d93b8' : '#c9cfee');
      pm.opacity = (now < this.quietUntil ? .15 : .5 + .3 * Math.sin(now * 2)) * (this.phones ? 1.6 : 1);
      if (this.phones && now > this.phonesUntil) this.phones = false;
    }
  };
  return { people: [], fans, crowd, span: [-.95, .95] };
}
let dot = null;
function glowDot() {
  if (dot) return dot;
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64;
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(.22, 'rgba(255,255,255,.9)'); gr.addColorStop(.4, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); dot = new THREE.CanvasTexture(c); return dot;
}
const STAND = ['idle', 'clap1', 'idle', 'clap2'], WILD = ['cheer1', 'cheer2', 'cheer3', 'clap1', 'clap2'];
let pictures = null;
function crowdPictures(cast, clips) {
  if (pictures) return pictures;
  const cells = cast.length, poses = 6, w = 170, h = 340, rt = new THREE.WebGLRenderTarget(cells * w, poses * h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.575, .575, 2.3, 0, .1, 20);
  sc.add(new THREE.HemisphereLight('#ffffff', '#3a3f66', 2.4)); const d = new THREE.DirectionalLight('#ffffff', 1.6); d.position.set(0, 4, 4); sc.add(d);
  cam.position.set(0, .35, 8); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const xr = renderer.xr.enabled, old = renderer.getRenderTarget(), bg = new THREE.Color(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear;
  renderer.getClearColor(bg); renderer.xr.enabled = false; renderer.autoClear = false;
  renderer.setRenderTarget(rt); renderer.setClearColor('#05081f', 0); renderer.clear();
  cast.forEach((a, i) => {
    const p = new Person(a, clips[castName(a.id)], true);
    a.mat.blending = THREE.NoBlending; // this once, the see-through parts matter
    sc.add(p.group);
    p.play(i % 3 ? 'cheer' + (1 + i % 3) : 'clap1', { fade: 0, at: 0 });
    for (let k = 0; k < poses; k++) {
      p.update(k ? .22 : .4, { eye: cam.position, look: .5 });
      rt.viewport.set(i * w, k * h, w, h); rt.scissor.copy(rt.viewport); rt.scissorTest = true;
      renderer.setRenderTarget(rt); renderer.render(sc, cam);
    }
    sc.remove(p.group); p.dispose();
    a.mat.blending = THREE.CustomBlending;
  });
  rt.scissorTest = false;
  renderer.setRenderTarget(old); renderer.setClearColor(bg, alpha); renderer.autoClear = auto; renderer.xr.enabled = xr;
  pictures = { tex: rt.texture, aspect: w / h, cells, poses };
  return pictures;
}

function disposeRoom(r) {
  for (const p of r.people.concat(r.fans || [])) p.body.dispose();
  r.group.traverse((o) => {
    if (o.userData.keep) return;
    if (o.material?.isShaderMaterial) o.material.dispose();
    if (o.isMesh || o.isPoints) { if (!o.isSkinnedMesh && o.geometry !== shadowGeo && o.geometry !== phoneGeo) o.geometry.dispose(); }
  });
}

async function buildRoom() {
  const token = ++buildToken;
  const id = S.room;
  const first = !room;
  if (!first) $('switching').hidden = false;
  try {
    const small = id === 'boardroom' || id === 'meeting' ? 1 : .5;
    const parts = [loadRoom(id), loadMoves(), ...castOf(id, S.level).map((c) => loadCast(c, small))];
    let got = 0;
    if (first) parts.forEach((x) => x.then(() => { if (token === buildToken) setProgress(`Loading the ${ROOMS[id].name.toLowerCase()}…`, ++got / parts.length); }, () => { /* reported below */ }));
    const [loaded, clips, ...cast] = await Promise.all(parts);
    if (token !== buildToken) return;
    if (room) { scene.remove(room.group); room.group.remove(room.shell); disposeRoom(room); }
    const g = new THREE.Group();
    loaded.scene.traverse((o) => { o.userData.keep = true; });
    loaded.see();
    g.add(loaded.scene);
    const n = ROOMS[id].counts[S.level];
    let r;
    if (id === 'stage') r = buildStage(g, n, S.level, cast, clips);
    else { scene.background = new THREE.Color('#e9e4dd'); r = seatedRoom(g, loaded.info, n, cast, clips); }
    lightPeople(id);
    scene.add(g);
    for (const a of Object.values(castCache)) a.then((x) => { if (!cast.includes(x)) x.mat.map.dispose(); }).catch(() => {}); // free the last room's pictures
    floorY = id === 'stage' ? loaded.info.deck : 0;
    rig.position.y = floorY;
    if (!renderer.xr.isPresenting) camera.position.set(0, 1.62, 0);
    room = { group: g, shell: loaded.scene, ...r };
    for (const p of room.people) { p.until = 0; nextState(p, LEVELS[S.level]); }
    if (!room.span) {
      let a = Infinity, b = -Infinity;
      for (const p of room.people) {
        const yaw = Math.atan2(p.g.position.x, -p.g.position.z);
        a = Math.min(a, yaw); b = Math.max(b, yaw);
      }
      room.span = [a - .15, b + .15];
    }
    $('loading').hidden = true;
    // warm the cache for the other rooms
    if (first) setTimeout(() => Object.keys(ROOMS).forEach((k) => { const quiet = () => { /* tried again when the room is opened */ }; loadRoom(k).catch(quiet); if (k !== id) castOf(k, 0).forEach((c) => ['json', 'webp'].forEach((x) => fetch(`assets/people3d/${c}.${x}`).catch(quiet))); }), 600);
  } catch (e) {
    console.error(e);
    if (token !== buildToken) return;
    $('loading').hidden = false;
    setProgress("This room didn't load. Check your connection and reload the page.", 0);
  } finally {
    if (token === buildToken) $('switching').hidden = true;
  }
}

// Same room, different scenario: the same people take on new roles.
function setRoles() {
  const roles = SC().roles;
  if (roles && room) for (const p of room.people) p.persona.role = roles[(p.seat - 1) % roles.length];
}

/* ================= Audio ================= */
const audio = { ctx: null, master: null, nodes: [] };
let brown = null, white = null;
function initAudio() {
  if (audio.ctx) { audio.ctx.resume?.(); return; }
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new C();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = .9;
    audio.master.connect(audio.ctx.destination);
    const sr = audio.ctx.sampleRate, len = sr * 3;
    brown = audio.ctx.createBuffer(1, len, sr);
    white = audio.ctx.createBuffer(1, len, sr);
    const b = brown.getChannelData(0), w = white.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const r = Math.random() * 2 - 1;
      w[i] = r;
      last = (last + .02 * r) / 1.02;
      b[i] = last * 3.5;
    }
  } catch (e) { audio.ctx = null; }
}
function setPos(node, x, y, z) {
  if (node.positionX) { node.positionX.value = x; node.positionY.value = y; node.positionZ.value = z; }
  else node.setPosition(x, y, z);
}
function panner(pos) {
  const p = audio.ctx.createPanner();
  p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.5; p.rolloffFactor = .7;
  setPos(p, pos.x, pos.y, pos.z);
  p.connect(audio.master);
  return p;
}
function loop(buf) { const s = audio.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; }
function stopAmbience() {
  for (const n of audio.nodes) { try { n.stop ? n.stop() : n.disconnect(); } catch (e) { /* already stopped */ } }
  audio.nodes = [];
  audio.lp = null;
}
function startAmbience() {
  if (!audio.ctx) return;
  stopAmbience();
  const c = audio.ctx, stage = S.room === 'stage';
  const hum = loop(brown), lp = c.createBiquadFilter(), hg = c.createGain();
  lp.type = 'lowpass'; lp.frequency.value = stage ? 1600 : 380;
  hg.gain.value = stage ? .16 + S.level * .02 : .05;
  hum.connect(lp).connect(hg).connect(audio.master);
  audio.lp = lp;
  const mur = loop(white), bp = c.createBiquadFilter(), mg = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  bp.type = 'bandpass'; bp.frequency.value = stage ? 900 : 650; bp.Q.value = .8;
  const base = { boardroom: .004, classroom: .012, meeting: .006, stage: .05 }[S.room] * (1 + S.level * .6);
  mg.gain.value = base;
  lfo.frequency.value = .23; lg.gain.value = base * .6;
  lfo.connect(lg).connect(mg.gain); lfo.start();
  const centre = new THREE.Vector3(0, 1.2, stage ? -8 : -3.5);
  mur.connect(bp).connect(mg).connect(panner(centre));
  audio.nodes.push(hum, mur, lfo, lp, hg, bp, mg, lg);
}
function chime(pos) {
  if (!audio.ctx) return;
  const c = audio.ctx, p = panner(pos), t = c.currentTime;
  [[660, 0], [990, .12]].forEach(([f, d]) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.22, t + d + .02); g.gain.exponentialRampToValueAtTime(.001, t + d + .6);
    o.connect(g).connect(p); o.start(t + d); o.stop(t + d + .7);
  });
}
function tap() {
  if (!audio.ctx) return;
  const c = audio.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.frequency.value = 520; g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.001, t + .08);
  o.connect(g).connect(audio.master); o.start(t); o.stop(t + .09);
}
function cheer() {
  if (!audio.ctx) return;
  const c = audio.ctx, s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
  s.buffer = white; bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = .6;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .5); g.gain.exponentialRampToValueAtTime(.001, t + 3.2);
  s.connect(bp).connect(g).connect(panner(new THREE.Vector3(0, 1.2, -8)));
  s.start(t); s.stop(t + 3.3);
}
function monitorCut() {
  if (!audio.lp || !audio.ctx) return;
  const t = audio.ctx.currentTime, f = audio.lp.frequency;
  f.setValueAtTime(f.value, t); f.linearRampToValueAtTime(250, t + .2); f.setValueAtTime(250, t + 5); f.linearRampToValueAtTime(1600, t + 5.6);
  if (audio.master) { audio.master.gain.setValueAtTime(.9, t); audio.master.gain.linearRampToValueAtTime(.25, t + .2); audio.master.gain.setValueAtTime(.25, t + 5); audio.master.gain.linearRampToValueAtTime(.9, t + 5.6); }
}
function updateListener() {
  const l = audio.ctx?.listener;
  if (!l) return;
  camera.getWorldPosition(_v);
  camera.getWorldDirection(_v2);
  if (l.positionX) {
    l.positionX.value = _v.x; l.positionY.value = _v.y; l.positionZ.value = _v.z;
    l.forwardX.value = _v2.x; l.forwardY.value = _v2.y; l.forwardZ.value = _v2.z;
    l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
  } else { l.setPosition(_v.x, _v.y, _v.z); l.setOrientation(_v2.x, _v2.y, _v2.z, 0, 1, 0); }
}

/* ================= Voice ================= */
let voices = [];
const FEMALE = /samantha|victoria|karen|moira|tessa|veena|fiona|serena|susan|zira|hazel|catherine|kate|allison|ava|nicky|lekha|isha|female|woman|aria|jenny|sonia|neerja|heera|google uk english female/i;
const MALE = /daniel|alex|fred|rishi|tom|oliver|arthur|aaron|gordon|david|mark|ravi|guy|ryan|prabhat|george|male|google uk english male/i;
const loadVoices = () => { try { voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang)); } catch (e) { voices = []; } };
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
let sayTimer = 0;
/* Recorded lines, one file per scenario in four voices, played from where the person sits.
   The browser's own voice is only the backup: headset browsers often have none. */
const clips = {};
function loadVoice(id) {
  if (!audio.ctx) return Promise.resolve();
  for (const k of Object.keys(clips)) if (k !== 'common' && k !== id) delete clips[k]; // one scenario at a time, to save memory
  return clips[id] ||= (async () => {
    const [t, b] = await Promise.all([getJson(`assets/voices/${id}.json`), grab(`assets/voices/${id}.mp3`).then((x) => x.arrayBuffer())]);
    t.buf = await audio.ctx.decodeAudioData(b);
    if (clips[id]) clips[id].ready = t;
  })().catch((e) => { console.warn('voices', id, e); delete clips[id]; });
}
const loadLines = () => Promise.all([loadVoice('common'), loadVoice(S.scene)]);
function clipOf(line, persona) {
  for (const id of ['common', S.scene]) {
    const t = clips[id]?.ready;
    if (!t) continue;
    if (persona.me) { const i = t.me.indexOf(line); if (i >= 0) return [t.buf, ...t.own[i]]; continue; }
    const i = t.ask.indexOf(line);
    if (i >= 0) return [t.buf, ...t[persona.gender === 'f' ? 'f' : 'm'][(persona.idx || 0) % 2][i]];
  }
  return null;
}
let playing = [];
function playClips(list, pos, onEnd) {
  const c = audio.ctx, out = c.createGain();
  out.gain.value = 2.1;
  if (pos) { const p = panner(pos); p.refDistance = 2; p.rolloffFactor = .45; out.connect(p); } else { out.gain.value = 1; out.connect(audio.master); }
  let t = c.currentTime + .05;
  playing = list.map(([buf, at, len]) => {
    const n = c.createBufferSource();
    n.buffer = buf; n.connect(out); n.start(t, at, len); t += len + .12;
    return n;
  });
  playing[playing.length - 1].onended = onEnd;
}
// lines: the prepared lines to speak, in order, when they differ from the text on the card. pos: where the voice comes from.
function say(text, persona, onEnd, lines = [text], pos = null) {
  hush();
  const own = S.voice && audio.ctx ? lines.map((l) => clipOf(l, persona)) : [];
  if (own.length && own.every(Boolean)) {
    let over = false;
    const end = () => { if (!over) { over = true; clearTimeout(sayTimer); onEnd(); } };
    playClips(own, pos, end);
    sayTimer = setTimeout(end, own.reduce((a, x) => a + x[2] + .12, 0) * 1000 + 1500); // in case the sound is suspended
    return;
  }
  let done = false;
  const fin = () => { if (!done) { done = true; clearTimeout(sayTimer); onEnd(); } };
  const est = 900 + text.split(/\s+/).length * 340;
  if (!S.voice || !('speechSynthesis' in window)) { sayTimer = setTimeout(fin, est); return; }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const pool = voices.filter((v) => (persona.gender === 'f' ? FEMALE : MALE).test(v.name));
    const list = pool.length ? pool : voices;
    if (list.length) u.voice = list[(persona.idx || 0) % list.length];
    u.pitch = pool.length ? 1 : (persona.gender === 'f' ? 1.2 : .85); u.rate = 1.02;
    u.onend = fin; u.onerror = (e) => { if (/interrupted|canceled/.test(e.error)) fin(); else { clearTimeout(sayTimer); sayTimer = setTimeout(fin, est); } };
    speechSynthesis.speak(u);
    sayTimer = setTimeout(fin, est * 1.8 + 1500);
  } catch (e) { sayTimer = setTimeout(fin, est); }
}
function hush() {
  for (const n of playing) { n.onended = null; try { n.stop(); } catch (e) { /* already over */ } }
  playing = [];
  try { speechSynthesis.cancel(); } catch (e) { /* no speech */ } clearTimeout(sayTimer);
}

/* ================= Microphone ================= */
const mic = { on: false, level: 0, floor: .01, analyser: null, data: null, stream: null, rec: null, error: '' };
async function startMic() {
  mic.on = false; mic.error = '';
  if (!navigator.mediaDevices?.getUserMedia || !audio.ctx) { mic.error = 'unsupported'; return; }
  try {
    mic.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const src = audio.ctx.createMediaStreamSource(mic.stream);
    mic.analyser = audio.ctx.createAnalyser(); mic.analyser.fftSize = 1024;
    mic.data = new Float32Array(mic.analyser.fftSize);
    const hp = audio.ctx.createBiquadFilter(), lp = audio.ctx.createBiquadFilter(); // keep the vowels, drop rumble and hiss
    hp.type = 'highpass'; hp.frequency.value = 250; lp.type = 'lowpass'; lp.frequency.value = 3200;
    src.connect(hp).connect(lp).connect(mic.analyser);
    mic.on = true;
    startRecognition();
  } catch (e) { mic.error = e.name || 'blocked'; }
}
function startRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    try {
      const r = new SR();
      r.continuous = true; r.interimResults = false; r.lang = /^en/i.test(navigator.language) ? navigator.language : 'en-US';
      r.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (!e.results[i].isFinal) continue;
          const words = e.results[i][0].transcript.toLowerCase().match(/[a-z']+/g) || [];
          S.words += words.length;
          S.fillers += words.filter((w) => FILLERS.includes(w)).length;
          S.heard.push(...words);
          if (S.q?.phase === 'wait') S.q.words.push(...words);
          if (S.heard.length > 80) S.heard.splice(0, S.heard.length - 80);
        }
      };
      r.onend = () => { if (S.phase === 'session' && mic.rec === r) { try { r.start(); } catch (e) { /* restart failed */ } } };
      r.onerror = () => {};
      r.start();
      mic.rec = r;
      S.recognition = true;
    } catch (e) { S.recognition = false; }
  }
}
function stopMic() {
  const r = mic.rec; mic.rec = null;
  try { r?.stop(); } catch (e) { /* stopped */ }
  mic.stream?.getTracks().forEach((t) => t.stop());
  mic.stream = null; mic.on = false; mic.level = 0;
}
/* Pace without speech recognition: each syllable is a small bump in loudness, so count the bumps.
   PER_WORD is how many bumps an English word gives on average, measured on six voices at 154 to 224 words a minute (within about 13%). */
const PER_WORD = 1.2;
const newSaid = () => ({ talk: 0, beats: 0, pauses: 0, gap: 0, lag: 0 });
const beat = { env: 0, low: 0, high: 0, up: false };
function countBeat(r, dt, loud) { // true once per syllable
  beat.env += (20 * Math.log10(Math.max(r, 1e-4)) - beat.env) * (1 - Math.exp(-dt / .022));
  const e = beat.env;
  if (!beat.up) { beat.low = Math.min(beat.low, e); if (e - beat.low > 2.5 && loud) { beat.up = true; beat.high = e; return true; } } 
  else { beat.high = Math.max(beat.high, e); if (beat.high - e > 2.5) { beat.up = false; beat.low = e; } }
  return false;
}
function readMic() {
  if (!mic.on) return 0;
  mic.analyser.getFloatTimeDomainData(mic.data);
  let s = 0;
  for (const v of mic.data) s += v * v;
  return Math.sqrt(s / mic.data.length);
}

/* ================= Labels ================= */
function labelSprite(title, body) {
  const c = document.createElement('canvas');
  const lines = [];
  const ctx = c.getContext('2d');
  ctx.font = '600 40px Inter, system-ui, sans-serif';
  const W = body ? 1024 : Math.ceil(ctx.measureText(title).width) + 96; // a name on its own gets a small tag
  ctx.font = '600 50px Inter, system-ui, sans-serif';
  if (body) {
    let line = '';
    for (const w of body.split(' ')) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > W - 96) { lines.push(line); line = w; } else line = t;
    }
    lines.push(line);
  }
  c.width = W; c.height = 120 + lines.length * 62 + (lines.length ? 24 : 0);
  ctx.fillStyle = 'rgba(255,255,255,.96)';
  ctx.beginPath(); ctx.roundRect(0, 0, W, c.height, 36); ctx.fill();
  ctx.fillStyle = '#6b6b6b'; ctx.font = '600 40px Inter, system-ui, sans-serif'; ctx.fillText(title, 48, 78);
  ctx.fillStyle = '#111'; ctx.font = '600 50px Inter, system-ui, sans-serif';
  lines.forEach((l, i) => ctx.fillText(l, 48, 170 + i * 62));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.renderOrder = 999;
  const w = body ? 1.5 : W * .0013;
  sp.scale.set(w, w * c.height / W, 1);
  return sp;
}
function ringUnder(p) {
  const r = new THREE.Mesh(new THREE.RingGeometry(.38, .48, 40), new THREE.MeshBasicMaterial({ color: '#0066cc', transparent: true, opacity: .9, depthWrite: false }));
  r.rotation.x = -Math.PI / 2; r.position.set(p.g.position.x, p.g.position.y + .02, p.g.position.z);
  return r;
}

/* Objects lit by a painted highlight, so they look solid in rooms that have no live lights. */
function matcap(dark, mid, light) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(100, 72, 6, 128, 120, 136);
  g.addColorStop(0, light); g.addColorStop(.45, mid); g.addColorStop(1, dark);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const solid = (dark, mid, light) => new THREE.MeshMatcapMaterial({ matcap: matcap(dark, mid, light), toneMapped: false });
const BLUE3 = solid('#003c7a', '#0066cc', '#5aa9f5'), WHITE3 = solid('#aab3c2', '#eef1f6', '#ffffff'), GREY3 = solid('#7f8898', '#c3c9d4', '#eef1f5');
const think3d = new THREE.Group();
for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.028, 20, 14), BLUE3); d.position.x = (i - 1) * .085; think3d.add(d); }
think3d.visible = false;
scene.add(think3d);
const _q = new THREE.Quaternion();

/* ================= Session state ================= */
const S = {
  room: 'boardroom', path: 'work', scene: 'pitch', level: 0, topic: '', script: [], li: 0, help: 'full', mode: 'single', warm: true, voice: true, useMic: true,
  paused: false, pending: null, log: [], crossAsked: 0, crossDone: 0, before: null, after: null, breathe: 0,
  phase: 'lobby', start: 0, q: null, lastEnd: 0, nextAt: 0, lastAsker: null,
  asked: 0, answered: 0, timedOut: 0, answerTimes: [], moments: 0,
  gaze: { left: 0, centre: 0, right: 0, away: 0 }, speakT: 0, silence: 0, longest: 0,
  words: 0, beats: 0, cue: '', fillers: 0, heard: [], recognition: false, used: new Set(),
  sim: null, think: null
};
let now = 0;

const topicText = () => S.topic.trim().replace(/[?.!]+$/, '') || SC().topic;
const fill = (t) => t.replaceAll('{topic}', topicText());
function pickQuestion() {
  const all = SC().ask;
  const hard = S.level >= 2 || (S.level === 1 && Math.random() < .35);
  const fresh = all.filter((x) => !S.used.has(x.text));
  if (!fresh.length) S.used.clear();
  const left = fresh.length ? fresh : all;
  const fit = left.filter((x) => x.hard === hard);
  const c = pick(fit.length ? fit : left);
  S.used.add(c.text);
  return c;
}
// What someone asks next. Reacts to how the answer sounded when the microphone heard one, otherwise goes down the prepared chain.
function nextFollow(q, took) {
  const a = q.said, line = (t) => ({ text: t, line: t });
  if (mic.wasOn && S.speakT > 3) { // the microphone has clearly worked in this session
    if (a.talk < .5 && took > 2) return line(pick(REACT.quiet));
    if (Math.random() < .6) {
      const w = q.words, words = w.filter((x) => x.length > 6 && !STOP.has(x)), n = w.length || a.beats / PER_WORD;
      if (n < 8) return line(pick(REACT.short));
      if (took > 60) return line(pick(REACT.long));
      if (w.filter((x) => /^(maybe|probably|perhaps|guess|possibly)$/.test(x)).length > 1) return line(pick(REACT.hedge));
      if (words.length && Math.random() < .5) { const [text, spoken] = pick(REACT.word); return { text: text.replace('{word}', pick(words)), line: spoken }; }
      if (a.pauses > 1 || a.lag > 4) return line(pick(REACT.pause));
      if (a.talk > 6 && a.beats / PER_WORD / (a.talk / 60) > 215) return line(pick(REACT.fast));
    }
  }
  const t = q.chain.follow[q.hop % q.chain.follow.length];
  return { text: fill(t), line: t };
}
function chooseAsker() {
  const ps = room.people.filter((p) => p !== S.lastAsker);
  const keen = ps.filter((p) => p.state !== 'phone' && p.state !== 'bored');
  return pick(keen.length ? keen : ps);
}

function showCard(who, text, canAnswer, p) {
  const av = $('card-avatar');
  $('notes').hidden = true;
  if (p) {
    av.style.backgroundImage = `url(${faces[p.id] || `assets/people3d/${p.id}-face.webp`})`;
    av.style.backgroundSize = 'cover'; av.style.backgroundPosition = 'center';
    av.className = 'avatar';
  } else av.className = 'avatar crowd';
  $('card-who').textContent = who;
  $('card-text').textContent = text;
  $('done').hidden = $('repeat').hidden = !canAnswer || !!S.sim;
  $('card-timer').textContent = '';
  $('card').hidden = false;
  $('hint').hidden = true;
}
function hideCard() { $('card').hidden = true; showNotes(); }

function side(p) {
  camera.getWorldDirection(_v2);
  const d = Math.atan2(p.g.position.x - _cam.x, -(p.g.position.z - _cam.z)) - Math.atan2(_v2.x, -_v2.z);
  const a = Math.atan2(Math.sin(d), Math.cos(d));
  return a > .5 ? ', on your right' : a < -.5 ? ', on your left' : '';
}
// kind: normal (raises a hand), interrupt (cuts in) or follow (digs into the last answer)
function askQuestion(kind, from) {
  if (S.room === 'stage') return crowdMoment();
  const L = LEVELS[S.level], follow = kind === 'follow';
  let asker = follow ? from.asker : chooseAsker(), join = '';
  if (follow && S.level >= 2 && room.people.length > 1 && Math.random() < .35) { asker = pick(room.people.filter((p) => p !== from.asker)); join = pick(JOIN) + ' '; }
  if (!asker) return;
  const chain = follow ? from.chain : pickQuestion();
  const hop = follow ? from.hop + 1 : 0;
  let text = follow ? join + from.next.text : fill(chain.text);
  const lines = follow ? [from.next.line] : [chain.text];
  if (join) lines.unshift(join.trim());
  if (kind === 'interrupt') { text = `${CUT_IN} ${text}`; lines.unshift(CUT_IN); }
  const who = `${asker.persona.role}${side(asker)}` + (follow ? ` · Follow-up ${hop} of ${L.depth}` : '');
  S.q = { asker, text, lines, who, kind, chain, hop, words: [], said: newSaid(), phase: kind === 'normal' ? 'raise' : 'speak', t: now, answerStart: 0 };
  S.asked++;
  if (follow) S.crossAsked++; else S.log.push({ text: fill(chain.text), tip: chain.tip });
  asker.state = kind === 'normal' ? 'raise' : 'ask';
  asker.until = Infinity;
  chime(headPos(asker, _v));
  S.q.ring = ringUnder(asker); room.group.add(S.q.ring);
  if (kind === 'normal') showCard(`${asker.persona.role}${side(asker)}`, 'Raised a hand…', false, asker);
  else startSpeaking();
}
function startSpeaking() {
  const q = S.q;
  q.phase = 'speak';
  q.asker.state = 'ask';
  showCard(q.who, q.text, true, q.asker);
  if (renderer.xr.isPresenting) { // on a screen the card already says who is asking
    q.sprite = labelSprite(q.who, q.text);
    headPos(q.asker, _v);
    q.sprite.position.copy(_v).add(_v2.set(0, .75, 0));
    scene.add(q.sprite);
  }
  speak(q);
}
function speak(q) {
  say(q.text, q.asker.persona, () => { if (S.q === q && q.phase === 'speak' && !S.paused) { q.phase = 'wait'; q.answerStart ||= now; } }, q.lines, headPos(q.asker, new THREE.Vector3()));
}
function sayAgain() {
  const q = S.q;
  if (!q || S.sim || q.phase === 'raise' || q.phase === 'moment') return;
  if (q.phase === 'wait') q.answerStart = 0; // the timer starts over once they have finished
  q.phase = 'speak';
  $('card-timer').textContent = '';
  speak(q);
}
function clearQuestion() {
  const q = S.q;
  if (!q) return;
  hush();
  if (q.sprite) { scene.remove(q.sprite); q.sprite.material.map.dispose(); }
  if (q.ring) room.group.remove(q.ring);
  q.asker.state = 'attentive'; q.asker.until = now + rand(2, 5);
  S.lastAsker = q.asker;
  S.q = null;
  S.lastEnd = now;
  S.nextAt = S.sim || S.mode === 'off' ? Infinity : now + LEVELS[S.level].gap * rand(.8, 1.2);
  hideCard();
}
function answerDone(timedOut) {
  const q = S.q;
  if (!q || S.sim || S.phase !== 'session') return;
  if (q.phase === 'moment') { clearMoment(); return; }
  const took = q.answerStart ? now - q.answerStart : 0;
  if (timedOut) S.timedOut++;
  else { S.answered++; if (q.hop) S.crossDone++; if (took) S.answerTimes.push(took); }
  if (S.mode === 'cross' && !timedOut && q.hop < LEVELS[S.level].depth) q.next = nextFollow(q, took);
  clearQuestion();
  if (q.next) { S.pending = { q, at: now + 1.5 }; S.think = q.asker; }
}

const crowdSpot = () => new THREE.Vector3(rand(-4, 4), floorY + 1.6, -rand(5, 7));
function crowdMoment() {
  const list = SC().moments[S.level];
  let m = pick(list.filter((x) => !S.used.has(x.text)));
  if (!m) { S.used.clear(); m = pick(list); }
  S.used.add(m.text);
  S.q = { phase: 'moment', t: now, kind: 'moment' };
  S.moments++;
  S.cue = m.shout ? `${m.text} "${m.shout}"` : m.text;
  showNotes(); // the lyrics stay where they are
  const c = room.crowd;
  if (m.fx === 'cheer') { c.boost = .6; cheer(); }
  if (m.fx === 'quiet') c.quietUntil = now + 8;
  if (m.fx === 'phones') { c.phones = true; c.phonesUntil = now + 8; }
  if (m.fx === 'monitor') monitorCut();
  if (m.shout) say(m.shout, { gender: Math.random() < .5 ? 'f' : 'm', idx: 3 }, () => {}, [m.shout], crowdSpot());
}
function clearMoment() { S.q = null; S.cue = ''; S.lastEnd = now; S.nextAt = S.mode === 'off' ? Infinity : now + LEVELS[S.level].gap * rand(.8, 1.2); hideCard(); }

/* ================= Look controls ================= */
let yaw = 0, pitch = -.05, drag = null, autoPan = true;
const cv = renderer.domElement;
cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; autoPan = false; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => {
  if (!drag) return;
  yaw += (e.clientX - drag.x) * .0042;
  pitch = clamp(pitch + (e.clientY - drag.y) * .0035, -1.1, 1.1);
  drag = { x: e.clientX, y: e.clientY };
});
const endDrag = () => { drag = null; };
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', endDrag);

/* ================= Lobby ================= */
const form = $('setup');
const edits = {}, touched = {};
let progress = {};
try { progress = JSON.parse(localStorage.getItem('unshell-progress')) || {}; } catch (e) { /* storage is blocked in some embedded pages */ }

const scenesOf = (path) => Object.entries(SCENES).filter(([, x]) => x.path === path);
const doneText = (id) => (progress[id] >= 0 ? `Done: ${LEVELS[progress[id]].name}` : '');
function drawScenes() {
  $('scenes').innerHTML = scenesOf(S.path).map(([id, x]) => `<label class="choice"><input type="radio" name="scene" value="${id}"${id === S.scene ? ' checked' : ''}>${x.name}</label>`).join('');
  $('scene-hint').textContent = SC().sub + (doneText(S.scene) ? ` · ${doneText(S.scene)}` : '');
}
function parseScript(text) {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^([^:[\]]{2,24}):\s+(.+)$/);
    return m ? { h: m[1], t: m[2] } : { h: '', t: l };
  });
}
function fillScript() {
  const own = edits[S.scene] !== undefined;
  $('script').value = own ? edits[S.scene] : SC().script.map(([h, t]) => `${h}: ${fill(t)}`).join('\n');
  $('script-reset').hidden = !own;
}
function readForm() {
  S.path = form.path.value;
  if (SC().path !== S.path) S.scene = scenesOf(S.path)[0][0];
  if (form.scene?.value && SCENES[form.scene.value].path === S.path) S.scene = form.scene.value;
  drawScenes();
  const sc = SC(), L = LEVELS[Number(form.level.value)], stage = sc.room === 'stage';
  S.room = sc.room;
  S.level = Number(form.level.value);
  if (!touched.help) form.help.value = L.help;
  if (!touched.mode) form.mode.value = L.mode;
  if (stage && form.mode.value === 'single') form.mode.value = 'cross';
  S.help = form.help.value; S.mode = form.mode.value;
  $('level-hint').textContent = stage ? ['A small crowd that wants you to do well.', 'A bigger crowd. Some are filming.', 'Quiet patches and people talking at the back.', 'Heckles, silence and sound trouble.'][S.level] : L.hint;
  $('mode-label').textContent = stage ? 'Crowd moments' : 'Questions';
  $('mode-single').hidden = stage;
  $('mode-cross').textContent = stage ? 'On' : MODE.cross;
  $('topic-label').textContent = sc.ask4;
  $('topic').placeholder = 'For example: ' + sc.eg;
  $('script-label').textContent = stage ? 'Your lines or lyrics' : 'Your script';
  S.topic = $('topic').value;
  fillScript();
}
// Rebuild only when the room or the number of people changes.
async function applyForm() {
  const was = S.room + S.level;
  readForm();
  loadLines();
  if (S.room + S.level !== was) await buildRoom(); else setRoles();
}
form.addEventListener('change', (e) => {
  const n = e.target.name;
  if (n === 'path' || n === 'scene') vr.chosen = true; // already decided on the page, so VR opens on the last step
  if (n === 'help' || n === 'mode') touched[n] = true;
  if (/^(path|scene|level|help|mode)$/.test(n)) {
    const keep = n === 'scene' ? form.scene.value : null;
    applyForm();
    if (keep) form.querySelector(`input[name=scene][value=${keep}]`)?.focus({ preventScroll: true });
  }
});
$('topic').addEventListener('input', () => { S.topic = $('topic').value; fillScript(); });
$('script').addEventListener('input', () => { edits[S.scene] = $('script').value; $('script-reset').hidden = false; });
$('script-reset').addEventListener('click', () => { delete edits[S.scene]; fillScript(); $('script').focus(); });
function readTalk() {
  S.topic = $('topic').value;
  S.script = parseScript($('script').value);
  S.voice = $('opt-voice').checked;
  S.useMic = $('opt-mic').checked;
  S.warm = $('opt-warm').checked;
}
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  readTalk();
  initAudio();
  if (!room) return;
  if (S.useMic && !mic.on) await startMic();
  begin();
});

/* ================= Warm-up ================= */
const BREATHS = 3, IN = 4, OUT = 6;
function begin() {
  S.before = S.after = null;
  readTalk(); loadLines();
  if (!S.warm) { startSession(); return; }
  S.phase = 'warm'; S.breathe = 0;
  $('lobby').hidden = true; $('report').hidden = true; $('warm').hidden = false;
  $('warm-rate').hidden = false; $('warm-breathe').hidden = true; $('warm-skip').textContent = 'Skip the warm-up';
  autoPan = false; yaw = 0;
  frameView();
  $('warm-title').focus();
}
function rate(i) {
  if (S.phase === 'warm') {
    S.before = i; S.breathe = now;
    $('warm-rate').hidden = true; $('warm-breathe').hidden = false; $('warm-skip').textContent = "I'm ready";
    $('warm-skip').focus();
  } else if (S.phase === 'report') { S.after = i; showFeeling(); }
}
function breath() { // {label, size 0-1, left}
  const t = now - S.breathe, c = t % (IN + OUT), inn = c < IN;
  const k = inn ? c / IN : 1 - (c - IN) / OUT;
  return { done: t >= BREATHS * (IN + OUT), label: inn ? 'Breathe in' : 'Breathe out', size: k * k * (3 - 2 * k), n: Math.min(BREATHS, Math.floor(t / (IN + OUT)) + 1) };
}
function feelingText() {
  const d = S.before - S.after, a = FEELINGS[S.before].toLowerCase(), b = FEELINGS[S.after].toLowerCase();
  if (d > 0) return `You went from ${a} to ${b}. Well done.`;
  if (d === 0) return S.after <= 1 ? `Still ${b}. You're ready for a harder level.` : `Still ${b}. Do this level once more before you move up.`;
  return `You went from ${a} to ${b}. That's okay. Go again at an easier level.`;
}
const rateButtons = () => FEELINGS.map((f, i) => `<button class="btn secondary sm" type="button" data-rate="${i}">${f}</button>`).join('');
$('warm-scale').innerHTML = rateButtons();
$('warm').addEventListener('click', (e) => { const r = e.target.closest('[data-rate]'); if (r) rate(Number(r.dataset.rate)); });
$('warm-skip').addEventListener('click', () => startSession());

function startSession(sim) {
  S.sim = sim || null; S.think = null;
  Object.assign(S, {
    phase: 'session', start: now, q: null, paused: false, pending: null, log: [], crossAsked: 0, crossDone: 0, lastEnd: now, lastAsker: null, asked: 0, answered: 0, timedOut: 0, answerTimes: [], moments: 0,
    gaze: { left: 0, centre: 0, right: 0, away: 0 }, speakT: 0, silence: 0, longest: 0, words: 0, beats: 0, cue: '', fillers: 0, heard: [], li: 0
  });
  S.used.clear();
  mic.wasOn = false;
  if (mic.on && !mic.rec) startRecognition();
  S.nextAt = S.sim || S.mode === 'off' ? Infinity : now + LEVELS[S.level].firstQ;
  $('hint').textContent = S.sim ? 'Both sides are written in advance. Nothing is recorded.' : 'Drag to look around the room';
  $('lobby').hidden = true; $('report').hidden = true; $('warm').hidden = true;
  frameView();
  $('hud').hidden = false; $('hint').hidden = false;
  $('hud-room').textContent = SC().name;
  $('hud-voice').setAttribute('aria-pressed', String(S.voice));
  const micEl = $('hud-mic');
  micEl.innerHTML = '';
  const dot = document.createElement('span'); dot.className = 'rec' + (mic.on ? '' : ' off');
  micEl.append(dot, document.createTextNode(S.sim ? 'Simulation' : mic.on ? 'Mic on' : (S.useMic ? 'Mic unavailable' : 'Mic off')));
  micEl.title = mic.on ? 'Listening for pauses, speaking time and words. Unshell records nothing.' : 'Feedback will use eye contact and timing only.';
  yaw = 0; pitch = S.room === 'stage' ? -.12 : -.05; autoPan = false;
  for (const p of room.people) { p.state = 'attentive'; p.until = now + rand(1, 4); }
  if (room.crowd) room.crowd.boost = .5;
  startAmbience();
  if (S.room === 'stage' && room.crowd) cheer();
  showNotes();
  setTimeout(() => { $('hint').hidden = true; }, 6000);
  document.activeElement?.blur?.();
}
function endSession() {
  if (S.phase !== 'session') return;
  setPaused(false, true);
  S.pending = null;
  if (S.q) { if (S.q.asker) clearQuestion(); else clearMoment(); }
  S.think = null;
  S.phase = 'report';
  S.duration = now - S.start;
  hush(); stopAmbience();
  if (renderer.xr.isPresenting) { const r = mic.rec; mic.rec = null; try { r?.stop(); } catch (e) { /* stopped */ } } // keep the mic: a new permission prompt can't be answered inside VR
  else stopMic();
  $('hud').hidden = true; $('hint').hidden = true; $('card').hidden = true; $('notes').hidden = true;
  renderReport();
}

function setPaused(on, quiet) {
  if (S.paused === on) return;
  S.paused = on;
  $('paused').hidden = !on;
  if (audio.master) audio.master.gain.value = on ? .12 : .9;
  if (on) { hush(); $('resume').focus(); } else if (!quiet && S.q?.phase === 'speak') speak(S.q);
}
function takeQuestion() { if (!S.q && !S.sim && !S.pending && S.phase === 'session' && S.mode !== 'off') askQuestion('normal'); }
$('pause').addEventListener('click', () => setPaused(true));
$('resume').addEventListener('click', () => setPaused(false));
$('end2').addEventListener('click', endSession);
$('repeat').addEventListener('click', sayAgain);
$('n-back').addEventListener('click', () => step(-1));
$('n-next').addEventListener('click', () => (lastPart() ? takeQuestion() : step(1)));
$('done').addEventListener('click', () => answerDone(false));
$('end').addEventListener('click', endSession);
$('hud-voice').addEventListener('click', () => {
  S.voice = !S.voice;
  if (!S.voice) hush();
  $('hud-voice').setAttribute('aria-pressed', String(S.voice));
});
addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if (S.phase !== 'session' || typing) return;
  if (S.paused) { if (e.key === 'Escape') setPaused(false); return; }
  if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (S.q && S.q.phase !== 'raise') answerDone(false); }
  else if (e.key === 'Escape') setPaused(true);
  else if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
  else if (e.key === 'ArrowLeft') yaw -= .15;
  else if (e.key === 'ArrowRight') yaw += .15;
});

/* Notes: the script on a lectern. Full lines, key points or nothing. */
const hasNotes = () => !S.sim && S.help !== 'off' && S.script.length > 0;
const lastPart = () => !hasNotes() || S.li >= S.script.length - 1;
function step(d) { if (!hasNotes()) return; S.li = clamp(S.li + d, 0, S.script.length - 1); showNotes(); }
function noteNow() {
  if (S.sim) return S.think ? { head: S.sim.who, count: '', text: S.sim.busy } : { head: 'You', count: '', text: S.sim.line };
  if (!hasNotes()) return { head: 'Your turn', count: '', text: S.room === 'stage' ? 'The crowd is yours.' : 'Speak to the room. Look at one person at a time.' };
  const { h, t } = S.script[S.li], few = t.split(/\s+/), cue = h || (few.length > 5 ? few.slice(0, 5).join(' ') + '…' : t);
  const count = `${S.li + 1} of ${S.script.length}`;
  return S.help === 'points' ? { head: 'Key point', count, text: cue } : { head: h || 'Your line', count, text: t };
}
const canTake = () => !S.sim && S.room !== 'stage' && S.mode !== 'off';
function showNotes() {
  const on = S.phase === 'session' && (!S.q || S.q.phase === 'moment') && !(S.sim && !S.sim.line);
  $('notes').hidden = !on;
  if (!on) return;
  const n = noteNow(), last = lastPart();
  $('n-cue').textContent = S.cue; $('n-cue').hidden = !S.cue;
  $('n-head').textContent = n.head; $('n-count').textContent = n.count; $('n-text').textContent = n.text;
  $('n-text').classList.toggle('big', S.help === 'points' && hasNotes());
  $('n-back').hidden = !hasNotes(); $('n-back').disabled = S.li === 0;
  $('n-next').textContent = last && canTake() ? 'Take a question' : 'Next';
  $('n-next').hidden = last && !canTake();
}

/* ================= Simulated session =================
   Plays a written conversation in the real room, so people can see how AI follow-ups will feel. */
let simTok = 0;
async function watch() {
  readTalk(); initAudio();
  if (!room) return;
  await Promise.race([loadLines(), new Promise((go) => setTimeout(go, 6000))]);
  S.before = S.after = null;
  const D = SIM[S.scene], tok = ++simTok, sim = { line: '', who: '', D };
  $('intro').hidden = true;
  startSession(sim);
  const live = () => tok === simTok && S.sim === sim && S.phase === 'session';
  const until = (ok) => new Promise((go) => { (function f() { if (!live()) go(false); else if (!S.paused && ok()) go(true); else setTimeout(f, 50); })(); });
  const hold = (t) => { const end = now + t; return until(() => now >= end); };
  const me = { gender: 'f', idx: 2, me: true };
  async function you(text) { // the words appear as they are spoken
    const words = text.split(' '), t = now, len = 1 + words.length * .34;
    let spoken = false;
    sim.talking = true;
    say(text, me, () => { spoken = true; });
    const ok = await until(() => {
      const line = words.slice(0, Math.ceil((now - t) / .3) + 1).join(' ');
      if (line !== sim.line) { sim.line = line; showNotes(); }
      return line === text && (spoken || now - t > len * 1.8);
    });
    sim.talking = false;
    return ok && hold(.8);
  }
  if (!await hold(1.6) || !await you(D.open)) return;
  let asker = null;
  for (let i = 0; i < D.turns.length; i++) {
    const [text, answer] = D.turns[i];
    if (room.people.length && (!asker || i === 2)) { const others = room.people.filter((p) => p !== asker && Math.abs(p.g.position.x) < 3.2); asker = pick(others.length ? others : room.people); }
    sim.who = asker ? asker.persona.role : 'The crowd';
    sim.busy = asker ? 'Thinking about that answer' : 'Reacting to that answer';
    if (i) { S.think = asker || true; showCard(sim.who, '', false, asker); $('card-text').innerHTML = '<span class="dots"><i></i><i></i><i></i></span>' + sim.busy; if (!await hold(1.9)) return; S.think = null; }
    simAsk(text, asker, i);
    if (!await until(() => S.q?.phase === 'wait') || !await hold(.7)) return;
    S.answered++; if (i) S.crossDone++;
    sim.line = '';
    if (asker) clearQuestion(); else { S.q = null; hideCard(); }
    if (!await you(answer)) return;
  }
  if (room.crowd) { room.crowd.boost = .7; cheer(); } else for (const p of room.people) { p.state = 'nod'; p.until = now + 6; }
  if (await hold(1.4)) endSession();
}
function simAsk(text, asker, i) {
  S.asked++; if (i) S.crossAsked++;
  const who = asker ? asker.persona.role + (i ? ' · Follow-up' : '') : 'Someone in the crowd';
  if (!asker) {
    const q = S.q = { phase: 'crowd', kind: 'crowd', text, who };
    if (room.crowd) room.crowd.boost = .35;
    showCard(who, text, false, null);
    say(text, { gender: i % 2 ? 'm' : 'f', idx: i }, () => { if (S.q === q) q.phase = 'wait'; }, [text], crowdSpot());
    return;
  }
  S.q = { asker, text, who, kind: 'sim', hop: i, words: [], phase: i ? 'speak' : 'raise', t: now, answerStart: 0 };
  asker.state = i ? 'ask' : 'raise'; asker.until = Infinity;
  chime(headPos(asker, _v));
  S.q.ring = ringUnder(asker); room.group.add(S.q.ring);
  if (i) startSpeaking(); else showCard(who, 'Raised a hand…', false, asker);
}
function renderSimReport() {
  const D = S.sim.D, [g, gw] = D.good, [b, bw] = D.better;
  S.summary = { stats: [[fmt(S.duration), 'session length'], [String(S.asked), 'questions'], [String(S.crossAsked), 'follow-ups']], tips: [`${g} ${gw}`, `${b} ${bw}`] };
  const body = $('report-body');
  body.innerHTML = `
    <div class="content">
      <div style="display:grid;gap:8px">
        <h2 id="report-title" tabindex="-1">What AI feedback will look like</h2>
        <p class="lead">${SC().name}, simulated</p>
      </div>
      <div class="fb">
        <div><h3>Your strongest line</h3><blockquote></blockquote><p></p></div>
        <div><h3>Say this one differently</h3><blockquote></blockquote><p></p></div>
      </div>
      <div class="actions">
        <button class="btn primary lg" type="button" id="r-mine">Now you try</button>
        <button class="btn secondary lg" type="button" id="r-watch">Watch again</button>
        <button class="btn secondary lg" type="button" id="r-room">Change scenario</button>
      </div>
      <p class="note">This is a sample, written in advance. When you practise today, questions are prepared and the report measures timing, eye contact and pauses.</p>
    </div>`;
  body.querySelectorAll('.fb > div').forEach((d, i) => { const [q, w] = i ? D.better : D.good; d.children[1].textContent = q; d.children[2].textContent = w; });
  $('report').hidden = false;
  $('report-title').focus();
  const lobby = () => { $('report').hidden = true; S.sim = null; S.phase = 'lobby'; $('lobby').hidden = false; frameView(); autoPan = true; };
  $('r-mine').onclick = async () => { $('report').hidden = true; S.sim = null; readTalk(); if (S.useMic && !mic.on) await startMic(); begin(); };
  $('r-watch').onclick = () => { $('report').hidden = true; watch(); };
  $('r-room').onclick = () => { lobby(); form.querySelector('input[name=scene]:checked').focus(); };
}
$('watch').addEventListener('click', watch);
$('intro-play').addEventListener('click', watch);
$('intro-mine').addEventListener('click', () => { $('intro').hidden = true; form.querySelector('input[name=scene]:checked').focus(); });

/* ================= Report ================= */
function renderReport() {
  if (S.sim) { renderSimReport(); return; }
  const g = S.gaze, look = g.left + g.centre + g.right, all = look + g.away || 1;
  const pct = (x, t) => Math.round((x / (t || 1)) * 100);
  const stage = S.room === 'stage';
  const avg = S.answerTimes.length ? Math.round(S.answerTimes.reduce((a, b) => a + b, 0) / S.answerTimes.length) : 0;
  const tips = [];
  const sides = [['left', g.left], ['centre', g.centre], ['right', g.right]];
  if (pct(g.away, all) > 30) tips.push(`You looked away from the audience ${pct(g.away, all)}% of the time. Pick one face and finish your sentence to them.`);
  const low = sides.filter(([, v]) => pct(v, look) < 15);
  if (look > 5 && low.length) tips.push(`The ${low.map((s) => s[0]).join(' and ')} of the room barely got your attention. Sweep across all three areas.`);
  if (mic.wasOn && S.longest > 6) tips.push(`Your longest silence was ${Math.round(S.longest)} seconds. Past five seconds, bridge it: "Good question, let me think."`);
  if (S.words > 30 && S.fillers / S.words > .05) tips.push(`About ${pct(S.fillers, S.words)}% of your words were fillers like "um" or "basically". Swap them for a short pause.`);
  if (avg > 75) tips.push(`Your answers took ${avg} seconds on average. Aim for under a minute: answer, reason, example, stop.`);
  if (S.crossAsked > S.crossDone) tips.push(`${S.crossAsked - S.crossDone} follow-up${S.crossAsked - S.crossDone > 1 ? 's' : ''} went unanswered. "I don't know yet, and here's how I'll find out" is a good answer.`);
  if (hasNotes() && S.li < S.script.length - 1) tips.push(`You reached part ${S.li + 1} of ${S.script.length} in your script. Say each part in two sentences to get to the end.`);
  if (S.timedOut) tips.push(`You ran out of time on ${S.timedOut} answer${S.timedOut > 1 ? 's' : ''}. Lead with your answer, then explain.`);
  if (!stage && S.mode !== 'off' && S.asked === 0) tips.push('No one asked a question yet. Press "Take a question" when you are ready for one.');
  if (!tips.length) tips.push(S.level < 3 ? 'Solid session. Try the next level.' : 'Strong session at the hardest level. Try a different scenario.');

  // Counted from speech recognition when the browser has it, otherwise estimated from the rhythm of the voice.
  const heard = S.words > 0, rate1 = S.speakT > 8 ? (heard ? S.words : S.beats / PER_WORD) / (S.speakT / 60) : 0;
  const pace = rate1 ? (heard ? String(Math.round(rate1)) : 'About ' + Math.round(rate1 / 10) * 10) : '';
  const cross = S.crossAsked ? [`${S.crossDone} of ${S.crossAsked}`, 'follow-ups handled'] : [avg ? avg + ' s' : '–', 'average answer length'];
  if (S.answered >= 2 || S.duration >= 60) {
    progress[S.scene] = Math.max(progress[S.scene] ?? -1, S.level);
    try { localStorage.setItem('unshell-progress', JSON.stringify(progress)); } catch (e) { /* storage is blocked */ }
  }
  vr.tab = 'sum'; vr.page = 0;
  S.summary = {
    look: [['Left', pct(g.left, all)], ['Centre', pct(g.centre, all)], ['Right', pct(g.right, all)], ['Away', pct(g.away, all)]],
    voice: mic.wasOn ? [[pct(S.speakT, S.duration) + '%', 'of the time speaking'], [Math.round(S.longest) + ' s', 'longest silence'], [pace || '–', 'words a minute']] : null,
    stats: [[fmt(S.duration), 'session length'],
      stage ? [String(S.moments), 'crowd moments'] : [`${S.answered} of ${S.asked}`, 'questions answered'],
      stage || !S.crossAsked ? [pct(look, all) + '%', 'facing the audience'] : cross],
    tips: tips.slice(0, 2)
  };
  const stat = (b, s) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`;
  const bar = (label, v, t, away) => `<div class="bar"><span>${label}</span><div class="track"><div class="fill${away ? ' away' : ''}" style="width:${pct(v, t)}%"></div></div><em>${pct(v, t)}%</em></div>`;
  const voice = mic.wasOn
    ? `<div class="stats">${stat(pct(S.speakT, S.duration) + '%', 'of the time you were speaking')}${stat(Math.round(S.longest) + ' s', 'longest silence')}${stat(pace || '–', !pace ? 'words per minute (speak a little longer)' : 'words per minute while speaking')}</div>`
    : '<p class="muted">Microphone was off, so this report uses eye contact and timing only.</p>';

  const body = $('report-body');
  body.innerHTML = `
    <div class="content">
    <div style="display:grid;gap:8px">
      <h2 id="report-title" tabindex="-1">Session report</h2>
      <p class="lead">${SC().name} · ${LEVELS[S.level].name}</p>
    </div>
    <div class="stats">
      ${stat(fmt(S.duration), 'session length')}
      ${stage ? stat(S.moments, 'crowd moments handled') : stat(`${S.answered} of ${S.asked}`, 'questions answered')}
      ${stage ? stat(pct(look, all) + '%', 'of the time facing the crowd') : stat(...cross)}
    </div>
    ${S.before === null ? '' : `<div><h3 id="feel-title">How do you feel now?</h3><div class="scale" id="feel" role="group" aria-labelledby="feel-title">${rateButtons()}</div><p class="muted" id="feel-text" role="status"></p></div>`}
    <div><h3>What to try next</h3><ul class="tips">${tips.slice(0, 3).map(() => `<li></li>`).join('')}</ul></div>
    <div class="actions">
      <button class="btn primary lg" type="button" id="r-again">Try again</button>
      ${S.level < 3 ? '<button class="btn secondary lg" type="button" id="r-next">Next level</button>' : ''}
      <button class="btn secondary lg" type="button" id="r-room">Change scenario</button>
    </div>
    <details class="fold"><summary>More detail</summary><div class="detail">
    ${S.log.length ? `<div><h3>Questions you faced</h3><dl class="qs">${S.log.slice(0, 6).map(() => '<div><dt></dt><dd></dd></div>').join('')}</dl></div>` : ''}
    <div><h3>Where you looked</h3><div class="bars">
      ${bar('Left', g.left, all)}${bar('Centre', g.centre, all)}${bar('Right', g.right, all)}${bar('Away', g.away, all, true)}
    </div></div>
    <div><h3>Your voice</h3>${voice}</div>
    <p class="note">Prototype: these are simple measures from head direction, microphone volume and, in Chrome, speech recognition. Without speech recognition, pace is an estimate and filler words aren't counted. Unshell doesn't record your voice, but Chrome may send speech to its own recognition service. Finished levels are remembered on this device only.</p>
    </div></details>
    </div>`;
  body.querySelectorAll('.tips li').forEach((li, i) => { li.textContent = tips[i]; });
  body.querySelectorAll('.qs > div').forEach((d, i) => { d.children[0].textContent = S.log[i].text; d.children[1].textContent = S.log[i].tip; });
  $('feel')?.addEventListener('click', (e) => { const r = e.target.closest('[data-rate]'); if (r) rate(Number(r.dataset.rate)); });
  drawScenes();
  $('report').hidden = false;
  $('report-title').focus();
  $('r-again').onclick = async () => { $('report').hidden = true; await buildRoom(); readTalk(); restart(); };
  const nx = $('r-next');
  if (nx) nx.onclick = async () => { form.level.value = String(S.level + 1); $('report').hidden = true; await applyForm(); readTalk(); restart(); };
  $('r-room').onclick = () => { $('report').hidden = true; S.phase = 'lobby'; $('lobby').hidden = false; frameView(); autoPan = true; form.querySelector('input[name=scene]:checked').focus(); };
}
function showFeeling() {
  $('feel')?.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === S.after)));
  if ($('feel-text')) $('feel-text').textContent = feelingText();
}
async function restart() {
  initAudio();
  if (S.useMic && !mic.on) await startMic();
  if (S.after !== null) S.before = S.after;
  S.after = null;
  startSession();
}

/* ================= Main loop ================= */
const clock = new THREE.Clock();
// If this device can't keep up, drop the costliest extras first: real shadows, then fine grain, then reflections.
function easeOff(d) {
  if (d > .25 || document.hidden || pace.eased > 2) return; // a pause or a loading hitch, not a slow device
  pace.sum += d;
  if (++pace.n < 90) return;
  const fps = pace.n / pace.sum; pace.sum = pace.n = 0;
  pace.slow = fps < (renderer.xr.isPresenting ? 66 : 40) ? pace.slow + 1 : 0;
  if (pace.slow < 2) return;
  pace.slow = 0; pace.eased++; castShadows();
}
function frame() {
  const real = clock.getDelta(), dt = Math.min(real, .05);
  easeOff(real);
  if (!S.paused) now += dt;
  const L = LEVELS[S.level];
  if (!renderer.xr.isPresenting) {
    if (S.phase !== 'session' && autoPan && !REDUCED) yaw = Math.sin(now * .12) * .32;
    if (S.sim && S.phase === 'session' && !drag && !S.paused) {
      const p = S.q?.asker || (S.think?.g ? S.think : null), to = p ? Math.atan2(p.g.position.x - _cam.x, -(p.g.position.z - _cam.z)) * .8 : Math.sin(now * .5) * .16;
      yaw += (to - yaw) * (1 - Math.exp(-dt * 2));
    }
    camera.rotation.set(pitch, -yaw, 0);
  }
  camera.getWorldPosition(_cam);
  const asker = S.q && S.q.asker;
  if (room) {
    frameNo++;
    if (asker?.g) { headPos(asker, _askEye); _askEye.y -= .15; }
    const step = S.paused ? 0 : dt;
    room.people.forEach((p, i) => updatePerson(p, step, L, asker, i));
    room.crowd?.update(dt);
  }
  if (S.q?.sprite) { headPos(S.q.asker, _v); S.q.sprite.position.set(_v.x, _v.y + .75, _v.z); }
  think3d.visible = !!S.think?.g && S.phase === 'session';
  if (think3d.visible) { headPos(S.think, _v); think3d.position.set(_v.x, _v.y + .24, _v.z); think3d.quaternion.copy(camera.getWorldQuaternion(_q)); think3d.children.forEach((d, i) => { const k = REDUCED ? .5 : Math.max(0, Math.sin(now * 6 - i * .8)); d.position.y = k * .05; d.scale.setScalar(.8 + k * .35); }); }
  if (S.q?.ring) S.q.ring.material.opacity = .55 + .35 * Math.sin(now * 4);

  if (S.phase === 'warm' && S.breathe) {
    const b = breath();
    if (b.done) startSession();
    else { $('warm-label').textContent !== b.label && ($('warm-label').textContent = b.label); $('warm-dot').style.transform = REDUCED ? '' : `scale(${.45 + .55 * b.size})`; $('warm-count').textContent = `Breath ${b.n} of ${BREATHS}`; }
  }
  if (S.phase === 'session' && room && !S.paused) {
    const el = now - S.start;
    $('hud-time').textContent = fmt(el);
    // gaze
    camera.getWorldDirection(_v2);
    const y = Math.atan2(_v2.x, -_v2.z), pt = Math.asin(clamp(_v2.y, -1, 1));
    const [a, b] = room.span;
    const lowLimit = S.room === 'stage' ? -.75 : -.55;
    if (pt < lowLimit || pt > .4 || y < a - .2 || y > b + .2) S.gaze.away += dt;
    else { const f = (y - a) / (b - a || 1); S.gaze[f < 1 / 3 ? 'left' : f < 2 / 3 ? 'centre' : 'right'] += dt; }
    // mic
    if (mic.on) {
      mic.wasOn = true;
      const r = readMic();
      const asking = S.q && S.q.phase === 'speak';
      const speaking = r > Math.max(.012, mic.floor * 3);
      if (!speaking) mic.floor = mic.floor * .995 + r * .005;
      mic.level = speaking ? Math.min(.5, r * 4) : 0;
      if (!asking) {
        const bump = countBeat(r, dt, speaking) ? 1 : 0, a = S.q?.phase === 'wait' ? S.q.said : null;
        S.beats += bump;
        // the short gaps between words belong to the speaking time
        if (speaking) { S.speakT += dt + (S.speakT && S.silence < .5 ? S.silence : 0); S.silence = 0; } else { S.silence += dt; S.longest = Math.max(S.longest, S.silence); }
        if (a) {
          a.beats += bump;
          if (speaking) { a.talk += dt + (a.gap < .5 ? a.gap : 0); a.gap = 0; } else if (!a.talk) a.lag += dt; else { const g = a.gap; a.gap += dt; if (g < 1.8 && a.gap >= 1.8) a.pauses++; }
        }
      }
    }
    // questions
    const q = S.q;
    if (!q && S.pending) { if (now > S.pending.at) { const f = S.pending.q; S.pending = S.think = null; askQuestion('follow', f); } }
    else if (!q && now > S.nextAt) askQuestion('normal');
    else if (!q && !S.sim && S.mode !== 'off' && S.room !== 'stage' && now - S.lastEnd > 10 && Math.random() < L.interrupt * dt) askQuestion('interrupt');
    if (q && q.phase === 'raise' && now - q.t > 1.5) startSpeaking();
    if (q && q.phase === 'moment' && now - q.t > 7) clearMoment();
    if (q && q.phase === 'wait' && L.limit && !S.sim) {
      const left = Math.ceil(L.limit - (now - q.answerStart));
      const t = $('card-timer');
      t.textContent = left > 0 ? `${left} s left` : "Time's up";
      t.classList.toggle('low', left <= 10);
      if (left <= -1) answerDone(true);
    }
  }
  updateVR(dt);
  updateListener();
  renderer.render(scene, camera);
}

/* ================= VR =================
   Web page elements aren't visible inside a headset, so the lobby, the session bar
   and the report are drawn on panels in the room. Controllers, hands and
   Vision Pro's look-and-pinch all arrive as a ray plus a "select". */
const vr = { group: new THREE.Group(), busy: false, tab: 'sum', page: 0, placed: false, hover: [], ctls: [], step: 0 };
vr.group.visible = false;
scene.add(vr.group);

function makePanel(w, h, metres) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = ANISO;
  // Bent slightly around the viewer, so the edges are as easy to read as the middle.
  const geo = new THREE.PlaneGeometry(metres, metres * h / w, 24, 1), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getX(i) ** 2 / 3.2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  mesh.renderOrder = 1000;
  // A solid rim behind the face gives the panel real thickness when you lean or look from the side.
  const H2 = metres * h / w / 2, W2 = metres / 2, R = 56 / w * metres, D = .022, rim = [], idx = [], col = [], N = 160, shape = new THREE.Shape();
  shape.moveTo(-W2 + R, -H2); shape.lineTo(W2 - R, -H2); shape.absarc(W2 - R, -H2 + R, R, -Math.PI / 2, 0); shape.lineTo(W2, H2 - R); shape.absarc(W2 - R, H2 - R, R, 0, Math.PI / 2);
  shape.lineTo(-W2 + R, H2); shape.absarc(-W2 + R, H2 - R, R, Math.PI / 2, Math.PI); shape.lineTo(-W2, -H2 + R); shape.absarc(-W2 + R, -H2 + R, R, Math.PI, Math.PI * 1.5);
  shape.getSpacedPoints(N).forEach((p, i) => {
    const z = p.x ** 2 / 3.2, k = .72 + .2 * (p.y / H2);
    rim.push(p.x, p.y, z, p.x, p.y, z - D); col.push(k, k * 1.01, k * 1.04, k * .85, k * .87, k * .92);
    if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); rg.setIndex(idx);
  const edge = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  edge.renderOrder = 999; mesh.add(edge);
  vr.group.add(mesh);
  return { c, x: c.getContext('2d'), tex, mesh, w, h, hits: [], key: '' };
}
const bigPanel = makePanel(1200, 900, 1.3);
const barPanel = makePanel(1200, 440, 1.05);
const onTop = (m) => { const c = m.clone(); c.transparent = true; return c; }; // drawn after the panels
const breathDot = new THREE.Mesh(new THREE.SphereGeometry(.17, 48, 32), onTop(BLUE3));
breathDot.position.set(0, .02, .17); breathDot.renderOrder = 1001;
breathDot.onBeforeRender = (r) => r.clearDepth(); // the room behind must not cut into it
breathDot.visible = false;
bigPanel.mesh.add(breathDot);
/* One small object for each kind of speaker, made in Blender. They stand on the cards and turn when you point at them. */
const things = {}, thingBox = new THREE.Group();
bigPanel.mesh.add(thingBox); thingBox.visible = false;
getScene('../assets/3d/', 'objects.scene.json').then((g) => {
  const look = { white: onTop(WHITE3), soft: onTop(WHITE3), grey: onTop(GREY3), tint: onTop(WHITE3), ink: onTop(GREY3), blue: onTop(BLUE3) };
  Object.keys(PATHS).forEach((id) => {
    const o = g.scene.getObjectByName(id);
    if (!o) return;
    o.traverse((m) => { if (m.isMesh) { m.material = look[m.material.name] || look.white; m.renderOrder = 1002; } });
    const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), k = 1 / Math.max(...box.getSize(new THREE.Vector3()).toArray());
    o.position.sub(c);
    const t = new THREE.Group(); t.add(o); t.userData = { k, s: 0 }; t.rotation.x = .22;
    thingBox.add(t); things[id] = t;
  });
  const first = new THREE.Mesh(new THREE.PlaneGeometry(.001, .001), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
  first.renderOrder = 1001; first.frustumCulled = false; first.onBeforeRender = (r) => r.clearDepth();
  thingBox.add(first);
}).catch(() => { /* the cards still work without them */ });
function drawThings(dt) {
  const on = S.phase === 'lobby' && vr.step === 0;
  thingBox.visible = on;
  if (!on) return;
  Object.keys(PATHS).forEach((id, i) => {
    const t = things[id];
    if (!t) return;
    const hot = vr.hover.includes('path:' + id);
    const px = 60 + (i % 2) * 548 + (i % 2 ? 118 : 134), py = 206 + Math.floor(i / 2) * 264 + 116;
    const x = (px / 1200 - .5) * 1.3, y = (.5 - py / 900) * .975, want = (hot ? .185 : .155) * t.userData.k;
    t.userData.s += (want - t.userData.s) * (1 - Math.exp(-dt * 10));
    t.scale.setScalar(t.userData.s);
    t.position.set(x, y, x * x / 3.2 + (hot ? .13 : .1));
    t.rotation.y = REDUCED ? -.4 : hot ? t.rotation.y + dt * 2 : -.4 + Math.sin(now * .8 + i) * .28;
  });
}

const uiFont = (px, w = 600) => `${w} ${px}px Inter, system-ui, sans-serif`;
function uiText(P, str, x, y, px, color = '#1d1d1f', w = 600, align = 'left') {
  P.x.font = uiFont(px, w); P.x.fillStyle = color; P.x.textAlign = align; P.x.textBaseline = 'middle'; P.x.fillText(str, x, y);
}
function uiWrap(P, str, x, y, px, width, max, color = '#1d1d1f', w = 600, marks = false) { // marks: [blanks] are drawn in blue
  P.x.font = uiFont(px, w);
  const lines = []; let line = '';
  for (const word of str.split(/\s+/)) {
    const t = line ? line + ' ' + word : word;
    if (line && P.x.measureText(t).width > width) { lines.push(line); line = word; } else line = t;
  }
  lines.push(line);
  if (lines.length > max) { lines.length = max; lines[max - 1] = lines[max - 1].replace(/\s*\S*$/, '') + '…'; }
  let open = false;
  lines.forEach((l, i) => {
    if (!marks) { uiText(P, l, x, y + i * px * 1.3, px, color, w); return; }
    let at = x;
    for (const bit of l.split(/(?=\[)|(?<=\])/)) {
      if (bit.startsWith('[')) open = true;
      uiText(P, bit, at, y + i * px * 1.3, px, open ? '#0066cc' : color, w);
      at += P.x.measureText(bit).width;
      if (bit.endsWith(']')) open = false;
    }
  });
  return lines.length;
}
function uiButton(P, id, label, x, y, w, h, o = {}) {
  const hot = vr.hover.includes(id) && !o.off;
  P.x.beginPath(); P.x.roundRect(x, y, w, h, o.r || (/^level/.test(id) ? 28 : h / 2));
  P.x.fillStyle = o.off ? 'rgba(40,50,70,.1)' : o.primary ? (hot ? '#0058b0' : '#0066cc') : o.on ? '#e3effc' : 'rgba(255,255,255,.85)';
  P.x.fill();
  if (!o.primary && !o.off && (o.on || hot)) { P.x.lineWidth = hot ? 6 : 3; P.x.strokeStyle = '#0066cc'; P.x.stroke(); }
  if (o.meter !== undefined) for (let i = 0; i < 4; i++) {
    P.x.beginPath(); P.x.roundRect(x + w / 2 - 46 + i * 24, y + 52 - i * 8, 16, 14 + i * 8, 4);
    P.x.fillStyle = i <= o.meter ? '#0066cc' : '#d6d6d6'; P.x.fill();
  }
  uiText(P, label, x + w / 2, y + (o.meter !== undefined ? h - 34 : h / 2 + 2), o.px || 34, o.off ? '#63646a' : o.primary ? '#ffffff' : o.on ? '#0058b0' : '#1d1d1f', 600, 'center');
  if (!o.off) P.hits.push({ id, x, y, w, h });
}
function draw(P, key, fn) {
  key += '|' + vr.hover + '|' + vr.busy;
  if (P.key === key) return;
  P.key = key; P.hits = [];
  P.x.clearRect(0, 0, P.w, P.h);
  P.x.beginPath(); P.x.roundRect(4, 4, P.w - 8, P.h - 8, 56); 
  const g = P.x.createLinearGradient(0, 0, P.w * .5, P.h);
  g.addColorStop(0, 'rgba(255,255,255,.985)'); g.addColorStop(.5, 'rgba(246,248,252,.965)'); g.addColorStop(1, 'rgba(234,241,251,.97)');
  P.x.fillStyle = g; P.x.fill();
  const e = P.x.createLinearGradient(0, 0, P.w, P.h); // light caught on the edge
  e.addColorStop(0, '#fff'); e.addColorStop(.35, 'rgba(255,255,255,.25)'); e.addColorStop(.7, 'rgba(255,255,255,.2)'); e.addColorStop(1, '#fff');
  P.x.lineWidth = 5; P.x.strokeStyle = e; P.x.stroke();
  fn(P);
  P.tex.needsUpdate = true;
}

// A picture card: big enough to hit with a shaky hand.
function uiCard(P, id, title, sub, pic, x, y, w, h, on) {
  const hot = vr.hover.includes(id), X = P.x, pw = pic ? Math.round(h * .8) : 0;
  X.beginPath(); X.roundRect(x, y, w, h, 32); X.fillStyle = on ? '#e3effc' : hot ? '#ffffff' : 'rgba(255,255,255,.8)'; X.fill();
  if (on || hot) { X.lineWidth = hot ? 6 : 3; X.strokeStyle = '#0066cc'; X.stroke(); }
  const tx = x + pw + 40, tw = w - pw - 60;
  const n = uiWrap(P, title, tx, y + h / 2 - 46, pic ? 38 : 44, tw, 2);
  uiWrap(P, sub, tx, y + h / 2 + (n > 1 ? 58 : 14), 30, tw, 3, '#6b6b6b', 500);
  P.hits.push({ id, x, y, w, h });
}
function uiSeg(P, label, key, opts, value, y) {
  uiText(P, label, 60, y + 40, 32);
  const w = 820 / opts.length;
  opts.forEach(([v, t], i) => uiButton(P, `${key}:${v}`, t, 320 + i * w, y, w - 14, 80, { on: v === value, px: 30 }));
}
function uiHead(P, title, sub, x = 60) {
  uiText(P, title, x, 84, 54, '#1d1d1f', 700);
  uiText(P, sub, x, 146, 30, '#6b6b6b', 500);
}
/* Your own words, without taking the headset off: the topic first, then each [blank] in the script. */
const BLANK = /\[[^\]]+\]/g;
const edit = { i: 0, parts: [], vals: [], val: '', caps: false };
const blanksLeft = () => ($('script').value.match(BLANK) || []).length;
function editSplit() { const t = $('script').value; edit.parts = t.split(BLANK); edit.marks = t.match(BLANK) || []; edit.vals = edit.marks.map(() => ''); }
function editGo(i) {
  edit.i = clamp(i, 0, edit.marks.length);
  edit.val = edit.i ? edit.vals[edit.i - 1] : $('topic').value;
  edit.caps = !edit.val && edit.i > 0 && (/name/i.test(edit.marks[edit.i - 1]) || /(^|[.!?]\s|\n)$/.test(edit.parts[edit.i - 1]));
}
const editText = () => edit.parts.map((t, k) => t + (k < edit.marks.length ? edit.vals[k].trim() || edit.marks[k] : '')).join('');
function editKeep() { // put what was typed where the page keeps it, so both views stay the same
  if (!edit.i) {
    if ($('topic').value === edit.val.trim()) return;
    $('topic').value = S.topic = edit.val.trim();
    const own = edits[S.scene] !== undefined;
    if (!own) { fillScript(); editSplit(); }
  } else if (edit.vals[edit.i - 1] !== edit.val) {
    edit.vals[edit.i - 1] = edit.val;
    $('script').value = edits[S.scene] = editText();
    $('script-reset').hidden = false;
  }
}
function editKey(k) {
  if (k === 'del') edit.val = edit.val.slice(0, -1);
  else if (k === 'caps') { edit.caps = !edit.caps; return; }
  else if (edit.val.length < 80) edit.val += k === 'space' ? ' ' : edit.caps ? k.toUpperCase() : k;
  edit.caps = false;
}
function drawEdit() {
  const n = edit.marks.length, b = edit.i - 1;
  draw(bigPanel, ['edit', S.scene, edit.i, edit.val, edit.caps, n].join('~'), (P) => {
    if (b < 0) { uiText(P, SC().ask4, 60, 78, 44, '#1d1d1f', 700); uiText(P, `For example: ${SC().eg}`, 60, 138, 30, '#6b6b6b', 500); }
    else {
      // only the line this blank sits in, with the other blanks left as they are
      let k = -1;
      const line = editText().split('\n').find((_, j) => { const here = edit.parts.slice(0, b + 1).join('').split('\n').length - 1; k = j; return j === here; }) || '';
      uiWrap(P, line.replace(/^[^:[\]]{2,24}:\s+/, ''), 60, 66, 32, 900, 3, '#1d1d1f', 600, true);
      uiText(P, `${edit.i} of ${n}`, 1140, 66, 28, '#6b6b6b', 600, 'right');
    }
    P.x.beginPath(); P.x.roundRect(60, 190, 1080, 88, 24); P.x.fillStyle = '#ffffff'; P.x.fill(); P.x.lineWidth = 3; P.x.strokeStyle = '#0066cc'; P.x.stroke();
    let shown = edit.val; P.x.font = uiFont(38);
    while (P.x.measureText(shown).width > 1000) shown = shown.slice(1); // keep the end in view
    if (shown) { uiText(P, shown, 88, 236, 38); const w = P.x.measureText(shown).width; P.x.fillStyle = '#0066cc'; P.x.fillRect(92 + w, 212, 4, 46); }
    else uiText(P, b < 0 ? 'Type your topic' : edit.marks[b].slice(1, -1), 88, 236, 38, '#86868b', 500);
    ['1234567890', 'qwertyuiop', "asdfghjkl'", 'zxcvbnm'].forEach((row, j) => {
      const x0 = j === 3 ? 60 + 162 : 60;
      [...row].forEach((c, i) => uiButton(P, 'key:' + c, edit.caps ? c.toUpperCase() : c, x0 + i * 108, 300 + j * 90, 100, 82, { px: 38, r: 22 }));
    });
    uiButton(P, 'key:caps', 'Shift', 60, 570, 154, 82, { px: 30, r: 22, on: edit.caps });
    uiButton(P, 'key:del', 'Delete', 978, 570, 162, 82, { px: 30, r: 22 });
    uiButton(P, 'key:,', ',', 60, 660, 100, 82, { px: 38, r: 22 }); uiButton(P, 'key:-', '-', 168, 660, 100, 82, { px: 38, r: 22 });
    uiButton(P, 'key:space', 'Space', 276, 660, 640, 82, { px: 30, r: 22 });
    uiButton(P, 'key:%', '%', 924, 660, 100, 82, { px: 34, r: 22 }); uiButton(P, 'key:.', '.', 1032, 660, 108, 82, { px: 38, r: 22 });
    uiButton(P, 'editdone', 'Finish', 60, 770, 260, 96);
    uiButton(P, 'editback', 'Back', 340, 770, 220, 96, { off: !edit.i });
    const last = edit.i >= n;
    uiButton(P, last ? 'editdone' : 'editnext', last ? 'Save' : edit.val.trim() ? 'Next' : 'Skip', 580, 770, 560, 96, { primary: true });
  });
}
/* One decision per screen: who you are, what you're preparing for, how hard. */
function drawLobby() {
  if (vr.step === 3) { drawEdit(); return; }
  const stage = S.room === 'stage';
  draw(bigPanel, ['lobby', vr.step, S.path, S.scene, S.level, S.help, S.mode, S.warm, blanksLeft(), S.topic].join('~'), (P) => {
    if (vr.step === 0) {
      uiHead(P, "Who's practising today?", 'Point and press, or look and pinch.');
      Object.entries(PATHS).forEach(([id, x], i) => uiCard(P, 'path:' + id, x.name, x.sub, 'thing', 60 + (i % 2) * 548, 206 + Math.floor(i / 2) * 264, 532, 248));
      uiButton(P, 'leave', 'Leave VR', 900, 764, 240, 92, { px: 30 });
    } else if (vr.step === 1) {
      uiHead(P, 'What are you preparing for?', PATHS[S.path].name);
      scenesOf(S.path).forEach(([id, x], i) => uiCard(P, 'scene:' + id, x.name, doneText(id) || x.sub, '', 60 + (i % 2) * 548, 206 + Math.floor(i / 2) * 264, 532, 248));
      uiButton(P, 'back', 'Back', 60, 764, 240, 92, { px: 30 });
    } else {
      uiHead(P, SC().name, $('level-hint').textContent);
      LEVELS.forEach((l, i) => uiButton(P, 'level:' + i, l.name, 60 + i * 274, 200, 258, 140, { on: S.level === i, meter: i }));
      uiSeg(P, 'Notes', 'help', Object.entries(HELP), S.help, 358);
      uiSeg(P, stage ? 'Crowd moments' : 'Questions', 'mode', stage ? [['cross', 'On'], ['off', 'Off']] : Object.entries(MODE), S.mode, 448);
      uiSeg(P, 'Warm-up', 'warm', [['on', 'Breathe first'], ['off', 'Skip']], S.warm ? 'on' : 'off', 538);
      const left = blanksLeft();
      uiText(P, 'Your words', 60, 668, 32);
      uiButton(P, 'edit', left ? `Add your topic and fill ${left} blank${left > 1 ? 's' : ''}` : 'Change your topic', 320, 628, 806, 80, { px: 30 });
      uiButton(P, 'back', 'Back', 60, 744, 240, 108);
      uiButton(P, 'watch', 'Watch first', 320, 744, 280, 108, { off: vr.busy });
      uiButton(P, 'start', vr.busy ? 'Changing room…' : 'Start', 620, 744, 506, 108, { primary: !vr.busy, off: vr.busy, px: 42 });
    }
  });
}
function uiRate(P, y) { FEELINGS.forEach((f, i) => uiButton(P, 'rate:' + i, f, 60 + i * 218, y, 206, 110, { px: 28 })); }
function drawWarm() {
  const b = S.breathe ? breath() : null;
  breathDot.visible = !!b;
  if (b) breathDot.scale.setScalar(REDUCED ? .8 : .45 + .55 * b.size);
  draw(bigPanel, 'warm' + (b ? b.label + b.n : ''), (P) => {
    if (!b) {
      uiHead(P, 'How do you feel right now?', "There's no wrong answer. You'll be asked again at the end.");
      uiRate(P, 340);
      uiButton(P, 'skip', 'Skip the warm-up', 60, 726, 400, 100, { px: 32 });
    } else {
      uiText(P, b.label, 600, 110, 60, '#1d1d1f', 700, 'center');
      uiText(P, `Breath ${b.n} of ${BREATHS}`, 600, 178, 32, '#6b6b6b', 500, 'center');
      uiButton(P, 'skip', "I'm ready", 420, 744, 360, 100, { px: 34 });
    }
  });
}
/* The lectern: your notes while you speak, the question when someone asks one. */
function drawBar() {
  const q = S.q, t = fmt(now - S.start), timer = $('card-timer').textContent, n = noteNow();
  const ready = q && !S.sim && q.phase !== 'raise' && q.phase !== 'moment', last = lastPart();
  const card = (q && q.phase !== 'moment') || (S.sim && S.think);
  const who = S.paused ? 'Paused' : card ? $('card-who').textContent : n.head + (n.count ? ` · ${n.count}` : '');
  const text = S.paused ? 'Nobody is waiting. Take a breath and carry on when you like.' : card ? $('card-text').textContent : n.text;
  draw(barPanel, ['bar', t, who, text, S.cue, timer, ready, S.paused, last].join('~'), (P) => {
    uiText(P, who, 50, 58, 30, card && !S.paused ? '#0066cc' : '#6b6b6b');
    uiText(P, (ready && timer ? timer + '  ·  ' : '') + t, 1150, 58, 30, '#6b6b6b', 600, 'right');
    const big = !card && !S.paused && hasNotes() && S.help === 'points'; // a key point has to read at a glance
    uiWrap(P, text, 50, big ? 150 : 122, big ? 76 : 40, 1100, big ? (S.cue ? 1 : 2) : 3, '#1d1d1f', 600, true);
    if (S.cue && !S.paused) uiWrap(P, S.cue, 50, 270, 28, 1100, 1, '#0066cc');
    const y = 306, h = 98;
    if (S.paused) {
      uiButton(P, 'resume', 'Carry on', 50, y, 740, h, { primary: true });
      uiButton(P, 'end', 'End session', 814, y, 336, h);
      return;
    }
    if (ready) {
      uiButton(P, 'done', 'Done answering', 50, y, 480, h, { primary: true });
      uiButton(P, 'repeat', 'Say it again', 554, y, 330, h);
    } else if (!card) {
      const back = hasNotes();
      if (back) uiButton(P, 'prev', 'Back', 50, y, 200, h, { off: S.li === 0 });
      if (!last || canTake()) uiButton(P, 'line', last ? 'Take a question' : 'Next', back ? 274 : 50, y, back ? 610 : 834, h, { primary: true });
    }
    if (S.sim) uiText(P, 'Simulation, written in advance', 50, y + h / 2, 30, '#6b6b6b', 500);
    uiButton(P, 'pause', 'Pause', 908, y, 242, h);
  });
}
function drawReport() {
  const R = S.summary, ask = S.before !== null && S.after === null, tab = S.sim ? 'sum' : vr.tab, PER = 3;
  const pages = Math.max(1, Math.ceil(S.log.length / PER)), pg = vr.page % pages;
  draw(bigPanel, ['report', tab, pg, R.stats.join(), R.tips.join(), S.before, S.after].join('~'), (P) => {
    uiHead(P, S.sim ? 'What AI feedback will look like' : 'Session report', S.sim ? `${SC().name}, simulated` : `${SC().name} · ${LEVELS[S.level].name}`);
    const box = (b, l, i, y) => {
      P.x.beginPath(); P.x.roundRect(60 + i * 366, y, 348, 150, 28); P.x.fillStyle = '#ffffff'; P.x.fill();
      uiText(P, b, 88 + i * 366, y + 58, b.length > 7 ? 46 : 58, '#1d1d1f', 700);
      uiText(P, l, 88 + i * 366, y + 112, 28, '#6b6b6b', 500);
    };
    let top = 196;
    if (!S.sim) {
      top = 290;
      [['sum', 'Summary'], ...(S.log.length ? [['qs', 'Questions']] : []), ['look', 'Eyes and voice']].forEach(([id, t], i) => uiButton(P, 'tab:' + id, t, 60 + i * 290, 188, 276, 78, { on: tab === id, px: 30 }));
    }
    if (tab === 'qs') {
      let y = top + 22;
      for (const q of S.log.slice(pg * PER, pg * PER + PER)) {
        y += uiWrap(P, q.text, 60, y, 31, 1080, 2) * 40;
        y += uiWrap(P, q.tip, 60, y, 28, 1080, 2, '#6b6b6b', 500) * 36 + 24;
      }
      if (pages > 1) uiButton(P, 'more', `More · ${pg + 1} of ${pages}`, 880, 60, 260, 78, { px: 28 });
    } else if (tab === 'look') {
      uiText(P, 'Where you looked', 60, top + 20, 30);
      R.look.forEach(([l, v], i) => {
        const y = top + 72 + i * 46;
        uiText(P, l, 60, y, 28, '#6b6b6b', 500); uiText(P, v + '%', 1140, y, 28, '#1d1d1f', 600, 'right');
        P.x.beginPath(); P.x.roundRect(220, y - 9, 800, 18, 9); P.x.fillStyle = '#dfe3ea'; P.x.fill();
        if (v) { P.x.beginPath(); P.x.roundRect(220, y - 9, Math.max(18, 8 * v), 18, 9); P.x.fillStyle = l === 'Away' ? '#86868b' : '#0066cc'; P.x.fill(); }
      });
      if (R.voice) R.voice.forEach(([b, l], i) => box(b, l, i, 568));
      else uiWrap(P, 'The microphone was off, so there is nothing about your voice this time.', 60, 620, 30, 1080, 2, '#6b6b6b', 500);
    } else {
      R.stats.forEach(([b, l], i) => box(b, l, i, top));
      let y = top + 196;
      if (ask) { uiText(P, 'How do you feel now?', 60, y, 34); uiRate(P, y + 32); y += 178; }
      else if (S.before !== null) { uiText(P, feelingText(), 60, y, 32, '#0066cc'); y += 54; }
      if (!ask) { uiText(P, S.sim ? 'One strong line, one to change' : 'What to try next', 60, y, 30); y += 46; }
      for (const tip of ask ? R.tips.slice(0, 1) : R.tips) y += uiWrap(P, tip, 60, y, 30, 1080, 2, '#1d1d1f', 500) * 39 + 14;
    }
    const more = S.level < 3;
    if (S.sim) {
      uiButton(P, 'mine', 'Now you try', 60, 766, 320, 100, { primary: true });
      uiButton(P, 'watch', 'Watch again', 398, 766, 260, 100);
      uiButton(P, 'change', 'Change scenario', 676, 766, 464, 100);
      return;
    }
    uiButton(P, 'again', 'Try again', 60, 766, 250, 100, { primary: true, off: vr.busy });
    uiButton(P, 'next', 'Next level', 326, 766, 250, 100, { off: !more || vr.busy });
    uiButton(P, 'change', 'Change scenario', 592, 766, 310, 100);
    uiButton(P, 'leave', 'Leave VR', 918, 766, 222, 100);
  });
}

async function vrApply() {
  vr.busy = true;
  await applyForm();
  vr.busy = false;
}
async function vrAct(id) {
  const [k, v] = id.split(':');
  tap();
  if (k === 'leave') { renderer.xr.getSession()?.end(); return; }
  if (k === 'done') { if (S.q && S.q.phase !== 'raise') answerDone(false); return; }
  if (k === 'repeat') { sayAgain(); return; }
  if (k === 'pause') { setPaused(true); return; }
  if (k === 'resume') { setPaused(false); return; }
  if (k === 'end') { endSession(); return; }
  if (k === 'line') { if (lastPart()) takeQuestion(); else step(1); return; }
  if (k === 'prev') { step(-1); return; }
  if (k === 'rate') { rate(Number(v)); return; }
  if (k === 'skip') { startSession(); return; }
  if (k === 'back') { vr.step--; return; }
  if (k === 'edit') { editSplit(); editGo(0); vr.step = 3; return; }
  if (k === 'key') { editKey(v); return; }
  if (k === 'editnext') { editKeep(); editGo(edit.i + 1); return; }
  if (k === 'editback') { editKeep(); editGo(edit.i - 1); return; }
  if (k === 'editdone') { editKeep(); vr.step = 2; return; }
  if (k === 'tab') { vr.tab = v; vr.page = 0; return; }
  if (k === 'more') { vr.page++; return; }
  if (vr.busy) return;
  if (k === 'path') { form.path.value = v; vr.step = 1; vrApply(); }
  else if (k === 'scene') { form.scene.value = v; vr.step = 2; vrApply(); }
  else if (k === 'level') { form.level.value = v; vrApply(); }
  else if (k === 'help' || k === 'mode') { form[k].value = v; touched[k] = true; readForm(); }
  else if (k === 'warm') { S.warm = $('opt-warm').checked = v === 'on'; }
  else if (k === 'start') { recentre(); begin(); }
  else if (k === 'watch') { recentre(); watch(); }
  else if (k === 'mine') { S.sim = null; readTalk(); begin(); }
  else if (k === 'again' || k === 'next') {
    if (k === 'next') form.level.value = String(S.level + 1);
    await vrApply();
    readTalk();
    if (S.after !== null) S.before = S.after;
    S.after = null;
    if (renderer.xr.isPresenting) startSession();
  } else if (k === 'change') { S.sim = null; S.phase = 'lobby'; vr.step = 1; $('report').hidden = true; $('lobby').hidden = false; }
}

// Put the person where the speaker stands, facing the audience, whatever way they turned in real life.
function recentre() {
  _v2.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const th = -Math.atan2(-_v2.x, -_v2.z), x = camera.position.x, z = camera.position.z;
  rig.rotation.y = th;
  rig.position.set(-(x * Math.cos(th) + z * Math.sin(th)), floorY, -(-x * Math.sin(th) + z * Math.cos(th)));
  rig.updateMatrixWorld(true);
  const eye = clamp(camera.position.y, .9, 2);
  bigPanel.mesh.position.set(0, eye - .08, -1.45);
  barPanel.mesh.position.set(0, eye - .68, -1);
  barPanel.mesh.rotation.x = -.6;
}

const ray = new THREE.Raycaster();
function pointAt(ctl) {
  const P = bigPanel.mesh.visible ? bigPanel : barPanel;
  ray.ray.origin.setFromMatrixPosition(ctl.matrixWorld);
  ray.ray.direction.set(0, 0, -1).transformDirection(ctl.matrixWorld);
  const hit = ray.intersectObject(P.mesh, false)[0];
  if (!hit) return null;
  const x = hit.uv.x * P.w, y = (1 - hit.uv.y) * P.h;
  const b = P.hits.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  return { point: hit.point, distance: hit.distance, id: b ? b.id : null };
}
for (const i of [0, 1]) {
  const ctl = renderer.xr.getController(i);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(.0025, .0025, 1, 8).rotateX(Math.PI / 2).translate(0, 0, -.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75, depthTest: false, toneMapped: false }));
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.016, .07, 6, 12).rotateX(Math.PI / 2).translate(0, 0, .03), new THREE.MeshBasicMaterial({ color: '#e6e6e8', toneMapped: false }));
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.011, 16, 12), new THREE.MeshBasicMaterial({ color: '#0066cc', depthTest: false, transparent: true, toneMapped: false }));
  line.renderOrder = 1001; dot.renderOrder = 1002;
  line.visible = body.visible = dot.visible = false;
  ctl.add(line, body); rig.add(ctl); scene.add(dot);
  const c = { ctl, line, body, dot, src: null };
  vr.ctls.push(c);
  ctl.addEventListener('connected', (e) => { c.src = e.data; });
  ctl.addEventListener('disconnected', () => { c.src = null; });
  ctl.addEventListener('select', () => {
    ctl.updateWorldMatrix(true, false);
    const hit = pointAt(ctl);
    if (hit?.id) {
      c.src?.gamepad?.hapticActuators?.[0]?.pulse?.(.4, 40);
      vrAct(hit.id);
    } else if (!hit && c.src?.targetRayMode === 'tracked-pointer' && !isHand(c.src) && S.phase === 'session') {
      // A controller trigger works from anywhere. Pinches don't, because people gesture while they speak.
      if (S.paused) return;
      if (S.q && S.q.phase !== 'raise' && S.q.phase !== 'moment') vrAct('done');
      else if ((!S.q || S.q.phase === 'moment') && !lastPart()) vrAct('line');
    }
  });
}

// Without the hand-tracking permission a hand has no `hand` object, only a hand profile name.
const isHand = (src) => !!src.hand || (src.profiles || []).some((p) => p.includes('hand'));

function updateVR(dt) {
  if (!renderer.xr.isPresenting) return;
  if (!vr.placed) {
    if (camera.position.y < .3) return; // wait for the first head pose
    vr.placed = true; recentre();
  }
  vr.group.visible = true;
  vr.group.position.y = floorY;
  const inSession = S.phase === 'session';
  bigPanel.mesh.visible = !inSession; barPanel.mesh.visible = inSession;
  const hover = [];
  for (const c of vr.ctls) {
    const held = c.src?.targetRayMode === 'tracked-pointer';
    const hit = c.src ? pointAt(c.ctl) : null;
    c.line.visible = held && (!inSession || !!hit);
    c.body.visible = held && !isHand(c.src);
    c.line.scale.z = hit ? hit.distance : 1.2;
    c.dot.visible = !!hit && held;
    if (hit) { c.dot.position.copy(hit.point); if (hit.id) hover.push(hit.id); }
    const over = hit?.id || '';
    if (over && over !== c.over) c.src?.gamepad?.hapticActuators?.[0]?.pulse?.(.12, 12); // a light tick as you move onto a button
    c.over = over;
  }
  vr.hover = hover;
  if (S.phase !== 'warm') breathDot.visible = false;
  if (inSession) drawBar(); else if (S.phase === 'warm') drawWarm(); else if (S.phase === 'report') drawReport(); else drawLobby();
  drawThings(dt);
}

async function enterVR() {
  const note = $('vr-note');
  if (!room) return;
  if (S.phase !== 'session') readTalk();
  initAudio();
  if (S.useMic && !mic.on) await startMic(); // ask for the microphone before the headset view takes over
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    await renderer.xr.setSession(session);
  } catch (e) {
    console.warn(e);
    note.hidden = false;
    note.textContent = e.name === 'SecurityError' || e.name === 'NotAllowedError'
      ? 'Almost there. Press Start in VR once more.'
      : "VR didn't start. Check that your headset is on and awake, then try again.";
  }
}
renderer.xr.addEventListener('sessionstart', () => { castShadows(); vr.placed = false; vr.step = S.phase === 'lobby' && vr.chosen ? 2 : 0; $('vr-note').hidden = true; camera.position.set(0, 0, 0); });
renderer.xr.addEventListener('sessionend', () => { castShadows();
  if (S.phase === 'session') endSession();
  else if (S.phase === 'warm') { S.phase = 'lobby'; $('warm').hidden = true; $('lobby').hidden = false; }
  stopMic();
  vr.group.visible = false;
  for (const c of vr.ctls) c.line.visible = c.body.visible = c.dot.visible = false;
  rig.rotation.y = 0; rig.position.set(0, floorY, 0);
  camera.position.set(0, 1.62, 0); camera.scale.set(1, 1, 1);
  renderer.setSize(innerWidth, innerHeight);
  frameView();
});
$('start-vr').addEventListener('click', enterVR);
$('hud-vr').addEventListener('click', enterVR);
(async () => {
  let ok = false;
  try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch (e) { /* blocked inside some embedded pages */ }
  $('start-vr').hidden = $('hud-vr').hidden = !ok;
  $('vr-help').hidden = ok;
  if (ok) { $('start-vr').className = 'btn primary lg'; $('start').className = 'btn secondary lg'; $('start').textContent = 'Start on this screen'; }
})();

/* ================= Start ================= */
{ // ?for=teacher or ?scene=viva opens the demo on that path
  const u = new URLSearchParams(location.search), see = u.get('watch'), sc = u.get('scene') || see, who = SCENES[sc]?.path || u.get('for');
  if (PATHS[who]) { form.path.value = who; vr.chosen = !!SCENES[sc]; if (SCENES[sc]) S.scene = sc; }
  if (SCENES[see]) { form.level.value = '1'; $('intro-what').textContent = SCENES[see].name.toLowerCase(); $('intro').hidden = false; }
}
readForm();
frameView();
setProgress(`Loading the ${ROOMS[S.room].name.toLowerCase()}…`, 0);
buildRoom();
renderer.setAnimationLoop(frame);
