// Cartoon Dario built out of primitives: curls, glasses, sweater, sneakers.
import * as THREE from 'three';
import { canvasTex } from './tex.js';
const M = (c) => new THREE.MeshLambertMaterial({ color: c });
export function makeDario() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skin = M(0xf0bf98), hair = M(0x4a2f1f), knit = M(0x2f4a78), jeans = M(0x3c3f4c), white = M(0xfafafa), dark = M(0x1d1a1a), coral = M(0xd97757);
  const add = (p, g, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; p.add(o); return o; };
  const S = new THREE.SphereGeometry(1, 20, 14);
  // torso
  const torso = new THREE.Group(); torso.position.y = .62; body.add(torso);
  add(torso, new THREE.CapsuleGeometry(.3, .26, 6, 16), knit, 0, .16, 0, 1, 1, .85);
  add(torso, new THREE.TorusGeometry(.17, .055, 8, 18), white, 0, .46, 0).rotation.x = Math.PI / 2;
  const num = canvasTex(128, 128, (g) => { g.font = '900 92px Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd9a0'; g.fillText('67', 64, 70); });
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), new THREE.MeshLambertMaterial({ map: num, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
  patch.position.set(0, .2, -.275); patch.rotation.y = Math.PI; torso.add(patch);
  // head
  const head = new THREE.Group(); head.position.y = .86; torso.add(head);
  add(head, S, skin, 0, 0, 0, .4, .41, .38);
  add(head, S, skin, -.4, -.03, 0, .07, .1, .06); add(head, S, skin, .4, -.03, 0, .07, .1, .06);
  add(head, S, skin, 0, -.05, .39, .065, .06, .075);
  for (const s of [-1, 1]) {
    add(head, S, white, s * .145, .045, .315, .085, .105, .06); add(head, S, dark, s * .14, .04, .365, .038, .055, .025);
    const gl = add(head, new THREE.TorusGeometry(.125, .017, 8, 24), dark, s * .15, .04, .385); gl.rotation.y = s * .15;
    add(head, new THREE.BoxGeometry(.02, .02, .36), dark, s * .3, .06, .21).rotation.y = s * -.36;
    add(head, new THREE.CapsuleGeometry(.018, .11, 4, 8), hair, s * .15, .205, .36).rotation.z = Math.PI / 2 + s * .12;
  }
  add(head, new THREE.BoxGeometry(.06, .02, .02), dark, 0, .06, .4);
  const smile = add(head, new THREE.TorusGeometry(.1, .016, 6, 16, Math.PI), M(0x8a3c30), 0, -.155, .345); smile.rotation.z = Math.PI;
  // curls: deterministic scatter over the crown and back
  let seed = 67; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2, e = .1 + r() * 1.45, front = Math.cos(a) > .25;
    if (front && e < .78) continue;
    const c = Math.cos(e), q = .085 + r() * .06; add(head, S, hair, Math.sin(a) * c * .4, Math.sin(e) * .42 + .03, Math.cos(a) * c * .38, q, q, q);
  }
  add(head, S, hair, 0, .1, -.08, .4, .37, .36);
  // limbs
  const limb = (p, x, y, m, len, rad, end, endM) => { const g = new THREE.Group(); g.position.set(x, y, 0); p.add(g); add(g, new THREE.CapsuleGeometry(rad, len, 4, 10), m, 0, -len / 2, 0); const h = new THREE.Group(); h.position.y = -len - rad * .6; g.add(h); end(h, endM); return g; };
  const hand = (h) => add(h, S, skin, 0, -.03, 0, .1, .1, .1);
  const shoe = (h) => { add(h, S, white, 0, -.02, .06, .12, .085, .19); add(h, S, coral, 0, -.065, .06, .125, .045, .2); };
  const armL = limb(torso, .35, .36, knit, .26, .09, hand), armR = limb(torso, -.35, .36, knit, .26, .09, hand);
  const legL = limb(body, .15, .5, jeans, .24, .115, shoe), legR = limb(body, -.15, .5, jeans, .24, .115, shoe);
  root.userData = { body, torso, head, armL, armR, legL, legR };
  return root;
}
export function lookAt(root, x, y) { const h = root.userData.head; h.rotation.set(y, x, h.rotation.z); }
const L = (a, b, k) => a + (b - a) * k;
export function animDario(root, p, t, dt) {
  const u = root.userData, k = 1 - Math.exp(-18 * dt), sp = Math.hypot(p.vel.x, p.vel.z), ph = p.runPhase;
  let aL = 0, aR = 0, zL = .25, zR = -.25, lL = 0, lR = 0, lean = 0, by = 0, sq = 1, spin = 0, headX = 0;
  if (p.pose === 'sit') { lL = lR = -1.45; aL = aR = -.7; by = -.06; u.head.rotation.z *= .85; } // poses are for cutscenes
  else if (p.pose === 'offer') { aR = -1.5; zR = .1; u.head.rotation.z *= .85; }
  else if (p.pose === 'wow') { aL = aR = -.9; zL = -.35; zR = .35; by = Math.abs(Math.sin(t * 6)) * .03; headX = -.1; u.head.rotation.z = .12; }
  else if (p.celebrate > 0 || p.pose === 'dance') { // the 6-7 hands: palms up, weighing two options
    const w = Math.sin(t * 9) * .38; aL = -1.35 + w; aR = -1.35 - w; zL = .3; zR = -.3; by = Math.abs(Math.sin(t * 9)) * .04; u.head.rotation.z = Math.sin(t * 9) * .12;
  } else {
    u.head.rotation.z *= .85;
    if (p.grounded) {
      if (p.crouch) { sq = .68; aL = aR = .5; headX = -.15; }
      else if (sp > .6) { const a = Math.min(1, sp / 8); lL = Math.sin(ph) * 1.05 * a; lR = -lL; aL = -lL * .95; aR = lL * .95; lean = .2 * a; by = Math.abs(Math.cos(ph)) * .09 * a; }
      else { const b = Math.sin(t * 2.4); sq = 1 + b * .012; aL = aR = b * .05; headX = Math.sin(t * .8) * .05; }
    } else if (p.mode === 'pound') { sq = .8; lL = lR = -1.3; aL = aR = -2.5; spin = p.poundT < .22 ? p.poundT / .22 * Math.PI * 2 : 0; }
    else if (p.mode === 'dive') { lean = 1.45; aL = aR = -3; lL = lR = .2; zL = zR = 0; }
    else if (p.mode === 'wind') { const b = Math.sin(t * 7) * .15; aL = aR = -.2; zL = 1.5 + b; zR = -1.5 - b; lL = .3 + b; lR = -.3 - b; lean = .15; headX = -.3; }
    else if (p.mode === 'long') { lean = 1.0; aL = aR = -2.8; lL = .5; lR = .9; }
    else if (p.mode === 'triple' || p.mode === 'flip') { spin = Math.min(1, p.airT / .62) * Math.PI * 2 * (p.mode === 'flip' ? -1 : 1); lL = lR = -.9; aL = aR = -.8; }
    else { const up = p.vel.y > 0; aL = up ? -2.7 : -1.2; aR = up ? .5 : -1.2; zL = up ? .2 : 1; zR = up ? -.3 : -1; lL = up ? -.8 : .25; lR = up ? .5 : -.25; }
  }
  if (p.punchT > 0 && p.grounded) { aR = -1.6; zR = .1; aL = .7; lean = .25; }
  for (const [g, x, z] of [[u.armL, aL, zL], [u.armR, aR, zR], [u.legL, lL, 0], [u.legR, lR, 0]]) { g.rotation.x = L(g.rotation.x, x, k); g.rotation.z = L(g.rotation.z, z, k); }
  p.squash = L(p.squash ?? 1, 1, 1 - Math.exp(-12 * dt));
  const s = sq * p.squash; u.body.scale.y = L(u.body.scale.y, s, k); u.body.scale.x = u.body.scale.z = 1 + (1 - u.body.scale.y) * .5;
  u.head.rotation.x = headX; u.body.position.y = by;
  if (spin) { u.body.rotation.x = spin; u.body.position.y = .85 - Math.cos(spin) * .85; u.body.position.z = -Math.sin(spin) * .85; }
  else { u.body.rotation.x = L(u.body.rotation.x % (Math.PI * 2), lean, k); u.body.position.z = 0; }
}
