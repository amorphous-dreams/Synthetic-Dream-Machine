/**
 * face-card — A BROWSER'S FACES GROW FROM ONE CARD: its first face shows a new card and reads it back, and a later face asks for
 * that card and shows none. A paper from a try that never finished reads as true a card, so the later face takes none that grew no face here.
 */
import { expect, test } from "vitest";
import { coldKeyCardLines, coldKeySeedFromCode } from "@lararium/mesh/cold-key-card";
import { faceForFounding, faceFromCard, faceInception, faceWords, findFaceOnCard } from "@lararium/mesh/face-card";
import type { CeremonyAskSpec } from "../src/workers/ceremony-door.js";
import { ceremonyFaceCard } from "../src/workers/face-card.js";

/** The three words a ceremony shows for a face, or null where it shows none. */
const wordsShown = (spec: CeremonyAskSpec): string | null => (spec.card ?? []).map((line) => /^words: (.+)$/.exec(line)?.[1]).find((w) => w !== undefined) ?? null;

test("the first face shows a card and reads it back; the next face grows from that same typed card, with none shown", async () => {
  const asks: CeremonyAskSpec[] = [];
  let paper = "";
  const ask = ceremonyFaceCard({ ask: async (spec) => {
    asks.push(spec);
    const own = wordsShown(spec);
    if (own !== null) return { kind: "passphrase", passphrase: own };
    if ((spec.card ?? []).length > 0) paper = spec.card!.filter((line) => /^[0-9a-f]{4}(?:-[0-9a-f]{4}){5}$/.test(line)).join("-");
    return { kind: "passphrase", passphrase: paper };
  } }, async () => []);
  const first = await ask({ index: 0, stands: false });
  const next = await ask({ index: 1, stands: false, name: "work" });
  const seed = coldKeySeedFromCode(paper);
  expect(first.root.verifyingKey).toBe((await faceFromCard(seed, 0)).root.verifyingKey);
  expect(await findFaceOnCard(seed, { verifyingKey: next.root.verifyingKey })).toMatchObject({ name: next.name });
  expect(next.name).not.toBe(first.name);
  expect(asks.map((a) => (a.card ?? []).length > 0)).toEqual([true, false, true]);
});

test("RED a later face turns away the paper of a try that never finished, says so, and takes the kept card; CONTROL: a face grown at another number answers for its card", async () => {
  const words: string[] = [], papers: string[] = [];
  const typed: string[] = [];
  const ask = ceremonyFaceCard({ ask: async (spec) => {
    const own = wordsShown(spec);
    if (own !== null) return { kind: "passphrase", passphrase: own };
    words.push(spec.words ?? "");
    if ((spec.card ?? []).length > 0) { papers.push(spec.card!.filter((line) => /^[0-9a-f]{4}(?:-[0-9a-f]{4}){5}$/.test(line)).join("-")); return { kind: "passphrase", passphrase: papers.at(-1)! }; }
    return { kind: "passphrase", passphrase: typed.shift()! };
  } }, async () => [{ personaKelPrefix: prefix }]);
  let prefix = "";
  await ask({ index: 0, stands: false });   // the try that never finished
  await ask({ index: 0, stands: false });   // the one that stood
  const [lost, kept] = papers.map((paper) => coldKeySeedFromCode(paper)) as [Uint8Array, Uint8Array];
  prefix = faceInception(await faceFromCard(kept, 2)).prefix;
  typed.push(papers[0]!, papers[1]!);
  const next = await ask({ index: 3, stands: false, name: "work" });
  expect(await findFaceOnCard(kept, { verifyingKey: next.root.verifyingKey })).not.toBeNull();
  expect(await findFaceOnCard(lost, { verifyingKey: next.root.verifyingKey })).toBeNull();
  expect(words.at(-1)).toContain("a card that grew none of your faces here");
  expect(typed).toEqual([]);
});

