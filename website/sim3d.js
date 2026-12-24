// The live miniature room. Loaded only when the section is near the screen; the still picture stays if this fails.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = new THREE.Vector3();

export async function createRoom(host, tag) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 40);
  scene.add(new THREE.HemisphereLight('#ffffff', '#cfd9e8', 2.1));
  const sun = new THREE.DirectionalLight('#ffffff', 1.75);
  sun.position.set(4, 9, 5.5); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 6; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  scene.add(sun);
  const pivot = new THREE.Group(); scene.add(pivot);

  const blue = new THREE.MeshStandardMaterial({ color: '#0066cc', roughness: .35 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.36, .028, 12, 48).rotateX(Math.PI / 2), blue);
  const dots = new THREE.Group();
  for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.075, 20, 14), blue); d.position.x = (i - 1) * .23; d.castShadow = true; dots.add(d); }
  const lit = new THREE.MeshStandardMaterial({ color: '#8ec5ff', roughness: .5 }); // the person who is asking
  ring.visible = dots.visible = false;

  const loader = new GLTFLoader(), cache = {};
  let cur = null, askerIx = 0, mode = 'idle', mood = 0, t0 = 0, turn = 0, want = 0, drag = null, running = false, last = 0;

  const load = (id) => cache[id] ||= loader.loadAsync(`assets/3d/${id}.scene.json`).then((g) => {
    const root = g.scene, people = [];
    root.traverse((o) => {
      if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.metalness = 0; }
      if (/^(P\d+|YOU)$/.test(o.name)) {
        const p = { g: o, y: o.position.y, head: o.getObjectByName(o.name + '_head'), arm: o.getObjectByName(o.name + '_arm'), meshes: [], raise: 0, look: 0, ph: people.length * 1.7 };
        p.hy = p.head.position.y;
        o.traverse((m) => { if (m.isMesh) p.meshes.push([m, m.material]); });
        if (o.name === 'YOU') root.userData.you = p; else people.push(p);
      }
    });
    root.userData.people = people;
    return root;
  });

  function size() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(39.6) / 2) / Math.min(camera.aspect, 1.4545))); // same view as the still picture
    camera.updateProjectionMatrix();
  }
  function frame(ms) {
    if (!running) return;
    requestAnimationFrame(frame);
    const t = ms / 1000, dt = Math.min(.05, t - last); last = t;
    if (!cur) return;
    const k = 1 - Math.exp(-dt * 7), live = REDUCED ? 0 : 1;
    turn += (want - turn) * k; if (!drag) want *= 1 - dt * .25;
    pivot.rotation.y = turn + live * Math.sin(t * .35) * .035;
    const { people, you } = cur.userData, asker = people[askerIx % people.length];
    people.forEach((p, i) => {
      const me = p === asker, up = me && mode === 'ask' ? 1 : 0;
      if (p.lit !== me) { p.lit = me; for (const [m, own] of p.meshes) m.material = me ? lit : own; }
      p.raise += (up - p.raise) * k;
      p.arm.rotation.set(p.raise * 2.75, 0, p.raise * .18);
      // good answers get nods, unclear ones get heads turning away
      const nod = mood > 0 && i % 3 !== 1 ? Math.max(0, Math.sin(t * 6 + p.ph)) * .028 * live : 0;
      p.head.position.y = p.hy - nod;
      const away = mood < 0 && !me && i % 3 !== 0 ? Math.sin(p.ph * 3) > 0 ? .06 : -.06 : 0;
      p.look += (away - p.look) * k; p.head.position.x = p.look;
      p.g.position.y = p.y + (me && mode === 'reply' ? Math.abs(Math.sin(t * 8)) * .025 * live : 0);
      p.g.scale.y += ((p.s0 ??= p.g.scale.y) * (1 + Math.sin(t * 1.6 + p.ph) * .008 * live) - p.g.scale.y) * k;
    });
    const talk = mode === 'you';
    you.g.position.y = you.y + (talk ? Math.abs(Math.sin(t * 7)) * .03 * live : 0);
    you.raise += ((talk ? .42 + .12 * Math.sin(t * 5) * live : 0) - you.raise) * k;
    you.arm.rotation.x = you.raise * 2.75;
    ring.visible = mode !== 'idle';
    const on = talk ? you : asker;
    ring.position.copy(on.g.position); ring.position.y = on.y + (on === you || cur.name === 'stage' ? .03 : -.4);
    dots.visible = mode === 'think';
    asker.head.getWorldPosition(V);
    if (dots.visible) { dots.position.copy(V).setY(V.y + .48); dots.quaternion.copy(camera.quaternion); dots.children.forEach((d, i) => { const s = Math.max(0, Math.sin((t - t0) * 6 - i * .8)); d.position.y = s * .1 * live; d.scale.setScalar(.8 + s * .35); }); }
    V.y += mode === 'think' ? .7 : .42; V.project(camera);
    tag.style.transform = `translate(-50%,-100%) translate(${((V.x + 1) / 2 * host.clientWidth).toFixed(1)}px,${((1 - V.y) / 2 * host.clientHeight).toFixed(1)}px)`;
    renderer.render(scene, camera);
  }
  scene.add(dots);
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { drag = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (drag === null) return; want = Math.max(-.5, Math.min(.5, want + (e.clientX - drag) * .006)); drag = e.clientX; });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { drag = null; });
  new ResizeObserver(size).observe(host);

  return {
    async show(id, ix) {
      const root = await load(id);
      if (cur) pivot.remove(cur);
      cur = root; cur.name = id; pivot.add(root); cur.add(ring); askerIx = ix;
      const top = id === 'stage' ? .8 : .55;
      camera.position.set(5.2, 6.6, 9.2).multiplyScalar(id === 'stage' ? 1.1 : 1); camera.lookAt(0, top, 0);
      if (!el.parentNode) host.append(el);
      size();
      host.classList.add('live');
    },
    set(m, ix, feel = 0) { mode = m; mood = feel; if (ix !== undefined) askerIx = ix; t0 = performance.now() / 1000; },
    run(on) { if (on === running) return; running = on; if (on) { last = performance.now() / 1000; requestAnimationFrame(frame); } }
  };
}
