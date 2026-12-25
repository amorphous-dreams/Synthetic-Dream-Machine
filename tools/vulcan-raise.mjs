#!/usr/bin/env node
/**
 * vulcan-raise: THE RAISE HAND (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise). Vulcan's pass (packages/lararium-tw5/src/vulcan-pass.ts
 * `raisePass`) reads the landed trunk against the revision the house stands on and writes ONE raise proposal in the one msg shape,
 * caused-by the landed head, at `lar:///ha.ka.ba/shrine/sprite/vulcan/raise`. This hand answers it. It stands OUTSIDE the vessel it
 * raises: on the host, beside the porch keeper (tools/porch-keeper.mjs hears the forge's shore and wakes it), or run once by the
 * host seat (`node tools/vulcan-raise.mjs`). No clock decides: a shore event wakes a reconcile, and a reconcile reads the trunk and
 * the house, lays them as Vulcan's facts where they moved (so kilo's pass hears the trunk moving), then answers the raise.
 *
 * THE GATES, in order (each a hand's reading):
 *   a rite runs for a raise this hand began, or over a house already on the head -> the hand waits for that rite's end, then reads again
 *   the house already stands on the head    -> `raised <rev>`, no rite runs (a hand raised it first), once no half rests begun there
 *   a rite already runs                     -> `held <why>`, the proposal keeps breathing `ask`; the next wake reads again
 *   a rite this hand began (`raising`) ended short of the head -> `refused <why>`, never a second rite for the head
 *   a rite this hand began under an earlier boot of the machine -> it runs again: the restart ended it, no verdict did
 *   otherwise `lares rite kukulu` runs ONCE for the head -> `raised <rev>` (the revision the house then stands on) or
 *       `refused <why>`; either answer breathes `answered`, and the hand never runs the rite for that head again.
 *
 * THE RAISE WAITS FOR NO BODY: the shim's own plan (tools/raise-plan.mjs) holds the forge container while a body breathes there, or
 * while its bodies read unknown, and stands the rest of the raise without it. So the hand asks nothing of the forge before a rite.
 * THE FORGE FINISHES ALONE: where the house stands on the trunk and the forge still runs an older image, the hand runs
 * `lares up forge` on the first wake that reads no body there, once per head; the shim reads the bodies again before it moves.
 *
 * THE RAISE ANSWERS ITS HEAD (vulcan.raise.answers-its-head): `raised <rev>` lands only where `<rev>` names the head asked; a
 * rite that leaves the house on another revision answers `refused`, naming both. Each answer carries the `caused-by` it answers,
 * so a head that landed mid-rite keeps its own ask, and the hand reads the trunk again before it rests.
 *
 * THE FACES LAND (vulcan.lands.its-faces): a rite that stood the vessel and stopped at phase 8 (rite-land) with begun halves
 * unlanded names each in its answer (`owed`: tessera, the begun half's head and image, its face). The hand lands each by those
 * words (`lares rite land tessera=… head=… image=… face=…`); where the fresh vessel answers `vessel-locked` it wears once
 * (`lares wear`, which dials the pūlama) and lands again. Every landing at par answers raised; any other answers refused, naming
 * the landing that refused. The hand never begins on its own, and lands or sets down nothing the rite did not name.
 *
 * RAISED MEANS LANDED (raise-leaves-halves-begun): the house's revision says a vessel stood, never that its lei landed. Before this
 * hand answers raised off the revision, or refuses a rite that stopped with the vessel standing on the head, it reads the halves
 * resting begun at that head (`lares rite receipts rite=kukulu`): each one over the image the vessel runs it lands, and once all
 * land at par it writes the permanent mark the next rite reads. Halves that read nowhere, bind an image no vessel ran, or wait for
 * a face no lit face holds answer refused by name. A half begun at another head belongs to the next rite, which settles it.
 *
 * BEGUN-STALE NEVER STALLS A SELF-RAISE (rite.abandons.by-the-lei): the hand holds the kūkulu lei's grant as any seat does, so a
 * begun half the rite names it can neither land at its own head and the running image nor resume, it sets down by the rite's own
 * words (`lares rite land abandon=true tessera=… face=…`, spending nothing), then runs the rite ONCE more for the head. A half
 * the rite names at the head and image the vessel runs now it lands instead. That covers the debt a run refuses before it
 * begins (`kukulu-begun-stale`, `kukulu-begun-unmatched`, each half in the answer's `setDown`) and the halves a landing reads
 * bound to an image no vessel ran (`rite-land-differs`). A half no lit face holds (it waits for its face), a set-down that
 * refuses, or a second run that stops again answers refused by name: one clearing per head, never a loop.
 *
 * THE RITE STAYS WHOLE (vulcan.keeps.the-rite-whole): the hand keeps kūkulu's whole output (stdout and stderr, in order) in one file
 * under its run dir (`<house>/run/porch/kukulu-<head12>-<stamp>.log`), and its answer names that file and carries the stopping lines
 * (the shim's and the rite's own last words), so a refusal never loses its cause. A begun half that binds an image NO VESSEL RAN
 * (phase 8's rite-land-differs, the vessel running another digest) lands nowhere: landing it would rest a host half over an image
 * that never ran. The hand sets it down under the lei and raises once more (above); where it holds no set-down, it answers refused
 * naming both digests.
 *
 * THE FOLD HEARS THE LANDING (talos.fold.hears-every-landing): the reconcile that reads the trunk also folds, once per trunk head,
 * every arm's stream whose bench head that trunk now holds (tools/talos-land.mjs `trunkFolds`), whichever hand merged it: the crest
 * walk or the familiar's own merge and push. The trunk fact carries `folded=<head>` once every fold of that head stood, so a wake
 * after it folds nothing; a fold that broke leaves the mark unwritten and the next wake reads the head again.
 *
 * THE RITE READS THE HEAD IT RAISES (vulcan.runs.the-fresh-rite): the hand runs kūkulu from `cli/current`, the release cut at the
 * prior raise; the rite itself, right after its sync, builds the host CLI from the head and runs again from it where the code it
 * loaded was built from older source (packages/lares-cli/src/rite-fresh.ts), and that run's answer is the last stdout line this hand
 * reads. The hand needs no step of its own: the operator's terminal and the hand walk the one road.
 *
 * THE RAISE NAMES THE LIGHT IT NEEDS (vulcan.the-raise.names-the-light-it-needs): a rite that stops at the pūlama's gate on a light
 * only the operator's route strikes (its answer `awaits: hand`, exit 0, nothing spent) leaves the raise OWED, never answered: the
 * record leads with `owes: operator-light` and `hand: <the act> on a terminal`, its `why` with the rite's own words. An owed light
 * holds every later trunk head unasked (vulcan-pass.ts `raiseOwesLight`): no rite piles up per head behind it. Once the house moves
 * off the revision the record names (the operator's terminal struck the light and raised), the hand answers the owed head and the
 * next head asks again. The waking card reads the owed record as one line for every face (spirit-unfold.ts `lightCardOf`).
 *
 *   LAR_ROOT=<house> node tools/vulcan-raise.mjs [checkout=<dir>]   one reconcile, its lines on stdout
 */
