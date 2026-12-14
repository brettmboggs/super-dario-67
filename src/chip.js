// The Chip story: talking scenes, secret maps, and the pieces those maps are built from.
// main.js calls makeStory() once and passes in what the story needs. Captions are the "say" fields in vo/lines-chip.json and vo/lines-npc.json.
import * as THREE from 'three';
import script from '../vo/lines-chip.json';
import extra from '../vo/lines-npc.json';
import { mat, canvasTex } from './tex.js';
import { sfx, say, hush, duck, talking } from './audio.js';
import { touch } from './touch.js';
import { makeSam, animSam } from './sam.js';
import { makeChip, makeElon, makeRocket, makeBooster, makeFlower, animChip, animElon, passenger, heartGeo } from './cast.js';

const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LINES = {}, CLIPS = {}; for (const l of [...script.lines, ...extra.lines]) if (l.id) { const g = l.id.replace(/-\d+$/, ''); LINES[l.id] = l; LINES[g] ||= l; (CLIPS[g] ||= []).push(l.id); } // by clip, and by group
const COLOR = { CHIP: '#ff8fc0', DARIO: '#ffb08f', SAM: '#8fd8ff', ELON: '#ffd25e' };
export const SECRETS = { minimum: ['hills', 'chip-page1'], tower: ['foundry', 'chip-page2'], storage: ['clouds', 'chip-page3'] }; // secret map: [the world it hides in, the diary page it holds]
const glowing = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, ...o });

