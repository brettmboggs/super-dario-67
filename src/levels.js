// Level layouts. Box coords: x/z = centre, y = TOP surface. Single jump clears ~2.4 up and ~7 across.
import * as THREE from 'three';
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const WORLDS = {
  hills: { name: 'Gradient Descent Hills', sparks: ['Race to the Top', '67 Tokens in the Hills'] },
  foundry: { name: 'The GPU Foundry', sparks: ['Geniuses in the Datacenter', '67 Tokens, Extra Crispy'] },
  clouds: { name: 'Cloud Compute', sparks: ['Scaling the Sky', '67 Tokens in the Cloud'] },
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
      L.sign(5, 38, 'WELCOME!  Move: WASD or left stick. Jump: Space or ✕.  Jump again as you land for a double, then a triple.');
      L.sign(-5, 24, 'Run + crouch (Shift or R2) + jump = LONG JUMP.  Stand still + crouch + jump = BACKFLIP.');
      L.sign(5, 10, 'In the air: crouch = GROUND POUND.  Against a wall: jump = WALL KICK.  Reverse direction + jump = SIDE FLIP.  F, click or □ = PUNCH, or DIVE in the air.');
      L.sign(-5, -6, 'Jump into a painting to enter its world. Each one hides 2 Sparks. 6 Sparks open the big door. The 7th? Well. 6... 7.');
      L.sign(11, -32, 'This painting is still training. Please check back after several billion dollars.');
      L.bounce(30, 12, 0, 30); L.box(26, 12, -2, 5, 1, 5, { tex: 'stone' });
      L.sign(27, -3, 'You found the secret ledge! Reward: this sign. The real treasure was the scaling we did along the way.', 12);
      for (const [x, z] of [[-14, 20], [14, 24], [-24, 30], [25, 34], [-30, 8], [-34, -14], [34, -20], [-12, 46], [13, 48], [-30, -34], [31, -38]]) L.tree(x, z);
    },
  },
  hills: {
    song: 'hills', sky: ['#3f9df0', '#d9f4ff'], spawn: [0, 0, 46], yaw: 0, bound: 68, killY: -30, ground: 'grass',
    height: (x, z) => { const r = Math.hypot(x, z); const m = smooth(19, 34, r); return m * (2.6 * Math.sin(x * .13 + 1) * Math.cos(z * .12) + 1.2 * Math.sin(z * .21 + x * .07)) * (1 - smooth(5, 0, Math.hypot(x, z - 46)) ) + smooth(52, 72, r) * 9; },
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
      L.sign(-34, 28, 'You are in a LOCAL MINIMUM. Cozy, right? That\'s how it gets you.');
      L.sign(-16, 8, 'LEARNING RATE: TOO HIGH.  Step on pad for details.');
      L.portal(0, 52);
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
      L.sign(4, -2, 'THE GPU FOUNDRY.  Floor temperature: yes.');
      L.sign(-5, -29, 'Cooling fans ahead. Jump the blades. OSHA has been notified.');
      L.sign(5, -70, 'A whole country of geniuses lives in this datacenter. Not one of them built a handrail.');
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
      L.sign(4, -3, 'CLOUD COMPUTE.  It\'s just someone else\'s sky.  Bounce on the striped pad to go up.');
      L.sign(26.5, -22, 'PREEMPTIBLE INSTANCES AHEAD.  They will be reclaimed shortly after you stand on them.');
      L.sign(20, -47, 'The white ghosts are HALLUCINATIONS. They look very confident. Jump on them anyway.');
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
};
