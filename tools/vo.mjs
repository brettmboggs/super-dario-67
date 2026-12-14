// Voice lines.  npm run record : open the SoundCraft session.   npm run vo : cut the recording into game clips.
// Add a script name for other scripts: npm run record chip  reads vo/lines-chip.json and has its own session.
// Raw recordings stay in ~/Music/SoundCraft and are never committed. Finished clips go in vo/.
import { execFileSync, spawnSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
const APP = 'ai.storyteller.soundcraft', BASE = homedir() + '/Music/SoundCraft', DIR = BASE + '/Projects/Super Dario 67';
const SET = process.argv[3], { session: NAME = 'Super Dario 67 VO', slotSeconds: SLOT, leadIn: LEAD, whole: WHOLE, lines } = JSON.parse(readFileSync(SET ? `vo/lines-${SET}.json` : 'vo/lines.json', 'utf8'));
const SESSION = process.env.VO_SESSION || DIR + `/${NAME}.scraft`;
const spoken = lines.filter(l => l.id), label = l => l.next ? `>>> NEXT UP: ${l.next} (${l.how}) <<<` : `${spoken.indexOf(l) + 1}. ${l.who ? l.who + ': ' : ''}${l.say}`; // a "next" entry is a pause to change voice
const cli = (...a) => execFileSync('flatpak', ['run', '--command=soundcraft-cli', APP, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const ff = a => { const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...a], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr.slice(-600)); return r.stderr; };
const cmd = process.argv[2];

export function makeSession(path) { // the SM7dB voiceover template plus one labelled marker per line (positions are in samples)
  mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true }); copyFileSync(BASE + '/Templates/Voiceover SM7dB.scraft', path);
  const marks = lines.flatMap((l, i) => ['--cmd', 'markers.add=' + JSON.stringify({ name: label(l), at: (LEAD + i * SLOT) * 48000, kind: 'marker' })]);
  cli('run', '--in', path, ...marks, '--cmd', 'markers.add=' + JSON.stringify({ name: 'DONE! Press stop', at: (LEAD + lines.length * SLOT) * 48000, kind: 'marker' }), '--save', path, '--in-place');
}
const mics = () => execFileSync('pactl', ['list', 'sources', 'short'], { encoding: 'utf8' }).split('\n').map(l => l.split('\t')[1]).filter(n => n && !n.endsWith('.monitor'));

