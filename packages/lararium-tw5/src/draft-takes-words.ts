/**
 * draft-takes-words: A DRAFT OF A TEXT NAMED BY HASH TAKES THE TEXT ITSELF BEFORE ANYBODY TYPES.
 *
 * TiddlyWiki's pencil copies a page's fields into its draft, so the draft of a page that names its body by hash opens with no words of its
 * own. Every road that makes such a draft, and every draft that arrives from another device or an earlier visit, passes through the wiki's
 * change event; here each one asks for its body, and takes it as `text` once it stands. From then on the draft holds its own words, and the
 * pointer's fields leave it (`pointer-or-words.ts`).
 *
 * Until the words come the draft still names a hash, so the editor draws a line in the box's place (`draft/body-waits`) and takes no typing.
 * A sound, a picture or any body that reads as no words keeps that drawing. So does a text whose bytes do not come back from its letters one
 * for one: a save would change bytes nobody touched.
 *
 * DAM: no clock; one entry for each draft that waits, and it leaves with the draft or its words.
 */
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { BODY_PREFIX, bodyCid, readsAsWords, standingBody, type BodyWiki } from "./bodies-by-cid.js";
import { pointerOrWords } from "./pointer-or-words.js";
import { leaveTheWalk } from "./leave-the-walk.js";

type Changes = Readonly<Record<string, unknown>>;
interface DraftWiki extends BodyWiki {
  addTiddler(tiddler: unknown): void;
  each(see: (tiddler: unknown, title: string) => void): void;
  addEventListener(type: "change", listener: (changes: Changes) => void): void;
  removeEventListener(type: "change", listener: (changes: Changes) => void): void;
}

/** The hash a text's own letters come back to. */
export const cidOfWords = (text: string): string => sha256HexBytesSync(new TextEncoder().encode(text));

/** Fill each draft of `wiki` from the body it names, now and as it changes. Answers the way to stop. */
export function draftsTakeWords(wiki: DraftWiki, Tiddler: new (fields: Record<string, unknown>) => unknown): () => void {
  const waits = new Map<string, string>();
  const look = (title: string): void => {
    waits.delete(title);
    const fields = wiki.getTiddler(title)?.fields;
    if (fields?.["draft.of"] === undefined) return;
    const cid = bodyCid(fields), type = String(fields["type"] ?? "");
    if (cid === null || !readsAsWords(type)) return;
    const text = standingBody(wiki, title, cid, type)?.["text"];
    if (typeof text !== "string") { waits.set(title, cid); return; }
    if (text !== "" && cidOfWords(text) === cid) wiki.addTiddler(new Tiddler(pointerOrWords({ ...fields as Record<string, string>, text })));
  };
  let over = false;
  const hear = (changes: Changes): void => {
    if (over) return;
    for (const title of Object.keys(changes)) {
      if (!title.startsWith(BODY_PREFIX)) look(title);
      else for (const [draft, cid] of [...waits]) if (BODY_PREFIX + cid === title) look(draft);
    }
  };
  wiki.addEventListener("change", hear);
  wiki.each((_tiddler, title) => { look(title); });
  return () => { over = true; leaveTheWalk(wiki, hear); };
}
