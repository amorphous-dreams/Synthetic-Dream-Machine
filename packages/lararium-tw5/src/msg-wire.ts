/**
 * msg-wire: WHERE A MESSAGE RESTS (lar:///ha.ka.ba/memory/rulings/one-msg-shape). A message stands as one tiddler at its
 * addressee's address, `<target>/msg/hear/<hash>`; the msg door (`msg-verbs.ts`) writes it there and nothing else carries it.
 * The hash reads the sender and the one key's entry title, the same recipe every papalohe firing names its record by
 * (`papaloheMsgTitle`), so the same words said again meet the message that stands.
 */
import { isPlaceAddress, readStream } from "./breath-grammar.js";
import { crossingOf, papaloheMsgTitle } from "@lararium/mesh/crossing/papalohe-wires";

/** What a msg fires at its source and what its target runs: the one msg shape's `listenable` and `subscribable`. */
export const MSG_LISTENABLE = "msg";
export const MSG_SUBSCRIBABLE = "hear";

/** A shrine's address by its pet. */
export const shrineOf = (pet: string): string => `lar:///ha.ka.ba/shrine/spirit/${pet}`;

/** The target a msg's `to` names: a pet's shrine, or the place its `lar:` address names, as written; null for every other word. */
export function msgTargetOf(to: string): string | null {
  const word = to.trim();
  const pet = readStream(word);
  if (pet !== null) return shrineOf(pet.pet);
  return isPlaceAddress(word) ? word : null;
}

/** A target's local address, and the place word that names another wiki (null: it rests here). */
export function msgLandingOf(target: string): { readonly local: string; readonly place: string | null } {
  const crossing = crossingOf(target);
  return crossing === null ? { local: target, place: null } : { local: crossing.local, place: crossing.place };
}

/** The title a message rests at: `<target>/msg/hear/<hash53(msg-from, the key's entry title)>`, the target a pet's shrine or the
 *  local address its `lar:` address reads. */
export function shrineMsgTitle(to: string, from: string, causedBy: string): string {
  const target = msgTargetOf(to) ?? shrineOf(to);
  return papaloheMsgTitle({ fromUri: from, toUri: msgLandingOf(target).local, listenable: MSG_LISTENABLE, subscribable: MSG_SUBSCRIBABLE, once: causedBy });
}
