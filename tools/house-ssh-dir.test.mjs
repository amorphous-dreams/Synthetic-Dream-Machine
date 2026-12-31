import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url).pathname;

test('ensure_house makes the SSH socket directory with mode 700 and PowerShell names it', async () => {
  const house = await mkdtemp(join(tmpdir(), 'lares-house-'));
  try {
    const script = `HOUSE=${JSON.stringify(house)}; HOUSE_CLASSES=; die() { printf '%s\\n' "$*" >&2; exit 2; }; . ${JSON.stringify(join(root, 'tools/lares-container.d/house-binds.sh'))}; ensure_house`;
    const result = spawnSync('bash', ['-c', script], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const stat = await import('node:fs/promises').then(fs => fs.stat(join(house, 'run/ssh')));
    assert.equal(stat.isDirectory(), true);
    assert.equal(stat.mode & 0o777, 0o700);
    const ps1 = await readFile(join(root, 'tools/lares-container.ps1'), 'utf8');
    assert.match(ps1, /Join-Path \$House 'run\/ssh'/);
  } finally { await rm(house, { recursive: true, force: true }); }
});

test('workspace_bind warns when its real directory rests under /tmp and keeps going', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'lares-workspace-'));
  try {
    const script = `HOUSE=${JSON.stringify(join(tmpdir(), 'lares-house-test'))}; workspace_names=' '; workspace_files=''; die() { printf '%s\\n' "$*" >&2; exit 2; }; . ${JSON.stringify(join(root, 'tools/lares-container.d/workspaces.sh'))}; workspace_bind ${JSON.stringify(`scratch=${workspace}`)}; printf 'continued\\n'`;
    const result = spawnSync('bash', ['-c', script], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /workspace=scratch rests under \/tmp; a restart can take it and the containers will not start/);
    assert.match(result.stdout, /continued/);
  } finally { await rm(workspace, { recursive: true, force: true }); }
});
