#!/usr/bin/env node
/**
 * vulcan-raise: THE RAISE HAND (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise). It stands outside the vessel it raises, on the host. A
 * file event on the forge's shore wakes one `reconcile`: the hand reads the trunk and the house, lays both as Vulcan's facts where they
 * moved, and walks the open raise. It decides nothing. The proposal reads off `raise-proposal`, and each next act off `raise-step`
 * (packages/lararium-tw5/src/raise/, modules of the forge plugin), so a wiki and this hand read one law, and the hand still holds it
 * while the raise keeps the house dark.
 *
 *   LAR_ROOT=<house> node tools/vulcan-raise.mjs [checkout=<dir>]   one reconcile, its lines on stdout
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OWED_LIGHT_FIELDS, trunkFactTitle } from '../packages/lararium-mesh/src/config-defaults.ts';
import { lightLandedOf } from '../packages/lararium-tw5/src/raise/raise-answer.ts';
import { quietMoves } from '../packages/lararium-tw5/src/raise/raise-gate.ts';
import { faceName, restingAt } from '../packages/lararium-tw5/src/raise/raise-halves.ts';
import { HOUSE_FACT, RAISE, RAISE_PLACE, raiseAskOf, raiseLands, raiseOwesLight, raiseProposalOf } from '../packages/lararium-tw5/src/raise/raise-proposal.ts';
import { sameRevision, shortRev as short } from '../packages/lararium-tw5/src/raise/raise-revision.ts';
import { raiseStep } from '../packages/lararium-tw5/src/raise/raise-step.ts';
import { lastLine, raiseRunDir } from './kept-run.mjs';
import { hearTrunk } from './talos-land.mjs';
import { hostHands } from './vulcan-hands.mjs';

/** The shore dir the raise proposal rests in (a stream of Vulcan's shrine). */
export const RAISE_DIR = 'ha.ka.ba/shrine/sprite/vulcan';
/** A file event names the raise's shore dir. */
export const raiseMoved = (filename) => typeof filename === 'string' && (filename === RAISE_DIR || filename.startsWith(`${RAISE_DIR}/`));

/** The name the kernel gives this boot of the machine; null where no kernel here names one. */
const machineBoot = () => { try { return readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim().slice(0, 8) || null; } catch { return null; } };

/**
 * THE HAND LANDS WHAT THE RITE NAMED: each owed half in turn (`land(o)` -> {ok, par, code, message}); a `vessel-locked` answer
 * wears once (`wear()` -> bool) and lands that half again. Answers {ok, landed: faces, why}. Ports only; no clock.
 */
export async function landOwed(owed, { land, wear }) {
  const landed = [];
  let worn = false;
  for (const o of owed) {
    let r = await land(o).catch((e) => ({ ok: false, code: 'land-unreached', message: lastLine(e) }));
    if (!r.ok && r.code === 'vessel-locked' && !worn) {
      worn = true;
      if (await wear().catch(() => false)) r = await land(o).catch((e) => ({ ok: false, code: 'land-unreached', message: lastLine(e) }));
    }
    const face = faceName(o);
    if (!r.ok) return { ok: false, landed, why: `the landing of ${face} (tessera ${o.tessera.slice(0, 12)}) refused ${r.code ?? ''}: ${String(r.message ?? '').slice(0, 160)}`.replace(/\s+/g, ' ') };
    if (r.par !== true) return { ok: false, landed, why: `the landing of ${face} (tessera ${o.tessera.slice(0, 12)}) read no par` };
    landed.push(face);
  }
  return { ok: true, landed, why: '' };
}

/**
 * THE HAND CLEARS WHAT THE RITE NAMED: lands each half `clearing.land` names (`landOwed`, at par), then sets each `setDown` half
 * down (`abandon(o)` -> {ok, code, message}). Answers {ok, cleared: faces, why}. Ports only; no clock.
 */
export async function clearDebt(clearing, { land, wear, abandon }) {
  const cleared = [];
  if (clearing.land.length > 0) {
    const landed = await landOwed(clearing.land, { land, wear });
    if (!landed.ok) return { ok: false, cleared: landed.landed, why: landed.why };
    cleared.push(...landed.landed.map((f) => `${f} landed`));
  }
  for (const o of clearing.setDown) {
    const r = await abandon(o).catch((e) => ({ ok: false, code: 'abandon-unreached', message: lastLine(e) }));
    if (!r.ok) return { ok: false, cleared, why: `the set-down of ${faceName(o)} (tessera ${o.tessera.slice(0, 12)}) refused ${r.code ?? ''}: ${String(r.message ?? '').slice(0, 200)}`.replace(/\s+/g, ' ') };
    cleared.push(`${faceName(o)} set down`);
  }
  return { ok: true, cleared, why: '' };
}

