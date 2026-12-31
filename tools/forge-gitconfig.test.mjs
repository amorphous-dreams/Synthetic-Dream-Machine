import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('forge git config fetches over HTTPS and pushes over SSH', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'forge-gitconfig-'));
  try {
    const repo = path.join(home, 'repo');
    const globalConfig = path.join(home, 'gitconfig');
    const systemConfig = path.resolve('tools/forge-gitconfig');
    const env = {
      ...process.env,
      HOME: home,
      GIT_CONFIG_GLOBAL: globalConfig,
      GIT_CONFIG_SYSTEM: systemConfig,
    };

    execFileSync('git', ['init', repo], { env, stdio: 'ignore' });
    await writeFile(
      globalConfig,
      '[url "git@github.com:"]\n\tinsteadOf = https://github.com/\n',
    );
    for (const storedUrl of ['git@github.com:o/r.git', 'https://github.com/o/r.git']) {
      execFileSync('git', ['-C', repo, 'remote', 'add', 'origin', storedUrl], { env });
      assert.equal(
        execFileSync('git', ['-C', repo, 'remote', 'get-url', 'origin'], { env, encoding: 'utf8' }).trim(),
        'https://github.com/o/r.git',
      );
      assert.equal(
        execFileSync('git', ['-C', repo, 'remote', 'get-url', '--push', 'origin'], { env, encoding: 'utf8' }).trim(),
        'git@github.com:o/r.git',
      );
      execFileSync('git', ['-C', repo, 'remote', 'remove', 'origin'], { env });
    }

    const dockerfile = await readFile('Dockerfile.forge', 'utf8');
    assert.match(dockerfile, /^COPY tools\/forge-gitconfig \/etc\/gitconfig$/m);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
