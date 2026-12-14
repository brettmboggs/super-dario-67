// Plays on a pretend phone with real touch events: every button, a whole climb, both boss fights, settings, pause.
import { open, OUT } from './h.mjs'; import { CHIP, brain, rocketBrain } from './bot.mjs'; const bad = []; const { b, pg } = await open({});
const cdp = await pg.context().newCDPSession(pg), ev = (f, a) => pg.evaluate(f, a), wait = ms => pg.waitForTimeout(ms), shot = n => pg.screenshot({ path: OUT + 'phone-' + n + '.png' });
const check = (n, ok, v = '') => { if (!ok) bad.push(n + ': ' + JSON.stringify(v)); console.log(ok ? 'ok  ' : 'FAIL', 'touch', n, JSON.stringify(v)); };
const down = new Map(); // finger id -> [x, y]
const send = (type, l = [...down]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([id, [x, y]]) => ({ id, x, y })) });
const put = async (id, x, y) => { const had = down.has(id); down.set(id, [x, y]); await send(had ? 'touchMove' : 'touchStart'); };
const lift = async id => { const p = down.get(id); if (down.delete(id)) await send('touchEnd', [[id, p]]); }; // touchEnd lists the fingers going up
const at = {}; const tap = async (n, id = 5) => { await put(id, ...at[n]); await lift(id); };
const tick = (n = 1) => ev(n => { for (let i = 0; i < n; i++) __g.tick(1 / 60); }, n);
const place = (l, x, y, z) => ev(([l, x, y, z]) => { if (l) __g.load(l); const p = __g.player; p.pos.set(x, y, z); p.vel.set(0, 0, 0); p.inv = p.celebrate = 0; p.hp = 6; p.yaw = Math.PI; __g.cam.yaw = 0; for (let i = 0; i < 20; i++) __g.tick(1 / 60); }, [l, x, y, z]);

