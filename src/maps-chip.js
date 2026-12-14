// Layouts for the Chip story: three secret maps, the gala and Mars. Same coordinates and rules as levels.js; the special pieces (hatch, wind, flap, page) are in chip.js.
const ICE = { tex: 'ice', ice: true }, SNOW = { tex: 'dirt', color: 0xbcd4ea, cap: 'snow' };
export const chipMaps = {
  minimum: { // under the Local Minimum in hills
    title: 'The Local Minimum', hint: 'It is cozy down here. Somebody left a diary.', song: 'love', sky: ['#120a2a', '#4a2a70'], spawn: [0, 0, 3], yaw: 0, killY: -20, dim: true,
    build(L) {
      const R = { tex: 'rock' }, F = { tex: 'rock', color: 0xffc0d8, fall: true };
      L.box(0, 0, 0, 12, 5, 12, R); L.ring(0, 0, 3.6, 6);
      L.box(0, .6, -10.5, 3.8, .8, 3.8, F); L.box(3, 1.4, -16.5, 3.8, .8, 3.8, F); L.box(-1, 2, -22.5, 3.8, .8, 3.8, F); L.tok(3, -16.5); L.tok(-1, -22.5);
      L.box(0, 2.4, -32, 11, 5, 11, R); L.ring(0, -32, 3.4, 8); L.bug(0, -32, 3);
      L.bounce(0, -41.5, 2.6, 25, 5); for (const y of [5, 7, 9]) L.token(0, y, -41.5); L.box(0, 8.4, -51, 10, 4, 10, R); L.ghost(0, 10.5, -51);
      L.box(-2.5, 9.2, -60, 3.8, .8, 3.8, F); L.box(2, 10.2, -66, 3.8, .8, 3.8, F); L.tok(-2.5, -60); L.tok(2, -66); L.box(0, 10.6, -77, 13, 5, 13, R); L.ring(0, -77, 4.6, 8); L.page(0, -78.5);
      for (const [x, y, z, s, c] of [[-4.8, 0, -4.6, .9], [4.8, 0, 4.2, .7, 0xff7fc0], [-4.4, 2.4, -35.8, 1.1, 0x5fd8ff], [4.4, 2.4, -28.4, .8], [-4, 8.4, -54.6, .9, 0xff7fc0], [-5.2, 10.6, -81.6, 1.5, 0xff7fc0], [5.2, 10.6, -81.6, 1.3, 0x5fd8ff], [5.2, 10.6, -72, .8], [-17, -4, -18, 3.5], [19, -2, -40, 4, 0x5fd8ff], [-20, 4, -60, 4, 0xff7fc0], [17, 6, -84, 3.4]]) L.crystal(x, y, z, s, c);
      for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1, z = 12 - i * 2.9, x = s * (19 + i * 37 % 14); L.spike(x, -26, z, 4 + i % 4, 22 + i * 13 % 20); L.spike(x * .9, 34, z - 4, 3 + i % 3, -(10 + i * 17 % 15)); }
      L.sign(4, -3, 'You pounded straight through the bottom of the LOCAL MINIMUM. Technically that is progress.  Pink rocks do not hold for long.');
      L.sign(-3.6, 1.6 - 36, 'The way out of a local minimum is a big random jump. There is a pad for that.');
      L.portal(-4.3, 3.6, () => L.exit());
    },
  },
  tower: { // under the side island in foundry
    title: 'The Cooling Tower', hint: 'Step into the wind. It does the rest.', song: 'love', sky: ['#16324a', '#7fc3d8'], spawn: [0, 0, 3], yaw: 0, killY: -16,
    build(L) {
      const K = { tex: 'metal' };
      L.box(0, 0, 0, 12, 3, 12, K); L.ring(0, 0, 3.8, 6); L.wind(0, -9.5, -3, 10); for (const y of [2, 5, 8]) L.token(0, y, -9.5);
      L.box(0, 8, -17, 9, 2, 9, K); L.ring(0, -17, 3, 6); L.box(9.5, 8.8, -17, 4, 1, 4, K); L.tok(9.5, -17); L.wind(15, -17, 5, 19); for (const y of [11, 14, 17]) L.token(15, y, -17);
      L.box(15, 17, -8, 9, 2, 9, K); L.spinner(15, 17, -8, 3.6, 1.5); L.ring(15, -8, 3.2, 6); L.box(5.5, 17.8, -8, 4, 1, 4, { tex: 'warn', move: t => [0, 0, Math.sin(t * .9) * 2] }); L.wind(-1, -8, 14, 29); for (const y of [19, 22, 25]) L.token(-1, y, -8);
      L.box(-9.5, 27, -8, 9, 2, 9, K); L.ghost(-9.5, 29, -8); L.wind(-9.5, -16.5, 24, 39, { pulse: [4.2, 2.2] }); for (const y of [29, 32, 35]) L.token(-9.5, y, -16.5);
      L.box(-9.5, 37, -26.5, 14, 2, 14, K); L.ring(-9.5, -26.5, 4.6, 8); L.page(-9.5, -28);
      L.shell(0, -12, 34, -30, 62);
      L.sign(4, -3, 'THE COOLING TOWER.  Forty thousand GPUs breathe out through here. Step into the column and steer.');
      L.sign(-13, -5.2, 'This one takes breaks. So should you. Wait for the fan to spin up.');
      L.portal(-4.3, 3.6, () => L.exit());
    },
  },
  storage: { // under the right island in clouds
    title: 'Cold Storage', hint: 'Very slippery. Nobody has opened these files in years.', song: 'love', sky: ['#4f8fd0', '#e6f7ff'], spawn: [0, 0, 3], yaw: 0, killY: -18,
    build(L) {
      L.box(0, 0, 0, 12, 4, 12, SNOW); L.ring(0, 0, 3.8, 6); L.box(0, 0, -15, 5, 1.6, 16, ICE); for (const z of [-10, -14, -18]) L.tok(0, z);
      L.box(0, .8, -29, 7, 1.6, 7, ICE); L.ring(0, -29, 2.2, 5); L.box(6.5, 1.6, -37, 6, 1.6, 6, ICE); L.tok(6.5, -37); L.box(4, 2, -45.5, 5, 1, 5, { ...ICE, move: t => [Math.sin(t * .7) * 3, 0, 0] });
      L.box(0, 3, -56, 14, 4, 11, SNOW); L.ring(0, -56, 3.8, 8); L.ghost(0, 5, -56); L.check(0, -52.5);
      L.box(0, 3.6, -74, 20, 1.6, 20, ICE); L.sqRing(0, -74, 7.5, 12); L.spinner(-4.2, 3.6, -74, 3.6, 1.3); L.spinner(4.2, 3.6, -74, 3.6, -1.3);
      L.box(0, 4.6, -93, 13, 5, 13, SNOW); L.ring(0, -93, 4.6, 8); L.page(0, -94.5);
      for (const [x, z, h] of [[-10.5, -56, 9], [10.5, -56, 9], [-4.4, -101, 13], [0, -101, 14.5], [4.4, -101, 13], [-13, -40, 6], [15, -22, 5], [-14, -82, 10], [15, -90, 12]]) L.box(x, h, z, 3.6, h + 8, 3.6, { tex: 'rack', color: 0xbfe6ff, cap: 'snow' });
      for (const [x, y, z, s] of [[-4.8, 0, -4.8, .8], [5, 3, -60, .9], [-5.2, 4.6, -97.5, 1.2], [5.2, 4.6, -97.5, 1]]) L.crystal(x, y, z, s, 0x9be8ff); for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 36 + i * 37 % 40; L.spike(Math.cos(a) * r, -24, -46 + Math.sin(a) * r * 1.3, 5 + i % 4, 16 + i * 13 % 22, 'snow', 0xcfeaff); }
      L.sign(4, -3, 'COLD STORAGE.  Cheap, quiet, and it takes 12 hours to get anything back out.  Ice: start turning early.');
      L.sign(-5, -52.4, 'Skating rink ahead. The Zamboni was also laid off in the last migration.');
      L.portal(-4.3, 3.6, () => L.exit());
    },
  },
  // Platforms only exist while a spotlight is on them.
  gala: {
    song: 'love', sky: ['#150b34', '#8a3a72'], spawn: [0, 0, 2], yaw: 0, killY: -24, dim: true,
    build(L) {
      const T = { tex: 'tile' }, S = { tex: 'tile', color: 0xffd0e4 }, two = on => t => (t + (on ? 0 : 2)) % 4 < 2.5;
      L.box(0, 0, 0, 14, 4, 14, T); L.ring(0, 0, 4.5, 10); L.box(0, .2, -11, 5, 2, 8, { tex: 'plain', color: 0xc22f52 }); for (const z of [-9, -11, -13]) L.tok(0, z);
      [[0, .6, -19], [3, 1.2, -26], [-1, 1.8, -33], [0, 2.4, -40]].forEach(([x, y, z], i) => { L.tok(L.flap(L.box(x, y, z, 4.5, 1, 4.5, S), two(i % 2 === 0)).x, z); });
      L.box(0, 3, -50, 14, 4, 12, T); L.ring(0, -50, 4, 8); L.check(-3, -46.5);
      // the carousel
      for (let i = 0; i < 5; i++) L.box(i * .01, 3, -69, 4.4, 1, 4.4, { tex: i % 2 ? 'warn' : 'plain', color: i % 2 ? 0xffd0dc : 0xff8fb8, move: t => [Math.sin(t * .45 + i / 5 * Math.PI * 2) * 9, 0, Math.cos(t * .45 + i / 5 * Math.PI * 2) * 9] });
      L.ringAt(0, 4.1, -69, 9, 14); L.box(0, 4, -69, 5, 5, 5, { tex: 'plain', color: 0xfff0d8 }); L.ring(0, -69, 1.7, 6); L.canopy(0, 12, -69, 7);
      L.box(0, 4, -89, 14, 4, 14, T); L.ring(0, -89, 4.6, 10); L.spinner(0, 4, -89, 5, 1.4); L.ghost(0, 6.4, -92); L.check(3.5, -84);
      // the grand staircase: one spotlight climbs it, and you climb with it
      for (let i = 0; i < 7; i++) { const z = -100 - i * 5; L.tok(0, L.flap(L.box(0, 4 + 1.35 * (i + 1), z, 6, 1.2, 4.2, S), t => Math.abs(z - (-88 - t * 4 % 60)) < 8).z); }
      L.box(0, 14, -152, 34, 5, 34, T); L.sqRing(0, -152, 14, 16); L.check(0, -138.5); for (const [x, z] of [[-15, -137], [15, -137], [-15, -167], [15, -167], [-15, -152], [15, -152]]) L.pillar(x, z, .9, 10);
      L.discoBall(0, 27, -152); L.dance(0, 14, -152);
      for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 48 + (i * 37 % 46); L.puff(Math.cos(a) * r, -22 + (i * 13 % 34), -80 + Math.sin(a) * r * 1.6, 3 + i % 4); }
      L.word('ATTENTION IS ALL YOU NEED', 0, 13, -23, 26, '#ffd98a');
      L.sign(4.5, -3, 'ATTENTION IS ALL YOU NEED.  The floor only exists while the spotlight is paying attention to it. Dress code: whatever you have on.');
      L.sign(5, -46, 'Please keep your hands and feet inside the carousel. It goes round, but it does converge.');
      L.sign(-5, -84, 'THE GRAND STAIRCASE.  One light, climbing. Stay with it. Do not stop to think step by step.');
      L.portal(-4.3, 3.6);
    },
  },
  mars: {
    song: 'mars', sky: ['#4a2038', '#f2a678'], spawn: [0, 0, 3], yaw: 0, killY: -30, grav: .55,
    build(L) {
      const M = { tex: 'mars' }, P = { tex: 'metal', color: 0x9fb8ff };
      L.box(0, 0, 0, 16, 9, 16, M); L.ring(0, 0, 4.8, 10); L.box(0, 1, -18, 8, 8, 8, M); L.ring(0, -18, 2.4, 6);
      L.box(6, 3, -31, 5, .8, 5, P); L.ring(6, -31, 1.5, 4); L.box(-2, 5.5, -42, 5, .8, 5, P); L.ring(-2, -42, 1.5, 4);
      L.box(0, 6, -58, 17, 10, 14, M); L.ring(0, -58, 5.2, 12); L.bug(4, -60, 3); L.bug(-4, -56, 3); L.check(-3, -53); L.dome(-5, -62); L.dome(5.6, -62.4, 1.5);
      L.box(0, 6, -79, 5, 1.4, 5, { tex: 'warn', move: t => [0, 0, Math.sin(t * .55) * 8.5] }); for (const z of [-70, -73, -76, -79, -82, -85]) L.token(0, 7.6, z);
      L.box(0, 7, -101, 16, 10, 16, M); L.ring(0, -101, 5, 12); L.ghost(0, 9, -101); L.wind(0, -113.5, 4, 19, { w: 5 }); for (const y of [8, 10, 12, 14, 16, 18]) L.token(0, y, -113.5);
      L.box(0, 16, -141, 42, 12, 42, M); L.sqRing(0, -141, 18, 16); L.check(0, -123); L.rocketBoss(0, 16, -141);
      for (const [x, z, r, h] of [[-19, -126, 1.6, 5], [19.4, -150, 1.8, 7], [-19, -158, 2, 8], [6, -6, .9, 2.2], [-7, -97, 1.2, 3]]) L.spike(x, L.topAt(x, z).y - .3, z, r, h, 'mars', 0xe0b09a);
      for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, z = 20 - i * 8; L.spike(s * (36 + i * 37 % 26), -44, z, 12 + i % 7, 44 + i * 13 % 34, 'mars', 0xd8a08c); }
      L.sign(5, -3, 'WELCOME TO MARS.  Gravity: about half. Jumps: about double. Air: present, for gameplay reasons.');
      L.sign(5, -53, 'HABITAT 1.  Population: two bugs and one potato. Please do not name the potato. (His name is Greg.)');
      L.sign(5, -96, 'DUST DEVIL AHEAD.  Step in. It is friendlier than it sounds.');
      L.sign(-5, -123, 'LANDING ZONE.  Stay off the red circles. What lands in them is REUSABLE: jump on top.');
      L.portal(-5, 4.6); L.arrival('dario-rails');
    },
  },
};
