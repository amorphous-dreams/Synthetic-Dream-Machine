/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/breath
type: application/javascript
module-type: filteroperator
\*/
/**
 * breath — what a breath needs beyond wikitext, as filter operators, so a card lands one with no terminal's help.
 *
 *   [<words>lares.breath.clear[]]               the words as they land: secret shapes struck, trailing space gone; nothing for blank words
 *   [<words>lares.breath.struck[]]              how many secret shapes that reading strikes, so a card says so
 *   [<clear>lares.breath.title<stream>,[ah]]    the title those words land under: `<stream>/ah/<h8>` (the second operand: ah or hum)
 *
 * The title reads the stream, the breath and the words, so a breath repeated finds its tiddler standing.
 */
import { sha256HexSync } from "@lararium/mesh/crypto";
import { redactSecretShapes } from "@lararium/mesh/secret-shapes";
import { ENTRY_BREATHS, ahBirthLine, ahTitleOf, type EntryBreath } from "@lararium/mesh/spirit-stack";
import type { TW5FilterOperator, TW5FilterSource } from "../types/tiddlywiki.js";

const inputs = (source: TW5FilterSource): string[] => { const all: string[] = []; source((_tiddler, title) => { all.push(title); }); return all; };

const strict = (words: string) => redactSecretShapes(words, { allow: [], mintedHex: true, everyKeyBlock: true });

const clear = (source: TW5FilterSource): string[] => inputs(source).map((words) => strict(words).text.replace(/\s+$/, "")).filter((words) => words.trim() !== "");

const struck = (source: TW5FilterSource): string[] => inputs(source).map((words) => String(strict(words).redacted));

function titled(source: TW5FilterSource, operator: TW5FilterOperator): string[] {
  const [stream = "", breath = "ah"] = ((operator.operands ?? []) as readonly unknown[]).map(String);
  if (stream === "" || !(ENTRY_BREATHS as readonly string[]).includes(breath)) return [];
  return inputs(source).map((words) => ahTitleOf(stream, sha256HexSync(ahBirthLine({ stream, breath: breath as EntryBreath, words })).slice(0, 8)));
}

export { clear as "lares.breath.clear", struck as "lares.breath.struck", titled as "lares.breath.title" };
