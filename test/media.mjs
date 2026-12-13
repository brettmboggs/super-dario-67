// Films the README pictures from the real game. Needs ffmpeg. Run: npm run media
import { open, OUT } from './h.mjs';
import { execFileSync } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
const { b, pg } = await open(), F = OUT + 'frames/', M = new URL('../media/', import.meta.url).pathname;
rmSync(F, { recursive: true, force: true }); mkdirSync(F, { recursive: true });
await pg.setViewportSize({ width: 1280, height: 640 }); await pg.waitForTimeout(400);
await pg.addStyleTag({ content: '#title .keys,#title .fine,#start{display:none!important}' });
await pg.evaluate(() => document.querySelector('#say').classList.add('on')); await pg.waitForTimeout(600);
await pg.screenshot({ path: M + 'hero.png' });
await pg.evaluate(() => document.querySelector('#start').click()); await pg.waitForTimeout(4200);
await pg.setViewportSize({ width: 960, height: 540 });
await pg.evaluate(() => {
  __g.manual(true); document.querySelector('#toast').classList.remove('on'); window.I = {}; let hold = 0;
  __g.input.bot = p => { // run forward, hop at edges and walls
    const s = { x: 0, y: 0, jump: false, crouch: false, camX: 0, camY: 0, ...I }; if (!I.auto) return s;
    const t = __g.world.topAt(p.pos.x, p.pos.z - 1, 1e9).y; if (p.grounded && (I.hop || t < p.pos.y - 1 || t > p.pos.y + .4)) { s.jumpP = true; hold = 40; } s.jump = hold-- > 0; return s;
  };
  window.scene = (l, x, y, z, i, warm = 20) => { __g.load(l); const p = __g.player; p.pos.set(x, y, z); p.vel.set(0, 0, 0); I = {}; for (let k = 0; k < warm; k++) __g.tick(1 / 60); I = i; };
});
let n = 0;
const film = async (frames, still) => { for (let i = 0; i < frames; i++) { await pg.evaluate(() => { __g.tick(1 / 40); __g.tick(1 / 40); __g.render(); }); const path = F + String(n++).padStart(4, '0') + '.png'; await pg.screenshot({ path }); if (i === still) await pg.screenshot({ path: M + film.name2 + '.png' }); } };
const shot = async (name, args, frames, still) => { await pg.evaluate(a => scene(...a), args); film.name2 = name; await film(frames, still); };
await shot('hills', ['hills', 0, 1, 38, { auto: true, hop: true, y: 1 }], 42, 12);
await shot('foundry', ['foundry', 0, 4, 1, { auto: true, y: 1 }], 42, 18);
await shot('clouds', ['clouds', 0, 0, 1, { auto: true, y: 1 }], 40, 16);
await shot('boss', ['boss', 0, 0, 10, {}, 170], 36, 14);
await shot('spark', ['hills', 0, 16, 1.6, { y: .4 }, 1], 40, 26);
await b.close();
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '20', '-i', F + '%04d.png', '-vf', 'scale=600:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', M + 'gameplay.gif']);
console.log('filmed', n, 'frames');
