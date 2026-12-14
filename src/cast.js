// The Chip story's cast, built from primitives like Dario and Sam: Chip (a handsome graphics card), cartoon Elon, and the rocket. All face +z.
import * as THREE from 'three';
import { canvasTex } from './tex.js';
const M = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o }), S = new THREE.SphereGeometry(1, 20, 14);
const add = (p, g, m, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; p.add(o); return o; };
const limb = (p, x, y, m, len, rad, end) => { const g = new THREE.Group(); g.position.set(x, y, 0); p.add(g); add(g, new THREE.CapsuleGeometry(rad, len, 4, 10), m, 0, -len / 2, 0); const h = new THREE.Group(); h.position.y = -len - rad * .6; g.add(h); end(h); return g; };
const slab = (w, h, d, r) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 3, curveSegments: 8 }).center(); };
const heartShape = () => { const s = new THREE.Shape(); s.moveTo(0, -.9); s.bezierCurveTo(-1.5, .1, -.9, 1.1, 0, .45); s.bezierCurveTo(.9, 1.1, 1.5, .1, 0, -.9); return s; };
export const heartGeo = () => new THREE.ExtrudeGeometry(heartShape(), { depth: .25, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 3 }).center();

export function makeChip() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const shell = M(0x2b2f45), face = M(0x3c8f86), edge = M(0xffc83d, { emissive: 0x6a3c00 }), dark = M(0x14121c), white = M(0xffffff), hair = M(0x191420), shine = M(0x4b3c5e), blade = M(0x8fe3dc, { side: 2 }), glow = M(0xff8fc0, { emissive: 0xc03a78 }), blush = M(0xff9aa8, { transparent: true, opacity: .6 });
  const card = new THREE.Group(); card.position.y = 1.02; body.add(card);
  add(card, slab(.94, 1.2, .26, .14), shell); add(card, slab(.82, 1.08, .06, .1), face, 0, 0, .14);
  for (let i = 0; i < 9; i++) add(card, new THREE.BoxGeometry(.062, .13, .1), edge, -.32 + i * .08, -.68, 0); // gold contacts: an excellent belt
  for (const s of [-1, 1]) add(card, new THREE.CapsuleGeometry(.022, .86, 4, 8), glow, s * .475, 0, .13);
  // face on the top half
  const head = new THREE.Group(); head.position.set(0, .22, .18); card.add(head);
  for (const s of [-1, 1]) {
    add(head, S, white, s * .17, .04, .02, .115, .125, .05); add(head, S, M(0x6b4a2a), s * .16, .03, .06, .06, .066, .02); add(head, S, dark, s * .157, .03, .075, .032, .036, .012); add(head, S, white, s * .157 + .02, .055, .086, .013, .013, .006);
    add(head, S, face, s * .17, .12, .035, .125, .07, .052).rotation.z = s * -.12; // relaxed eyelids
    add(head, new THREE.CapsuleGeometry(.026, .15, 4, 8), hair, s * .17, .215, .05).rotation.z = Math.PI / 2 + s * .22;
    add(head, S, blush, s * .29, -.09, .02, .07, .04, .015);
  }
  add(head, S, M(0x348077), 0, -.05, .05, .045, .07, .05);
  add(head, new THREE.TorusGeometry(.12, .019, 8, 20, Math.PI * .62), dark, .02, -.09, .035).rotation.z = Math.PI * 1.22; add(head, S, M(0x348077), 0, -.27, .0, .13, .05, .04); // smirk, chin
  // a swoop of hair that has never once overheated
  for (const [x, y, z, t, w, h, m] of [[-.3, .62, .02, .5, .16, .2, hair], [-.12, .7, .06, .9, .17, .25, hair], [.1, .73, .08, 1.15, .17, .27, shine], [.28, .68, .06, 1.35, .15, .22, hair], [.4, .6, .02, 1.0, .1, .15, hair], [0, .62, -.04, 1.57, .16, .42, hair], [.02, .66, .16, 1.3, .07, .2, shine]]) add(card, S, m, x, y, z, w, h, w).rotation.z = t;
  // two fans on the chest
  const fans = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * .2, -.3, .185); card.add(g); add(g, new THREE.CylinderGeometry(.175, .175, .03, 24), dark).rotation.x = Math.PI / 2; add(g, new THREE.TorusGeometry(.175, .022, 8, 26), edge, 0, 0, .02); const f = new THREE.Group(); f.position.z = .03; g.add(f); for (let i = 0; i < 7; i++) { const b = new THREE.Group(); b.rotation.z = i / 7 * Math.PI * 2; f.add(b); const q = add(b, new THREE.PlaneGeometry(.06, .13), blade, 0, .085, 0); q.rotation.y = .5; q.castShadow = false; } add(f, S, edge, 0, 0, .01, .042, .042, .025); return f; });
  // bow tie
  const tie = new THREE.Group(); tie.position.set(0, -.11, .2); card.add(tie); const red = M(0xd9304f); for (const s of [-1, 1]) { const c = add(tie, new THREE.ConeGeometry(.07, .13, 4), red, s * .07, 0, 0); c.rotation.z = s * Math.PI / 2; c.scale.z = .5; } add(tie, S, M(0xa81f3a), 0, 0, .02, .035);
  const hand = h => add(h, S, white, 0, -.03, 0, .09), shoe = h => { add(h, S, dark, 0, -.01, .06, .11, .08, .18); add(h, S, M(0xffffff), 0, -.05, .07, .112, .035, .185); };
  const armL = limb(card, .52, .05, shell, .3, .065, hand), armR = limb(card, -.52, .05, shell, .3, .065, hand), legL = limb(body, .2, .38, shell, .2, .08, shoe), legR = limb(body, -.2, .38, shell, .2, .08, shoe);
  root.userData = { body, torso: card, head, armL, armR, legL, legR, fans, glow, spin: 2 }; return root;
}

