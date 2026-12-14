import * as THREE from 'three';
import { tex, mat, boxGeo, canvasTex } from './tex.js';
import { initAudio, sfx, playSong, toggleMute, setVolume, sleepAudio, soundBlocked, muted, say, said } from './audio.js';
import { touch, setTouch, setupTouch, showTouch, readTouch } from './touch.js';
import { makeDario, animDario, lookAt } from './dario.js';
import { makeSam, animSam } from './sam.js';
import { LEVELS, WORLDS } from './levels.js';
import { makeStory, chipArt, SECRETS } from './chip.js';
import { makeMissions } from './missions.js';

const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const camera = new THREE.PerspectiveCamera(58, 1, .1, 500);
let sharp = 2; // highest pixel ratio we draw at
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, sharp)); renderer.setSize(innerWidth, innerHeight, false); const a = camera.aspect = innerWidth / innerHeight; camera.fov = Math.max(58, Math.atan(.466 / a) * 360 / Math.PI); camera.updateProjectionMatrix(); } // tall screens get a wider view so the sides stay visible
addEventListener('resize', resize); resize();
// Slow phones: draw fewer pixels until it runs well. If that does not help, the pixels were not the problem, so put them back.
let slowT = 0, slowN = 0, before = 0, tuned = false;
function tune(dt) {
  if (tuned || !touch.on || mode !== 'play') { slowT = slowN = 0; return; } slowT += dt; slowN++; if (slowT < 2) return; const avg = slowT / slowN; slowT = slowN = 0;
  if (before && avg > before * .93) { sharp += .25; tuned = true; resize(); } else if (avg > .022 && Math.min(devicePixelRatio, sharp) > 1) { before = avg; sharp = Math.min(devicePixelRatio, sharp) - .25; resize(); } else before = 0;
}

