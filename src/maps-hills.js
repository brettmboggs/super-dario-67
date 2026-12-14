// The big part of Gradient Descent Hills: everything past the first 52 units. The middle is still in levels.js.
// Tokens are saved by their order in the map, so new ones go at the end of bigHills().
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const near = (x, z, X, Z, inner, outer) => smooth(outer, inner, Math.hypot(x - X, z - Z)); // 1 inside `inner`, 0 past `outer`
export const LAKE = { x: -85, z: -85, r: 30, y: -1.2 };
export const TRACK = [[0, 80], [28, 88], [42, 110], [30, 134], [0, 146], [-30, 134], [-42, 110], [-28, 88]]; // the race against Sam, one lap
const PATHS = [[0, -32, 0, -93], [28, 0, 68, -5], [0, 40, 0, 80], [-30, 0, -92, 8], [-26, -26, -63, -63], [26, -26, 62, -70], ...TRACK.map((p, i) => [...p, ...TRACK[(i + 1) % TRACK.length]])];
export function hillsHeight(x, z) {
  const r = Math.hypot(x, z), roll = smooth(19, 34, r) * (2.6 * Math.sin(x * .13 + 1) * Math.cos(z * .12) + 1.2 * Math.sin(z * .21 + x * .07)) * (1 - near(x, z, 0, 46, 0, 5)); if (r <= 52) return roll;
  const flat = smooth(52, 62, r) * Math.max(near(x, z, 0, -118, 32, 46), near(x, z, LAKE.x, LAKE.z, 30, 44), near(x, z, -120, 10, 26, 40), near(x, z, 0, 112, 44, 62) * .75, near(x, z, 66, -4, 7, 16));
  return roll * (1 - flat) - 5 * near(x, z, LAKE.x, LAKE.z, 14, 30) + 45 * near(x, z, 120, -10, 6, 51) + smooth(152, 196, r) * 16;
}
export function hillsPaint(x, z, y) { // tints the grass: dirt paths, a sandy shore, a snowy top
  let d = 1e9; for (const [a, b, c, e] of PATHS) { const vx = c - a, vz = e - b, t = Math.min(1, Math.max(0, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz))); d = Math.min(d, Math.hypot(x - a - vx * t, z - b - vz * t)); }
  const path = smooth(3.4, 1.7, d), sand = near(x, z, LAKE.x, LAKE.z, 27, 33), snow = near(x, z, 120, -10, 30, 45) * smooth(32, 38, y), c = [1, 1, 1];
  for (const [k, to] of [[path, [3.4, .6, 1.6]], [sand, [5.6, 1.15, 5]], [snow, [7, 1.65, 12]]]) for (let i = 0; i < 3; i++) c[i] += (to[i] - c[i]) * k;
  return c;
}
function scatter(n, cx, cz, r, gap, keepOut) { // the same "random" spots every time
  let s = 67; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, out = [];
  for (let i = 0; i < n * 30 && out.length < n; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * r, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (out.every(p => Math.hypot(p[0] - x, p[1] - z) > gap) && keepOut.every(([X, Z, R]) => Math.hypot(X - x, Z - z) > R)) out.push([x, z]); }
  return out;
}
export function bigHills(L) {
  const T = { tex: 'dirt', cap: 'grass' };
  // signposts where the paths leave the middle
  L.sign(4, -45, 'NORTH: the LOCAL MAXIMUM. Very tall. Not the tallest. It does not want to talk about it.');
  L.sign(47, 4, 'EAST: Mount Overfit. You can run straight up it. Nobody has ever run down it on purpose.');
  L.sign(-4, 57, 'SOUTH: the meadow. Sam is down there stretching. He says he wants a race.');
  L.sign(-47, -3, 'WEST: the Bug Garden. Known issue.');
  L.sign(-40, -46, 'NORTHWEST: the DATA LAKE. Everything is in there. Nobody can find any of it.');
  L.sign(46, -42, 'NORTHEAST: the RANDOM FOREST. Every tree votes on which way is out.');

  // ----- north: the Local Maximum -----
  const N = -118; L.word('LOCAL MAXIMUM', 0, 38.5, N + 6, 30, '#fff');
  L.box(0, 6, N, 40, 9, 40, T); L.box(0, 12, N, 26, 8, 26, T); L.box(0, 30, N, 10, 20, 10, { tex: 'rock' });
  L.box(0, 2, N + 22.5, 8, 4, 5, T); L.box(-7, 4, N + 22.5, 6, 6, 5, T);
  L.box(16.5, 7.8, N + 5, 3.5, .8, 3.5, { tex: 'warn', fall: true }); L.box(16.5, 9.6, N - 1, 3.5, .8, 3.5, { tex: 'warn', fall: true }); L.box(16.5, 11, N - 7, 3.6, 1, 3.6, { tex: 'stone' });
  for (let i = 1; i < 10; i++) { const [x, y, z] = maxStep(i), o = i === 3 || i === 8 ? { tex: 'metal', move: t => [Math.sin(t * 1.1 + i) * 1.3 * Math.cos(maxTurn(i)), 0, -Math.sin(t * 1.1 + i) * 1.3 * Math.sin(maxTurn(i))] } : i === 5 || i === 6 ? { tex: 'warn', fall: true } : { tex: 'stone' }; L.box(x, y, z, 3.6, .9, 3.6, o); }
  L.check(6, N + 17); L.spark(0, 31.6, N, 'max');
  L.sign(4, N + 26.5, 'THE LOCAL MAXIMUM. A Spark is on top. Yellow blocks fall shortly after you trust them.');
  L.sign(-3, N + 3.5, 'You are at the top! Every direction from here is down, so you must be finished. (You are not finished.)', 30);

  // ----- south: the race -----
  L.race(TRACK, { hurdles: [1, 3, 5] });
  L.sign(5, 71, 'SAM WANTS TO RACE! Stand on the checkered pad. Go through every gate and be first back. He is faster than you, but he does run out of breath. LONG JUMPS help.');

  // ----- east: Mount Overfit, and somebody's parked rocket -----
  L.parked(66, -4); L.npc('elon', 72, 3, ['elon-yard-1', 'elon-yard-2', 'elon-yard-4', 'elon-reuse'], 'hips', { yaw: -1.2, r: 4 });
  L.sign(116, -6, 'MOUNT OVERFIT. This summit fits the hill perfectly, and no other hill at all.');

  // ----- northwest: the Data Lake -----
  const { x: lx, z: lz } = LAKE; L.water(lx, lz, LAKE.r, LAKE.y);
  L.box(lx + 15.5, .1, lz + 15.5, 4, 5, 4, { tex: 'stone' }); L.box(lx + 9, .3, lz + 9, 4, 5, 4, { tex: 'stone' }); L.box(lx, .6, lz, 9, 7, 9, T);
  L.sign(lx + 2.5, lz - 2, 'You found the one useful thing in the data lake. It was some tokens. It is always some tokens.');

  // ----- west: the Bug Garden -----
  const hedge = (x, z, w, d) => L.box(x, 1.6, z, w, 2.6, d, { tex: 'plain', color: 0x2f8f3c });
  for (const [x, z, w, d] of [[-120, -14, 30, 2], [-120, 34, 30, 2], [-143, 10, 2, 30], [-128, 0, 2, 14], [-112, 20, 2, 14], [-120, 10, 10, 2]]) hedge(x, z, w, d);
  for (const [x, z] of [[-135, -4], [-120, -4], [-105, 2], [-135, 24], [-120, 24], [-104, 22]]) L.bug(x, z, 4);

  // ----- northeast: the Random Forest, and loose trees everywhere else -----
  const clear = [[85, -95, 7], [66, -110, 6], [104, -84, 6], [96, -118, 6], [70, -78, 7]], path = Array.from({ length: 12 }, (_, i) => [26 + i * 4, -26 - i * 4.8, 4.5]);
  L.grove(scatter(95, 85, -95, 36, 4.4, [...clear, ...path]));
  const open = [[0, 0, 56], [0, -118, 36], [85, -95, 40], [LAKE.x, LAKE.z, 34], [-120, 10, 32], [0, 112, 58], [66, -4, 12], [120, -10, 24]]; for (const [a, b, c, d] of PATHS.slice(0, 6)) for (let i = 0; i <= 10; i++) open.push([a + (c - a) * i / 10, b + (d - b) * i / 10, 6]);
  L.grove(scatter(80, 0, 0, 158, 8, open));
  L.npc('sam', 62, -66, ['sam-yard-2', 'sam-yard-3', 'sam-yard-4', 'sam-yard-5'], 'stand', { yaw: -.8, r: 3, bye: ['sam-go'] });
  L.sign(85, -93, 'The middle of the Random Forest. 51 trees said left. 49 said right. You came from above.');

  // enemies along the way
  for (const [x, z, r] of [[85, -100, 5], [104, -84, 4], [-6, -78, 7], [12, N + 33, 6], [-70, 12, 7], [96, 24, 6], [-60, -48, 6]]) L.sam(x, z, r);
  for (const [x, z] of [[6, -64], [-12, -86], [-64, 0], [-80, 14], [54, 12], [66, -110], [96, -118], [-52, 62], [56, 58]]) L.bug(x, z, 5);

  // tokens. Never move or remove these: saves remember them by number
  const line = (x, z, X, Z, n) => { for (let i = 0; i < n; i++) L.tok(x + (X - x) * i / (n - 1), z + (Z - z) * i / (n - 1)); };
  line(0, -56, 0, -88, 6); line(40, -2, 58, -4, 4); line(-56, 4, -88, 8, 6); line(-40, -40, -60, -60, 5); line(40, -44, 58, -64, 5); line(0, 60, 0, 74, 4);
  L.sqRing(0, N, 18, 8); for (const i of [2, 4, 7, 9]) { const [x, y, z] = maxStep(i); L.token(x, y + .9, z); } L.sqRing(0, N, 4, 8);
  L.ring(120, -10, 4.5, 8); line(84, -8, 108, -10, 6);
  L.ring(lx, lz, 3.2, 8); L.token(lx + 15.5, 1, lz + 15.5); L.token(lx + 9, 1.2, lz + 9);
  L.ring(-136, -5, 2.5, 5); L.ring(-104, 25, 2.5, 5); L.ring(-136, 25, 2.5, 5); L.tok(-120, 10);
  L.ring(85, -95, 4.5, 8); L.ring(66, -110, 3.5, 6); L.ring(104, -84, 3.5, 6); L.ring(96, -118, 3.5, 6);
  L.ring(0, 112, 8, 12); L.ring(56, 58, 3.5, 6); L.ring(-52, 62, 3.5, 6);
}
export const maxTurn = i => .35 + i * .628; // steps wind round the tower
export const maxStep = i => [Math.sin(maxTurn(i)) * 10.5, 12 + i * 1.8, -118 + Math.cos(maxTurn(i)) * 10.5];
