import * as THREE from 'three';
const cache = {};
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const kinds = {
  grass(g, w) { // soft checker with blades
    g.fillStyle = '#63c04d'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#6ecb57'; g.fillRect(0, 0, w / 2, w / 2); g.fillRect(w / 2, w / 2, w / 2, w / 2);
    for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < .5 ? '#58b144' : '#7dd866'; g.fillRect(rnd(0, w), rnd(0, w), 2, rnd(3, 8)); }
  },
  stone(g, w) {
    g.fillStyle = '#b9ab98'; g.fillRect(0, 0, w, w);
    for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) {
      const x = c * w / 2 + (r % 2) * w / 4, y = r * w / 4;
      g.fillStyle = `hsl(34 ${rnd(16, 24)}% ${rnd(70, 79)}%)`; g.fillRect(x + 3, y + 3, w / 2 - 6, w / 4 - 6);
    }
  },
  dirt(g, w) {
    g.fillStyle = '#b9824f'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 70; i++) { g.fillStyle = Math.random() < .5 ? '#a87243' : '#c99460'; g.beginPath(); g.arc(rnd(0, w), rnd(0, w), rnd(3, 11), 0, 7); g.fill(); }
  },
  metal(g, w) {
    g.fillStyle = '#5d6679'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#6f798e'; g.fillRect(6, 6, w - 12, w - 12);
    g.strokeStyle = '#59627a'; g.lineWidth = 5;
    for (let i = -w; i < w * 2; i += 32) { g.beginPath(); g.moveTo(i, 10); g.lineTo(i + w, w - 10); g.stroke(); }
    g.fillStyle = '#a9b4ca'; for (const [x, y] of [[18, 18], [w - 18, 18], [18, w - 18], [w - 18, w - 18]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
  },
  rack(g, w) { // server rack face
    g.fillStyle = '#20242f'; g.fillRect(0, 0, w, w);
    for (let y = 8; y < w; y += 40) {
      g.fillStyle = '#343b4c'; g.fillRect(8, y, w - 16, 32);
      g.fillStyle = '#171a22'; for (let x = 20; x < w * .6; x += 12) g.fillRect(x, y + 8, 6, 16);
      for (let i = 0; i < 5; i++) { g.fillStyle = ['#4ff08c', '#4ff08c', '#ffb347', '#5bc8ff'][Math.random() * 4 | 0]; g.fillRect(w * .66 + i * 14, y + 12, 8, 8); }
    }
  },
  cloud(g, w) {
    g.fillStyle = '#f4f8ff'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(190,212,245,${rnd(.1, .35)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, w), rnd(10, 38), 0, 7); g.fill(); }
  },
  lava(g, w) {
    g.fillStyle = '#ff5a1f'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 40; i++) { g.fillStyle = ['#ff8a2b', '#ffc24a', '#e23b12'][Math.random() * 3 | 0]; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, w), rnd(8, 36), rnd(5, 16), rnd(0, 3), 0, 7); g.fill(); }
  },
  warn(g, w) {
    g.fillStyle = '#ffcf3f'; g.fillRect(0, 0, w, w); g.fillStyle = '#2b2b33';
    for (let i = -w; i < w * 2; i += w / 2) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w / 4, 0); g.lineTo(i + w / 4 + w, w); g.lineTo(i + w, w); g.fill(); }
  },
  ice(g, w) {
    g.fillStyle = '#b9e6fa'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(255,255,255,${rnd(.25, .8)})`; g.lineWidth = rnd(1, 5); const x = rnd(0, w), y = rnd(0, w), l = rnd(12, 60); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - l * .7); g.stroke(); }
  },
  snow(g, w) { g.fillStyle = '#f3f9ff'; g.fillRect(0, 0, w, w); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(170,205,240,${rnd(.12, .35)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, w), rnd(2, 12), 0, 7); g.fill(); } },
  mars(g, w) { // rust, pebbles and the odd tiny crater
    g.fillStyle = '#d0744a'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 60; i++) { g.fillStyle = ['#c2663e', '#dc8459', '#b85c38'][Math.random() * 3 | 0]; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, w), rnd(4, 18), rnd(3, 9), 0, 0, 7); g.fill(); }
    for (let i = 0; i < 5; i++) { const x = rnd(30, w - 30), y = rnd(30, w - 30), r = rnd(8, 20); g.fillStyle = '#b05632'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#e2946a'; g.beginPath(); g.arc(x + 2, y + 3, r * .75, 0, 7); g.fill(); }
  },
  rock(g, w) { g.fillStyle = '#6d5f9c'; g.fillRect(0, 0, w, w); for (let i = 0; i < 60; i++) { g.fillStyle = ['#625490', '#7a6cab', '#574a82'][Math.random() * 3 | 0]; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, w), rnd(6, 26), rnd(4, 14), rnd(0, 3), 0, 7); g.fill(); } },
  tile(g, w) {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#f3e3cb' : '#d97757'; g.fillRect(i * w / 2, j * w / 2, w / 2, w / 2); }
    g.strokeStyle = 'rgba(80,40,20,.25)'; g.lineWidth = 4; g.strokeRect(0, 0, w / 2, w / 2); g.strokeRect(w / 2, w / 2, w / 2, w / 2);
  },
};
export function tex(kind) {
  if (!cache[kind]) { const t = canvasTex(256, 256, kinds[kind]); t.wrapS = t.wrapT = THREE.RepeatWrapping; cache[kind] = t; }
  return cache[kind];
}
const mats = {};
export function mat(kind, color = 0xffffff) {
  const k = kind + color;
  return mats[k] ||= new THREE.MeshLambertMaterial({ map: kinds[kind] ? tex(kind) : null, color,
    emissive: kind === 'lava' ? 0xff4a10 : 0, emissiveMap: kind === 'lava' ? tex('lava') : null, emissiveIntensity: .8 });
}
// Box whose texture repeats by world size instead of stretching.
export function boxGeo(w, h, d, s = 4) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const n = f * 4 + i; uv.setXY(n, uv.getX(n) * dims[f][0] / s, uv.getY(n) * dims[f][1] / s); }
  return g;
}
