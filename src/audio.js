// All sound is synthesised here; the tunes are original.
import clips from 'vo-clips'; // every vo/*.mp3, by name (see build.mjs)
let ac, master, musicGain, timer, song, step = 0, nextT = 0, noiseBuf;
export let muted = false;
export function initAudio() {
  if (ac) { ac.resume(); return; }
  ac = new AudioContext(); master = ac.createGain(); master.gain.value = level(); master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = .3; musicGain.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const [id, b64] of Object.entries(clips)) ac.decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer).then(b => { (voice[id.replace(/-\d+$/, '')] ||= []).push(b); voice[id] = [b]; /* a full name plays that exact clip */ if (waiting && id.startsWith(waiting + '-')) { const w = waiting; waiting = null; say(w); } });
  timer = setInterval(tick, 40); nextT = ac.currentTime + .1;
}
// Dario's lines. say('jump') plays a random vo/jump-N.mp3. Lines with no recording stay silent.
const voice = {}, lastSaid = {}, PRIORITY = { jump: 0, big: 1, hurt: 2, fall: 3, lava: 3, spark: 4, boss: 4, sixseven: 5, out: 5, greet: 5 }, mood = /^dario-(find|win|idle|rail)-/; // Dario thinking aloud never talks over anybody
export const said = [], talking = () => !!speaking;
let waiting = null, speaking = null;
export function say(group, chance = 1) {
  if (!ac || Math.random() > chance) return; const list = voice[group];
  if (!list) { if (group === 'greet') waiting = group; return; }
  if (soundBlocked() && group !== 'greet') return;
  const p = mood.test(group) ? -1 : PRIORITY[group] ?? 6; // story lines beat everything, including each other
  if (speaking) { if (p < 6 && speaking.p >= p) return; hush(); } // important lines cut in, others wait
  let i = Math.random() * list.length | 0; if (i === lastSaid[group]) i = (i + 1) % list.length; lastSaid[group] = i; // no immediate repeats
  const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = 1.5; s.buffer = list[i]; s.connect(g).connect(master); s.onended = () => { speaking = null; }; s.start();
  speaking = { s, p }; said.push(group); return list[i].duration;
}
export function hush() { if (speaking) { speaking.s.onended = null; speaking.s.stop(); speaking = null; } }
export function duck(on) { if (ac) musicGain.gain.setTargetAtTime(on ? .11 : .3, ac.currentTime, .15); } // music steps back while people talk
let volume = 1;
const level = () => muted ? 0 : .5 * volume * volume; // squared, because ears are not linear
export function setVolume(v) { volume = v; if (master) master.gain.value = level(); }
export function toggleMute() { muted = !muted; if (master) master.gain.value = level(); return muted; }
// Browsers keep sound off until a click, a tap or a key. A controller button does not count, so listen for the first one that does.
export const soundBlocked = () => !!ac && ac.state !== 'running';
for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend']) addEventListener(e, () => { if (soundBlocked()) ac.resume().catch(() => {}); }, true);
export function sleepAudio(on) { if (ac) (on ? ac.suspend() : ac.resume()).catch(() => {}); }
const hz = m => 440 * 2 ** ((m - 69) / 12);
function tone(f0, f1, dur, type = 'square', vol = .2, t = ac.currentTime, out = master) {
  if (soundBlocked()) return; /* or it would all play at once later */ const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
}
function noise(dur, vol, freq, t = ac.currentTime, out = master) {
  if (soundBlocked()) return; const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur);
}
const seq = (notes, gap, dur, type, vol) => notes.forEach((n, i) => tone(hz(n), hz(n), dur, type, vol, ac.currentTime + i * gap));
export const sfx = new Proxy({
  jump: () => tone(260, 520, .16, 'triangle', .3), jump2: () => tone(330, 700, .18, 'triangle', .3), jump3: () => { tone(400, 1100, .3, 'triangle', .32); },
  long: () => { tone(220, 600, .28, 'sawtooth', .1); noise(.2, .15, 1200); }, wall: () => tone(420, 820, .14, 'square', .13),
  punch: () => { noise(.09, .35, 900); tone(240, 420, .09, 'triangle', .22); }, dive: () => { tone(500, 240, .25, 'triangle', .25); noise(.2, .12, 1500); },
  token: () => seq([88, 93], .05, .12, 'square', .08), land: () => noise(.06, .12, 300), poundStart: () => tone(700, 200, .2, 'triangle', .22),
  pound: () => { noise(.3, .6, 160); tone(130, 45, .28, 'sine', .5); }, stomp: () => { tone(300, 90, .14, 'square', .16); noise(.08, .25, 800); },
  hurt: () => { tone(420, 130, .32, 'sawtooth', .16); }, fall: () => tone(700, 110, .6, 'triangle', .25), boing: () => { tone(180, 900, .32, 'sine', .4); },
  spark: () => { seq([67, 71, 74, 79, 83, 86, 91], .09, .35, 'square', .1); seq([55, 59, 62, 67], .16, .5, 'triangle', .22); },
  sixseven: () => { seq([72, 79, 72, 79, 72, 79, 84], .13, .2, 'square', .11); }, portal: () => { tone(200, 1200, .7, 'sine', .28); noise(.6, .1, 2200); },
  sign: () => tone(900, 900, .05, 'square', .05), door: () => { noise(.8, .35, 120); tone(70, 50, .8, 'sawtooth', .16); }, slam: () => { noise(.5, .8, 110); tone(90, 30, .5, 'sine', .6); },
  inflate: () => { tone(110, 420, .8, 'sawtooth', .09); noise(.7, .16, 700); }, pop: () => { noise(.12, .7, 1400); tone(900, 160, .12, 'square', .14); },
  deflate: () => { for (let i = 0; i < 9; i++) tone(900 - i * 70 + (i % 2) * 160, 760 - i * 70, .3, 'sawtooth', .07, ac.currentTime + i * .24); noise(2.2, .2, 1800); }, lamp: () => seq([76, 83], .07, .25, 'triangle', .2),
  heart: () => seq([72, 76, 79, 84], .07, .3, 'triangle', .2), gust: () => noise(.5, .25, 900), rocket: () => { noise(.5, .6, 180); tone(60, 95, .5, 'sawtooth', .12); }, thud: () => { noise(.3, .6, 200); tone(120, 50, .25, 'sine', .45); }, sweep: () => tone(500, 750, .08, 'triangle', .07),
  bosshit: () => { tone(900, 100, .45, 'sawtooth', .2); noise(.25, .4, 900); },
}, { get: (o, k) => () => { if (ac && !muted) o[k]?.(); } });

