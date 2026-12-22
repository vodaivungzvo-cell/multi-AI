import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'www');
const excluded = new Set([
  '.git', '.github', 'android', 'node_modules', 'www',
  'target', '.DS_Store', 'package.json', 'package-lock.json',
  'capacitor.config.json', 'native', 'scripts'
]);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

function copyTree(source, destination, relative = '') {
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (!relative && excluded.has(entry.name)) continue;
    if (entry.name === 'target' || entry.name === '.git') continue;
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(to, { recursive: true });
      copyTree(from, to, path.join(relative, entry.name));
    } else if (entry.isFile()) {
      fs.copyFileSync(from, to);
    }
  }
}
copyTree(root, out);

await build({
  entryPoints: [path.join(root, 'native/updater-entry.js')],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: ['es2020'],
  outfile: path.join(out, 'updater.js'),
  sourcemap: false,
  minify: true
});

if (!fs.existsSync(path.join(out, 'index.html'))) {
  throw new Error('Web staging failed: www/index.html is missing.');
}
console.log('Prepared www/ web bundle for PWA, OTA and Capacitor.');