// ---------- save ----------
const KEY = 'super-dario-67';
let save = { sparks: {} };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.sparks) save = s; } catch {}
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
// Settings live apart from the save, so "Erase save" keeps them.
const PREFS = { vol: 1, cam: 1 };
try { const s = JSON.parse(localStorage.getItem(KEY + '-settings')); for (const k in PREFS) if (s?.[k] >= 0 && s[k] <= 2) PREFS[k] = s[k]; } catch {}
function showPrefs() { $('vol').value = PREFS.vol * 100; $('cams').value = PREFS.cam * 100; $('volv').textContent = muted ? 'Muted' : Math.round(PREFS.vol * 100) + '%'; $('camsv').textContent = Math.round(PREFS.cam * 100) + '%'; }
function setPref(k, v) { PREFS[k] = v / 100; if (k === 'vol') { if (muted) toggleMute(); setVolume(PREFS.vol); } showPrefs(); try { localStorage.setItem(KEY + '-settings', JSON.stringify(PREFS)); } catch {} }
$('vol').oninput = e => setPref('vol', e.target.value); $('vol').onchange = () => sfx.token(); $('cams').oninput = e => setPref('cam', e.target.value); setVolume(PREFS.vol); showPrefs();
const sparkCount = () => Object.keys(save.sparks).length;
const tally = (k, of = 67) => `${Math.min(of, save.tokens?.[k]?.n || 0)} of ${of}`;
// The door wants 2 Sparks from each world, however many that world has. Once the boss is beaten it stays open.
const has = (k, id) => !!save.sparks[k + ':' + id], found = k => Object.keys(WORLDS[k].sparks).filter(id => has(k, id)).length, mains = () => Object.keys(WORLDS).filter(k => WORLDS[k].sparks);
const TOTAL = Object.values(WORLDS).reduce((n, w) => n + Object.keys(w.sparks || {}).length, 1), doorCount = () => mains().reduce((n, k) => n + Math.min(2, found(k)), 0), doorOpen = () => doorCount() >= 6 || has('boss', 'top');
const missing = () => mains().filter(k => found(k) < 2).map(k => { const w = WORLDS[k], ids = Object.keys(w.sparks); return `${w.name}: ` + (ids.length > 2 ? `${2 - found(k)} more of its ${ids.length} Sparks` : ids.filter(id => !has(k, id)).map(id => id === 'top' ? 'the Spark at the end' : `tokens (${tally(k)})`).join(' and ')); }).join('.  ');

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
  if (e.code === 'KeyM') { toggleMute(); showPrefs(); }
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (mode === 'play' && !input.bot && !touch.on) togglePause(); });
document.addEventListener('visibilitychange', () => { if (!touch.on) return; sleepAudio(document.hidden); if (document.hidden && mode === 'play') togglePause(); }); // phones: another app or a locked screen
$('c').addEventListener('mousedown', () => { if (touch.on) return; dragging = true; if (mode === 'play') { if (document.pointerLockElement) punchQ = true; else lockMouse(); } });
addEventListener('mouseup', () => dragging = false);
addEventListener('mousemove', e => { if (document.pointerLockElement || dragging) { mdx += e.movementX; mdy += e.movementY; } });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && !usingPad) togglePause(); });
const lockMouse = () => { if (touch.on) return fillScreen(); try { $('c').requestPointerLock()?.catch?.(() => {}); } catch {} };
// Android can hide the browser bars and turn sideways by itself. iPhones cannot, and iPads leave full screen when you swipe down.
const fillScreen = () => { if (screen.orientation?.lock && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {}); };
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
    if (px || py || b.some(Boolean)) { usingPad = true; setTouch(false); }
    x += px; y += py; cx += dz(pad.axes[2]) * .045 * frameScale; cy += dz(pad.axes[3]) * .032 * frameScale;
    if (b[2] && !padPrev[2]) pp = true; const C = [6, 7]; jump ||= b[0]; crouch ||= C.some(i => b[i]);
    if (b[0] && !padPrev[0]) { jp = true; if (mode === 'title') startGame(); else if (mode === 'pause') togglePause(); else if (mode === 'win') $('again').click(); if (mode !== 'play') jp = false; }
    if (C.some(i => b[i] && !padPrev[i])) cp = true;
    if (b[9] && !padPrev[9]) { if (mode === 'title') startGame(); else togglePause(); }
    padPrev = b;
  }
  if (keys.size || touch.on) usingPad = false;
  showTouch(mode === 'play', player.grounded);
  if (touch.on) { const t = readTouch(frameScale); x += t.x; y += t.y; cx += t.lookX * .0065; cy += t.lookY * .0045; jump ||= t.jump; crouch ||= t.crouch; jp ||= t.jumpP; cp ||= t.crouchP; pp ||= t.punchP; }
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  Object.assign(input, { x, y, jump, crouch, jumpP: jp, crouchP: cp, punchP: pp, camX: cx * PREFS.cam, camY: cy * PREFS.cam });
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
    this.id = id; this.def = LEVELS[id]; this.scene = new THREE.Scene(); this.solids = []; this.tokens = []; this.signs = []; this.mobs = []; this.sparks = []; this.spinners = []; this.zones = []; this.fx = []; this.anim = []; this.bubbles = []; this.checks = []; this.winds = []; this.lit = []; this.pools = []; this.count = 0; this.t = 0;
    const d = this.def, s = this.scene;
    s.background = canvasTex(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, d.sky[0]); q.addColorStop(1, d.sky[1]); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    s.fog = new THREE.Fog(d.sky[1], ...(d.fog || [70, 210]));
    s.add(new THREE.HemisphereLight(d.dim ? 0xffc9b0 : 0xe8f6ff, d.dim ? 0x6a3a40 : 0x8a9a70, d.dim ? 1.9 : 1.9));
    const sun = this.sun = new THREE.DirectionalLight(d.dim ? 0xffc9a0 : 0xfff2d8, 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 130 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; s.add(sun, sun.target);
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); this.blob.rotation.x = -Math.PI / 2; s.add(this.blob);
    s.add(dario);
    if (d.height) this.terrain(d);
    d.build(this);
  }
  terrain(d) {
    const n = d.seg || 110, size = d.size || 170, g = new THREE.PlaneGeometry(size, size, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { p.setY(i, d.height(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6); }
    let m = mat(d.ground); if (d.paint) { const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(d.paint(p.getX(i), p.getZ(i), p.getY(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); m = m.clone(); m.vertexColors = true; }
    g.computeVertexNormals(); m = new THREE.Mesh(g, m); m.receiveShadow = true; this.scene.add(m);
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
  get trained() { return !!save.sparks['boss:top']; }
  get hasRail() { return !!save.rail; }
  // ----- The Hype Cycle -----
  bubble(x, y, z, rise) { // rises and swells while you stand on it, then pops and throws you a hop
    const s = this.box(x, y, z, 3.4, .5, 3.4, { bubble: rise }); s.g.children[0].visible = false; s.oy = y; s.load = 0; s.gone = 0;
    const m = lam(0xff8fb0, { transparent: true, opacity: .78, emissive: 0x551428 }), pad = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.7, .3, 28), mat('warn', 0xffd0dc)); pad.position.y = .1; pad.castShadow = pad.receiveShadow = true; s.g.add(pad);
    s.skin = ball(s.g, m, 0, -1.3, 0, 1.4); s.skin.geometry = new THREE.SphereGeometry(1, 40, 28); s.glint = ball(s.g, lam(0xffffff, { emissive: 0x888888 }), -.6, -.8, .95, .22, .3, .12); this.bubbles.push(s);
  }
  flat(x, z, color) { const y = this.topAt(x, z).y, m = lam(color); ball(this.scene, m, x, y + .12, z, 1.3, .16, 1); ball(this.scene, m, x + .7, y + .22, z + .3, .6, .2, .5); const s = new THREE.Mesh(new THREE.TorusGeometry(.9, .03, 6, 20, 4), lam(0xf4efe2)); s.rotation.x = Math.PI / 2; s.position.set(x - 1.4, y + .04, z + .6); this.scene.add(s); }
  lamp(s) {
    const g = new THREE.Group(), glow = lam(0x6d7288, { emissive: 0 }); g.position.set(s.w / 2 - .5, s.h / 2, -s.d / 2 + .5); s.g.add(g); const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 2), mat('metal')); p.position.y = 1; p.castShadow = true; g.add(p); const b = ball(g, glow, 0, 2.3, 0, .36, .42, .36); let on = 0;
    this.anim.push((t, dt) => { if (!on && player.ground === s) { on = .01; sfx.lamp(); this.burst(b.getWorldPosition(V(0, 0, 0)), 0xffe27a, 8, 3); } if (on) { on = Math.min(1, on + dt * 3); glow.color.setHex(0xffe89a); glow.emissive.setRGB(on, on * .72, on * .2); b.scale.setScalar(.36 + Math.sin(on * Math.PI) * .25); } });
  }
  check(x, z) { // checkpoint: where you restart when you run out of health
    const y = this.topAt(x, z).y, g = new THREE.Group(); g.position.set(x - 2, y, z); const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 2.6), gold); p.position.y = 1.3; p.castShadow = true; g.add(p);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .7), lam(0x9aa0b5, { side: 2 })); f.position.set(.62, .5, 0); g.add(f); this.scene.add(g); this.checks.push({ p: [x, y, z], f, y, on: false });
    this.anim.push((t, dt) => { if (this.checks.find(c => c.f === f).on) { f.position.y += (2.2 - f.position.y) * (1 - Math.exp(-6 * dt)); f.rotation.y = Math.sin(t * 3) * .2; } });
  }
  curve(pts) { // the chart in the sky, with a marker showing where you are on it
    const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), line = new THREE.Mesh(new THREE.TubeGeometry(c, 160, .45, 10), new THREE.MeshBasicMaterial({ color: 0xff6a4d })), ax = new THREE.MeshBasicMaterial({ color: 0x1d5a63 }); this.scene.add(line);
    const z0 = pts[0][2], z1 = pts.at(-1)[2], bar = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ax); m.position.set(x, y, z); this.scene.add(m); }; bar(.5, .5, z0 - z1, -34.6, -8, (z0 + z1) / 2); bar(.5, 40, .5, -34.6, 12, z0);
    const label = (txt, y, z, w = 30) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(1024, 128, (g, W, H) => { g.font = '800 84px Ubuntu,Trebuchet MS,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = '#0f4a52'; g.strokeText(txt, W / 2, H / 2, W - 30); g.fillStyle = '#fff'; g.fillText(txt, W / 2, H / 2, W - 30); }) })); m.position.set(-33.5, y, z); m.rotation.y = .55; this.scene.add(m); };
    label('EXPECTATIONS', 33, z0 - 4); label('TIME', -11, z1 + 14); label('PEAK', 30, -52, 22); label('TROUGH', -5.5, -82, 22); label('PLATEAU', 14.5, -147, 26);
    const dot = ball(this.scene, gold, ...pts[0], 2), N = 400, tab = c.getPoints(N); this.anim.push((t, dt, p) => { let i = 0; while (i < N && tab[i].z > p.pos.z) i++; dot.position.lerp(tab[i], 1 - Math.exp(-6 * dt)); dot.scale.setScalar(1.9 + Math.sin(t * 4) * .2); });
  }
  mood(fn) { // dims the world as you walk into the trough
    const hemi = this.scene.children.find(o => o.isHemisphereLight), h0 = hemi.intensity, s0 = this.sun.intensity, f0 = this.scene.fog.color.clone(), grey = new THREE.Color(0x56607c); let k = 0;
    this.anim.push((t, dt, p) => { k += (fn(p.pos.z) * clamp((14 - p.pos.y) / 10, 0, 1) - k) * (1 - Math.exp(-3 * dt)); hemi.intensity = h0 * (1 - k * .45); this.sun.intensity = s0 * (1 - k * .7); this.scene.backgroundIntensity = 1 - k * .62; this.scene.fog.color.copy(f0).lerp(grey, k); });
  }
  rail(x, y, z, solid = true) { // the only handrail in the game
    const g = new THREE.Group(); const post = q => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.15), gold); m.position.set(0, .57, q); m.castShadow = true; g.add(m); ball(g, gold, 0, 1.2, q, .14); };
    for (const q of [-1.6, 0, 1.6]) post(q); for (const h of [.6, 1.12]) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.07, 3.5, 4, 10), gold); m.rotation.x = Math.PI / 2; m.position.y = h; m.castShadow = true; g.add(m); }
    if (solid) { const b = this.box(x, y + 1.2, z, .3, 1.2, 3.6); b.g.children[0].visible = false; g.position.y = -.6; b.g.add(g); } else { g.position.set(x, y, z); this.scene.add(g); } return g;
  }
  bigSam(x, z) { const g = makeSam(), y = this.topAt(x, z).y; g.position.set(x, y, z); g.scale.setScalar(1.25); this.scene.add(g); this.big = { g, x, y, z, hp: 3, st: 'idle', t: 0, a: 0, size: 1.25, left: 0 }; }
  painting(id, x, y, z, ry) {
    if (id === 'soon' && this.trained) id = 'hype'; const shut = story.locked(id);
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(7, 7, .5), gold); fr.castShadow = true; g.add(fr);
    const geo = new THREE.PlaneGeometry(6, 6, 24, 24), pl = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: canvasTex(512, 512, shut ? chipArt.sealed(id === 'gala' ? story.pages() : null) : art[id]), emissive: 0x333333 })); pl.position.z = .32; g.add(pl); this.scene.add(g);
    if (id === 'soon' || shut) return;
    const base = geo.attributes.position.array.slice(); this.anim.push(t => { const p = geo.attributes.position, near = clamp(1.4 - Math.hypot(player.pos.x - x, player.pos.z - z) / 12, .15, 1); for (let i = 0; i < p.count; i++) { const r = Math.hypot(base[i * 3], base[i * 3 + 1]); p.setZ(i, Math.sin(r * 3.2 - t * 4) * .13 * near * Math.max(0, 1 - r / 4.2)); } p.needsUpdate = true; });
    const n = WORLDS[id].bonus ? (save[WORLDS[id].bonus] ? '✓' : '') : Object.keys(WORLDS[id].sparks).map(i => has(id, i) ? '✹' : '·').join(' ');
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshLambertMaterial({ emissive: 0x444444, map: canvasTex(768, 154, (c, w, h) => { c.fillStyle = '#3a2416'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd98a'; c.font = '800 50px Ubuntu,Trebuchet MS,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(WORLDS[id].name + '  ' + n, w / 2, h / 2, w - 40); }) })); lab.position.set(0, 4.3, .1); g.add(lab);
    const nx = Math.sin(ry), nz = Math.cos(ry); this.zones.push({ test: p => { const a = (p.x - x) * nx + (p.z - z) * nz, b = (p.x - x) * nz - (p.z - z) * nx; return a < 1.5 && a > -1 && Math.abs(b) < 3 && p.y < 8; }, go: () => travel(id), p: [x + nx, z + nz] });
  }
  portal(x, z, go = () => travel('hub')) { // way home, or out of a secret map
    const y = this.topAt(x, z).y, r = new THREE.Mesh(new THREE.TorusGeometry(1.3, .18, 10, 32), gold); r.position.set(x, y + 1.5, z); r.castShadow = true; const d = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: .55, side: 2 })); d.position.copy(r.position); this.scene.add(r, d);
    this.anim.push(t => { d.material.opacity = .45 + Math.sin(t * 3) * .15; }); this.zones.push({ test: p => Math.abs(p.x - x) < 1.1 && Math.abs(p.z - z) < .5 && Math.abs(p.y - y) < 2, go });
  }
  bossDoor(x, y, z) {
    const open = doorOpen();
    const m = canvasTex(512, 512, (g, w) => { g.fillStyle = '#6b3d22'; g.fillRect(0, 0, w, w); g.strokeStyle = '#4a2814'; g.lineWidth = 10; for (let i = 0; i < 6; i++) g.strokeRect(i * 86, 0, 86, w); g.fillStyle = '#ffca45'; g.beginPath(); g.arc(256, 256, 150, 0, 7); g.fill(); g.fillStyle = '#7a3b0a'; g.font = '900 210px Arial Black,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('6', 256, 270); });
    if (!open) { const b = this.box(x, y + 8, z, 8, 8, 1, { tex: 'dirt' }); const p = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshLambertMaterial({ map: m })); p.position.z = .52; b.g.add(p); this.signs.push({ x, y, z: z + 1.5, r: 3.6, dyn: () => `The door wants 6 Sparks, 2 from each world. You have ${doorCount()} that count.  Still missing: ${missing()}.` }); }
    else { const p = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: 0x2a0f3f })); p.position.set(x, y + 4, z - .5); this.scene.add(p); this.zones.push({ test: q => Math.abs(q.x - x) < 4 && q.z < z + .6, go: () => travel('boss') }); this.signs.push({ x, y, z: z + 5, r: 3, dyn: () => 'The door is open. Something in there is counting paperclips.' }); }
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
  soon(g, w) { g.fillStyle = '#d8cfc4'; g.fillRect(0, 0, w, w); for (let i = 0; i < 5000; i++) { g.fillStyle = `hsl(${Math.random() * 360} 30% ${40 + Math.random() * 45}%)`; g.fillRect(Math.random() * w, Math.random() * w, 7, 7); } g.fillStyle = '#2a1636dd'; g.fillRect(0, 200, w, 112); g.fillStyle = '#fff'; g.font = '800 50px Ubuntu,sans-serif'; g.textAlign = 'center'; g.fillText(`TRAINING... ${['6.7', 16, 26, 36, 46, 56, 67][Math.min(6, sparkCount())]}%`, w / 2, 274); },
  hype(g, w) { const q = g.createLinearGradient(0, 0, 0, w); q.addColorStop(0, '#159c9c'); q.addColorStop(1, '#fff0c8'); g.fillStyle = q; g.fillRect(0, 0, w, w); g.strokeStyle = '#ffffff55'; g.lineWidth = 3; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(50, i * 80); g.lineTo(480, i * 80); g.stroke(); } g.strokeStyle = '#0f4a52'; g.lineWidth = 10; g.beginPath(); g.moveTo(50, 40); g.lineTo(50, 460); g.lineTo(480, 460); g.stroke(); g.strokeStyle = '#ff6a4d'; g.lineWidth = 18; g.lineCap = 'round'; g.beginPath(); g.moveTo(64, 440); g.bezierCurveTo(130, 420, 120, 80, 185, 80); g.bezierCurveTo(250, 80, 220, 390, 290, 390); g.bezierCurveTo(360, 390, 360, 250, 470, 240); g.stroke(); for (const [x, y, r] of [[185, 80, 30], [330, 120, 40], [420, 90, 24]]) { g.fillStyle = '#ff8fb0dd'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * .35, y - r * .35, r * .18, 0, 7); g.fill(); } },
};