import { execFile, spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { mkdtemp, readdir, readFile, readlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOUSE_FACT, RAISE, raiseAnsweredOff, raiseAskOf, raiseOwesLight, raiseProposalOf, sameRevision } from '../packages/lararium-tw5/src/vulcan-pass.ts';
import { OWED_LIGHT_FIELDS, OWES_OPERATOR_LIGHT, RAISE_OWED_BREATH, trunkFactTitle } from '../packages/lararium-mesh/src/config-defaults.ts';
import { markPathOf, readMarkAt, writeMarkAt } from '../packages/lares-cli/src/rite-kukulu-mark.ts';
import { forgeClosure, forgeInputs } from './raise-plan.mjs';
import { forgeRecord, readForgeTrunk, seatOf } from './forge-config.mjs';
import { wikiTitle } from '../packages/lararium-mesh/src/wiki-title.ts';
import { containsOver, foldHands, forgeRuns, hearTrunk, trunkFolds } from './talos-land.mjs';

/** The env word a rite this hand runs carries: the hand's own pid, so the raise's tail never ends the keeper that runs it. */
export const PORCH_RAISING = 'PORCH_RAISING';
/** The shore dir the raise proposal rests in (a stream of Vulcan's shrine). */
export const RAISE_DIR = 'ha.ka.ba/shrine/sprite/vulcan';

const lastLine = (error) => String(error?.stderr || error?.stdout || error?.message || error).trim().split('\n').filter(Boolean).slice(-2).join(' ').replace(/\s+/g, ' ').slice(0, 300);
/** The name the kernel gives this boot of the machine; null where no kernel here names one. */
const machineBoot = () => { try { return readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim().slice(0, 8) || null; } catch { return null; } };
const short = (rev) => String(rev ?? '').slice(0, 10);

/**
 * The gates' verdict on one open raise, before any rite runs. Answers `{act:'answer', fields}` (the hand lands it and runs
 * nothing), `{act:'hold', why}` or `{act:'raise'}`. Pure.
 */
export function raiseGate({ head, house, rite, pending = false, quiet = false }) {
  if (sameRevision(head, house)) return { act: 'answer', fields: { breath: 'answered', answer: `raised ${short(house)}`, why: pending ? `the rite this hand began stood the house on ${short(head)}` : 'the house already stands on the head; no rite ran' } };
  if (rite) return { act: 'hold', why: `a rite already runs (${rite})` };
  // ONCE PER HEAD, ACROSS KEEPERS: a raise marked `raising` whose rite runs nowhere and whose house stands short of the head
  // ended unanswered (the keeper itself stood again mid-raise); it answers refused, never a second rite.
  if (pending) return { act: 'answer', fields: { breath: 'answered', answer: `refused the rite begun for ${short(head)} ended unanswered`, why: `the house reads ${short(house) || 'unread'}` } };
  if (quiet) return { act: 'answer', fields: { breath: 'answered', answer: `stands ${short(house)}`, why: `${short(head)} moves tests and cloud checks alone since ${short(house)}, so no rite ran` } };
  return { act: 'raise' };
}

/**
 * A QUIET LANDING LEAVES THE HOUSE STANDING (lar:///ha.ka.ba/course/a-quiet-landing-leaves-the-house-standing): git names every path
 * between the revision the house stands on and the head asked, and where all of them hold tests or cloud checks a raise would only
 * darken the doors. Any other path raises, and so does a diff that reads nothing. Pure.
 */
export const QUIET_PATH = /^(packages\/[^/]+\/tests\/|tests\/|\.github\/|tools\/[^/]+\.test\.mjs$)/;
export const quietMoves = (paths) => paths.length > 0 && paths.every((path) => QUIET_PATH.test(path));

/**
 * THE STOPPING LINES of a rite's whole output: the last `n` lines the shim (`lares-container:`) or the rite (`kūkulu:`) spoke, in
 * order; where neither spoke, the last `n` lines that are not the JSON answer. Pure.
 */
export function stoppingLines(text, n = 4) {
  const lines = String(text ?? '').split('\n').map((l) => l.trim()).filter((l) => l !== '' && !/^\{.*\}$/.test(l));
  const own = lines.filter((l) => /^(lares-container:|kūkulu:|refused )/.test(l));
  return (own.length > 0 ? own : lines).slice(-n).map((l) => l.replace(/\s+/g, ' ').slice(0, 300));
}

/**
 * A CROWDED RAISE ASKS AGAIN (lar:///ha.ka.ba/kina/a-crowded-raise-waits-for-the-next-landing): the floor gate stopped the rite on
 * memory before anything began, so the same rite may run again; the gate itself waits for the room before a run starts. Three runs
 * in all, since a raise that empties the machine by itself would stop the same way each time. Pure.
 */
export const CROWDED_RUNS = 3;
export const stoppedCrowded = (ran) => ran?.ok === false && ran.crowded === true && ran.data?.begun === false;

/** What the rite left whole: its output file and its stopping lines, as one clause for a why (empty where none). Pure. */
const keptOf = (ran) => `${ran?.stops?.length ? `; its stopping lines: ${ran.stops.join(' | ')}` : ''}${ran?.log ? `; the whole output rests at ${ran.log}` : ''}`;

/** The answer one kūkulu run lands (`landed`: the hand's landing of the halves the rite named owed, where it ran one). Pure. */
export function raiseAnswer({ head, ran, house, landed = null, cleared = null, carries = false }) {
  const log = ran?.log ? { log: ran.log } : {};
  const first = cleared === null ? '' : ` after the hand cleared ${cleared.join(', ')} under the lei`;
  if (landed !== null && !landed.ok) return { breath: 'answered', answer: `refused ${landed.why}`, why: `lares rite kukulu for ${short(head)} stopped at its landing${first}, and the hand's landing refused${keptOf(ran)}`, ...log };
  if (!ran.ok && landed === null) return { breath: 'answered', answer: `refused ${ran.why}`, why: `lares rite kukulu for ${short(head)} stopped${first}${keptOf(ran)}`, ...log };
  const hand = `${cleared === null ? '' : `; the hand cleared ${cleared.join(', ')} under the lei and raised once more`}${landed === null ? '' : `; the hand landed ${landed.landed.join(', ')} by the rite's words`}`;
  // THE RAISE ANSWERS ITS HEAD: `raised` names the head asked. The rite fast-forwards its checkout first, so a trunk that moved leaves
  // the house on a newer revision that carries the head; one that carries it not refuses, naming both.
  if (carries && !sameRevision(head, house)) return { breath: 'answered', answer: `raised ${short(head)}`, why: `the house stands on ${short(house)}, which carries ${short(head)}${hand}`, ...log };
  if (!sameRevision(head, house)) return { breath: 'answered', answer: `refused the rite for ${short(head)} ended with the house on ${short(house) || 'unread'}`, why: `lares rite kukulu for ${short(head)} ran, yet the house reads ${short(house) || 'unread'}${hand}${keptOf(ran)}`, ...log };
  return { breath: 'answered', answer: `raised ${short(house)}`, why: `the house stands on ${short(head)}${hand}`, ...log };
}

/**
 * THE OWED LIGHT: a rite that ran to the pūlama's gate and stopped there for a hand this seat never holds (its answer `awaits: hand`,
 * the house unmoved) owes the operator's light. Answers the owed record's fields, the light at their head, or null where the rite
 * stopped for any other cause or the house moved. Pure.
 */
export function owedLightOf({ head, ran, house }) {
  if (ran?.ok !== true || ran?.data?.awaits !== 'hand' || sameRevision(head, house)) return null;
  const hand = `${String(ran.data.hand || 'lares rite kukulu').trim()} on a terminal`;
  const own = String(ran.data.why ?? '').replace(/\s+/g, ' ').trim() || stoppingLines((ran.stops ?? []).join('\n'), 1)[0] || 'the rite awaits a hand';
  return {
    owes: OWES_OPERATOR_LIGHT, hand, breath: RAISE_OWED_BREATH, answer: `owes ${OWES_OPERATOR_LIGHT}: ${hand}`,
    why: `${own}; lares rite kukulu for ${short(head)} stopped at the pūlama's gate with nothing spent, and every later trunk head waits on this light${ran.log ? `; the whole output rests at ${ran.log}` : ''}`,
    ...(ran.log ? { log: ran.log } : {}),
  };
}

/**
 * THE LIGHT LANDED: an owed light whose house moved off the revision it names. Answers the fields that close it (`raised` where the
 * house stands on the owed head, else `lit` naming where it stands), or null where nothing owed reads landed. Pure.
 */
export function lightLandedOf(fields, rev) {
  if (fields?.breath !== RAISE_OWED_BREATH || fields?.owes !== OWES_OPERATOR_LIGHT || !rev || raiseOwesLight(fields, rev)) return null;
  const head = fields['caused-by'];
  const why = `the operator's light landed: the house moved off ${short(fields.revision) || 'an unnamed revision'} onto ${short(rev)}`;
  return sameRevision(head, rev) ? { breath: 'answered', answer: `raised ${short(rev)}`, why } : { breath: 'answered', answer: `lit the house stands on ${short(rev)}`, why };
}

/**
 * THE HALVES NO VESSEL RAN: where the rite stopped at rite-land-differs, each owed half whose image differs from the image the
 * raised vessel runs (`data.ran`), or every owed half where the rite names no image it ran (an unknown never licenses a landing).
 * Answers {why} naming the first such half and both digests, or null where none binds an image no vessel ran. Pure.
 */
export function unranOf(data, owed = owedOf(data)) {
  if (data?.refusal !== 'rite-land-differs') return null;
  const ran = typeof data?.ran === 'string' && data.ran !== '' ? data.ran : null;
  const unran = owed.filter((o) => ran === null || (o.image ?? '') !== ran);
  if (unran.length === 0) return null;
  const o = unran[0];
  const face = o.face ?? (Number.isInteger(o.ordinal) ? `h${o.ordinal}` : o.tessera.slice(0, 12));
  return { faces: unran.map((u) => u.face ?? u.tessera.slice(0, 12)), why: `the begun half ${face} (tessera ${o.tessera.slice(0, 12)}) binds ${o.image || 'no image'}, an image no vessel ran (the vessel runs ${ran ?? 'an image the rite never named'}); the hand lands no half over it and begins no other rite for this head` };
}

/** The halves a kūkulu answer names owed at its landing (phase 8), each with a tessera; empty where it names none. Pure. */
export const owedOf = (data) => (Array.isArray(data?.owed) ? data.owed.filter((o) => o && typeof o.tessera === 'string' && /^[0-9a-f]{64}$/.test(o.tessera)) : []);

/** One owed half's landing, in the rite's own words. Pure. */
export const landArgs = (o) => ['rite', 'land', `tessera=${o.tessera}`, ...(o.head ? [`head=${o.head}`] : []), ...(o.image ? [`image=${o.image}`] : []), ...(Number.isInteger(o.ordinal) ? [`face=${o.ordinal}`] : [])];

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
    const face = o.face ?? (Number.isInteger(o.ordinal) ? `h${o.ordinal}` : o.tessera.slice(0, 12));
    if (!r.ok) return { ok: false, landed, why: `the landing of ${face} (tessera ${o.tessera.slice(0, 12)}) refused ${r.code ?? ''}: ${String(r.message ?? '').slice(0, 160)}`.replace(/\s+/g, ' ') };
    if (r.par !== true) return { ok: false, landed, why: `the landing of ${face} (tessera ${o.tessera.slice(0, 12)}) read no par` };
    landed.push(face);
  }
  return { ok: true, landed, why: '' };
}

