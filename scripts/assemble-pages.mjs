// Assemble a self-contained static deploy directory for Cloudflare Pages (or any
// static host): Vite sets `copyPublicDir: false`, so `dist/` alone omits fonts,
// logos, service assets and `version` that live in `public/`.
import assert from 'node:assert/strict';
import {cpSync, existsSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {formatDeployVersion, resolveDeploySha} from './deploy-version.mjs';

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

cpSync(distDir, target, {
  recursive: true,
  filter: (source) => !source.endsWith('.map')
});

const versionPath = path.join(publicDir, 'version');
const baseVersion = existsSync(versionPath) ? readFileSync(versionPath, 'utf8') : '';
const deploySha = resolveDeploySha(root);
const stampedVersion = formatDeployVersion(baseVersion, deploySha);
if(stampedVersion) {
  writeFileSync(path.join(target, 'version'), stampedVersion, 'utf8');
}

// Preserve checked-in public/_headers and public/404.html (copied above) so
// Cloudflare Pages never falls back to serving 200 index.html for missing
// hashed JS/WASM chunks and always applies the canonical cache policy.
for(const required of [
  'index.html',
  '404.html',
  '_headers',
  'version',
  'assets/fonts/tgico.ttf',
  'assets/fonts/KFOmCnqEu92Fr1Mu4mxKKTU1Kg.woff2',
  'assets/img/logo_padded.svg'
]) {
  assert(existsSync(path.join(target, required)), `Missing assembled asset: ${required}`);
}

console.log(`Assembled dist-pages (public + dist, no sourcemaps, with _headers${stampedVersion ? `, version ${stampedVersion}` : ''}) for static hosting`);