export function makeStory(G) { // G: player, cam, camera, toast, travel, leaveSecret, hurt, hud, persist, shake, and getters for world and save
  const p = G.player, st = { busy: false, ending: false };
  let lines = null, at = 0, t = 0, len = 0, done = null, barkT = 0;
  const pages = () => Object.keys(G.save.letters || {}).length;
  st.pages = pages; st.locked = id => id === 'gala' ? pages() < 3 : id === 'mars' ? !G.save.gala : false;

  // ---------- talking ----------
  const caption = (id, text, cls) => { const l = LINES[id]; $('who').textContent = l ? l.who : ''; $('who').style.background = COLOR[l?.who] || ''; $('who').style.display = l ? '' : 'none'; $('words').textContent = l ? l.say : text; $('talk').className = 'on ' + cls; return clamp((l ? l.say : text).length * .05, 1.4, 7); };
  function open() { // start the current line
    const l = lines[at]; t = 0; l.act?.(); const read = caption(l.vo, l.text || '', 'scene'); hush(); len = Math.max(l.t || 0, (l.vo && say(l.vo) || read) + .45); if (!l.text && !l.vo) $('talk').className = '';
    if (l.shot) { st.shot = l.shot; if (!l.glide) st.cut = true; }
  }
  st.talk = (list, then) => { lines = list; at = 0; done = then; st.busy = true; p.vel.set(0, 0, 0); p.celebrate = 0; p.inv = 0; document.body.classList.add('scene'); $('more').textContent = touch.on ? 'Tap ▸' : 'Jump ▸'; duck(true); open(); };
  function close() { lines = null; st.busy = false; st.shot = null; p.pose = null; document.body.classList.remove('scene'); $('talk').className = ''; duck(false); }
  st.stop = () => { if (lines) { hush(); close(); } barkT = 0; $('talk').className = ''; p.pose = null; }; // leaving a world ends whatever was being said
  st.bark = id => { if (st.busy) return; if (CLIPS[id]) id = CLIPS[id][Math.random() * CLIPS[id].length | 0]; barkT = Math.max(caption(id, '', 'bark'), say(id) || 0) + .4; }; // talk over the action, without stopping it
  let clock = 0, next = 0; const heard = []; // chatter from characters you walk past: one at a time, and not one you just heard. ids are groups or single clips. gap 0 cuts in
  st.mutter = (ids, gap = 7) => {
    if (st.busy || (gap ? barkT > 0 || clock < next - 7 + gap : false)) return false; const pool = ids.flatMap(i => CLIPS[i] || [i]), fresh = pool.filter(i => !heard.slice(-Math.ceil(pool.length / 2)).includes(i)), from = fresh.length ? fresh : pool, id = from[Math.random() * from.length | 0];
    const old = heard.indexOf(id); if (old >= 0) heard.splice(old, 1); heard.push(id); next = clock + 7; st.bark(id); return true;
  };
  st.step = (dt, input) => {
    clock += dt; muse(dt);
    if (barkT > 0 && (barkT -= dt) <= 0 && !lines) $('talk').className = '';
    if (!lines) return; t += dt; lines[at].tick?.(t, dt); const skip = input.jumpP && t > .25; input.jumpP = input.crouchP = input.punchP = false;
    if (!skip && t < len) return; at++; if (at < lines.length) open(); else { hush(); const d = done; close(); d?.(); }
  };
  let still = 0; const muse = dt => { // Dario, thinking aloud. He waits for a quiet moment
    const w = G.world; if (!G.playing || st.busy || !w) return; const on = p.grounded; still = on && Math.hypot(p.vel.x, p.vel.z) < .2 ? still + dt : Math.min(still, 0); if (talking() || barkT > 0) return;
    if (!w.foundHeart && w.solids.some(s => s.o.hatch && !G.save.letters?.[s.o.hatch] && Math.hypot(s.x - p.pos.x, s.z - p.pos.z) < 8 && Math.abs(s.y - p.pos.y) < 3)) w.foundHeart = st.mutter(['dario-find'], 1);
    else if (still > 18) { if (st.mutter(['dario-idle'])) still = -40; }
    else if (!w.sawEdge && w.t > 12 && on && w.topAt(p.pos.x + Math.sin(p.yaw) * 1.5, p.pos.z + Math.cos(p.yaw) * 1.5, p.pos.y + .5).y < p.pos.y - 9) w.sawEdge = st.mutter(['dario-rail'], 12);
  };
  // scene camera: cuts on a new shot, or glides there
  const eye = V(0, 0, 0), look = V(0, 0, 0); st.cam = (camera, dt) => {
    const s = st.shot; if (!s) return false; const a = V(...s.at), e = V(...s.from).sub(a).multiplyScalar(camera.aspect < 1 ? 1.45 : 1).add(a), k = st.cut ? 1 : 1 - Math.exp(-3 * dt); st.cut = false;
    eye.lerp(e, k); look.lerp(a, k); camera.position.copy(eye); camera.lookAt(look); return true;
  };
  const actor = (w, o, anim, pose, x, y, z, yaw = 0) => { const a = { o, pose, put(x, y, z, yaw = 0, pose) { o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.visible = true; if (pose) a.pose = pose; } }; a.put(x, y, z, yaw); w.scene.add(o); w.anim.push((t, dt) => { if (o.visible) anim(o, a.pose, t, dt); }); return a; };
  const dario = (x, y, z, yaw, pose) => { p.pos.set(x, y, z); p.vel.set(0, 0, 0); p.yaw = yaw; p.pose = pose; };
  const flying = (w, o) => w.anim.push((t, dt) => { const f = o.userData.flame; f.scale.set(1, .8 + Math.sin(t * 40) * .2, 1); });

  // ---------- pieces for the maps; these become methods of World ----------
  const parts = {
    hatch(x, z, id) { // a cracked heart tile: ground pound it
      const y = this.topAt(x, z).y + .22, b = this.box(x, y, z, 2.4, 1, 2.4, { tex: 'stone', color: 0xffc4d6, hatch: id }), got = G.save.letters?.[id];
      const m = new THREE.MeshLambertMaterial({ emissive: 0x99344f, map: canvasTex(256, 256, (g, w) => { g.fillStyle = '#f3d9c6'; g.fillRect(0, 0, w, w); g.strokeStyle = '#8a4a5a'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, w - 16); g.fillStyle = got ? '#ff9ac2' : '#e2436f'; g.beginPath(); g.moveTo(128, 210); g.bezierCurveTo(10, 120, 50, 30, 128, 88); g.bezierCurveTo(206, 30, 246, 120, 128, 210); g.fill(); g.strokeStyle = '#3b1522'; g.lineWidth = 7; g.beginPath(); g.moveTo(140, 70); g.lineTo(112, 112); g.lineTo(146, 138); g.lineTo(118, 172); g.lineTo(130, 206); g.moveTo(146, 138); g.lineTo(186, 126); g.moveTo(112, 112); g.lineTo(76, 120); g.stroke(); }) });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), m); f.rotation.x = -Math.PI / 2; f.position.y = .512; f.receiveShadow = true; b.g.add(f); this.anim.push(t => { m.emissiveIntensity = .5 + Math.sin(t * 3) * .4; }); return b;
    },
    wind(x, z, y0, y1, o = {}) { // an updraft you float up in. o.pulse: [seconds on, seconds off]
      const w = o.w || 4, q = { x, z, y0, y1, r: w / 2, v: o.v || 14, on: true }, g = new THREE.Group(); g.position.set(x, y0, z); this.scene.add(g); this.winds.push(q);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(q.r, .22, 8, 32), mat('metal')); ring.rotation.x = Math.PI / 2; ring.castShadow = true; g.add(ring); const fan = new THREE.Group(); g.add(fan); for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(q.r * .95, .06, .55), mat('metal', 0x9fd8ff)); const a = new THREE.Group(); a.rotation.y = i / 5 * TAU; b.position.x = q.r * .48; b.rotation.x = .5; a.add(b); fan.add(a); }
      const H = y1 - y0, tube = new THREE.Mesh(new THREE.CylinderGeometry(q.r, q.r * .9, H, 28, 1, true), glowing(0xc9f2ff, { opacity: .1, side: 2 })); tube.position.y = H / 2; g.add(tube); const sm = glowing(0xffffff, { opacity: .55 }), streaks = []; for (let i = 0; i < 22; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.1, .05), sm); const a = i * 2.4, r = q.r * (.25 + (i * 37 % 60) / 80); s.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.add(s); streaks.push([s, (i * 29 % 100) / 100, .5 + (i % 4) * .12]); }
      let sp = 1; this.anim.push((t, dt) => { if (o.pulse) { const [a, b] = o.pulse, was = q.on, k = t % (a + b); q.on = k < a; if (q.on && !was && p.pos.distanceTo(g.position) < 30) sfx.gust(); } sp += ((q.on ? 1 : .08) - sp) * (1 - Math.exp(-5 * dt)); fan.rotation.y += dt * 14 * sp; tube.material.opacity = .13 * sp; sm.opacity = .55 * sp; for (const s of streaks) { s[1] = (s[1] + dt * s[2] * sp * 9 / H) % 1; s[0].position.y = s[1] * H; } }); return q;
    },
    crystal(x, y, z, s, c = 0x8f7bff) { const m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .55 }); for (const [a, h, k] of [[0, 1, 0], [.5, .7, .5], [-.6, .6, -.45]]) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(1), m); o.position.set(x + k * s, y + h * s * .8, z + a * s * .4); o.scale.set(s * .34, s * h, s * .34); o.rotation.z = -a * .7; o.castShadow = true; this.scene.add(o); } },
    spike(x, y, z, r, h, kind = 'rock', color) { const o = new THREE.Mesh(new THREE.ConeGeometry(r, Math.abs(h), 9), mat(kind, color)); o.position.set(x, y + h / 2, z); if (h < 0) o.rotation.x = Math.PI; this.scene.add(o); },
    word(text, x, y, z, w, color = '#fff', ry = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 6), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(1024, 170, (g, W, H) => { g.font = '900 110px Arial Black,Ubuntu,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, W / 2, H / 2, W - 20); }) })); m.position.set(x, y, z); m.rotation.y = ry; this.scene.add(m); return m; },
    page(x, z) { // Chip's diary page; picking it up reads it out
      const id = this.id, y = this.topAt(x, z).y, stand = this.box(x, y + .8, z, 1.1, .8, 1.1, { tex: 'tile' }), g = new THREE.Group(); g.position.set(x, y + 2, z); this.scene.add(g); let got = false;
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.3), new THREE.MeshLambertMaterial({ side: 2, emissive: 0x554433, map: canvasTex(128, 166, (c, w, h) => { c.fillStyle = '#fff3dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2436f'; c.font = '44px serif'; c.textAlign = 'center'; c.fillText('♥', 64, 44); c.fillStyle = '#8f7f9c'; for (let i = 0; i < 6; i++) c.fillRect(18, 62 + i * 15, i === 5 ? 50 : 92, 5); }) })); paper.castShadow = true; g.add(paper);
      const halo = new THREE.Mesh(new THREE.RingGeometry(.95, 1.05, 40), glowing(0xff8fc0, { opacity: .7, side: 2 })); g.add(halo);
      this.anim.push((t, dt) => { if (got) { g.scale.setScalar(Math.max(.001, g.scale.x - dt * 3)); return; } g.position.y = y + 2 + Math.sin(t * 2) * .12; paper.rotation.y = Math.sin(t * 1.2) * .7; halo.scale.setScalar(1 + Math.sin(t * 3) * .06); if (!st.busy && p.pos.distanceTo(V(x, y, z)) < 2.1) { got = true; sfx.heart(); this.burst(g.position, 0xff8fc0, 18, 6); read(this, id, x, y, z, paper); } }); void stand;
    },
    npc(who, x, z, ids, pose, o = {}) { // somebody to run into. Says one of these lines when you come close, and again now and then while you stay. o: r = how far they wander (0 stands still), yaw, bye = lines for when you leave
      const [make, anim, walk] = { sam: [makeSam, animSam, 'stroll'], elon: [makeElon, animElon, 'walk'], chip: [makeChip, animChip, 'walk'] }[who], y = this.topAt(x, z).y, a = actor(this, make(), anim, pose, x, y, z, o.yaw || 0), g = a.o.position, q = { who, x, y, z }, R = o.r ?? 5;
      let wait = 0, rest = 1 + Math.random() * 3, to = null, close = false, stuck = 0; (this.npcs ||= []).push(q);
      this.anim.push((t, dt) => {
        if (!G.playing || st.busy) return; wait -= dt; const dx = p.pos.x - g.x, dz = p.pos.z - g.z, d = Math.hypot(dx, dz), level = Math.abs(p.pos.y - g.y) < 3; let face = null;
        if (d < 5.5 && level) { face = Math.atan2(dx, dz); to = null; rest = 1.5; a.pose = pose; } // stop and look at you
        else if (to) {
          const ex = to[0] - g.x, ez = to[1] - g.z, e = Math.hypot(ex, ez), s = Math.min(1.5 * dt, e), nx = g.x + ex / (e || 1) * s, nz = g.z + ez / (e || 1) * s, ny = this.topAt(nx, nz, g.y + .8).y, ahead = this.topAt(g.x + ex / (e || 1) * .9, g.z + ez / (e || 1) * .9).y; face = Math.atan2(ex, ez); a.pose = walk;
          if (e < .15 || Math.abs(ahead - g.y) > .7 || (stuck += dt) > 12) { to = null; rest = 2 + Math.random() * 4; a.pose = pose; } else g.set(nx, ny, nz); // never off an edge, never through a wall
        } else if (R && (rest -= dt) <= 0) { const b = Math.random() * TAU, r = Math.sqrt(Math.random()) * R; to = [x + Math.cos(b) * r, z + Math.sin(b) * r]; stuck = 0; }
        if (face !== null) { let r = (face - a.o.rotation.y) % TAU; if (r > Math.PI) r -= TAU; if (r < -Math.PI) r += TAU; a.o.rotation.y += r * (1 - Math.exp(-5 * dt)); }
        if (d < .85 && Math.abs(p.pos.y - g.y) < 1.6) { p.pos.x = g.x + dx / (d || 1) * .85; p.pos.z = g.z + dz / (d || 1) * .85; }
        if (d < 5 && level && wait <= 0 && st.mutter(ids)) { wait = 12; close = true; } if (close && d > 9) { close = false; if (o.bye && d < 16) st.mutter(o.bye, 3); }
        q.x = g.x; q.y = g.y; q.z = g.z;
      });
    },
    exit() { G.leaveSecret(); },
    arrival(id) { let t = 0; this.anim.push((_, dt) => { if (t >= 0 && (t += dt) > 2.8) { t = -1; st.bark(id); } }); },
    chipSigns() { // in front of the castle, and the garden table once everyone is friends
      this.signs.push({ x: -10.2, y: 0, z: 5, r: 3.6, dyn: () => pages() < 3 ? `SEALED WITH A HEART. It wants 3 diary pages. You have ${pages()}. Cracked hearts in the first three worlds go deeper than they look.` : '' }, { x: 10.2, y: 0, z: 5, r: 3.6, dyn: () => G.save.gala ? '' : 'This painting has a launch window. It opens after a certain dance.' });
      const done = G.save.chip, stay = done && st.ending; if (done) this.table(-22, 17); if (stay) return; // the ending seats everyone; after that they stroll about
      const bye = ['chip-bye'];
      this.npc('sam', -8, 36, ['sam-yard', 'sam-go', 'sam-flowers'], 'stand', { yaw: .6, r: 6 }); this.npc('elon', 9, 24, done ? ['elon-yard', 'elon-trip'] : ['elon-yard', 'elon-invite', 'elon-trip', 'elon-buy'], 'hips', { yaw: -.4, r: 6 }); this.npc('chip', done ? -18 : -8, done ? 11 : 14, done ? ['chip-yard', 'chip-fans', 'chip-friends'] : ['chip-yard', 'chip-fans', 'chip-invite'], 'wave', { yaw: .7, r: 5, bye });
    },
    shell(x, z, r, y0, y1) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r * .82, r, y1 - y0, 40, 1, true), new THREE.MeshLambertMaterial({ color: 0x9cc4d2, side: 1, map: mat('stone').map })); c.position.set(x, (y0 + y1) / 2, z); this.scene.add(c); for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(r * (1 - .18 * i / 5) - .4, .5, 8, 48), mat('metal')); m.rotation.x = Math.PI / 2; m.position.set(x, y0 + (y1 - y0) * i / 5, z); this.scene.add(m); } const w = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshLambertMaterial({ color: 0x3fb4d8, emissive: 0x0c4a66 })); w.rotation.x = -Math.PI / 2; w.position.set(x, -17, z); this.scene.add(w); },
    canopy(x, y, z, r) { const g = new THREE.Group(); g.position.set(x, y, z); this.scene.add(g); for (let i = 0; i < 12; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, 3, 1, 1, false, i / 12 * TAU, TAU / 12), mat('plain', i % 2 ? 0xfff0d8 : 0xff5d8f)); c.position.y = 1.5; g.add(c); } const pole = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 8, 14), mat('plain', 0xffd25e)); pole.position.set(x, y - 4, z); this.scene.add(pole); this.anim.push((t, dt) => { g.rotation.y += dt * .45; }); },
    discoBall(x, y, z) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 3), new THREE.MeshStandardMaterial({ color: 0xe8eeff, metalness: .3, roughness: .2, flatShading: true, emissive: 0x3a3f60 })); b.position.set(x, y, z); this.scene.add(b); const dots = [], m = [0xff8fc0, 0xffe27a, 0x8fe3ff].map(c => glowing(c, { opacity: .35, polygonOffset: true, polygonOffsetFactor: -3 })); for (let i = 0; i < 26; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(.5 + i % 3 * .2, 16), m[i % 3]); d.rotation.x = -Math.PI / 2; this.scene.add(d); dots.push(d); } this.anim.push(t => { b.rotation.y = t * .6; dots.forEach((d, i) => { const a = i * 2.4 + t * .35, r = 2 + i * 47 % 13; d.position.set(x + Math.cos(a) * r, 14.03, z + Math.sin(a) * r); }); }); },
    dome(x, z, r = 2.2) { const y = this.topAt(x, z).y, g = new THREE.Mesh(new THREE.SphereGeometry(r, 26, 14, 0, TAU, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xd6f4ff, transparent: true, opacity: .35, emissive: 0x1c4a5a, depthWrite: false })); g.position.set(x, y, z); this.scene.add(g); const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .16, 8, 32), mat('metal')); ring.rotation.x = Math.PI / 2; ring.position.set(x, y + .1, z); this.scene.add(ring); const pot = new THREE.Mesh(new THREE.SphereGeometry(.34, 14, 10), mat('plain', 0xc99a62)); pot.scale.set(1.3, .9, 1); pot.position.set(x, y + .4, z); this.scene.add(pot); for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), mat('plain', 0x55bd55)); l.scale.set(.5, 1.6, .5); l.position.set(x + (i - 1) * .13, y + .85, z); l.rotation.z = (1 - i) * .5; this.scene.add(l); } },
    flap(s, fn) { // a platform that only exists while its spotlight is on. fn(time) says whether it is lit
      const solid = s.g.children.slice(), e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s.w, s.h, s.d)), new THREE.LineBasicMaterial({ color: 0xff9ad1, transparent: true, opacity: .55 })); s.g.add(e); const H = 13, beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, s.w * .66, H, 30, 1, true), glowing(0xfff0b8, { opacity: .2, side: 2 })); beam.position.y = H / 2; s.g.add(beam); const lamp = new THREE.Mesh(new THREE.SphereGeometry(.6, 14, 10), new THREE.MeshLambertMaterial({ color: 0x555064 })); lamp.position.y = H; s.g.add(lamp);
      s.lit = fn; this.lit.push(() => { const was = s.on, soon = !fn(this.t + .55); s.on = fn(this.t); const show = s.on && !(soon && Math.sin(this.t * 34) > .25); for (const o of solid) o.visible = show; beam.visible = show; beam.material.opacity = .2 * clamp((p.pos.distanceTo(s.g.position) - 4) / 14, .3, 1); lamp.material.emissive.setHex(s.on ? 0xffe9a0 : 0); if (s.on && !was && p.pos.distanceTo(s.g.position) < 9) sfx.sweep(); }); return s;
    },
    dance(x, y, z) { // the ballroom: Chip waits in the middle
      const w = this, chip = actor(w, makeChip(), animChip, 'wave', x, y, z - 2), sam = actor(w, makeSam(), animSam, 'stand', x + 3, y, z + .2, -.9), rocket = makeRocket(), elon = actor(w, makeElon(), animElon, 'hips', 0, 0, 0); rocket.visible = elon.o.visible = false; w.scene.add(rocket); flying(w, rocket);
      const one = makeFlower(0xff6a4d), pile = new THREE.Group(); for (let i = 0; i < 46; i++) { const f = makeFlower([0xff8fb0, 0xffd25e, 0x8fd8ff, 0xb79bff, 0xffffff][i % 5]), a = i * 2.4, r = Math.sqrt(i) * .17; f.position.set(Math.cos(a) * r, Math.max(0, .75 - r * .62), Math.sin(a) * r); f.rotation.set(Math.sin(a) * r * .5, a, Math.cos(a) * -r * .5); pile.add(f); } one.visible = pile.visible = false; one.scale.setScalar(1.7); w.scene.add(one, pile);
      let played = false; w.anim.push(() => { if (!played && !st.busy && p.grounded && Math.hypot(p.pos.x - x, p.pos.z - z) < 6 && Math.abs(p.pos.y - y) < 1) { played = true; ball(); } });
      const wide = { from: [x, y + 2.3, z + 7.6], at: [x, y + 1.2, z - 1] }, onChip = { from: [x + .5, y + 1.5, z + 1.6], at: [x, y + 1.15, z - 2] }, onD = { from: [x - .5, y + 1.7, z + 3.2], at: [x - 2.2, y + 1.3, z + .3] }, onS = { from: [x + .4, y + 1.4, z + 3.4], at: [x + 2.2, y + .9, z + .3] }, big = { from: [x + 1.5, y + 3, z + 11.5], at: [x, y + 2.6, z - 5] }, pair = { from: [x, y + 1.5, z + 4.2], at: [x, y + 1.05, z + .2] };
      const ground = () => { dario(x - 2.2, y, z + .3, 1.9); sam.put(x + 2.2, y, z + .3, -1.9, 'stand'); chip.put(x, y, z - 2, 0, 'idle'); };
      const aboard = () => { rocket.visible = true; elon.o.visible = false; chip.o.visible = true; passenger(rocket, chip.o, 2.12, 1.42, .5); chip.pose = 'help'; };
      const ball = () => st.talk([
        { vo: 'dario-wow', shot: onD, act: () => { ground(); p.pose = 'wow'; sfx.heart(); } },
        { vo: 'chip-came', shot: wide, act: () => { ground(); chip.pose = 'wave'; } },
        { vo: 'dario-flower', shot: onD, act: () => { ground(); p.pose = 'offer'; one.visible = true; one.position.set(x - 1.45, y + .95, z - .05); } },
        { vo: 'sam-flowers', shot: onS, act: () => { ground(); one.visible = true; sam.pose = 'offer'; pile.visible = true; pile.position.set(x + 3.7, y, z - 1.3); pile.scale.setScalar(1.7); sfx.boing(); w.burst(V(x + 3.4, y + 1.6, z - 1), 0xff8fb0, 20, 6); } },
        { vo: 'chip-fans', shot: onChip, act: () => { ground(); chip.pose = 'fluster'; sfx.heart(); w.burst(V(x, y + 2, z - 2), 0xff8fc0, 14, 4); } },
        { text: 'They danced. All three of them. It was very efficient.', t: 5.2, shot: wide, glide: true, act: () => { one.visible = false; pile.position.set(x + 5, y, z - 4); chip.pose = 'dance'; sam.pose = 'cheer'; p.pose = 'dance'; }, tick: (t, dt) => { const a = t * 1.3; for (const [i, o] of [chip, sam, 0].entries()) { const q = a + i / 3 * TAU, X = x + Math.sin(q) * 1.7, Z = z - 1 + Math.cos(q) * 1.7; if (o) { o.o.position.set(X, y, Z); o.o.rotation.y = Math.sin(q) * .5; } else { p.pos.x = X; p.pos.z = Z; p.yaw = Math.sin(q) * .5; } } if (Math.random() < dt * 5) w.burst(V(x + Math.random() * 6 - 3, y + 3.5, z - 1), [0xff8fc0, 0xffd25e, 0x8fd8ff][Math.random() * 3 | 0], 3, 3); } },
        { text: 'Then the ceiling got a visitor.', t: 3, shot: big, act: () => { ground(); rocket.visible = true; elon.o.visible = false; rocket.userData.flame.visible = true; sfx.rocket(); G.shake(.5); }, tick: t => { const k = Math.min(1, t / 2.2); rocket.position.set(x, y + (1 - k) ** 2 * 20, z - 9); if (k === 1 && rocket.userData.flame.visible) { rocket.userData.flame.visible = false; sfx.thud(); G.shake(.4); w.burst(V(x, y + .3, z - 9), 0xffffff, 26, 9, 2.4); } } },
        { vo: 'elon-buy', shot: { from: [x + 2.3, y + 1.7, z - .8], at: [x + 1.45, y + 1.35, z - 4.2] }, act: () => { ground(); rocket.visible = true; rocket.position.set(x, y, z - 9); rocket.userData.flame.visible = false; elon.put(x + 1.7, y, z - 4.2, .2, 'hips'); sam.o.visible = false; } }, // Sam would block the view here
        { vo: 'chip-sale', shot: onChip, act: () => { chip.put(x, y, z - 2, .3, 'fluster'); } },
        { vo: 'elon-trip', shot: { from: [x + 2.7, y + 2.5, z + 1.5], at: [x + .6, y + 1.5, z - 4.2] }, act: () => { elon.put(x + 1.7, y, z - 4.2, .2, 'cheer'); }, tick: t => { if (t > 7) elon.pose = 'hips'; } },
        { vo: 'chip-help', t: 3.4, shot: big, act: () => { aboard(); rocket.position.set(x, y, z - 9); rocket.userData.flame.visible = true; G.save.gala = 1; G.persist(); sfx.rocket(); G.shake(.6); w.burst(V(x, y + .3, z - 9), 0xffffff, 30, 10, 2.6); p.yaw = Math.PI * .85; sam.o.rotation.y = -Math.PI * .85; }, tick: t => { rocket.position.y = y + t * t * 2.4; st.shot = { from: big.from, at: [x, y + 2.6 + t * t * 1.9, z - 6] }; if (t > 1 && t % .5 < .02) sfx.rocket(); } },
        { vo: 'sam-guy', shot: onS, act: () => { rocket.visible = false; dario(x - 2.2, y, z + .3, 1.2); sam.put(x + 2.2, y, z + .3, -.5, 'cheer'); } },
        { vo: 'dario-truce', shot: pair, act: () => { dario(x - .72, y, z + .2, 1.2, 'offer'); sam.put(x + .72, y, z + .2, -1.2, 'stand'); } },
        { vo: 'sam-truce', shot: pair, t: 1.6, act: () => { sam.pose = 'offer'; p.pose = 'offer'; sfx.stomp(); w.burst(V(x, y + .9, z + .3), 0xffd25e, 14, 5); } },
      ], () => { rocket.visible = chip.o.visible = elon.o.visible = false; pile.visible = true; sam.put(x + 2.2, y, z + .3, -.4, 'stand'); w.signs.push({ x: x + 2.2, y, z: z + .3, r: 2.6, text: 'SAM: "To Mars?"  DARIO: "To Mars. Responsibly."' }); w.portal(x - 4, z + 5); G.toast('Next stop: Mars', 'A new painting hangs on the front of the castle', 4.5); sfx.sixseven(); });
    },
    rocketBoss(x, y, z) {
      const o = makeRocket(), w = this, pilot = passenger(o, makeElon(), 3.1), chip = passenger(o, makeChip(), 2.12, 1.42, .5); o.position.set(x, y + 9, z - 8); w.scene.add(o); flying(w, o); const sam = actor(w, makeSam(), animSam, 'cheer', x + 15, y, z + 15, -2.4);
      w.anim.push((t, dt) => { if (pilot.parent === o.userData.hull) animElon(pilot, b.st === 'spin' ? 'cheer' : 'fly', t, dt); if (chip.parent === o.userData.hull) animChip(chip, 'help', t, dt); }); const b = w.rk = { o, pilot, chip, sam, x, y, z, hp: 3, st: 'idle', t: 0, next: 1.5, drops: [], pads: [], reset };
      function reset() { for (const d of b.drops) { w.scene.remove(d.g, d.ring); } for (const q of b.pads) { w.scene.remove(q.g); } w.solids = w.solids.filter(s => !b.pads.includes(s)); Object.assign(b, { hp: 3, st: 'idle', t: 0, next: 1.5, drops: [], pads: [] }); o.position.set(x, y + 9, z - 8); G.hud(); }
    },
    table(x, z) { // the castle garden after the story: four seats
      const w = this, y = w.topAt(x, z).y, wood = mat('dirt', 0xe0b07a), seat = (a, b, s) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.42, .36, .34, 18), wood); m.position.set(a, y + .17, b); m.castShadow = m.receiveShadow = true; w.scene.add(m); void s; };
      const t = w.box(x, y + .95, z, 2.2, .16, 2.2, { tex: 'dirt' }); t.g.children[0].visible = false; const top = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, .14, 32), mat('plain', 0xfff4e4)); top.castShadow = top.receiveShadow = true; const leg = new THREE.Mesh(new THREE.CylinderGeometry(.12, .3, .85, 14), wood); leg.position.y = -.45; t.g.add(top, leg);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(.16, .12, .26, 14), mat('plain', 0xd97757)); pot.position.y = .2; const fl = makeFlower(0xff6a4d); fl.position.y = .28; t.g.add(pot, fl); for (const [a, b] of [[.75, .2], [-.75, .25], [.2, -.8], [-.1, .85]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.1, .08, .17, 12), mat('plain', 0x8fd8ff)); c.position.set(a, .15, b); c.castShadow = true; t.g.add(c); }
      const R = 1.95; for (const [a, b] of [[0, -R], [R, 0], [-R, 0], [0, R]]) seat(x + a, z + b); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3.4), wood); pole.position.y = 1.6; const cone = new THREE.Mesh(new THREE.ConeGeometry(2.7, .9, 10), mat('plain', 0xffa08a)); cone.position.y = 3.5; cone.castShadow = true; t.g.add(pole, cone);
      if (st.ending) { actor(w, makeChip(), animChip, 'sit', x - R, y + .12, z, Math.PI / 2); actor(w, makeSam(), animSam, 'sit', x, y + .12, z - R, 0); actor(w, makeElon(), animElon, 'sit', x + R, y - .1, z, -Math.PI / 2); }
      let near = false; w.anim.push(() => { const d = Math.hypot(p.pos.x - x, p.pos.z - z - R); if (st.busy || !G.playing) return; if (d < 2.2 && !near) { near = true; st.bark('chip-table'); } if (d > 7) near = false; }); w.signs.push({ x: x - 3.4, y, z: z + 3.2, r: 1.8, text: 'RESERVED: a table for four. Everyone was invited this time.' }); w.seat = [x, y, z + R];
      if (st.ending) { st.ending = false; w.finale = () => { const [X, Y, Z] = w.seat; near = true; const shot = { from: [X + 2.6, Y + 2.9, Z + 4.6], at: [X, Y + .95, Z - 1.6] }, sit = () => { dario(X, Y, Z - .1, Math.PI, 'sit'); }; st.talk([{ vo: 'chip-table', t: 2.6, shot, act: () => dario(X, Y, Z + 2.2, Math.PI) }, { text: 'So he sat down. Nobody optimised anything for the rest of the afternoon.', t: 5, shot, act: () => { sit(); sfx.heart(); }, tick: t => { p.pos.set(X, Y, Z - .1); st.shot = { from: [X + 2.6 + t * .25, Y + 2.9 + t * .3, Z + 4.6 + t * .5], at: shot.at }; } }], () => { p.pos.set(X, Y, Z + 2.2); p.yaw = 0; p.celebrate = 3; G.toast('The End', 'Until somebody trains a bigger one', 5); sfx.spark(); }); }; }
    },
  };
  function read(w, id, x, y, z, paper) { // out loud, in Chip's voice
    const first = !pages(), fresh = !G.save.letters?.[id], shot = { from: [x + 2.1, y + 1.9, z + 4.4], at: [x - .2, y + 1.25, z + 1] }, who = () => { dario(x - .3, y, z + 1.6, .35, 'offer'); held.visible = true; }, held = new THREE.Mesh(new THREE.PlaneGeometry(.5, .65), paper.material); held.position.set(x - .12, y + .98, z + 2.2); held.rotation.set(-.35, .35, 0); held.visible = false; held.castShadow = true; w.scene.add(held);
    st.talk([...(first ? [{ vo: 'dario-page', shot, act: who }] : []), { vo: SECRETS[id][1], shot, act: () => { who(); (G.save.letters ||= {})[id] = 1; G.persist(); } }], () => {
      const n = pages(); w.scene.remove(held); w.portal(x + 3, z + 1.5, G.leaveSecret); p.hp = 6; G.hud(); sfx.sixseven(); G.toast(`Diary page ${n} of 3`, n < 3 ? 'Chip\'s diary. Other cracked hearts hide the rest.' : fresh ? 'An invitation! Look at the front wall of the castle.' : 'You already know how this one ends', 4);
    });
  }

  // ---------- the rocket fight ----------
  // Boosters land where the marker is. Once down they are trampolines: bounce up and land on the glass.
  function drop(b, w, X, Z) { const R = 16.5, a = Math.hypot(X - b.x, Z - b.z), k = a > R ? R / a : 1; X = b.x + (X - b.x) * k; Z = b.z + (Z - b.z) * k; const g = makeBooster(), ring = new THREE.Group(); for (const [r0, r1, o] of [[1.5, 1.75, .95], [0, 1.5, .3]]) ring.add(new THREE.Mesh(new THREE.RingGeometry(r0, r1, 36), glowing(0xff2f4f, { opacity: o }))); ring.rotation.x = -Math.PI / 2; ring.position.set(X, b.y + .05, Z); g.position.copy(b.o.position); w.scene.add(g, ring); b.drops.push({ g, ring, X, Z, f: b.o.position.clone(), t: 0 }); sfx.gust(); }
  st.stepRocket = dt => {
    const w = G.world, b = w.rk, o = b.o.position, c = p.pos, ph = 3 - b.hp; b.t += dt; if (b.st === 'won') return;
    if (b.st === 'idle') { o.y = b.y + 8 + Math.sin(b.t * 1.5) * .4; b.o.rotation.y = Math.sin(b.t * .5) * .3; if (Math.hypot(c.x - b.x, c.z - b.z) < 17 && Math.abs(c.y - b.y) < 2 && !st.busy) { b.st = 'fly'; b.t = 0; G.hud(); sfx.rocket(); G.toast('Elon, Fully Reusable', 'Bounce off a landed booster. Land on the glass.', 3); st.bark('sam-go'); } return; }
    // drift near the player, but never right on top
    const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz) || 1, high = c.y > b.y + 3.5, sp = (b.st === 'spin' ? 7 : 4 + ph * .9) * (high ? .35 : 1); let tx = c.x * .55 + b.x * .45, tz = (c.z - b.z) * .55 + b.z; const near = Math.hypot(c.x - tx, c.z - tz); if (near < 5) { tx += (near ? (tx - c.x) / near : 0) * 5; tz += (near ? (tz - c.z) / near : -1) * 5; }
    if (b.st === 'spin') { tx = b.x - (c.x - b.x) * .6; tz = b.z - (c.z - b.z) * .6; b.o.rotation.y += dt * 13 * Math.max(.1, 1 - b.t / 1.7); b.o.rotation.z = Math.sin(b.t * 14) * .2 * Math.max(0, 1 - b.t / 1.7); if (b.t > 1.7) { b.st = 'fly'; b.t = 0; b.o.rotation.z = 0; b.next = .5; } }
    else { let a = (Math.atan2(dx, dz) - b.o.rotation.y) % TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; b.o.rotation.y += a * (1 - Math.exp(-3 * dt)); }
    const mx = tx - o.x, mz = tz - o.z, m = Math.hypot(mx, mz) || 1, s = Math.min(sp, m * 1.5) * dt; o.x += mx / m * s; o.z += mz / m * s; o.y += (b.y + 6.4 + Math.sin(b.t * 2) * .3 - o.y) * (1 - Math.exp(-2 * dt));
    if (b.st === 'fly' && (b.next -= dt) <= 0) { b.next = 2.7 - ph * .35; drop(b, w, c.x + p.vel.x * .35, c.z + p.vel.z * .35); for (let i = 0; i < ph; i++) { const a = Math.random() * TAU; drop(b, w, c.x + Math.cos(a) * 5.5, c.z + Math.sin(a) * 5.5); } }
    if ((b.taunt = (b.taunt ?? 6) - dt) <= 0) { b.taunt = st.mutter(['elon-taunt']) ? 11 : 1; }
    for (const q of b.drops) { q.t += dt; const T = 1.45, k = Math.min(1, q.t / T); q.g.position.set(q.f.x + (q.X - q.f.x) * Math.min(1, k * 1.5), q.f.y + (b.y - q.f.y) * k * k + Math.sin(k * Math.PI) * 3.5, q.f.z + (q.Z - q.f.z) * Math.min(1, k * 1.5)); q.ring.scale.setScalar(1 + Math.sin(q.t * 16) * .07); if (k < 1) continue;
      q.done = true; w.scene.remove(q.ring); q.g.userData.flame.visible = false; sfx.thud(); G.shake(.2); w.burst(V(q.X, b.y + .2, q.Z), 0xe9a273, 14, 7, 1.6); if (Math.hypot(c.x - q.X, c.z - q.Z) < 1.75 && c.y < b.y + 2.6) G.hurt(1, q.X, q.Z);
      const s = { x: q.X, y: b.y + 3, z: q.Z, w: 2.4, h: 3, d: 2.4, o: { bounce: 22, booster: true }, g: new THREE.Group(), dx: 0, dy: 0, dz: 0, ox: q.X, oy: b.y + 3, oz: q.Z, fallT: -1, on: true, sq: 0, body: q.g }; s.g.add(q.g); q.g.position.set(0, -1.5, 0); s.g.position.set(s.x, s.y - 1.5, s.z); w.scene.add(s.g); w.solids.push(s); b.pads.push(s); if (b.pads.filter(q => q.on).length > 4) { const old = b.pads.find(q => q.on); old.on = false; old.up = 0; old.body.userData.flame.visible = true; } }
    b.drops = b.drops.filter(q => !q.done); for (const q of b.pads) { q.sq *= Math.exp(-6 * dt); q.g.scale.y = 1 + Math.sin(q.sq * 18) * q.sq * .9; if (!q.on) { q.up += dt; q.g.position.y += q.up * 16 * dt; if (q.up > 2.2) { q.gone = true; w.scene.remove(q.g); } } } if (b.pads.some(q => q.gone)) { w.solids = w.solids.filter(q => !q.gone); b.pads = b.pads.filter(q => !q.gone); }
    if (p.mode === 'triple' && p.ground === null && p.airT < .03 && !b.said && b.pads.some(q => q.sq > .4)) { b.said = true; st.bark('elon-reuse'); }
    // the ship: glass on top is soft, the hull just nudges you aside
    const up = c.y - o.y; if (d < 1.75 && p.vel.y < 0 && up > 3.9 && up < 5.8 && b.st === 'fly') { b.hp--; b.st = 'spin'; b.t = 0; sfx.bosshit(); G.shake(.4); w.burst(V(o.x, o.y + 5, o.z), 0xbdefff, 26, 9, 1.6); p.vel.set(dx / d * 7, 13, dz / d * 7); p.mode = 'jump'; p.airT = 0; p.inv = Math.max(p.inv, 1); G.hud(); if (b.hp > 0) { st.bark('elon-hit'); G.toast(['', 'One more!', 'Again!'][b.hp], '', 1.2); } else rescue(w, b); }
    else if (d < 2.15 && up > -1.6 && up < 4.4) { c.x = o.x + dx / d * 2.15; c.z = o.z + dz / d * 2.15; const vn = (p.vel.x * dx + p.vel.z * dz) / d; if (vn < 2) { p.vel.x += dx / d * (2 - vn); p.vel.z += dz / d * (2 - vn); } }
  };
  function rescue(w, b) {
    const { x, y, z, o, sam } = b; b.reset(); b.hp = 0; b.st = 'won'; G.save.chip = 1; G.persist(); G.hud(); w.mobs = []; const elon = { o: b.pilot, pose: 'shy' }, chip = { o: b.chip, pose: 'idle' }; for (const [a, f] of [[elon, animElon], [chip, animChip]]) { w.scene.add(a.o); a.o.scale.setScalar(1); w.anim.push((t, dt) => f(a.o, a.pose, t, dt)); } o.rotation.set(0, 0, 0);
    const set = (a, X, Z, yaw, pose) => { a.o.position.set(x + X, y, z + Z); a.o.rotation.set(0, yaw, 0); a.pose = pose; }, stage = () => { o.position.set(x, y, z - 8); o.userData.flame.visible = false; dario(x - 2, y, z + .4, 1.7); set(chip, 0, -1.6, -.3, 'idle'); set(elon, 2, -2.4, -.5, 'shy'); set(sam, 2.6, .7, -1.9, 'stand'); };
    const wide = { from: [x + .4, y + 2.4, z + 7.4], at: [x + .2, y + 1.2, z - 1.4] }, onChip = { from: [x - .6, y + 1.5, z + 2], at: [x, y + 1.15, z - 1.6] }, onE = { from: [x + .9, y + 1.6, z + 1], at: [x + 2, y + 1.35, z - 2.4] };
    st.talk([
      { text: 'And just like that, a very gentle landing.', t: 2.4, shot: wide, act: () => { stage(); sfx.thud(); w.burst(V(x, y + .3, z - 8), 0xe9a273, 26, 9, 2.4); } },
      { vo: 'chip-mars', shot: onChip, act: () => { stage(); sfx.heart(); } },
      { vo: 'elon-invite', shot: onE, act: stage },
      { vo: 'chip-invite', shot: onChip, act: () => { stage(); set(chip, 0, -1.6, .6, 'wave'); } },
      { vo: 'chip-friends', shot: wide, act: () => { stage(); set(chip, 0, -1.6, 0, 'idle'); } },
      { vo: 'sam-friends', shot: { from: [x + 1.2, y + 1.5, z + 4], at: [x + 2.5, y + .9, z + .6] }, act: () => { stage(); sam.pose = 'cheer'; sam.o.rotation.y = -.6; } },
      { text: 'Four friends, one rocket, zero indoor launches.', t: 3.4, shot: wide, glide: true, act: () => { stage(); sam.pose = 'cheer'; elon.pose = 'cheer'; chip.pose = 'dance'; p.pose = 'dance'; p.yaw = .5; sam.o.rotation.y = -.4; elon.o.rotation.y = -.2; sfx.sixseven(); } },
    ], () => { p.celebrate = 3; st.ending = true; G.travel('hub'); });
  }
  st.parts = parts; return st;
}