const spell = (seed: Uint8Array): string => coldKeyCardLines(seed, { purpose: "a kept card", chairLabel: "your faces", generation: 0 }, ["purpose"]).filter((line) => /^[0-9a-f]{4}(?:-[0-9a-f]{4}){5}$/.test(line)).join("-");
/** A ceremony that types each answer in turn; `null` declines, and `shown` types the card on the glass. */
const typing = (...answers: readonly (string | null)[]) => {
  const acts: string[] = [], left = [...answers];
  const ask = ceremonyFaceCard({ ask: async (spec) => {
    acts.push(spec.act);
    const next = left.shift();
    if (next === undefined) throw new Error("the ceremony asked once too often");
    const shown = (spec.card ?? []).filter((line) => /^[0-9a-f]{4}(?:-[0-9a-f]{4}){5}$/.test(line)).join("-");
    return next === null ? null : { kind: "passphrase", passphrase: next === "shown" ? shown : next };
  } }, async () => []);
  return { ask, acts };
};
const KEPT = new Uint8Array(32).fill(7), OTHER = new Uint8Array(32).fill(9);
const SHOW = "show your face card", BACK = "bring your face back from its card";

test("a card the person already keeps, typed twice, grows their own face", async () => {
  const { ask, acts } = typing(spell(KEPT), spell(KEPT));
  const face = await ask({ index: 0, stands: false }), own = await faceFromCard(KEPT, 0);
  expect([face.root.verifyingKey, face.name]).toEqual([own.root.verifyingKey, own.name]);
  expect(acts).toEqual([SHOW, BACK]);
});

test("a card typed by mistake grows nothing: declining the second question shows a new card again", async () => {
  const { ask, acts } = typing(spell(OTHER), null, "shown");
  const face = await ask({ index: 0, stands: false });
  expect(face.root.verifyingKey).not.toBe((await faceFromCard(OTHER, 0)).root.verifyingKey);
  expect(acts).toEqual([SHOW, BACK, SHOW]);
});

test("a person who declines the new card founds nothing", async () => {
  await expect(typing(null).ask({ index: 0, stands: false })).rejects.toThrow(/card-declined/);
});

test("RED a name typed another way shows other words than the paper holds, and turning it back lands nothing; CONTROL: the right name shows the paper's words, typed with spaces", async () => {
  const onPaper = faceWords(await faceForFounding(KEPT, { index: 1, name: "garden" }, []));
  const make = async (name: string) => {
    const shown: string[] = [];
    const ask = ceremonyFaceCard({ ask: async (spec) => {
      const own = wordsShown(spec);
      if (own === null) return { kind: "passphrase", passphrase: spell(KEPT) };
      shown.push(own);
      return own === onPaper ? { kind: "passphrase", passphrase: onPaper.replaceAll("-", " ").toUpperCase() } : null;
    } }, async () => []);
    return { face: await ask({ index: 1, stands: false, name }).catch((err: Error) => err.message), shown };
  };
  const wrong = await make("gardn"), right = await make("garden");
  expect(wrong.shown).toHaveLength(1);
  expect(wrong.face).toMatch(/^face-words-declined/);
  expect(right.face).toMatchObject({ name: (await faceForFounding(KEPT, { index: 1, name: "garden" }, [])).name });
});

test("a clean browser: a second face named first grows the first face's keys, and the ceremony says the first face stands and how the others come back", async () => {
  const said: string[] = [];
  const ask = ceremonyFaceCard({ ask: async (spec) => { said.push(spec.words ?? ""); return { kind: "passphrase", passphrase: spell(KEPT) }; } }, async () => []);
  const face = await ask({ index: 0, stands: false, name: "garden" });
  expect(face.root.verifyingKey).toBe((await faceFromCard(KEPT, 0)).root.verifyingKey);
  expect(face.root.verifyingKey, "never the face her paper calls garden").not.toBe((await faceForFounding(KEPT, { index: 1, name: "garden" }, [])).root.verifyingKey);
  expect(said.join("\n")).toMatch(/your first face stands here again.*bring each other face back by making a face here with the name you first gave it/);
});

test("a browser that never held a face, making one by a name another device holds, tells the person to decline and join from there", async () => {
  const said: string[] = [], first = { personaKelPrefix: faceInception(await faceFromCard(KEPT, 0)).prefix };
  const ask = ceremonyFaceCard({ ask: async (spec) => { said.push(spec.words ?? ""); return { kind: "passphrase", passphrase: wordsShown(spec) ?? spell(KEPT) }; } }, async () => [first]);
  const face = await ask({ index: 1, stands: false, name: "garden" });
  expect(face.root.verifyingKey, "the other device's own keys").toBe((await faceForFounding(KEPT, { index: 1, name: "garden" }, [])).root.verifyingKey);
  expect(said[0]).toMatch(/another device of yours still holds a face by this name, decline and join from there/);
});
