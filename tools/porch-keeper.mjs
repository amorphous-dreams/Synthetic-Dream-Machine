#!/usr/bin/env node
/**
 * porch-keeper: THE HERM PORCH'S STANDING KEEPER (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/lanai). kilo writes `place` onto
 * an owed stream and launches nothing; this keeper, on the host, answers each stream asking a body (`subscribable: om`, breathing
 * `ask`) at the herm lanai (or naming no place, the default summon place) by starting one doors-only body through `launchPorch`,
 * and lands the breath ON THE STREAM through the house's door (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle).
 * It stands on the forge's own `shoreKeeper`: the kernel's file events on the shore's streams pace it, an answer that did not land
 * stays owed until the shore shows it, and no clock decides. One ask is taken once per `asked` moment.
 *
 *   LAR_ROOT=<house> node tools/porch-keeper.mjs [shore=<dir>] [realm=<realm>]
 *     shore: a realm wiki's projection (default `$LAR_ROOT/realms/forge/wikis/forge`); realm: the realm it holds (default the
 *     `realms/<realm>/` segment of the shore, else `forge`), which the stream's address carries into the body. An unnamed house
 *     root refuses.
 */
import { watch } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STREAM_DIR, answerFields, putAnswer, shoreKeeper, shoreRecords, streamAskOf } from './forge-launch.mjs';
import { launchPorch } from './porch-launch.mjs';
import { streamAddressOf } from './summon-launch.mjs';

/** The shore dir the porch reads: the shrines' streams alone (lands belong to the forge). */
export const PORCH_DIRS = [STREAM_DIR];
/** The place the porch's hands stand at. */
export const PORCH_PLACE = 'herm-lanai';

/** Select only unclaimed streams asking a body at the herm lanai (or naming no place). Pure: it launches nothing. */
export function porchAskOf(fields, realm = 'forge') {
  const open = streamAskOf(fields, PORCH_PLACE, realm);
  if (open === null || fields.om) return null;
  return {title:open.title, asked:open.asked, ask:{
    place:PORCH_PLACE, realm:'herm', cap:fields.cap || 'claude-cli',
    // The line comes from the stream itself (its title, the realm it rests in, its face), never a prompt the record carries.
    prompt:open.prompt, model:fields.model || null,
    doorsOnly:fields['doors-only'] === 'true', breath:streamAddressOf(open.title, realm),
  }};
}

/** The realm a shore holds: its `realms/<realm>/` segment, else `forge`. */
export const realmOfShore = shore => /\/realms\/([a-z][a-z0-9-]{0,62})\/wikis\//.exec(String(shore ?? ''))?.[1] ?? 'forge';

/** Answer one porch ask: start its body, or land the refusal on its wake. The body's own breaths land through `land`. */
export async function porchAct(open, land, { launch = launchPorch, house, authFile } = {}) {
  const put = fields => land(open.title, fields);
  const r = await launch(open.ask, { house, authFile, put });
  if (!r.ok) { await put(answerFields({ask:{}}, r)); return r; }
  void r.finished?.catch(() => {});
  return r;
}

/** The standing keeper over one shore; `reconcile` reads it once and answers every open porch ask. */
export function porchKeeper({ shore, house, authFile, realm = realmOfShore(shore), launch = launchPorch, records = s => shoreRecords(s, PORCH_DIRS), put = putAnswer, say = line => console.log(`porch: ${line}`) } = {}) {
  return shoreKeeper({ shore, records, select: fields => porchAskOf(fields, realm), put, say, sweep: () => {}, act: (open, land) => porchAct(open, land, { launch, house, authFile }) });
}

/** A file event names the streams' shore (every other record never wakes the porch). */
export const wakesMoved = filename => typeof filename === 'string' && PORCH_DIRS.some(dir => filename === dir || filename.startsWith(`${dir}/`));

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
  const root = (process.env.LAR_ROOT ?? '').trim();
  if (root === '') { console.error('porch: HouseRootUnnamed: name the house root: LAR_ROOT=<house> node tools/porch-keeper.mjs'); process.exitCode = 2; }
  else {
    const house = resolve(root), shore = resolve(args.shore || join(house, 'realms', 'forge', 'wikis', 'forge'));
    const keeper = porchKeeper({ shore, house, ...(args.realm ? { realm: args.realm } : {}) });
    let held = true;
    try { watch(shore, { recursive: true }, (_event, filename) => { if (wakesMoved(String(filename ?? ''))) void keeper.reconcile(); }); }
    catch (error) { held = false; console.error(`porch: the shore ${shore} took no watch (${error.message}); stand it once the forge wiki projects there`); process.exitCode = 2; }
    if (held) { console.log(`porch: standing over ${shore}`); await keeper.reconcile(); }
  }
}