if (cmd === 'record') {
  if (!existsSync(SESSION)) makeSession(SESSION);
  const all = mics(), mic = process.env.VO_MIC || all.find(m => !/bluez|1080P|webcam|cam\b/i.test(m) && /usb/.test(m)); // prefer a real USB interface
  if (!mic) { console.log('Your studio mic was not found. Plug in its audio interface and run this again.\nConnected now: ' + (all.join(', ') || 'nothing') + '\nTo use one of those anyway: VO_MIC=name npm run record'); process.exit(1); }
  console.log('Recording from: ' + mic); lines.forEach(l => console.log(l.next ? `\n${label(l)}` : `${label(l).padEnd(36)}  [${l.when}]`));
  spawn('flatpak', ['run', '--env=PULSE_SOURCE=' + mic, APP, '--control', '7801', SESSION], { detached: true, stdio: 'ignore' }).unref();
  const app = (id, p) => cli('app', '--port', '7801', id, JSON.stringify(p)); let ready = false; // arming is not saved in a session, so do it live
  for (let i = 0; i < 20 && !ready; i++) { await new Promise(r => setTimeout(r, 1000)); try { ready = JSON.parse(cli('app', '--port', '7801', 'session.inspect')).tracks.length > 0; } catch {} }
  if (!ready) { console.log('SoundCraft opened, but I could not arm the track. Click the round red button on the VO track yourself.'); process.exit(0); }
  app('mix.record_arm', { tracks: ['VO'], value: true }); /* zoom in until the longest label fits its slot */ app('view.zoom_set', { samples_per_px: Math.min(1024, Math.floor(SLOT * 48000 / (Math.max(...lines.map(l => label(l).length)) * 7 + 20))) }); app('transport.locate', { at: 0 });
  console.log('\nReady. Press the red record button, read each line as its label goes by, then stop and press Ctrl+S.');
} else if (cmd === 'cut') {
  if (!existsSync(SESSION)) { console.log('No recording session yet. Run: npm run record' + (SET ? ' ' + SET : '')); process.exit(1); }
  mkdirSync(DIR, { recursive: true }); const tmp = mkdtempSync(DIR + '/cut-'); process.on('exit', () => rmSync(tmp, { recursive: true, force: true })); const raw = tmp + '/all.wav', end = LEAD + lines.length * SLOT + 4;
  cli('run', '--in', SESSION, '--bounce', raw, '--start', '0', '--end', String(end));
  const peak = +(ff(['-i', raw, '-af', 'volumedetect', '-f', 'null', '-']).match(/max_volume: (-?[\d.]+)/)?.[1] ?? -99);
  if (peak < -45) { console.log('The session sounds empty. Did you record and then save (Ctrl+S)?'); process.exit(1); }
  const log = ff(['-i', raw, '-af', `silencedetect=n=${peak - 26}dB:d=0.8`, '-f', 'null', '-']); // pauses under 0.8s stay inside a line
  const gaps = [...log.matchAll(/silence_start: (-?[\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].map(m => [+m[1], +m[2]]); let at = 0; const talk = [];
  for (const [a, b] of [...gaps, [end, end]]) { if (a - at > .07) talk.push([at, a]); at = b; }
  // Quiet word endings (the 'ps' in paperclips) fall below the cut level, so follow each take out to where the sound really stops.
  ff(['-i', raw, '-ac', '1', '-ar', '24000', '-f', 's16le', tmp + '/all.pcm']); const buf = readFileSync(tmp + '/all.pcm'), pcm = new Int16Array(buf.buffer, buf.byteOffset, buf.length >> 1);
  const level = t => { let e = 0, c = 0; for (let k = Math.max(0, t * 24000 | 0); k < (t + .02) * 24000 && k < pcm.length; k++, c++) e += pcm[k] ** 2; return 10 * Math.log10(Math.max(1, e / Math.max(1, c)) / 32768 ** 2); };
  const follow = (t, dir) => { let edge = t; for (let k = 1; k <= 25; k++) { const q = t + dir * k * .02; if (Math.abs(q - edge) > .2) break; if (level(q) > peak - 48) edge = q; } return edge; };
  for (const t of talk) { t[0] = follow(t[0], -1); t[1] = follow(t[1], 1); }
  let n = 0;
  lines.forEach((l, i) => {
    if (l.next) return;
    const s = LEAD + i * SLOT, takes = talk.filter(([a, b]) => (a + b) / 2 >= s - .3 && (a + b) / 2 < s + SLOT - .3); // a hair early is fine
    if (!takes.length) { console.log(`--  ${l.id.padEnd(11)} nothing recorded, left as it was`); return; }
    // "whole" scripts hold one take per line, so pauses belong to the line. "take" still picks a single piece.
    const t = WHOLE && !l.take ? [takes[0][0], takes.at(-1)[1]] : takes[Math.min(l.take ?? takes.length, takes.length) - 1], a = Math.max(0, t[0] - .04); let d = t[1] - t[0] + .14; const wav = `${tmp}/${l.id}.wav`;
    ff(['-ss', String(a), '-t', String(d), '-i', raw, '-ac', '1', '-ar', '24000', wav]);
    if (l.keep) { // keep only these [from, to] seconds of the line
      const cut = `${tmp}/${l.id}-cut.wav`, parts = l.keep.map(([x, y]) => [x, Math.min(y, d)]); ff(['-i', wav, '-filter_complex', parts.map(([x, y], k) => `[0]atrim=${x}:${y},asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st=${y - x - .03}:d=0.03[k${k}]`).join(';') + ';' + parts.map((_, k) => `[k${k}]`).join('') + `concat=n=${parts.length}:v=0:a=1`, cut]); copyFileSync(cut, wav); d = parts.reduce((n, [x, y]) => n + y - x, 0);
    }
    const p = +ff(['-i', wav, '-af', 'volumedetect', '-f', 'null', '-']).match(/max_volume: (-?[\d.]+)/)[1];
    ff(['-i', wav, '-af', `volume=${-1.5 - p}dB,afade=t=in:d=0.01,afade=t=out:st=${d - .08}:d=0.08`, '-b:a', '64k', '-map_metadata', '-1', `vo/${l.id}.mp3`]); n++;
    console.log(`ok  ${l.id.padEnd(11)} ${takes.includes(t) ? `take ${takes.indexOf(t) + 1} of ${takes.length}` : `whole line, ${takes.length} parts`}, ${d.toFixed(1)}s  "${l.say}"`);
  });
  console.log(`\n${n} of ${spoken.length} lines ready.`); execFileSync('node', ['build.mjs'], { stdio: 'inherit' });
} else if (cmd === 'session') makeSession(SESSION);