/** A half's face as the answers name it. Pure. */
const faceName = (o) => o.face ?? (Number.isInteger(o.ordinal) ? `h${o.ordinal}` : o.tessera.slice(0, 12));

/**
 * THE HALVES A RAISE LEFT BEGUN AT ITS HEAD, from the lei's own read (`standing`: halves a lit face lands; `pending`: the whole
 * debt): `{owed}` the hand lands, or `{why}` naming what no landing takes (a read that answered nothing, a face that stands shut, an
 * image no vessel ran). A half begun at another head counts for neither. Pure.
 */
export function restingAt(rests, { head, ran, branch }) {
  if (rests === null) return { why: `the begun halves read unknown, so whether the raise onto ${short(head)} landed reads unknown (read them: lares rite receipts rite=kukulu branch=${branch})` };
  const here = rests.pending.filter((p) => sameRevision(p.head, head));
  const landable = new Map(rests.standing.map((o) => [o.tessera, o]));
  for (const p of here) {
    if (!landable.has(p.tessera)) return { why: `${faceName(p)} (tessera ${p.tessera.slice(0, 12)}) rests begun at ${short(head)} and waits for its face to stand again` };
    if (ran === null || p.image !== ran) return { why: `the begun half ${faceName(p)} (tessera ${p.tessera.slice(0, 12)}) binds ${p.image || 'no image'}, an image no vessel ran (the vessel runs ${ran ?? 'an image that reads nowhere'})` };
  }
  return { owed: here.map((p) => landable.get(p.tessera)) };
}

