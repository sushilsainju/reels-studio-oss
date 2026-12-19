// Line-art engine: one material in two modes (grey tone / normal + linear depth), edge tracing in three tiers,
// 2× supersampling with 8 sub-pixel jitters accumulated in a 0.12-frame shutter. Adapted from the Line-Art Cutaway style's technique.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

THREE.ColorManagement.enabled = false;
export const SS = 2;
const JOFF = [[-0.125, -0.375], [0.375, -0.125], [0.125, 0.375], [-0.375, 0.125], [0, 0], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25]];

// uKind: 0 surface · 3 path that is air (steam): invisible until lit · 7 path that is a solid part: grey until lit
//        4 rubber gasket (own lighter hatch) · 6 water (horizontal-line hatch) · 8 dark handle
const VS = `
#include <clipping_planes_pars_vertex>
attribute float aS;
varying vec3 vN; varying vec3 vWN; varying float vVZ; varying float vS;
void main(){
  vec4 mvPosition = modelViewMatrix * vec4(position,1.);
  vN = normalize(normalMatrix*normal); vWN = normalize(mat3(modelMatrix)*normal);
  vVZ = -mvPosition.z; vS = aS;
  gl_Position = projectionMatrix*mvPosition;
  #include <clipping_planes_vertex>
}`;
const FS = `
#include <clipping_planes_pars_fragment>
uniform float uMode; uniform vec3 uColor; uniform vec3 uColor0; uniform float uKind; uniform float uPath;
varying vec3 vN; varying vec3 vWN; varying float vVZ; varying float vS;
float hatch(float period){ float h = mod(gl_FragCoord.x + gl_FragCoord.y, period); return smoothstep(0.6, 1.6, h) * (1. - smoothstep(2.6, 3.6, h)); }
float hlines(float period){ float h = mod(gl_FragCoord.y, period); return smoothstep(0.6, 1.6, h) * (1. - smoothstep(2.4, 3.4, h)); }
void main(){
  #include <clipping_planes_fragment>
  bool path = (uKind>2.5 && uKind<3.5) || (uKind>6.5 && uKind<7.5);
  bool lit = path && vS < uPath;
  if(uKind>2.5 && uKind<3.5 && !lit) discard;
  if(uMode>0.5){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = vec3(0.,0.,1.); gl_FragColor = vec4(n, vVZ); return; }
  float head = lit ? smoothstep(.06, 0., uPath - vS) * step(uPath, .999) : 0.;
  vec3 col = path ? (lit ? mix(uColor, vec3(1.,.72,.55), head*.6) : uColor0) : uColor;
  if(!gl_FrontFacing){
    vec3 c = lit ? col : mix(vec3(.90), vec3(.34), hatch(10.));
    if(uKind>3.5 && uKind<4.5) c = mix(vec3(.80), vec3(.45), hatch(6.));          // rubber: denser, greyer
    if(uKind>5.5 && uKind<6.5) c = mix(vec3(.95), vec3(.62), hlines(9.));          // water: level lines
    gl_FragColor = vec4(c,1.); return;
  }
  vec3 n = normalize(vWN); vec3 L = normalize(vec3(-.35,1.,.55));
  float d = max(dot(n,L),0.); float tone = .82 + .18*d + .03*n.y;
  if(lit) tone = .94 + .06*d;
  if(uKind>5.5 && uKind<6.5) tone = .97 + .03*d;
  gl_FragColor = vec4(col*min(tone,1.0), 1.);
}`;
export const U = { uMode: { value: 0 } };
export function mat(hex, kind = 0, ctl = null, hex0 = null) {
  return new THREE.ShaderMaterial({
    uniforms: { uMode: U.uMode, uPath: ctl ?? { value: 0 }, uColor: { value: new THREE.Color(hex) }, uColor0: { value: new THREE.Color(hex0 ?? hex) }, uKind: { value: kind } },
    vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, clipping: true });
}
export function clean(g) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'aS'].includes(k)) g.deleteAttribute(k);
  return g;
}
export function add(group, geos, m) {
  const gs = geos.map(clean);
  if (gs.some(g => g.attributes.aS)) gs.forEach(g => { if (!g.attributes.aS) g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); });
  const mesh = new THREE.Mesh(mergeGeometries(gs), m); group.add(mesh); return mesh;
}
export function setS(g, fn) {
  const p = g.attributes.position, a = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) a[i] = fn(p.getX(i), p.getY(i), p.getZ(i));
  g.setAttribute('aS', new THREE.BufferAttribute(a, 1)); return g;
}
// closed (r, y) outline turned around the y axis: a solid whose cut face hatches
export const lathe = (pts, x = 0, z = 0, seg = 96) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg).translate(x, 0, z);
export const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
export const cyl = (r, h, x, y, z, s = 48) => new THREE.CylinderGeometry(r, r, h, s).translate(x, y + h / 2, z);

