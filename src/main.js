import * as THREE from 'three';
import { tex, mat, boxGeo, canvasTex } from './tex.js';
import { initAudio, sfx, playSong, toggleMute, say, said } from './audio.js';
import { makeDario, animDario, lookAt } from './dario.js';
import { makeSam, animSam } from './sam.js';
import { LEVELS, WORLDS } from './levels.js';

const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const camera = new THREE.PerspectiveCamera(58, 1, .1, 500);
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------- save ----------
const KEY = 'super-dario-67';
let save = { sparks: {} };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.sparks) save = s; } catch {}
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const sparkCount = () => Object.keys(save.sparks).length;

// ---------- input ----------
const keys = new Set(), input = { x: 0, y: 0, jump: false, jumpP: false, crouch: false, crouchP: false, camX: 0, camY: 0, bot: null };
let mdx = 0, mdy = 0, dragging = false, padPrev = [], jumpQ = false, crouchQ = false, punchQ = false, mx = 0, my = 0;
addEventListener('mousemove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; });
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && mode === 'play') e.preventDefault();
  if (e.repeat) return; keys.add(e.code);
  if (e.code === 'Space') jumpQ = true;
  if (/^(Shift|Control)|^KeyC$/.test(e.code)) crouchQ = true;
  if (e.code === 'KeyF') punchQ = true;
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (mode === 'play' && !input.bot) togglePause(); });
$('c').addEventListener('mousedown', () => { dragging = true; if (mode === 'play') { if (document.pointerLockElement) punchQ = true; else lockMouse(); } });
addEventListener('mouseup', () => dragging = false);
addEventListener('mousemove', e => { if (document.pointerLockElement || dragging) { mdx += e.movementX; mdy += e.movementY; } });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && !usingPad) togglePause(); });
const lockMouse = () => { try { $('c').requestPointerLock()?.catch?.(() => {}); } catch {} };
let usingPad = false;
function pollInput() {
  const k = c => keys.has(c) ? 1 : 0;
  let x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), y = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
  let jump = !!k('Space'), crouch = !!(k('ShiftLeft') || k('ShiftRight') || k('ControlLeft') || k('KeyC')), jp = jumpQ, cp = crouchQ, pp = punchQ; jumpQ = crouchQ = punchQ = false;
  let cx = mdx * .0026, cy = mdy * .0022; mdx = mdy = 0;
  // Only "standard" pads: some keyboards also announce themselves as joysticks.
  const pad = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected && p.mapping === 'standard');
  if (pad) {
    const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, b = pad.buttons.map(q => q.pressed || q.value > .4);
    const px = dz(pad.axes[0]) + (b[15] ? 1 : 0) - (b[14] ? 1 : 0), py = -dz(pad.axes[1]) + (b[12] ? 1 : 0) - (b[13] ? 1 : 0);
    if (px || py || b.some(Boolean)) usingPad = true;
    x += px; y += py; cx += dz(pad.axes[2]) * .045 * frameScale; cy += dz(pad.axes[3]) * .032 * frameScale;
    if (b[2] && !padPrev[2]) pp = true; const C = [6, 7]; jump ||= b[0]; crouch ||= C.some(i => b[i]);
    if (b[0] && !padPrev[0]) { jp = true; if (mode === 'title') startGame(); else if (mode === 'pause') togglePause(); else if (mode === 'win') $('again').click(); if (mode !== 'play') jp = false; }
    if (C.some(i => b[i] && !padPrev[i])) cp = true;
    if (b[9] && !padPrev[9]) { if (mode === 'title') startGame(); else togglePause(); }
    padPrev = b;
  }
  if (keys.size) usingPad = false;
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  Object.assign(input, { x, y, jump, crouch, jumpP: jp, crouchP: cp, punchP: pp, camX: cx, camY: cy });
  if (input.bot) Object.assign(input, { jumpP: false, crouchP: false, punchP: false }, input.bot(player));
}

