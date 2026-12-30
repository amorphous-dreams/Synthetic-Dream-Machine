/**
 * face-card — A BROWSER'S FACES GROW FROM ONE CARD: its first face shows a new card and reads it back, and a later face asks for
 * that card and shows none. A person who already keeps a card types it twice in place of the new one, and their own face stands.
 */
import { expect, test } from "vitest";
import { coldKeyCardLines, coldKeySeedFromCode } from "@lararium/mesh/cold-key-card";
import { faceFromCard } from "@lararium/mesh/face-card";
import type { CeremonyAskSpec } from "../src/workers/ceremony-door.js";
import { ceremonyFaceCard } from "../src/workers/face-card.js";

test("the first face shows a card and reads it back; the next face grows from that same typed card, with none shown", async () => {
  const asks: CeremonyAskSpec[] = [];
  let paper = "";
  const ask = ceremonyFaceCard({ ask: async (spec) => {
    asks.push(spec);
    if ((spec.card ?? []).length > 0) paper = spec.card!.filter((line) => /^[0-9a-f]{4}(?:-[0-9a-f]{4}){5}$/.test(line)).join("-");
    return { kind: "passphrase", passphrase: paper };
  } });
  const first = await ask({ index: 0, stands: false });
  const next = await ask({ index: 1, stands: false });
  const seed = coldKeySeedFromCode(paper);
  expect(first.root.verifyingKey).toBe((await faceFromCard(seed, 0)).root.verifyingKey);
  expect(next.root.verifyingKey).toBe((await faceFromCard(seed, 1)).root.verifyingKey);
  expect(asks.map((a) => (a.card ?? []).length > 0)).toEqual([true, false]);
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
  } });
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
