/* Real 3D people. Characters and movements: Microsoft Rocketbox Avatar Library, MIT licence (assets/people3d/LICENSE.txt).
   Each person is one mesh with one picture, so a full room stays light enough for a headset. */
import * as THREE from 'three';

const bytes = (s) => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
const AS = (T, s) => new T(bytes(s).buffer);

/* ---------- Files to geometry ---------- */
export function geometry(d) {
  const g = new THREE.BufferGeometry(), p = AS(Int16Array, d.p), pos = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) pos[i] = p[i] * 1e-4; // hundredths of a centimetre to metres
  g.setIndex(new THREE.BufferAttribute(AS(Uint16Array, d.i), 1));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(AS(Int8Array, d.nn), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(AS(Uint16Array, d.u), 2, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bytes(d.a), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(bytes(d.w), 4, true));
  return g;
}

export function movesFrom(json) {
  const out = {};
  for (const [name, m] of Object.entries(json)) {
    const times = Float32Array.from({ length: m.n }, (_, i) => i * m.d / (m.n - 1));
    const tracks = [];
    for (const [b, s] of Object.entries(m.b)) {
      const q = AS(Int16Array, s), v = new Float32Array(q.length);
      for (let i = 0; i < q.length; i++) v[i] = q[i] / 32767;
      tracks.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', q.length > 4 ? times : [0], v));
    }
    tracks.push(new THREE.VectorKeyframeTrack('Root.position', times, m.Root.map((x) => x * .01)));
    out[name] = new THREE.AnimationClip(name, m.d, tracks);
  }
  return out;
}

function skeletonFrom(list) {
  const bones = list.map(([n, , p, q, s]) => { const b = new THREE.Bone(); b.name = n; b.position.set(p[0] * .01, p[1] * .01, p[2] * .01); b.quaternion.set(...q).normalize(); b.scale.setScalar(s); return b; });
  list.forEach(([, parent], i) => { if (parent >= 0) bones[parent].add(bones[i]); });
  return bones;
}

/* ---------- A person ---------- */
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _q = Q(), _r = Q(), _p = Q(), _i = Q(), FWD = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
const SPHERE = new THREE.Sphere(new THREE.Vector3(0, .8, 0), 1.3);
const damp = (a, b, k) => a + (b - a) * k;

