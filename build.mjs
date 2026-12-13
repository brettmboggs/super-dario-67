// Bundles everything into one self-contained HTML file that runs by double-click.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'chrome110', loader: { '.mp3': 'base64' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('src/index.html', 'utf8').replace('/*BUNDLE*/', () => js);
writeFileSync('super-dario-67.html', html);
console.log('built super-dario-67.html', (html.length / 1024).toFixed(0) + ' KB');
