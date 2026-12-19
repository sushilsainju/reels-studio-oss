// प्रेसर कुकरको सिट्ठी किन बज्छ? · Line-Art Cutaway, vertical 1080×1920, 24 fps (shots and beats: TREATMENT.md).
// Model: a 5-litre aluminium cooker in millimetres (FACTS.md), y up, base centre at the origin. The section keeps z ≤ c (camera on +z).
import * as THREE from 'three';
import { clamp, lerp, seg, eio, eo, ss, back, track, hash } from '/core/lib.js';
import { mat, add, setS, lathe, box, cyl, makeTracer } from './engine.js';

const TL = await (await fetch('timeline.json')).json();
const FILM = TL.end;
const Q = new URLSearchParams(location.search);
const SUBS = Q.get('subs') !== '0', JIT = +(Q.get('jit') || 8);
const PX = innerWidth, PY = innerHeight;
const PAPER = '#f6f5f0', INK = '#141414', GRAPH = '#5a5955', ACC = '#ff4d1a', ACC_GL = 0xff4d1a;
const DEVA = '"Noto Deva", sans-serif', MONO = '"Plex Mono", "Noto Deva", monospace';
const SAFE_R = PX - 140;                         // nothing that must be read right of this (platform buttons)
const deva = s => String(s).replace(/\d/g, d => '०१२३४५६७८९'[d]);

// ---------- Beats (film seconds; narration hits from voice/words.json) ----------
const K = {
  title: [1.0, 7.1], sweepIn: [7.0, 8.8], gasket: [9.1, 12.3],
  steam: [12.9, 15.0], water: [13.0, 17.3], steamTag: [14.0, 17.5],
  ruler: [18.6, 27.0], t100: 19.7, climb: [21.2, 22.6], t120: [22.6, 27.0],
  pipe: [29.4, 33.9], weight: [31.3, 33.9],
  rise: [34.2, 35.3], puffTag: [36.3, 40.6],
  block: [46.3, 50.3], drain: [46.5, 47.1], valveOn: [47.8, 48.4], valvePuff: [48.1, 50.4], valveOff: [50.2, 50.8], valve: [47.9, 50.6],
  statement: [51.0, 57.0], route: [52.6, 53.6], sweepOut: [55.0, 56.2],
};
const LIFTS = [[0.05, 1.0], [35.35, 43.3], [44.4, 45.5], [53.6, 55.0]];   // whistle weight up (sounds while up)
const liftAt = t => Math.max(0, ...LIFTS.map(([a, b]) => seg(t, a, a + 0.1) * (1 - seg(t, b - 0.12, b))));
const pathAt = t => {                                // steam in the vent pipe: 0 → 1 up the bore
  if (t < 1.2) return 1;
  if (t < K.drain[0]) return eio(seg(t, ...K.rise));
  if (t < K.route[0]) return 1 - seg(t, ...K.drain);
  return eio(seg(t, ...K.route));
};
const valveAt = t => eio(seg(t, ...K.valveOn)) * (1 - seg(t, ...K.valveOff));
const steamAt = t => t < 1.2 ? 0 : eo(seg(t, ...K.steam));
const convAt = t => t < K.rise[0] ? 0 : (t < K.drain[0] ? seg(t, K.rise[0], K.rise[1]) : (t < K.route[0] ? 1 - seg(t, ...K.drain) : seg(t, ...K.route)));
const cutAt = t => t < K.sweepIn[0] ? 200 : (t < K.sweepOut[0] ? lerp(125, 0, eio(seg(t, ...K.sweepIn))) : lerp(0, 125, eio(seg(t, ...K.sweepOut))));

