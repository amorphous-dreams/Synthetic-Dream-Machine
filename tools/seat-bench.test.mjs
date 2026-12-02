import { test } from 'node:test';
import { deepStrictEqual, rejects } from 'node:assert/strict';
import { selectBench } from './seat-bench.mjs';

test('selection names dirty and unprovisionable benches before choosing a clean one', async () => {
  const skipped = [];
  const picked = await selectBench(['/bench1', '/bench2', '/bench3'], {
    status: async (bench) => bench === '/bench1' ? ' M file\n' : '',
    provision: async (bench) => { if (bench === '/bench2') throw new Error('install failed'); },
    skip: (bench, reason) => skipped.push([bench, reason]),
  });
  deepStrictEqual(picked, '/bench3');
  deepStrictEqual(skipped, [['/bench1', 'tracked changes'], ['/bench2', 'provision failed: install failed']]);
});

test('selection refuses when no bench can be readied', async () => {
  await rejects(selectBench(['/bench'], { status: async () => { throw new Error('git unavailable'); }, provision: async () => {}, skip: () => {} }), /no clean provisioned bench/);
});

test('selection rechecks tracked state after provisioning', async () => {
  const skipped = [];
  let calls = 0;
  const picked = await selectBench(['/one', '/two'], {
    status: async (bench) => bench === '/one' && ++calls === 2 ? ' M generated\n' : '',
    provision: async () => {},
    skip: (bench, reason) => skipped.push([bench, reason]),
  });
  deepStrictEqual(picked, '/two');
  deepStrictEqual(skipped, [['/one', 'tracked changes after provision']]);
});