/** The kūkulu refusals that name a debt the run could not resume (`setDown` names each half a lit face holds). */
export const DEBT_REFUSALS = new Set(['kukulu-begun-stale', 'kukulu-begun-unmatched']);

/**
 * THE CLEARING one kūkulu answer licenses (rite.abandons.by-the-lei): what the hand lands and what it sets down, in the rite's
 * own words, before it raises once more. `house`: the revision the vessel stands on; `ran`: the digest it runs (null: unread).
 * Answers null where the answer names no debt the hand clears; `{why}` where it names one the hand cannot clear (a half no lit
 * face holds, or none named at all); else `{land: [half], setDown: [half]}`. A half lands only where its head is the house's
 * and its image the one the vessel runs (both read); every other half sets down. Pure.
 */
export function clearingOf(data, { house = null, ran = null } = {}) {
  const halves = (list) => (Array.isArray(list) ? list.filter((o) => o && typeof o.tessera === 'string' && /^[0-9a-f]{64}$/.test(o.tessera)) : []);
  const faceOf = (o) => o.face ?? (Number.isInteger(o.ordinal) ? `h${o.ordinal}` : o.tessera.slice(0, 12));
  if (DEBT_REFUSALS.has(data?.refusal)) {
    const named = halves(data.setDown);
    const held = new Set(named.map((o) => o.tessera));
    const waiting = halves(data.stale).filter((o) => !held.has(o.tessera));
    if (waiting.length > 0) return { why: `${waiting.map((o) => `${faceOf(o)} tessera ${o.tessera.slice(0, 12)}`).join(', ')} waits for its face to stand again, so the hand clears nothing (${data.refusal})` };
    if (named.length === 0) return { why: `the rite refused ${data.refusal} and named no half to set down` };
    const landsHere = (o) => house !== null && sameRevision(o.head, house) && ran !== null && typeof o.image === 'string' && o.image !== '' && o.image === ran;
    return { land: named.filter(landsHere), setDown: named.filter((o) => !landsHere(o)) };
  }
  const unran = unranOf(data);
  if (unran === null) return null;
  const off = new Set(unran.faces);
  return { land: [], setDown: owedOf(data).filter((o) => off.has(o.face ?? o.tessera.slice(0, 12))) };
}

/** One half's set-down, in the rite's own words (it names no head or image: it records no landing). Pure. */
export const abandonArgs = (o) => ['rite', 'land', 'abandon=true', `tessera=${o.tessera}`, ...(Number.isInteger(o.ordinal) ? [`face=${o.ordinal}`] : [])];

/**
 * THE HAND CLEARS WHAT THE RITE NAMED: lands each half `clearing.land` names (`landOwed`, at par), then sets each `setDown` half
 * down (`abandon(o)` -> {ok, code, message}). Answers {ok, cleared: faces, why}. Ports only; no clock.
 */
