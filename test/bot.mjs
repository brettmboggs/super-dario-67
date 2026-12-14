// The bot that plays the Chip story maps, shared by the keyboard check (story.mjs) and the thumb check (touch.mjs).
// Route points are [x, y, z, options]. via: [x, z, y] rides the wind at x, z until height y. If you move a platform, update its route here.
export const CHIP = {
  minimum: [[0, 0, 3], [0, 0, -3], [0, .6, -10.5], [3, 1.4, -16.5], [-1, 2, -22.5], [0, 2.4, -32], [0, 8.4, -51, { via: [0, -41.5, 8.8] }], [-2.5, 9.2, -60], [2, 10.2, -66], [0, 10.6, -75]],
  tower: [[0, 0, 3], [0, 0, -3], [0, 8, -17, { via: [0, -9.5, 8.8] }], [9.5, 8.8, -17], [15, 17, -8, { via: [15, -17, 18] }], [5.5, 17.8, -8], [-9.5, 27, -8, { via: [-1, -8, 28] }], [-9.5, 37, -25, { via: [-9.5, -16.5, 38] }]],
  storage: [[0, 0, 3], [0, 0, -4], [0, 0, -15], [0, .8, -29], [6.5, 1.6, -37], [4, 2, -45.5], [0, 3, -56], [0, 3, -60], [0, 3.6, -67], [0, 3.6, -82], [0, 4.6, -92]],
  gala: [[0, 0, 2], [0, .2, -11], [0, .6, -19], [3, 1.2, -26], [-1, 1.8, -33], [0, 2.4, -40], [0, 3, -47], [0, 3, -55], [0, 3, -69, { carousel: 1 }], [0, 4, -84], [-6, 4, -89], [-5, 4, -94], ...[...Array(7)].map((_, i) => [0, 4 + 1.35 * (i + 1), -100 - i * 5]), [0, 14, -137]],
  mars: [[0, 0, 3], [0, 0, -5], [0, 1, -18], [6, 3, -31], [-2, 5.5, -42], [0, 6, -54], [0, 6, -63], [0, 6, -79], [0, 7, -96], [0, 7, -106], [0, 16, -123, { via: [0, -113.5, 17] }]],
};
// Runs in the page: what a player would press this frame to get to the target. Returns x, y, jump, jumpP, done.
export function brain([tx, ty, tz, o = {}]) {
  const p = __g.player, w = __g.world, B = window.B ||= {}, key = [w.id, tx, ty, tz].join(); if (B.key !== key) { B.key = key; B.hold = 0; B.up = false; }
  __g.cam.yaw = 0; let gx = tx, gz = tz, gy = ty, s = w.solids.find(s => Math.hypot(s.ox - tx, s.oz - tz) < .1 && Math.abs(s.oy - ty) < .1), flight = .8, go = 1, wait = false, jumpP = false;
  if (o.carousel) { // board the nearest seat, ride to the far side
    const seats = w.solids.filter(s => s.o.move && Math.hypot(s.ox - tx, s.oz - tz) < .1), on = p.grounded && seats.includes(p.ground) ? p.ground : null;
    if (on) return { x: Math.max(-1, Math.min(1, (on.x - p.pos.x) * 2)), y: -Math.max(-1, Math.min(1, on.z - p.pos.z) * 2), jump: false, jumpP: false, done: on.z < tz - 8 };
    const at = k => seats.map(s => { const m = s.o.move(w.t + k); return { x: s.ox + m[0], z: s.oz + m[2], s }; }).sort((a, b) => b.z - a.z)[0], q = at(.6); s = q.s; gx = q.x; gz = q.z; gy = s.y; wait = Math.abs(q.x) > 2.6;
  }
  if (o.via) { const [vx, vz, vy] = o.via; if (p.pos.y >= vy) B.up = true; if (p.grounded && p.pos.y < ty - .6) B.up = false;
    if (!B.up) { gx = vx; gz = vz; gy = vy; s = null; const q = w.winds.find(q => q.x === vx && q.z === vz); if (q && p.grounded) { if (!q.on) B.off = true; wait = !q.on || (tz === -25 && !B.off); } } }
  else if (s?.o.move) { gx = s.x; gz = s.z; gy = s.y; }
  const dx = gx - p.pos.x, dz = gz - p.pos.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  if (p.grounded && !o.carousel && Math.hypot(tx - p.pos.x, tz - p.pos.z) < 60 && d < 1.1 && Math.abs(p.pos.y - gy) < .5 && !(o.via && !B.up)) return { x: 0, y: 0, jump: false, jumpP: false, done: true };
  go = d > .5 ? Math.min(1, d / 2) : 0;
  if (p.grounded) { const a = w.topAt(p.pos.x + ux * .9, p.pos.z + uz * .9, 1e9).y, edge = a < p.pos.y - 1 || a > p.pos.y + .4;
    if (edge) { const to = w.topAt(gx, gz).s; if (p.ground?.o.move && to && !to.o.move) wait = Math.hypot(Math.max(0, Math.abs(p.pos.x - to.x) - to.w / 2), Math.max(0, Math.abs(p.pos.z - to.z) - to.d / 2)) > 5; // ride until the far side is close
      if (s?.lit) wait = [0, .3, .6, .9, 1.2].some(k => !s.lit(w.t + k)); if (s?.o.move && !o.carousel) wait = Math.abs(gy - p.pos.y) > 2 || d - Math.min(s.w, s.d) / 2 > (s.dx * ux + s.dz * uz > 0 ? 2.5 : 5.6); if (wait) go = 0; else { jumpP = true; B.hold = 40; } } }
  return { x: ux * go, y: -uz * go, jump: B.hold-- > 0, jumpP, done: false };
}
// The rocket fight: stay out of the red circles, hop on a landed booster, steer onto the glass.
export function rocketBrain() {
  const p = __g.player, w = __g.world, b = w.rk, o = b.o.position; __g.cam.yaw = 0; let x = 0, z = 0, jumpP = false;
  const high = !p.grounded && p.pos.y > b.y + 4.6, go = (X, Z) => { const dx = X - p.pos.x, dz = Z - p.pos.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, d / 2); x = dx / d * k; z = dz / d * k; return d; };
  if (high) go(Math.max(b.x - 18, Math.min(b.x + 18, o.x)), Math.max(b.z - 18, Math.min(b.z + 18, o.z)));
  else if (Math.max(Math.abs(p.pos.x - b.x), Math.abs(p.pos.z - b.z)) > 17.5) go(b.x, b.z); // off the edge is the long way down
  else { const r = b.drops.find(q => Math.hypot(q.X - p.pos.x, q.Z - p.pos.z) < 2.8), pad = b.pads.filter(q => q.on).sort((a, c) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(c.x - p.pos.x, c.z - p.pos.z))[0];
    if (r && p.grounded) { go(p.pos.x * 2 - r.X + .01, p.pos.z * 2 - r.Z); if (Math.hypot(p.pos.x - b.x, p.pos.z - b.z) > 17) go(b.x, b.z); const m = Math.hypot(x, z) || 1; x /= m; z /= m; }
    else if (pad && b.st === 'fly') { const d = go(pad.x, pad.z); jumpP = p.grounded && d < 4; }
    else if (Math.hypot(p.pos.x - b.x, p.pos.z - b.z) > 12) go(b.x, b.z); else if (b.st === 'fly') { x = .6; } }
  return { x, y: -z, jump: !p.grounded || jumpP, jumpP, hp: b.hp, me: p.hp };
}