// ---------- flow ----------
let toastT = 0, signText = '';
function toast(big, small = '', t = 2.6) { $('toast').innerHTML = big + (small ? `<small>${small}</small>` : ''); $('toast').classList.add('on'); toastT = t; }
const goal = () => { const w = stash?.world || world, n = w.count + (stash ? world.count : 0); return n >= 67 && WORLDS[w.id]?.sparks?.more ? 167 : 67; }; // the next token Spark
function hud() {
  $('hp').innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < player.hp ? 'on' : ''}"></i>`).join('');
  $('cnt').innerHTML = `✹ ${sparkCount()}<small> / ${TOTAL}</small>` + (WORLDS[world.id] || SECRETS[world.id] ? `<br><span style="color:#ffd25e">●</span> ${world.count + (stash?.world.count || 0)}<small> / ${goal()}</small>` : '');
  const B = world.bs || (world.big?.st !== 'idle' && world.big) || (world.rk?.st !== 'idle' && world.rk); $('boss').style.display = B && B.hp > 0 ? 'block' : 'none'; if (B) { $('bname').textContent = world.bs ? 'THE PAPERCLIP MAXIMIZER' : world.rk ? 'ELON, FULLY REUSABLE' : 'SAM, AT SCALE'; $('boss').querySelector('b').style.width = B.hp / 3 * 100 + '%'; }
}
function load(id) {
  const from = world?.id; story.stop(); world?.dispose(); stash?.world.dispose(); stash = null; world = new World(id); remember(world); const d = world.def;
  arrive(d.spawn, d.yaw);
  if (id === 'hub' && from && from !== 'hub') { const q = { hills: [-9, -14, Math.PI / 2], foundry: [9, -14, -Math.PI / 2], clouds: [-9, -28, Math.PI / 2], boss: [0, -30, 0], hype: [9, -28, -Math.PI / 2], gala: [-10.2, 5, 0], mars: [10.2, 5, 0] }[from] || [0, 30, 0]; arrive([q[0], .2, q[1] + (from === 'boss' ? 0 : 3)], 0, q[2]); }
  world.finale?.();
}
function arrive(pos, yaw, face = Math.PI) { // put Dario down in the current world and settle the camera
  Object.assign(player, { hp: 6, mode: 'air', grounded: false, celebrate: 0, inv: 0, stun: 0, crouch: false, ground: null, chain: 0, squash: 1 });
  player.pos.set(...pos); player.vel.set(0, 0, 0); player.yaw = face; cam.yaw = yaw; cam.pitch = .3;
  player.safe.copy(player.pos); cam.tgt.copy(player.pos).y += 1.4; cam.cur = cam.dist; dry.copy(player.pos); $('race').style.display = 'none'; playSong(world.def.song); hud();
}
// Secret maps: the world you came from waits in `stash`, so its tokens and enemies are as you left them.
let stash = null;
function fadeTo(fn) { if (transit > 0) return; transit = 1; sfx.portal(); $('fade').style.opacity = 1; setTimeout(() => { fn(); $('fade').style.opacity = 0; transit = 0; }, 380); }
function enterSecret(id, s) { fadeTo(() => { story.stop(); stash = { world, p: [s.x, s.y + .1, s.z + 2.6] }; world = new World(id); remember(world); arrive(world.def.spawn, world.def.yaw); toast(world.def.title, world.def.hint); }); }
function leaveSecret() { if (!stash) return travel(SECRETS[world.id]?.[0] || 'hub'); fadeTo(() => { story.stop(); const n = world.count, s = stash; world.dispose(); stash = null; world = s.world; world.scene.add(dario); arrive(s.p, world.def.yaw); player.inv = 1.5; if (n) addToken(n, true); }); }
function travel(id) {
  if (transit > 0) return; transit = 1; sfx.portal(); $('fade').style.opacity = 1;
  setTimeout(() => { load(id); $('fade').style.opacity = 0; transit = 0; toast(WORLDS[id]?.name || world.def.title, WORLDS[id] ? WORLDS[id].hint || 'Find the summit Spark. Collect 67 tokens.' : id === 'boss' ? 'Dodge the slam. Pound it while it\'s dizzy.' : ''); }, 380);
}
function startGame() { // say hello first, then drop into the castle grounds
  if (mode !== 'title') return; mode = 'intro'; initAudio(); say('greet'); $('title').style.visibility = 'hidden'; $('say').classList.add('on'); if (!usingPad) lockMouse();
  setTimeout(() => $('fade').style.opacity = 1, 3100); setTimeout(() => { $('say').classList.remove('on'); $('fade').style.opacity = 0; enterGame(); }, 3500);
}
function enterGame() { mode = 'play'; $('title').style.display = 'none'; $('hud').style.display = 'block'; load('hub'); toast('Dario\'s Castle', 'Someone has to get those Sparks back'); }
let pauseAt = 0;
function togglePause() {
  if (performance.now() - pauseAt < 150) return; pauseAt = performance.now();
  if (mode === 'play') { mode = 'pause'; $('plist').innerHTML = Object.entries(WORLDS).filter(([, w]) => !w.bonus).map(([k, w]) => `<div><b>${w.name}</b><br>` + Object.entries(w.sparks).map(([i, s]) => (has(k, i) ? '✹ ' : '○ ') + s + (has(k, i) ? '' : i === 'tokens' ? ` (${tally(k)})` : i === 'more' && has(k, 'tokens') ? ` (${tally(k, 167)})` : '')).join('<br>') + '</div>').join('') + `<div><b>???</b><br>${save.sparks['boss:top'] ? '✹' : '○'} The 7th Spark` + (save.sparks['boss:top'] ? `<br><b>${WORLDS.hype.name}</b><br>${save.rail ? '✓' : '○'} One (1) handrail` : '') + '</div>' + (story.pages() ? `<div><b>Chip's diary</b><br>${'♥'.repeat(story.pages())}${'♡'.repeat(3 - story.pages())}` + (story.pages() > 2 ? ` · ${save.gala ? '✓' : '○'} The dance · ${save.chip ? '✓' : '○'} Mars` : '') + '</div>' : ''); $('leave').style.display = world.id === 'hub' ? 'none' : ''; $('pause').style.display = 'flex'; document.exitPointerLock?.(); }
  else if (mode === 'pause') { mode = 'play'; $('pause').style.display = 'none'; jumpQ = crouchQ = false; if (!usingPad) lockMouse(); }
}
$('start').onclick = () => { usingPad = false; startGame(); }; $('resume').onclick = () => { sleepAudio(false); togglePause(); }; $('leave').onclick = () => { togglePause(); travel('hub'); };
let sure = 0; $('reset').onclick = () => { if (Date.now() - sure < 4000) { save = { sparks: {} }; persist(); $('reset').textContent = 'Erase save'; sure = 0; togglePause(); travel('hub'); } else { sure = Date.now(); $('reset').textContent = (touch.on ? 'Tap' : 'Click') + ' again to erase everything'; } };
$('again').onclick = () => { $('win').style.display = 'none'; mode = 'play'; travel('hub'); if (!usingPad) lockMouse(); };
function getSpark(id) {
  const k = world.id + ':' + id, name = WORLDS[world.id].sparks[id], fresh = !save.sparks[k], shut = !doorOpen(); save.sparks[k] = 1; persist(); player.celebrate = 3; player.vel.x = player.vel.z = 0; player.hp = 6; sfx.spark(); hud();
  if (id === 'tokens' || id === 'more') { toast('6... 7!', name + (fresh ? ' ✹ Spark get!' : '')); sfx.sixseven(); say('sixseven'); } else { toast('Spark get!', name); say('spark'); }
  if (shut && doorOpen()) setTimeout(() => world.id !== 'boss' && toast('That\'s enough Sparks!', 'The big door in the castle is open'), 3200);
}
function hurt(n, fromX, fromZ, up = 8, sam = false) { // sam: he has something to say about it
  if (player.inv > 0 || player.celebrate > 0 || transit || story.busy) return; player.hp -= n; player.inv = 1.6; sfx.hurt(); if (!(sam && player.hp > 0 && story.mutter(['sam-gotyou'], 3))) say('hurt'); const dx = player.pos.x - fromX, dz = player.pos.z - fromZ, d = Math.hypot(dx, dz) || 1;
  player.vel.set(dx / d * 8, up, dz / d * 8); player.stun = .3; player.mode = 'air'; player.grounded = false; hud(); if (player.hp <= 0) die();
}
function die() { if (transit) return; transit = 1; sfx.fall(); say('out'); toast('Context window exceeded', 'Starting a fresh one', 1.8); $('fade').style.opacity = 1; setTimeout(() => { transit = 0; if (world.id === 'boss') load('boss'); else { player.hp = 6; player.pos.set(...(world.savedAt || world.def.spawn)); resetBig(); if (world.rk && world.rk.st !== 'won') world.rk.reset(); player.vel.set(0, 0, 0); player.safe.copy(player.pos); cam.yaw = world.def.yaw; player.yaw = Math.PI; player.inv = 1; hud(); } $('fade').style.opacity = 0; }, 900); }