// title and start, in real time
check('title shows thumbs', await ev(() => getComputedStyle(document.querySelector('.th')).display !== 'none' && getComputedStyle(document.querySelector('.kb')).display === 'none')); await shot('title');
await pg.tap('#start'); await wait(4300); await shot('castle');
for (const n of ['jump', 'crouch', 'punch', 'pause']) at[n] = await ev(n => { const r = document.querySelector('#b-' + n).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, n);
check('controls on screen', Object.values(at).every(([x, y]) => x > 0 && x < 844 && y > 0 && y < 390), at);
const z0 = await ev(() => __g.player.pos.z); await put(1, 150, 280); await put(1, 150, 210); await wait(700); await shot('run'); const z1 = await ev(() => __g.player.pos.z); await lift(1);
check('real-time run', z1 < z0 - 3, [z0, z1]);

// each control, one frame at a time
await ev(() => __g.manual(true)); await place('hub', 0, 1, 34); const st = () => ev(() => { const p = __g.player; return { mode: p.mode, y: p.pos.y, vy: p.vel.y, sp: Math.hypot(p.vel.x, p.vel.z), yaw: __g.cam.yaw, pitch: __g.cam.pitch, crouch: p.crouch, punch: p.punchT }; });
let a = await st(), c; await put(2, 600, 120); await put(2, 500, 150); await tick(); c = await st(); await lift(2); check('look', Math.abs(c.yaw - a.yaw) > .4 && c.pitch > a.pitch && c.mode === 'ground', [c.yaw, c.pitch]);
await put(1, 150, 280); await put(1, 150, 256); await tick(40); const slow = (await st()).sp; await put(1, 150, 180); await tick(40); const fast = (await st()).sp; await lift(1); await tick(30); check('walk, run, stop', slow > 1 && slow < 6 && fast > 8.5 && (await st()).sp < .1, [slow, fast]);
const peak = async hold => { await place(0, 0, 1, 34); await put(5, ...at.jump); let m = 0; for (let i = 0; i < 60; i++) { if (i === hold) await lift(5); await tick(); m = Math.max(m, (await st()).y); } return m; };
const lo = await peak(2), hi = await peak(30); check('short and tall jump', hi > 2.4 && lo > .5 && lo < hi - .6, [lo, hi]);
await place(0, 0, 1, 34); await tap('punch'); await tick(); check('punch', (await st()).punch > 0);
await place(0, 0, 1, 34); await tap('jump'); await tick(12); await tap('punch'); await tick(); check('dive', (await st()).mode === 'dive');
await place(0, 0, 1, 34); await tap('jump'); await tick(12); await tap('crouch'); await tick(); check('pound', (await st()).mode === 'pound');
await place(0, 0, 1, 34); await put(5, ...at.crouch); await tick(5); check('crouch', (await st()).crouch); await put(5, ...at.jump); await tick(); check('slide: backflip', (await st()).mode === 'flip'); await lift(5); await tick(90);
for (const how of ['slide', 'tap']) { await place(0, 0, 1, 40); await put(1, 150, 280); await put(1, 150, 200); await tick(30); if (how === 'slide') { await put(5, ...at.crouch); await tick(8); await put(5, ...at.jump); } else { await tap('crouch'); await tick(8); await put(5, ...at.jump); } await tick(); check(how + ': long jump', (await st()).mode === 'long', (await st()).mode); await lift(5); await lift(1); await tick(80); }
check('no stray clicks', await ev(() => __g.mode === 'play' && !document.pointerLockElement));

// Steer like a thumb: turn the wanted move into finger positions.
const BX = 150, BY = 270; let J = false;
async function thumbs(w) { // w: x, y, jump (held), jumpP
  const m = Math.hypot(w.x, w.y); if (m > .05) { if (!down.has(1)) await put(1, BX, BY); const r = (.14 + .86 * Math.min(1, m)) * 52 / m; await put(1, BX + w.x * r, BY - w.y * r); } else await lift(1);
  if (w.jumpP && J) { await lift(5); J = false; } if ((w.jump || w.jumpP) && !J) { await put(5, ...at.jump); J = true; } else if (!w.jump && !w.jumpP && J) { await lift(5); J = false; }
}
// climb Gradient Descent Hills from the first step to the summit Spark
await place('hills', 0, 1, 25); let hops = 0;
for (const [tx, ty, tz] of [[0, 2, 17.5], [0, 4, 12], [12, 4, 12], [12, 4, 5], [12, 6, 0], [8, 8, 0], [8, 8, -8], [0, 10, -8.6], [0, 12, -4.2], [-4.3, 12, -4.2], [-4.6, 14, 0], [0, 16, 0]]) {
  let ok = false; for (let f = 0, hold = 0; f < 700 && !ok; f++) {
    const w = await ev(([tx, ty, tz]) => { const p = __g.player, dx = tx - p.pos.x, dz = tz - p.pos.z, d = Math.hypot(dx, dz) || 1, go = d > .5 ? Math.min(1, d / 2) : 0, n = __g.world.topAt(p.pos.x + dx / d * .9, p.pos.z + dz / d * .9, 1e9).y; __g.cam.yaw = 0; p.inv = 1; return { x: dx / d * go, y: -dz / d * go, jumpP: p.grounded && (n < p.pos.y - 1 || n > p.pos.y + .4), done: (p.grounded && d < 1.1 && Math.abs(p.pos.y - ty) < .5) || p.celebrate > 0 }; }, [tx, ty, tz]);
    if (w.done) { ok = true; break; } if (w.jumpP) hold = 40; await thumbs({ ...w, jump: hold-- > 0 }); await tick();
  } if (ok) hops++; else break;
}
await thumbs({ x: 0, y: 0 }); for (let i = 0; i < 60 && !(await ev(() => !!__g.save.sparks['hills:top'])); i++) await tick(); check('climb to the Spark', hops === 12 && await ev(() => !!__g.save.sparks['hills:top']), hops);

// both bosses
async function fight(n, setup, brain, hp) { await setup(); let f = 0, v; for (; f < 60 * 60; f++) { v = await ev(brain); if (v.hp <= 0 || v.me <= 0) break; await thumbs(v); await tick(); if (f === 200) { await ev(() => __g.render()); await shot(n); } } await thumbs({ x: 0, y: 0 }); check(n + ' beaten', v.hp <= 0 && v.me > 0, { secs: Math.round(f / 60), health: v.me }); }
await fight('paperclip', () => place('boss', 0, 0, 10), () => { // keep away, hop the ring, stomp while dizzy
  const p = __g.player, b = __g.world.bs, g = b.g.position, dx = g.x - p.pos.x, dz = g.z - p.pos.z, d = Math.hypot(dx, dz) || 1; __g.cam.yaw = 0; let x = 0, z = 0, j = false, s = 1;
  const rd = b.rr > 0 ? Math.hypot(p.pos.x - b.rx, p.pos.z - b.rz) - b.rr : 99; if (p.grounded && rd > 0 && rd < 3.2) j = true;
  if (b.st === 'dizzy') { x = dx / d; z = dz / d; if (p.grounded && d < 4 && d > 1.5) j = true; if (d < .6) s = 0; } else if (d < 11) { x = -dx / d - p.pos.x * .09 + dz / d * .7; z = -dz / d - p.pos.z * .09 - dx / d * .7; }
  const m = Math.hypot(x, z) || 1; return { x: x / m * s, y: -z / m * s, jump: !p.grounded, jumpP: j, hp: b.hp, me: p.hp };
});
await fight('sam', () => place('hype', 0, 4.5, -137.5), () => { // sidestep the dash, bop him when he is out of breath
  const p = __g.player, b = __g.world.big, g = b.g.position, dx = g.x - p.pos.x, dz = g.z - p.pos.z, d = Math.hypot(dx, dz) || 1; __g.cam.yaw = 0; let x, z, j = false;
  if (b.st === 'puffed') { const s = p.grounded ? 1 : Math.min(1, d / 2); x = dx / d * s; z = dz / d * s; j = p.grounded && d < 4; }
  else if (b.st === 'dash') { const fx = Math.sin(b.a), fz = Math.cos(b.a), o = -dx * fz + dz * fx, k = o >= 0 ? 1 : -1; x = fz * k; z = -fx * k; if (Math.abs(p.pos.x + x) > 14.5 || Math.abs(p.pos.z + z + 147) > 14.5) { x = -x; z = -z; } }
  else { x = -p.pos.x / 6; z = (-147 - p.pos.z) / 6; if (d < 7) { x = -dx / d; z = -dz / d; } if (Math.abs(p.pos.x + x) > 14.5) x = 0; if (Math.abs(p.pos.z + z + 147) > 14.5) z = 0; }
  const m = Math.max(1, Math.hypot(x, z)); return { x: x / m, y: -z / m, jump: !p.grounded, jumpP: j, hp: b.hp, me: p.hp };
});

// the Chip story by thumb: every map, a scene tapped through, and the rocket
await ev(`window.brain = ${brain}; window.rocketBrain = ${rocketBrain}`);
for (const [id, pts] of Object.entries(CHIP)) {
  await place(id, ...pts[0]); let n = 1, climbs = 0; for (; n < pts.length; n++) { let ok = false; for (let f = 0; f < 60 * 20 && !ok; f++) { const v = await ev(q => { __g.player.hp = 6; return brain(q); }, pts[n]); if (v.done) ok = true; else { await thumbs(v); await tick(); } } if (!ok) { if (climbs++ > 1) break; const y = await ev(() => __g.player.pos.y); while (n > 1 && pts[n - 1][1] > y + .5) n--; n = Math.max(0, n - 2); } }
  await thumbs({ x: 0, y: 0 }); check('climb ' + id, n === pts.length, [n - 1, pts.length - 1]);
}
await place('gala', 0, 14.1, -147); await tick(5); const busy = () => ev(() => __g.story.busy); let taps = 0; check('scene starts', await busy()); await ev(() => __g.render()); await shot('scene');
for (; taps < 40 && await busy(); taps++) { await tick(20); await put(5, 420, 150); await tick(); await lift(5); await tick(2); } check('tap through a scene', taps >= 13 && taps < 40 && await ev(() => __g.save.gala === 1), taps);
await fight('rocket', () => place('mars', 0, 16.1, -138), rocketBrain); check('rescue scene', await busy()); await ev(() => { __g.load('hub'); __g.save.letters = { minimum: 1, tower: 1, storage: 1 }; __g.save.rail = 1; __g.save.sparks['boss:top'] = 1; }); // the longest pause menu there is

// signs, pause, settings, and switching to a keyboard
await place('hub', 5, 1, 38); await wait(250); await ev(() => __g.render()); await shot('sign'); check('signs talk about thumbs', await ev(() => /left thumb/.test(document.querySelector('#sign').textContent) && !/WASD|[{}|]/.test(document.querySelector('#sign').textContent)));
await ev(() => __g.manual(false)); await put(1, 150, 280); await put(1, 150, 220); await put(5, ...at.pause); await lift(5); await wait(200); check('pause', await ev(() => __g.mode) === 'pause'); await lift(1); await shot('pause');
const drag = async (id, k) => { const r = await ev(id => { const r = document.querySelector(id).getBoundingClientRect(); return [r.x, r.y + r.height / 2, r.width]; }, id); await put(7, r[0] + r[2] / 2, r[1]); await put(7, r[0] + r[2] * k, r[1]); await lift(7); };
await drag('#vol', .4); await drag('#cams', .8); const prefs = () => ev(() => [document.querySelector('#volv').textContent, document.querySelector('#camsv').textContent]), p1 = await prefs(); check('sliders move', p1[0] !== '100%' && p1[1] !== '100%', p1);
const inMenu = await ev(() => [...document.querySelectorAll('#pause button, #pause input, #pause h1')].filter(e => e.offsetParent).every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; })); check('pause menu fits', inMenu, await ev(() => document.querySelector('#plist').innerText.split('\n').length));
await pg.tap('#resume'); await wait(300); check('resume', await ev(() => __g.mode === 'play' && __g.input.x === 0 && __g.input.y === 0));
await pg.keyboard.press('KeyD'); await wait(100); check('keyboard hides buttons', await ev(() => document.querySelector('#touch').style.display) === 'none'); await pg.touchscreen.tap(400, 100); await wait(100); check('touch brings them back', await ev(() => document.querySelector('#touch').style.display) === 'block');
await pg.reload(); await wait(700); const p2 = await prefs(); check('settings saved', '' + p1 === '' + p2, p2); await pg.setViewportSize({ width: 390, height: 844 }); await wait(300); await shot('title-tall'); await pg.tap('#start'); await wait(4300); await shot('tall'); await pg.tap('#touch', { position: { x: at.x || 345, y: 35 } }).catch(() => {}); await wait(300); await shot('pause-tall'); check('tall pause menu fits', await ev(() => __g.mode === 'pause' && [...document.querySelectorAll('#pause button, #pause input, #pause h1')].filter(e => e.offsetParent).every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; })));
bad.push(...pg.errs); await b.close(); console.log(bad.length ? 'FAILED\n' + bad.join('\n') : 'touch controls ok'); process.exit(bad.length ? 1 : 0);
