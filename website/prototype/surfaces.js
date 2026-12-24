/* How things look up close: polish, fine texture and people's shadows on the room, and skin, cloth and folds on the people.
   The rooms keep their baked light. This adds what a baked picture can't hold, cheaply enough for a headset. */
import * as THREE from 'three';

const NOISE = `
  float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
  // noise that fades out before it gets too small to draw, so nothing shimmers in a headset
  float fine(vec3 p){ vec3 w = fwidth(p); float k = 1. - smoothstep(.35, 1.1, max(w.x, max(w.y, w.z))); return k <= 0. ? 0. : (n3(p) - .5) * k; }`;

/** 1 on a screen; 0 in a headset, which draws everything twice and can't show the very finest grain anyway. */
export const finest = { value: 1 };
/** 0 switches the reflections off on a device that can't keep up. */
export const mirrors = { value: 1 };

/** What a polished surface sees: a picture of the empty room from its middle. */
export function reflections(renderer, shell, box, at) {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.CubeCamera(.05, 80, rt), sc = new THREE.Scene(), home = shell.parent, xr = renderer.xr.enabled;
  cam.position.copy(at); sc.add(shell, cam);
  shell.traverse((o) => { if (o.material?.uniforms_) o.material.uniforms_.uEnvOn.value = 0; });
  renderer.xr.enabled = false; cam.update(renderer, sc); renderer.xr.enabled = xr;
  if (home) home.add(shell); else sc.remove(shell);
  shell.traverse((o) => { const u = o.material?.uniforms_; if (u) { u.uEnv.value = rt.texture; u.uAt.value.copy(at); u.uMin.value.copy(box.min); u.uMax.value.copy(box.max); u.uEnvOn.value = 1; } });
  return rt;
}

/** The room itself. `surf` on the mesh says how polished each part is and which fine texture it has. */
export function roomMaterial(map, { shadow = .5, gloss = 1, hall = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, toneMapped: false });
  const u = m.uniforms_ = { uEnv: { value: null }, uEnvOn: { value: 0 }, uAt: { value: new THREE.Vector3() }, uMin: { value: new THREE.Vector3() }, uMax: { value: new THREE.Vector3() }, uShade: { value: shadow }, uGloss: { value: gloss }, uFine: finest, uMirror: mirrors };
  m.defines = { ...(hall ? { HALL: 1 } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vSurf; varying vec3 vW; varying vec3 vWN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSurf = surf; vW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
  varying vec3 vSurf; varying vec3 vW; varying vec3 vWN; uniform samplerCube uEnv; uniform float uEnvOn, uShade, uGloss, uFine, uMirror; uniform vec3 uAt, uMin, uMax;${NOISE}
  float extra(vec3 p){ return uFine < .5 ? 0. : fine(p); }`)
      .replace('#include <opaque_fragment>', `
  vec3 base = diffuseColor.rgb, N = normalize(vWN), V = normalize(cameraPosition - vW), bump = vec3(0.);
  if (!gl_FrontFacing) N = -N;
  float polish = vSurf.r, kind = floor(vSurf.g * 10. + .5), d = 0.;
  #ifdef HALL
    polish = N.y > .9 && vW.y < 1.3 ? .62 : .2; kind = 0.;
  #endif
  if (kind > .5 && kind < 4.5) { // wood: long fibres, pores, and boards on a floor
    vec3 p = kind < 1.5 ? vW.zyx : kind < 2.5 || kind > 3.5 ? vW.xyz : vW.xzy;
    float wave = (n3(p * vec3(5., 5., .8)) - .5) * .02; p.x += wave;
    float f1 = fine(p * vec3(210., 210., 5.)), f2 = extra(p * vec3(620., 620., 16.)), pore = smoothstep(.16, .4, extra(p * vec3(420., 420., 24.) + 7.));
    d = f1 * .34 + f2 * .3 - pore * .2; bump.x = f1 * .02;
    polish *= 1. - pore * .4 + f1 * .3;
  } else if (kind > 4.5 && kind < 5.5) { d = fine(vW * 380.) * .55 + extra(vW * 130.) * .3 + (n3(vW * 9.) - .5) * .06; }
  else if (kind > 5.5 && kind < 6.5) { // cloth: a crossed weave
    vec3 q = vW * 900.; float k = 1. - smoothstep(.5, 2.4, max(fwidth(q.x), max(fwidth(q.y), fwidth(q.z))));
    d = (sin(q.x + q.z) * sin(q.y * 1.02 + q.z * .3)) * .11 * k + extra(vW * 260.) * .3;
    base += base * pow(1. - max(dot(N, V), 0.), 3.) * .5; }
  else if (kind > 6.5) { d = fine(vW * 240.) * .035 + (n3(vW * 1.7) - .5) * .02; }
  base *= 1. + d;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    float lit = getShadowMask(), face = smoothstep(-.05, .35, dot(N, normalize((vec4(directionalLights[0].direction, 0.) * viewMatrix).xyz)));
    base *= 1. - uShade * (1. - lit) * face;
  #endif
  if (uEnvOn * uMirror > .5 && polish > .02) {
    vec3 n = normalize(N + bump), R = reflect(-V, n);
    vec3 a = (uMax - vW) / R, b = (uMin - vW) / R, far = max(a, b); float hit = min(far.x, min(far.y, far.z));
    vec3 dir = vW + R * hit - uAt; float spread = clamp(hit * .5, .25, 1.);
    vec3 seen = textureLod(uEnv, dir, mix(5.5, 1.2, polish) * mix(.7, 1.1, spread)).rgb;
    float l = dot(seen, vec3(.3, .6, .1)); seen *= 1. + 1.6 * smoothstep(.75, 1., l); // lamps are brighter than a picture can store
    float F = (.035 + .965 * pow(1. - max(dot(n, V), 0.), 5.)) * polish * polish * uGloss * 1.9;
    F *= 1. - .92 * smoothstep(.7, 1., dot(base, vec3(.3, .6, .1))); // paper and lamps stay clean
    base = mix(base, seen, clamp(F, 0., .72));
  }
  outgoingLight = base;
  #include <opaque_fragment>`);
    if (!s.fragmentShader.includes('shadowmask_pars_fragment')) s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>');
  };
  m.customProgramCacheKey = () => 'room' + (hall ? 'h' : '');
  return m;
}

