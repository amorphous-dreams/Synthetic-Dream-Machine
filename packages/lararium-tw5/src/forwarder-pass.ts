/**
 * forwarder-pass: KILO'S `forwarders` PASS (lar:///ha.ka.ba/course/forwarders-burn-when-unread). A rename leaves a forwarder at the
 * title it moves from (`forward-to` names the new title); a get that answers it "moved to ..." lays ONE mark beside it, only where
 * the mark lacks (`laidMark`, no clock, never a second write per read). The pass lists the forwarders no read went through since
 * their move at `QUIET_LIST`, and the filter that lists them rides on the record, so a hand runs the same words in the glass or
 * the CLI (`lares get filter='<QUIET_FILTER>'`). The pass burns nothing: a hand burns from the list, and an empty list means
 * nothing to burn. A forwarder retargeted since its mark reads unread again (the mark names the target it saw).
 */
export const FORWARDERS_PASS = "forwarders";
/** One mark per forwarder: `<MARK_PREFIX><forwarder title>`, its `read-through` the target the read saw. */
export const MARK_PREFIX = "$:/state/lares/forwarder/read/";
/** The record the pass keeps: its `list` the quiet forwarders, its `filter` the words that list them. Under kilo's own spoken plane. */
export const QUIET_LIST = "$:/state/lares/kilo/forwarders";
/** The quiet forwarders as a TW filter: each has a `forward-to` and no mark that names that target. */
export const QUIET_FILTER = `[has[forward-to]] :filter[[${MARK_PREFIX}]addsuffix<currentTiddler>get[read-through]else[none]!match{!!forward-to}]`;

export type ForwarderFields = Readonly<Record<string, string>>;

/** The mark a read of this forwarder lays, or null where one naming its target already stands. */
export function laidMark(forwarder: string, fields: ForwarderFields, standing: ForwarderFields | undefined): ForwarderFields | null {
  const to = fields["forward-to"];
  if (to === undefined || to === "" || standing?.["read-through"] === to) return null;
  return { title: `${MARK_PREFIX}${forwarder}`, "read-through": to };
}

/** The ports the pass takes: `quiet` answers `QUIET_FILTER` over the wiki. */
export interface ForwarderWiki {
  get(title: string): ForwarderFields | undefined;
  put(fields: ForwarderFields): void;
  quiet(): string[];
}

const listed = (titles: readonly string[]): string => titles.map((t) => (/[\s\[\]]/.test(t) ? `[[${t}]]` : t)).join(" ");

/** The pass: keep `QUIET_LIST` true to the wiki, writing only where it differs. Answers the quiet titles. */
export function forwardersPass(wiki: ForwarderWiki): string[] {
  const quiet = wiki.quiet().sort();
  const list = listed(quiet);
  const text = quiet.length === 0 ? "No forwarder stands unread: nothing to burn." : `${quiet.length} forwarder(s) no read went through since their move; a hand burns from this list.`;
  const was = wiki.get(QUIET_LIST);
  if (was?.["list"] !== list || was["text"] !== text || was["filter"] !== QUIET_FILTER) wiki.put({ title: QUIET_LIST, list, text, filter: QUIET_FILTER });
  return quiet;
}
