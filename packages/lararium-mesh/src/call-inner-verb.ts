/**
 * call-inner-verb — THE LANE READS THE INNER VERB, NEVER THE ENVELOPE (the familiar's ruling, 2026-12-12).
 *
 * The one door sends every word as `call`, so each gate that judges a verb by its face (the seat's chore gate, `chore-face`;
 * the daemon island's content fence) judges a call by the verb its word names. Each name a call carries today (the verb
 * word, each skin's spelling, the carrier's address in both spellings) maps to the verb the island registers for it, the
 * verb the call's seats dispatch to (`TIDDLER_CALL_SEATS`, `ORACLE_CALL_SEATS`). Any other word, a sigil (it reads its word in
 * the VM alone) or a call naming none reads as the envelope itself, so it keeps every gate `call` meets. Every verb a call
 * reaches answers in the engine of the face whose session placed it (`face-lane`), so a layer that moves a word's route
 * still moves no write onto the mount.
 */

/** Each name a call carries for a verb a face gate reads, mapped to the verb the island registers for it. */
export const CALL_WORD_VERBS: Readonly<Record<string, string>> = Object.freeze({
  "put": "tiddler-put", "lares put": "tiddler-put", "lar:///engine.record.puts": "tiddler-put", "engine.record.puts": "tiddler-put",
  "delete": "tiddler-delete", "lares delete": "tiddler-delete", "lar:///engine.record.removes": "tiddler-delete", "engine.record.removes": "tiddler-delete",
  "oracle cast": "oracle-cast", "lares oracle cast": "oracle-cast", "oracle-cast": "oracle-cast", "act lar:///library.oracle.speaks": "oracle-cast",
  "lar:///library.oracle.speaks": "oracle-cast", "library.oracle.speaks": "oracle-cast",
  "get": "tiddler-get", "lares get": "tiddler-get", "lar:///engine.record.reads": "tiddler-get", "engine.record.reads": "tiddler-get",
  "lar:///engine.filter.pages": "wiki-filter", "engine.filter.pages": "wiki-filter",
  "rename": "tiddler-rename", "lares rename": "tiddler-rename", "lar:///engine.record.renames": "tiddler-rename", "engine.record.renames": "tiddler-rename",
  "wiki leave": "leave-wiki", "lares wiki leave": "leave-wiki", "lar:///engine.wiki.leaves": "leave-wiki", "engine.wiki.leaves": "leave-wiki",
  "msg": "msg", "lares msg": "msg", "lar:///engine.msg.lands": "msg", "engine.msg.lands": "msg",
});

/** The verb a face gate judges: a `call`'s inner verb where its word names one `CALL_WORD_VERBS` maps, else the verb itself. */
export function callInnerVerbOf(verb: string, args: Readonly<Record<string, unknown>> | undefined): string {
  if (verb !== "call" || args === undefined || args === null || typeof args["verb"] !== "string") return verb;
  return CALL_WORD_VERBS[args["verb"].trim().replace(/\s+/g, " ")] ?? verb;
}