// melody: one digit per 8th note (semitones from key), null = rest; chords: root per bar
const R = null;
const SONGS = {
  hub: { bpm: 112, key: 67, ch: [0, 5, 7, 0, 9, 5, 7, 7], minor: [9], lead: [0, R, 4, 7, R, 4, 9, 7, 5, R, 9, 12, R, 9, 5, R, 7, R, 11, 14, R, 11, 7, 5, 4, R, 7, R, 0, R, R, R, 9, R, 12, 16, R, 12, 9, R, 5, 7, 9, R, 12, R, 9, R, 11, R, 7, R, 11, 14, R, R, 7, 9, 11, R, 14, R, R, R] },
  hills: { bpm: 138, key: 65, ch: [0, 0, 5, 7, 0, 9, 5, 7], minor: [9], lead: [7, 4, 0, 4, 7, R, 12, R, 11, 9, 7, R, 4, R, R, R, 9, 5, 9, 12, R, 9, 5, R, 7, R, 11, R, 14, 11, 7, R, 7, 4, 0, 4, 7, R, 16, R, 12, R, 9, 12, R, 4, R, R, 5, 9, 12, R, 9, R, 5, R, 7, 11, 14, 11, 7, R, R, R] },
  foundry: { bpm: 126, key: 57, ch: [0, 0, 8, 10, 0, 3, 8, 7], minor: [0], lead: [12, R, R, 12, 15, R, 14, 12, R, R, 7, R, 12, R, R, R, 12, R, R, 15, 20, R, 19, 15, R, 17, R, 14, 10, R, R, R, 12, R, 15, 12, 19, R, 15, R, 22, R, 19, 15, R, R, 10, R, 20, 19, 15, 12, R, 8, R, R, 11, R, 14, R, 19, R, R, R] },
  clouds: { bpm: 96, key: 69, ch: [0, 7, 9, 5, 0, 4, 5, 7], minor: [9, 4], lead: [12, R, R, 7, R, R, 4, R, 14, R, R, 11, R, R, 7, R, 16, R, 12, R, 9, R, R, R, 9, R, 5, R, 12, R, R, R, 16, R, R, 12, R, R, 7, R, 11, R, 8, R, 4, R, R, R, 9, 12, R, 17, R, R, 12, R, 14, R, 11, R, 7, R, R, R] },
  hype: { bpm: 132, key: 62, ch: [0, 5, 7, 9, 2, 5, 0, 7], minor: [9, 2], lead: [0, R, 4, R, 7, 4, 7, R, 9, R, 5, 9, 12, R, R, R, 11, R, 7, 11, 14, R, 14, 16, 16, R, 12, 16, 21, R, R, R, 17, 14, 9, R, 5, R, 2, R, 5, R, 0, R, R, R, 5, 7, 4, R, 7, R, 12, R, 7, R, 11, R, 14, R, 7, R, R, R] },
  love: { bpm: 104, key: 65, ch: [0, 9, 5, 7, 0, 9, 5, 7], minor: [9], lead: [12, R, R, 11, 12, R, 7, R, 9, R, R, R, 12, R, 9, R, 5, R, 9, R, 12, R, 14, 12, 11, R, R, R, 7, R, R, R, 16, R, R, 14, 16, R, 12, R, 9, R, 12, R, 16, R, R, R, 17, R, 16, 14, 12, R, 9, R, 14, R, R, 11, 7, R, R, R] },
  mars: { bpm: 122, key: 57, ch: [0, 8, 3, 10, 0, 8, 5, 7], minor: [0, 5], lead: [12, R, R, 7, 12, R, 15, R, 15, R, 12, R, 8, R, R, R, 10, R, 15, R, 19, R, 15, R, 17, R, R, 14, 10, R, R, R, 12, R, 15, R, 19, R, 24, R, 20, R, 19, 15, 12, R, R, R, 17, R, 20, R, 17, R, 12, R, 14, R, 11, R, 19, R, R, R] },
  boss: { bpm: 156, key: 52, ch: [0, 0, 1, 0, 0, 3, 1, 7], minor: [0], lead: [24, R, 23, 24, R, 19, R, 15, 24, R, 23, 24, R, 27, R, R, 25, R, 24, 25, R, 20, R, 17, 24, R, 19, R, 15, R, 12, R, 24, 24, R, 24, 27, R, 24, R, 31, R, 27, R, 22, R, R, R, 25, R, 29, R, 25, 20, R, R, 26, R, 23, R, 19, R, 14, R] },
};
export function playSong(n) { song = SONGS[n]; step = 0; if (ac) nextT = ac.currentTime + .15; }
function tick() {
  if (!song || ac.state !== 'running') return;
  if (nextT < ac.currentTime - .3) nextT = ac.currentTime + .05;
  const e = 30 / song.bpm;
  while (nextT < ac.currentTime + .15) {
    const i = step % 64, bar = i >> 3, b = i & 7, root = song.ch[bar], third = song.minor.includes(root) ? 3 : 4, t = nextT;
    const n = song.lead[i];
    if (n !== null) { tone(hz(song.key + n), hz(song.key + n), e * 1.7, 'square', .16, t, musicGain); tone(hz(song.key + n + 12), hz(song.key + n + 12), e * .8, 'triangle', .1, t, musicGain); }
    if (b % 2 === 0) { const bn = song.key - 24 + root + (b === 4 ? 7 : 0) + (song.key < 60 ? 12 : 0); tone(hz(bn), hz(bn), e * 1.6, 'triangle', .5, t, musicGain); }
    const arp = song.key - (song.key < 60 ? 0 : 12) + root + [0, third, 7, 12, 7, third, 7, third][b]; tone(hz(arp), hz(arp), e * .8, 'triangle', .16, t, musicGain);
    if (b % 4 === 0) tone(130, 45, .12, 'sine', .55, t, musicGain);
    if (b % 4 === 2) noise(.1, .3, 1800, t, musicGain);
    noise(.03, .12, 7000, t, musicGain);
    step++; nextT += e;
  }
}
