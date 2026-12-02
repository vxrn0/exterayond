// Assemble a self-contained static deploy directory for Cloudflare Pages (or any
// static host): Vite sets `copyPublicDir: false`, so `dist/` alone omits fonts,
// logos, service assets and `version` that live in `public/`.
import assert from 'node:assert/strict';
import {cpSync, existsSync, rmSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const publicDir = path.join(root, 'public');
const target = path.join(root, 'dist-pages');

assert(existsSync(path.join(distDir, 'index.html')), 'Run vite build before assembling dist-pages');

rmSync(target, {recursive: true, force: true});

cpSync(publicDir, target, {
  recursive: true,
  filter: (source) => {
    const base = path.basename(source);
    return base !== 'index.html' && base !== 'snapshot.html';
  }
});

cpSync(distDir, target, {recursive: true});

for(const required of [
  'index.html',
  'version',
  'assets/fonts/tgico.ttf',
  'assets/fonts/KFOmCnqEu92Fr1Mu4mxKKTU1Kg.woff2',
  'assets/img/logo_padded.svg'
]) {
  assert(existsSync(path.join(target, required)), `Missing assembled asset: ${required}`);
}

console.log('Assembled dist-pages (public + dist) for static hosting');