// ---------- world ----------
let mode = 'title', world = null, T = 0, frameScale = 1, transit = 0;
const player = { pos: V(0, 0, 0), vel: V(0, 0, 0), yaw: Math.PI, hp: 6, grounded: false, crouch: false, mode: 'air', runPhase: 0, celebrate: 0, inv: 0, airT: 0, poundT: 0, chain: 0, chainT: 9, coyote: 9, buffer: 9, punchT: 0, wallT: 9, wallN: V(0, 0, 0), ground: null, safe: V(0, 0, 0), stun: 0 };
const RAD = .42, TALL = 1.65, GRAV = 32, RUN = 9;
const dario = makeDario();
const cam = { yaw: 0, pitch: .3, dist: 9, cur: 9, tgt: V(0, 0, 0), idle: 9 };
const gold = new THREE.MeshLambertMaterial({ color: 0xffc83d, emissive: 0x8a4b00 });
const tokenTex = canvasTex(128, 128, g => { g.fillStyle = '#ffca45'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#d98b16'; g.lineWidth = 12; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); g.fillStyle = '#a65a0a'; g.font = '900 54px Arial Black,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('67', 64, 68); });
const tokenGeo = new THREE.CylinderGeometry(.42, .42, .1, 22), tokenMats = [gold, new THREE.MeshLambertMaterial({ map: tokenTex, emissive: 0x6b3d00 }), new THREE.MeshLambertMaterial({ map: tokenTex, emissive: 0x6b3d00 })];
const sparkGeo = (() => { const s = new THREE.Shape(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = i % 2 ? .38 : .95; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 2 }).center(); })();
const shared = new Set([tokenGeo, sparkGeo]);
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const SPH = new THREE.SphereGeometry(1, 18, 12); shared.add(SPH);
const ball = (p, m, x, y, z, sx, sy = sx, sz = sx) => { const o = new THREE.Mesh(SPH, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; p.add(o); return o; };

class World {
  constructor(id) {
    this.id = id; this.def = LEVELS[id]; this.scene = new THREE.Scene(); this.solids = []; this.tokens = []; this.signs = []; this.mobs = []; this.sparks = []; this.spinners = []; this.zones = []; this.fx = []; this.anim = []; this.count = 0; this.t = 0;
    const d = this.def, s = this.scene;
    s.background = canvasTex(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, d.sky[0]); q.addColorStop(1, d.sky[1]); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    s.fog = new THREE.Fog(d.sky[1], 70, 210);
    s.add(new THREE.HemisphereLight(d.dim ? 0xffc9b0 : 0xe8f6ff, d.dim ? 0x6a3a40 : 0x8a9a70, d.dim ? 1.9 : 1.9));
    const sun = this.sun = new THREE.DirectionalLight(d.dim ? 0xffc9a0 : 0xfff2d8, 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 130 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; s.add(sun, sun.target);
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); this.blob.rotation.x = -Math.PI / 2; s.add(this.blob);
    s.add(dario);
    if (d.height) this.terrain(d);
    d.build(this);
  }
  terrain(d) {
    const n = 110, size = 170, g = new THREE.PlaneGeometry(size, size, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { p.setY(i, d.height(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, mat(d.ground)); m.receiveShadow = true; this.scene.add(m);
  }
  box(x, y, z, w, h, d, o = {}) {
    const g = new THREE.Group(); g.position.set(x, y - h / 2, z); const m = new THREE.Mesh(boxGeo(w, h, d), mat(o.tex || 'stone', o.color)); m.castShadow = m.receiveShadow = true; g.add(m);
    if (o.cap) { const c = new THREE.Mesh(boxGeo(w + .25, .5, d + .25), mat(o.cap)); c.position.y = h / 2 - .245; c.castShadow = c.receiveShadow = true; g.add(c); }
    if (o.fluffy) { m.visible = false; const cm = mat('cloud'); for (let i = 0; i < 9; i++) ball(g, cm, (i % 3 - 1) * w * .34, h / 2 - .85 + (i % 2) * .1, ((i / 3 | 0) - 1) * d * .34, w * .27, .85, d * .27).receiveShadow = true; }
    this.scene.add(g);
    const s = { x, y, z, w, h, d, o, g, dx: 0, dy: 0, dz: 0, ox: x, oy: y, oz: z, fallT: -1, on: true }; this.solids.push(s); return s;
  }
  topAt(x, z, maxY = 1e9, r = 0) { // highest surface at x,z not above maxY
    let y = this.def.height ? this.def.height(x, z) : -1e9, s = null; if (y > maxY) y = this.def.height ? y : -1e9;
    for (const b of this.solids) if (b.on && Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r && b.y <= maxY && b.y > y) { y = b.y; s = b; }
    return { y, s };
  }
  token(x, y, z) { const m = new THREE.Mesh(tokenGeo, tokenMats); m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(m); g.position.set(x, y, z); m.castShadow = true; this.scene.add(g); this.tokens.push({ g, got: false }); }
  tok(x, z) { this.token(x, this.topAt(x, z).y + .9, z); }
  ring(x, z, r, n) { for (let i = 0; i < n; i++) this.tok(x + Math.cos(i / n * TAU) * r, z + Math.sin(i / n * TAU) * r); }
  ringAt(x, y, z, r, n) { for (let i = 0; i < n; i++) this.token(x + Math.cos(i / n * TAU) * r, y, z + Math.sin(i / n * TAU) * r); }
  sqRing(x, z, h, n) { for (let i = 0; i < n; i++) { const u = i / n * 4, s = u | 0, f = (u - s) * 2 - 1; const [a, b] = [[f, -1], [1, f], [-f, 1], [-1, -f]][s]; this.tok(x + a * h, z + b * h); } }
  spark(x, y, z, id = 'top') {
    const got = !!save.sparks[this.id + ':' + id], m = new THREE.Mesh(sparkGeo, lam(got ? 0x9fb6d8 : 0xf0764a, { emissive: got ? 0x24364f : 0xa8330f, transparent: got, opacity: got ? .55 : 1 })); m.position.set(x, y, z); m.castShadow = true; this.scene.add(m);
    this.sparks.push({ m, id, got, y });
  }
  sign(x, z, text, y = null) {
    y ??= this.topAt(x, z).y; const g = new THREE.Group(); g.position.set(x, y, z); const wood = mat('dirt', 0xd9a066);
    const a = new THREE.Mesh(new THREE.BoxGeometry(.18, 1.1, .18), wood); a.position.y = .55; const b = new THREE.Mesh(new THREE.BoxGeometry(1.5, .85, .14), wood); b.position.y = 1.3; a.castShadow = b.castShadow = true; g.add(a, b);
    const t = canvasTex(128, 72, c => { c.fillStyle = '#f7e3bd'; c.fillRect(0, 0, 128, 72); c.fillStyle = '#7a4a22'; for (let i = 0; i < 4; i++) c.fillRect(12, 12 + i * 14, i === 3 ? 60 : 104, 6); });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .68), new THREE.MeshLambertMaterial({ map: t })); f.position.set(0, 1.3, .08); g.add(f); this.scene.add(g); this.signs.push({ x, y, z, text });
  }
  tree(x, z) { const y = this.topAt(x, z).y; const b = this.box(x, y + 3, z, .8, 4, .8, { tex: 'dirt', color: 0xb98a66 }); const l = mat('plain', 0x3fa345), l2 = mat('plain', 0x55bd55); ball(b.g, l, 0, 2.6, 0, 2, 1.7, 2); ball(b.g, l2, .9, 3.5, .3, 1.3); ball(b.g, l2, -.8, 3.4, -.4, 1.4); ball(b.g, l, 0, 4.4, 0, 1.1); }
  puff(x, y, z, r) { const m = mat('cloud'); for (let i = 0; i < 4; i++) ball(this.scene, m, x + (i - 1.5) * r * .8, y + (i % 2) * r * .3, z, r * (i % 3 ? 1 : .75), r * .6, r * .8).castShadow = false; }
  pillar(x, z, r, h) { const y = this.topAt(x, z).y; const b = this.box(x, y + h, z, r * 1.8, h, r * 1.8, { tex: 'stone' }); b.g.children[0].visible = false; const c = new THREE.Mesh(new THREE.CylinderGeometry(r * .85, r, h, 18), mat('stone', 0xfff0dc)); c.castShadow = c.receiveShadow = true; b.g.add(c); ball(b.g, gold, 0, h / 2 + r * .5, 0, r * .75); }
  tower(x, z, r, h, color) {
    const b = this.box(x, h, z, r * 1.8, h + 1, r * 1.8, { tex: 'stone' }); b.g.children[0].visible = false; const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h + 1, 24), mat('stone')); c.castShadow = c.receiveShadow = true; b.g.add(c);
    const k = new THREE.Mesh(new THREE.ConeGeometry(r * 1.35, 8, 24), lam(color)); k.position.y = h / 2 + 4.4; k.castShadow = true; b.g.add(k);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshLambertMaterial({ map: tokenTex, side: 2 })); f.position.set(1.4, h / 2 + 9.6, 0); b.g.add(f); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 3), gold); pole.position.y = h / 2 + 9; b.g.add(pole);
  }
  bounce(x, z, y, v, w = 3.6) { const base = y ?? this.topAt(x, z).y; const b = this.box(x, base + .4, z, w, .7, w, { tex: 'warn', color: 0xffb0c8, bounce: v }); b.sq = 0; this.anim.push((t, dt) => { b.sq *= Math.exp(-6 * dt); b.g.scale.y = 1 + Math.sin(b.sq * 18) * b.sq * .9; }); }
  lava(x, y, z, s) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), mat('lava')); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); this.scene.add(m); tex('lava').repeat.set(20, 20); this.lavaY = y; this.anim.push(t => { tex('lava').offset.set(Math.sin(t * .1) * .3, t * .02); }); }
  spinner(x, y, z, len, sp) {
    const g = new THREE.Group(); g.position.set(x, y + .55, z); const b = new THREE.Mesh(new THREE.CapsuleGeometry(.2, len * 2, 6, 12), lam(0xff5a3c, { emissive: 0x7a1500 })); b.rotation.z = Math.PI / 2; b.castShadow = true; g.add(b); ball(g, mat('metal'), 0, 0, 0, .6); this.scene.add(g);
    this.spinners.push({ g, x, y: y + .55, z, len, sp, a: 0 });
  }
  mob(type, x, y, z, r) {
    const g = type === 'sam' ? makeSam() : new THREE.Group(), w = lam(0xffffff), k = lam(0x17131f);
    if (type === 'sam'); // built in sam.js
    else if (type === 'bug') { const c = lam(0x8d4fd0); ball(g, c, 0, .5, 0, .6, .5, .7); ball(g, lam(0xb987ee), 0, .42, 0, .64, .25, .74); for (const s of [-1, 1]) { ball(g, w, s * .22, .68, .52, .17); ball(g, k, s * .2, .68, .66, .08); for (const q of [-.35, 0, .35]) ball(g, k, s * .55, .12, q, .13, .13, .13); const an = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .45), k); an.position.set(s * .2, 1.1, .35); an.rotation.z = -s * .35; g.add(an); } }
    else if (type === 'ghost') { const c = lam(0xf4f2ff, { transparent: true, opacity: .82, emissive: 0x35325a }); ball(g, c, 0, .7, 0, .72, .8, .72); for (let i = 0; i < 5; i++) ball(g, c, Math.cos(i / 5 * TAU) * .45, .1, Math.sin(i / 5 * TAU) * .45, .26); for (const s of [-1, 1]) ball(g, k, s * .24, .82, .62, .11, .17, .08); ball(g, lam(0xe0607a), 0, .5, .68, .16, .1, .06); }
    else { const c = clipMesh(.22, 0xbfc9d6); c.position.y = .75; g.add(c); }
    g.position.set(x, y, z); this.scene.add(g); this.mobs.push({ type, g, hx: x, hy: y, hz: z, r, a: Math.random() * TAU, dead: 0, t: Math.random() * 9 });
  }
  bug(x, z, r) { this.mob('bug', x, this.topAt(x, z).y, z, r); }
  sam(x, z, r) { this.mob('sam', x, this.topAt(x, z).y, z, r); }
  ghost(x, y, z) { this.mob('ghost', x, y - 1.3, z, 3); }
  painting(id, x, y, z, ry) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(7, 7, .5), gold); fr.castShadow = true; g.add(fr);
    const geo = new THREE.PlaneGeometry(6, 6, 24, 24), pl = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: canvasTex(512, 512, art[id]), emissive: 0x333333 })); pl.position.z = .32; g.add(pl); this.scene.add(g);
    if (id === 'soon') return;
    const base = geo.attributes.position.array.slice(); this.anim.push(t => { const p = geo.attributes.position, near = clamp(1.4 - Math.hypot(player.pos.x - x, player.pos.z - z) / 12, .15, 1); for (let i = 0; i < p.count; i++) { const r = Math.hypot(base[i * 3], base[i * 3 + 1]); p.setZ(i, Math.sin(r * 3.2 - t * 4) * .13 * near * Math.max(0, 1 - r / 4.2)); } p.needsUpdate = true; });
    const n = [0, 1].map(i => save.sparks[id + ':' + ['top', 'tokens'][i]] ? '✹' : '·').join(' ');
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshLambertMaterial({ emissive: 0x444444, map: canvasTex(768, 154, (c, w, h) => { c.fillStyle = '#3a2416'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd98a'; c.font = '800 50px Ubuntu,Trebuchet MS,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(WORLDS[id].name + '  ' + n, w / 2, h / 2, w - 40); }) })); lab.position.set(0, 4.3, .1); g.add(lab);
    const nx = Math.sin(ry); this.zones.push({ test: p => (p.x - x) * nx < 1.5 && Math.abs(p.z - z) < 3 && p.y < 8, go: () => travel(id), p: [x + nx, z] });
  }
  portal(x, z) { // way home
    const y = this.topAt(x, z).y, r = new THREE.Mesh(new THREE.TorusGeometry(1.3, .18, 10, 32), gold); r.position.set(x, y + 1.5, z); r.castShadow = true; const d = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: .55, side: 2 })); d.position.copy(r.position); this.scene.add(r, d);
    this.anim.push(t => { d.material.opacity = .45 + Math.sin(t * 3) * .15; }); this.zones.push({ test: p => Math.abs(p.x - x) < 1.1 && Math.abs(p.z - z) < .5 && Math.abs(p.y - y) < 2, go: () => travel('hub') });
  }
  bossDoor(x, y, z) {
    const open = sparkCount() >= 6;
    const m = canvasTex(512, 512, (g, w) => { g.fillStyle = '#6b3d22'; g.fillRect(0, 0, w, w); g.strokeStyle = '#4a2814'; g.lineWidth = 10; for (let i = 0; i < 6; i++) g.strokeRect(i * 86, 0, 86, w); g.fillStyle = '#ffca45'; g.beginPath(); g.arc(256, 256, 150, 0, 7); g.fill(); g.fillStyle = '#7a3b0a'; g.font = '900 210px Arial Black,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('6', 256, 270); });
    if (!open) { const b = this.box(x, y + 8, z, 8, 8, 1, { tex: 'dirt' }); const p = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshLambertMaterial({ map: m })); p.position.z = .52; b.g.add(p); this.signs.push({ x, y, z: z + 1.5, r: 3.6, dyn: () => `The door wants 6 Sparks. You have ${sparkCount()}.` }); }
    else { const p = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: 0x2a0f3f })); p.position.set(x, y + 4, z - .5); this.scene.add(p); this.zones.push({ test: q => Math.abs(q.x - x) < 4 && q.z < z + .6, go: () => travel('boss') }); this.signs.push({ x, y, z: z + 5, r: 3, dyn: () => '6 Sparks! The door is open. Something in there is counting paperclips.' }); }
  }
  boss() { const g = new THREE.Group(), c = clipMesh(1, 0xc9d3e0); c.position.y = 3.4; g.add(c); g.position.set(0, 0, -12); this.scene.add(g); const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .22, 8, 64), new THREE.MeshBasicMaterial({ color: 0xffd25e })); ring.rotation.x = Math.PI / 2; ring.visible = false; this.scene.add(ring); this.bs = { g, c, hp: 3, st: 'wait', t: 0, hops: 0, vy: 0, vx: 0, vz: 0, ring, rr: -1 }; }
  burst(p, color, n = 10, sp = 5, size = 1) { const m = new THREE.MeshBasicMaterial({ color }); for (let i = 0; i < n; i++) { const o = new THREE.Mesh(SPH, m); o.scale.setScalar(.13 * size); o.position.copy(p); this.scene.add(o); const a = Math.random() * TAU; this.fx.push({ o, v: V(Math.cos(a) * sp * Math.random(), sp * (.4 + Math.random() * .8), Math.sin(a) * sp * Math.random()), t: .6, size }); } }
  dispose() { this.scene.remove(dario); this.scene.traverse(o => { if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose(); }); this.scene.background?.dispose?.(); this.sun.shadow.map?.dispose?.(); }
}
function clipMesh(s, color) {
  const pts = [[-.9, -1.6], [-.9, 1.9], [-.3, 2.7], [.5, 2.7], [1.1, 1.9], [1.1, -2.2], [.5, -3], [-.5, -3], [-1.5, -2.2], [-1.5, 2.4], [-.6, 3.5], [.8, 3.5]].map(p => V(p[0] * s, p[1] * s, 0));
  const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .35), 90, .22 * s, 10), new THREE.MeshStandardMaterial({ color, metalness: .35, roughness: .3, emissive: 0x2a3040 })); t.castShadow = true; g.add(t);
  const w = lam(0xffffff), k = lam(0x111111); for (const q of [-1, 1]) { ball(g, w, q * .55 * s, 1.2 * s, .3 * s, .5 * s, .6 * s, .3 * s); ball(g, k, q * .5 * s, 1.15 * s, .56 * s, .2 * s, .26 * s, .1 * s); const b = new THREE.Mesh(new THREE.BoxGeometry(.9 * s, .16 * s, .16 * s), k); b.position.set(q * .6 * s, 1.98 * s, .45 * s); b.rotation.z = q * .35; g.add(b); }
  return g;
}
const art = {
  hills(g, w) { g.fillStyle = '#8fd8ff'; g.fillRect(0, 0, w, w); g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(390, 110, 48, 0, 7); g.fill(); for (const [c, y, a] of [['#4d9c46', 270, 60], ['#63bd52', 340, 48], ['#7fd767', 420, 30]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, w); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 70 + y) * a); g.lineTo(w, w); g.fill(); } g.strokeStyle = '#e2502d'; g.lineWidth = 9; g.setLineDash([22, 14]); g.beginPath(); g.moveTo(60, 200); g.quadraticCurveTo(190, 450, 300, 330); g.quadraticCurveTo(360, 270, 440, 420); g.stroke(); },
  foundry(g, w) { g.fillStyle = '#3a1520'; g.fillRect(0, 0, w, w); g.fillStyle = '#ff6a26'; g.fillRect(0, 400, w, 112); g.fillStyle = '#ffc04a'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(i * 64, 425 + i % 3 * 24, 34, 8, 0, 0, 7); g.fill(); } for (let i = 0; i < 4; i++) { const x = 40 + i * 118, h = 170 + i % 2 * 80; g.fillStyle = '#1b1f2b'; g.fillRect(x, 420 - h, 88, h); for (let y = 430 - h; y < 400; y += 26) { g.fillStyle = '#3d465c'; g.fillRect(x + 8, y, 72, 17); g.fillStyle = y % 4 < 2 ? '#4ff08c' : '#ffb347'; g.fillRect(x + 62, y + 5, 10, 7); } } },
  clouds(g, w) { const q = g.createLinearGradient(0, 0, 0, w); q.addColorStop(0, '#5a7df0'); q.addColorStop(1, '#ffd9e8'); g.fillStyle = q; g.fillRect(0, 0, w, w); g.fillStyle = '#fff'; for (const [x, y, r] of [[130, 380, 60], [200, 350, 74], [280, 385, 58], [350, 180, 46], [405, 160, 56], [455, 185, 40], [90, 130, 34], [130, 115, 42]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = '#62bd52'; g.fillRect(160, 270, 110, 22); },
  soon(g, w) { g.fillStyle = '#d8cfc4'; g.fillRect(0, 0, w, w); for (let i = 0; i < 5000; i++) { g.fillStyle = `hsl(${Math.random() * 360} 30% ${40 + Math.random() * 45}%)`; g.fillRect(Math.random() * w, Math.random() * w, 7, 7); } g.fillStyle = '#2a1636dd'; g.fillRect(0, 200, w, 112); g.fillStyle = '#fff'; g.font = '800 50px Ubuntu,sans-serif'; g.textAlign = 'center'; g.fillText('TRAINING... 6.7%', w / 2, 274); },
};

// ---------- flow ----------
let toastT = 0, signText = '';
function toast(big, small = '', t = 2.6) { $('toast').innerHTML = big + (small ? `<small>${small}</small>` : ''); $('toast').classList.add('on'); toastT = t; }
function hud() {
  $('hp').innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < player.hp ? 'on' : ''}"></i>`).join('');
  $('cnt').innerHTML = `✹ ${sparkCount()}<small> / 7</small>` + (WORLDS[world.id] ? `<br><span style="color:#ffd25e">●</span> ${world.count}<small> / 67</small>` : '');
  $('boss').style.display = world.bs && world.bs.hp > 0 ? 'block' : 'none'; if (world.bs) $('boss').querySelector('b').style.width = world.bs.hp / 3 * 100 + '%';
}
function load(id) {
  const from = world?.id; world?.dispose(); world = new World(id); const d = world.def;
  Object.assign(player, { hp: 6, mode: 'air', grounded: false, celebrate: 0, inv: 0, stun: 0, crouch: false, ground: null, chain: 0, squash: 1 });
  player.pos.set(...d.spawn); player.vel.set(0, 0, 0); player.yaw = Math.PI; cam.yaw = d.yaw; cam.pitch = .3;
  if (id === 'hub' && from && from !== 'hub') { const p = { hills: [-9, -14, Math.PI / 2], foundry: [9, -14, -Math.PI / 2], clouds: [-9, -28, Math.PI / 2], boss: [0, -30, 0] }[from]; player.pos.set(p[0], .2, p[1] + (from === 'boss' ? 0 : 3)); player.yaw = p[2]; cam.yaw = 0; }
  player.safe.copy(player.pos); cam.tgt.copy(player.pos).y += 1.4; cam.cur = cam.dist; playSong(d.song); hud();
}
function travel(id) {
  if (transit > 0) return; transit = 1; sfx.portal(); $('fade').style.opacity = 1;
  setTimeout(() => { load(id); $('fade').style.opacity = 0; transit = 0; toast(WORLDS[id]?.name || world.def.title, WORLDS[id] ? 'Find the summit Spark. Collect 67 tokens.' : id === 'boss' ? 'Dodge the slam. Pound it while it\'s dizzy.' : ''); }, 380);
}
function startGame() { // say hello first, then drop into the castle grounds
  if (mode !== 'title') return; mode = 'intro'; initAudio(); say('greet'); $('title').style.visibility = 'hidden'; $('say').classList.add('on'); if (!usingPad) lockMouse();
  setTimeout(() => $('fade').style.opacity = 1, 3100); setTimeout(() => { $('say').classList.remove('on'); $('fade').style.opacity = 0; enterGame(); }, 3500);
}
function enterGame() { mode = 'play'; $('title').style.display = 'none'; $('hud').style.display = 'block'; load('hub'); toast('Dario\'s Castle', 'Someone has to get those Sparks back'); }
let pauseAt = 0;
function togglePause() {
  if (performance.now() - pauseAt < 150) return; pauseAt = performance.now();
  if (mode === 'play') { mode = 'pause'; $('plist').innerHTML = Object.entries(WORLDS).map(([k, w]) => `<b>${w.name}</b><br>` + w.sparks.map((s, i) => (save.sparks[k + ':' + ['top', 'tokens'][i]] ? '✹ ' : '○ ') + s).join('<br>')).join('<br>') + `<br><b>???</b><br>${save.sparks['boss:top'] ? '✹' : '○'} The 7th Spark`; $('leave').style.display = world.id === 'hub' ? 'none' : ''; $('pause').style.display = 'flex'; document.exitPointerLock?.(); }
  else if (mode === 'pause') { mode = 'play'; $('pause').style.display = 'none'; jumpQ = crouchQ = false; if (!usingPad) lockMouse(); }
}
$('start').onclick = () => { usingPad = false; startGame(); }; $('resume').onclick = () => togglePause(); $('leave').onclick = () => { togglePause(); travel('hub'); };
let sure = 0; $('reset').onclick = () => { if (Date.now() - sure < 4000) { save = { sparks: {} }; persist(); $('reset').textContent = 'Erase save'; sure = 0; togglePause(); travel('hub'); } else { sure = Date.now(); $('reset').textContent = 'Click again to erase everything'; } };
$('again').onclick = () => { $('win').style.display = 'none'; mode = 'play'; travel('hub'); if (!usingPad) lockMouse(); };
function getSpark(id, name) {
  const k = world.id + ':' + id, fresh = !save.sparks[k]; save.sparks[k] = 1; persist(); player.celebrate = 3; player.vel.x = player.vel.z = 0; player.hp = 6; sfx.spark(); hud();
  if (id === 'tokens') { toast('6... 7!', name + (fresh ? ' ✹ Spark get!' : '')); sfx.sixseven(); say('sixseven'); } else { toast('Spark get!', name); say('spark'); }
  if (fresh && sparkCount() === 6) setTimeout(() => world.id !== 'boss' && toast('6 Sparks!', 'The big door in the castle is open'), 3200);
}
function hurt(n, fromX, fromZ, up = 8) {
  if (player.inv > 0 || player.celebrate > 0 || transit) return; player.hp -= n; player.inv = 1.6; sfx.hurt(); say('hurt'); const dx = player.pos.x - fromX, dz = player.pos.z - fromZ, d = Math.hypot(dx, dz) || 1;
  player.vel.set(dx / d * 8, up, dz / d * 8); player.stun = .3; player.mode = 'air'; player.grounded = false; hud(); if (player.hp <= 0) die();
}
function die() { if (transit) return; transit = 1; sfx.fall(); say('out'); toast('Context window exceeded', 'Starting a fresh one', 1.8); $('fade').style.opacity = 1; setTimeout(() => { transit = 0; if (world.id === 'boss') load('boss'); else { player.hp = 6; player.pos.set(...world.def.spawn); player.vel.set(0, 0, 0); player.safe.copy(player.pos); cam.yaw = world.def.yaw; player.yaw = Math.PI; player.inv = 1; hud(); } $('fade').style.opacity = 0; }, 900); }