// ---------- Renderer and model ----------
for (const id of ['bg', 'gl', 'ov']) { const c = document.getElementById(id); c.width = PX; c.height = PY; }
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(PX, PY, false); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false;
const trace = makeTracer(renderer, PX, PY);
const CTL_V = { value: 0 }, CTL_S = { value: 0 };
const M = {
  alu: mat(0xededea), alu2: mat(0xdcdcd8), steel: mat(0xbcbcb8), dark: mat(0x8a8a87, 8), rubber: mat(0x9a9a97, 4), water: mat(0xf2f2ef, 6),
  steam: mat(ACC_GL, 3, CTL_V), plug: mat(ACC_GL, 7, CTL_S, 0xbcbcb8),
};
const scene = new THREE.Scene();
const root = new THREE.Group(); scene.add(root);
// body: inner Ø195 × 167 mm (≈5.0 L), 3 mm wall, 5 mm base, rim flared to Ø209
add(root, [lathe([[0, 0], [95.5, 0], [100.5, 5], [100.5, 164], [104.5, 167], [104.5, 172], [97.5, 172], [97.5, 9], [93.5, 5], [0, 5]])], M.alu);
add(root, [box(26, 14, 136, 0, 150, -170)], M.dark);                                   // body handle
add(root, [box(30, 6, 24, 0, 152, -113)], M.alu2);                                     // handle bracket
add(root, [lathe([[95.5, 172], [104.5, 172], [104.5, 176], [95.5, 176]])], M.rubber);       // gasket ring between rim and lid
// lid: 4 mm plate with a skirt over the rim, centre hole for the vent pipe
add(root, [lathe([[5, 176], [107, 176], [107, 160], [110, 160], [110, 177], [107, 180], [5, 180]])], M.alu);
add(root, [box(22, 16, 150, 0, 180, -165)], M.dark);                                   // lid handle
add(root, [lathe([[4.9, 180], [17, 180], [17, 183], [4.9, 183]])], M.alu2);           // collar the weight rests on
add(root, [lathe([[1.5, 172], [4.9, 172], [4.9, 206], [4, 207], [1.5, 207]])], M.steel); // vent pipe, bore Ø3
add(root, [setS(cyl(1.45, 35, 0, 172, 0, 24), (x, y) => clamp((y - 172) / 35))], M.steam); // steam in the bore (air until lit)
// safety valve: a plug in the lid, behind the cut
const VALVE = [-70, 0, -30];
add(root, [lathe([[7, 172], [10, 172], [10, 186], [7, 186]], VALVE[0], VALVE[2])], M.alu2);
add(root, [setS(lathe([[0, 173], [6.8, 173], [6.8, 188], [5, 191], [0, 191]], VALVE[0], VALVE[2], 48), () => 0.5)], M.plug);
add(root, [cyl(97.2, 70, 0, 5.2, 0, 96)], M.water);                                    // ~2.1 L of water
// whistle weight: a bell over the pipe, bore Ø10.4, 25 mm deep (rests on the collar at 183)
const weightG = new THREE.Group(); root.add(weightG);
add(weightG, [lathe([[5.2, 0], [15, 0], [15, 3], [14, 22], [10, 26], [10, 34], [7, 38], [0, 39], [0, 25], [5.2, 25]])], M.steel);
add(weightG, [setS(cyl(5.15, 1.8, 0, 23.1, 0, 24), () => 0.99)], M.steam);            // steam pocket above the pipe
const W0 = 183;
function setScene(t) {
  const l = liftAt(t);
  weightG.position.set(0, W0 + l * 7 + l * 0.7 * Math.sin(t * 2 * Math.PI * 11), 0);
  weightG.rotation.set(l * 0.035 * Math.sin(t * 2 * Math.PI * 7), 0, l * 0.04 * Math.sin(t * 2 * Math.PI * 9 + 1));
  CTL_V.value = pathAt(t); CTL_S.value = valveAt(t) > 0.5 ? 1 : 0;
  root.updateMatrixWorld(true);
}