export async function clearDebt(clearing, { land, wear, abandon }) {
  const faceOf = (o) => o.face ?? (Number.isInteger(o.ordinal) ? `h${o.ordinal}` : o.tessera.slice(0, 12));
  const cleared = [];
  if (clearing.land.length > 0) {
    const landed = await landOwed(clearing.land, { land, wear });
    if (!landed.ok) return { ok: false, cleared: landed.landed, why: landed.why };
    cleared.push(...landed.landed.map((f) => `${f} landed`));
  }
  for (const o of clearing.setDown) {
    const r = await abandon(o).catch((e) => ({ ok: false, code: 'abandon-unreached', message: lastLine(e) }));
    if (!r.ok) return { ok: false, cleared, why: `the set-down of ${faceOf(o)} (tessera ${o.tessera.slice(0, 12)}) refused ${r.code ?? ''}: ${String(r.message ?? '').slice(0, 200)}`.replace(/\s+/g, ' ') };
    cleared.push(`${faceOf(o)} set down`);
  }
  return { ok: true, cleared, why: '' };
}

/**
 * The keeper: `reconcile()` reads once and answers, serialized (a wake during a reconcile runs one more after it). Ports:
 * `read(title)` -> fields|null, `put(title, fields)`, `trunk()` -> sha|null, `trunkName()` -> the trunk the forge wiki's entry names for the house's repo, `seat()` -> the (forge, repo) the house checkout clones, `house()` -> rev|null, `rite()` -> a running rite's
 * word|null, `forgeMoves(head)` -> bool|null, `bodies()` -> string[]|null, `forgeUp()` -> raises the forge alone, `kukulu()` -> {ok, why}, `say(line)`; `abandon(o)` and
 * `ranImage()` (the digest the vessel runs) seat the clearing, which runs only where `abandon` stands. `halves()` ->
 * {standing, pending}|null reads the lei's debt, `mark(m)` writes the permanent mark, and `riteEnds()` resolves once no rite runs.
 * `put(title, fields, unset)` patches a record: `unset` names the fields that leave (an owed light's, once it lands or a proposal replaces it).
 * `contains(rev, head)` -> whether `head` carries `rev`, read off the house checkout.
 * `foldLanded(at, head)` -> {folded, waits, broke} folds the streams whose heads the trunk holds (talos-land.mjs `trunkFolds`).
 * `yields()` -> whether a raise this hand ran left its process a successor owed: the hand then ends after that one raise, and the
 * successor, on the new release, reads the trunk as it starts. So no hand raises a second head on the code it loaded before the first.
 */
