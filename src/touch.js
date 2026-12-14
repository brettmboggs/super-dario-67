// Touch controls. Left thumb moves, right thumb drags the camera, buttons do the rest.
// main.js calls showTouch() and readTouch() once per frame; the rest of the game never knows.
const $ = id => document.getElementById(id), REACH = 52, DEAD = .14, LINGER = 18; // stick travel in px, dead zone, frames a tapped crouch lasts
export const touch = { on: false };
const fingers = new Map(), held = { jump: 0, crouch: 0, punch: 0 }; let pressed = {}, stick = null, lookX = 0, lookY = 0, linger = 0, live = false, grounded = true, onPause = () => {};

export function setTouch(on) { if (touch.on === on) return; touch.on = on; document.body.classList.toggle('touch', on); }
function letGo() { fingers.clear(); pressed = {}; held.jump = held.crouch = held.punch = 0; lookX = lookY = linger = 0; stick = null; paint(); }
function paint() {
  for (const b of ['jump', 'crouch', 'punch']) $('b-' + b).classList.toggle('on', held[b] > 0);
  const s = $('stick'); s.classList.toggle('on', !!stick); s.style.left = stick ? stick.x0 + 'px' : ''; s.style.top = stick ? stick.y0 + 'px' : ''; s.firstElementChild.style.transform = stick ? `translate(${stick.dx}px,${stick.dy}px)` : '';
}
function under(x, y) { // nearest button, with a forgiving edge for thumbs
  let best = null, bd = 1.22; for (const b of ['jump', 'crouch', 'punch', 'pause']) { const r = $('b-' + b).getBoundingClientRect(), d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) / (r.width / 2); if (d < bd) { bd = d; best = b; } }
  return best;
}
function press(f, b) {
  // Sliding from crouch to another button keeps the crouch, so one thumb can long jump.
  for (const h of f.btns) if (h !== 'crouch' || b === 'crouch') drop(f, h);
  f.at = b; if (!f.btns.includes(b)) { f.btns.push(b); held[b]++; } pressed[b] = true; if (b === 'crouch') f.low = grounded;
}
function drop(f, b) { f.btns = f.btns.filter(q => q !== b); held[b]--; if (b === 'crouch' && f.low) linger = LINGER; }
function start(e) {
  e.preventDefault(); if (!live) return;
  const now = new Set([...e.touches].map(t => t.identifier)); for (const id of [...fingers.keys()]) if (!now.has(id)) end(id); // phones sometimes lose a lift
  for (const t of e.changedTouches) {
    const x = t.clientX, y = t.clientY, b = under(x, y), f = { x, y, btns: [], at: null, role: 'look' };
    if (b === 'pause') { onPause(); return; }
    if (document.body.classList.contains('scene')) { pressed.jump = true; continue; } // cutscene: tap anywhere to move on
    if (b) { f.role = 'btn'; press(f, b); } else if (x < innerWidth * .45 && !stick) { f.role = 'stick'; stick = { x0: x, y0: y, dx: 0, dy: 0 }; }
    fingers.set(t.identifier, f);
  }
  paint();
}
function move(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const f = fingers.get(t.identifier), x = t.clientX, y = t.clientY; if (!f) continue;
    if (f.role === 'stick') { const s = stick; let dx = x - s.x0, dy = y - s.y0; const d = Math.hypot(dx, dy); if (d > REACH) { const k = REACH / d; s.x0 = x - dx * k; s.y0 = y - dy * k; dx *= k; dy *= k; } s.dx = dx; s.dy = dy; } // the base trails a thumb that wanders
    else if (f.role === 'look') { lookX += x - f.x; lookY += y - f.y; }
    else { const b = under(x, y); if (b && b !== 'pause' && b !== f.at) press(f, b); else if (!b) f.at = null; }
    f.x = x; f.y = y;
  }
  paint();
}
function end(id) { const f = fingers.get(id); if (!f) return; fingers.delete(id); if (f.role === 'stick') stick = null; for (const b of f.btns) drop(f, b); }
export function setupTouch(pause) {
  onPause = pause; const el = $('touch'), lift = e => { e.preventDefault(); for (const t of e.changedTouches) end(t.identifier); paint(); }, o = { passive: false };
  el.addEventListener('touchstart', start, o); el.addEventListener('touchmove', move, o); el.addEventListener('touchend', lift, o); el.addEventListener('touchcancel', lift, o);
  addEventListener('pointerdown', e => setTouch(e.pointerType === 'touch'), true); // use whatever was used last
  addEventListener('keydown', e => { if (/^(Key|Arrow|Space|Shift|Control|Escape)/.test(e.code)) setTouch(false); }, true);
  setTouch(matchMedia('(pointer: coarse)').matches);
}
const label = (id, s) => { const e = $(id).firstElementChild; if (e.textContent !== s) e.textContent = s; };
export function showTouch(playing, onGround) {
  grounded = onGround; const v = touch.on && playing; if (v !== live) { live = v; letGo(); $('touch').style.display = v ? 'block' : 'none'; }
  if (v) { label('b-crouch', onGround ? 'Crouch' : 'Pound'); label('b-punch', onGround ? 'Punch' : 'Dive'); }
}
export function readTouch(frames) { // movement is -1..1, look is in pixels
  let x = 0, y = 0; if (stick) { const m = Math.hypot(stick.dx, stick.dy) / REACH, k = m < DEAD ? 0 : (m - DEAD) / (1 - DEAD) / m / REACH; x = stick.dx * k; y = -stick.dy * k; }
  const r = { x, y, lookX, lookY, jump: held.jump > 0, crouch: held.crouch > 0 || linger > 0, jumpP: !!pressed.jump, crouchP: !!pressed.crouch, punchP: !!pressed.punch };
  lookX = lookY = 0; pressed = {}; linger -= frames; return r;
}
