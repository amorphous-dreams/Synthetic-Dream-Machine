/**
 * forge-config — the settings a forge's host hands read, off the forge wiki: each repo's trunk and Talos's era.
 *
 * Each repo a forge hosts names its trunk in ONE entry, `$:/config/lares/forge/<forge>/repo/<repo>` (its `trunk` field;
 * @lararium/mesh config-defaults `FORGE_REPOS`). The entry rests in the forge wiki, its one home: the plugin ships each house
 * entry as a shadow there, an entry the operator writes answers above it, and kilo's passes read the same wiki. A host hand
 * reads it through the house's door (`lares get … recipe=forge`), so no file under the house root answers a second time. Where
 * the wiki holds no record, the hand reads the shadow layer its own tree ships (@lararium/mesh `shippedForgeRecord`): the record
 * that wiki answers once a raise lays this tree's plugin, so a hand on new code never waits on its own raise. A record no layer
 * names refuses by title (`TrunkUnnamed`); a door that does not answer refuses with its own words.
 *
 * Talos's era (`$:/config/lares/talos/era`) rides the same road: the hands read the forge wiki's record, the one kilo's talos pass
 * reads, and a wiki with no override answers the plugin's shadow.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { NODE_FORGE, TALOS_ERA_TITLE, TrunkUnnamed, forgeRepoTitle, forgeTrunk, repoNameOf, shippedForgeRecord, talosEra } from '../packages/lararium-mesh/src/config-defaults.ts';

export { NODE_FORGE, TALOS_ERA_TITLE, TrunkUnnamed, forgeRepoTitle, repoNameOf };

const exec = promisify(execFile);

/**
 * One forge-wiki record's fields through the door, or null where the wiki holds none; a door that does not answer throws.
 * `cmd(args)` names the `lares` a hand runs, as `[file, args]` (a host hand may run its own `LARES_BIN`).
 */
export async function forgeRecord(title, cmd = (args) => ['lares', args]) {
  let stdout;
  const [file, args] = cmd(['get', `title=${title}`, 'recipe=forge', 'aperture=arc', 'json=true']);
  try { ({ stdout } = await exec(file, args, { maxBuffer: 16 * 1024 * 1024 })); }
  catch (error) { stdout = error?.stdout ?? ''; if (!stdout) throw new Error(`the forge wiki did not answer ${title}: ${String(error?.message ?? error).split('\n')[0]}`); }
  let answer;
  try { answer = JSON.parse(stdout); } catch { throw new Error(`the forge wiki answered ${title} with no JSON`); }
  // A stood-down house answers its await, which speaks for no wiki: it refuses by name, so no shadow stands in for an entry the wiki may hold.
  if (answer?.data?.['house-down'] === true) throw new Error(`the forge wiki did not answer ${title}: the house stands down (${answer.data.await?.why ?? 'no await named'})`);
  if (answer?.ok === true) return answer?.data?.tiddler?.fields ?? null;
  if (answer?.error?.code === 'not-found') return null;
  throw new Error(`the forge wiki refused ${title}: ${answer?.error?.message ?? 'no cause named'}`);
}

/** One forge record: the wiki's own, else the shadow this tree ships. `read(title)` answers the wiki's fields or null. */
export async function forgeLayers(title, read = forgeRecord) {
  return (await read(title)) ?? shippedForgeRecord(title);
}

/** The trunk one (forge, repo) names, off its entry in the forge wiki (the tree's shadow where the wiki holds none). */
export async function readForgeTrunk(at, read = forgeRecord) {
  return forgeTrunk(await forgeLayers(forgeRepoTitle(at), read), at);
}

/** The (forge, repo) a node-forge checkout, mirror or bench seats: its origin's repo on the node forge. */
export async function seatOf(dir, git = async (args) => (await exec('git', args)).stdout) {
  return { forge: NODE_FORGE, repo: repoNameOf((await git(['-C', dir, 'remote', 'get-url', 'origin'])).trim()) };
}

/** Talos's era (`alpha` | `beta`) off the forge wiki's `$:/config/lares/talos/era` (the tree's shadow where the wiki holds none). */
export async function readForgeEra(read = forgeRecord) {
  return talosEra((await forgeLayers(TALOS_ERA_TITLE, read))?.text);
}
