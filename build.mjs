// Bundles everything into one self-contained HTML file that runs by double-click.
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'chrome110', plugins: [{ name: 'vo-clips', setup(b) { // pack every finished voice clip
  b.onResolve({ filter: /^vo-clips$/ }, () => ({ path: 'vo', namespace: 'vo' }));
  b.onLoad({ filter: /.*/, namespace: 'vo' }, () => ({ loader: 'json', contents: JSON.stringify(Object.fromEntries(readdirSync('vo').filter(f => f.endsWith('.mp3')).sort().map(f => [f.slice(0, -4), readFileSync('vo/' + f).toString('base64')]))) }));
} }] });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('src/index.html', 'utf8').replace('/*BUNDLE*/', () => js);
writeFileSync('super-dario-67.html', html);
console.log('built super-dario-67.html', (html.length / 1024).toFixed(0) + ' KB');
