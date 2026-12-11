/**
 * social-bootstrap — the vessel's address book as ONE plain carrier: `{ "format": "lararium-social-bootstrap", "entries": {…} }`,
 * each entry `{ title, text, kind }` keyed by its title. Its readers parse it once (`readSocialBootstrap`): no TW5 plugin
 * envelope wraps it and no entry map rides stringified inside a `text` field, the catch the `wires` cure named.
 *
 * The book checks its own shape (the format name, an entries map, a record per entry); each entry's fields read at the reader
 * that weighs them.
 *
 * One writer spelling (`encodeSocialBootstrap`: two-space JSON and one final newline), so every write of one book reads as
 * the same bytes. A file naming any other format, or none, refuses by the shape it lacks.
 *
 * The file rests at `larBootstrapPath()` (`<vessel>/social-bootstrap.json`).
 */
import { readFileSync } from "node:fs";

/** The address book's shape name. */
export const SOCIAL_BOOTSTRAP_FORMAT = "lararium-social-bootstrap" as const;

/** One entry: the title it stands under, its text (a document URL, an id, a key) and its kind. */
export interface SocialBootstrapEntry { readonly title: string; readonly text: string; readonly kind: string }
export type SocialBootstrapEntries = Record<string, SocialBootstrapEntry>;

/** A book that does not read as the address book's shape. */
export class SocialBootstrapRefused extends Error {
  override readonly name = "SocialBootstrapRefused";
  constructor(why: string) { super(`social-bootstrap: ${why}`); }
}

/** The book's one spelling. */
export function encodeSocialBootstrap(entries: Readonly<SocialBootstrapEntries>): string {
  return `${JSON.stringify({ format: SOCIAL_BOOTSTRAP_FORMAT, entries }, null, 2)}\n`;
}

/** Parse the book's text once; any other shape refuses by name. */
export function parseSocialBootstrap(text: string): SocialBootstrapEntries {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new SocialBootstrapRefused("the book does not parse"); }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new SocialBootstrapRefused("the book holds no object");
  const book = raw as Record<string, unknown>;
  if (book["format"] !== SOCIAL_BOOTSTRAP_FORMAT) {
    throw new SocialBootstrapRefused(`the book names the format ${JSON.stringify(book["format"])}: it lacks the address book's shape (${JSON.stringify(SOCIAL_BOOTSTRAP_FORMAT)})`);
  }
  const entries = book["entries"];
  if (typeof entries !== "object" || entries === null || Array.isArray(entries)) throw new SocialBootstrapRefused("the book's entries hold no map");
  for (const [title, entry] of Object.entries(entries as Record<string, unknown>)) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) throw new SocialBootstrapRefused(`the entry ${JSON.stringify(title)} holds no record`);
  }
  // Each entry's own fields read at its reader (a dial pin weighs its key's spelling there); the book refuses only a shape it lacks.
  return entries as SocialBootstrapEntries;
}

/** Read the book off disk, parsed once. Throws where the file stands absent or reads torn. */
export function readSocialBootstrap(path: string): SocialBootstrapEntries {
  return parseSocialBootstrap(readFileSync(path, "utf8"));
}
