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
import { waitForHouse } from '../packages/lararium-mesh/src/house-wait.ts';
import { restOnDoor } from './house-door-rest.mjs';
import { wikiTitle } from '../packages/lararium-mesh/src/wiki-title.ts';
import { houseExec as exec } from './house-ask.mjs';
import { NODE_FORGE, TALOS_ERA_TITLE, TrunkUnnamed, forgeRepoTitle, forgeTrunk, repoNameOf, shippedForgeRecord, talosEra } from '../packages/lararium-mesh/src/config-defaults.ts';

export { NODE_FORGE, TALOS_ERA_TITLE, TrunkUnnamed, forgeRepoTitle, repoNameOf };


const lanes = new Map();
/**
 * ONE ASK FEEDS EVERY WAITER: each `lares` costs a process of about 250 MB, and every waiting crest asks for the same entry. One read
 * of a question runs; whoever asks meanwhile shares the one read after it, which starts past their ask, so each hears the wiki as
 * it stood at their ask or later. A read that breaks breaks for its own askers alone; the next one asks afresh.
 */
function sharedAsk(key, ask) {
  const run = () => {
    const lane = { next: null };
    lanes.set(key, lane);
    return lane.running = ask().finally(() => { if (!lane.next) lanes.delete(key); });
  };
  const lane = lanes.get(key);
  return lane ? lane.next ??= lane.running.then(run, run) : run();
}

/**
 * One forge-wiki record's fields through the door, or null where the wiki holds none; a door that does not answer throws.
 * `cmd(args)` names the `lares` a hand runs, as `[file, args]` (a host hand may run its own `LARES_BIN`).
 */
export async function forgeRecord(title, cmd = (args) => ['lares', args]) {
  const [file, args] = cmd(['get', `title=${wikiTitle('forge', title)}`, 'aperture=arc', 'json=true']);
  return sharedAsk(JSON.stringify([file, args]), () => readRecord(title, file, args));
}
async function readRecord(title, file, args) {
  let stdout;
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
/** A forge read waits through the house's raising answer or a dropped connection. */
export async function waitsThroughRestand(read, { where, who, met = false, sleep, say = (line) => console.log(`forge: ${line}`), signal }) {
  let waits = 0;
  const answer = await waitForHouse({
    met, signal,
    probe: async () => {
      try { return { ready: true, value: { answer: await read() } }; }
      catch (error) { if (!standsDown(error) && error?.unanswered !== true) throw error; return { ready: false }; }
    },
    onWait: () => say(`${where}: the forge wiki stands down or did not answer; ${who} waits and reads again`),
    // clockless: P — the fallback spaces reads; the house's answer ends the wait.
    rest: async () => { waits++; await (sleep ? sleep(1000) : restOnDoor(1000)); },
  });
  if (signal?.aborted) throw signal.reason ?? new Error('the reader stopped waiting');
  if (waits) say(`${where}: the forge wiki reads after ${waits} waits; ${who} resumes`);
  return answer.answer;
}
/** A title reader (`read(title)`, as `forgeRecord`) whose every read waits through a restand, named by its title. */
export const readsThroughRestand = (read, { who, sleep, say }) => (title) => waitsThroughRestand(() => read(title), { where: title, who, sleep, say });

/** The titles a filter answers in the forge wiki; a stood-down house refuses by its own words, as `forgeRecord` does. */
export async function houseTitles(filter) {
  const { stdout } = await exec('lares', ['get', `title=${wikiTitle('forge')}`, `filter=${filter}`, 'json=true'], { maxBuffer: 16 * 1024 * 1024 });
  const data = JSON.parse(stdout)?.data;
  if (data?.['house-down'] === true) throw new Error(`the forge wiki did not answer ${filter}: the house stands down (${data.await?.why ?? 'no await named'})`);
  return data?.titles ?? [];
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
