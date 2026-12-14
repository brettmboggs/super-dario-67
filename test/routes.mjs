// Bot plays every required jump in each world. If you move a platform, update its route here.
import { open, OUT } from './h.mjs'; const bad = []; const { b, pg } = await open();
await pg.evaluate(() => document.querySelector('#start').click()); await pg.waitForTimeout(900); await pg.screenshot({ path: OUT + 'intro.png' }); await pg.waitForTimeout(3400); await pg.screenshot({ path: OUT + 'hub.png' });
await pg.evaluate(() => {
  __g.manual(true);
  // Walk the route like a player: run at the target, jump at edges/walls. Reports any hop that fails.
  window.route = (lvl, pts) => {
    __g.load(lvl); const p = __g.player, w = () => __g.world, out = []; p.pos.set(...pts[0].slice(0, 3)); p.vel.set(0, 0, 0);
    for (let i = 1; i < pts.length; i++) {
      let [tx, ty, tz, o = {}] = pts[i]; let ok = false, tries = 0, start = p.pos.clone(), sol = () => w().solids.find(s => s.o.move && Math.hypot(s.ox - tx, s.oz - tz) < .1);
      for (; tries < 4 && !ok; tries++) {
        if (tries) { p.pos.copy(start); p.pos.y += .2; p.vel.set(0, 0, 0); p.hp = 6; } let hold = 0;
        for (let f = 0; f < 60 * 12; f++) {
          const m = sol(), gx = m ? m.x : tx, gz = m ? m.z : tz, gy = m ? m.y : ty; const dx = gx - p.pos.x, dz = gz - p.pos.z, d = Math.hypot(dx, dz);
          if (p.grounded && d < 1.1 && Math.abs(p.pos.y - gy) < .5) { ok = true; break; }
          __g.input.bot = () => {
            let go = d > .5 ? Math.min(1, d / 2) : 0, jp = false; const ux = dx / (d || 1), uz = dz / (d || 1);
            if (p.grounded && o.from !== undefined && p.pos.y < o.from) go = 0; // ride a rising bubble first
            else if (p.grounded) { const a = w().topAt(p.pos.x + ux * .9, p.pos.z + uz * .9, 1e9).y; const need = a < p.pos.y - 1 || a > p.pos.y + .4;
              if (need) { const bad = m && (d > 8.2 || Math.abs(gy - p.pos.y) > 1.9 || (m.oy !== m.y && gy > p.pos.y + 1.6)); const wait = bad || (o.wait && !o.wait(w())); if (wait) go = 0; else { jp = true; hold = 40; } }
              if (p.ground && p.ground.o.move && !m && p.ground.oy !== p.ground.y && ty - p.pos.y > 1.9) go = 0; }
            hold--; __g.cam.yaw = 0; return { x: ux * go, y: -uz * go, jump: hold > 0, jumpP: jp, crouch: false, camX: 0, camY: 0 };
          };
          p.inv = 1; p.celebrate = 0; __g.tick(1 / 60);
        }
      }
      out.push((ok ? 'ok ' : 'FAIL ') + i + ' -> ' + [tx, ty, tz] + (tries > 1 ? ' tries ' + tries : '') + (ok ? '' : ' at ' + p.pos.toArray().map(v => v.toFixed(1)) + ' yvel ' + p.vel.y.toFixed(1))); if (!ok) { p.pos.set(tx, ty + .3, tz); p.vel.set(0, 0, 0); for (let k = 0; k < 20; k++) __g.tick(1 / 60); }
    }
    return out;
  };
});
const R = async (n, l, pts) => { const r = await pg.evaluate(([l, pts]) => ({ r: route(l, pts), sparks: __g.save.sparks, tokens: __g.world.tokens.length, count: __g.world.count }), [l, pts]); const f = r.r.filter(x => x.startsWith('FAIL')); bad.push(...f.map(x => n + ': ' + x)); console.log(n, r.r.length - f.length + '/' + r.r.length, 'hops ok'); };
await R('hills', 'hills', [[0, 1, 25], [0, 2, 17.5], [0, 4, 12], [12, 4, 12], [12, 4, 5], [12, 6, 0], [8, 8, 0], [8, 8, -8], [0, 10, -8.6], [0, 12, -4.2], [-4.3, 12, -4.2], [-4.6, 14, 0], [0, 16, 0]]);
await R('foundry', 'foundry', [[0, 4, 0], [0, 4, -10], [0, 4.6, -17], [4, 5.4, -23], [2, 6, -30], [0, 6, -37.5], [0, 6, -45], [3, 6, -52], [0, 6, -58.5], [0, 9.5, -65], [0, 13, -69.5], [-4, 13, -80.5], [-4, 15, -86], [2, 17, -91], [0, 19, -97]]);
await R('foundrySide', 'foundry', [[4, 6, -33], [13, 6.4, -33], [20, 7.2, -33], [28, 8, -33], [20, 7.2, -33], [13, 6.4, -33], [4, 6, -33], [-4, 6, -33], [-13, 6.4, -33], [-20, 7.2, -33], [-28, 8, -33]]);
await R('clouds', 'clouds', [[0, 0, 0], [0, 6, -19], [4, 6, -19], [11, 6, -19], [20, 7, -19], [23, 7, -22.5], [23, 7.6, -28], [23, 8.6, -34.5], [23, 9.4, -41], [23, 10, -47], [20, 10, -50], [5, 17, -50], [0, 17, -50], [-4, 18.8, -50], [-9, 20.6, -47], [-15, 22.4, -50]]);
await R('cloudsSide', 'clouds', [[0, 0, 0], [10.5, 1, 0], [18.5, 2, 0], [10.5, 1, 0], [0, 0, 0], [-10.5, 1, 0], [-18.5, 2, 0]]); await R('cloudsWest', 'clouds', [[0, 6, -19], [-9, 7, -19], [-18, 8, -19]]);
await R('hype', 'hype', [[0, 0, 0], [0, 1, -9.5], [0, 1.6, -16], [0, 7, -24, { from: 5.6 }], [5, 7.6, -31], [-2, 12.6, -36.5, { from: 11 }], [-2, 18, -44.5, { from: 16.6 }], [0, 18, -59], [0, -4, -74], [0, -4, -91], [0, -2.6, -98], [3, -1.2, -105.5], [0, .2, -113], [-3, 1.6, -120.5], [0, 3, -127.5], [0, 4.4, -133]]);
bad.push(...pg.errs); await b.close();
console.log(bad.length ? 'FAILED\n' + bad.join('\n') : 'PASSED'); process.exit(bad.length ? 1 : 0);
