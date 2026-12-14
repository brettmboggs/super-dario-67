// Level layouts. Box coords: x/z = centre, y = TOP surface. Single jump clears ~2.4 up and ~7 across.
import * as THREE from 'three';
import { chipMaps } from './maps-chip.js';
import { bigHills, hillsHeight, hillsPaint } from './maps-hills.js';
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// sparks: { the id it is saved under: its name }. `tokens` comes at 67 tokens, `more` at 167. Any two from a world count towards the big door.
export const WORLDS = {
  hills: { name: 'Gradient Descent Hills', hint: 'It got bigger. Five Sparks now. Follow the dirt paths.', sparks: { top: 'Race to the Top', race: 'Outrun Sam', max: 'The Local Maximum', tokens: '67 Tokens in the Hills', more: '167 Tokens in the Hills' } },
  foundry: { name: 'The GPU Foundry', sparks: { top: 'Geniuses in the Datacenter', tokens: '67 Tokens, Extra Crispy' } },
  clouds: { name: 'Cloud Compute', sparks: { top: 'Scaling the Sky', tokens: '67 Tokens in the Cloud' } },
  hype: { name: 'The Hype Cycle', bonus: 'rail', hint: 'Ride the curve. Meet whoever is at the end of it.' }, // opens after the boss; holds no Sparks. bonus: the save entry that marks it finished
  gala: { name: 'Attention Is All You Need', bonus: 'gala', hint: 'Stay in the spotlight. Somebody is waiting at the top.' }, // opens with Chip's 3 diary pages
  mars: { name: 'Mars', bonus: 'chip', hint: 'Lower gravity, higher stakes' }, // opens after the dance
};
export const LEVELS = {
  hub: {
    title: 'Dario\'s Castle', song: 'hub', sky: ['#4aa8f0', '#cdefff'], spawn: [0, 0, 44], yaw: 0, bound: 62, killY: -20, ground: 'grass',
    height: (x, z) => { const r = Math.hypot(x, z - 5); return smooth(46, 66, r) * 7 + (r > 40 ? Math.sin(x * .2) * Math.cos(z * .17) * smooth(40, 50, r) : 0); },
    build(L) {
      const W = (x, y, z, w, h, d, o = {}) => L.box(x, y, z, w, h, d, { tex: 'stone', ...o });
      L.box(0, .12, -20, 34, 1, 40, { tex: 'tile' }); L.box(0, .06, 18, 7, 1, 38, { tex: 'stone', color: 0xe8d6bd });
      // hall walls (open roof so the camera can breathe)
      W(-17, 11, -20, 2, 12, 42); W(17, 11, -20, 2, 12, 42);
      W(-11, 11, 0, 14, 12, 2); W(11, 11, 0, 14, 12, 2); W(0, 13, 0, 9, 5, 2.4, { color: 0xffd9b8 });
      W(-11, 11, -41, 14, 12, 2); W(11, 11, -41, 14, 12, 2); W(0, 13, -41, 9, 5, 2.4, { color: 0xffd9b8 });
      for (let i = -15; i <= 15; i += 3) if (Math.abs(i) > 4) { W(i, 12.2, 0, 1.5, 1.2, 2.2); }
      for (let z = -4; z > -40; z -= 4) { W(-17, 12.2, z, 2.2, 1.2, 2); W(17, 12.2, z, 2.2, 1.2, 2); }
      for (const [x, z] of [[-18, 1], [18, 1], [-18, -42], [18, -42]]) L.tower(x, z, 3.6, 18, 0xd97757);
      for (const z of [-8, -21, -34]) for (const x of [-9, 9]) L.pillar(x, z, .8, 7);
      L.painting('hills', -15.9, 5, -14, Math.PI / 2); L.painting('foundry', 15.9, 5, -14, -Math.PI / 2); L.painting('clouds', -15.9, 5, -28, Math.PI / 2);
      L.painting('soon', 15.9, 5, -28, -Math.PI / 2);
      L.bossDoor(0, 0, -41);
      L.painting('gala', -10.2, 5, 1.4, 0); L.painting('mars', 10.2, 5, 1.4, 0);
      L.sign(5, 38, 'WELCOME!  Move: {WASD or left stick|left thumb}. {Jump: Space or ✕|Look: drag on the right}.  Jump again as you land for a double, then a triple.');
      L.sign(-5, 24, 'Run + crouch{ (Shift or R2)|, then slide to} {+ |}jump = LONG JUMP.  Stand still + crouch + jump = BACKFLIP.');
      L.sign(5, 10, 'In the air: crouch = GROUND POUND.  Against a wall: jump = WALL KICK.  Reverse direction + jump = SIDE FLIP.  {F, click or □ = PUNCH, or DIVE in the air|Punch in the air = DIVE}.');
      L.sign(-5, -6, 'Jump into a painting to enter its world. They hide Sparks. 2 from each world open the big door. The 7th? Well. 6... 7.');
      L.sign(11, -32, L.trained ? 'Training complete! It has learned everything there is to know about hype. Jump in.' : 'This painting is still training. It finishes once the paperclip is dealt with, or after several billion dollars.');
      if (L.hasRail) { L.rail(5.6, 0, 32); L.sign(7.5, 33, 'HANDRAIL (1).  Load-bearing emotionally. Please do not lean.'); }
      L.chipSigns();
      L.bounce(30, 12, 0, 30); L.box(26, 12, -2, 5, 1, 5, { tex: 'stone' });
      L.sign(27, -3, 'You found the secret ledge! Reward: this sign. The real treasure was the scaling we did along the way.', 12);
      for (const [x, z] of [[-14, 20], [14, 24], [-24, 30], [25, 34], [-30, 8], [-34, -14], [34, -20], [-12, 46], [13, 48], [-30, -34], [31, -38]]) L.tree(x, z);
    },
  },
  hills: {
    song: 'hills', sky: ['#3f9df0', '#d9f4ff'], spawn: [0, 0, 46], yaw: 0, bound: 168, killY: -30, ground: 'grass', size: 400, seg: 240, fog: [110, 320], paint: hillsPaint,
    height: hillsHeight,
    build(L) {
      const T = { tex: 'dirt', cap: 'grass' };
      L.box(0, 4, 0, 28, 9, 28, T); L.box(0, 8, 0, 20, 4, 20, T); L.box(0, 12, 0, 12, 4, 12, T); L.box(0, 16, 0, 5, 4, 5, { tex: 'stone' });
      L.box(0, 2, 16.5, 6, 7, 5, T); L.box(12, 6, 0, 4, 2, 5, T); L.box(0, 10, -8, 5, 2, 4, T); L.box(-4.25, 14, 0, 3.5, 2, 4, T);
      L.spark(0, 17.6, 0);
      L.sqRing(0, 0, 12, 16); L.sqRing(0, 0, 8, 12); L.sqRing(0, 0, 4.4, 8);
      for (const [x, z] of [[-34, 22], [36, 18], [30, -32], [-32, -30]]) L.ring(x, z, 4, 8);
      L.bounce(-20, 4, null, 31); L.ringAt(-20, 13, 4, 2.6, 8);
      for (const [x, z] of [[-34, 22], [36, 18], [30, -32], [-32, -30], [12, 32], [-10, 34], [0, -40]]) L.bug(x, z, 6);
      L.bug(12, -10, 2); L.bug(-8, -8, 1.5);
      L.sam(-20, 20, 7); L.sam(24, 24, 7); L.sam(16, -27, 7);
      for (const [x, z] of [[-22, 38], [22, 42], [44, 2], [-46, 4], [18, -44], [-16, -46], [46, -22], [-48, -18], [40, 34], [-40, 38], [-26, -12], [26, 4]]) L.tree(x, z);
      L.sign(4, 41, 'RACE TO THE TOP!  A Spark is waiting on the summit. Technically this is gradient ASCENT. Don\'t tell the hill.');
      L.sign(-7, 29, 'HYPE ZONE.  If his head starts inflating, step aside. Bop him once he runs out of breath.');
      L.sign(-34, 28, 'You are in a LOCAL MINIMUM. Cozy, right? That\'s how it gets you.  The heart sounds hollow. A GROUND POUND might crack it.');
      L.sign(-16, 8, 'LEARNING RATE: TOO HIGH.  Step on pad for details.');
      L.npc('chip', -7, 42, ['chip-yard', 'chip-fans'], 'wave', { yaw: 1, r: 3, bye: ['chip-bye'] });
      L.hatch(-34, 22, 'minimum');
      L.portal(0, 52);
      bigHills(L); L.far(95);
    },
  },
  foundry: {
    song: 'foundry', sky: ['#2b1420', '#b3472a'], spawn: [0, 4, 2], yaw: 0, killY: -20, dim: true,
    build(L) {
      const K = { tex: 'rack', cap: 'metal' };
      L.lava(0, 0, -50, 240);
      L.box(0, 4, 0, 12, 8, 12, K);
      L.box(0, 4, -10, 4, 8, 4, K); L.box(0, 4.6, -17, 4, 8, 4, K); L.box(4, 5.4, -23, 4, 8, 4, K);
      L.box(0, 6, -33, 14, 10, 12, K);
      L.box(0, 6, -45, 4.5, 1, 4, { tex: 'warn', move: t => [Math.sin(t * .9) * 5, 0, 0] });
      L.box(0, 6, -55, 14, 10, 10, K);
      L.box(0, 9.5, -65, 4.5, 1, 4.5, { tex: 'warn', move: t => [0, -Math.cos(t * .8) * 3.7, 0] });
      L.box(0, 13, -75, 14, 17, 14, K);
      L.box(-4, 15, -86, 3.5, 19, 3.5, K); L.box(2, 17, -91, 3.5, 21, 3.5, K); L.box(0, 19, -98, 8, 23, 8, K);
      L.spark(0, 20.6, -98);
      for (const s of [-1, 1]) { L.box(s * 13, 6.4, -33, 4.5, 10, 4.5, K); L.box(s * 20, 7.2, -33, 4, 11, 4, K); L.box(s * 30, 8, -33, 11, 12, 11, K); L.ring(s * 30, -33, 3.8, 12); L.tok(s * 13, -33); L.tok(s * 20, -33); L.bug(s * 30, -33, 3); }
      L.ring(0, 0, 4, 8); for (const [x, z] of [[0, -10], [0, -17], [4, -23], [-4, -86], [2, -91]]) L.tok(x, z);
      L.ring(0, -33, 4, 8); L.ring(0, -55, 3.8, 8); L.ring(0, -75, 4.5, 10); L.ring(0, -98, 3, 8);
      L.spinner(0, 6, -55, 5.5, 1.5); L.spinner(0, 13, -75, 6, -1.8);
      L.bug(3, -33, 3); L.bug(-3, -75, 3);
      for (const [x, z, h] of [[-26, -8, 22], [26, -10, 26], [-24, -60, 30], [25, -62, 24], [-20, -90, 34], [20, -94, 30], [-40, -80, 40], [42, -46, 36], [-46, -30, 30], [0, -122, 44]]) L.box(x, h, z, 8, h + 4, 8, { tex: 'rack' });
      L.npc('chip', 4, 3.4, ['chip-yard', 'chip-fans'], 'wave', { r: 1.2, yaw: 2.6 });
      L.sign(4, -2, 'THE GPU FOUNDRY.  Floor temperature: yes.');
      L.sign(-5, -29, 'Cooling fans ahead. Jump the blades. OSHA has been notified.');
      L.sign(5, -70, 'A whole country of geniuses lives in this datacenter. Not one of them built a handrail.');
      L.hatch(30, -33, 'tower'); L.sign(33.6, -36.6, 'COOLING ACCESS.  Cracked heart, do not ground pound. (It is fine. Everyone does.)');
      L.portal(-4.3, 3.6);
    },
  },
  clouds: {
    song: 'clouds', sky: ['#5a7df0', '#ffe3ee'], spawn: [0, 0, 2], yaw: 0, killY: -22,
    build(L) {
      const C = { tex: 'cloud', fluffy: true }, G = { tex: 'dirt', cap: 'grass' }, F = { tex: 'warn', fall: true };
      L.box(0, 0, 0, 12, 4, 12, G);
      for (const s of [-1, 1]) { L.box(s * 10.5, 1, 0, 4, 1.6, 4, C); L.box(s * 18.5, 2, 0, 7, 3, 7, G); L.ring(s * 18.5, 0, 2.4, 8); L.tok(s * 10.5, 0); L.ghost(s * 18.5, 4, 0); }
      L.bounce(0, -10, .5, 25, 5); L.box(0, 6, -19, 10, 3, 10, G);
      L.box(11, 6, -19, 4, 1, 4, { tex: 'warn', move: t => [Math.sin(t * .9) * 3, 0, 0] });
      L.box(23, 7, -19, 10, 3, 10, G);
      L.box(-9, 7, -19, 4, 1.6, 4, C); L.box(-18, 8, -19, 8, 3, 8, G); L.ring(-18, -19, 2.8, 10); L.tok(-9, -19);
      L.box(23, 7.6, -28, 3.6, .8, 3.6, F); L.box(23, 8.6, -34.5, 3.6, .8, 3.6, F); L.box(23, 9.4, -41, 3.6, .8, 3.6, F);
      L.box(23, 10, -50, 10, 3, 10, G);
      L.bounce(14, -50, 10.5, 25, 4); L.box(4, 17, -50, 10, 3, 10, G);
      L.box(-4, 18.8, -50, 3, 1.4, 3, C); L.box(-9, 20.6, -47, 3, 1.4, 3, C); L.box(-16, 22.4, -50, 8, 3, 8, G);
      L.spark(-16, 24, -50);
      L.ring(0, 0, 4, 8); L.ring(0, -19, 3.4, 8); L.ring(23, -19, 3.4, 8); L.ring(23, -50, 3.4, 8); L.ring(4, -50, 3.4, 8); L.ring(-16, -50, 2.8, 6);
      for (const z of [-28, -34.5, -41]) L.tok(23, z); L.tok(-4, -50); L.tok(-9, -47);
      for (const y of [3, 5, 7]) { L.token(0, y, -10); L.token(14, y + 10, -50); }
      L.spinner(4, 17, -50, 4.2, 1.5); L.ghost(23, 9, -19); L.ghost(23, 12, -50); L.ghost(0, 8, -19);
      for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 45 + (i * 37 % 50); L.puff(Math.cos(a) * r, -14 + (i * 13 % 42), -25 + Math.sin(a) * r, 3 + i % 4); }
      L.npc('elon', 4, 3.4, ['elon-yard-2', 'elon-yard-3', 'elon-yard-5', 'elon-trip'], 'hips', { r: 1.2, yaw: 2.6 });
      L.sign(4, -3, 'CLOUD COMPUTE.  It\'s just someone else\'s sky.  Bounce on the striped pad to go up.');
      L.sign(26.5, -22, 'PREEMPTIBLE INSTANCES AHEAD.  They will be reclaimed shortly after you stand on them.');
      L.sign(20, -47, 'The white ghosts are HALLUCINATIONS. They look very confident. Jump on them anyway.');
      L.hatch(18.5, 0, 'storage'); L.sign(20.9, -2.5, 'COLD STORAGE BELOW.  For hearts that are cracked, and data nobody has opened since 2019. Ground pound to enter.');
      L.portal(-4.3, 3.6);
    },
  },
  // The path IS the hype curve: up the bubbles, over the peak, down into the trough, slowly back up to the plateau.
  hype: {
    song: 'hype', sky: ['#159c9c', '#fff0c8'], spawn: [0, 0, 2], yaw: 0, killY: -26,
    build(L) {
      const G = { tex: 'dirt', cap: 'grass' }, S = { tex: 'stone' }, D = { tex: 'stone', color: 0x8f93a8 };
      // 1: trigger
      L.box(0, 0, 0, 12, 4, 12, G); L.ring(0, 0, 4, 8); L.box(0, 1, -9.5, 4, 2, 4, G); L.tok(0, -9.5);
      L.bubble(0, 1.6, -16, 5.5); L.box(0, 7, -24, 8, 3, 6, G); L.sqRing(0, -24, 2.2, 8);
      // 2: inflated expectations
      L.bubble(5, 7.6, -31, 5.4); L.bubble(-2, 12.6, -36.5, 5.6);
      for (const [x, y, z] of [[0, 4.5, -16], [0, 7.5, -16], [5, 10.5, -31], [5, 13.5, -31], [-2, 15.5, -36.5], [-2, 18.5, -36.5]]) L.token(x, y, z);
      L.box(0, 18, -52, 22, 3, 20, { tex: 'tile', cap: 'grass' }); L.ring(0, -52, 7, 12); L.ring(0, -52, 2.5, 6); L.sam(-5.5, -54, 4); L.sam(5.5, -54, 4); L.check(0, -44.5);
      // 3: the drop, and the trough
      for (let i = 0; i < 6; i++) L.token(0, 18.2 - i * i * .62, -63.5 - i * 1.5);
      L.box(0, -4, -80, 20, 4, 26, D); L.ring(0, -80, 6, 10); L.ghost(-5, -2.2, -86); L.ghost(5, -2.2, -78); L.check(-3, -74);
      for (const [x, z, c] of [[-8, -70, 0xd86a7a], [8, -73, 0x6ab0c8], [-8, -84, 0xd9b25a], [8.2, -88, 0x9a86d0]]) L.flat(x, z, c);
      // 4: enlightenment. Each lamp lights when you reach it.
      const lamps = [L.box(0, -2.6, -98, 5, 5, 5, S), L.box(3, -1.2, -105.5, 4, 5, 4, S), L.box(0, .2, -113, 4, 1, 4, { tex: 'warn', move: t => [Math.sin(t * .8) * 3, 0, 0] }), L.box(-3, 1.6, -120.5, 4, 5, 4, S), L.box(0, 3, -127.5, 5, 5, 5, S)];
      for (const b of lamps) { L.lamp(b); if (!b.o.move) L.tok(b.x, b.z); }
      // 5: the plateau
      L.box(0, 4.4, -147, 32, 5, 32, { tex: 'tile' }); L.sqRing(0, -147, 14, 16); L.check(0, -133.5); L.bigSam(0, -152);
      L.curve([[-34, -2, 6], [-34, 1, -12], [-34, 14, -36], [-34, 25, -52], [-34, 12, -66], [-34, -2, -80], [-34, 0, -98], [-34, 6, -122], [-34, 9, -147], [-34, 9.5, -170]]);
      L.mood(z => smooth(-64, -72, z) * smooth(-112, -94, z));
      for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 50 + (i * 37 % 46); L.puff(Math.cos(a) * r, -18 + (i * 13 % 40), -75 + Math.sin(a) * r * 1.6, 3 + i % 4); }
      L.npc('elon', 4, 3.4, ['elon-yard-2', 'elon-yard-4', 'elon-yard-5', 'elon-buy'], 'hips', { r: 1.2, yaw: 2.6 });
      L.sign(4, -3, 'THE HYPE CYCLE.  Bubbles rise while you stand on them. They pop when they get carried away. Jump off before that, or enjoy the bounce.');
      L.sign(3, -23, 'You have raised a Series A! Nobody has asked what it does yet.');
      L.sign(7, -45, 'PEAK OF INFLATED EXPECTATIONS.  Lovely view. The only way forward is off the edge. Don\'t worry, the ground is very disappointing.');
      L.sign(4, -71, 'TROUGH OF DISILLUSIONMENT.  Everyone left. Help yourself to the balloons.');
      L.sign(-5, -90, 'SLOPE OF ENLIGHTENMENT.  No bubbles here. Just regular steps that stay where you put them.');
      L.sign(5, -133.5, 'PLATEAU OF PRODUCTIVITY.  Population: one very enthusiastic man and a lot of helium.');
      L.portal(-4.3, 3.6);
    },
  },
  boss: {
    title: 'The Paperclip Maximizer', song: 'boss', sky: ['#1b1440', '#d85a6a'], spawn: [0, 0, 17], yaw: 0, killY: -20, dim: true,
    build(L) {
      L.box(0, 0, 0, 46, 5, 46, { tex: 'tile' });
      for (const [x, z] of [[-21, -21], [21, -21], [-21, 21], [21, 21]]) L.pillar(x, z, 1.3, 9);
      for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 50 + (i * 31 % 40); L.puff(Math.cos(a) * r, -18 + (i * 13 % 20), Math.sin(a) * r, 5 + i % 4); }
      L.boss();
    },
  },
  ...chipMaps, // src/maps-chip.js
};