export function raiseKeeper(ports) {
  const { put, trunk, trunkName, seat, house, rite, forgeMoves, bodies, forgeUp = null, kukulu, land = null, wear = async () => false, contains = async () => false, moves = async () => [], abandon = null, ranImage = async () => null, halves = null, mark = async () => {}, riteEnds = null, boot = machineBoot(), foldLanded = null, yields = () => false, say = (line) => console.log(`vulcan-raise: ${line}`) } = ports;
  const ran = new Set();
  const bootWord = boot ? ` · boot ${boot}` : '';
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
  /** Every half landed at par: the permanent mark names the head and the image they bound, as the rite's own landing writes it. */
  const markLanded = async (head, landedHalves) => {
    const image = landedHalves[0]?.image;
    if (!image) return;
    await mark({ head: landedHalves[0].head ?? head, image, branch: await trunkName() }).catch((error) => say(`${short(head)}: the permanent mark did not write (${lastLine(error)}); the landing stands`));
  };
  /** Read and land what rests begun at the head the house stands on: null where nothing rests, else landOwed's answer. */
  const settle = async (head) => {
    if (halves === null || land === null) return null;
    let rests = await halves().catch(() => null);
    if (rests === null && await wear().catch(() => false)) rests = await halves().catch(() => null);
    const at = restingAt(rests, { head, ran: await ranImage().catch(() => null), branch: await trunkName() });
    if (at.why !== undefined) { say(`${short(head)}: ${at.why}`); return { ok: false, landed: [], why: at.why }; }
    if (at.owed.length === 0) return null;
    say(`${short(head)}: the house stands on the head and ${at.owed.length} half(s) rest begun there; the hand lands each`);
    const done = await landOwed(at.owed, { land, wear });
    say(`${short(head)}: ${done.ok ? `landed ${done.landed.join(', ')} at par` : done.why}`);
    if (done.ok) await markLanded(head, at.owed);
    return done;
  };
  const once = async () => {
    const [head, rev] = [await trunk().catch(() => null), await house().catch(() => null)];
    // THE FACTS: the trunk moving is what wakes kilo's pass; each lands only where it moved.
    // THE HOUSE'S SEAT: the checkout's (forge, repo) keys its trunk fact and rides the house fact, so the pass raises the house off
    // that seat's trunk alone and another repo's landing raises nothing.
    const at = await seat();
    if (head) { const title = trunkFactTitle(at); const was = await read(title); if (!sameRevision(was?.head, head)) { await put(title, { head, branch: await trunkName(), forge: at.forge, repo: at.repo, place: 'host-seat' }); say(`trunk reads ${short(head)}`); } }
    // THE FOLD HEARS THE LANDING: a trunk head no hearing folded yet folds every stream it now holds, then marks the fact.
    if (head && foldLanded !== null) {
      const heard = await hearTrunk(at, head, { read, put, folding: foldLanded });
      for (const stream of heard?.folded ?? []) say(`${short(head)}: folded ${stream}`);
      for (const stream of heard?.hummed ?? []) say(`${short(head)}: the landing hummed ${stream} closed`);
      for (const b of heard?.broke ?? []) say(`${short(head)}: the fold of ${b.stream} broke (${b.why}); the next wake reads the head again`);
    }
    if (rev) { const was = await read(HOUSE_FACT); if ((was?.revision ?? '') !== rev || was?.forge !== at.forge || was?.repo !== at.repo) { await put(HOUSE_FACT, { revision: rev, forge: at.forge, repo: at.repo, place: 'host-seat' }); say(`house stands on ${short(rev)}`); } }
    // THE HAND'S OWN TREE PROPOSES TOO: the same pure proposal kilo's pass writes, read off the facts just laid, lands where no
    // proposal stands for the head, so a live wiki whose kilo lacks this tree's fact titles still hears the raise. The pass,
    // where it hears, writes the same record first and this write stands aside.
    let fields = await read(RAISE);
    // THE LIGHT LANDED: the house moved off the revision an owed light names, so the light leaves and the owed head answers.
    const lit = lightLandedOf(fields, rev);
    if (lit !== null) { await put(RAISE, lit, OWED_LIGHT_FIELDS); say(`${short(fields['caused-by'])}: ${lit.why}; ${lit.answer}`); fields = await read(RAISE); }
    // AN OWED LIGHT HOLDS EVERY LATER HEAD: while the house stands where the light fell owed, no proposal lands over it.
    if (raiseOwesLight(fields, rev)) return { outcome: 'none' };
    const proposal = raiseProposalOf(await read(trunkFactTitle(at)), await read(HOUSE_FACT));
    if (proposal !== null && (!sameRevision(fields?.['caused-by'], proposal['caused-by']) || raiseAnsweredOff(fields))) { await put(RAISE, proposal, OWED_LIGHT_FIELDS); fields = await read(RAISE); }
    const open = raiseAskOf(fields);
    if (open === null) return { outcome: 'none' };
    if (ran.has(open.head)) return { outcome: 'ran' };
    // A `raising` mark counts for the head it names alone: one left over an older head never refuses the head now asked.
    // THE MACHINE RESTARTED UNDER IT: the mark names the boot it began in, and the kernel names each boot afresh, so a mark from
    // another boot says the machine went and the rite reached no verdict. The rite spends nothing twice for one intent.
    const mark = /^raising\s+(\S+)(?:.* · boot (\S+))?/.exec(fields?.answer ?? '');
    const begun = sameRevision(mark?.[1], open.head), cut = begun && Boolean(boot) && mark[2] !== undefined && mark[2] !== boot;
    const pending = begun && !cut;
    if (cut) say(`${short(open.head)}: the machine restarted under its raise; the rite runs again`);
    // THE RAISE ANSWERS ITS HEAD: every answer carries the head it answers, so one landing over a newer ask (a head that landed
    // mid-rite) leaves that ask's head unanswered, and the pass and the next read ask it again.
    const answerFor = (answer) => ({ ...answer, 'caused-by': open.head, asked: open.asked });
    const running = await rite().catch(() => null);
    // A RITE STILL WALKING THIS RAISE speaks first: the vessel stands before its halves land, so the revision alone reads too early.
    if (running && riteEnds !== null && (pending || sameRevision(open.head, rev))) {
      say(`${short(open.head)}: a rite still runs (${running}); the hand reads again once it ends`);
      await riteEnds();
      return once();
    }
    const quiet = rev && !sameRevision(open.head, rev) ? quietMoves(await moves(rev, open.head).catch(() => [])) : false;
    const gate = raiseGate({ head: open.head, house: rev, rite: running, pending, quiet });
    if (gate.act === 'answer') {
      const settled = sameRevision(open.head, rev) ? await settle(open.head) : null;
      const answer = settled === null ? gate.fields
        : settled.ok ? { ...gate.fields, why: `${gate.fields.why}; the hand landed ${settled.landed.join(', ')}, which rested begun` }
        : { breath: 'answered', answer: `refused ${settled.why}`, why: `the house stands on ${short(open.head)}, and a half of its raise rests unlanded` };
      await put(RAISE, answerFor(answer));
      say(`${short(open.head)}: ${answer.answer}`);
      return { outcome: 'answered', ...answer };
    }
    if (gate.act === 'hold') {
      const answer = `held ${gate.why}`;
      if (fields?.answer !== answer) await put(RAISE, { answer });
      say(`${short(open.head)}: ${answer}`);
      return { outcome: 'held', why: gate.why };
    }
    ran.add(open.head);
    await put(RAISE, { answer: `raising ${short(open.head)}${bootWord}` });
    say(`${short(open.head)}: lares rite kukulu runs`);
    const raised = async () => {
      for (let runs = 1; ; runs++) {
        const r = await kukulu(open.head).catch((error) => ({ ok: false, why: lastLine(error) }));
        if (r.log) say(`${short(open.head)}: the rite's whole output rests at ${r.log}`);
        if (!stoppedCrowded(r)) return r;
        if (runs === CROWDED_RUNS) return { ...r, why: `the machine ran short of memory in each of ${runs} runs: ${r.why}` };
        const answer = `raising ${short(open.head)} · waits for memory (run ${runs + 1} of ${CROWDED_RUNS})${bootWord}`;
        await put(RAISE, { answer });
        say(`${short(open.head)}: ${answer}`);
      }
    };
    let r = await raised();
    // BEGUN-STALE NEVER STALLS A SELF-RAISE: a debt the rite names, the hand clears by the rite's words under the lei, then
    // raises ONCE more; a debt it cannot clear, or a clearing that refuses, answers refused by name.
    let clearedBy = null;
    const clearing = abandon && land ? clearingOf(r.data, { house: await house().catch(() => null), ran: await ranImage().catch(() => null) }) : null;
    if (clearing !== null && 'why' in clearing) {
      say(`${short(open.head)}: ${clearing.why}`);
    } else if (clearing !== null) {
      say(`${short(open.head)}: the rite left ${clearing.land.length + clearing.setDown.length} begun half(s) it cannot resume (${r.data?.refusal}); the hand clears each by the rite's words under the lei`);
      const done = await clearDebt(clearing, { land, wear, abandon });
      say(`${short(open.head)}: ${done.ok ? `cleared ${done.cleared.join(', ')}` : done.why}`);
      if (!done.ok) {
        const answer = { breath: 'answered', answer: `refused ${done.why}`, why: `lares rite kukulu for ${short(open.head)} stopped at a begun half it cannot resume (${r.data?.refusal}), and the hand's clearing refused${keptOf(r)}`, ...(r.log ? { log: r.log } : {}) };
        await put(RAISE, answerFor(answer));
        say(`${short(open.head)}: ${answer.answer}`);
        return { outcome: 'refused', ...answer };
      }
      clearedBy = done.cleared;
      say(`${short(open.head)}: lares rite kukulu runs once more`);
      r = await raised();
    }
    // PHASE 8 LEFT HALVES OWED: the hand lands each by the rite's own words, then reads the house.
    const owed = land ? owedOf(r.data) : [];
    const unran = land ? unranOf(r.data, owed) : null;
    let landed = null;
    if (unran !== null) {
      say(`${short(open.head)}: ${unran.why}`);
      landed = { ok: false, landed: [], why: unran.why };
    } else if (owed.length > 0) {
      say(`${short(open.head)}: the rite left ${owed.length} begun half(s) unlanded (${r.data?.refusal ?? r.data?.awaits ?? 'owed'}); the hand lands each by its words`);
      landed = await landOwed(owed, { land, wear });
      say(`${short(open.head)}: ${landed.ok ? `landed ${landed.landed.join(', ')} at par` : landed.why}`);
      if (landed.ok) await markLanded(open.head, owed);
    }
    const after = await house().catch(() => null);
    // THE RAISE NAMES THE LIGHT IT NEEDS: a rite that stopped at the gate for the operator's light leaves the raise owed.
    const light = owedLightOf({ head: open.head, ran: r, house: after });
    if (light !== null && landed === null && clearedBy === null) {
      await put(RAISE, { ...light, 'caused-by': open.head, asked: open.asked });
      say(`${short(open.head)}: ${light.answer} (${light.why})`);
      return { outcome: 'owed', ...light };
    }
    // A RITE THAT STOPPED WITH THE VESSEL STANDING ON THE HEAD may name no half it left: the hand reads them itself.
    if (!r.ok && landed === null && sameRevision(open.head, after)) landed = await settle(open.head);
    const carries = after !== null && !sameRevision(open.head, after) && await contains(open.head, after).catch(() => false);
    const answer = raiseAnswer({ head: open.head, ran: r, house: after, landed, cleared: clearedBy, carries });
    if (after) await put(HOUSE_FACT, { revision: after, place: 'host-seat' }).catch(() => {});
    await put(RAISE, answerFor(answer));
    say(`${short(open.head)}: ${answer.answer}`);
    // A NEWER TRUNK HEAD ASKS AGAIN: a head that landed while this rite ran reads now, never after a wake that may not come.
    const now = await trunk().catch(() => null);
    if (now && !sameRevision(now, open.head) && yields()) say(`${short(open.head)}: the trunk moved to ${short(now)} while the rite ran; this hand ends here, and the hand that follows on the new release reads it`);
    else if (now && !sameRevision(now, open.head)) { say(`${short(open.head)}: the trunk moved to ${short(now)} while the rite ran; the hand reads it`); return once(); }
    return { outcome: answer.answer.startsWith('raised') ? 'raised' : 'refused', ...answer };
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

/** A file event names the raise's shore dir. */
export const raiseMoved = (filename) => typeof filename === 'string' && (filename === RAISE_DIR || filename.startsWith(`${RAISE_DIR}/`));

// ── THE HOST'S OWN HANDS ──────────────────────────────────────────────────────────────────────────────────────────────────

export const run = (cmd, args, opts = {}) => new Promise((ok, no) => execFile(cmd, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...opts }, (error, stdout, stderr) => (error ? no(Object.assign(error, { stdout, stderr })) : ok(String(stdout)))));
export const containerOf = async (service) => (await run('docker', ['ps', '-q', '--filter', `label=com.docker.compose.service=${service}`, '--filter', 'status=running'])).trim().split('\n')[0] || null;
const labelOf = async (ref, label, kind = 'inspect') => (await run('docker', [kind === 'image' ? 'image' : 'inspect', ...(kind === 'image' ? ['inspect'] : []), '--format', `{{ index .Config.Labels "${label}" }}`, ref])).trim();

/**
 * A running rite on this host, by the kernel's word on every cmdline: `lares rite kukulu`, or the shim raising. A rite's words stand as
 * separate arguments; a shell that watches a log for them, or carries them inside one longer argument, runs none. The host's process list also
 * shows what runs inside its containers, and a forge test runs the shim there; each process carries its pid namespace, and one that reads
 * apart from the host's own (`home`) holds no rite of this house. A namespace that reads nowhere proves nothing, so that process still holds.
 */
export function riteOf(cmdlines, self = process.pid, home = null) {
  for (const [pid, line, space = null] of cmdlines) {
    if (pid === self || (home !== null && space !== null && space !== home)) continue;
    const words = line.split('\0').filter(Boolean);
    const runs = words.some((word, i) => (word === 'rite' && /^(kukulu|kūkulu)$/.test(words[i + 1] ?? ''))
      || (/(^|\/)lares-container\.sh$/.test(word) && /^(up|raise|restart)$/.test(words[i + 1] ?? '')));
    if (runs) return `pid ${pid}: ${words.join(' ').slice(0, 80)}`;
  }
  return null;
}
/** The pid namespace a process stands in, or null where the kernel answers nothing (another user's process, or one that ended). */
const pidSpaceOf = (pid) => readlink(`/proc/${pid}/ns/pid`).catch(() => null);
async function procCmdlines() {
  const out = [];
  for (const name of await readdir('/proc')) {
    if (!/^\d+$/.test(name)) continue;
    try { out.push([Number(name), await readFile(`/proc/${name}/cmdline`, 'utf8'), await pidSpaceOf(name)]); } catch { /* it ended between the list and the read */ }
  }
  return out;
}

/** The host's hands over its checkout and docker; the door through `lares` on PATH (or `LARES_BIN`). */
export function hostHands({ checkout, env = process.env, runDir = null, house = null } = {}) {
  const bin = (env.LARES_BIN ?? '').trim();
  const lares = (args) => (bin ? run(process.execPath, [bin, ...args]) : run('lares', args));
  const laresCmd = (args) => (bin ? [process.execPath, [bin, ...args]] : ['lares', args]);
  // THE TRUNK READS THE HOUSE REPO'S ENTRY: the forge wiki's `$:/config/lares/forge/node/repo/<repo>` for the repo the checkout's
  // origin names, at each use so an edit needs no restart.
  const seat = () => seatOf(checkout);
  const standingRevision = async () => { const id = await containerOf('lares'); return id ? (await labelOf(id, 'org.opencontainers.image.revision')) || null : null; };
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
    rite: async () => riteOf(await procCmdlines(), process.pid, await pidSpaceOf('self')),
    riteEnds: async () => {
      // clockless: E — the rite's own end, by the kernel's word on every cmdline, wakes the hand; the pace only re-reads it, and no deadline gives up.
      while (riteOf(await procCmdlines(), process.pid, await pidSpaceOf('self')) !== null) await new Promise((r) => setTimeout(r, 1000));
    },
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
      const id = await containerOf('forge-node');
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
      const id = await containerOf('forge-node');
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
    ranImage: async () => { const id = await containerOf('lares'); return id ? (await run('docker', ['inspect', '--format', '{{.Image}}', id])).trim() || null : null; },
  };
}