// ---------- simulation ----------
function stepSolids(dt) {
  for (const s of world.solids) {
    const px = s.x, py = s.y, pz = s.z;
    if (s.o.move) { const m = s.o.move(world.t); s.x = s.ox + m[0]; s.y = s.oy + m[1]; s.z = s.oz + m[2]; }
    if (s.o.fall && s.fallT >= 0) { s.fallT += dt; if (s.fallT < .8) s.x = s.ox + Math.sin(s.fallT * 60) * .05; else s.y -= (s.fallT - .8) * 16 * dt; if (s.fallT > 3.6) { s.fallT = -1; s.x = s.ox; s.y = s.oy; } }
    s.dx = s.x - px; s.dy = s.y - py; s.dz = s.z - pz; if (s.dx || s.dy || s.dz) s.g.position.set(s.x, s.y - s.h / 2, s.z);
  }
}
function jump() {
  const p = player, sp = Math.hypot(p.vel.x, p.vel.z); p.buffer = 9; p.coyote = 9;
  if (p.crouch && sp > 4) { p.mode = 'long'; p.vel.y = 10.5; const f = 16.5; p.vel.x = Math.sin(p.yaw) * f; p.vel.z = Math.cos(p.yaw) * f; sfx.long(); p.chain = 0; }
  else if (p.crouch) { p.mode = 'flip'; p.vel.y = 17.5; p.vel.x = -Math.sin(p.yaw) * 3; p.vel.z = -Math.cos(p.yaw) * 3; sfx.jump3(); say('big'); p.chain = 0; }
  else if (p.turn) { p.mode = 'flip'; p.vel.y = 16.5; const a = Math.atan2(p.turn[0], p.turn[1]); p.yaw = a; p.vel.x = Math.sin(a) * 6; p.vel.z = Math.cos(a) * 6; sfx.jump3(); say('big'); p.chain = 0; }
  else { p.chain = p.chainT < .22 && sp > 3 ? (p.chain % 3) + 1 : 1; p.vel.y = [12.5, 14.5, 18][p.chain - 1]; p.mode = p.chain === 3 ? 'triple' : 'jump'; sfx[['jump', 'jump2', 'jump3'][p.chain - 1]](); if (p.chain === 3) say('big'); else say('jump', .6); }
  if (p.ground) p.vel.y += Math.max(0, p.ground.dy / lastDt) * .5; p.grounded = false; p.ground = null; p.airT = 0; p.squash = 1.2; p.crouch = false;
}
let lastDt = 1 / 120;
function stepPlayer(dt) {
  const p = player, v = p.vel; lastDt = dt; p.inv -= dt; p.stun -= dt; p.coyote += dt; p.buffer += dt; p.wallT += dt; p.chainT += dt; p.airT += dt;
  if (p.ground && p.grounded) { p.pos.x += p.ground.dx; p.pos.y += p.ground.dy; p.pos.z += p.ground.dz; }
  const free = p.celebrate <= 0 && !transit; if (p.celebrate > 0) { p.celebrate -= dt; p.yaw += angDiff(p.yaw, cam.yaw) * (1 - Math.exp(-8 * dt)); }
  let wx = 0, wz = 0; if (free && p.stun <= 0) { const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw); wx = c * input.x - s * input.y; wz = -s * input.x - c * input.y; }
  if (free && input.jumpP) p.buffer = 0; input.jumpP = false;
  if (p.grounded) p.crouch = free && input.crouch;
  const wm = Math.hypot(wx, wz);
  if (free && input.crouchP && !p.grounded && p.mode !== 'pound' && p.airT > .08) { p.mode = 'pound'; p.poundT = 0; v.set(0, 0, 0); sfx.poundStart(); } input.crouchP = false;
  p.turn = p.grounded && wm > .5 && v.x * wx + v.z * wz < -2 ? [wx, wz] : null; // skidding: reverse + jump = side flip
  // horizontal
  if (p.mode === 'pound' && !p.grounded) { p.poundT += dt; v.x = v.z = 0; v.y = p.poundT < .22 ? 0 : -30; }
  else {
    let max = RUN, acc = p.grounded ? 62 : 26; if (p.grounded && p.crouch) { max = 0; acc = 14; } if ((p.mode === 'long' || p.mode === 'dive') && !p.grounded) { max = 16.5; acc = 9; }
    const tx = wx * max, tz = wz * max, dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz), a = (wm < .05 && !p.grounded ? acc * .35 : acc) * dt; if (p.stun <= 0 && d > 0) { const k = Math.min(1, a / d); v.x += dx * k; v.z += dz * k; }
    if (wm > .1 && p.mode !== 'long' && p.mode !== 'dive' && !(p.grounded && p.crouch)) p.yaw += angDiff(p.yaw, Math.atan2(wx, wz)) * (1 - Math.exp(-(p.grounded ? 16 : 7) * dt));
    v.y -= GRAV * dt * (p.mode === 'long' ? .85 : 1); if (v.y > 5 && !input.jump && p.mode === 'jump') v.y -= 46 * dt; v.y = Math.max(v.y, -34);
  }
  if (p.grounded) p.runPhase += Math.hypot(v.x, v.z) * dt * 1.55;
  p.punchT -= dt; if (free && input.punchP && p.punchT < 0 && p.mode !== 'pound') { if (p.grounded) { p.punchT = .28; sfx.punch(); v.x += Math.sin(p.yaw) * 3; v.z += Math.cos(p.yaw) * 3; } else if (p.mode !== 'dive') { p.mode = 'dive'; if (wm > .1) p.yaw = Math.atan2(wx, wz); v.x = Math.sin(p.yaw) * 14; v.z = Math.cos(p.yaw) * 14; v.y = Math.max(v.y, 3.5); sfx.dive(); } } input.punchP = false;
  // jumping
  if (p.buffer < .13) { if (p.grounded || p.coyote < .1) jump(); else if (p.wallT < .14 && p.mode !== 'pound') { v.x = p.wallN.x * 9.5; v.z = p.wallN.z * 9.5; v.y = 14; p.yaw = Math.atan2(v.x, v.z); p.mode = 'jump'; p.airT = 0; p.buffer = 9; p.wallT = 9; p.stun = .16; sfx.wall(); say('jump'); world.burst(p.pos, 0xffffff, 5, 3); } }
  // move + walls
  const oldY = p.pos.y; p.pos.x += v.x * dt; p.pos.z += v.z * dt;
  if (world.def.bound) { const r = Math.hypot(p.pos.x, p.pos.z), b = world.def.bound; if (r > b) { p.pos.x *= b / r; p.pos.z *= b / r; } }
  for (const s of world.solids) {
    if (!s.on || oldY >= s.y - .35 || oldY + TALL <= s.y - s.h) continue;
    const hx = s.w / 2, hz = s.d / 2, rx = p.pos.x - s.x, rz = p.pos.z - s.z, cx = clamp(rx, -hx, hx), cz = clamp(rz, -hz, hz); let nx = rx - cx, nz = rz - cz, d = Math.hypot(nx, nz); if (d >= RAD) continue;
    if (d > 1e-5) { nx /= d; nz /= d; p.pos.x = s.x + cx + nx * RAD; p.pos.z = s.z + cz + nz * RAD; } else { const ex = hx - Math.abs(rx), ez = hz - Math.abs(rz); if (ex < ez) { nx = Math.sign(rx) || 1; nz = 0; p.pos.x = s.x + nx * (hx + RAD); } else { nz = Math.sign(rz) || 1; nx = 0; p.pos.z = s.z + nz * (hz + RAD); } }
    const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= nx * vn; v.z -= nz * vn; } if (!p.grounded && s.y - p.pos.y > .8) { p.wallT = 0; p.wallN.set(nx, 0, nz); }
  }
  // vertical
  p.pos.y += v.y * dt; if (v.y > 0) for (const s of world.solids) { const bot = s.y - s.h; if (s.on && oldY + TALL <= bot + .05 && p.pos.y + TALL > bot && Math.abs(p.pos.x - s.x) < s.w / 2 + .2 && Math.abs(p.pos.z - s.z) < s.d / 2 + .2) { p.pos.y = bot - TALL; v.y = 0; } }
  const f = world.topAt(p.pos.x, p.pos.z, oldY + .4, .26), was = p.grounded;
  if (v.y <= 0.01 && (p.pos.y <= f.y || (was && p.pos.y - f.y < .4))) {
    p.pos.y = f.y; const pound = p.mode === 'pound';
    if (f.s?.o.bounce) { v.y = f.s.o.bounce * (pound ? 1.15 : 1); p.grounded = false; p.ground = null; p.mode = 'triple'; p.airT = 0; f.s.sq = .5; p.squash = 1.35; sfx.boing(); return; }
    if (!was) { p.chainT = 0; p.squash = pound ? .55 : .8; if (pound) { sfx.pound(); world.burst(p.pos, 0xffe2b0, 14, 6); shake = .25; p.stun = .18; } else if (v.y < -8) { sfx.land(); world.burst(p.pos, 0xffffff, 4, 2); } }
    p.grounded = true; p.mode = 'ground'; p.ground = f.s; v.y = 0; p.coyote = 9; if (f.s?.o.fall && f.s.fallT < 0) f.s.fallT = 0;
    if (!f.s || (!f.s.o.move && !f.s.o.fall && Math.abs(p.pos.x - f.s.x) < f.s.w / 2 - .7 && Math.abs(p.pos.z - f.s.z) < f.s.d / 2 - .7)) p.safe.copy(p.pos);
  } else if (was) { p.grounded = false; p.ground = null; p.coyote = p.mode === 'ground' ? 0 : 9; p.mode = 'air'; p.airT = 0; p.crouch = false; }
  if (world.lavaY !== undefined && p.pos.y < world.lavaY + .1 && !transit) { p.pos.y = world.lavaY + .1; if (p.inv <= 0) { const sx = p.safe.x - p.pos.x, sz = p.safe.z - p.pos.z; hurt(1, p.pos.x, p.pos.z); world.burst(p.pos, 0xff7a2a, 16, 8); if (p.hp > 0) lavaHop(); } else { v.y = 17; } }
  if (p.pos.y < world.def.killY && !transit) { p.hp--; hud(); if (p.hp <= 0) die(); else { sfx.fall(); say('fall'); respawnSafe(); } }
}
function lavaHop() { say('lava'); respawnSafe(); }
function respawnSafe() { const p = player; $('fade').style.transition = 'none'; $('fade').style.opacity = 1; requestAnimationFrame(() => { $('fade').style.transition = ''; $('fade').style.opacity = 0; }); p.pos.copy(p.safe); p.pos.y += .3; p.vel.set(0, 0, 0); p.inv = 1.4; p.mode = 'air'; p.stun = .25; p.grounded = false; p.ground = null; }
let shake = 0;
function stepSam(m, dx, dz, d, dt) { // stroll, then hype up (the warning), dash in a straight line, and run out of breath
  const g = m.g.position, go = st => { m.st = st; m.stT = 0; }; m.st ??= 'stroll'; m.stT = (m.stT ?? 0) + dt; let sp = 0;
  if (m.st === 'stroll') { sp = 1.2; m.a += Math.sin(m.t * .7) * dt; if (m.stT > .6 && d < 9 && Math.abs(player.pos.y - g.y) < 3 && Math.hypot(player.pos.x - m.hx, player.pos.z - m.hz) < m.r + 3) { go('hype'); sfx.boing(); } }
  else if (m.st === 'hype') { if (m.stT < .7) m.a += clamp(angDiff(m.a, Math.atan2(dx, dz)), -7 * dt, 7 * dt); if (m.stT > .95) { go('dash'); sfx.long(); } } // aim locks just before he goes
  else if (m.st === 'dash') { sp = 11; if (m.stT > .75) go('puffed'); }
  else if (m.stT > 2) go('stroll');
  const nx = g.x + Math.sin(m.a) * sp * dt, nz = g.z + Math.cos(m.a) * sp * dt, hd = Math.hypot(nx - m.hx, nz - m.hz), out = hd > m.r, k = out ? m.r / hd : 1;
  g.x = m.hx + (nx - m.hx) * k; g.z = m.hz + (nz - m.hz) * k; if (out) { if (m.st === 'dash') go('puffed'); else m.a += 2.5 * dt; }
  g.y = world.topAt(g.x, g.z, g.y + 1).y; m.g.rotation.y = m.a; animSam(m.g, m.st, m.stT, dt);
}
function stompable(dx, dy, dz, r, h) { return Math.hypot(dx, dz) < r + RAD && player.vel.y < 0 && dy > h * .35 && dy < h + .3 && !player.grounded; }
function stepThings(dt) {
  const p = player, c = p.pos;
  for (const t of world.tokens) { if (t.got) continue; const g = t.g; g.rotation.y = world.t * 3; const dy = g.position.y - c.y; if (Math.hypot(g.position.x - c.x, g.position.z - c.z) < .95 && dy > -.7 && dy < TALL + .6) { t.got = true; g.visible = false; addToken(1); world.burst(g.position, 0xffd25e, 4, 3); } }
  for (const s of world.sparks) { s.m.rotation.y = world.t * 2; s.m.position.y = s.y + Math.sin(world.t * 2) * .15; if (!s.got && s.m.visible && s.m.position.distanceTo(V(c.x, c.y + .9, c.z)) < 1.7) { s.got = true; s.m.visible = false; world.burst(s.m.position, 0xff8a5a, 30, 9); if (world.id === 'boss') win(); else getSpark(s.id, WORLDS[world.id].sparks[0]); } }
  for (const s of world.spinners) { s.a += s.sp * dt; s.g.rotation.y = -s.a; const ux = Math.cos(s.a), uz = Math.sin(s.a), rx = c.x - s.x, rz = c.z - s.z, l = clamp(rx * ux + rz * uz, -s.len, s.len), d = Math.hypot(rx - ux * l, rz - uz * l); if (d < RAD + .15 && c.y < s.y + .2 && c.y + TALL > s.y - .2) hurt(1, s.x + ux * l, s.z + uz * l); }
  for (const m of world.mobs) {
    const g = m.g.position; if (m.dead) { m.dead -= dt; m.g.scale.y = Math.max(.08, m.g.scale.y - dt * 8); if (m.dead <= 0) { m.dead = -1; m.g.visible = false; } if (m.dead < 0) { m.gone = true; } continue; }
    m.t += dt; const dx = c.x - g.x, dz = c.z - g.z, d = Math.hypot(dx, dz), sam = m.type === 'sam';
    if (sam) stepSam(m, dx, dz, d, dt); else {
    const near = d < 8 && Math.abs(c.y - g.y) < 3 && Math.hypot(c.x - m.hx, c.z - m.hz) < m.r + 4; const sp = near ? 3.4 : 1.4;
    const want = near ? Math.atan2(dx, dz) : m.a + Math.sin(m.t * .7) * dt; m.a += clamp(angDiff(m.a, want), -4 * dt, 4 * dt); let nx = g.x + Math.sin(m.a) * sp * dt, nz = g.z + Math.cos(m.a) * sp * dt; const hd = Math.hypot(nx - m.hx, nz - m.hz); if (hd > m.r) { nx = m.hx + (nx - m.hx) * m.r / hd; nz = m.hz + (nz - m.hz) * m.r / hd; if (!near) m.a += 2.5 * dt; }
    g.x = nx; g.z = nz; m.g.rotation.y = m.a; g.y = m.type === 'ghost' ? m.hy + .3 + Math.sin(m.t * 2) * .3 : world.topAt(nx, nz, g.y + 1).y + Math.abs(Math.sin(m.t * 9)) * .08;
    }
    const dy = c.y - g.y; const hitting = (p.punchT > 0 || p.mode === 'dive') && d < 2 && Math.abs(dy) < 1.5 && Math.abs(angDiff(p.yaw, Math.atan2(-dx, -dz))) < 1.1;
    const pop = () => { m.dead = .35; sfx.stomp(); if (sam) { world.burst(V(g.x, g.y + .6, g.z), 0xfff6ea, 16, 5, 3.2); sfx.boing(); } else world.burst(g, 0xc79bff, 10, 5); };
    if (hitting) { pop(); if (WORLDS[world.id]) addToken(2); continue; }
    if (stompable(dx, dy, dz, .65, sam ? 1.5 : 1.1)) { pop(); p.vel.y = input.jump ? 15 : 10; p.mode = 'jump'; p.airT = 0; if (WORLDS[world.id]) addToken(2); } else if (d < .65 + RAD - .1 && dy > -1.4 && dy < .9) hurt(1, g.x, g.z);
  }
  world.mobs = world.mobs.filter(m => !m.gone);
  for (const f of world.fx) { f.t -= dt; f.v.y -= 14 * dt; f.o.position.addScaledVector(f.v, dt); f.o.scale.setScalar(Math.max(.01, f.t * .24 * f.size)); if (f.t <= 0) world.scene.remove(f.o); } world.fx = world.fx.filter(f => f.t > 0);
  if (world.bs) stepBoss(dt);
  if (!transit && p.celebrate <= 0) for (const z of world.zones) if (z.test(c)) { z.go(); break; }
  let s = ''; for (const q of world.signs) if (Math.hypot(q.x - c.x, q.z - c.z) < (q.r || 2.4) && Math.abs(q.y - c.y) < 2.5) s = q.dyn ? q.dyn() : q.text;
  if (s !== signText) { if (s) { $('sign').textContent = s; sfx.sign(); } $('sign').style.opacity = s ? 1 : 0; signText = s; }
}
function addToken(n) { const b = world.count; world.count += n; if (player.hp < 6 && Math.floor(world.count / 6) > Math.floor(b / 6)) player.hp++; sfx.token(); hud(); if (WORLDS[world.id] && b < 67 && world.count >= 67) getSpark('tokens', WORLDS[world.id].sparks[1]); }
function stepBoss(dt) {
  const b = world.bs, g = b.g.position, p = player, c = p.pos, ph = 3 - b.hp, dx = c.x - g.x, dz = c.z - g.z, d = Math.hypot(dx, dz); b.t += dt; let sy = 1;
  if (b.st !== 'dizzy' && b.st !== 'dead') b.g.rotation.y += angDiff(b.g.rotation.y, Math.atan2(dx, dz)) * (1 - Math.exp(-4 * dt));
  const hop = (vy, sp) => { b.vy = vy; const tt = 2 * vy / 30, k = Math.min(d / tt, sp); b.vx = dx / (d || 1) * k; b.vz = dz / (d || 1) * k; b.st = 'hop'; b.t = 0; };
  if (b.st === 'wait') { sy = 1 + Math.sin(b.t * 12) * .05; if (b.t > (b.hops ? .45 - ph * .1 : 1.1)) { b.hops++; b.big = b.hops > 2; hop(b.big ? 22 : 12, b.big ? 14 : 7 + ph * 2); if (b.big) sfx.poundStart(); } }
  else if (b.st === 'hop') { b.vy -= 30 * dt; g.y += b.vy * dt; g.x = clamp(g.x + b.vx * dt, -18, 18); g.z = clamp(g.z + b.vz * dt, -18, 18); sy = 1.1; if (g.y <= 0) { g.y = 0; b.t = 0; if (b.big) { b.hops = 0; b.st = 'dizzy'; b.rr = 1; sfx.slam(); shake = .5; world.burst(g, 0xffd25e, 24, 9); if (ph > 0) for (let i = 0; i < ph; i++) if (world.mobs.length < 4) world.mob('clip', g.x + (i ? 4 : -4), 0, g.z, 14); } else { b.st = 'wait'; sfx.stomp(); shake = .12; } } }
  else if (b.st === 'dizzy') { sy = .3; b.c.rotation.z = Math.sin(b.t * 6) * .12; if (b.t > 3.6 - ph * .5) { b.st = 'wait'; b.t = 0; b.c.rotation.z = 0; } else if (b.t > .25 && d < 2.6 && c.y > 1.2 && c.y < 3 && p.vel.y < 0) { b.hp--; b.t = 0; b.c.rotation.z = 0; sfx.bosshit(); p.vel.set(dx / (d || 1) * 8, 15, dz / (d || 1) * 8); p.mode = 'jump'; p.airT = 0; p.inv = Math.max(p.inv, .8); shake = .4; world.burst(V(g.x, 2, g.z), 0xff6a4d, 26, 9); hud(); if (b.hp <= 0) { b.st = 'dead'; b.rr = -1; world.mobs.forEach(m => m.dead = .35); toast('Maximized.', 'It made exactly 67 paperclips'); say('boss'); } else { b.st = 'wait'; toast(['', 'One more!', 'Again!'][b.hp], '', 1.2); } } }
  else if (b.st === 'dead') { b.g.scale.setScalar(Math.max(.01, 1 - b.t * .6)); b.g.rotation.y += dt * 14; if (b.t > 1.7 && !b.done) { b.done = 1; b.g.visible = false; world.spark(0, 1.8, 0); world.sparks.at(-1).got = false; world.burst(V(0, 2, 0), 0xffd25e, 30, 9); } }
  if (b.st !== 'dead') { const s = b.c.scale.y += (sy - b.c.scale.y) * (1 - Math.exp(-12 * dt)); b.c.position.y = 3.4 * s; if (b.st !== 'dizzy' && d < 1.9 && c.y < g.y + 6 && c.y + TALL > g.y) hurt(1, g.x, g.z); }
  if (b.rr > 0) { b.rr += (13 + ph * 2) * dt; b.ring.visible = true; b.ring.position.set(b.rx ??= g.x, .25, b.rz ??= g.z); b.ring.scale.set(b.rr, b.rr, 1); if (Math.abs(Math.hypot(c.x - b.rx, c.z - b.rz) - b.rr) < .5 && c.y < .6) hurt(1, b.rx, b.rz); if (b.rr > 34) b.rr = -1; } if (b.rr <= 0) { b.ring.visible = false; b.rx = b.rz = undefined; }
}
function win() { save.sparks['boss:top'] = 1; persist(); player.celebrate = 5; sfx.spark(); sfx.sixseven(); say('sixseven'); hud(); toast('6... 7!', 'All 7 Sparks!', 4); const w = world; setTimeout(() => { if (world !== w) return; mode = 'win'; document.exitPointerLock?.(); $('wtext').innerHTML = `The paperclips are safe. The castle is bright again.<br>Sparks: ${sparkCount()} of 7.<br><br>Thank you for playing <b>Super Dario 67</b>!<br>Your alignment is in another castle. Just kidding. It was in this one.`; $('win').style.display = 'flex'; }, 4600); }

