// Whole-game check: moves, paintings, tokens, hazards, boss, ending, save.
import { open, OUT } from './h.mjs'; const bad = []; const { b, pg } = await open();
await pg.evaluate(() => document.querySelector('#start').click()); await pg.waitForTimeout(2600);
const want = {
  'door locked': v => v[2] === 'hub', 'painting hills': v => v === 'hills', 'painting foundry': v => v === 'foundry', 'painting clouds': v => v === 'clouds',
  'tokens hills': v => v.count >= 67 && !v.missed, 'tokens foundry': v => v.count >= 67 && !v.missed, 'tokens clouds': v => v.count >= 67 && !v.missed,
  hazards: v => v.lava[0] < 6 && v.spinner < 6 && v.fell[0] < 6 && v.touch < 6 && v.stomp[1] < v.stomp[0], sparks: v => v === 6, 'boss entered': v => v === 'boss',
  fight: v => v.bossHp === 0, finish: v => v === 7, mode: v => v === 'win', 'after win': v => v[0] === 'play' && v[1] === 'hub', 'saved after reload': v => v === 7,
  moves: v => v.jump.h > 2 && v.triple.h > 4.5 && v.long.d > 9 && v.flip.h > 4 && v.pound.modes.includes('pound') && v.dive.modes.includes('dive'),
};
const log = (n, v) => { const ok = want[n](v); if (!ok) bad.push(n + ': ' + JSON.stringify(v)); console.log(ok ? 'ok  ' : 'FAIL', n, JSON.stringify(v)); };
const ev = (f, a) => pg.evaluate(f, a);
await ev(() => { __g.manual(true); window.I = { x: 0, y: 0, jump: false, crouch: false, camX: 0, camY: 0 }; __g.input.bot = () => ({ ...I, ...(window.once ? (() => { const o = once; once = null; return o; })() : {}) }); window.run = (n, f) => { for (let i = 0; i < n; i++) { f && f(i); __g.tick(1 / 60); } }; window.put = (x, y, z, yaw = 0) => { const p = __g.player; p.pos.set(x, y, z); p.vel.set(0, 0, 0); p.yaw = yaw + Math.PI; __g.cam.yaw = yaw; p.inv = 0; p.hp = 6; p.celebrate = 0; run(20); }; });
// moves: peak height / distance
log('moves', await ev(() => { const p = __g.player, r = {}; const peak = (n, f) => { let m = 0, y0 = p.pos.y; const s = p.pos.clone(), modes = new Set(); run(n, i => { f(i); m = Math.max(m, p.pos.y - y0); modes.add(p.mode); }); return { h: +m.toFixed(1), d: +Math.hypot(p.pos.x - s.x, p.pos.z - s.z).toFixed(1), modes: [...modes].join() }; };
  put(0, 1, 34); r.jump = peak(50, i => { I.jump = true; if (i === 1) once = { jumpP: true }; }); I.jump = false;
  put(0, 1, 34); I.crouch = true; run(5); r.flip = peak(70, i => { if (i === 1) once = { jumpP: true }; }); I.crouch = false;
  put(0, 1, 40); I.y = 1; run(30); I.crouch = true; r.long = peak(50, i => { if (i === 1) once = { jumpP: true }; }); I.crouch = false; I.y = 0;
  put(0, 1, 40); I.y = 1; run(30); I.y = -1; r.side = peak(40, i => { if (i === 1) once = { jumpP: true, y: -1 }; }); I.y = 0;
  put(0, 1, 34); r.pound = peak(60, i => { if (i === 1) once = { jumpP: true }; if (i === 14) once = { crouchP: true, crouch: true }; });
  put(0, 1, 34); r.dive = peak(60, i => { if (i === 1) once = { jumpP: true }; if (i === 12) once = { punchP: true }; });
  put(0, 1, 40); I.y = 1; run(20); r.triple = peak(170, i => { I.jump = true; if (p.grounded) once = { jumpP: true }; }); I.y = 0; I.jump = false;
  put(0, 2, -30); put(-15, 1, -35); I.x = -1; r.wall = peak(40, i => { if (i === 1) once = { jumpP: true, jump: true }; if (i === 22) once = { jumpP: true }; }); I.x = 0; return r; }));