// ---------- simulation ----------
function stepSolids(dt) {
  for (const f of world.lit) f();
  for (const s of world.solids) {
    const px = s.x, py = s.y, pz = s.z;
    if (s.o.move) { const m = s.o.move(world.t); s.x = s.ox + m[0]; s.y = s.oy + m[1]; s.z = s.oz + m[2]; }
    if (s.o.fall && s.fallT >= 0) { s.fallT += dt; if (s.fallT < .8) s.x = s.ox + Math.sin(s.fallT * 60) * .05; else s.y -= (s.fallT - .8) * 16 * dt; if (s.fallT > 3.6) { s.fallT = -1; s.x = s.ox; s.y = s.oy; } }
    if (s.o.bubble) stepBubble(s, dt);
    s.dx = s.x - px; s.dy = s.y - py; s.dz = s.z - pz; if (s.dx || s.dy || s.dz) s.g.position.set(s.x, s.y - s.h / 2, s.z);
  }
}
const POP_RED = new THREE.Color(0xff3b30);
function stepBubble(s, dt) {
  if (s.gone > 0) { s.gone -= dt; if (s.gone <= 0) { s.on = s.g.visible = true; s.load = 0; s.y = s.oy; } return; }
  const full = 3.6, riding = player.ground === s && player.grounded; s.load = Math.max(0, s.load + (riding ? dt : -dt * .8)); const k = Math.min(1, s.load / 2.6), late = clamp((s.load - 2.6) / (full - 2.6), 0, 1);
  if (riding && s.load <= dt * 1.5) sfx.inflate(); s.y = s.oy + s.o.bubble * k * k * (3 - 2 * k);
  const r = 1.4 + k * 1.1 + late * (.35 + Math.sin(s.load * 50) * .07); s.skin.scale.setScalar(r); s.skin.position.y = .1 - r; s.glint.position.set(-r * .42, .1 - r * .55, r * .78); s.skin.material.color.setHex(0xff8fb0).lerp(POP_RED, late);
  if (s.load >= full) { s.on = s.g.visible = false; s.gone = 2.2; sfx.pop(); world.burst(V(s.x, s.y - 1, s.z), 0xff8fb0, 18, 8, 1.6); if (riding) { player.vel.y = 15; player.mode = 'triple'; player.airT = 0; player.grounded = false; player.ground = null; player.coyote = 9; } }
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
  const free = p.celebrate <= 0 && !transit && !story.busy; if (p.celebrate > 0) { p.celebrate -= dt; p.yaw += angDiff(p.yaw, cam.yaw) * (1 - Math.exp(-8 * dt)); }
  let wx = 0, wz = 0; if (free && p.stun <= 0) { const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw); wx = c * input.x - s * input.y; wz = -s * input.x - c * input.y; }
  if (free && input.jumpP) p.buffer = 0; input.jumpP = false;
  if (p.grounded) p.crouch = free && input.crouch;
  const wm = Math.hypot(wx, wz);
  if (free && input.crouchP && !p.grounded && p.mode !== 'pound' && p.airT > .08) { p.mode = 'pound'; p.poundT = 0; v.set(0, 0, 0); sfx.poundStart(); } input.crouchP = false;
  p.turn = p.grounded && wm > .5 && v.x * wx + v.z * wz < -2 ? [wx, wz] : null; // skidding: reverse + jump = side flip
  // horizontal
  if (p.mode === 'pound' && !p.grounded) { p.poundT += dt; v.x = v.z = 0; v.y = p.poundT < .22 ? 0 : -30; }
  else {
    let max = RUN, acc = p.grounded ? 62 : 26; if (p.grounded && p.ground?.o.ice) acc = 13; if (p.grounded && p.crouch) { max = 0; acc = 14; } if ((p.mode === 'long' || p.mode === 'dive') && !p.grounded) { max = 16.5; acc = 9; }
    const tx = wx * max, tz = wz * max, dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz), a = (wm < .05 && !p.grounded ? acc * .35 : acc) * dt; if (p.stun <= 0 && d > 0) { const k = Math.min(1, a / d); v.x += dx * k; v.z += dz * k; }
    if (wm > .1 && p.mode !== 'long' && p.mode !== 'dive' && !(p.grounded && p.crouch)) p.yaw += angDiff(p.yaw, Math.atan2(wx, wz)) * (1 - Math.exp(-(p.grounded ? 16 : 7) * dt));
    v.y -= GRAV * (world.def.grav || 1) * dt * (p.mode === 'long' ? .85 : 1); if (v.y > 5 && !input.jump && p.mode === 'jump') v.y -= 46 * dt; v.y = Math.max(v.y, -34);
    for (const q of world.winds) if (q.on && !p.grounded && Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < q.r + .3 && p.pos.y > q.y0 - 1 && p.pos.y < q.y1) { v.y += (q.v - v.y) * (1 - Math.exp(-6 * dt)); if (p.mode !== 'dive') p.mode = 'wind'; }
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
    if (!was) { p.chainT = 0; p.squash = pound ? .55 : .8; if (pound) { sfx.pound(); world.burst(p.pos, 0xffe2b0, 14, 6); shake = .25; p.stun = .18; if (f.s?.o.hatch) { world.burst(p.pos, 0xff8fc0, 20, 8, 1.4); enterSecret(f.s.o.hatch, f.s); } } else if (v.y < -8) { sfx.land(); world.burst(p.pos, 0xffffff, 4, 2); } }
    p.grounded = true; p.mode = 'ground'; p.ground = f.s; v.y = 0; p.coyote = 9; if (f.s?.o.fall && f.s.fallT < 0) f.s.fallT = 0;
    if (!f.s || (!f.s.o.move && !f.s.o.fall && !f.s.o.bubble && Math.abs(p.pos.x - f.s.x) < f.s.w / 2 - .7 && Math.abs(p.pos.z - f.s.z) < f.s.d / 2 - .7)) p.safe.copy(p.pos);
  } else if (was) { p.grounded = false; p.ground = null; p.coyote = p.mode === 'ground' ? 0 : 9; p.mode = 'air'; p.airT = 0; p.crouch = false; }
  const pool = world.pools.find(q => Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < q.r && p.pos.y < q.y - .7); if (pool && !transit) { sfx.land(); world.burst(V(p.pos.x, pool.y + .3, p.pos.z), 0x9fdcff, 22, 8, 1.3); p.safe.copy(dry); respawnSafe(); if (!world.topAt(dry.x, dry.z, dry.y + .4).s) { const a = Math.atan2(dry.x - pool.x, dry.z - pool.z); p.pos.x += Math.sin(a) * 2.5; p.pos.z += Math.cos(a) * 2.5; p.pos.y = world.topAt(p.pos.x, p.pos.z).y + .3; } /* a few steps up the beach */ say('hurt'); } else if (world.pools.length && p.grounded && world.pools.some(q => Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < q.r && p.pos.y < q.y + .15)) p.safe.copy(dry); else dry.copy(p.safe);
  if (world.lavaY !== undefined && p.pos.y < world.lavaY + .1 && !transit) { p.pos.y = world.lavaY + .1; if (p.inv <= 0) { const sx = p.safe.x - p.pos.x, sz = p.safe.z - p.pos.z; hurt(1, p.pos.x, p.pos.z); world.burst(p.pos, 0xff7a2a, 16, 8); if (p.hp > 0) lavaHop(); } else { v.y = 17; } }
  if (p.pos.y < world.def.killY && !transit && !story.busy) { p.hp--; hud(); if (p.hp <= 0) die(); else { sfx.fall(); if (!(world.id === 'mars' && story.mutter(['elon-fallen'], 15))) say('fall'); respawnSafe(); } }
}
const dry = V(0, 0, 0); // the last safe place that is not in water
function lavaHop() { say('lava'); respawnSafe(); }
function respawnSafe() { const p = player; if (world.rk?.st === 'fly' || world.rk?.st === 'spin') p.safe.set(world.rk.x, world.rk.y, world.rk.z); /* not back at the edge he just fell off */ $('fade').style.transition = 'none'; $('fade').style.opacity = 1; requestAnimationFrame(() => { $('fade').style.transition = ''; $('fade').style.opacity = 0; }); p.pos.copy(p.safe); p.pos.y += .3; p.vel.set(0, 0, 0); p.inv = 1.4; p.mode = 'air'; p.stun = .25; p.grounded = false; p.ground = null; }
let shake = 0;
function stepSam(m, dx, dz, d, dt) { // stroll, then hype up (the warning), dash in a straight line, and run out of breath
  const g = m.g.position, go = st => { m.st = st; m.stT = 0; }; m.st ??= 'stroll'; m.stT = (m.stT ?? 0) + dt; let sp = 0;
  if (m.st === 'stroll') { sp = 1.2; m.a += Math.sin(m.t * .7) * dt; if (m.stT > .6 && d < 9 && Math.abs(player.pos.y - g.y) < 3 && Math.hypot(player.pos.x - m.hx, player.pos.z - m.hz) < m.r + 3) { go('hype'); sfx.boing(); if (Math.random() < .6) story.mutter(['sam-spot', 'sam-charge'], 3); } }
  else if (m.st === 'hype') { if (m.stT < .7) m.a += clamp(angDiff(m.a, Math.atan2(dx, dz)), -7 * dt, 7 * dt); if (m.stT > .95) { go('dash'); sfx.long(); } } // aim locks just before he goes
  else if (m.st === 'dash') { sp = 11; if (m.stT > .75) { go('puffed'); if (d < 14) story.mutter(['sam-tired'], 4); } }
  else if (m.stT > 2) go('stroll');
  const nx = g.x + Math.sin(m.a) * sp * dt, nz = g.z + Math.cos(m.a) * sp * dt, hd = Math.hypot(nx - m.hx, nz - m.hz), out = hd > m.r, k = out ? m.r / hd : 1;
  g.x = m.hx + (nx - m.hx) * k; g.z = m.hz + (nz - m.hz) * k; if (out) { if (m.st === 'dash') go('puffed'); else m.a += 2.5 * dt; }
  g.y = world.topAt(g.x, g.z, g.y + 1).y; m.g.rotation.y = m.a; animSam(m.g, m.st, m.stT, dt);
}
function stompable(dx, dy, dz, r, h) { return Math.hypot(dx, dz) < r + RAD && player.vel.y < 0 && dy > h * .35 && dy < h + .3 && !player.grounded; }
function stepThings(dt) {
  const p = player, c = p.pos;
  if (WORLDS[world.id] && !WORLDS[world.id].bonus && world.count >= goal() - 22 && world.count < goal()) beacon(); else if (world.ray) world.ray.visible = false;
  for (const t of world.tokens) { if (t.got) continue; const g = t.g; g.rotation.y = world.t * 3; const dy = g.position.y - c.y; if (Math.hypot(g.position.x - c.x, g.position.z - c.z) < .95 && dy > -.7 && dy < TALL + .6) { t.got = true; g.visible = false; kept(world.id).got.push(world.tokens.indexOf(t)); addToken(1); world.burst(g.position, 0xffd25e, 4, 3); } }
  for (const s of world.sparks) { s.m.rotation.y = world.t * 2; s.m.position.y = s.y + Math.sin(world.t * 2) * .15; if (!s.got && s.m.visible && s.m.position.distanceTo(V(c.x, c.y + .9, c.z)) < 1.7) { s.got = true; s.m.visible = false; world.burst(s.m.position, 0xff8a5a, 30, 9); if (world.id === 'boss') win(); else getSpark(s.id); } }
  for (const s of world.spinners) { s.a += s.sp * dt; s.g.rotation.y = -s.a; const ux = Math.cos(s.a), uz = Math.sin(s.a), rx = c.x - s.x, rz = c.z - s.z, l = clamp(rx * ux + rz * uz, -s.len, s.len), d = Math.hypot(rx - ux * l, rz - uz * l); if (d < RAD + .15 && c.y < s.y + .2 && c.y + TALL > s.y - .2) hurt(1, s.x + ux * l, s.z + uz * l); }
  for (const m of world.mobs) {
    const g = m.g.position; if (world.reach && !m.dead && g.distanceToSquared(c) > 4900) continue; if (m.dead) { m.dead -= dt; m.g.scale.y = Math.max(.08, m.g.scale.y - dt * 8); if (m.dead <= 0) { m.dead = -1; m.g.visible = false; } if (m.dead < 0) { m.gone = true; } continue; }
    m.t += dt; const dx = c.x - g.x, dz = c.z - g.z, d = Math.hypot(dx, dz), sam = m.type === 'sam';
    if (sam) stepSam(m, dx, dz, d, dt); else {
    const near = d < 8 && Math.abs(c.y - g.y) < 3 && Math.hypot(c.x - m.hx, c.z - m.hz) < m.r + 4; const sp = near ? 3.4 : 1.4;
    const want = near ? Math.atan2(dx, dz) : m.a + Math.sin(m.t * .7) * dt; m.a += clamp(angDiff(m.a, want), -4 * dt, 4 * dt); let nx = g.x + Math.sin(m.a) * sp * dt, nz = g.z + Math.cos(m.a) * sp * dt; const hd = Math.hypot(nx - m.hx, nz - m.hz); if (hd > m.r) { nx = m.hx + (nx - m.hx) * m.r / hd; nz = m.hz + (nz - m.hz) * m.r / hd; if (!near) m.a += 2.5 * dt; }
    g.x = nx; g.z = nz; m.g.rotation.y = m.a; g.y = m.type === 'ghost' ? m.hy + .3 + Math.sin(m.t * 2) * .3 : world.topAt(nx, nz, g.y + 1).y + Math.abs(Math.sin(m.t * 9)) * .08;
    }
    const dy = c.y - g.y; const hitting = (p.punchT > 0 || p.mode === 'dive') && d < 2 && Math.abs(dy) < 1.5 && Math.abs(angDiff(p.yaw, Math.atan2(-dx, -dz))) < 1.1;
    const pop = () => { m.dead = .35; sfx.stomp(); if (sam) { story.mutter(['sam-bopped'], 0); world.burst(V(g.x, g.y + .6, g.z), 0xfff6ea, 16, 5, 3.2); sfx.boing(); } else { world.burst(g, 0xc79bff, 10, 5); if (Math.random() < .25) story.mutter(['dario-win'], 25); } };
    if (hitting) { pop(); if (WORLDS[world.id]) addToken(2); continue; }
    if (stompable(dx, dy, dz, .65, sam ? 1.5 : 1.1)) { pop(); p.vel.y = input.jump ? 15 : 10; p.mode = 'jump'; p.airT = 0; if (WORLDS[world.id]) addToken(2); } else if (d < .65 + RAD - .1 && dy > -1.4 && dy < .9) hurt(1, g.x, g.z, 8, sam);
  }
  world.mobs = world.mobs.filter(m => !m.gone);
  for (const f of world.fx) { f.t -= dt; f.v.y -= 14 * dt; f.o.position.addScaledVector(f.v, dt); f.o.scale.setScalar(Math.max(.01, f.t * .24 * f.size)); if (f.t <= 0) world.scene.remove(f.o); } world.fx = world.fx.filter(f => f.t > 0);
  if (world.bs) stepBoss(dt);
  if (world.big) stepBig(dt);
  if (world.rk) story.stepRocket(dt);
  for (const q of world.checks) if (!q.on && p.grounded && Math.hypot(q.p[0] - c.x, q.p[2] - c.z) < 6 && Math.abs(q.p[1] - c.y) < 1) { q.on = true; q.f.material.color.setHex(0xff6a4d); q.f.material.emissive.setHex(0x8a2a12); world.savedAt = q.p; sfx.lamp(); toast('Checkpoint saved', 'The weights are safe', 1.6); }
  if (!transit && p.celebrate <= 0 && !story.busy) for (const z of world.zones) if (z.test(c)) { z.go(); break; }
  let s = ''; for (const q of world.signs) if (Math.hypot(q.x - c.x, q.z - c.z) < (q.r || 2.4) && Math.abs(q.y - c.y) < 2.5) s = q.dyn ? q.dyn() : q.text;
  if (story.busy) s = ''; s = s.replace(/\{(.*?)\|(.*?)\}/g, (_, keys, thumbs) => touch.on ? thumbs : keys);
  if (s !== signText) { if (s) { $('sign').textContent = s; sfx.sign(); } $('sign').style.opacity = s ? 1 : 0; signText = s; }
}
function beacon() { // the last tokens are the hard ones to find, so light up the nearest
  let best = null, m = 1e9; for (const t of world.tokens) if (!t.got) { const d = t.g.position.distanceToSquared(player.pos); if (d < m) { m = d; best = t; } }
  const r = world.ray ||= (() => { const o = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 60, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd25e, transparent: true, opacity: .35, depthWrite: false, side: 2 })); world.scene.add(o); return o; })(); r.visible = !!best && m > 16; if (best) r.position.copy(best.g.position).y += 30;
}
// Tokens stay collected. save.tokens = { world: { n: how many, got: [which ones] } }. Secret maps pay into the world above them.
const kept = id => (save.tokens ||= {})[id] ||= { n: 0, got: [] };
function remember(w) { // hide what was already picked up
  const secret = SECRETS[w.id]; if (!WORLDS[w.id] && !secret) return; const k = save.tokens?.[w.id]; if (!k) return;
  for (const i of k.got) { const t = w.tokens[i]; if (t) { t.got = true; t.g.visible = false; } }
  if (!secret) { w.count = k.n; const owed = () => Object.entries({ tokens: 67, more: 167 }).find(([id, n]) => WORLDS[w.id].sparks?.[id] && kept(w.id).n >= n && !has(w.id, id))?.[0], pay = () => { if (world !== w || !owed()) return; getSpark(owed()); if (owed()) setTimeout(pay, 4200); }; if (owed()) setTimeout(pay, 1200); } // earned in a secret map, then left by the menu
}
function addToken(n, paid) { const b = world.count; world.count += n; if (!paid) { kept(SECRETS[world.id]?.[0] || world.id).n += n; persist(); } if (player.hp < 6 && Math.floor(world.count / 6) > Math.floor(b / 6)) player.hp++; sfx.token(); hud(); if (WORLDS[world.id]?.sparks?.more && b < 167 && world.count >= 167) getSpark('more'); if (WORLDS[world.id] && b < 67 && world.count >= 67) { if (!WORLDS[world.id].bonus) getSpark('tokens'); else { player.hp = 6; toast('6... 7!', 'No Spark for this one. Just full health and a warm feeling'); sfx.sixseven(); say('sixseven'); hud(); } } }
// Big Sam: same habits as the small ones, but hot air makes him bigger. Wait until he runs out, then bop.
function resetBig() { const b = world.big; if (!b || b.hp <= 0) return; b.st = 'idle'; b.t = 0; b.hp = 3; b.size = 1.25; b.g.position.set(b.x, b.y, b.z); b.g.scale.setScalar(1.25); b.a = b.g.rotation.y = 0; hud(); }
function stepBig(dt) {
  const b = world.big, g = b.g.position, p = player, c = p.pos, ph = 3 - b.hp, dx = c.x - g.x, dz = c.z - g.z, d = Math.hypot(dx, dz), go = st => { b.st = st; b.t = 0; }, R = 13; b.t += dt;
  if (b.st === 'bye') return stepBye(b, dt);
  let want = 1.25, look = 'stroll';
  if (b.st === 'idle') { b.a = Math.sin(b.t * .6) * .5; if (Math.abs(c.x) < 16 && c.z < -137 && Math.abs(c.y - b.y) < 2) { b.left = 1; go('hype'); hud(); sfx.inflate(); toast('Sam, at Scale', 'He gets bigger. Wait for him to run out of air.', 2.4); story.mutter(['sam-spot'], 0); } }
  else if (b.st === 'hype') { look = 'hype'; want = 2.2 + ph * .6; const T = b.chain ? .6 : 1.25 - ph * .12; if (b.t < T - .2) b.a += clamp(angDiff(b.a, Math.atan2(dx, dz)), -6 * dt, 6 * dt); if (b.t > T) { go('dash'); sfx.long(); } }
  else if (b.st === 'dash') {
    look = 'dash'; want = 2.2 + ph * .6; const sp = 13 + ph * 2; let x = g.x + Math.sin(b.a) * sp * dt, z = g.z + Math.cos(b.a) * sp * dt; const ex = clamp(x - b.x, -R, R), ez = clamp(z + 147, -R, R), wall = ex !== x - b.x || ez !== z + 147; g.x = b.x + ex; g.z = ez - 147;
    if (wall || b.t > 1.3) { shake = .2; sfx.land(); world.burst(g, 0xfff6ea, 10, 6, 2); if (--b.left > 0) { b.chain = true; go('hype'); sfx.inflate(); } else { b.chain = false; go('puffed'); sfx.deflate(); story.mutter(['sam-tired'], 3); } }
  }
  else if (b.st === 'puffed') { look = 'puffed'; if (b.t > 3 - ph * .25) { b.left = 1 + ph; go('hype'); sfx.inflate(); } }
  b.size += (want - b.size) * (1 - Math.exp(-5 * dt)); b.g.scale.setScalar(b.size); b.g.rotation.y = b.a; animSam(b.g, look, b.t, dt);
  if (b.st === 'idle' || p.celebrate > 0) return;
  const h = 1.5 * b.size, r = .5 * b.size, dy = c.y - g.y;
  if (d < r + RAD && p.vel.y < 0 && !p.grounded && dy > h * .4 && dy < h + .4) {
    p.vel.set(dx / (d || 1) * 7, 14, dz / (d || 1) * 7); p.mode = 'jump'; p.airT = 0;
    if (b.st !== 'puffed') { sfx.boing(); return; } // full of air: you just bounce off
    b.hp--; b.chain = false; p.inv = Math.max(p.inv, .8); sfx.bosshit(); shake = .35; world.burst(V(g.x, g.y + 1.5, g.z), 0xfff6ea, 22, 8, 3); hud();
    if (b.hp <= 0) { go('bye'); b.from = g.clone(); sfx.deflate(); toast('Pffffffffft', '', 2); } else { b.left = 4 - b.hp; go('hype'); sfx.inflate(); toast(['', 'One more!', 'Again!'][b.hp], 'Now with even more scale', 1.4); story.mutter(['sam-bopped'], 0); }
  } else if (d < r + RAD - .1 && dy < h * .6 && dy > -1) hurt(1, g.x, g.z, 8, true);
}
function stepBye(b, dt) { // flies around like a let-go balloon, lands pocket-sized, and is perfectly happy
  const g = b.g.position, T = 2.6, k = Math.min(1, b.t / T);
  if (k < 1) { const a = b.t * 9, r = Math.sin(k * Math.PI) * 8; g.set(b.from.x * (1 - k) + Math.cos(a) * r, b.y + Math.sin(k * Math.PI) * 7 + Math.sin(a * 1.7) * .8, (b.from.z + 149) * (1 - k) - 149 + Math.sin(a) * r); b.g.rotation.set(a * 1.3, a, a * .7); b.g.scale.setScalar(2.6 * (1 - k) + .45); animSam(b.g, 'dash', b.t, dt); if (Math.random() < dt * 22) world.burst(g, 0xfff6ea, 1, 2, 2); return; }
  if (!b.done) { b.done = true; b.b0 = b.t; b.g.rotation.set(0, 0, 0); b.g.scale.setScalar(.45); sfx.pop(); world.burst(V(0, b.y, -149), 0xfff6ea, 14, 5, 2); b.prize = world.rail(0, b.y + 14, -145, false); toast('A prize approaches', '', 2); story.mutter(['dario-win'], 1); }
  const a = b.t * .5; g.set(Math.sin(a) * 3, b.y, -149 + Math.cos(a) * 1.5); b.g.rotation.y = Math.atan2(Math.cos(a) * 3, -Math.sin(a) * 1.5); animSam(b.g, 'stroll', b.t, dt); // tiny and harmless
  const z = b.prize; if (!z || !z.visible) return; z.position.y = Math.max(b.y + .5 + Math.sin(b.t * 2) * .12, b.y + 14 - (b.t - b.b0) * 6); z.rotation.y += dt * 1.5;
  if (z.position.distanceTo(player.pos) < 2.2) { z.visible = false; const fresh = !save.rail; save.rail = 1; persist(); player.celebrate = 4; player.vel.set(0, 0, 0); player.hp = 6; hud(); sfx.spark(); say('spark'); world.burst(z.position, 0xffd25e, 30, 9); toast('Handrail get!', fresh ? 'The only one in the entire game. It\'s waiting at the castle.' : 'You already had one. Now it\'s a collection.', 4); const w = world; setTimeout(() => { if (world === w) world.portal(0, -156); }, 1500); }
}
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
function win() { save.sparks['boss:top'] = 1; persist(); player.celebrate = 5; sfx.spark(); sfx.sixseven(); say('sixseven'); hud(); toast('6... 7!', 'The 7th Spark!', 4); const w = world; setTimeout(() => { if (world !== w) return; mode = 'win'; document.exitPointerLock?.(); $('wtext').innerHTML = `The paperclips are safe. The castle is bright again.<br>Sparks: ${sparkCount()} of ${TOTAL}.<br><br>Thank you for playing <b>Super Dario 67</b>!<br>Your alignment is in another castle. Just kidding. It was in this one.<br><br>Psst: the fourth painting just finished training.`; $('win').style.display = 'flex'; }, 4600); }