// ---------- camera ----------
function stepCam(dt) {
  const p = player; cam.yaw -= input.camX; cam.pitch = clamp(cam.pitch + input.camY, -.25, 1.25); cam.idle = input.camX || input.camY ? 0 : cam.idle + dt;
  const sp = Math.hypot(p.vel.x, p.vel.z); if (p.celebrate > 0) { cam.pitch += (.18 - cam.pitch) * (1 - Math.exp(-3 * dt)); }
  else if (cam.idle > 1.2 && sp > 3) { const d = angDiff(cam.yaw, p.yaw + Math.PI); if (Math.abs(d) < 2.5) cam.yaw += d * (1 - Math.exp(-.9 * dt)); cam.pitch += (.32 - cam.pitch) * (1 - Math.exp(-.8 * dt)); }
  const k = 1 - Math.exp(-14 * dt), ky = 1 - Math.exp(-(p.grounded ? 9 : 5) * dt); cam.tgt.x += (p.pos.x - cam.tgt.x) * k; cam.tgt.z += (p.pos.z - cam.tgt.z) * k; cam.tgt.y += (p.pos.y + 1.4 - cam.tgt.y) * ky;
  const want = p.celebrate > 0 ? 4.6 : world.id === 'boss' ? 12 : cam.dist, cp = Math.cos(cam.pitch), dir = V(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp); let free = want;
  for (let r = .6; r <= want; r += .25) { const x = cam.tgt.x + dir.x * r, y = cam.tgt.y + dir.y * r, z = cam.tgt.z + dir.z * r; let hit = world.def.height && y < world.def.height(x, z) + .3; if (!hit) for (const s of world.solids) if (s.on && s.w > 1 && Math.abs(x - s.x) < s.w / 2 + .25 && Math.abs(z - s.z) < s.d / 2 + .25 && y < s.y + .25 && y > s.y - s.h - .25) { hit = true; break; } if (hit) { free = Math.max(1.4, r - .3); break; } }
  cam.cur += (free - cam.cur) * (1 - Math.exp(-(free < cam.cur ? 30 : 4) * dt)); camera.position.copy(cam.tgt).addScaledVector(dir, cam.cur); if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; }
  camera.lookAt(cam.tgt);
}

