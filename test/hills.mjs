// Plays the big missions in Gradient Descent Hills: the Local Maximum, the race, the lake. Then checks the door and old saves.
import { open, OUT } from './h.mjs'; import { brain } from './bot.mjs'; const bad = [];
const { b, pg } = await open(); const ev = (f, a) => pg.evaluate(f, a);
const check = (n, ok, v = '') => { if (!ok) bad.push(n + ': ' + JSON.stringify(v)); console.log(ok ? 'ok  ' : 'FAIL', n, JSON.stringify(v)); };
const setup = async () => { await ev(() => document.querySelector('#start').click()); await pg.waitForTimeout(4300); await ev(`window.brain = ${brain}`); await ev(() => { __g.manual(true); window.K = null; window.press = null;
  __g.input.bot = () => { const o = { x: 0, y: 0, jump: false, crouch: false, camX: 0, camY: 0, ...K, ...press }; press = null; return o; };
  window.run = (n, f) => { for (let i = 0; i < n; i++) { f && f(i); __g.tick(1 / 60); } }; window.put = (x, y, z) => { const p = __g.player; p.pos.set(x, y, z); p.vel.set(0, 0, 0); p.inv = p.celebrate = p.stun = 0; p.hp = 6; run(20); }; }); };
await setup();
// the climb, step by step: the same numbers as maxStep in src/maps-hills.js
const turn = i => .35 + i * .628, step = i => [Math.sin(turn(i)) * 10.5, 12 + i * 1.8, -118 + Math.cos(turn(i)) * 10.5];
const MAX = [[2, .1, -88], [0, 2, -95.5], [-7, 4, -95.5], [-7, 6, -101], [16.5, 6, -103], [16.5, 7.8, -113], [16.5, 9.6, -119], [16.5, 11, -125], [11.5, 12, -125], [11.5, 12, -112], ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(step), [-1, 30, -114.5]];
const LAKE = [[-60, 0, -60], [-69.5, .1, -69.5], [-76, .3, -76], [-83, .6, -83], [-76, .3, -76], [-69.5, .1, -69.5], [-64, 0, -64]];
const climb = (pts) => ev(pts => { const p = __g.player, w = __g.world, out = []; w.mobs.length = 0; const g = pts[0]; put(g[0], w.topAt(g[0], g[2]).y + .1, g[2]); let falls = 0;
  for (let i = 1; i < pts.length; i++) { const t = [...pts[i]]; if (t[1] === 0) t[1] = w.topAt(t[0], t[2]).y; let ok = false, f = 0; for (; f < 60 * 20 && !ok; f++) { const v = brain(t); if (v.done) { ok = true; break; } K = v; run(1); if (p.grounded && p.pos.y < t[1] - 3.5 && falls < 4 && i > 1) { falls++; let j = i - 1; while (j > 0 && pts[j][1] > p.pos.y + .5) j--; i = j; break; } }
    if (ok) out.push([i, 1]); else if (f >= 60 * 20) { out.push([i, 0, p.pos.toArray().map(v => v.toFixed(1)).join()]); p.pos.set(t[0], t[1] + .3, t[2]); p.vel.set(0, 0, 0); } }
  K = null; return { hops: out.filter(h => h[1]).length, stuck: out.filter(h => !h[1]), falls }; }, pts);
