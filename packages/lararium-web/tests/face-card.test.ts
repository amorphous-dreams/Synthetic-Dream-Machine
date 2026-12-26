/**
 * face-card — A BROWSER'S FACES GROW FROM ONE CARD: its first face shows a new card and reads it back, and a later face asks for
 * that card and shows none.
 */
import { expect, test } from "vitest";
import { coldKeySeedFromCode } from "@lararium/mesh/cold-key-card";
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