export function makeElon() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skin = M(0xf1c9aa), hair = M(0x4b3526), hair2 = M(0x5d4433), tee = M(0x23242c), coat = M(0x15161c), jeans = M(0x2b3140), white = M(0xffffff), dark = M(0x17131a), boot = M(0x3a2a22);
  const torso = new THREE.Group(); torso.position.y = .62; body.add(torso);
  add(torso, new THREE.CapsuleGeometry(.29, .3, 6, 16), coat, 0, .17, 0, 1.06, 1, .84); add(torso, new THREE.CapsuleGeometry(.2, .3, 6, 14), tee, 0, .18, .1, 1, 1, .82);
  for (const s of [-1, 1]) { const l = add(torso, new THREE.BoxGeometry(.1, .4, .03), coat, s * .15, .26, .262); l.rotation.set(-.12, 0, s * -.2); }
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(.24, .24), new THREE.MeshLambertMaterial({ transparent: true, map: canvasTex(64, 64, g => { g.fillStyle = '#ffd25e'; g.beginPath(); g.moveTo(32, 4); g.quadraticCurveTo(48, 22, 42, 46); g.lineTo(22, 46); g.quadraticCurveTo(16, 22, 32, 4); g.fill(); g.fillStyle = '#ff6a4d'; g.beginPath(); g.moveTo(24, 48); g.lineTo(32, 63); g.lineTo(40, 48); g.fill(); g.fillStyle = '#23242c'; g.beginPath(); g.arc(32, 26, 6, 0, 7); g.fill(); }) })); logo.position.set(0, .18, .272); torso.add(logo);
  const head = new THREE.Group(); head.position.y = .9; torso.add(head);
  const g = new THREE.SphereGeometry(1, 32, 24), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), j = Math.max(0, -y), w = 1 + .2 * Math.sin(j * Math.PI) - .02 * j; q.setXYZ(i, q.getX(i) * w * .375, y * (y < 0 ? .45 : .42), q.getZ(i) * w * .36); } g.computeVertexNormals(); add(head, g, skin); // wide, square jaw
  for (const s of [-1, 1]) {
    add(head, S, skin, s * .395, -.02, -.02, .06, .1, .055); add(head, S, white, s * .14, .05, .3, .09, .085, .06); add(head, S, M(0x5b7f86), s * .135, .045, .347, .044, .048, .02); add(head, S, dark, s * .133, .045, .362, .023, .026, .01); add(head, S, white, s * .133 + .016, .063, .369, .01, .01, .005);
    add(head, S, skin, s * .14, .128, .3, .1, .045, .06); add(head, new THREE.CapsuleGeometry(.023, .13, 4, 8), hair, s * .15, .21, .325).rotation.z = Math.PI / 2 - s * .1;
  }
  add(head, S, skin, 0, -.06, .37, .052, .075, .06);
  const mouth = add(head, new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M(0x7a2f2f), 0, -.15, .36, .135, .085, .06), teeth = add(head, new THREE.BoxGeometry(.19, .03, .03), white, 0, -.163, .4); // a very delighted grin
  add(head, S, hair, 0, .12, -.07, .4, .37, .345);
  for (const [x, y, z, t, w, h, m] of [[-.26, .34, .14, .9, .1, .17, hair], [-.1, .4, .2, 1.2, .1, .2, hair2], [.08, .42, .2, 1.4, .1, .2, hair], [.24, .37, .15, 1.8, .1, .17, hair2], [-.14, .46, .02, 1.1, .12, .2, hair2], [.12, .47, .02, 1.5, .12, .2, hair], [0, .44, -.14, 1.57, .15, .25, hair], [-.35, .18, .06, 0, .05, .15, hair], [.35, .18, .06, 0, .05, .15, hair]]) add(head, S, m, x, y, z, w, h, w).rotation.z = t;
  const hand = h => add(h, S, skin, 0, -.03, 0, .095), shoe = h => add(h, S, boot, 0, -.02, .06, .12, .09, .19);
  const arm = s => { const a = limb(torso, s * .35, .38, coat, .17, .085, () => {}), f = limb(a, 0, -.2, coat, .14, .075, hand); return [a, f]; }; const [armL, foreL] = arm(1), [armR, foreR] = arm(-1); // elbows, so hands can reach hips
  const legL = limb(body, .15, .5, jeans, .25, .11, shoe), legR = limb(body, -.15, .5, jeans, .25, .11, shoe);
  root.userData = { body, torso, head, armL, armR, foreL, foreR, legL, legR, mouth, teeth }; return root;
}