// ---------- Camera: one continuous take. [t, [az°, el°, ln dist, target x, y, z, offset x, y px]] ----------
const L_ = Math.log;
const CAM = track([
  [0.0, [28, 22, L_(290), 0, 205, 0, 0, 120]],
  [1.2, [28, 21, L_(320), 0, 203, 0, 0, 120]],
  [6.6, [24, 16, L_(1500), 0, 118, 0, 60, 180]],
  [7.4, [22, 15, L_(1490), 0, 116, 0, 60, 180]],
  [9.0, [18, 12, L_(1350), 0, 120, 0, 60, 180]],
  [9.6, [14, 10, L_(600), 88, 170, 0, 0, 200]],
  [12.3, [12, 10, L_(570), 88, 171, 0, 0, 200]],
  [12.9, [14, 5, L_(1150), 0, 60, 0, 60, 200]],
  [17.6, [16, 12, L_(1180), 0, 140, 0, 60, 200]],
  [18.3, [18, 14, L_(1900), 0, 118, 0, 210, 180]],
  [27.4, [18, 14, L_(1860), 0, 118, 0, 210, 180]],
  [29.0, [16, 12, L_(520), 0, 194, 0, 30, 200]],
  [33.6, [14, 12, L_(490), 0, 194, 0, 30, 200]],
  [34.3, [12, 10, L_(320), 0, 186, 0, 0, 220]],
  [35.4, [12, 10, L_(340), 0, 202, 0, 0, 220]],
  [40.8, [14, 12, L_(390), 0, 204, 0, 0, 220]],
  [41.6, [10, 14, L_(620), 0, 192, 0, 20, 200]],
  [45.6, [-28, 16, L_(640), 0, 192, 0, 20, 200]],
  [47.2, [-34, 18, L_(600), -38, 188, -14, 0, 200]],
  [50.2, [-36, 18, L_(580), -40, 188, -16, 0, 200]],
  [51.8, [-28, 16, L_(1450), 0, 118, 0, 60, 180]],
  [57.0, [-6, 14, L_(1550), 0, 118, 0, 60, 180]],
]);
const cam = new THREE.PerspectiveCamera(20, PX / PY, 1, 6000);
const tg = new THREE.Vector3();
function camAt(t, jit = [0, 0]) {
  const [az, el, ld, x, y, z, ox, oy] = CAM(t), dist = Math.exp(ld), a = az * Math.PI / 180, e = el * Math.PI / 180;
  tg.set(x, y, z);
  cam.position.set(x + Math.sin(a) * Math.cos(e) * dist, y + Math.sin(e) * dist, z + Math.cos(a) * Math.cos(e) * dist);
  cam.lookAt(tg); cam.near = clamp(dist * 0.05, 1, 40); cam.updateMatrixWorld();
  cam.setViewOffset(PX, PY, ox + jit[0], oy + jit[1], PX, PY); cam.updateProjectionMatrix();
  return cam;
}
const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
const proj = (x, y, z) => { const p = new THREE.Vector3(x, y, z).applyMatrix4(root.matrixWorld).project(cam); return [(p.x + 1) / 2 * PX, (1 - p.y) / 2 * PY]; };
const projW = (g, x, y, z) => { const p = new THREE.Vector3(x, y, z).applyMatrix4(g.matrixWorld).project(cam); return [(p.x + 1) / 2 * PX, (1 - p.y) / 2 * PY]; };