log('door locked', await ev(() => { put(0, 1, -36); I.y = 1; run(90); I.y = 0; return [__g.player.pos.z.toFixed(1), document.querySelector('#sign').textContent, __g.world.id]; }));
for (const [n, x, z, d] of [['hills', -12, -14, -1], ['foundry', 12, -14, 1], ['clouds', -12, -28, -1]]) {
  await ev(([x, z, d]) => { __g.load('hub'); put(x, 1, z); I.x = d; run(60); I.x = 0; }, [x, z, d]); await pg.waitForTimeout(700);
  log('painting ' + n, await ev(() => __g.world.id));
  log('tokens ' + n, await ev(() => { const w = __g.world; let un = 0; for (const t of w.tokens) { const g = t.g.position; const before = w.count; __g.player.pos.set(g.x, g.y - .8, g.z); __g.player.vel.set(0, 0, 0); __g.player.inv = 1; __g.player.celebrate = 0; __g.tick(1 / 120); if (!t.got) un++; } return { count: w.count, missed: un, sparks: Object.keys(__g.save.sparks) }; }));
  await ev(n => { const s = __g.world.sparks[0]; __g.player.celebrate = 0; __g.player.pos.copy(s.m.position); __g.player.pos.y -= .9; __g.tick(1 / 60); __g.load(n); }, n);
}
log('hazards', await ev(() => { const r = {}, p = __g.player; __g.load('foundry'); put(0, 4, 4); p.pos.set(8, 3, 4); p.vel.set(0, 0, 0); run(60); r.lava = [p.hp, p.pos.toArray().map(v => +v.toFixed(1))]; put(3.5, 6, -55); run(200); r.spinner = p.hp; __g.load('clouds'); run(20); p.pos.set(40, 0, 0); run(150); r.fell = [p.hp, p.pos.toArray().map(v => +v.toFixed(1))];
  __g.load('hills'); run(5); const m = __g.world.mobs[0], n0 = __g.world.mobs.length; m.g.position; put(m.g.position.x, m.g.position.y + 4, m.g.position.z); p.pos.x = m.g.position.x; p.pos.z = m.g.position.z; run(50); r.stomp = [n0, __g.world.mobs.length, p.hp]; const q = __g.world.mobs[1].g.position; put(q.x, q.y + .2, q.z + 1.9); run(120); r.touch = p.hp; return r; }));
log('sparks', await ev(() => Object.keys(__g.save.sparks).length));
await ev(() => { __g.load('hub'); put(0, 1, -34); I.y = 1; run(90); I.y = 0; }); await pg.waitForTimeout(700); log('boss entered', await ev(() => __g.world.id));
// fight: run from the boss, jump the ring, then stomp while dizzy
const fight = await ev(() => { const p = __g.player, w = __g.world, b = w.bs; let dmg = 0, hp = p.hp, f = 0, hits = []; for (; f < 60 * 90 && b.hp > 0; f++) { const g = b.g.position, dx = g.x - p.pos.x, dz = g.z - p.pos.z, d = Math.hypot(dx, dz); __g.cam.yaw = 0; let ux = dx / (d || 1), uz = dz / (d || 1), s = 0, j = false;
    if (b.st === 'dizzy') { s = 1; const rd = b.rr > 0 ? Math.hypot(p.pos.x - b.rx, p.pos.z - b.rz) - b.rr : 99; if (p.grounded && ((rd > 0 && rd < 3.2) || (d < 4 && d > 1.5))) j = true; if (d < .6) s = 0; } else { if (d < 9) s = -1; const r = Math.hypot(p.pos.x, p.pos.z); if (r > 16) { ux = p.pos.x / r * .8 + p.pos.z / r; uz = p.pos.z / r * .8 - p.pos.x / r; s = -.8; } }
    const m = Math.hypot(ux, uz) || 1; I.x = ux / m * s; I.y = -uz / m * s; I.jump = true; if (j) once = { jumpP: true }; const h0 = b.hp; run(1); if (b.hp < h0) hits.push((f / 60).toFixed(1)); if (p.hp < hp) dmg += hp - p.hp; hp = p.hp; if (p.hp <= 0) break; } I.x = I.y = 0; I.jump = false; return { secs: (f / 60).toFixed(0), bossHp: b.hp, hits, dmg, hp: p.hp }; });
log('fight', fight);
log('finish', await ev(() => { if (__g.world.bs.hp > 0) return 'boss not beaten'; run(150); const s = __g.world.sparks[0]; if (!s) return 'no spark'; put(3, 0, 0); I.x = -1; run(40); I.x = 0; return Object.keys(__g.save.sparks).length; }));
await ev(() => __g.manual(false)); await pg.waitForTimeout(1200); await pg.screenshot({ path: OUT + 'six.png' }); await pg.waitForTimeout(4200); await pg.screenshot({ path: OUT + 'win.png' }); log('mode', await ev(() => __g.mode));
await pg.click('#again'); await pg.waitForTimeout(900); log('after win', await ev(() => [__g.mode, __g.world.id])); await ev(() => { __g.input.bot = () => ({ x: 0, y: 0 }); }); await pg.keyboard.press('KeyP'); await pg.waitForTimeout(300); await pg.screenshot({ path: OUT + 'pause.png' });
await pg.reload(); await pg.waitForTimeout(600); log('saved after reload', await ev(() => Object.keys(__g.save.sparks).length));
bad.push(...pg.errs); await b.close();
console.log(bad.length ? 'FAILED\n' + bad.join('\n') : 'PASSED'); process.exit(bad.length ? 1 : 0);
