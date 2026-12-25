/**
 * house-silent — THE PAGE READS WHO ANSWERED FOR ITS SEED, AND STARTS ON WHAT THE DEVICE HOLDS WHERE THE HOUSE DID NOT
 * (lar:///ha.ka.ba/lares/api/pono/local-first; `src/page/house-silent.ts`).
 *
 *   HS1      the house answers: `served`, with the seed's own CID. CONTROL for every case below.
 *   HS2 RED  the broker answers from the kept visit (its mark rides the answer): `kept`, the same seed and CID
 *   HS3 RED  nobody answers and a vessel stood here before: `held`, with no seed, and it never throws
 *   HS4      nobody answers and no vessel stood here: `unserved`, by the name a first visit ends on; a 404 and a body that
 *            reads as no seed sort the same two ways
 *   HS5      the stood mark: absent reads false, set reads true, and a storage whose getter throws reads false both ways
 *   HS6      the alert's words name the silence and the device, and carry no copula
 *   HS7 RED  the real broker's kept seed answer carries the mark `readHouseSeed` reads; the house's own answer carries none
 */
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { GENESIS_SEED_FORMAT } from "@lararium/mesh/wire-names";
import { houseSilentWords, KEPT_VISIT_HEADER, readHouseSeed, VESSEL_STOOD_KEY, vesselStoodHere } from "../src/page/house-silent.js";
import { ORIGIN, standBroker } from "./fixtures/broker-scope.js";

const BASE = `${ORIGIN}/genesis`;
const SEED = JSON.stringify({ format: GENESIS_SEED_FORMAT, tiddlers: {}, blobs: {} });
const CID = createHash("sha256").update(SEED).digest("hex");
const answers = (body: string, init: ResponseInit = {}) => async (): Promise<Response> => new Response(body, init);
const refuses = async (): Promise<Response> => { throw new TypeError("Failed to fetch"); };

test("HS1 — the house answers: served, with the seed's own CID", async () => {
  expect(await readHouseSeed(BASE, answers(SEED), true)).toEqual({ kind: "served", seed: JSON.parse(SEED), cid: CID });
});

test("HS2 RED — an answer that carries the kept mark reads kept, the same seed and CID", async () => {
  expect(await readHouseSeed(BASE, answers(SEED, { headers: { [KEPT_VISIT_HEADER]: "1" } }), false)).toEqual({ kind: "kept", seed: JSON.parse(SEED), cid: CID });
});

test("HS3 RED — nobody answers and a vessel stood here before: held, with no seed", async () => {
  const read = await readHouseSeed(BASE, refuses, true);
  expect(read).toEqual({ kind: "held", why: "Failed to fetch" });
  expect(read).not.toHaveProperty("seed");
});

test("HS4 — nobody answers a first visit: unserved; a 404 and a body that reads as no seed sort by the same mark", async () => {
  expect((await readHouseSeed(BASE, refuses, false)).kind).toBe("unserved");
  const gone = answers("closed", { status: 404 });
  expect(await readHouseSeed(BASE, gone, false)).toMatchObject({ kind: "unserved", why: expect.stringContaining("genesis-unserved") });
  expect(await readHouseSeed(BASE, gone, true)).toMatchObject({ kind: "held", why: expect.stringContaining("answered 404") });
  expect((await readHouseSeed(BASE, answers("<html>a login wall</html>"), true)).kind).toBe("held");
  expect((await readHouseSeed(BASE, answers("<html>a login wall</html>"), false)).kind).toBe("unserved");
});

test("HS5 — the stood mark reads false until set, and a storage that throws reads false both ways", () => {
  const kept = new Map<string, string>();
  const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
  expect(vesselStoodHere(() => storage)).toBe(false);
  expect(vesselStoodHere(() => storage, true)).toBe(true);
  expect(kept.get(VESSEL_STOOD_KEY)).toBe("1");
  expect(vesselStoodHere(() => storage)).toBe(true);
  const withheld = (): never => { throw new DOMException("denied", "SecurityError"); };
  expect([vesselStoodHere(withheld), vesselStoodHere(withheld, true), vesselStoodHere(() => undefined)]).toEqual([false, false, false]);
});

test("HS6 — the alert names the silence and the device, in two readings, with no copula", () => {
  const kept = houseSilentWords("kept"), held = houseSilentWords("held");
  expect(kept).toContain("The house does not answer.");
  expect(held).toContain("The house answers with no seed.");
  for (const words of [kept, held]) {
    expect(words).toContain("This page stands on what this device holds.");
    expect(words).not.toMatch(/\b(is|are|was|were|be|been|being)\b/i);
  }
});

test("HS7 RED — the broker's kept seed carries the mark the page reads; CONTROL: the house's own answer carries none", async () => {
  const kept = { "/lares-visit-whole": "whole", "/genesis/seed.json": SEED };
  const dark = standBroker([], { built: {}, kept, house: null });
  expect(await readHouseSeed(BASE, async (input) => (await dark.ask(new URL(input).pathname))!, true)).toEqual({ kind: "kept", seed: JSON.parse(SEED), cid: CID });
  const lit = standBroker([], { built: {}, kept, house: { "/genesis/seed.json": SEED } });
  expect((await readHouseSeed(BASE, async (input) => (await lit.ask(new URL(input).pathname))!, true)).kind).toBe("served");
});
