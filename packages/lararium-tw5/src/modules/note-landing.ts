/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/note-landing
type: application/javascript
module-type: library
\*/
/**
 * note-landing — A DRAFT LEAVES ONCE ITS NOTE STANDS (lar:///ha.ka.ba/memory/rulings/a-margin-note-rides-msg-or-ah).
 *
 * A note's card (`templates/note/card`) calls a door, and the door's answer rests at `$:/temp/lares/note/answer/<draft>`. The door
 * answers before the note itself reaches this page, so the draft waits: this module lets the draft and the answer go when the
 * landed title stands in the wiki. A refusal, or an answer that landed nothing, leaves both. The margin's rail follows the store
 * it draws, the face's own or one beside it.
 */
import { readQualifiedLar, titleOfLar } from "@lararium/mesh/realm-prefix";

const ANSWER = "$:/temp/lares/note/answer/";

interface Store {
  deleteTiddler(title: string): void;
  tiddlerExists(title: string): boolean;
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
}

/** The title a door's answer says it landed: a breath names it in `wrote`, a msg in `title` beside `put`. */
function landedOf(fields: Readonly<Record<string, unknown>> | undefined): string | null {
  if (fields?.["band"] !== "answered") return null;
  const answer = JSON.parse(String(fields["answer"])) as { wrote?: unknown; decision?: unknown; title?: unknown };
  const landed = Array.isArray(answer.wrote) ? answer.wrote[0] : answer.decision === "put" ? answer.title : undefined;
  // The house may name a wiki or a realm in the address it answers; the store beneath the card holds the title with no place named.
  if (typeof landed !== "string") return null;
  const read = readQualifiedLar(landed);
  return read.ok ? titleOfLar(read.lar) : landed;
}

const followed = new WeakSet<Store>();

/** Follow every answer in one store to its landing. A second ask for the same store changes nothing. */
export function followLandings(store: Store): void {
  if (followed.has(store)) return;
  followed.add(store);
  const waits = new Map<string, string>();
  store.addEventListener("change", (changes) => {
    for (const title of Object.keys(changes)) {
      if (!title.startsWith(ANSWER)) continue;
      const landed = landedOf(store.getTiddler(title)?.fields);
      if (landed === null) waits.delete(title); else waits.set(title, landed);
    }
    for (const [answer, landed] of waits) {
      if (!store.tiddlerExists(landed)) continue;
      waits.delete(answer);
      store.deleteTiddler(answer.slice(ANSWER.length));
      store.deleteTiddler(answer);
    }
  });
}