/**
 * The keeper: `reconcile()` reads once and answers, serialized (a wake during a reconcile runs one more after it). `ports` stands as
 * `hostHands` answers it (tools/vulcan-hands.mjs), with `say(line)`, `boot` and `yields()` (a raise left this process a successor owed:
 * the hand ends after that one raise, and the successor, on the new release, reads the trunk as it starts).
 */
export function raiseKeeper(ports) {
  const { put, trunk, trunkName, seat, house, rite, forgeMoves, bodies, forgeUp = null, kukulu, land = null, wear = async () => false, contains = async () => false, moves = async () => [],
    abandon = null, ranImage = async () => null, halves = null, mark = async () => {}, riteEnds = null, foldLanded = null, yields = () => false, boot = machineBoot(), say = (line) => console.log(`vulcan-raise: ${line}`) } = ports;
  const ran = new Set();
  const quietly = (read) => read().catch(() => null);
  // A REFUSED READ SAYS SO: the hand goes on as over an unread record, and the log names the door's own words, once while they stay the same.
  const refusals = new Map();
  const read = async (title) => {
    try { const fields = await ports.read(title); refusals.delete(title); return fields; }
    catch (error) {
      const why = lastLine(error);
      if (refusals.get(title) !== why) { refusals.set(title, why); say(`a read answered nothing: ${why}`); }
      return null;
    }
  };
  /** Land halves at `head`; once all land at par, the permanent mark names the head and the image they bound, as the rite's own landing writes it. */
  const landAt = async (head, owed) => {
    const done = await landOwed(owed, { land, wear });
    say(`${short(head)}: ${done.ok ? `landed ${done.landed.join(', ')} at par` : done.why}`);
    const image = owed[0]?.image;
    if (done.ok && image) await mark({ head: owed[0].head ?? head, image, branch: await trunkName() }).catch((error) => say(`${short(head)}: the permanent mark did not write (${lastLine(error)}); the landing stands`));
    return done;
  };
  /** Read and land what rests begun at the head the house stands on: null where nothing rests. */
  const settle = async (head) => {
    if (halves === null || land === null) return null;
    let rests = await quietly(halves);
    if (rests === null && await wear().catch(() => false)) rests = await quietly(halves);
    const at = restingAt(rests, { head, ran: await quietly(ranImage), branch: await trunkName() });
    if (at.why !== undefined) { say(`${short(head)}: ${at.why}`); return { ok: false, landed: [], why: at.why }; }
    if (at.owed.length === 0) return null;
    say(`${short(head)}: the house stands on the head and ${at.owed.length} half(s) rest begun there; the hand lands each`);
    return landAt(head, at.owed);
  };

  /** THE FACTS: each lands only where it moved, since a fact moving wakes kilo's pass. The seat keys them, so one repo's landing raises no other's house. */
  const layFacts = async (at, head, rev) => {
    if (head) {
      const title = trunkFactTitle(at);
      if (!sameRevision((await read(title))?.head, head)) { await put(title, { head, branch: await trunkName(), forge: at.forge, repo: at.repo, place: RAISE_PLACE }); say(`trunk reads ${short(head)}`); }
      if (foldLanded !== null) {
        const heard = await hearTrunk(at, head, { read, put, folding: foldLanded });
        for (const stream of heard?.folded ?? []) say(`${short(head)}: folded ${stream}`);
        for (const stream of heard?.hummed ?? []) say(`${short(head)}: the landing hummed ${stream} closed`);
        for (const b of heard?.broke ?? []) say(`${short(head)}: the fold of ${b.stream} broke (${b.why}); the next wake reads the head again`);
      }
    }
    if (rev) {
      const was = await read(HOUSE_FACT);
      if ((was?.revision ?? '') !== rev || was?.forge !== at.forge || was?.repo !== at.repo) { await put(HOUSE_FACT, { revision: rev, forge: at.forge, repo: at.repo, place: RAISE_PLACE }); say(`house stands on ${short(rev)}`); }
    }
  };
  /** The open raise as its record reads once the facts lie: a light that landed answers, and the proposal the facts ask lands where kilo's pass has not written it. */
  const openRaise = async (at, rev) => {
    let fields = await read(RAISE);
    const lit = lightLandedOf(fields, rev);
    if (lit !== null) { await put(RAISE, lit, OWED_LIGHT_FIELDS); say(`${short(fields['caused-by'])}: ${lit.why}; ${lit.answer}`); fields = await read(RAISE); }
    if (raiseOwesLight(fields, rev)) return null;
    const want = raiseProposalOf(await read(trunkFactTitle(at)), await read(HOUSE_FACT));
    if (want !== null && raiseLands(fields, want, rev)) { await put(RAISE, want, OWED_LIGHT_FIELDS); fields = await read(RAISE); }
    const open = raiseAskOf(fields);
    return open === null ? null : { ...open, answer: fields?.answer };
  };

  /** The hands `raise-step` names, each answering what it saw. */
  const hands = {
    settle: async (_act, seen) => ({ settled: await settle(seen.head) }),
    raise: async (act, seen) => {
      ran.add(seen.head);
      if (act.answer) await put(RAISE, { answer: act.answer });
      const end = await kukulu(seen.head).catch((error) => ({ ok: false, why: lastLine(error) }));
      if (end.log) say(`${short(seen.head)}: the rite's whole output rests at ${end.log}`);
      return { ran: end, runs: act.again ? 1 : (seen.runs ?? 0) + 1, again: act.again || seen.again, house: await quietly(house), image: abandon === null ? null : await quietly(ranImage) };
    },
    clear: async (act) => ({ cleared: act.clearing === null ? null : await clearDebt(act.clearing, { land, wear, abandon }) }),
    land: async (act, seen) => ({ landed: await landAt(seen.head, act.owed) }),
    carries: async (_act, seen) => ({ carries: await contains(seen.head, seen.house).catch(() => false) }),
  };
  /** Walk one open raise to the act that ends it. */
  const walk = async (open, rev) => {
    let seen = { head: open.head, answer: open.answer, boot, rev, running: await quietly(rite),
      quiet: Boolean(rev) && !sameRevision(open.head, rev) && quietMoves(await moves(rev, open.head).catch(() => [])),
      can: { hear: riteEnds !== null, clear: abandon !== null && land !== null, land: land !== null } };
    for (;;) {
      const act = raiseStep(seen);
      if (act.say) say(`${short(open.head)}: ${act.say}`);
      if (hands[act.do] === undefined) return { act, seen };
      seen = { ...seen, ...await hands[act.do](act, seen) };
    }
  };

  const once = async () => {
    const [head, rev] = [await quietly(trunk), await quietly(house)];
    const at = await seat();
    await layFacts(at, head, rev);
    const open = await openRaise(at, rev);
    if (open === null) return { outcome: 'none' };
    if (ran.has(open.head)) return { outcome: 'ran' };
    const { act, seen } = await walk(open, rev);
    if (act.do === 'await-rite') { await riteEnds(); return once(); }
    if (act.do === 'hold') { if (open.answer !== act.answer) await put(RAISE, { answer: act.answer }); return { outcome: 'held', why: act.why }; }
    if (seen.house) await put(HOUSE_FACT, { revision: seen.house, place: RAISE_PLACE }).catch(() => {});
    // THE RAISE ANSWERS ITS HEAD: the answer carries the head it answers, so one landing over a newer ask leaves that ask unanswered.
    await put(RAISE, { ...act.fields, 'caused-by': open.head, asked: open.asked });
    // A NEWER TRUNK HEAD ASKS AGAIN: a head that landed while this rite ran reads now, never after a wake that may not come.
    const now = seen.ran && act.outcome !== 'owed' ? await quietly(trunk) : null;
    if (now && !sameRevision(now, open.head)) {
      if (!yields()) { say(`${short(open.head)}: the trunk moved to ${short(now)} while the rite ran; the hand reads it`); return once(); }
      say(`${short(open.head)}: the trunk moved to ${short(now)} while the rite ran; this hand ends here, and the hand that follows on the new release reads it`);
    }
    return { outcome: act.outcome, ...act.fields };
  };
  /** The forge a raise left standing for its bodies takes its new image here, once per head, with no rite. */
  const finished = new Set();
  const finishForge = async () => {
    if (forgeUp === null) return;
    const [head, rev] = [await trunk().catch(() => null), await house().catch(() => null)];
    if (!head || !sameRevision(head, rev) || finished.has(head)) return;
    if (await rite().catch(() => 'unread') !== null || await forgeMoves(head).catch(() => null) !== true) return;
    const working = await bodies().catch(() => null);
    if (working === null || working.length > 0) return;
    finished.add(head);
    say(`${short(head)}: the forge rests and runs an older image; lares up forge runs`);
    const r = await forgeUp().catch((error) => ({ ok: false, why: lastLine(error) }));
    say(`${short(head)}: ${r.ok ? 'the forge stands on its new image' : `lares up forge stopped: ${r.why}`}`);
  };
  let running = null, again = false;
  const reconcile = async () => {
    if (running) { again = true; return running; }
    running = (async () => { let last; do { again = false; last = await once(); } while (again && !yields()); if (!yields()) await finishForge(); return last; })();
    try { return await running; } finally { running = null; }
  };
  return { reconcile };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map((s) => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
  const checkout = resolve(args.checkout || process.cwd());
  const house = (process.env.LAR_ROOT ?? '').trim() || null;
  const runDir = raiseRunDir(house);
  delete process.env.LAR_ROOT;
  const r = await raiseKeeper(hostHands({ checkout, runDir, house })).reconcile();
  if (r.outcome === 'none') console.log('vulcan-raise: no raise reads open');
}
