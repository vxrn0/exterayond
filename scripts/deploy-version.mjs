import {execFileSync} from 'node:child_process';

const SHA_RE = /^[0-9a-f]{7,40}$/i;

export function resolveDeploySha(rootDir) {
  const envSha = process.env.CF_PAGES_COMMIT_SHA?.trim() ?? '';
  if(SHA_RE.test(envSha)) {
    return envSha.slice(0, 7).toLowerCase();
  }

  try {
    const gitSha = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    return SHA_RE.test(gitSha) ? gitSha.slice(0, 7).toLowerCase() : '';
  } catch{
    return '';
  }
}

export function formatDeployVersion(baseVersion, sha) {
  const base = (baseVersion ?? '').trim();
  if(!base) return '';
  return sha ? `${base}+${sha}` : base;
}
