/**
 * forge-config — the settings a forge's host hands read, off the forge wiki: each repo's trunk and Talos's era.
 *
 * Each repo a forge hosts names its trunk in ONE entry, `$:/config/lares/forge/<forge>/repo/<repo>` (its `trunk` field;
 * @lararium/mesh config-defaults `FORGE_REPOS`). The entry rests in the forge wiki, its one home: the plugin ships each house
 * entry as a shadow there, an entry the operator writes answers above it, and kilo's passes read the same wiki. A host hand
 * reads it through the house's door (`lares get title=lar://forge/…`), so no file under the house root answers a second time. Where
 * the wiki holds no record, the hand reads the shadow layer its own tree ships (@lararium/mesh `shippedForgeRecord`): the record
 * that wiki answers once a raise lays this tree's plugin, so a hand on new code never waits on its own raise. A record no layer
 * names refuses by title (`TrunkUnnamed`); a door that does not answer refuses with its own words.
 *
 * Talos's era (`$:/config/lares/talos/era`) rides the same road: the hands read the forge wiki's record, the one kilo's talos pass
 * reads, and a wiki with no override answers the plugin's shadow.
 */
import { wikiTitle } from '../packages/lararium-mesh/src/wiki-title.ts';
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
  const [file, args] = cmd(['get', `title=${wikiTitle('forge', title)}`, 'aperture=arc', 'json=true']);
  try { ({ stdout } = await exec(file, args, { maxBuffer: 16 * 1024 * 1024 })); }
  catch (error) {
    stdout = error?.stdout ?? '';
    // A READ THAT DIED WITH NO ANSWER speaks for no wiki: it carries the door's own last words and `unanswered`, so a waiting reader asks again.
    if (!stdout) {
      const words = String(error?.stderr ?? '').trim().split('\n').filter(Boolean).at(-1) ?? String(error?.message ?? error).split('\n')[0];
      throw Object.assign(new Error(`the forge wiki did not answer ${title}: ${words}`), { unanswered: true });
    }
  }
  let answer;
  try { answer = JSON.parse(stdout); } catch { throw new Error(`the forge wiki answered ${title} with no JSON`); }
  // A stood-down house answers its await, which speaks for no wiki: it refuses by name, so no shadow stands in for an entry the wiki may hold.
  if (answer?.data?.['house-down'] === true) throw new Error(`the forge wiki did not answer ${title}: the house stands down (${answer.data.await?.why ?? 'no await named'})`);
  if (answer?.ok === true) return answer?.data?.tiddler?.fields ?? null;
  if (answer?.error?.code === 'not-found') return null;
  throw new Error(`the forge wiki refused ${title}: ${answer?.error?.message ?? 'no cause named'}`);
}

/**
 * A door read that answered for no wiki: the house's own await words (`forgeRecord`, house-down-get.ts). Pure.
 * A WRITE THE CLI QUEUED reads the same (forge-hand.the-raise.wakes-the-forge): the forge holds no key of its own and presents the
 * place the vessel's standing names beside its socket, so a put that meets a vessel still re-standing (its socket up, its standing
 * naming no place yet) rests in the outbox as `queued: the door answered nothing (no vessel key under …)`. That answer names the
 * vessel mid-raise, never a refusal: the reader waits through it on the one wait below, and the outbox pours at its next call.
 */
export const standsDown = (error) => /the house stands down|queued: the door answered nothing|no vessel key under/.test(String(error?.message ?? error));
/** How many unanswered reads running a waiting reader takes before the last one's words throw: a raise loses one or two, a broken door every one. */
export const UNANSWERED_READS = 6;
/** The first pace a reader spends waiting for the house's wikis to load under an answering door; each wait doubles it. */
export const STANDS_DOWN_PACE_MS = 2_000;
/** The widest pace between two reads that wait for the wikis. */
export const STANDS_DOWN_PACE_CAP_MS = 60_000;
// clockless: P — the pause spaces two reads of a stood-down wiki; the wiki's answer, never the clock, ends the wait.
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * THE READERS WAIT THROUGH A RESTAND (lar:///vulcan.the-readers.wait-through-a-restand): the door answers before the house loads
 * its wikis, so a forge reader can meet "the house stands down" under an answering door. Every reader waits that window out on
 * this ONE wait: `read()` reads again, paced (2s doubling to a 60s cap), until it answers, and the reader resumes with that
 * answer. A read that died with no answer (`unanswered`: the door closed under it mid-raise) asks again too, up to
 * `UNANSWERED_READS` of them running, since a read repeats with no loss. Any other refusal throws through unwaited. `met` names a reader that already met the stood-down house, so its wait
 * opens on a pace. One line names the wait, one its end.
 */
export async function waitsThroughRestand(read, { where, who, met = false, sleep = pause, say = (line) => console.log(`forge: ${line}`) }) {
  let lost = 0;
  for (let waits = 0; ; met = true) {
    if (met) {
      const ms = Math.min(STANDS_DOWN_PACE_MS * 2 ** waits, STANDS_DOWN_PACE_CAP_MS);
      if (waits === 0) say(`${where}: ${lost > 0 ? 'the forge wiki gave this read no answer' : 'the forge wiki answers that the house stands down (its islands still load)'}; ${who} waits and reads again, paced from ${ms / 1000}s`);
      waits++;
      await sleep(ms);
    }
    try {
      const answer = await read();
      if (waits > 0) say(`${where}: the forge wiki reads after ${waits} paced waits; ${who} resumes`);
      return answer;
    } catch (error) {
      if (standsDown(error)) { lost = 0; continue; }
      if (error?.unanswered !== true || ++lost >= UNANSWERED_READS) throw error;
    }
  }
}
/** A title reader (`read(title)`, as `forgeRecord`) whose every read waits through a restand, named by its title. */
export const readsThroughRestand = (read, { who, sleep, say }) => (title) => waitsThroughRestand(() => read(title), { where: title, who, sleep, say });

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
