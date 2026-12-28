/** vulcan-hands: what the raise hand reaches on this host: the house's door, the checkout's git, docker, and the rite. It decides nothing. */
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abandonArgs, landArgs } from '../packages/lararium-tw5/src/raise/raise-halves.ts';
import { shortRev as short } from '../packages/lararium-tw5/src/raise/raise-revision.ts';
import { wikiTitle } from '../packages/lararium-mesh/src/wiki-title.ts';
import { houseProject } from '../packages/lares-cli/src/surface-env.ts';
import { markPathOf, readMarkAt, writeMarkAt } from '../packages/lares-cli/src/rite-kukulu-mark.ts';
import { forgeRecord, readForgeTrunk, seatOf } from './forge-config.mjs';
import { keptHeads, keptRun } from './kept-run.mjs';
import { forgeClosure, forgeInputs } from './raise-plan.mjs';
import { riteEnds, riteNow } from './rite-running.mjs';
import { containsOver, foldHands, forgeRuns, trunkFolds } from './talos-land.mjs';

/** The env word a rite this hand runs carries: the hand's own pid, so the raise's tail never ends the keeper that runs it. */
export const PORCH_RAISING = 'PORCH_RAISING';

export const run = (cmd, args, opts = {}) => new Promise((ok, no) => execFile(cmd, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...opts }, (error, stdout, stderr) => (error ? no(Object.assign(error, { stdout, stderr })) : ok(String(stdout)))));
/**
 * The running container of one service in THIS home's house, or null. A trial house beside it answers the same service name, so the
 * compose project decides, read as the shim reads it (`houseProject`); a home that names no project answers null.
 */
export async function containerOf(service, checkout, { env = process.env, sh = run } = {}) {
  const project = houseProject(env.LARES_COMPOSE_FILE?.trim() || join(checkout, 'docker-compose.surface.yml'), env);
  if (!project) return null;
  const labels = [`project=${project}`, `service=${service}`].flatMap((label) => ['--filter', `label=com.docker.compose.${label}`]);
  return (await sh('docker', ['ps', '-q', ...labels, '--filter', 'status=running'])).trim().split('\n')[0] || null;
}
const labelOf = async (ref, label, kind = 'inspect') => (await run('docker', [kind === 'image' ? 'image' : 'inspect', ...(kind === 'image' ? ['inspect'] : []), '--format', `{{ index .Config.Labels "${label}" }}`, ref])).trim();