// ---------- loop ----------
function update(dt) {
  const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
  for (let i = 0; i < n; i++) { world.t += h; stepSolids(h); stepPlayer(h); stepThings(h); }
  for (const a of world.anim) a(world.t, dt);
  stepCam(dt); if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  const p = player; dario.position.copy(p.pos); dario.rotation.y = p.yaw; animDario(dario, p, world.t, dt); dario.visible = !(p.inv > 0 && p.celebrate <= 0 && Math.sin(world.t * 40) > .3);
  const s = world.topAt(p.pos.x, p.pos.z, p.pos.y + .3, .1).y; world.blob.visible = s > -500; world.blob.position.set(p.pos.x, s + .03, p.pos.z); world.blob.scale.setScalar(clamp(1.15 - (p.pos.y - s) * .04, .5, 1.15));
  world.sun.target.position.copy(p.pos); world.sun.position.copy(p.pos).add(V(22, 48, 26));
}
function titleFrame(dt) { // Dario doing the bit in front of the castle
  world.t += dt; for (const a of world.anim) a(world.t, dt); player.celebrate = 1; player.pos.set(0, world.topAt(0, 34).y, 34); dario.visible = true; dario.position.copy(player.pos); dario.rotation.y = mx * .25; animDario(dario, player, world.t, dt); lookAt(dario, mx * .7, my * .45); camera.position.set(0, 1.75, 36.7); camera.lookAt(0, 1.62, 34); world.blob.position.set(0, player.pos.y + .03, 34); world.sun.target.position.copy(player.pos); world.sun.position.copy(player.pos).add(V(22, 48, 26));
}
let last = 0, manual = false;
function frame(now) { requestAnimationFrame(frame); if (manual) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; frameScale = dt * 60; pollInput(); if (mode === 'title' || mode === 'intro') titleFrame(dt); else if (mode === 'play') update(dt); renderer.render(world.scene, camera); }
const colors = ['#ff6a4d', '#ffd25e', '#57c8ff', '#7be07b', '#ff9ad1', '#b79bff']; let ci = 0;
const word = s => [...s].map(c => c === ' ' ? '&nbsp;' : `<span style="color:${colors[ci++ % 6]};transform:rotate(${(ci % 3 - 1) * 4}deg)">${c}</span>`).join(''); $('l1').innerHTML = word('SUPER'); $('l2').innerHTML = word('DARIO 67');
load('hub'); requestAnimationFrame(frame);
// Test hook: lets an automated check drive the real simulation.
window.__g = { said, player, input, cam, get world() { return world; }, get mode() { return mode; }, get save() { return save; }, load, startGame, manual(v) { manual = v; }, tick(dt) { frameScale = dt * 60; pollInput(); if (mode === 'play') update(dt); }, render() { renderer.render(world.scene, camera); } };
