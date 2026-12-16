/** DAM: no clock, no state; imports file and stdin reads, spirit word checks, and the CLI door grammar. */
import { readFileSync } from "node:fs";
import { stdin } from "node:process";
import { residueCut, secretCount, SpiritRefusal } from "@lararium/mesh/spirit-shrine";
import { DoorUsage, wordOf } from "../door-call.js";
import type { ParsedArgs } from "../../parse-args.js";

export async function sourceText(flag: "file", source: string): Promise<string> {
  if (source !== "-") {
    try { return readFileSync(source, "utf8"); } catch { throw new DoorUsage(`cannot read --${flag} ${source}`); }
  }
  return stdinWords();
}
/** stdin, read ONCE for the whole command: a line the door could not take rests in the outbox with the same words it read. */
let stdinRead: Promise<string> | null = null;
export function stdinWords(): Promise<string> {
  return stdinRead ??= (async () => {
    const chunks: Buffer[] = [];
    for await (const chunk of stdin) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    return Buffer.concat(chunks).toString("utf8");
  })();
}
/** A hum's words, read whole (`line` names the hum that lands them, for the cure): the strict guard reads the UNCUT text, and only then the text cuts at the cap. */
export async function residueWords(args: ParsedArgs, line: string): Promise<{ text: string; cut: boolean }> {
  const file = wordOf(args.options["file"]);
  const inline = typeof args.options["text"] === "string" ? args.options["text"] : null;
  if (Number(file !== null) + Number(inline !== null) !== 1) throw new DoorUsage("name exactly one source: file=<path|-> (stdin carries a long text) or text=<words>");
  const raw = file !== null ? await sourceText("file", file) : inline!;
  if (raw.trim() === "") throw new DoorUsage("the residue holds no words; nothing lands");
  const shapes = secretCount(raw);
  if (shapes > 0) {
    throw new SpiritRefusal("spirit-secret-shaped", `spirit-secret-shaped: the words hold ${shapes} secret-shaped string(s), so nothing landed; clear them at the source, then land them by hand: \`lares spirit ${line} file=<scrubbed path>\``, 4);
  }
  return residueCut(raw);
}