// ---------- 2D layer ----------
const bg = document.getElementById('bg').getContext('2d');
const ov = document.getElementById('ov').getContext('2d');
function drawPaper() {
  bg.fillStyle = PAPER; bg.fillRect(0, 0, PX, PY);
  bg.strokeStyle = 'rgba(20,20,20,0.04)'; bg.lineWidth = 1;
  for (let x = 0; x <= PX; x += 40) { bg.beginPath(); bg.moveTo(x + .5, 0); bg.lineTo(x + .5, PY); bg.stroke(); }
  for (let y = 0; y <= PY; y += 40) { bg.beginPath(); bg.moveTo(0, y + .5); bg.lineTo(PX, y + .5); bg.stroke(); }
  bg.strokeStyle = 'rgba(20,20,20,0.15)';
  for (let x = 40; x < PX; x += 200) for (let y = 40; y < PY; y += 200) { bg.beginPath(); bg.moveTo(x - 5, y + .5); bg.lineTo(x + 6, y + .5); bg.moveTo(x + .5, y - 5); bg.lineTo(x + .5, y + 6); bg.stroke(); }
}
let CAPTURE = null;   // window.TEXTS: the whole text from its first frame, until its exit starts
function textW(text, font, sp = 0) { ov.save(); ov.font = font; ov.letterSpacing = sp + 'px'; const w = ov.measureText(text).width; ov.restore(); return w; }
// parts = [[text, colour]…] written on left to right, wiped off left to right
function wipeText(c, parts, x, y, p, font, out = 0, sp = 0) {
  if (typeof parts === 'string') parts = [[parts, INK]];
  if (p <= 0 || out >= 1) return 0;
  const full = parts.map(q => q[0]).join(''), w = textW(full, font, sp), px = +(/(\d+)px/.exec(font)[1]);
  if (CAPTURE && out <= 0) CAPTURE.push({ id: full, text: full, x0: Math.round(x), y0: Math.round(y - px), x1: Math.round(x + w), y1: Math.round(y + px * 0.35) });
  c.save(); c.font = font; c.letterSpacing = sp + 'px'; c.textBaseline = 'alphabetic';
  const x0 = x - 4 + (w + 8) * eio(out), x1 = x - 4 + (w + 8) * eo(p);
  c.beginPath(); c.rect(x0, y - 300, Math.max(0, x1 - x0), 400); c.clip();
  let cx = x; for (const [s, col] of parts) { c.fillStyle = col; c.fillText(s, cx, y); cx += c.measureText(s).width; }
  c.restore(); return w;
}
const dot = (c, x, y, col, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); };
function polyGrow(c, pts, p) {
  if (p <= 0) return;
  const L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(l); tot += l; }
  let rem = tot * clamp(p); c.beginPath(); c.moveTo(...pts[0]);
  for (let i = 1; i < pts.length && rem > 0; i++) { const u = Math.min(1, rem / L[i - 1]); c.lineTo(lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)); rem -= L[i - 1]; }
  c.stroke();
}
// label hanging from a part: dot → leader → name (+ one spec line)
function tag(c, t, [t0, t1], anchor, { dx, dy, name, spec, accent = false }) {
  const u = t - t0; if (u <= 0 || t >= t1 + 0.45) return;
  const out = seg(t, t1, t1 + 0.4), col = accent ? ACC : INK, nameFont = `600 32px ${DEVA}`;
  const nw = Math.max(textW(name, nameFont, 0.5), spec ? textW(spec, `400 22px ${MONO}`) : 0), left = dx < 0;
  const lx = anchor[0] + dx, ly = anchor[1] + dy, tx = left ? lx - nw - 12 : lx + 12;
  c.save(); c.strokeStyle = col; c.lineWidth = 1.6;
  polyGrow(c, [anchor, [lx, ly - 10]], seg(u, 0, 0.35) * (1 - out));
  if (seg(u, 0.05, 0.2) > 0 && out < 1) dot(c, anchor[0], anchor[1], col, 4.2 * back(seg(u, 0.02, 0.18), 2));
  wipeText(c, [[name, col]], tx, ly, seg(u, 0.18, 0.5), nameFont, out, 0.5);
  if (spec) wipeText(c, [[spec, GRAPH]], tx, ly + 34, seg(u, 0.3, 0.7), `400 22px ${MONO}`, out);
  c.restore();
}
// steam: dashed accent strands that rise (world points → screen)
function strand(c, pts, t, k, speed = 0.9, seed = 0, lw = 2.4) {
  if (k <= 0.01) return;
  c.save(); c.strokeStyle = ACC; c.lineWidth = lw; c.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) {
    const f = ((i / pts.length) * 2.2 - t * speed + hash(seed)) % 1;
    if ((f + 1) % 1 > 0.55) continue;
    c.globalAlpha = k * (0.35 + 0.65 * Math.sin(Math.PI * i / pts.length));
    c.beginPath(); c.moveTo(...pts[i - 1]); c.lineTo(...pts[i]); c.stroke();
  }
  c.restore();
}
function cavitySteam(c, t) {
  const k = steamAt(t) * (1 - seg(t, K.sweepOut[0], K.sweepOut[0] + 0.5)), cv = convAt(t);   // only while the cooker is cut open
  for (let i = 0; i < 9; i++) {
    const x0 = -78 + i * 19.5 + (hash(i * 3.1) - 0.5) * 8, pts = [];
    for (let y = 80; y <= 170; y += 3) {
      const g = cv * ss((y - 100) / 70);
      pts.push(proj(lerp(x0, 0, g) + 5 * Math.sin(y * 0.09 + i * 1.7 + t * 2.4) * (1 - g), y, -6));
    }
    strand(c, pts, t, k * 0.85, 0.8, i);
  }
}
function weightPuff(c, t) {
  const k = liftAt(t); if (k <= 0) return;
  for (let i = 0; i < 5; i++) {
    const th = i * Math.PI * 2 / 5 + 0.4, pts = [];
    for (let s = 0; s <= 1; s += 0.04) {
      const r = 16 + s * 55, y = 1.5 + s * 14 + s * s * 45, w = 6 * s * Math.sin(s * 11 + t * 8 + i);
      pts.push(projW(weightG, Math.cos(th) * r - Math.sin(th) * w, y, Math.sin(th) * r + Math.cos(th) * w));
    }
    strand(c, pts, t, k, 2.2, 10 + i, 2.6);
  }
}
function valvePuff(c, t) {
  const k = seg(t, K.valvePuff[0], K.valvePuff[0] + 0.3) * (1 - seg(t, K.valvePuff[1] - 0.4, K.valvePuff[1]));
  for (let i = 0; i < 4; i++) {
    const pts = [];
    for (let s = 0; s <= 1; s += 0.04) pts.push(proj(VALVE[0] + (i - 1.5) * 4 * s + 4 * Math.sin(s * 8 + t * 6 + i), 191 + s * 110, VALVE[2]));
    strand(c, pts, t, k, 2.0, 20 + i, 2.6);
  }
}
// boiling-point scale beside the cooker (shot 4): 125 °C at the top, 85 °C at the bottom
function tempScale(c, t) {
  const p = seg(t, K.ruler[0], K.ruler[0] + 0.8), out = seg(t, K.ruler[1], K.ruler[1] + 0.4);
  if (p <= 0 || out >= 1) return;
  const X = 820, Y0 = 520, Y1 = 1180, yOf = v => lerp(Y1, Y0, (v - 85) / 40);
  c.save(); c.globalAlpha = 1 - out; c.strokeStyle = INK; c.lineWidth = 1.5;
  const grow = ss(p); c.beginPath(); c.moveTo(X, (Y0 + Y1) / 2 - (Y1 - Y0) / 2 * grow); c.lineTo(X, (Y0 + Y1) / 2 + (Y1 - Y0) / 2 * grow); c.stroke();
  for (let v = 85; v <= 125; v += 5) { const y = yOf(v); if (Math.abs(y - (Y0 + Y1) / 2) > (Y1 - Y0) / 2 * grow) continue;
    c.beginPath(); c.moveTo(X, y); c.lineTo(X + (v % 10 === 0 ? 22 : 12), y); c.stroke(); }
  c.restore();
  wipeText(c, 'उम्लने तापक्रम', 620, 470, seg(t, 18.9, 19.5), `600 30px ${DEVA}`, out);
  const mark = (v, col) => { const y = yOf(v); c.save(); c.fillStyle = col; c.beginPath(); c.moveTo(X - 4, y); c.lineTo(X - 22, y - 9); c.lineTo(X - 22, y + 9); c.closePath(); c.fill(); c.restore(); };
  if (t >= K.t100) { mark(100, GRAPH); wipeText(c, '१००°C', X + 30, yOf(100) + 9, seg(t, K.t100, K.t100 + 0.4), `500 26px ${MONO}`, out); }
  if (t >= K.climb[0]) {
    const v = lerp(100, 120, eio(seg(t, ...K.climb)));
    mark(v, INK);
    c.save(); c.globalAlpha = 1 - out; c.setLineDash([5, 4]); c.strokeStyle = GRAPH; c.lineWidth = 1.2; c.beginPath(); c.moveTo(X - 26, yOf(v)); c.lineTo(X - 120, yOf(v)); c.stroke(); c.restore();
  }
  if (t >= K.t120[0]) {
    wipeText(c, '१२०°C', X + 30, yOf(120) + 9, seg(t, K.t120[0], K.t120[0] + 0.4), `500 30px ${MONO}`, out);
    wipeText(c, 'चाप +१ kg/cm²', 700, yOf(120) - 40, seg(t, K.t120[0] + 0.3, K.t120[0] + 0.9), `500 24px ${MONO}`, out);
  }
}
function blockMark(c, t) {
  const p = seg(t, K.block[0], K.block[0] + 0.3), out = seg(t, K.block[1], K.block[1] + 0.4);
  if (p <= 0 || out >= 1) return;
  const [x, y] = projW(weightG, 0, 30, 0), r = 22 * back(p, 2);
  c.save(); c.globalAlpha = 1 - out; c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke(); c.restore();
  wipeText(c, 'थुनिएको', x - 36 - textW('थुनिएको', `600 32px ${DEVA}`, 0.5), y - 30, seg(t, K.block[0] + 0.2, K.block[0] + 0.6), `600 32px ${DEVA}`, out, 0.5);
}
function subtitles(c, t) {
  if (!SUBS) return;
  const s = TL.cues.find(s => t >= s.t0 && t < s.t1); if (!s) return;
  const a = Math.min(1, (t - s.t0) / 0.12, (s.t1 - t) / 0.12), maxW = SAFE_R - 56 - 44;
  let fs = 44; while (fs > 34 && textW(s.text, `500 ${fs}px ${DEVA}`) > maxW) fs -= 1;
  const w = textW(s.text, `500 ${fs}px ${DEVA}`), top = 1340, h = 100;
  c.save(); c.globalAlpha = clamp(a);
  c.fillStyle = 'rgba(246,245,240,0.9)'; c.fillRect(56, top, Math.min(w, maxW) + 44, h);
  c.fillStyle = INK; c.fillRect(56, top, 3, h);
  c.font = `500 ${fs}px ${DEVA}`; c.fillStyle = INK; c.fillText(s.text, 80, top + 64, maxW);
  c.restore();
}
function statement(c, t, [t0, t1], l1, l2) {
  const out = seg(t, t1 - 0.4, t1);
  wipeText(c, l1, 64, 250, seg(t, t0, t0 + 0.9), `700 78px ${DEVA}`, out);
  wipeText(c, l2, 64, 350, seg(t, t0 + 0.5, t0 + 1.3), `700 78px ${DEVA}`, out);
}
function overlay(t, c) {
  if (t < K.title[1] + 0.5) statement(c, t, K.title, [['प्रेसर कुकरको ', INK], ['सिट्ठी', ACC]], 'किन बज्छ?');
  if (t >= K.statement[0]) statement(c, t, [K.statement[0], FILM + 1], 'चाप छँदा ढक्कन', 'नखोल्नुहोस्।');
  if (t > K.steam[0]) cavitySteam(c, t);
  weightPuff(c, t);
  if (t > K.valvePuff[0] && t < K.valvePuff[1]) valvePuff(c, t);
  tag(c, t, K.gasket, proj(100, 174, 0), { dx: -60, dy: -150, name: 'रबरको घेरा', spec: 'ग्यास्केट · Ø२०९ mm' });
  tag(c, t, K.water, proj(-55, 40, 0), { dx: 70, dy: 150, name: 'पानी' });
  tag(c, t, K.steamTag, proj(-40, 130, -6), { dx: 90, dy: -140, name: 'बाफ', accent: true });
  tempScale(c, t);
  tag(c, t, K.pipe, proj(4.9, 195, 0), { dx: 150, dy: 200, name: 'भेन्ट पाइप', spec: 'प्वाल Ø३ mm' });
  tag(c, t, K.weight, projW(weightG, 12, 30, 0), { dx: 120, dy: -170, name: 'सिट्ठी (तौल)', spec: '≈ ७१ g' });
  tag(c, t, K.puffTag, projW(weightG, -25, 20, 0), { dx: 40, dy: -260, name: 'बाफ बाहिर', accent: true });
  blockMark(c, t);
  tag(c, t, K.valve, proj(VALVE[0], 191, VALVE[2]), { dx: 60, dy: 190, name: 'सेफ्टी भल्भ', spec: 'थुनिँदा खुल्छ', accent: true });
}

