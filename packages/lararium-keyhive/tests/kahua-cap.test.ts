/**
 * kahua-cap — the lōkahi cap: the face that wears the stage writes it; a stranger and an island with no lit face hold none.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { expect, test } from "vitest";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { KAHUA_BAG } from "@lararium/mesh/wiki-recipe";
import { Hive } from "../src/hive.js";
import { hiveVerifier } from "../src/hive-verifier.js";
import { answerKahuaCap } from "../src/kahua-cap.js";

test("the face whose own books name the stage holds the cap and the read writes nothing; a stranger holds none; an island with no lit face answers none", async () => {
  const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(0x5a), rest: { read: async () => null, swap: async () => {} } });
  const moves = hive.moves;
  const verifier = hiveVerifier({ face: async (presenter) => presenter === "face"
    ? { door: async () => ({ id: hive.id, power: (lock, who) => hive.power(lock, who), handed: async () => {} }), catalog: async () => emptyLarDoc(), owns: (bag) => bag === KAHUA_BAG }
    : { refused: `hive-unreached: face ${presenter} stands shut on this island` } });
  const verify = (args: Parameters<typeof verifier.verify>[0]) => verifier.verify(args);
  expect(await answerKahuaCap({ verify, presenter: "face" })).toEqual({ held: true });
  expect(await answerKahuaCap({ verify, presenter: "stranger" })).toMatchObject({ held: false, reason: expect.stringMatching(/^hive-unreached/) });
  expect(await answerKahuaCap({ verify: null, presenter: "face" })).toMatchObject({ held: false });
  expect(hive.moves, "a read seats nobody").toBe(moves);
  await hive.close();
});
