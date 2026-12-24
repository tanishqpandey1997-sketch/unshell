/* The film's hero: one of the demo's 3D people, standing, with a plain white headset she can wear. Runs inside the demo page. */
export function makeHero({ THREE, Person, asset, clips, renderer, scene }) {
  const V = THREE.Vector3, body = new Person(asset, { ...clips }, false), g = body.group; scene.add(g);
  { const l = body.localPoint(body.b.LEye, new V()), r = body.localPoint(body.b.REye, new V()); body.eyes = l.add(r).multiplyScalar(.5); }
  body.clean.push(...['L_UpperArm', 'L_Forearm', 'L_Hand', 'R_Finger2'].map((n) => [body.b[n], body.b[n].quaternion.clone()]));
  body.play('idle', { fade: 0, at: .5 }); body.update(.01, { look: 0 });
  // soft boxes for the headset to reflect
  const es = new THREE.Scene(); es.background = new THREE.Color('#8f98a8');
  const box = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  box(6, 3, 0, 5, 2, '#fff', 7); box(2, 5, -5, 1, 2, '#fff', 4); box(1.2, 5, 5, 1, 1, '#dbe8ff', 5); box(8, 8, 0, -5, 0, '#aeb6c4', 1);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(es, .03).texture;
  const phys = (color, roughness, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, envMap: env, envMapIntensity: .85, ...o });
  const WHITE = phys('#eef1f5', .3, { clearcoat: .6, clearcoatRoughness: .15 }), DARK = phys('#12151c', .75), GLASS = phys('#0c1018', .07, { clearcoat: 1, metalness: .3 }), STRAP = phys('#dfe4ec', .8), BLUE = new THREE.MeshBasicMaterial({ color: '#2b8cff' });
  const hs = new THREE.Group(); g.add(hs);
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  // every part is bent round the face, like a real visor
  const bend = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - p.getX(i) ** 2 * 3.1); geo.computeVertexNormals(); return geo; };
  const slab = (w, h, r, d, z, m, bevel = .012) => { const o = new THREE.Mesh(bend(new THREE.ExtrudeGeometry(rr(w, h, r), { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 8, curveSegments: 24 })), m); o.position.z = z; hs.add(o); return o; };
  slab(.150, .082, .036, .022, .006, DARK, .006); slab(.158, .082, .038, .030, .040, WHITE); slab(.136, .060, .028, .004, .080, GLASS, .004);
  const TILT = .16, N = 96, rad = new Array(N).fill(.09), C0 = -.075, eyes = body.eyes, P = asset.geo.near.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) - eyes.x, y = P.getY(i) - eyes.y, z = P.getZ(i) - eyes.z - C0; if (Math.abs(y + (z + C0) * TILT) > .04 || z + C0 > .03 || Math.hypot(x, z) > .3) continue; const k = Math.floor((Math.atan2(x, z) / Math.PI / 2 + 1) * N) % N; for (let d = -2; d <= 2; d++) { const q = (k + d + N) % N; rad[q] = Math.max(rad[q], Math.hypot(x, z)); } }
  let R = rad.map((r) => r + .005); for (let n = 0; n < 40; n++) R = R.map((r, i) => (R[(i + N - 1) % N] + r * 2 + R[(i + 1) % N]) / 4);
  { const pos = [], idx = []; for (let i = 0; i <= N; i++) { const a = (i % N + .5) / N * Math.PI * 2, ex = Math.abs(Math.sin(a)); for (const [dr, dy] of [[0, -.015], [.006, -.013], [.006, .013], [0, .015]]) { const r = R[i % N] + dr, z = Math.cos(a) * r + C0; pos.push(Math.sin(a) * r, -z * TILT + dy, z); } }
    for (let i = 0; i < N; i++) { const a = (i + .5) / N * Math.PI * 2; if (Math.cos(a) * R[i] + C0 > .02) continue; for (let k = 0; k < 4; k++) { const a0 = i * 4 + k, b0 = i * 4 + (k + 1) % 4; idx.push(a0, a0 + 4, b0, b0, a0 + 4, b0 + 4); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setIndex(idx); G.computeVertexNormals(); STRAP.side = 2; hs.add(new THREE.Mesh(G, STRAP)); }
  for (const s of [-1, 1]) { const j = new THREE.Mesh(new THREE.CylinderGeometry(.020, .020, .012, 40).rotateZ(Math.PI / 2), WHITE); j.position.set(s * .098, .004, .012); hs.add(j); const d = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, .0135, 24).rotateZ(Math.PI / 2), BLUE); d.position.copy(j.position); d.position.x += s * .001; hs.add(d); }
  const a = new V(), b = new V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), face = new V();
  const dot = document.createElement('canvas'); dot.width = dot.height = 128; { const x = dot.getContext('2d'), r = x.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(20,28,48,.5)'); r.addColorStop(.45, 'rgba(20,28,48,.2)'); r.addColorStop(1, 'rgba(20,28,48,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false })); shadow.position.y = .008; g.add(shadow);
  const aim = (s, up, fore, hand, w) => { const B = body.b; body.aim(B[s + 'UpperArm'], B[s + 'Forearm'], ...up, w); body.aim(B[s + 'Forearm'], B[s + 'Hand'], ...fore, w); body.aim(B[s + 'Hand'], B[s + 'Finger2'], ...hand, w); };
  // two-bone reach: puts the wrist at a point, elbow down and out
  const reach = (s, to, hand, w) => { if (w < .002) return; const B = body.b, o = body.localPoint(B[s + 'UpperArm'], new V()), A = B[s + 'Forearm'].position.length(), L = B[s + 'Hand'].position.length(), d = to.clone().sub(o), D = Math.min(d.length(), (A + L) * .985), n = d.normalize(), pole = new V(s === 'L_' ? .55 : -.55, -1, -.1); pole.addScaledVector(n, -pole.dot(n)).normalize(); const c = (A * A + D * D - L * L) / (2 * A * D), el = o.clone().addScaledVector(n, A * c).addScaledVector(pole, A * Math.sqrt(1 - c * c)), w0 = o.clone().addScaledVector(n, D); aim(s, el.clone().sub(o).toArray(), w0.sub(el).toArray(), hand, w); };
  return { body, g, hs, shadow, mats: [WHITE, DARK, GLASS, STRAP],
    /* o: eye, look, lean, nod, L and R arm directions, hs: 'face' | 'hand' | null, put: 0 carried low .. 1 on the face, hold: hands on it 0..1, hand: [x,y,z] right hand target */
    pose(dt, T, o) {
      const act = body.action, D = act.getClip().duration; act.time = ((T + 30 - dt) % D); body.t = T - dt; body.blinkAt = 1e9; for (const k of o.blinks || []) if (T >= k && T < k + .16) body.blinkAt = k;
      body.update(dt, { look: .9, ...o }); aim('L_', ...o.L, o.arms ?? 1); aim('R_', ...o.R, o.arms ?? 1);
      hs.visible = !!o.hs; if (o.hs === 'face') {
        body.localPoint(body.b.LEye, a); body.localPoint(body.b.REye, b); face.copy(a).add(b).multiplyScalar(.5); body.global(body.b.Head, q).multiply(body.headRest); face.add(a.set(0, 0, .004).applyQuaternion(q));
        const k = o.put, u = Math.min(1, k / .62), v = Math.max(0, (k - .62) / .38), sm = (x) => x * x * (3 - 2 * x), U = sm(u), W = sm(v);
        hs.position.set(face.x, 1.12 + (face.y - 1.12) * U, face.z + .30 - .13 * U).lerp(face, W); q2.setFromEuler(e.set(.25 + .75 * U, 0, 0)).slerp(q, W); hs.quaternion.copy(q2);
        for (const [s, x] of [['L_', 1], ['R_', -1]]) { a.set(x * .082, -.012, .05).applyQuaternion(hs.quaternion).add(hs.position); a.add(b.set(x * .055, -.085, -.035)); reach(s, a, [-x * .30, .8, .5], o.hold); }
      } else if (o.hs === 'hand') { reach('R_', a.set(...o.hand), [.25, -.25, .95], 1); body.localPoint(body.b.R_Finger2, hs.position); hs.position.add(a.set(.05, -.03, .045)); hs.quaternion.setFromEuler(e.set(o.tip ?? .35, .5, -.12)); }
    } };
}
/* The room grows out from a point: nothing exists beyond the edge, and the edge glows blue. */
export function growable(THREE, root) {
  const U = { gC: { value: new THREE.Vector3() }, gR: { value: 999 }, gL: { value: 1 } }, done = new Set();
  root.traverse((o) => { if (!o.isMesh && !o.isInstancedMesh) return; for (const m of [].concat(o.material)) { if (done.has(m)) continue; done.add(m); if (m.isShaderMaterial) continue;
    m.onBeforeCompile = (s) => { s.uniforms.gC = U.gC; s.uniforms.gR = U.gR; s.uniforms.gL = U.gL;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;').replace('#include <project_vertex>', '#include <project_vertex>\nvGw = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw; uniform vec3 gC; uniform float gR; uniform float gL;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat gD = gR - distance(vGw, gC); if (gD < 0.) discard;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nfloat gE = exp(-gD * 9.) * step(gR, 900.); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.25,.62,1.), gE * .85) + gE * gE * .5; gl_FragColor.rgb *= gL;'); };
    m.customProgramCacheKey = () => 'grow'; m.needsUpdate = true; } });
  return U;
}