// ---------- camera ----------
function stepCam(dt) {
  if (story.cam(camera, dt)) { const p = player; cam.tgt.copy(p.pos).y += 1.4; return; }
  const p = player; cam.yaw -= input.camX; cam.pitch = clamp(cam.pitch + input.camY, -.25, 1.25); cam.idle = input.camX || input.camY ? 0 : cam.idle + dt;
  const sp = Math.hypot(p.vel.x, p.vel.z); if (p.celebrate > 0) { cam.pitch += (.18 - cam.pitch) * (1 - Math.exp(-3 * dt)); }
  else if (world.rk?.st === 'fly' || world.rk?.st === 'spin') { const o = world.rk.o.position, dx = p.pos.x - o.x, dz = p.pos.z - o.z, e = 1 - Math.exp(-1.6 * dt); if (cam.idle > .8) { if (Math.hypot(dx, dz) > 2.5) cam.yaw += angDiff(cam.yaw, Math.atan2(dx, dz)) * e; cam.pitch += ((p.pos.y > o.y + 4 ? .75 : .2) - cam.pitch) * e * (p.pos.y > o.y + 4 ? 2 : 1); } } // keep the ship in the picture
  else if (cam.idle > 1.2 && sp > 3) { const d = angDiff(cam.yaw, p.yaw + Math.PI); if (Math.abs(d) < 2.5) cam.yaw += d * (1 - Math.exp(-.9 * dt)); cam.pitch += (.32 - cam.pitch) * (1 - Math.exp(-.8 * dt)); }
  const ship = world.rk && world.rk.st !== 'idle' && world.rk.st !== 'won', k = 1 - Math.exp(-14 * dt), ky = 1 - Math.exp(-(p.grounded ? 9 : 5) * dt); cam.tgt.x += (p.pos.x - cam.tgt.x) * k; cam.tgt.z += (p.pos.z - cam.tgt.z) * k; cam.tgt.y += (p.pos.y + (ship ? clamp((world.rk.y + 6 - p.pos.y) * .55, -3.2, 3.4) : 0) + 1.4 - cam.tgt.y) * ky;
  const want = p.celebrate > 0 ? 4.6 : world.id === 'boss' || (world.big && world.big.st !== 'idle' && world.big.hp > 0) ? 12 : ship ? 15.5 : cam.dist, cp = Math.cos(cam.pitch), dir = V(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp); let free = want;
  for (let r = .6; r <= want; r += .25) { const x = cam.tgt.x + dir.x * r, y = cam.tgt.y + dir.y * r, z = cam.tgt.z + dir.z * r; let hit = world.def.height && y < world.def.height(x, z) + .3; if (!hit) for (const s of world.solids) if (s.on && s.w > 1 && Math.abs(x - s.x) < s.w / 2 + .25 && Math.abs(z - s.z) < s.d / 2 + .25 && y < s.y + .25 && y > s.y - s.h - .25) { hit = true; break; } if (hit) { free = Math.max(1.4, r - .3); break; } }
  cam.cur += (free - cam.cur) * (1 - Math.exp(-(free < cam.cur ? 30 : 4) * dt)); camera.position.copy(cam.tgt).addScaledVector(dir, cam.cur); if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; }
  camera.lookAt(cam.tgt);
}