export class Person {
  /** asset: { json, mat, geo }, moves: name → clip */
  constructor(asset, moves, far = false) {
    const bones = skeletonFrom(asset.json.bones);
    this.group = new THREE.Group();
    this.group.add(bones[0]);
    this.group.updateMatrixWorld(true);
    this.b = Object.fromEntries(bones.map((b) => [b.name, b]));
    // which way each face bone points in the standing pose, so it can be steered later
    this.headRest = this.global(this.b.Head, Q()).invert();
    this.rest = {};
    for (const n of ['MJaw', 'REyeBlinkTop', 'LEyeBlinkTop', 'REye', 'LEye']) if (this.b[n]) this.rest[n] = this.b[n].quaternion.clone();
    const mesh = new THREE.SkinnedMesh(far ? asset.geo.mid : asset.geo.near, asset.mat);
    mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
    mesh.boundingSphere = SPHERE;
    mesh.castShadow = mesh.receiveShadow = true;
    this.mesh = mesh;
    this.group.add(mesh);
    this.moves = moves;
    this.clean = ['Spine1', 'Neck', 'Head', 'R_UpperArm', 'R_Forearm', 'R_Hand'].map((n) => [this.b[n], this.b[n].quaternion.clone()]);
    this.mixer = new THREE.AnimationMixer(this.group);
    this.blinkAt = Math.random() * 4; this.t = Math.random() * 10;
    this.look = 0; this.talk = 0; this.arm = { raise: 0, phone: 0 };
    this.jaw = 0; this.nod = 0; this.lean = 0;
  }
  play(name, { fade = .6, once = false, at } = {}) {
    const clip = this.moves[name];
    if (!clip || this.now === name) return;
    const a = this.mixer.clipAction(clip);
    a.reset(); a.enabled = true; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once;
    a.time = at ?? (once ? 0 : Math.random() * clip.duration);
    a.setEffectiveWeight(1); a.play();
    if (this.action) { if (fade) this.action.crossFadeTo(a, fade, false); else this.action.stop(); }
    this.action = a; this.now = name;
    return clip.duration;
  }
  // turn of a bone inside the person, ignoring where the person stands
  global(bone, out) { out.copy(bone.quaternion); for (let x = bone.parent; x && x !== this.group; x = x.parent) out.premultiply(x.quaternion); return out; }
  turn(bone, r) { this.global(bone.parent, _p); _i.copy(_p).invert(); bone.quaternion.premultiply(_p).premultiply(r).premultiply(_i); }
  aim(bone, child, x, y, z, w) {
    if (w < .002) return;
    this.global(bone, _q); _a.copy(child.position).applyQuaternion(_q).normalize();
    _b.set(x, y, z).normalize();
    _r.setFromUnitVectors(_a, _b); _q.identity().slerp(_r, w); _r.copy(_q);
    this.turn(bone, _r);
  }
  /** o: { eye: point in the world to look at, look 0..1, talk 0..1, raise, phone, nod, lean } */
  update(dt, o) {
    const b = this.b, k = 1 - Math.exp(-dt * 4);
    this.t += dt;
    // the mixer skips bones that hold still, so undo last frame's steering before it runs
    for (const [bone, q] of this.clean) bone.quaternion.copy(q);
    this.mixer.update(dt);
    for (const [bone, q] of this.clean) q.copy(bone.quaternion);
    this.arm.raise = damp(this.arm.raise, o.raise || 0, k);
    this.arm.phone = damp(this.arm.phone, o.phone || 0, k);
    this.look = damp(this.look, o.look ?? .8, k);
    this.lean = damp(this.lean, o.lean || 0, k);
    if (Math.abs(this.lean) > .002) { _r.setFromAxisAngle(X, this.lean); this.turn(b.Spine1, _r); }
    const up = this.arm.raise, ph = this.arm.phone, ease = (w) => w * w * (3 - 2 * w);
    if (up > .002) {
      const w = ease(up);
      this.aim(b.R_UpperArm, b.R_Forearm, -.62, .5, .45, w); this.aim(b.R_Forearm, b.R_Hand, .05, 1, .12, w); this.aim(b.R_Hand, b.R_Finger2, 0, 1, .05, w);
    }
    if (ph > .002) {
      const w = ease(ph);
      this.aim(b.R_UpperArm, b.R_Forearm, -.18, -.9, .5, w); this.aim(b.R_Forearm, b.R_Hand, .42, .32, .85, w); this.aim(b.R_Hand, b.R_Finger2, .5, .45, .7, w);
    }
    // eyes and head follow the speaker, or drop to the phone
    const h = b.Head;
    this.global(h, _q).multiply(this.headRest); _a.copy(FWD).applyQuaternion(_q);
    if (o.eye) {
      _c.copy(o.eye); this.group.worldToLocal(_c);
      _b.copy(_c).sub(this.headPoint || (this.headPoint = this.localPoint(h, V()))).normalize();
      let yaw = Math.atan2(_b.x, _b.z), pitch = Math.asin(THREE.MathUtils.clamp(_b.y, -1, 1));
      yaw = THREE.MathUtils.clamp(yaw, -1.05, 1.05); pitch = THREE.MathUtils.clamp(pitch, -.5, .5);
      const y0 = Math.atan2(_a.x, _a.z), p0 = Math.asin(THREE.MathUtils.clamp(_a.y, -1, 1));
      yaw = damp(y0, yaw, this.look); pitch = damp(p0, pitch, this.look * .85);
      pitch = damp(pitch, -.62, ph); yaw = damp(yaw, -.12, ph);
      _b.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      _r.setFromUnitVectors(_a, _b); _q.identity().slerp(_r, .4);
      const part = _r.clone().multiply(_q.clone().invert());
      _r.copy(_q); this.turn(b.Neck, _r); this.turn(h, part);
    }
    if (o.nod) { _r.setFromAxisAngle(X, o.nod); this.turn(h, _r); }
    // blinking and talking
    if (this.t > this.blinkAt + .16) this.blinkAt = this.t + 1.5 + Math.random() * 4.5;
    const lid = this.t > this.blinkAt ? Math.sin((this.t - this.blinkAt) / .16 * Math.PI) : 0;
    this.face('REyeBlinkTop', lid * .5 + ph * .16); this.face('LEyeBlinkTop', lid * .5 + ph * .16);
    const open = o.talk ? Math.max(0, Math.sin(this.t * 17) * .55 + Math.sin(this.t * 10.3 + 1) * .45 + .25) * o.talk : 0;
    this.jaw = damp(this.jaw, open * .1, 1 - Math.exp(-dt * 26));
    this.face('MJaw', this.jaw);
  }
  face(name, a) { const b = this.b[name]; if (!b) return; b.quaternion.copy(this.rest[name]); if (a > .001) { _r.setFromAxisAngle(X, a); this.turn(b, _r); } }
  localPoint(bone, v) { v.copy(bone.position); for (let x = bone.parent; x && x !== this.group; x = x.parent) v.applyQuaternion(x.quaternion).add(x.position); return v; }
  dispose() { this.mixer.stopAllAction(); this.mesh.skeleton.dispose(); }
}