export function makeTracer(renderer, PX, PY) {
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const VQ = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
  const edgeMat = new THREE.ShaderMaterial({
    uniforms: { tC: { value: null }, tN: { value: null }, px: { value: new THREE.Vector2() }, rS: { value: 2.7 }, rO: { value: 1.7 }, rC: { value: 1.05 }, thD: { value: 0.0016 }, thO: { value: 0.012 }, thN: { value: 0.12 } },
    vertexShader: VQ,
    fragmentShader: `
    uniform sampler2D tC, tN; uniform vec2 px; uniform float rS, rO, rC, thD, thO, thN; varying vec2 vUv;
    float iz(vec4 s){ return s.a>0. ? 1./s.a : 0.; }
    void main(){
      vec4 c = texture2D(tC, vUv); vec4 n0 = texture2D(tN, vUv); float z0 = iz(n0); bool f0 = n0.a > 0.;
      float dS = 99.;
      for(int i=0;i<16;i++){ float a = float(i)*0.392699; vec2 d = vec2(cos(a), sin(a));
        for(int k=1;k<=4;k++){ float r = float(k)*rS*0.3; vec4 s = texture2D(tN, vUv + d*px*r); if((s.a>0.) != f0) dS = min(dS, r); } }
      float eS = 1. - smoothstep(rS*0.62, rS*1.12, dS);
      float eO = 0., eC = 0.;
      vec2 dirs[4]; dirs[0]=vec2(1.,0.); dirs[1]=vec2(0.,1.); dirs[2]=vec2(.7071,.7071); dirs[3]=vec2(.7071,-.7071);
      for(int i=0;i<4;i++){
        vec4 a = texture2D(tN, vUv + dirs[i]*px*rO), b = texture2D(tN, vUv - dirs[i]*px*rO);
        if(f0 && a.a>0. && b.a>0.){ float za = iz(a), zb = iz(b), m = max(z0, max(za, zb)); eO = max(eO, smoothstep(thO, thO*1.8, abs(za + zb - 2.*z0) / m)); }
        vec4 a2 = texture2D(tN, vUv + dirs[i]*px*rC), b2 = texture2D(tN, vUv - dirs[i]*px*rC);
        if(f0 && a2.a>0. && b2.a>0.){ float za = iz(a2), zb = iz(b2), m = max(z0, max(za, zb));
          eC = max(eC, smoothstep(thD, thD*2.2, abs(za + zb - 2.*z0) / m));
          eC = max(eC, smoothstep(thN, thN*1.8, 1.-dot(n0.xyz, a2.xyz))); eC = max(eC, smoothstep(thN, thN*1.8, 1.-dot(n0.xyz, b2.xyz))); }
      }
      float wS = eS, wO = eO*.95, wC = eC*.78;
      float e = max(wS, max(wO, wC));
      vec3 ink = wS >= max(wO, wC) ? vec3(.078) : (wO >= wC ? vec3(.11) : vec3(.25));
      vec3 col = mix(c.rgb, ink, e); float al = max(c.a > .01 ? 1. : 0., e);
      gl_FragColor = vec4(col*al, al);
    }`, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const downMat = new THREE.ShaderMaterial({
    uniforms: { tE: { value: null }, px: { value: new THREE.Vector2() }, w: { value: 1 } }, vertexShader: VQ,
    fragmentShader: `uniform sampler2D tE; uniform vec2 px; uniform float w; varying vec2 vUv;
    void main(){ vec4 s = texture2D(tE, vUv + px*vec2(.5,.5)) + texture2D(tE, vUv + px*vec2(-.5,.5)) + texture2D(tE, vUv + px*vec2(.5,-.5)) + texture2D(tE, vUv + px*vec2(-.5,-.5)); gl_FragColor = s*.25*w; }`,
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const copyMat = new THREE.ShaderMaterial({
    uniforms: { tA: { value: null } }, vertexShader: VQ,
    fragmentShader: `uniform sampler2D tA; varying vec2 vUv; void main(){ vec4 s = texture2D(tA, vUv); gl_FragColor = vec4(min(s.rgb, vec3(s.a)), min(s.a, 1.)); }`,
    depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), edgeMat); const quadScene = new THREE.Scene(); quadScene.add(quad);
  const lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const T = {
    c: new THREE.WebGLRenderTarget(PX * SS, PY * SS, { type: THREE.UnsignedByteType, ...lin }),
    n: new THREE.WebGLRenderTarget(PX * SS, PY * SS, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
    e: new THREE.WebGLRenderTarget(PX * SS, PY * SS, { type: THREE.UnsignedByteType, ...lin }),
    a: new THREE.WebGLRenderTarget(PX, PY, { type: THREE.HalfFloatType, ...lin }),
  };
  function pass(scene, cam, clip, wgt) {
    renderer.clippingPlanes = clip;
    U.uMode.value = 1; renderer.setRenderTarget(T.n); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
    U.uMode.value = 0; renderer.setRenderTarget(T.c); renderer.setClearColor(0xffffff, 0); renderer.clear(); renderer.render(scene, cam);
    renderer.clippingPlanes = [];
    quad.material = edgeMat; edgeMat.uniforms.tC.value = T.c.texture; edgeMat.uniforms.tN.value = T.n.texture; edgeMat.uniforms.px.value.set(1 / T.c.width, 1 / T.c.height);
    renderer.setRenderTarget(T.e); renderer.clear(); renderer.render(quadScene, quadCam);
    quad.material = downMat; downMat.uniforms.tE.value = T.e.texture; downMat.uniforms.px.value.set(1 / T.e.width, 1 / T.e.height); downMat.uniforms.w.value = wgt;
    renderer.setRenderTarget(T.a); renderer.render(quadScene, quadCam);
  }
  // setup(dt, jitter) poses the scene at t + dt and returns { scene, cam, clip }
  return function render(setup, jit = 8, shutter = 0.12 / 24) {
    renderer.setRenderTarget(T.a); renderer.setClearColor(0x000000, 0); renderer.clear();
    for (let k = 0; k < jit; k++) {
      const dt = jit > 1 ? (k / (jit - 1) - 0.5) * shutter : 0;
      const r = setup(dt, JOFF[k % JOFF.length]);
      pass(r.scene, r.cam, r.clip || [], 1 / jit);
    }
    quad.material = copyMat; copyMat.uniforms.tA.value = T.a.texture;
    renderer.setRenderTarget(null); renderer.setClearColor(0xffffff, 0); renderer.clear(); renderer.render(quadScene, quadCam);
  };
}