await ev(() => __g.load('hills')); let r = await climb(MAX); check('climb the Local Maximum', !r.stuck.length && r.falls < 3, r);
check('its Spark', await ev(() => { K = { y: 1 }; run(60); K = null; return __g.save.sparks['hills:max'] === 1; }));
await ev(() => __g.load('hills')); r = await climb(LAKE); check('cross the lake and back', !r.stuck.length && !r.falls, r);
const swim = await ev(() => { __g.load('hills'); __g.world.mobs.length = 0; put(-85, 1, -50); const p = __g.player; let dips = 0, deep = 9, z = p.pos.z; run(330, () => { __g.cam.yaw = 0; K = { y: 1 }; if (p.pos.z > z + .2) dips++; z = p.pos.z; deep = Math.min(deep, p.pos.y); }); K = null; run(30); return { dips, deep: +deep.toFixed(1), hp: p.hp, y: +p.pos.y.toFixed(1), shore: +Math.hypot(p.pos.x + 85, p.pos.z + 85).toFixed(1) }; });
check('the lake puts you back on shore, unhurt', swim.dips > 0 && swim.deep > -2.5 && swim.hp === 6 && swim.y > -1.3 && swim.shore > 22, swim);
// the race: stand still and lose, then run and win, then win again for a time
const lose = await ev(() => { __g.load('hills'); delete __g.save.sparks['hills:race']; put(-3.5, 2, 79); run(60); const st = __g.world.rc.st; run(60 * 34); return { st, won: __g.world.rc.won, spark: __g.save.sparks['hills:race'], toast: document.querySelector('#toast').textContent, ui: document.querySelector('#race').style.display }; });
check('standing still loses the race', lose.st === 'ready' && lose.won === false && !lose.spark && lose.ui === 'none', lose);
const race = shot => ev(shot => { const p = __g.player, w = __g.world, r = w.rc; put(0, 2, 70); put(-3.5, 2, 79); let f = 0, hold = 0, ui = ''; for (; f < 60 * 60 && r.st !== 'done'; f++) { const g = r.gates[r.next % r.gates.length], dx = g.x - p.pos.x, dz = g.z - p.pos.z, d = Math.hypot(dx, dz) || 1; __g.cam.yaw = 0; const a = w.topAt(p.pos.x + dx / d * 1.2, p.pos.z + dz / d * 1.2).y; if (p.grounded && a > p.pos.y + .4) { press = { jumpP: true }; hold = 25; } K = { x: dx / d, y: -dz / d, jump: hold-- > 0 }; run(1); if (f === 900) { ui = document.querySelector('#race').textContent; if (shot) __g.render(); } if (f === 900 && shot) break; } if (shot) return ui; K = null; run(60); return { secs: +(f / 60).toFixed(1), won: r.won, ui, spark: __g.save.sparks['hills:race'], best: __g.save.best?.race }; }, shot);
const win = await race(); check('running it wins the race', win.won && win.spark === 1 && win.best > 10, win);
await ev(() => run(400)); const again = await race(); check('race again for a time', again.won && again.best <= win.best && await ev(() => Object.keys(__g.save.sparks).filter(k => k === 'hills:race').length === 1), again);
await ev(() => run(400)); await race(true); await pg.screenshot({ path: OUT + 'race.png' });
check('leaving mid-race is clean', await ev(() => { __g.load('hub'); run(30); return document.querySelector('#race').style.display === 'none'; }));
// every token is above the water and can be picked up; nothing is buried
check('no token is buried or under water', await ev(() => { __g.load('hills'); const w = __g.world; return w.tokens.filter(t => { const g = t.g.position, top = w.def.height(g.x, g.z); return g.y < top + .4 || w.pools.some(q => Math.hypot(g.x - q.x, g.z - q.z) < q.r && g.y < q.y + .5); }).length; }) === 0);
// running out of health before any checkpoint starts you again, and the screen comes back
for (const w of ['hills', 'foundry', 'clouds']) { await ev(w => { __g.load(w); put(...__g.world.def.spawn); const p = __g.player; p.hp = 1; for (let i = 0; i < 900 && p.hp > 0; i++) { p.pos.set(0, -60, 0); p.grounded = false; p.inv = 0; if (w === 'hills') { const g = __g.world.mobs[0].g.position; p.pos.set(g.x, g.y + .1, g.z); p.vel.set(0, 0, 0); p.inv = 0; } run(1); } }, w); await pg.waitForTimeout(1500); check('start again after running out of health in ' + w, await ev(() => __g.player.hp === 6 && document.querySelector('#fade').style.opacity === '0'), await ev(() => __g.player.hp)); }
// saves and the door
const start = async s => { await ev(s => localStorage.setItem('super-dario-67', JSON.stringify(s)), s); await pg.reload(); await pg.waitForTimeout(600); await setup(); };
const door = () => ev(() => { __g.load('hub'); put(0, .2, -38.5); run(10); const text = document.querySelector('#sign').textContent; put(0, .2, -36); K = { y: 1 }; run(90); K = null; return text; }), where = async () => { await pg.waitForTimeout(700); return ev(() => __g.world.id); };
const six = Object.fromEntries(['hills', 'foundry', 'clouds'].flatMap(w => [[w + ':top', 1], [w + ':tokens', 1]]));
await start({ sparks: six, tokens: { hills: { n: 71, got: [...Array(60).keys()] } } }); check('an old save with 6 Sparks still opens the door', (await door(), await where()) === 'boss');
check('old tokens stay collected', await ev(() => { __g.load('hills'); return __g.world.count === 71 && __g.world.tokens.filter(t => t.got).length === 60; }));
await start({ sparks: { ...six, 'boss:top': 1 }, rail: 1 }); check('a finished old save still opens the door', (await door(), await where()) === 'boss');
await start({ sparks: { 'hills:top': 1, 'hills:race': 1, 'hills:max': 1, 'hills:tokens': 1, 'hills:more': 1, 'foundry:top': 1 } }); const t = await door(); check('Sparks from one world are not enough', await where() === 'hub' && /You have 3/.test(t) && !/Hills/.test(t) && /Foundry: tokens/.test(t), t);
await start({ sparks: { 'hills:tokens': 1 }, tokens: { hills: { n: 170, got: [] } } }); await ev(() => __g.load('hills')); await pg.waitForTimeout(1500); check('167 tokens give a Spark', await ev(() => __g.save.sparks['hills:more'] === 1));
bad.push(...pg.errs); await b.close(); console.log(bad.length ? 'FAILED\n' + bad.join('\n') : 'hills ok'); process.exit(bad.length ? 1 : 0);
