// Plays the Chip story: routes first, then scenes, boss, saves.
import { open, OUT } from './h.mjs'; import { CHIP, brain, rocketBrain } from './bot.mjs'; const bad = [];
const { b, pg } = await open(); const ev = (f, a) => pg.evaluate(f, a);
await ev(() => document.querySelector('#start').click()); await pg.waitForTimeout(4300); await ev(() => __g.manual(true)); await ev(`window.brain = ${brain}; window.rocketBrain = ${rocketBrain}`);
const check = (n, ok, v = '') => { if (!ok) bad.push(n + ': ' + JSON.stringify(v)); console.log(ok ? 'ok  ' : 'FAIL', n, JSON.stringify(v)); };
for (const [id, pts] of Object.entries(CHIP)) {
  const r = await ev(([id, pts]) => {
    __g.load(id); const p = __g.player, w = __g.world, out = []; p.pos.set(...pts[0]); let hurts = 0, climbs = 0;
    for (let i = 1; i < pts.length; i++) { const from = p.pos.clone(); let ok = false, f = 0, hp = p.hp; const miss = [];
      for (; f < 60 * 20 && !ok; f++) { let v = brain(pts[i]); if (v.done) { ok = true; break; } __g.input.bot = () => ({ ...v, crouch: false, camX: 0, camY: 0 }); if (w.id === 'mars') p.inv = p.inv; __g.tick(1 / 60); if (p.hp < hp) { hurts++; miss.push(p.pos.toArray().map(v => v.toFixed(1)).join()); } hp = p.hp = Math.max(p.hp, 3); }
      if (!ok && climbs < 2) { climbs++; let j = i - 1; while (j > 0 && pts[j][1] > p.pos.y + .5) j--; i = j - 1; continue; } // fell to a lower level: climb back up from there, like a player
      out.push({ i, ok, s: +(f / 60).toFixed(1), miss, at: ok ? 0 : p.pos.toArray().map(v => v.toFixed(1)).join() }); if (!ok) { p.pos.set(pts[i][0], pts[i][1] + .3, pts[i][2]); p.vel.set(0, 0, 0); } }
    return { out, hurts };
  }, [id, pts]);
  for (const h of r.out) if (!h.ok || h.miss.length > 3) bad.push(id + ' hop ' + h.i + (h.ok ? ' is too hard: ' + h.miss : ' stuck at ' + h.at)); console.log(id, r.out.filter(h => h.ok).length + '/' + r.out.length, 'hops, hurt', r.hurts, JSON.stringify(r.out.filter(h => !h.ok || h.miss.length || h.s > 6)));
}
// ---------- the story, from a fresh save ----------
await ev(() => {
  window.K = null; window.press = null; __g.input.bot = () => { const o = { x: 0, y: 0, jump: false, crouch: false, camX: 0, camY: 0, ...K, ...press }; press = null; return o; };
  window.run = (n, f) => { for (let i = 0; i < n; i++) { f && f(i); __g.tick(1 / 60); } };
  window.put = (x, y, z) => { const p = __g.player; p.pos.set(x, y, z); p.vel.set(0, 0, 0); p.inv = p.celebrate = 0; p.hp = 6; run(20); };
  window.words = () => document.querySelector('#words').textContent;
  window.scene = fast => { const seen = []; for (let i = 0; i < 60 * 120 && __g.story.busy; i++) { if (seen.at(-1) !== words()) seen.push(words()); if (fast) press = { jumpP: true }; run(1); } return seen.length; }; // play a scene out, or skip through it
  window.pound = (x, z) => { const w = __g.world; w.mobs = w.mobs.filter(m => Math.hypot(m.g.position.x - x, m.g.position.z - z) > 9); const y = __g.world.topAt(x, z).y; put(x, y + .1, z); press = { jumpP: true }; K = { jump: true }; run(14); press = { crouchP: true, crouch: true }; run(50); K = null; };
  window.sweep = () => { const w = __g.world, p = __g.player; let missed = 0; for (const t of w.tokens) { const g = t.g.position; p.pos.set(g.x, g.y - .8, g.z); p.vel.set(0, 0, 0); p.inv = 1; p.celebrate = 0; p.hp = 6; __g.tick(1 / 120); if (!t.got) missed++; if (__g.story.busy) scene(true); } return { count: w.count, missed }; };
});
const fade = () => pg.waitForTimeout(700), fresh = async s => { await ev(s => { __g.manual(false); localStorage.setItem('super-dario-67', JSON.stringify(s)); }, s); };
await ev(() => { __g.save.letters = undefined; delete __g.save.tokens; delete __g.save.gala; delete __g.save.chip; __g.load('hub'); });
// front-wall paintings are sealed
for (const [n, x] of [['gala', -10.2], ['mars', 10.2]]) { await ev(x => { put(x, .2, 5); K = { y: 1 }; run(90); }, x); await fade(); check(n + ' painting sealed', await ev(() => { K = null; return __g.world.id === 'hub'; }), await ev(() => document.querySelector('#sign').textContent)); }
// three cracked hearts: pound in, read, come back with your tokens
for (const [parent, x, z, id, page] of [['hills', -34, 22, 'minimum', [0, 10.6, -78.5]], ['foundry', 30, -33, 'tower', [-9.5, 37, -28]], ['clouds', 18.5, 0, 'storage', [0, 4.6, -94.5]]]) {
  const n0 = await ev(([parent, x, z]) => { __g.load(parent); for (const t of __g.world.tokens.slice(0, 5)) { const g = t.g.position; __g.player.pos.set(g.x, g.y - .8, g.z); __g.player.inv = 1; __g.tick(1 / 120); } const n = __g.world.count; pound(x, z); return n; }, [parent, x, z]); await fade();
  check('cracked heart to ' + id, await ev(() => __g.world.id) === id && n0 >= 5, n0);
  const at = CHIP[id].at(-1), r = await ev(at => { const p = __g.player, g = __g.world.tokens[0].g.position; p.pos.set(g.x, g.y - .8, g.z); __g.tick(1 / 120); const got = __g.world.count; put(at[0], at[1] + .1, at[2]); K = { y: 1 }; run(120, () => { if (__g.story.busy) K = null; }); K = null; return { got, lines: scene(false) }; }, at);
  await fade(); check('diary in ' + id, r.lines >= 1 && await ev(id => __g.save.letters?.[id] === 1 && !__g.story.busy, id), r);
  await ev(([x, y, z]) => { put(x + 3, y + .1, z + 3); K = { y: 1 }; run(40); K = null; }, page); await fade(); const w = await ev(() => [__g.world.id, __g.world.count]); // the way out opens beside the page
  check('back to ' + parent + ' with tokens', w[0] === parent && w[1] === n0 + r.got, [w, n0, r.got]);
}
// tokens stay collected, through leaving and reloading; the door says what is missing
const keep = await ev(() => { __g.load('hills'); const n = __g.world.count, g = __g.world.tokens.filter(t => t.got).length; __g.load('hub'); return { n, g, saved: JSON.parse(localStorage.getItem('super-dario-67')).tokens.hills.n }; }); check('tokens are kept', keep.n >= 6 && keep.g >= 5 && keep.saved === keep.n, keep);
check('door names what is missing', await ev(() => { put(0, .2, -38.5); run(10); const t = document.querySelector('#sign').textContent; return /Gradient Descent Hills: 2 more of its \d Sparks/.test(t) && /Foundry: the Spark at the end and tokens \(\d+ of 67\)/.test(t); }), await ev(() => document.querySelector('#sign').textContent));
const met = await ev(() => { const o = {}; for (const q of __g.world.npcs) { put(q.x, q.y + .1, q.z + 3); run(500); o[q.who] = [document.querySelector('#who').textContent, +q.y.toFixed(1)]; } return o; }); check('Sam, Elon and Chip talk at the castle', met.sam?.[0] === 'SAM' && met.elon?.[0] === 'ELON' && met.chip?.[0] === 'CHIP', met);
check('they wander, and stay near home', await ev(() => { __g.load('hub'); put(0, .2, -30); const h = __g.world.npcs.map(q => ({ ...q })); let far = 0, moved = h.map(() => 0); run(60 * 40, () => __g.world.npcs.forEach((q, i) => { const d = Math.hypot(q.x - h[i].x, q.z - h[i].z); moved[i] = Math.max(moved[i], d); far = Math.max(far, d, Math.abs(q.y - h[i].y) * 5); })); return moved.every(m => m > 1) && far < 7; }));
for (const [w, who] of [['foundry', 'CHIP'], ['clouds', 'ELON'], ['hype', 'ELON']]) check(who + ' talks in ' + w, await ev(w => { __g.load(w); const q = __g.world.npcs[0]; document.querySelector('#who').textContent = ''; put(q.x - 2, q.y + .1, q.z); run(500); return document.querySelector('#who').textContent; }, w) === who);
check('Sam talks in the hills', await ev(() => { __g.load('hills'); const m = __g.world.mobs.find(m => m.type === 'sam'), g = m.g.position; put(g.x + 4, g.y + 1, g.z); document.querySelector('#who').textContent = ''; run(500, () => { __g.player.hp = 6; }); return document.querySelector('#who').textContent === 'SAM'; }));
// the dance
await ev(() => { __g.load('hub'); put(-10.2, .2, 5); K = { y: 1 }; run(90); K = null; }); await fade(); check('gala painting open', await ev(() => __g.world.id) === 'gala');
check('gala tokens', await ev(() => { const r = sweep(); return r.count >= 67 && !r.missed ? r : { bad: r }; }).then(r => (globalThis.r = r, !r.bad)), globalThis.r);
const dance = await ev(() => { __g.load('gala'); delete __g.save.gala; put(0, 14.1, -140); K = { y: 1 }; run(200, () => { if (__g.story.busy) K = null; }); K = null; const hp = __g.player.hp, n = scene(false); return { n, hp, after: __g.player.hp, gala: __g.save.gala, free: !__g.story.busy }; }); check('the dance, at full length', dance.n >= 13 && dance.gala === 1 && dance.free && dance.after === dance.hp, dance);
await ev(() => { __g.load('gala'); put(0, 14.1, -147); run(10); __g.load('hub'); run(30); }); check('leaving mid-scene is clean', await ev(() => !__g.story.busy && !document.body.classList.contains('scene') && __g.player.pose == null));
// Mars
await ev(() => { __g.load('hub'); put(10.2, .2, 5); K = { y: 1 }; run(90); K = null; }); await fade(); check('mars painting open', await ev(() => __g.world.id) === 'mars');
const mt = await ev(() => { const r = sweep(); __g.load('mars'); return r; }); check('mars tokens', mt.count >= 67 && !mt.missed, mt);
const dead = await ev(() => { put(0, 16.1, -123); put(0, 16.1, -138); let f = 0; __g.world.rk.hp = 2; for (; f < 60 * 120 && __g.player.hp > 0; f++) run(1); return Math.round(f / 60); }); await pg.waitForTimeout(1200); const re = await ev(() => ({ hp: __g.player.hp, boss: __g.world.rk.hp, st: __g.world.rk.st, z: __g.player.pos.z, pads: __g.world.rk.pads.length })); check('standing still loses, and resets the fight', re.hp === 6 && re.boss === 3 && re.st === 'idle' && re.z > -126 && !re.pads, { dead, ...re });
const runs = []; for (let i = 0; i < 4; i++) { runs.push(await ev(shot => { __g.load('mars'); delete __g.save.chip; put(0, 16.1, -138); let f = 0, hits = []; for (; f < 60 * 120 && !__g.story.busy && __g.player.hp > 0; f++) { const v = rocketBrain(); K = { x: v.x, y: v.y, jump: v.jump }; if (v.jumpP) press = { jumpP: true }; const h = __g.world.rk.hp; run(1); if (__g.world.rk.hp < h) hits.push(+(f / 60).toFixed(0)); if (f === 420) __g.render(); } K = null; return { secs: Math.round(f / 60), hp: __g.player.hp, hits, won: __g.save.chip === 1 }; })); if (runs.at(-1).hp <= 0) await pg.waitForTimeout(1200); }
check('rocket fight', runs.every(r => r.won), runs);
const res = await ev(() => scene(true)); await fade(); check('rescue, skipped fast, goes to the garden', await ev(() => __g.world.id === 'hub' && __g.story.busy), res);
check('the garden', await ev(() => { const n = scene(false); return n === 2 && __g.save.chip === 1 && __g.world.signs.some(s => s.text?.startsWith('RESERVED')); }));
await pg.evaluate(() => { __g.input.bot = () => ({ x: 0, y: 0 }); __g.manual(false); }); await pg.keyboard.press('KeyP'); await pg.waitForTimeout(300); await pg.screenshot({ path: OUT + 'pause-story.png' }); check('pause lists the story', await ev(() => /Chip's diary/.test(document.querySelector('#plist').textContent)));
// saves: story survives a reload, old saves load, erase works
const reload = async () => { await pg.reload(); await pg.waitForTimeout(600); return ev(() => __g.save); }; let sv = await reload(); check('story saved', sv.gala === 1 && sv.chip === 1 && Object.keys(sv.letters).length === 3, sv);
for (const old of [{ sparks: { 'hills:top': 1 } }, { sparks: { 'hills:top': 1, 'boss:top': 1 }, rail: 1 }, null]) { await fresh(old); sv = await reload(); const ok = await ev(() => { for (const l of ['hub', 'hills', 'foundry', 'clouds', 'gala', 'mars', 'hub']) __g.load(l); return __g.story.pages(); }); check('old save loads', ok === 0 && Object.keys(sv.sparks).length === Object.keys(old?.sparks || {}).length && sv.rail === old?.rail, sv); }
await fresh({ sparks: { 'hills:top': 1 }, letters: { minimum: 1, tower: 1, storage: 1 }, gala: 1, chip: 1 }); await reload(); await ev(() => document.querySelector('#start').click()); await pg.waitForTimeout(4300); await pg.keyboard.press('KeyP'); await pg.waitForTimeout(250); await pg.click('#reset'); await pg.click('#reset'); await pg.waitForTimeout(700); sv = await ev(() => __g.save); check('erase clears the story', !sv.gala && !sv.chip && !Object.keys(sv.letters || {}).length && !Object.keys(sv.sparks).length && await ev(() => !__g.world.signs.some(s => s.text?.startsWith('RESERVED'))), sv);
// started with a controller: browsers block sound, so the game says so, and one key turns it on
{ const { b, pg } = await open(false, false, () => { let on = false; setTimeout(() => { on = true; }, 1500); setTimeout(() => { on = false; }, 1800); navigator.getGamepads = () => [{ connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0 && on, value: 0 })) }]; setTimeout(() => { window.rec = [__g.mode, __g.soundBlocked(), document.querySelector('#nosound').style.display]; }, 7000); }); // no page.evaluate before this point: it counts as a click
  await pg.waitForTimeout(7200); await pg.keyboard.press('KeyQ'); await pg.waitForTimeout(500); const r = await pg.evaluate(() => [rec, __g.soundBlocked(), document.querySelector('#nosound').style.display]); check('sound after a controller start', '' + r === 'play,true,block,false,none', r); await b.close(); }
bad.push(...pg.errs); await b.close(); console.log(bad.length ? 'FAILED\n' + bad.join('\n') : 'story ok'); process.exit(bad.length ? 1 : 0);
