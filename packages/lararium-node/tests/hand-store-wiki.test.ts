/**
 * hand-store-wiki — the hand's store records rest in ONE sealed custody tiddler on this vessel, never a document: a record reads back what
 * wrote it and survives a fresh port (a restart), the tiddler rests sealed, a `writeNew` claim lands once however many writers race
 * it, and a prototype-keyed title reads as absent. Every red pairs with a CONTROL.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { handStoreLeiRecordTitle, handStoreLeiTitle, handStoreLeiReturnedTitle } from "@lararium/mesh/hand-store-tiddlers";
import { custodyHandStoreWiki, HAND_STORE_RECORDS_FILE } from "../src/hand-store-wiki.js";
import { larIdentityDir } from "../src/vessel-paths.js";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";

vi.setConfig({ testTimeout: 120_000 });

let c: SeatedScratchCustody;
beforeEach(async () => { c = await seatScratchCustody("hand-store-wiki"); });
afterEach(async () => { await c.drop(); });

function stand() {
  return { wiki: custodyHandStoreWiki() };
}

test("RED: a written record reads back through a fresh port and rests sealed; CONTROL: an unwritten title reads null and a rewrite replaces", async () => {
  const { wiki } = stand();
  const title = handStoreLeiTitle("push", "feature/x");
  expect(await wiki.read(title)).toBeNull();
  await wiki.write(title, "one-sealed-text");
  expect(await custodyHandStoreWiki().read(title)).toBe("one-sealed-text");   // a fresh port (a restart) reads it back
  expect(readFileSync(join(larIdentityDir(), HAND_STORE_RECORDS_FILE), "utf8")).not.toContain("one-sealed-text");
  await wiki.write(title, "two");
  expect(await wiki.read(title)).toBe("two");
});

test("RED: racing writeNew claims land exactly one and the winner's text stands; CONTROL: a claim at another title lands", async () => {
  const { wiki } = stand();
  const title = handStoreLeiReturnedTitle("c".repeat(64), 1);
  const landed = await Promise.all([1, 2, 3, 4].map((n) => wiki.writeNew(title, `spender-${n}`)));
  expect(landed.filter(Boolean)).toHaveLength(1);
  expect(await wiki.read(title)).toBe(`spender-${landed.indexOf(true) + 1}`);
  expect(await wiki.writeNew(handStoreLeiReturnedTitle("d".repeat(64), 1), "other")).toBe(true);
});

test("RED: a prototype-keyed title reads as absent, never an inherited member; CONTROL: writing a title that is not one reads it back", async () => {
  const { wiki } = stand();
  expect(await wiki.read("constructor")).toBeNull();
  expect(await wiki.read("__proto__")).toBeNull();
  await wiki.write("$:/lares/hand/lei/constructor", "x");
  expect(await wiki.read("$:/lares/hand/lei/constructor")).toBe("x");
});

test("RED: a branch's go tiddlers list under its family title, and only its own (a go reader walks them all); CONTROL: another branch's tiddler stays out", async () => {
  const { wiki } = stand();
  const tiddlerA = handStoreLeiRecordTitle("push", "feature/x", "a".repeat(64)), tiddlerB = handStoreLeiRecordTitle("push", "feature/x", "b".repeat(64));
  await wiki.writeNew(tiddlerA, "a");
  await wiki.writeNew(tiddlerB, "b");
  await wiki.writeNew(handStoreLeiRecordTitle("push", "feature/x/y", "c".repeat(64)), "c");
  expect([...await wiki.list(`${handStoreLeiTitle("push", "feature/x")}/`)].sort()).toEqual([tiddlerA, tiddlerB].sort());
  expect(await wiki.list(`${handStoreLeiTitle("push", "feature/z")}/`)).toEqual([]);
});


test("a freshly minted hand-store-act rests FOUND and VERIFIED through the record port", async () => {
  const { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } = await import("@lararium/mesh/ed25519-door");
  const { signHandStoreAct, handStoreActCid, handStoreLeiRecordTitle, readHandStoreRecord } = await import("@lararium/mesh/hand-store-tiddlers");
  const { HAND_STORE_ACT_DOMAIN } = await import("@lararium/mesh/domains");
  const seed = new Uint8Array(32).fill(84);
  const signer = { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
  const act = await signHandStoreAct({ act: "lei", group: "wire-witness", rite: "kukulu", branch: "main", after: null, reach: "wide", returns: 2 }, signer);
  const title = handStoreLeiRecordTitle("kukulu", "main", handStoreActCid(act));
  const records = custodyHandStoreWiki();
  await records.write(title, JSON.stringify(act));
  expect(await records.read(title)).not.toBeNull();
  expect(await readHandStoreRecord(records, title, { hand: (key) => key === signer.key, vessel: () => false }, "wire-witness")).toMatchObject({ ok: true, act: { body: { kind: HAND_STORE_ACT_DOMAIN } } });
  expect(HAND_STORE_ACT_DOMAIN).toMatch(/\/hand-store-act$/);
});