/** A beam of stage light: bright at the lamp, soft at the edges, with haze drifting through it. */
export function beamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { uT: { value: 0 }, uTint: { value: new THREE.Color('#dfe9ff') }, uK: { value: .2 } },
    vertexShader: 'varying vec3 vN, vV, vW; varying float vL; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vL = uv.y; vN = mat3(modelMatrix) * normal; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vN, vV, vW; varying float vL; uniform float uT, uK; uniform vec3 uTint;${NOISE}
      void main(){ float soft = pow(abs(dot(normalize(vN), normalize(vV))), 2.2), haze = .55 + .9 * n3(vW * vec3(.7, .45, .7) + vec3(uT * .12, -uT * .05, 0.)) * (.6 + .4 * n3(vW * 2.1 - uT * .1));
        gl_FragColor = vec4(uTint * uK * soft * haze * (.1 + .9 * pow(vL, 2.4)) * smoothstep(0., .22, vL), 1.); }`
  });
}

/** People: folds and pores read from their own picture, softer light through skin, a little shine, and a rim from the room. */
export const peopleLook = { uRim: { value: new THREE.Color('#ffffff') }, uRimK: { value: .16 }, uDeep: { value: .25 } };
export function dress(m) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, peopleLook);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTall;').replace('#include <begin_vertex>', '#include <begin_vertex>')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTall = transformed.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
  varying float vTall; uniform vec3 uRim; uniform float uRimK, uDeep;`)
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
  float tone(vec2 uv){ return dot(texture2D(map, uv).rgb, vec3(.3, .59, .11)); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  vec3 tint = diffuseColor.rgb; float hi = max(tint.r, max(tint.g, tint.b)) + 1e-4;
  float skin = smoothstep(.12, .3, (tint.r - tint.g) / hi) * smoothstep(-.02, .06, (tint.g - tint.b) / hi) * (1. - smoothstep(.6, .85, (tint.r - tint.b) / hi)) * smoothstep(.04, .12, hi);
  { vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv); float t0 = tone(vMapUv);
    vec2 dh = vec2(tone(vMapUv + dx) - t0, tone(vMapUv + dy) - t0) / (hi * .6 + .12) * mix(.0036, .0006, skin);
    vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1) * faceDirection;
    vec3 g = sign(det) * (dh.x * r1 + dh.y * r2), bent = normalize(abs(det) * normal - g);
    normal = normalize(mix(normal, bent, .85)); }`)
      .replace('#include <opaque_fragment>', `
  { vec3 V = normalize(vViewPosition); float ndv = max(dot(normal, V), 0.);
    #if NUM_DIR_LIGHTS > 0
      vec3 L = directionalLights[0].direction, H = normalize(L + V); float nl = dot(normal, L), nh = max(dot(normal, H), 0.);
      float open = clamp(dot(reflectedLight.directDiffuse, vec3(1.)) / (dot(diffuseColor.rgb * directionalLights[0].color, vec3(1.)) * max(nl, .08) * RECIPROCAL_PI + 1e-3), 0., 1.);
      vec3 glow = directionalLights[0].color * RECIPROCAL_PI;
      outgoingLight += diffuseColor.rgb * glow * skin * vec3(.34, .12, .07) * smoothstep(-.45, .1, nl) * (1. - smoothstep(.1, .55, nl)); // light carried through skin
      outgoingLight += glow * open * (skin * (.05 * pow(nh, 14.) + .05 * pow(nh, 60.)) + (1. - skin) * .1 * min(hi, .3) * pow(nh, 12.));
    #endif
    outgoingLight *= 1. - uDeep * (1. - smoothstep(.25, .95, vTall)); // less light gets under a table
    outgoingLight += uRim * uRimK * pow(1. - ndv, 4.) * (.03 + diffuseColor.rgb); }
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'person';
  return m;
}
