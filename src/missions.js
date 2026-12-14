// Pieces for big worlds: the foot race, groves of trees, water. main.js adds these to World.
import * as THREE from 'three';
import { mat } from './tex.js';
import { sfx } from './audio.js';
import { makeSam, animSam } from './sam.js';
import { makeRocket } from './cast.js';
const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z);
const RACE = { run: 10, go: 4, puff: 1, off: 90 }; // Sam: speed, seconds of running, seconds out of breath. off: give up on you after this long
const secs = t => t.toFixed(1) + ' s';

export function makeMissions(G) { // G: player, cam, toast, getSpark, persist, mutter, and getters for save and playing
  const p = G.player;
  return {
    grove(spots) { // a lot of trees, drawn together so they stay cheap
      const leaf = new THREE.SphereGeometry(1, 10, 7), trunk = new THREE.BoxGeometry(.8, 4, .8), m = new THREE.Matrix4(), q = new THREE.Quaternion(), all = [[trunk, mat('dirt', 0xb98a66), [[0, 0, 0, 1, 1, 1]]], [leaf, mat('plain', 0x3fa345), [[0, 2.6, 0, 2, 1.7, 2], [0, 4.4, 0, 1.1, 1.1, 1.1]]], [leaf, mat('plain', 0x55bd55), [[.9, 3.5, .3, 1.3, 1.3, 1.3], [-.8, 3.4, -.4, 1.4, 1.4, 1.4]]]];
      const at = spots.map(([x, z], i) => { const y = this.topAt(x, z).y; this.solids.push({ x, y: y + 3, z, w: .8, h: 4, d: .8, o: {}, g: new THREE.Group(), dx: 0, dy: 0, dz: 0, ox: x, oy: y + 3, oz: z, fallT: -1, on: true }); return [x, y + 1, z, .85 + (i * 37 % 50) / 100]; });
      for (const [g, material, bits] of all) { const o = new THREE.InstancedMesh(g, material, at.length * bits.length); let n = 0; for (const [x, y, z, k] of at) for (const [a, b, c, u, v, w] of bits) { const s = g === leaf ? k : 1; o.setMatrixAt(n++, m.compose(V(x + a * s, y + b * (s * .5 + .5), z + c * s), q, V(u * s, v * s, w * s))); } o.castShadow = o.receiveShadow = true; this.scene.add(o); }
    },
    water(x, z, r, y) { // falling in costs time, not health
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshLambertMaterial({ color: 0x2f8fd8, transparent: true, opacity: .78, emissive: 0x0d3c66 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); this.scene.add(m); const rings = [0, 1, 2].map(i => { const o = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .3, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set(x, y + .04, z); this.scene.add(o); return [o, i / 3]; });
      this.anim.push(t => { m.position.y = y + Math.sin(t * 1.3) * .05; for (const [o, k] of rings) { const u = (t * .07 + k) % 1; o.scale.setScalar(5 + u * (r - 6)); o.material.opacity = .32 * Math.sin(u * Math.PI); } });
      this.pools.push({ x, z, r, y });
    },
    parked(x, z) { // Elon's rocket, with its engine off
      const y = this.topAt(x, z).y, o = makeRocket(); o.userData.flame.visible = false; o.scale.setScalar(1.8); o.position.set(x, y + .9, z); o.rotation.y = .6; this.scene.add(o); const b = this.box(x, y + 8, z, 4.6, 8, 4.6); b.g.visible = false; // stand on the glass
    },
    far(reach) { // big worlds: do not draw small things that are too far away to see
      this.reach = reach; const hide = () => { for (const t of this.tokens) if (!t.got) t.g.visible = t.g.position.distanceToSquared(p.pos) < reach * reach; for (const m of this.mobs) if (!m.dead) m.g.visible = m.g.position.distanceToSquared(p.pos) < reach * reach; }; let wait = 0; this.anim.push((t, dt) => { if ((wait -= dt) < 0) { wait = .25; hide(); } });
    },
    race(track, o = {}) { // stand on the pad to race Sam round the gates. First win gives the `race` Spark, later ones a best time
      const n = track.length, pt = i => track[(i + n) % n], [X, Z] = pt(0), way = i => { const a = pt(i - 1), b = pt(i + 1); return Math.atan2(b[0] - a[0], b[1] - a[1]); }, sx = X - Math.sin(way(0)) * 4, sz = Z - Math.cos(way(0)) * 4;
      const py = this.topAt(sx, sz).y, pad = this.box(sx, py + .2, sz, 3.6, 1, 3.6, { tex: 'tile' }), gates = track.map(([x, z], i) => {
        const y = this.topAt(x, z).y, g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: i ? 0xd9a066 : 0xf4efe2 }); g.position.set(x, y, z); g.rotation.y = way(i); for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.2, .26, 5.4, 10), m); post.position.set(s * 4.4, 2.2, 0); post.castShadow = true; g.add(post); } const bar = new THREE.Mesh(new THREE.BoxGeometry(9.4, .9, .3), i ? m : mat('tile')); bar.position.y = 4.8; bar.castShadow = true; g.add(bar);
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(.7, 1.5, 4), new THREE.MeshBasicMaterial({ color: 0xff6a4d })); arrow.rotation.x = Math.PI; arrow.position.y = 7; arrow.visible = false; g.add(arrow); this.scene.add(g); return { x, z, m, arrow, base: m.color.getHex() };
      });
      const hop = []; for (const i of o.hurdles || []) { const a = pt(i), b = pt(i + 1), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = this.topAt(x, z).y, log = this.box(x, y + .9, z, 2, 1.6, 2, { tex: 'dirt', color: 0xd9a066 }); log.g.visible = false; const turn = Math.atan2(b[0] - a[0], b[1] - a[1]); for (const k of [-1.5, 1.5]) this.box(x + Math.cos(turn) * k * 1.6, y + .9, z - Math.sin(turn) * k * 1.6, 2, 1.6, 2).g.visible = false; const c = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 7.6, 14), mat('dirt', 0xd9a066)); c.rotation.set(0, turn, Math.PI / 2); c.position.set(x, y + .2, z); c.castShadow = c.receiveShadow = true; this.scene.add(c); hop.push([x, z]); }
      const legs = track.map((a, i) => Math.hypot(pt(i + 1)[0] - a[0], pt(i + 1)[1] - a[1])), lap = legs.reduce((a, b) => a + b, 0), sam = makeSam(), home = [X + Math.cos(way(0)) * 2.6, Z - Math.sin(way(0)) * 2.6]; this.scene.add(sam);
      const along = d => { let i = 0; while (i < n - 1 && d > legs[i]) d -= legs[i++]; const a = pt(i), b = pt(i + 1), k = d / legs[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])]; };
      const r = this.rc = { st: 'idle', t: 0, next: 0, d: 0, gates, pad, lap, won: null }, ui = text => { $('race').textContent = text; $('race').style.display = text ? 'block' : 'none'; }; let mood = 'stand', mt = 0, armed = true, chat = 0, beep = 0, quiet = 0;
      const look = i => gates.forEach((g, k) => { const on = k === i; g.arrow.visible = on; g.m.color.setHex(on ? 0xff6a4d : g.base); g.m.emissive.setHex(on ? 0x8a2a12 : 0); }), feel = s => { if (mood !== s) { mood = s; mt = 0; } };
      const stop = () => { r.st = 'done'; r.t = 0; look(-1); ui(''); };
      const start = () => { r.st = 'ready'; r.t = 0; r.d = 0; r.next = 1; beep = 0; armed = false; const a = Math.atan2(pt(1)[0] - sx, pt(1)[1] - sz); p.yaw = a; G.cam.yaw = a + Math.PI; look(1); G.toast('3', 'Through every gate, then back here'); sfx.sign(); };
      this.anim.push((t, dt) => {
        if (!G.playing) return; r.t += dt; mt += dt; const onPad = p.grounded && p.ground === pad;
        if (!onPad) armed = true;
        if (r.st === 'idle') {
          feel('stand'); sam.position.set(home[0], this.topAt(home[0], home[1], py + 3).y, home[1]); const dx = p.pos.x - home[0], dz = p.pos.z - home[1], d = Math.hypot(dx, dz); sam.rotation.y = d < 14 ? Math.atan2(dx, dz) : way(0);
          chat -= dt; if (d < 9 && chat <= 0 && G.mutter(['sam-yard-1', 'sam-spot', 'sam-yard-3'])) chat = 14;
          if (onPad && armed && p.celebrate <= 0) start();
        } else if (r.st === 'ready') {
          p.vel.x = p.vel.z = 0; p.pos.x = sx; p.pos.z = sz; p.stun = .05; feel('hype'); sam.rotation.y = way(0); const k = Math.floor(r.t / .8); if (k > beep) { beep = k; if (k < 3) { G.toast('' + (3 - k)); sfx.sign(); } }
          if (r.t > 2.4) { r.st = 'run'; r.t = 0; G.toast('SCALE!', '', .9); sfx.long(); G.mutter(['sam-charge'], 0); }
        } else if (r.st === 'run') {
          const k = r.t % (RACE.go + RACE.puff), puffed = k > RACE.go; if (!puffed) r.d += RACE.run * dt; if (puffed && mood !== 'puffed') { quiet++; if (quiet % 2) G.mutter(['sam-tired'], 3); } feel(puffed ? 'puffed' : 'dash');
          const [x, z, a] = along(Math.min(r.d, lap)), near = Math.min(...hop.map(h => Math.hypot(h[0] - x, h[1] - z))); sam.position.set(x, this.def.height(x, z) + (near < 3 ? Math.cos(near / 3 * Math.PI / 2) * 1.9 : 0), z); sam.rotation.y = a;
          const g = gates[r.next % n]; g.arrow.position.y = 7 + Math.sin(t * 6) * .35;
          if (Math.hypot(p.pos.x - g.x, p.pos.z - g.z) < 4.8) { r.next++; sfx.lamp(); if (r.next <= n) look(r.next % n); }
          const i = r.next - 1, q = gates[r.next % n], left = Math.hypot(p.pos.x - q.x, p.pos.z - q.z) + legs.slice(r.next).reduce((a, b) => a + b, 0), gap = Math.round(left - (lap - r.d)); ui(`Gate ${Math.min(i, n)} of ${n}  ·  ${secs(r.t)}  ·  ${gap > 1 ? `Sam is ${gap} ahead` : gap < -1 ? `You are ${-gap} ahead` : 'Neck and neck'}`);
          if (r.next > n) { // home first
            const best = G.save.best?.race, time = r.t; r.won = true; stop(); feel('puffed'); if (!best || time < best) { (G.save.best ||= {}).race = +time.toFixed(2); G.persist(); }
            if (!G.save.sparks['hills:race']) G.getSpark('race'); else { p.celebrate = 2; sfx.sixseven(); G.toast('You win again!', best && time >= best ? `${secs(time)}. Your best is ${secs(best)}` : `New best time: ${secs(time)}`); }
            setTimeout(() => G.mutter(['sam-bopped-2'], 0), 2200);
          } else if (r.d >= lap) { r.won = false; stop(); feel('cheer'); G.toast('Sam wins this one', 'Step back on the pad for a rematch'); G.mutter(['sam-gotyou-2'], 0); }
          else if (r.t > RACE.off || Math.hypot(p.pos.x - X, p.pos.z - Z) > 110) { stop(); G.toast('Race called off'); }
        } else if (r.t > 4.5) r.st = 'idle';
        animSam(sam, mood, mt, dt);
      });
      r.sam = sam; return r;
    },
  };
}
