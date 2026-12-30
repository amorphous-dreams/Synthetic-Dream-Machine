/**
 * file-stands — whether a file truly left, or stands where this process may not read it. A locked file holds somebody's words:
 * every reader that calls a failed read "gone" would let the house draw over them, or offer to remove their page.
 * A DAMAGED FILE reads the same way: its name says text and its bytes hold none, so no page speaks for it and nothing draws over it.
 */
import { accessSync, constants, lstatSync, readFileSync } from "node:fs";
import { extname } from "node:path";
import { mediaTypeFromExt, ridesAsPointer } from "@lararium/mesh/content-handle";

const codeOf = (error: unknown): string => (error as NodeJS.ErrnoException | null)?.code ?? "";

/** The one failure that says nothing stands at a path; every other one leaves the question open. */
export const isGone = (error: unknown): boolean => ["ENOENT", "ENOTDIR"].includes(codeOf(error));

/** Why a path refuses to open, or null where it opens or nothing stands there. */
export function lockedAt(path: string): string | null {
  try { accessSync(path, constants.R_OK); return null; }
  catch (error) { return isGone(error) ? null : `it did not open (${codeOf(error) || String(error)}), so its words stay in the file`; }
}

/** Whether bytes read as text: they survive the utf8 round trip. An empty file reads as text. */
export const readsAsText = (bytes: Buffer): boolean => Buffer.from(bytes.toString("utf8"), "utf8").equals(bytes);

/** What a person hears of a sound file whose marked letters stand as two characters: nothing took damage, and saving it anew lets it in. */
export const SPLIT_LETTERS = "its marked letters (é, ō) stand as two characters each, where the house keeps each as one (NFC), so no page speaks for it and the file stays as it was left; save its letters as NFC and it comes in";
export const splitsLetters = (text: string): boolean => text !== text.normalize("NFC");

/** Whether a file's name promises words a page would hold: a carrier, a pack, a `.meta`. A picture and an ending nobody registered promise none. */
function namesText(path: string): boolean {
  const ext = extname(path), type = ext === ".meta" ? "text/plain" : mediaTypeFromExt(ext, true);
  return type !== "application/octet-stream" && !ridesAsPointer(type);
}

/**
 * Why a file whose name says text reads as none, or null where it reads, promises no text, or does not open (`lockedAt` speaks for that).
 * NO GUESS AT AN ALPHABET: any byte reads as some letter in an old one-byte encoding, so a guess would dress damage up as words.
 */
export function damagedAt(path: string): string | null {
  if (!namesText(path)) return null;
  try { return readsAsText(readFileSync(path)) ? null : "its bytes read as no UTF-8 text, so no page speaks for it and the file stays as it was left; where an old editor saved it another way, open it there and save it as UTF-8"; }
  catch { return null; }
}

/** False only where nothing stands at a path: a file inside a folder that will not open still counts as standing. */
export function standsAt(path: string): boolean {
  try { lstatSync(path); return true; } catch (error) { return !isGone(error); }
}

/** A file's text, or null where nothing stands there. A file that stands and will not open throws: it never reads as a first start. */
export function textAt(path: string): string | null {
  try { return readFileSync(path, "utf8"); }
  catch (error) { if (isGone(error)) return null; throw new Error(`locked-file: ${path}: ${lockedAt(path) ?? String(error)}`, { cause: error }); }
}
