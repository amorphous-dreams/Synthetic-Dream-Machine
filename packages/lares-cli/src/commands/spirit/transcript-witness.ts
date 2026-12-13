/** DAM: no clock, no state; imports filesystem reads, path names, and the spirit witness and quoting helpers. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { shq } from "@lararium/mesh/spirit-shrine";
import { transcriptHandbacks, unreadWitness, witnessOf, type Witnessed } from "@lararium/mesh/spirit-witness";

/**
 * The transcripts `transcripts=` names, read from disk: a file reads alone, a directory reads its `*.jsonl` files sorted by
 * name (never by mtime). Each agent's hand-back witnesses as one reading; whatever reads no hand-back answers a named unread
 * line with the read that cures it.
 */
export function transcriptWitness(path: string, pet: string): Witnessed[] {
  let files: string[];
  try {
    files = statSync(path).isDirectory() ? readdirSync(path).filter((n) => n.endsWith(".jsonl")).sort().map((n) => join(path, n)) : [path];
  } catch (e) {
    return [unreadWitness(path, `the path reads nothing (${(e as NodeJS.ErrnoException).code ?? "unreadable"})`, `ls -l ${shq(path)}`)];
  }
  if (files.length === 0) return [unreadWitness(path, "the directory holds no *.jsonl transcript", `ls ${shq(path)}`)];
  return files.flatMap((file): Witnessed[] => {
    let jsonl: string;
    try { jsonl = readFileSync(file, "utf8"); } catch (e) {
      return [unreadWitness(basename(file), `the transcript reads nothing (${(e as NodeJS.ErrnoException).code ?? "unreadable"})`, `ls -l ${shq(file)}`)];
    }
    const handbacks = transcriptHandbacks(jsonl);
    if (handbacks.length === 0) return [unreadWitness(basename(file), "the transcript holds no JSON event", `head -n 1 ${shq(file)}`)];
    return handbacks.map(({ agent, text }) => {
      const source = handbacks.length === 1 ? basename(file) : `${basename(file)}#${agent}`;
      return text === null || text.trim() === ""
        ? unreadWitness(source, "the agent's stream ends with no hand-back text", `tail -n 2 ${shq(file)}`)
        : witnessOf(source, text, pet);
    });
  });
}

