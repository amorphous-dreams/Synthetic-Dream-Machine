/**
 * face-card — A BROWSER'S FACES GROW FROM ONE CARD: its first face shows a new card and reads it back, and a later face asks for
 * that card and shows none. A paper from a try that never finished reads as true a card, so the later face takes none that grew no face here.
 */
import { expect, test } from "vitest";
import { coldKeySeedFromCode } from "@lararium/mesh/cold-key-card";
import { faceFromCard, faceInception } from "@lararium/mesh/face-card";
import type { CeremonyAskSpec } from "../src/workers/ceremony-door.js";
import { ceremonyFaceCard } from "../src/workers/face-card.js";

test("the first face shows a card and reads it back; the next face grows from that same typed card, with none shown", async () => {
  const asks: CeremonyAskSpec[] = [];
  let paper = "";
  const ask = ceremonyFaceCard({ ask: async (spec) => {
    asks.push(spec);
    if ((spec.card ?? []).length > 0) paper = spec.card!.filter((line) => /^[0-9a-f]{4}(?:-[0-9a-f]{4}){5}$/.test(line)).join("-");
    return { kind: "passphrase", passphrase: paper };
  } }, async () => []);
  const first = await ask({ index: 0, stands: false });
  const next = await ask({ index: 1, stands: false });
  const seed = coldKeySeedFromCode(paper);
  expect(first.root.verifyingKey).toBe((await faceFromCard(seed, 0)).root.verifyingKey);
  expect(next.root.verifyingKey).toBe((await faceFromCard(seed, 1)).root.verifyingKey);
  expect(asks.map((a) => (a.card ?? []).length > 0)).toEqual([true, false]);
});

test("RED a later face turns away the paper of a try that never finished, says so, and takes the kept card; CONTROL: a face grown at another number answers for its card", async () => {
  const words: string[] = [], papers: string[] = [];
  const typed: string[] = [];
  const ask = ceremonyFaceCard({ ask: async (spec) => {
    words.push(spec.words ?? "");
    if ((spec.card ?? []).length > 0) { papers.push(spec.card!.filter((line) => /^[0-9a-f]{4}(?:-[0-9a-f]{4}){5}$/.test(line)).join("-")); return { kind: "passphrase", passphrase: papers.at(-1)! }; }
    return { kind: "passphrase", passphrase: typed.shift()! };
  } }, async () => [prefix]);
  let prefix = "";
  await ask({ index: 0, stands: false });   // the try that never finished
  await ask({ index: 0, stands: false });   // the one that stood
  const [lost, kept] = papers.map((paper) => coldKeySeedFromCode(paper)) as [Uint8Array, Uint8Array];
  prefix = faceInception(await faceFromCard(kept, 2)).prefix;
  typed.push(papers[0]!, papers[1]!);
  const next = await ask({ index: 3, stands: false });
  expect(next.root.verifyingKey).toBe((await faceFromCard(kept, 3)).root.verifyingKey);
  expect(next.root.verifyingKey).not.toBe((await faceFromCard(lost, 3)).root.verifyingKey);
  expect(words.at(-1)).toContain("a card that grew none of your faces here");
  expect(typed).toEqual([]);
});
