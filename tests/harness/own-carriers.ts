/**
 * own-carriers — carriers canon never held, copied off the checkout's own under addresses of their own.
 *
 * A page in the herm's working layer that says canon's own words leaves that layer (`canon-under-edit.ts`): it edits nothing. So a
 * test that asks what the layer keeps feeds it pages canon lacks, with the real corpus's shapes and sizes.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** The title a carrier's meta block declares, or null. */
export const titleOf = (text: string): string | null => /^title\s*=\s*"(lar:\/\/\/[^"]+)"/m.exec(text)?.[1] ?? null;

/** Copy the carrier at `from` under `dir`, addressed `lar:///<address>`: its body and slots as they stand, its old seal left off. Answers the new file, or null where `from` names no title. */
export function ownCarrier(from: string, dir: string, address: string): { readonly file: string; readonly title: string } | null {
  const text = readFileSync(from, "utf8"), was = titleOf(text);
  if (was === null) return null;
  const file = join(dir, `${address}.mem`);
  mkdirSync(dirname(file), { recursive: true });
  // The declaration names the grammar, never this carrier: it stays as written.
  const own = text.split("\n").map((line) => line.startsWith("<<!DOCTYPE") ? line : line.replaceAll(was.slice("lar:///".length), address)).join("\n");
  writeFileSync(file, own.replace(/ bcc=`[^`]*`(?=>>)/, ""));
  return { file, title: `lar:///${address}` };
}
