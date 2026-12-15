#!/usr/bin/env node
/**
 * porch-keeper: THE HERM PORCH'S STANDING KEEPER (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/lanai). kilo writes a wake and
 * launches nothing; this keeper, on the host, answers each unclaimed wake placed on the herm lanai (or naming no place, the
 * default summon place) by starting one doors-only body through `launchPorch`, and lands the breath on the wake through the
 * house's door. It stands on the forge's own `shoreKeeper`: the kernel's file events on the forge wiki's wake shore pace it, an
 * answer that did not land stays owed until the shore shows it, and no clock decides. One ask is taken once per `asked` moment.
 *
 *   LAR_ROOT=<house> node tools/porch-keeper.mjs [shore=<dir>]
 *     shore: the forge wiki's projection (default `$LAR_ROOT/realms/forge/wikis/forge`); an unnamed house root refuses.
 */
import { watch } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerFields, putAnswer, shoreKeeper, shoreRecords } from './forge-launch.mjs';
import { launchPorch } from './porch-launch.mjs';
import { wakeLineOfRecord } from './summon-launch.mjs';

/** The shore dir the porch reads: the forge wiki's wakes alone (lands belong to the forge). */
export const PORCH_DIRS = ['ha.ka.ba/memory/wake'];

/** Select only unclaimed wake asks for the default or explicitly named herm lanai. Pure: it launches nothing. */
export function porchAskOf(fields) {
  if (typeof fields?.title !== 'string' || !fields.title || fields.breath !== 'ask' || fields.om) return null;
  const tags = [...String(fields.tags ?? '').matchAll(/\[\[([^\]]*)\]\]|(\S+)/g)].map(m => m[1] ?? m[2]);
  if (!tags.includes('wake') || (fields.place && fields.place !== 'herm-lanai')) return null;
  return {title:fields.title, asked:fields.asked || '', ask:{
    place:fields.place || 'herm-lanai', realm:'herm', cap:fields.cap || 'claude-cli',
    // The line comes from the wake's nouns (to, stream, face), never a prompt the record carries (wake.speaks.the-nouns).
    prompt:wakeLineOfRecord(fields), model:fields.model || null,
    doorsOnly:fields['doors-only'] === 'true', breath:fields.title,
  }};
}

/** Answer one porch ask: start its body, or land the refusal on its wake. The body's own breaths land through `land`. */
export async function porchAct(open, land, { launch = launchPorch, house, authFile } = {}) {
  const put = fields => land(open.title, fields);
  const r = await launch(open.ask, { house, authFile, put });
  if (!r.ok) { await put(answerFields({ask:{}}, r)); return r; }
  void r.finished?.catch(() => {});
  return r;
}

/** The standing keeper over one shore; `reconcile` reads it once and answers every open porch ask. */
export function porchKeeper({ shore, house, authFile, launch = launchPorch, records = s => shoreRecords(s, PORCH_DIRS), put = putAnswer, say = line => console.log(`porch: ${line}`) } = {}) {
  return shoreKeeper({ shore, records, select: porchAskOf, put, say, sweep: () => {}, act: (open, land) => porchAct(open, land, { launch, house, authFile }) });
}

/** A file event names the wake shore (every other record never wakes the porch). */
export const wakesMoved = filename => typeof filename === 'string' && PORCH_DIRS.some(dir => filename === dir || filename.startsWith(`${dir}/`));

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
  const root = (process.env.LAR_ROOT ?? '').trim();
  if (root === '') { console.error('porch: HouseRootUnnamed: name the house root: LAR_ROOT=<house> node tools/porch-keeper.mjs'); process.exitCode = 2; }
  else {
    const house = resolve(root), shore = resolve(args.shore || join(house, 'realms', 'forge', 'wikis', 'forge'));
    const keeper = porchKeeper({ shore, house });
    let held = true;
    try { watch(shore, { recursive: true }, (_event, filename) => { if (wakesMoved(String(filename ?? ''))) void keeper.reconcile(); }); }
    catch (error) { held = false; console.error(`porch: the shore ${shore} took no watch (${error.message}); stand it once the forge wiki projects there`); process.exitCode = 2; }
    if (held) { console.log(`porch: standing over ${shore}`); await keeper.reconcile(); }
  }
}