// ---------- Frame ----------
function frameAt(T) {
  drawPaper(); ov.clearRect(0, 0, PX, PY);
  trace((dt, j) => {
    const tt = clamp(T + dt, 0, FILM); setScene(tt);
    clipPlane.constant = cutAt(tt);
    return { scene, cam: camAt(tt, j), clip: [clipPlane] };
  }, JIT);
  setScene(T); camAt(T);
  overlay(T, ov); subtitles(ov, T);
}

// ---------- Sound events ----------
function buildEV() {
  const ev = [];
  for (const [a, b] of LIFTS) { ev.push({ t: a, type: 'whistle', d: b - a }); ev.push({ t: b, type: 'seat' }); }
  ev.push({ t: K.title[0], type: 'type', d: 1.2 });
  ev.push({ t: K.sweepIn[0], type: 'sweep', d: K.sweepIn[1] - K.sweepIn[0] });
  for (const k of ['gasket', 'water', 'pipe', 'weight']) ev.push({ t: K[k][0], type: 'tick' });
  for (const k of ['steamTag', 'puffTag', 'valve']) ev.push({ t: K[k][0], type: 'tick', accent: true });
  ev.push({ t: K.steam[0], type: 'steamup', d: K.steam[1] - K.steam[0] });
  ev.push({ t: K.ruler[0], type: 'ratchet', d: 0.8 }); ev.push({ t: K.t100, type: 'tick' });
  ev.push({ t: K.climb[0], type: 'climb', d: K.climb[1] - K.climb[0] }); ev.push({ t: K.t120[0], type: 'tick' });
  ev.push({ t: K.rise[0], type: 'zip', d: K.rise[1] - K.rise[0] });
  ev.push({ t: K.block[0], type: 'block' });
  ev.push({ t: K.drain[0], type: 'drain', d: K.drain[1] - K.drain[0] });
  ev.push({ t: K.valvePuff[0], type: 'hiss', d: K.valvePuff[1] - K.valvePuff[0] });
  ev.push({ t: K.statement[0], type: 'type', d: 1.3 });
  ev.push({ t: K.route[0], type: 'zip', d: K.route[1] - K.route[0], swell: true });
  ev.push({ t: K.sweepOut[0], type: 'sweep', d: K.sweepOut[1] - K.sweepOut[0], close: true });
  return ev.sort((a, b) => a.t - b.t);
}

window.DUR = FILM;
window.TEXTS = t => { CAPTURE = []; setScene(t); camAt(t); ov.clearRect(0, 0, PX, PY); overlay(t, ov); const r = CAPTURE; CAPTURE = null; return r; };
window.render = t => frameAt(t);
await Promise.all([`700 20px "Noto Deva"`, `600 20px "Noto Deva"`, `500 20px "Noto Deva"`, `400 20px "Plex Mono"`, `500 20px "Plex Mono"`].map(f => document.fonts.load(f, f.includes('Deva') ? 'प्रेसर कुकर' : 'Ab')));
await document.fonts.ready;
window.EV = buildEV(); window.render(0); window.READY = true;
