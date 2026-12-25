/** DAM: no clock, no state; imports file and stdin reads, spirit word checks, and the CLI door grammar. */
import { readFileSync, statSync } from "node:fs";
import { stdin } from "node:process";
import { redactedText, residueCut, secretCount } from "@lararium/mesh/spirit-shrine";
import { DoorUsage } from "../door-call.js";
import type { ParsedArgs } from "../../parse-args.js";

export async function sourceText(flag: "file", source: string): Promise<string> {
  if (source !== "-") {
    try { return readFileSync(source, "utf8"); } catch { throw new DoorUsage(`cannot read --${flag} ${source}`); }
  }
  return stdinWords();
}
/** True where a value stands as one slashed token naming a file here: a path handed where its words belong. */
export function namesAFile(value: string): boolean {
  const token = value.trim();
  if (/\s/.test(token) || !token.includes("/")) return false;
  try { return statSync(token).isFile(); } catch { return false; }
}
/** stdin, read ONCE for the whole command: a line the door could not take rests in the outbox with the same words it read. */
let stdinRead: Promise<string> | null = null;
/** How many secret shapes left the words this command read. */
let carryRedacted = 0;
/** A suite's stdin (`SpiritSeams.stdin`), else null for the process's own. */
let stdinFrom: (() => Promise<string>) | null = null;
/** True where stdin stands a terminal (no words piped); a suite's stdin never does. */
let stdinTty = (): boolean => Boolean(stdin.isTTY);
/** Seat the stdin a command reads: a suite's reader, or null for the process's own. The once-read cache starts fresh. */
export function useStdin(read: (() => Promise<string>) | null): void {
  // The process's own stdin reads once: words already read off it stand, since a second read finds it drained.
  if (read !== null || stdinFrom !== null) { stdinRead = null; carryRedacted = 0; }
  stdinFrom = read;
  stdinTty = read === null ? () => Boolean(stdin.isTTY) : () => false;
}
/** True where this command already read its stdin (a breath's words): an outbox line keeps them, since its argv names no `-`. */
export const stdinWasRead = (): boolean => stdinRead !== null;
export function stdinWords(): Promise<string> {
  return stdinRead ??= stdinFrom !== null ? stdinFrom() : (async () => {
    const chunks: Buffer[] = [];
    for await (const chunk of stdin) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    return Buffer.concat(chunks).toString("utf8");
  })();
}

/** The params a breath's words once rode, burned (ah.lands.everywhere; operator, 2026-12-17): stdin carries every breath's words. */
export const BURNED_WORD_PARAMS = ["file", "text", "record", "add"] as const;
/**
 * A BREATH'S WORDS RIDE ONE ROAD, STDIN (ah.lands.everywhere; operator, 2026-12-17): an ah's and a hum's words come piped or in a
 * heredoc, never in a param, so a path never stands in for the words it names (live 2026-12-17: a body landed `/tmp/hum-ags/hum.txt`
 * as its hum through `lares put append=`). `file=`, `text=`, `record=` and `add=` refuse by name, as does a terminal with nothing
 * piped and words that hold nothing; `cure` names the line that lands them. Answers the words whole.
 */
export async function breathWords(args: ParsedArgs, cure: string): Promise<string> {
  const burned = BURNED_WORD_PARAMS.filter((name) => args.options[name] !== undefined || args.flags[name] === true);
  if (burned.length > 0) throw new DoorUsage(`a breath's words ride one road, stdin (${burned.map((n) => `${n}=`).join(", ")} burned; the shell's own < path reads a file): ${cure}`);
  if (stdinTty()) throw new DoorUsage(`no words on stdin; pipe them or hand a heredoc: ${cure}`);
  const raw = await stdinWords();
  if (raw.trim() === "") throw new DoorUsage(`the words on stdin hold nothing, so nothing landed: ${cure}`);
  return raw;
}
/** The line that lands a hum's words, as a cure names it. */
export const humCure = (line: string): string => `\`lares spirit ${line} <<'EOF'\` then your words, then \`EOF\` (or pipe them: \`… | lares spirit ${line}\`)`;
/**
 * A CARRY'S WORDS LAND, each secret shape taken out in place. The session that wrote them has closed, so nobody stands there to
 * mend a refusal, and a content hash wears the shape of an invite token. The clean words take the place of the ones read, so
 * the outbox rests what the shrine lands. Answers how many shapes left.
 */
export async function cleanCarry(): Promise<number> {
  const raw = await stdinWords(), shapes = secretCount(raw);
  if (shapes > 0) { stdinRead = Promise.resolve(redactedText(raw)); carryRedacted = shapes; }
  return carryRedacted;
}
/** A carry's words, clean and then cut at the cap, with how many secret shapes left them. */
export async function residueWords(args: ParsedArgs, line: string): Promise<{ text: string; cut: boolean; redacted: number }> {
  await breathWords(args, humCure(line));
  const redacted = await cleanCarry();
  return { ...residueCut(await stdinWords()), redacted };
}

/** The longest head an echo or a weave line shows of an ah's words. */
export const ECHO_HEAD = 200;

/** The head of some words: their first non-blank line, whitespace folded, cut at ECHO_HEAD. Pure. */
export const headOf = (words: string): string => {
  const first = (words.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).find((l) => l !== "") ?? "");
  return [...first].length > ECHO_HEAD ? `${[...first].slice(0, ECHO_HEAD - 2).join("").trimEnd()} …` : first;
};
/** WHAT LANDED, ECHOED: the words' head, their length and line count, so a breath reads what it landed and can land again. Pure. */
export function wordsEcho(words: string): { head: string; chars: number; lines: number } {
  return { head: headOf(words), chars: [...words].length, lines: words.split(/\r?\n/).length };
}
/** The echo as one line. Pure. */
export function landedEcho(words: string): string {
  const e = wordsEcho(words);
  return `words landed: ${e.chars} chars, ${e.lines} line${e.lines === 1 ? "" : "s"} · "${e.head}"`;
}