const to = (g, a, v, k) => { g[a] += (v - g[a]) * k; };
function legs(u, sit, w, k) { to(u.legL.rotation, 'x', sit ? -1.45 : w, k); to(u.legR.rotation, 'x', sit ? -1.45 : -w, k); to(u.body.position, 'y', sit ? -.06 : Math.abs(w) * .06, k); }
export function animChip(root, pose, t, dt) { // idle | wave | dance | help | sit
  const u = root.userData, k = 1 - Math.exp(-12 * dt); let aL = .1, aR = .1, zL = .3, zR = -.3, roll = Math.sin(t * 1.6) * .03, w = 0, fan = 3;
  if (pose === 'walk') { w = Math.sin(t * 8) * .5; aL = -w; aR = w; } else if (pose === 'wave') { zL = 2.5 + Math.sin(t * 9) * .3; roll = .08; } else if (pose === 'help') { zL = 2.6 + Math.sin(t * 16) * .3; zR = -2.6 - Math.sin(t * 16 + 1) * .3; fan = 22; roll = Math.sin(t * 14) * .08; }
  else if (pose === 'dance') { const b = Math.sin(t * 6); zL = 1.1 + b * .5; zR = -1.1 + b * .5; roll = b * .16; w = b * .35; fan = 16; } else if (pose === 'fluster') { aL = aR = -1.5; zL = -.5; zR = .5; fan = 30; roll = Math.sin(t * 20) * .02; } else if (pose === 'sit') { aL = aR = -.7; zL = .1; zR = -.1; }
  to(u.armL.rotation, 'x', aL, k); to(u.armR.rotation, 'x', aR, k); to(u.armL.rotation, 'z', zL, k); to(u.armR.rotation, 'z', zR, k); to(u.torso.rotation, 'z', roll, k); legs(u, pose === 'sit', w, k);
  u.torso.scale.y = 1 + Math.sin(t * 2.2) * .012; u.spin += (fan - u.spin) * (1 - Math.exp(-3 * dt)); u.fans.forEach((f, i) => { f.rotation.z -= u.spin * dt * (i ? -1 : 1); }); u.glow.emissiveIntensity = .7 + Math.sin(t * 3) * .3;
}
export function animElon(root, pose, t, dt) { // hips | cheer | shy | sit | fly
  const u = root.userData, k = 1 - Math.exp(-12 * dt), b = Math.sin(t * 2.4); let aL = .25, aR = .25, zL = .95, zR = -.95, fL = -2.1, fR = 2.1, fx = 0, nod = b * .04, w = 0, grin = 1; // hands on hips, elbows out
  if (pose === 'walk') w = Math.sin(t * 8) * .5; else if (pose === 'cheer') { const j = Math.abs(Math.sin(t * 8)); aL = aR = -.3; zL = 2.2 + j * .3; zR = -zL; fL = .5; fR = -.5; w = 0; nod = -.1; u.body.position.y = j * .1; } else if (pose === 'shy') { aL = aR = -.5; zL = -.15; zR = .15; fL = -.6; fR = .6; fx = -.8; nod = .22; grin = .25; } else if (pose === 'sit') { aL = aR = -.6; zL = .05; zR = -.05; fL = -.2; fR = .2; fx = -.7; } else if (pose === 'fly') { aL = aR = -1.1; zL = .1; zR = -.1; fL = fR = 0; fx = -.3; }
  to(u.armL.rotation, 'x', aL, k); to(u.armR.rotation, 'x', aR, k); to(u.armL.rotation, 'z', zL, k); to(u.armR.rotation, 'z', zR, k); for (const [f, z] of [[u.foreL, fL], [u.foreR, fR]]) { to(f.rotation, 'z', z, k); to(f.rotation, 'x', fx, k); }
  to(u.head.rotation, 'x', nod, k); u.head.rotation.z = Math.sin(t * 1.3) * .05; to(u.mouth.scale, 'y', .085 * grin, k); u.teeth.visible = grin > .5; if (pose !== 'cheer') legs(u, pose === 'sit', w, k);
}

