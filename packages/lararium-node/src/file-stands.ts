/**
 * file-stands — whether a file truly left, or stands where this process may not read it. A locked file holds somebody's words:
 * every reader that calls a failed read "gone" would let the house draw over them, or offer to remove their page.
 */
import { accessSync, constants, lstatSync, readFileSync } from "node:fs";

const codeOf = (error: unknown): string => (error as NodeJS.ErrnoException | null)?.code ?? "";

/** The one failure that says nothing stands at a path; every other one leaves the question open. */
export const isGone = (error: unknown): boolean => ["ENOENT", "ENOTDIR"].includes(codeOf(error));

/** Why a path refuses to open, or null where it opens or nothing stands there. */
export function lockedAt(path: string): string | null {
  try { accessSync(path, constants.R_OK); return null; }
  catch (error) { return isGone(error) ? null : `it did not open (${codeOf(error) || String(error)}), so its words stay in the file`; }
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