/** The run dir the hand keeps the rite's output in: `<house>/run/porch`, beside the porch keeper's own log; null with no house. */
export const raiseRunDir = (house) => (house ? join(resolve(house), 'run', 'porch') : null);

/** The heads a raise log keys on, each cut to the log name's key; an unread head drops out. */
export const keptHeads = ({ asked = null, standing = null, mark = null } = {}) =>
  [...new Set([asked, standing, mark].map((h) => short(String(h ?? '').replace(/-dirty$/, ''))).filter((h) => /^[0-9a-f]{7,}$/.test(h)))];

/** A raise log's name (`kukulu-<head10>-<stamp>.log`, or `kukulu-head-…` where no head was asked): its key, else null. */
const raiseLogKey = (file) => /^kukulu-([0-9a-f]+|head)-\d{4}-.+\.log$/.exec(file)?.[1] ?? null;

/** A raise log that ended green: its last line reads `[exit 0]`. */
const endedGreen = (path) => { try { return /\[exit 0\]\s*$/.test(readFileSync(path, 'utf8').slice(-64)); } catch { return false; } };
/** Burn each raise log no kept head keys, where `burns(path)` answers yes. */
function burnRaiseLogs(runDir, keep, burns) {
  try { for (const f of readdirSync(runDir)) { const k = raiseLogKey(f); if (k !== null && !keep.includes(k) && burns(join(runDir, f))) rmSync(join(runDir, f), { force: true }); } } catch { /* no run dir yet: nothing to burn */ }
}

