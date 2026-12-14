// Cartoon Sam: a big-headed, wide-eyed enemy built from primitives, like Dario. Faces +z.
// Moves: stroll -> hype (head inflates, the warning) -> dash (straight line) -> puffed (out of breath, easy to bop).
import * as THREE from 'three';
const M = (c) => new THREE.MeshLambertMaterial({ color: c });
export function makeSam() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skin = M(0xf3c8a6), brow = M(0x5f4129), hair = M(0x85582f), hair2 = M(0x9b6b3e), knit = M(0x8d98a3), rib = M(0x77828e), jeans = M(0x35496b), white = M(0xffffff), iris = M(0x4f9c98), dark = M(0x1d1a1a);
  const S = new THREE.SphereGeometry(1, 20, 14);
  const add = (p, g, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; p.add(o); return o; };
  // plain grey sweater
  const torso = new THREE.Group(); torso.position.y = .42; body.add(torso);
  add(torso, new THREE.CapsuleGeometry(.23, .16, 6, 16), knit, 0, .08, 0, 1, 1, .85);
  add(torso, new THREE.TorusGeometry(.135, .04, 8, 18), rib, 0, .29, 0).rotation.x = Math.PI / 2;
  add(torso, new THREE.TorusGeometry(.2, .04, 8, 18), rib, 0, -.08, 0, 1, .85, 1).rotation.x = Math.PI / 2;
  // head: pivot at the neck so it can inflate upward
  const head = new THREE.Group(); head.position.y = .3; torso.add(head);
  const f = new THREE.Group(); f.position.y = .42; head.add(f);
  const face = new THREE.SphereGeometry(1, 32, 24), q = face.attributes.position; // one smooth egg with a longer, squarer jaw
  for (let i = 0; i < q.count; i++) { const y = q.getY(i), j = Math.max(0, -y), w = 1 + .16 * Math.sin(j * Math.PI) - .06 * j; q.setXYZ(i, q.getX(i) * w * .39, y * (y < 0 ? .46 : .42), q.getZ(i) * w * .37); } face.computeVertexNormals();
  add(f, face, skin);
  for (const s of [-1, 1]) {
    add(f, S, skin, s * .41, -.02, -.03, .07, .115, .055);
    add(f, S, white, s * .15, .035, .315, .105, .115, .06); add(f, S, iris, s * .145, .03, .366, .052, .058, .02); add(f, S, dark, s * .143, .03, .381, .027, .031, .01);
    add(f, S, white, s * .143 + .02, .052, .389, .011, .011, .006);
    add(f, new THREE.CapsuleGeometry(.027, .13, 4, 8), brow, s * .16, .195, .345).rotation.z = Math.PI / 2 - s * .2; // inner ends up: earnest
  }
  add(f, S, skin, 0, -.07, .39, .048, .085, .065);
  add(f, new THREE.TorusGeometry(.13, .013, 6, 20, Math.PI * .56), M(0x9a4a3c), 0, -.115, .345).rotation.z = Math.PI * 1.22; // small closed smile
  // tousled hair: short sides, soft uneven waves swept up and across the top
  add(f, S, hair, 0, .1, -.085, .415, .4, .355);
  const lock = (x, y, z, tilt, lean, w, h, m) => add(f, S, m, x, y, z, w, h, w).rotation.set(lean, 0, tilt);
  for (const [x, y, z, tilt, lean, w, h, m] of [
    [-.3, .31, .13, .5, .3, .095, .15, hair], [-.2, .38, .23, .9, .35, .09, .16, hair2], [-.07, .4, .29, 1.15, .2, .085, .17, hair], [.08, .42, .28, .95, .3, .095, .18, hair2], [.22, .38, .22, .6, .3, .09, .16, hair], [.31, .3, .12, -.3, .2, .085, .15, hair],
    [-.02, .33, .34, 1.35, .1, .055, .12, hair2], [-.2, .31, .3, 1.0, .1, .05, .1, hair], // two loose bits on the forehead
    [-.24, .46, .06, .8, 0, .11, .17, hair], [-.07, .52, .12, 1.05, 0, .11, .19, hair2], [.12, .51, .1, .8, 0, .11, .18, hair], [.27, .42, .03, -.6, 0, .1, .16, hair2],
    [-.14, .48, -.12, .9, -.3, .13, .18, hair2], [.07, .52, -.08, .5, -.3, .12, .18, hair], [.22, .42, -.16, -.5, -.4, .12, .17, hair], [-.28, .34, -.14, .4, -.3, .11, .15, hair], [0, .38, -.27, .3, -.8, .15, .17, hair],
    [.17, .6, .02, -.5, .1, .04, .1, hair2], [-.1, .61, -.02, .5, -.2, .04, .09, hair], // flyaways
    [-.38, .12, .06, 0, 0, .05, .13, hair], [.38, .12, .06, 0, 0, .05, .13, hair],
  ]) lock(x, y, z, tilt, lean, w, h, m);
  const limb = (p, x, y, m, len, rad, end) => { const g = new THREE.Group(); g.position.set(x, y, 0); p.add(g); add(g, new THREE.CapsuleGeometry(rad, len, 4, 10), m, 0, -len / 2, 0); const h = new THREE.Group(); h.position.y = -len - rad * .6; g.add(h); end(h); return g; };
  const hand = h => add(h, S, skin, 0, -.02, 0, .085, .085, .085), shoe = h => { add(h, S, white, 0, .01, .05, .1, .07, .16); };
  const armL = limb(torso, .26, .22, knit, .18, .07, hand), armR = limb(torso, -.26, .22, knit, .18, .07, hand);
  const legL = limb(body, .12, .33, jeans, .16, .09, shoe), legR = limb(body, -.12, .33, jeans, .16, .09, shoe);
  // sweat drops, shown only while out of breath
  const sweat = new THREE.Group(), drop = new THREE.MeshLambertMaterial({ color: 0x7fd4ff, emissive: 0x1d5f86 }); sweat.visible = false; body.add(sweat);
  for (let i = 0; i < 3; i++) add(sweat, S, drop, 0, 0, 0, .05, .075, .05);
  root.userData = { body, torso, head, armL, armR, legL, legR, sweat };
  return root;
}
export function animSam(root, st, t, dt) { // st: stroll | hype | dash | puffed; t: seconds in that state
  const u = root.userData, k = 1 - Math.exp(-14 * dt), w = Math.sin(t * 9);
  let big = 1, aL = -.95, aR = -.95, zL = -.95, zR = .95, lL = w * .6, lR = -lL, lean = 0, y = Math.abs(w) * .04, nod = 0, roll = Math.sin(t * 2) * .06; // stroll: hands clasped in front
  if (st === 'hype') { const q = Math.min(1, t / .8); big = 1 + q * .5 + Math.sin(t * 30) * .03; aL = aR = -.4; zL = 2.1 + w * .25; zR = -zL; lL = lR = 0; y = Math.abs(Math.sin(t * 12)) * .16; roll = 0; }
  else if (st === 'dash') { const r = Math.sin(t * 32); big = 1.35; lean = .5; aL = aR = 1.1; zL = .5; zR = -.5; lL = r * 1.2; lR = -lL; y = Math.abs(r) * .08; nod = -.4; roll = 0; }
  else if (st === 'stand') { lL = lR = 0; y = 0; } // the last four are for cutscenes
  else if (st === 'offer') { aL = aR = -1.3; zL = -.25; zR = .25; lL = lR = 0; y = Math.abs(Math.sin(t * 5)) * .05; nod = -.1; }
  else if (st === 'cheer') { const j = Math.abs(Math.sin(t * 9)); aL = aR = -.3; zL = 2.5 + j * .3; zR = -zL; lL = lR = 0; y = j * .22; nod = -.2; }
  else if (st === 'sit') { lL = lR = -1.45; y = -.04; aL = aR = -.8; zL = -.2; zR = .2; }
  else if (st === 'puffed') { big = .82 + Math.sin(t * 8) * .04; lean = .4; aL = aR = -.5; zL = .1; zR = -.1; lL = lR = 0; lR = -.1; y = 0; nod = .15; roll = Math.sin(t * 4) * .15; }
  const to = (g, a, v) => { g[a] += (v - g[a]) * k; };
  to(u.armL.rotation, 'x', aL); to(u.armR.rotation, 'x', aR); to(u.armL.rotation, 'z', zL); to(u.armR.rotation, 'z', zR); to(u.legL.rotation, 'x', lL); to(u.legR.rotation, 'x', lR);
  to(u.torso.rotation, 'x', lean); to(u.head.rotation, 'x', nod); to(u.head.rotation, 'z', roll); u.body.position.y = y - .05; u.head.scale.setScalar(u.head.scale.x + (big - u.head.scale.x) * k);
  u.sweat.visible = st === 'puffed'; if (u.sweat.visible) u.sweat.children.forEach((d, i) => { const q = (t * 1.6 + i / 3) % 1, a = i * 2.1 + .5; d.position.set(Math.cos(a) * (.3 + q * .35), 1.35 + q * .5 - q * q * .6, Math.sin(a) * (.3 + q * .35)); });
}
