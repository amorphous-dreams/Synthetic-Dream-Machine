#!/usr/bin/env node
/**
 * porch-keeper: THE HERM PORCH'S STANDING KEEPER (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/lanai). kilo writes `place` onto
 * an owed stream and launches nothing; this keeper, on the host, answers each stream asking a body (`subscribable: om`, breathing
 * `ask`) at the herm lanai (or naming no place, the default summon place) by starting one doors-only body through `launchPorch`,
 * and lands the breath ON THE STREAM through the house's door (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle).
 * It stands on the forge's own `shoreKeeper`: the kernel's file events on the shore's streams pace it, an answer that did not land
 * stays owed until the shore shows it, and no clock decides. One ask is taken once per `asked` moment.
 *
 * THE PORCH SPEAKS ISLANDS (lar:///ha.ka.ba/memory/rulings/who-at-island): its shore projects one space (a wiki), and the island
 * that space answers to rides each line it speaks (`lar://<island>/…`), so the body reads its stream there; the answer lands in
 * that island's space. Island petnames ride vessel-local today (the forge holds no island key yet): the island names its space.
 *
 *   LAR_ROOT=<house> node tools/porch-keeper.mjs [shore=<dir>] [island=<petname>]
 *     shore: a space's projection (default `$LAR_ROOT/realms/forge/wikis/forge`, the forge island where summons streams breathe);
 *     island: the island it holds (default the shore's `wikis/<slug>` segment, else `forge`). An unnamed house root refuses.
 */
import { watch } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { STREAM_DIR, answerFields, shoreKeeper, shoreRecords, streamAskOf } from './forge-launch.mjs';
import { launchPorch } from './porch-launch.mjs';
import { streamAddressOf } from './summon-launch.mjs';

/** The shore dir the porch reads: the shrines' streams alone (lands belong to the forge). */
export const PORCH_DIRS = [STREAM_DIR];
/** The place the porch's hands stand at. */
export const PORCH_PLACE = 'herm-lanai';

/** Select only unclaimed streams asking a body at the herm lanai (or naming no place), on the island the shore holds. Pure. */
export function porchAskOf(fields, island = 'forge') {
  const open = streamAskOf(fields, PORCH_PLACE, island);
  if (open === null || fields.om) return null;
  return {title:open.title, asked:open.asked, ask:{
    place:PORCH_PLACE, island, cap:fields.cap || 'claude-cli',
    // The line comes from the stream itself (its title, the island it breathes on, its face), never a prompt the record carries.
    prompt:open.prompt, model:fields.model || null,
    doorsOnly:fields['doors-only'] === 'true', breath:streamAddressOf(open.title, island),
  }};
}

/** The island a shore holds: the space it projects (`…/wikis/<slug>`), else `forge`. Never the realm the projection rests under. */
export const islandOfShore = shore => /\/wikis\/([a-z][a-z0-9-]{0,62})\/?$/.exec(String(shore ?? ''))?.[1] ?? 'forge';

/** The answer lands on the stream in the island's space (a vessel-local petname: the island names its space). */
export const putAnswerOn = island => (title, fields) => new Promise((resolvePut, reject) =>
  execFile('lares', ['put', `title=${title}`, `recipe=${island}`, `fields=${JSON.stringify(fields)}`], error => (error ? reject(error) : resolvePut())));

/** Answer one porch ask: start its body, or land the refusal on its wake. The body's own breaths land through `land`. */
export async function porchAct(open, land, { launch = launchPorch, house, authFile } = {}) {
  const put = fields => land(open.title, fields);
  const r = await launch(open.ask, { house, authFile, put });
  if (!r.ok) { await put(answerFields({ask:{}}, r)); return r; }
  void r.finished?.catch(() => {});
  return r;
}

/** The standing keeper over one shore; `reconcile` reads it once and answers every open porch ask. */
export function porchKeeper({ shore, house, authFile, island = islandOfShore(shore), launch = launchPorch, records = s => shoreRecords(s, PORCH_DIRS), put = putAnswerOn(island), say = line => console.log(`porch: ${line}`) } = {}) {
  return shoreKeeper({ shore, records, select: fields => porchAskOf(fields, island), put, say, sweep: () => {}, act: (open, land) => porchAct(open, land, { launch, house, authFile }) });
}

/** A file event names the streams' shore (every other record never wakes the porch). */
export const wakesMoved = filename => typeof filename === 'string' && PORCH_DIRS.some(dir => filename === dir || filename.startsWith(`${dir}/`));

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
  const root = (process.env.LAR_ROOT ?? '').trim();
  if (root === '') { console.error('porch: HouseRootUnnamed: name the house root: LAR_ROOT=<house> node tools/porch-keeper.mjs'); process.exitCode = 2; }
  else {
    const house = resolve(root), shore = resolve(args.shore || join(house, 'realms', 'forge', 'wikis', 'forge'));
    const island = args.island || islandOfShore(shore);
    // THE ROOT SITES THE SHORE, NEVER THE DOOR: on the host, `lares` reaches the vessel's door with no house root named, and a
    // named root sends it looking for a host-run daemon (live, 2026-12-16: the answer put found no socket). The keeper reads the
    // root once for its shore and room; its answers and its bodies take the host CLI's own road to the door.
    delete process.env.LAR_ROOT;
    const keeper = porchKeeper({ shore, house, island });
    let held = true;
    try { watch(shore, { recursive: true }, (_event, filename) => { if (wakesMoved(String(filename ?? ''))) void keeper.reconcile(); }); }
    catch (error) { held = false; console.error(`porch: the shore ${shore} took no watch (${error.message}); stand it once the forge wiki projects there`); process.exitCode = 2; }
    if (held) { console.log(`porch: standing over ${shore} (island ${island})`); await keeper.reconcile(); }
  }
}