/**
 * ONE RUN KEPT WHOLE: spawn `[cmd, args]`, write stdout and stderr in arrival order to `<runDir>/<name>-<stamp>.log` (no file where
 * no run dir names one, or it cannot open), and answer {ok, why, data, log, stops}: `why` the stopping lines' last, `data` the
 * JSON answer on stdout's last line. No clock cuts it. Where `keep` names heads, every earlier raise log no kept head keys and
 * that ended green burns first; a refused raise's log keeps its cause until a later raise ends green, which burns every log no kept head
 * keys (content decides, never age). The run dir's other files stay.
 */
export function keptRun([cmd, args], { runDir = null, name = 'run', dataOf = () => null, start = spawn, env = undefined, keep = null } = {}) {
  let log = null, file = null;
  if (runDir && Array.isArray(keep)) {
    burnRaiseLogs(runDir, keep, endedGreen);
  }
  if (runDir) {
    try { mkdirSync(runDir, { recursive: true }); log = join(runDir, `${name}-${new Date().toISOString().replace(/[:.]/g, '-')}.log`); file = createWriteStream(log); file.on('error', () => { file = null; }); } catch { log = null; file = null; }
  }
  return new Promise((ok) => {
    let out = '', all = '';
    const child = start(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...(env ? { env } : {}) });
    const take = (stream, isOut) => stream?.setEncoding('utf8').on('data', (chunk) => { all += chunk; if (isOut) out += chunk; file?.write(chunk); });
    take(child.stdout, true); take(child.stderr, false);
    const done = (code, error = null) => {
      const stops = stoppingLines(all);
      const end = () => ok(code === 0 ? { ok: true, data: dataOf(out), log, stops } : { ok: false, why: stops.at(-1) ?? lastLine(error ?? `exit ${code}`), data: dataOf(out), log, stops, crowded: /^floor: STOPPED .*floor: stopped on memory/m.test(all) });
      const after = () => { if (code === 0 && runDir && Array.isArray(keep)) burnRaiseLogs(runDir, keep, () => true); end(); };
      if (file) { file.write(`\n[exit ${code}]\n`); file.end(after); } else after();
    };
    child.once('error', (error) => done(127, error));
    child.once('close', (code, signal) => done(code ?? (signal ? 128 : 1)));
  });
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
