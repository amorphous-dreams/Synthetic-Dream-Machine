// Host bench selection stays behind this seam until forge-managed benches land.
// Callers own branch switching; this function never resets a checkout.
import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);

export async function hostBenches(scratch) {
  const entries = await readdir(scratch, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory() && /^(bench[0-9]+|collapse7)$/.test(entry.name))
    .map((entry) => join(scratch, entry.name)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

export async function selectBench(benches, { status, provision, skip }) {
  for (const bench of benches) {
    let changes;
    try { changes = await status(bench); }
    catch (error) { skip(bench, `status failed: ${error.message}`); continue; }
    if (changes.trim()) { skip(bench, 'tracked changes'); continue; }
    try { await provision(bench); }
    catch (error) { skip(bench, `provision failed: ${error.message}`); continue; }
    // Provisioning can change tracked files. Do not hand a dirty checkout to a seat.
    try { changes = await status(bench); }
    catch (error) { skip(bench, `status failed after provision: ${error.message}`); continue; }
    if (changes.trim()) { skip(bench, 'tracked changes after provision'); continue; }
    return bench;
  }
  throw new Error('no clean provisioned bench');
}

export const trackedStatus = async (bench) => (await exec('git', ['-C', bench, 'status', '--short', '--untracked-files=no'])).stdout;