// The ship. Origin at its feet, about 5.2 tall; the glass cockpit is the soft spot.
export function makeRocket() {
  const root = new THREE.Group(), hull = new THREE.Group(); root.add(hull);
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe5ee, metalness: .35, roughness: .35, emissive: 0x23272f }), red = M(0xe2483d), dark = M(0x2a2d38), gold = M(0xffc83d, { emissive: 0x6a3c00 });
  const pts = [[.75, .7], [1.25, 1], [1.55, 1.8], [1.6, 2.6], [1.45, 3.3], [1.2, 3.75]].map(p => new THREE.Vector2(...p)); add(hull, new THREE.LatheGeometry(pts, 36), steel); add(hull, new THREE.CylinderGeometry(1.6, 1.58, .22, 36), red, 0, 2.15, 0);
  add(hull, new THREE.TorusGeometry(1.2, .13, 10, 36), red, 0, 3.75, 0).rotation.x = Math.PI / 2; add(hull, new THREE.CylinderGeometry(1.2, 1.2, .05, 30), dark, 0, 3.74, 0); add(hull, new THREE.CylinderGeometry(.5, .8, .6, 24, 1, true), dark, 0, .48, 0).material.side = 2;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.12, 30, 18, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xbdefff, transparent: true, opacity: .3, depthWrite: false, emissive: 0x1c4a5a })); glass.position.y = 3.78; glass.scale.y = 1.25; hull.add(glass); add(hull, S, gold, 0, 5.22, 0, .13);
  for (let i = 0; i < 4; i++) { const f = new THREE.Group(); f.rotation.y = Math.PI / 4 + i * Math.PI / 2; hull.add(f); const s = new THREE.Shape(); s.moveTo(0, 1.1); s.lineTo(0, -.2); s.lineTo(.95, -1.05); s.lineTo(1.05, -.1); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }); e.translate(0, 0, -.06); add(f, e, red, 1.25, 1.1, 0); }
  // round window, for passengers
  add(hull, new THREE.TorusGeometry(.5, .1, 10, 28), gold, 0, 2.75, 1.6); add(hull, new THREE.CircleGeometry(.48, 28), M(0x17324a, { emissive: 0x10283a }), 0, 2.75, 1.6).castShadow = false;
  const flame = new THREE.Group(); flame.position.y = .25; root.add(flame); for (const [c, r, h] of [[0xff7a2a, .6, 1.9], [0xffe27a, .34, 1.3]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 18), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .85 })); m.rotation.x = Math.PI; m.position.y = -h / 2; flame.add(m); }
  root.userData = { hull, flame, glass }; return root;
}
export function passenger(rocket, who, y = 3.1, z = 0, s = .85) { who.position.set(0, y, z); who.rotation.set(0, 0, 0); who.scale.setScalar(s); rocket.userData.hull.add(who); return who; }
export function makeBooster() {
  const g = new THREE.Group(), steel = M(0xe8ecf2), dark = M(0x2a2d38), red = M(0xe2483d); add(g, new THREE.CylinderGeometry(.95, .95, 2.3, 28), steel, 0, 1.5, 0); add(g, new THREE.CylinderGeometry(.98, .98, .3, 28), red, 0, 1.8, 0); add(g, new THREE.CylinderGeometry(.5, .8, .4, 20), dark, 0, .25, 0);
  add(g, new THREE.CylinderGeometry(1.3, 1.1, .3, 28), M(0xff8fb0, { emissive: 0x551428 }), 0, 2.85, 0); add(g, new THREE.TorusGeometry(1.2, .1, 8, 28), M(0xffd25e), 0, 3, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) { const f = new THREE.Group(); f.rotation.y = i * Math.PI / 2 + .78; g.add(f); const l = add(f, new THREE.CapsuleGeometry(.07, 1, 4, 8), dark, 1.15, .5, 0); l.rotation.z = .55; add(f, S, dark, 1.45, .08, 0, .18, .07, .18); }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.6, 16), new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: .85 })); flame.rotation.x = Math.PI; flame.position.y = -.7; g.add(flame); g.userData = { flame }; return g;
}
export function makeFlower(color = 0xff8fb0) { const g = new THREE.Group(); add(g, new THREE.CylinderGeometry(.018, .018, .42, 6), M(0x3fa345), 0, .21, 0); add(g, S, M(0x55bd55), .06, .16, 0, .07, .025, .04).rotation.z = .5; const h = new THREE.Group(); h.position.set(0, .45, .02); h.rotation.x = .9; g.add(h); const p = M(color); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(h, S, p, Math.cos(a) * .09, 0, Math.sin(a) * .09, .07, .03, .07); } add(h, S, M(0xffd25e), 0, .02, 0, .055, .04, .055); return g; }
