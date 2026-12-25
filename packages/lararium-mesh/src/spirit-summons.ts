/**
 * spirit-summons — a stream named, its breath read, and what a wake on it hands the waking card.
 *
 * THE SHRINE CARRIES THE WORK (operator 2026-12-06; lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers). A Spirit holds an
 * intent (`#/intent`), stands somewhere (`#/kulana`) and breathes through streams (`#/streams`, a view over `<shrine>/<stream>`).
 * A msg naming what it wakes (lar:///engine.msg.wakes) turns the stream's own tiddler to breathe `owed`; the forge places it, and
 * the body answers `om`, then `hum`. Open work rests in the shrine's stream tiddlers.
 *
 * A SPIRIT NAMES ITS PET ALONE, AND A PET NAME HOLDS NO `#` (`#` carries the slot; operator, 2026-12-06: "each stream sits inside
 * the spirit, acts as the spirit, takes a different ha.ka.ba bearing, if needed"). The session key a wake's presence and crossings
 * need derives from the pet and the stream.
 *
 * A stream's address and the one wake line stand in `shrine-pin.ts`, re-exported here.
 */
import { sha256HexSync } from "./crypto.js";
import { streamAddressOf, type StreamParts } from "./shrine-pin.js";
export * from "./shrine-pin.js";
export { ISLAND_GROUP_KINDS, ISLAND_KEY_DOMAIN, islandBookOf, islandKeyOf, type Island, type IslandBook, type IslandGroup, type IslandRing } from "./island.js";
import type { WakingStream } from "./spirit-unfold.js";

/** A stream by its Spirit's pet and the bearing it takes; `instance` the session key derived from both (8 hex, never shown as `#`). */
export interface StreamTag { readonly pet: string; readonly bearing: string; readonly instance: string }
/** The session key a summoned stream wakes under: the pet and the bearing, hashed (the presence and crossings key on it). */
export const streamInstanceOf = (pet: string, bearing: string): string => sha256HexSync(`${pet}\n${bearing}`).slice(0, 8);

/**
 * HOW A STREAM BREATHES (its `breath` field): `ask` (the msg landed, the keeper has not answered), `om` (a body breathes), `hum`
 * (it ended), `refused` (the keeper started nothing, or its body died without its return; `refused` and `why` name it), `cut` (its crest landed: the forge's reap read
 * the bench head inside develop and wrote `cut` with the `crest` it read). A keeper acts on `ask` alone.
 */
export const STREAM_BREATHS = ["ask", "om", "hum", "refused", "cut"] as const;
export type StreamBreath = (typeof STREAM_BREATHS)[number];
export const breathOf = (fields: Readonly<Record<string, string | undefined>>): StreamBreath | null =>
  (STREAM_BREATHS as readonly string[]).includes(fields["breath"] ?? "") ? (fields["breath"] as StreamBreath) : null;

/**
 * WHAT A WAKE ON A STREAM HANDS ITS CARD (`lares spirit om <pet> stream=<address>`): the stream's address as it rests (absolute
 * where it breathes on another island), the model, who set it (`msg-from`: placement keeps a setter's own name), and the stream's
 * own words (its title names the work). The
 * waking card (lar:///ha.ka.ba/lares/templates/waking-card, its `your-stream` integrity) composes every line a body reads from
 * these: its orders' read, the breath it owes and the crossing. `fields` holds the stream tiddler's fields, or null where none reads.
 */
export function streamWaking(stream: StreamParts, fields: Readonly<Record<string, string>> | null, island: string | null = null): WakingStream {
  const field = (key: string): string => String(fields?.[key] ?? "").trim();
  return { at: streamAddressOf(stream.title, island), model: field("model"), words: field("text"), setter: field("msg-from"), work: field("work") };
}
