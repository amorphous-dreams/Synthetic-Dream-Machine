/**
 * agathodaemon-lanai: AGATHODAEMON'S HANDS AT THE LANAI (lar:///ha.ka.ba/shrine/sprite/agathodaemon). It answers each stream asking a
 * body there (`breath-asks`) by starting that body's witness, lands a refusal on the stream that asked, and closes the rooms nobody
 * lives in. It runs on the shared `shoreKeeper` loop (shore-hand.mjs).
 */
import { execFile } from 'node:child_process';
import { join, resolve } from 'node:path';
import { streamAddressOf } from '../packages/lararium-mesh/src/wake-line.ts';
import { answerFields } from '../packages/lararium-tw5/src/breath/breath-answers.ts';
import { LANAI_PLACE } from '../packages/lararium-tw5/src/breath/breath-asks.ts';
import { STREAM_DIR, answerPutArgs, shoreKeeper, shoreRecords, streamAskOf } from './shore-hand.mjs';
import { closeLostRoom, laresCall, lostRooms, porchHands, witnessBody } from './porch-launch.mjs';
import { refusedOn, whyOf } from './refused-on.mjs';

/** The shore dir the porch reads: the shrines' streams alone (lands belong to the forge). */
export const PORCH_DIRS = [STREAM_DIR];

/** Select only unclaimed streams asking a body at the herm lanai (or naming no place), on the island the shore holds. Pure. */
export function porchAskOf(fields, island = 'forge') {
  const open = streamAskOf(fields, LANAI_PLACE, island);
  if (open === null || fields.om) return null;
  return {title:open.title, asked:open.asked, ask:{
    place:LANAI_PLACE, island, cap:fields.cap || 'claude-cli',
    // The line comes from the stream itself (its title, the island it breathes on, its face), never a prompt the record carries.
    prompt:open.prompt, model:fields.model || null,
    doorsOnly:fields['doors-only'] === 'true', breath:streamAddressOf(open.title, island),
  }};
}

/** The island a shore holds: the space it projects (`…/wikis/<slug>`), else `forge`. Never the realm the projection rests under. */
export const islandOfShore = shore => /\/wikis\/([a-z0-9][a-z0-9_-]{0,62})\/?$/.exec(String(shore ?? ''))?.[1] ?? 'forge';

/** The shores the helper service stands over: the one a hand names, else the herm's and the forge's. Pure. */
export const porchShores = (house, { shore, island } = {}) => (shore ? [resolve(shore)] : ['herm', 'forge'].map(realm => join(house, 'realms', realm, 'wikis', realm)))
  .map(at => ({ shore: at, island: island || islandOfShore(at) }));

/** The answer lands on the stream in the island's space (a vessel-local petname: the island names its space). */
export const putAnswerOn = (island) => (title, fields) => new Promise((resolvePut, reject) => {
  const [cmd, lead] = laresCall();
  execFile(cmd, [...lead, ...answerPutArgs(title, island, fields)], error => (error ? reject(error) : resolvePut()));
});

/** Answer one porch ask: start its body's witness, or land the refusal on its wake. The body's own breaths land through the witness. */
export async function porchAct(open, land, { launch = witnessBody, house, authFile, shore } = {}) {
  const put = fields => land(open.title, fields);
  let r;
  try { r = await launch(open.ask, { title: open.title, house, authFile, shore }); }
  catch (error) { return refusedOn(f => put({ breath: 'refused', ...f }), 'porch-act-refused', error, line => console.error(`porch: ${open.title}: ${line}`)); }
  if (!r.ok) await put(answerFields({ask:{}}, r));
  return r;
}

/** The standing keeper over one shore; `reconcile` reads it once and answers every open porch ask. */
export function porchKeeper({ shore, house, authFile, island = islandOfShore(shore), launch = witnessBody, records = s => shoreRecords(s, PORCH_DIRS), put = putAnswerOn(island), say = line => console.log(`porch: ${line}`), carried } = {}) {
  return shoreKeeper({ shore, carried, records, select: fields => porchAskOf(fields, island), put, say, sweep: () => {},
    act: (open, land) => porchAct(open, land, { launch, house, authFile, shore }) });
}

/** A keeper that stands reads the rooms nobody lives in any more, and lands each end nobody heard. One that refuses keeps its room for the next stand. */
export async function closeRooms(house, shores, { rooms = lostRooms, close = closeLostRoom, hands = porchHands, say = line => console.log(`porch: ${line}`) } = {}) {
  for (const room of await rooms(house)) {
    try { await close(room, hands(room.title, room.island, { shore: shores.find(at => at.island === room.island)?.shore })); say(`${room.title}: its body and witness went with no end heard; the end landed and the room burned`); }
    catch (error) { say(`${room.title}: a lost room stays (${whyOf(error)})`); }
  }
}

/** A file event names the streams' shore (every other record never wakes the porch). */
export const wakesMoved = filename => typeof filename === 'string' && PORCH_DIRS.some(dir => filename === dir || filename.startsWith(`${dir}/`));