/** The host's hands over its checkout and docker; the door through `lares` on PATH (or `LARES_BIN`). */
export function hostHands({ checkout, env = process.env, runDir = null, house = null } = {}) {
  const bin = (env.LARES_BIN ?? '').trim();
  const lares = (args) => (bin ? run(process.execPath, [bin, ...args]) : run('lares', args));
  const laresCmd = (args) => (bin ? [process.execPath, [bin, ...args]] : ['lares', args]);
  // THE TRUNK READS THE HOUSE REPO'S ENTRY: the forge wiki's `$:/config/lares/forge/node/repo/<repo>` for the repo the checkout's
  // origin names, at each use so an edit needs no restart.
  const seat = () => seatOf(checkout);
  const standingRevision = async () => { const id = await containerOf('lares', checkout, { env }); return id ? (await labelOf(id, 'org.opencontainers.image.revision')) || null : null; };
  const trunkName = async () => readForgeTrunk(await seatOf(checkout), (title) => forgeRecord(title, laresCmd));
  // One reader per use, so each reads a fresh fetch of the trunk.
  const carriedIn = () => containsOver(checkout, async () => run('git', ['-C', checkout, 'fetch', '-q', 'origin', await trunkName()]));
  return {
    trunkName,
    seat,
    read: (title) => forgeRecord(title, laresCmd),
    put: (title, fields, unset = []) => lares(['put', `title=${wikiTitle('forge', title)}`, `fields=${JSON.stringify(fields)}`, ...(unset.length > 0 ? [`unset=${unset.join(',')}`] : [])]),
    trunk: async () => (await run('git', ['-C', checkout, 'ls-remote', 'origin', `refs/heads/${await trunkName()}`])).split(/\s+/)[0] || null,
    house: standingRevision,
    moves: async (from, to) => {
      await run('git', ['-C', checkout, 'fetch', '-q', 'origin', await trunkName()]);
      return (await run('git', ['-C', checkout, 'diff', '--name-only', '--no-renames', from, to])).split('\n').filter(Boolean);
    },
    rite: riteNow,
    riteEnds,
    // THE LEI'S DEBT on the trunk's line, read and never moved: null where the vessel answers no whole reading.
    halves: async () => {
      let text;
      try { text = await lares(['rite', 'receipts', 'rite=kukulu', `branch=${await trunkName()}`, 'face=0', 'json=true']); } catch (error) { text = error?.stdout ?? ''; }
      try {
        const a = JSON.parse(String(text).trim().split('\n').filter(Boolean).at(-1) ?? '');
        return a?.ok === true && Array.isArray(a.data?.standing) && Array.isArray(a.data?.pending) ? { standing: a.data.standing, pending: a.data.pending } : null;
      } catch { return null; }
    },
    mark: async (m) => { if (!house) throw new Error('no house root names the mark\'s file'); writeMarkAt(markPathOf(house), m); },
    // THE FORGE IMAGE MOVES where the head's forge closure differs from the label the running forge's image carries.
    forgeMoves: async (head) => {
      const id = await containerOf('forge-node', checkout, { env });
      if (!id) return false;
      const image = (await run('docker', ['inspect', '--format', '{{.Image}}', id])).trim();
      const label = await labelOf(image, 'lares.forge.closure', 'image');
      if (!label) return null;
      await run('git', ['-C', checkout, 'fetch', '-q', 'origin', await trunkName()]);
      const tree = await mkdtemp(join(tmpdir(), 'vulcan-raise-'));
      try {
        const dockerfile = await run('git', ['-C', checkout, 'show', `${head}:Dockerfile.forge`]);
        await run('bash', ['-c', 'git -C "$1" archive "$2" -- Dockerfile.forge "${@:4}" | tar -x -C "$3"', '_', checkout, head, tree, ...forgeInputs(dockerfile)]);
        return forgeClosure(tree) !== label;
      } finally { await rm(tree, { recursive: true, force: true }); }
    },
    bodies: async () => {
      const id = await containerOf('forge-node', checkout, { env });
      if (!id) return [];
      const reader = await readFile(join(checkout, 'tools', 'forge-bodies.mjs'), 'utf8');
      const out = await new Promise((ok, no) => { const c = execFile('docker', ['exec', '-i', id, 'node', '--input-type=module', '-'], { encoding: 'utf8' }, (e, so, se) => (e ? no(Object.assign(e, { stderr: se })) : ok(so))); c.stdin.end(reader); });
      return out.trim().split(',').filter(Boolean);
    },
    forgeUp: () => keptRun(laresCmd(['up', 'forge']), { env: { ...env, [PORCH_RAISING]: String(process.pid) } }),
    // THE RITE'S OWN ANSWER rides its last stdout line (`{ok, data}`): the owed landing reads off it.
    // THE RITE'S WHOLE OUTPUT rests in one file under the run dir (stdout and stderr in the order they came), and the answer carries
    // its stopping lines: a refusal never loses its cause to a two-line tail.
    kukulu: async (head = '') => {
      const dataOf = (text) => { try { return JSON.parse(String(text ?? '').trim().split('\n').filter(Boolean).at(-1) ?? '')?.data ?? null; } catch { return null; } };
      // THE PORCH KEEPS TWO RAISES: the heads the house names before the rite (the head asked, the revision the vessel stands on,
      // which a landing turns into the rollback, and the permanent mark's) key the logs that stay; every other raise log burns.
      // A house that names neither (no vessel stands, no mark rests) burns nothing: the rollback's log never burns unnamed.
      const standing = await standingRevision().catch(() => null), mark = house ? readMarkAt(markPathOf(house))?.head ?? null : null;
      const keep = standing || mark ? keptHeads({ asked: head, standing, mark }) : null;
      return keptRun(laresCmd(['rite', 'kukulu']), { runDir, name: `kukulu-${short(head) || 'head'}`, dataOf, keep, env: { ...env, [PORCH_RAISING]: String(process.pid) } });
    },
    land: async (o) => {
      let text;
      try { text = await lares([...landArgs(o), 'json=true']); } catch (error) { text = error?.stdout ?? ''; if (!String(text).trim()) throw error; }
      const a = JSON.parse(String(text).trim().split('\n').filter(Boolean).at(-1) ?? '{}');
      return a?.ok === true ? { ok: true, par: a.data?.par === true } : { ok: false, code: a?.error?.code, message: a?.error?.message };
    },
    wear: async () => { try { await lares(['wear', 'json=false']); return true; } catch { return false; } },
    // THE SET-DOWN under the lei, in the rite's own words; its answer rides the last stdout line as a landing's does.
    abandon: async (o) => {
      let text;
      try { text = await lares([...abandonArgs(o), 'json=true']); } catch (error) { text = error?.stdout ?? ''; if (!String(text).trim()) throw error; }
      const a = JSON.parse(String(text).trim().split('\n').filter(Boolean).at(-1) ?? '{}');
      return a?.ok === true ? { ok: true } : { ok: false, code: a?.error?.code, message: a?.error?.message };
    },
    // THE FOLD'S HEARING over the checkout's own git: the trunk fetched once, then each run fact's head read against it.
    foldLanded: async (at, head) => trunkFolds(at, head, { runs: forgeRuns, contains: carriedIn(), folds: foldHands(house ? { house } : {}) }),
    contains: (rev, head) => carriedIn()(rev, head),
    // THE DIGEST THE VESSEL RUNS: the running lares container's own image, never the tag's.
    ranImage: async () => { const id = await containerOf('lares', checkout, { env }); return id ? (await run('docker', ['inspect', '--format', '{{.Image}}', id])).trim() || null : null; },
  };
}
