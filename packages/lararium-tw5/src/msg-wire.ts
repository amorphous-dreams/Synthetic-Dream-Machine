/**
 * msg-wire: A HAND'S MSG RIDES THE WIRE ROAD (ahi-nalu, ewer.pours.every-breath, sharpening (2): "same road, not only same shape").
 * Papalohe holds the standing channel; a msg names one drop it carries. A `lares msg` entry addressed to a Spirit by its pet reads
 * here as ONE ONE-SHOT WIRE, no standing wire record: kilo's `wire` pass (`wire-pass.ts`) hears the entry land, reads this binding
 * off the entry's own fields beside the reaction router's standing wires, and lands the one msg shape
 * (lar:///ha.ka.ba/memory/rulings/one-msg-shape) at the addressee's shrine by the one road every wire firing lands by. The msg door
 * writes a local msg directly at that same address; only a crossing writes an entry for the wire to carry.
 *
 * The binding: `msg-from` the sender (the entry's `from`, the stream a summoned body serves, else the writer's shrine) · `msg-to`
 * the addressee's shrine · `listenable` `msg` · `subscribable` `hear` · `once` the entry (its title carries the one key's hash, over
 * from, caused-by in canonical order, to and the whole words, so it stands as the drop's head: one msg per key) · `carry` the
 * entry's note, its whole words as `text`, its passage, `about` and chiasmus keys (`MSG_CARRY`).
 *
 * A `to` NAMING A PLACE BY ITS ADDRESS (msg.names.another-island): `to=lar://<slug>/<root>/…` (or `<realm>:lar://<slug>/…`) binds
 * `msg-to` to the address itself, so the pass reads it as any standing wire's far end: `crossingOf` reads the island word, the msg
 * lands HERE under the local address carrying `place`, and the pass fires the one noi verb to the space the island book binds
 * that word to (or lays `unreached` aloud). A hand's one-shot crosses to another island by the same wire road a standing wire
 * crosses by. A hostless `to=lar:///<root>/…` lands here, as a pet's shrine does.
 */
import { STREAM_STAGE } from "./msg-log.js";
import { isPlaceAddress, readStream } from "./breath-grammar.js";
import { crossingOf, papaloheMsgTitle, type WireBinding } from "./wire-pass.js";

/** What a msg fires at its source and what its target runs: the one msg shape's `listenable` and `subscribable`. */
export const MSG_LISTENABLE = "msg";
export const MSG_SUBSCRIBABLE = "hear";

/**
 * The entry fields the addressee's msg carries beside the shape (msg-keeps-the-chiasmus): the note a log reads, the whole words,
 * the passage they stand beside, `about`, and the turn's drift-ward and open gauges.
 */
export const MSG_CARRY = ["note", "text", "note-of", "annotate-text", "annotate-prefix", "annotate-suffix", "about", "mode", "mood", "mu", "stance", "aperture", "ooda-ha", "drift-ward"] as const;

/** A shrine's address by its pet. */
export const shrineOf = (pet: string): string => `lar:///ha.ka.ba/shrine/spirit/${pet}`;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** The target a msg's `to` names: a pet's shrine, or the place its `lar:` address names, as written; null for every other word. */
export function msgTargetOf(to: string): string | null {
  const word = to.trim();
  const pet = readStream(word);
  if (pet !== null) return shrineOf(pet.pet);
  return isPlaceAddress(word) ? word : null;
}

/** Where a target's msg lands in the writer's own wiki, and the island word it crosses to (null: it rests here). */
export function msgLandingOf(target: string): { readonly local: string; readonly place: string | null } {
  const crossing = crossingOf(target);
  return crossing === null ? { local: target, place: null } : { local: crossing.local, place: crossing.place };
}

/**
 * The one-shot wire a moved record carries: a stream entry (`<stage>/stream/<pet>-…`, never the stream's root) whose `to` names a
 * Spirit by its pet. Null for every other record (a beat with no `to`, a branch address, a root). Pure.
 */
export function msgWireOf(uri: string, fields: Readonly<Record<string, unknown>> | undefined): WireBinding | null {
  if (!fields || !uri.startsWith(STREAM_STAGE) || str(fields["msg-to"]) !== "") return null;
  const stream = readStream(str(fields["stream"])), to = msgTargetOf(str(fields["to"]));
  if (stream === null || to === null || uri === `${STREAM_STAGE}${stream.pet}`) return null;
  const carry: Record<string, string> = {};
  // THE WORDS CROSS AS WRITTEN: `text` and a passage's words keep their edge spaces and every line.
  for (const k of MSG_CARRY) if (str(fields[k]) !== "") carry[k] = String(fields[k]);
  return {
    fromUri: str(fields["from"]) || shrineOf(stream.pet), toUri: to, listenable: MSG_LISTENABLE, subscribable: MSG_SUBSCRIBABLE,
    once: uri, carry,
  };
}

/** Where the wire pass lands a msg one entry carries: `<target>/msg/hear/<hash53(msg-from, entry)>`, the target a pet's shrine or
 *  the local address a place's `lar:` address reads (the title the msg lands at here, and the title it crosses to). */
export function shrineMsgTitle(to: string, from: string, causedBy: string): string {
  const target = msgTargetOf(to) ?? shrineOf(to);
  return papaloheMsgTitle({ fromUri: from, toUri: msgLandingOf(target).local, listenable: MSG_LISTENABLE, subscribable: MSG_SUBSCRIBABLE, once: causedBy });
}

/** The standing graph with the one-shot wire each moved entry carries read beside it, through the wiki's own fields. */
export function withMsgWires<G extends { bindingsFrom(uri: string): readonly WireBinding[]; readonly bindings: readonly WireBinding[] }>(
  graph: G | undefined, fields: (title: string) => Readonly<Record<string, unknown>> | undefined,
): { bindingsFrom(uri: string): readonly WireBinding[]; readonly bindings: readonly WireBinding[] } {
  return {
    get bindings() { return graph?.bindings ?? []; },
    bindingsFrom(uri) {
      const standing = graph?.bindingsFrom(uri) ?? [];
      const once = msgWireOf(uri, fields(uri));
      return once === null ? standing : [...standing, once];
    },
  };
}
