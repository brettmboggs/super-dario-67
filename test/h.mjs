// Opens the built game in a headless browser. Set CHROME=/path/to/browser to choose one.
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
const cache = homedir() + '/.cache/ms-playwright/';
const found = existsSync(cache) ? readdirSync(cache).filter(d => /^chromium-\d+$/.test(d)).sort().reverse().map(d => cache + d + '/chrome-linux64/chrome') : [];
const executablePath = [process.env.CHROME, ...found, '/usr/bin/brave-browser'].find(p => p && existsSync(p));
export const OUT = new URL('./out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
export async function open(phone = false, sound = true, init) {
  const b = await chromium.launch({ headless: true, executablePath, args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', sound ? '--autoplay-policy=no-user-gesture-required' : '--autoplay-policy=document-user-activation-required'] });
  const pg = await b.newPage(phone ? { ...PHONE, ...phone } : { viewport: { width: 1280, height: 720 } }); pg.errs = []; if (init) await pg.addInitScript(init);
  pg.on('pageerror', e => pg.errs.push('PAGEERR ' + e.stack)); pg.on('console', m => { if (['error', 'warning'].includes(m.type())) pg.errs.push(m.text()); });
  await pg.goto(new URL('../super-dario-67.html', import.meta.url).href); await pg.waitForTimeout(800); return { b, pg };
}