// ---------- loop ----------
function update(dt) {
  const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
  story.step(dt, input);
  for (let i = 0; i < n; i++) { world.t += h; stepSolids(h); stepPlayer(h); stepThings(h); }
  for (const a of world.anim) a(world.t, dt, player);
  stepCam(dt); if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  const p = player; dario.position.copy(p.pos); dario.rotation.y = p.yaw; animDario(dario, p, world.t, dt); dario.visible = !(p.inv > 0 && p.celebrate <= 0 && Math.sin(world.t * 40) > .3);
  const s = world.topAt(p.pos.x, p.pos.z, p.pos.y + .3, .1).y; world.blob.visible = s > -500; world.blob.position.set(p.pos.x, s + .03, p.pos.z); world.blob.scale.setScalar(clamp(1.15 - (p.pos.y - s) * .04, .5, 1.15));
  world.sun.target.position.copy(p.pos); world.sun.position.copy(p.pos).add(V(22, 48, 26));
}
function titleFrame(dt) { // Dario doing the bit in front of the castle
  world.t += dt; for (const a of world.anim) a(world.t, dt); player.celebrate = 1; player.pos.set(0, world.topAt(0, 34).y, 34); dario.visible = true; dario.position.copy(player.pos); dario.rotation.y = mx * .25; animDario(dario, player, world.t, dt); lookAt(dario, mx * .7, my * .45); camera.position.set(0, 1.75, 36.7); camera.lookAt(0, 1.62, 34); world.blob.position.set(0, player.pos.y + .03, 34); world.sun.target.position.copy(player.pos); world.sun.position.copy(player.pos).add(V(22, 48, 26));
}
let last = 0, manual = false;
function frame(now) { requestAnimationFrame(frame); if (manual) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; $('nosound').style.display = mode !== 'title' && (soundBlocked() || muted || !PREFS.vol) ? 'block' : 'none'; $('nosound').textContent = soundBlocked() ? '🔇 Sound is blocked: click once or press any key' : muted ? '🔇 Muted: press M' : '🔇 Volume is at 0: see the pause menu'; tune(dt); frameScale = dt * 60; pollInput(); if (mode === 'title' || mode === 'intro') titleFrame(dt); else if (mode === 'play') update(dt); renderer.render(world.scene, camera); }
const colors = ['#ff6a4d', '#ffd25e', '#57c8ff', '#7be07b', '#ff9ad1', '#b79bff']; let ci = 0;
const word = s => [...s].map(c => c === ' ' ? '&nbsp;' : `<span style="color:${colors[ci++ % 6]};transform:rotate(${(ci % 3 - 1) * 4}deg)">${c}</span>`).join(''); $('l1').innerHTML = word('SUPER'); $('l2').innerHTML = word('DARIO 67');
art.gala = chipArt.gala; art.mars = chipArt.mars;
const story = makeStory({ player, toast, travel, leaveSecret, hurt, hud, persist, shake: v => { shake = Math.max(shake, v); }, get world() { return world; }, get save() { return save; }, get playing() { return mode === 'play'; } });
Object.assign(World.prototype, story.parts, makeMissions({ player, cam, toast, getSpark, persist, mutter: story.mutter, get save() { return save; }, get playing() { return mode === 'play'; } }));
setupTouch(togglePause); load('hub'); requestAnimationFrame(frame);
// Test hook: lets an automated check drive the real simulation.
window.__g = { said, soundBlocked, story, enterSecret, get stash() { return stash; }, player, input, cam, get world() { return world; }, get mode() { return mode; }, get save() { return save; }, load, startGame, manual(v) { manual = v; }, tick(dt) { frameScale = dt * 60; pollInput(); if (mode === 'play') update(dt); }, render() { renderer.render(world.scene, camera); } };
