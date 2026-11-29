#!/usr/bin/env node
// One-shot publish: fetch latest data, push to origin, deploy GitHub Pages via the Publish workflow.
import { spawnSync } from 'node:child_process';
import { access } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function run(cmd, args) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

function capture(cmd, args) {
  const res = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' });
  if (res.status !== 0) throw new Error((res.stderr || res.stdout || `${cmd} failed`).trim());
  return (res.stdout || '').trim();
}

await access(join(ROOT, 'data', 'assignments.csv')).catch(() => {
  console.error('Missing data/assignments.csv');
  process.exit(1);
});

// 1) Refresh tracker.json (uses .env GITHUB_TOKEN)
run('npm', ['run', 'fetch-data']);



// 2) Stage workflow/app changes are the caller's responsibility; always commit data if changed.
const dataStatus = capture('git', ['status', '--porcelain', '--', 'data/tracker.json']);
if (dataStatus) {
  run('git', ['add', '--', 'data/tracker.json']);
  run('git', ['commit', '-m', 'data: refresh tracker.json']);
} else {
  console.log('\nNo tracker.json changes to commit.');
}

const branch = capture('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
const dirty = capture('git', ['status', '--porcelain']);
if (dirty) {
  console.error(`
Uncommitted changes remain on ${branch}. Commit or stash them before deploy so Pages gets the right app code:

${dirty}
`);
  process.exit(1);
}

// 3) Push branch
run('git', ['push', '-u', 'origin', branch]);

// 4) Build + Pages deploy in CI (fetch=false — data already refreshed locally)
run('gh', ['workflow', 'run', 'Publish', '--ref', branch, '-f', 'fetch=false']);

const repo = capture('gh', ['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner']);
const [owner, name] = repo.split('/');
console.log(`
Publish workflow started.
  Actions: https://github.com/${repo}/actions/workflows/deploy.yml
  Site (after it finishes, ~2 min): https://${owner}.github.io/${name}/
`);