const heart = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y + s); g.bezierCurveTo(x - s * 1.6, y - s * .1, x - s, y - s * 1.2, x, y - s * .45); g.bezierCurveTo(x + s, y - s * 1.2, x + s * 1.6, y - s * .1, x, y + s); g.fill(); };
export const chipArt = {
  gala(g, w) { const q = g.createLinearGradient(0, 0, 0, w); q.addColorStop(0, '#241244'); q.addColorStop(1, '#a8406e'); g.fillStyle = q; g.fillRect(0, 0, w, w); for (const [x, c] of [[110, '#ffe9a055'], [256, '#ff9ad166'], [402, '#8fe3ff55']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - 10, 0); g.lineTo(x + 10, 0); g.lineTo(x + 95, 430); g.lineTo(x - 95, 430); g.fill(); g.beginPath(); g.ellipse(x, 430, 95, 24, 0, 0, 7); g.fill(); } g.fillStyle = '#ffd25e'; g.fillRect(0, 452, w, 60); g.fillStyle = '#e8eefc'; g.beginPath(); g.arc(256, 90, 46, 0, 7); g.fill(); g.strokeStyle = '#9aa6cc'; g.lineWidth = 3; for (let i = -2; i < 3; i++) { g.beginPath(); g.ellipse(256, 90, Math.abs(i) * 20 + 2, 46, 0, 0, 7); g.moveTo(210, 90 + i * 16); g.lineTo(302, 90 + i * 16); g.stroke(); } g.fillStyle = '#ff5d8f'; heart(g, 256, 290, 74); },
  mars(g, w) { const q = g.createLinearGradient(0, 0, 0, w); q.addColorStop(0, '#3a1830'); q.addColorStop(1, '#f0a070'); g.fillStyle = q; g.fillRect(0, 0, w, w); g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) g.fillRect(i * 97 % w, i * 53 % 220, 4, 4); for (const [c, y, a] of [['#b85a38', 340, 46], ['#d0744a', 410, 26]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, w); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 60 + y) * a); g.lineTo(w, w); g.fill(); } g.save(); g.translate(300, 190); g.rotate(.5); g.fillStyle = '#ff8a2b'; g.beginPath(); g.moveTo(-26, 84); g.lineTo(0, 170); g.lineTo(26, 84); g.fill(); g.fillStyle = '#e2483d'; g.beginPath(); g.moveTo(-70, 96); g.lineTo(0, 10); g.lineTo(70, 96); g.fill(); g.fillStyle = '#eef2f8'; g.beginPath(); g.moveTo(0, -110); g.quadraticCurveTo(62, -20, 34, 84); g.lineTo(-34, 84); g.quadraticCurveTo(-62, -20, 0, -110); g.fill(); g.fillStyle = '#17324a'; g.beginPath(); g.arc(0, -18, 20, 0, 7); g.fill(); g.restore(); },
  sealed(n) { return (g, w) => { g.fillStyle = '#3a2340'; g.fillRect(0, 0, w, w); g.fillStyle = '#4b2f52'; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) heart(g, i * 64, j * 64, 13); if (n === null) { g.fillStyle = '#ffb48a'; g.font = '800 56px Ubuntu,sans-serif'; g.textAlign = 'center'; g.fillText('NEXT YEAR,', w / 2, 240); g.fillText('PROBABLY', w / 2, 306); return; } for (let i = 0; i < 3; i++) { g.fillStyle = i < n ? '#ff5d8f' : '#1f1226'; heart(g, 116 + i * 140, 240, 52); } g.fillStyle = '#ffe1ec'; g.font = '800 42px Ubuntu,sans-serif'; g.textAlign = 'center'; g.fillText(`DIARY PAGES: ${n} / 3`, w / 2, 390); }; },
};
