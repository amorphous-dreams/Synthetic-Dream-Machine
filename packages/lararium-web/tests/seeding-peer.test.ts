/**
 * seeding-peer — THE PAGE READS WHO ANSWERED FOR ITS SEED, AND THE VESSEL STARTS ON WHAT IT HOLDS WHERE NO PEER DID
 * (lar:///ha.ka.ba/lares/api/pono/local-first; `src/page/seeding-peer.ts`).
 *
 *   SP1      the seeding peer answers: `served`, with the seed's own CID. CONTROL for every case below.
 *   SP2 RED  the broker answers with the seed the vessel last stood on (its mark rides the answer): `kept`, the same seed and CID
 *   SP3 RED  nobody answers and a vessel stood here before: `held`, with no seed, and it never throws
 *   SP4      nobody answers and no vessel stood here: `unserved`, by the name a first arrival ends on; a 404 and a body that
 *            reads as no seed sort the same two ways
 *   SP5      a mark reads false until set, each key apart, and a storage whose getter throws reads false both ways
 *   SP6      the one line names the peer by its origin, says the vessel stands on what it holds, and carries no copula
 *   SP7 RED  the real broker's kept seed answer carries the mark `readPeerSeed` reads; the peer's own answer carries none
 */
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { GENESIS_SEED_FORMAT } from "@lararium/mesh/wire-names";
import { KEPT_HEADER, peerAwayWords, readPeerSeed, VESSEL_DIALED_KEY, VESSEL_STOOD_KEY, vesselMark } from "../src/page/seeding-peer.js";
import { ORIGIN, standBroker } from "./fixtures/broker-scope.js";

const BASE = `${ORIGIN}/genesis`;
const SEED = JSON.stringify({ format: GENESIS_SEED_FORMAT, tiddlers: {}, blobs: {} });
const CID = createHash("sha256").update(SEED).digest("hex");
const answers = (body: string, init: ResponseInit = {}) => async (): Promise<Response> => new Response(body, init);
const refuses = async (): Promise<Response> => { throw new TypeError("Failed to fetch"); };

test("SP1 — the seeding peer answers: served, with the seed's own CID", async () => {
  expect(await readPeerSeed(BASE, answers(SEED), true)).toEqual({ kind: "served", seed: JSON.parse(SEED), cid: CID });
});

test("SP2 RED — an answer that carries the kept mark reads kept, the same seed and CID", async () => {
  expect(await readPeerSeed(BASE, answers(SEED, { headers: { [KEPT_HEADER]: "1" } }), false)).toEqual({ kind: "kept", seed: JSON.parse(SEED), cid: CID });
});

test("SP3 RED — nobody answers and a vessel stood here before: held, with no seed", async () => {
  const read = await readPeerSeed(BASE, refuses, true);
  expect(read).toEqual({ kind: "held", why: "Failed to fetch" });
  expect(read).not.toHaveProperty("seed");
});

test("SP4 — nobody answers a first arrival: unserved; a 404 and a body that reads as no seed sort by the same mark", async () => {
  expect((await readPeerSeed(BASE, refuses, false)).kind).toBe("unserved");
  const gone = answers("closed", { status: 404 });
  expect(await readPeerSeed(BASE, gone, false)).toMatchObject({ kind: "unserved", why: expect.stringContaining("genesis-unserved") });
  expect(await readPeerSeed(BASE, gone, true)).toMatchObject({ kind: "held", why: expect.stringContaining("answered 404") });
  expect((await readPeerSeed(BASE, answers("<html>a login wall</html>"), true)).kind).toBe("held");
  expect((await readPeerSeed(BASE, answers("<html>a login wall</html>"), false)).kind).toBe("unserved");
});

test("SP5 — a mark reads false until set, each key apart, and a storage that throws reads false both ways", () => {
  const kept = new Map<string, string>();
  const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
  expect(vesselMark(() => storage, VESSEL_STOOD_KEY)).toBe(false);
  expect(vesselMark(() => storage, VESSEL_STOOD_KEY, true)).toBe(true);
  expect([vesselMark(() => storage, VESSEL_STOOD_KEY), vesselMark(() => storage, VESSEL_DIALED_KEY)], "a vessel that stood never thereby dialed").toEqual([true, false]);
  expect(vesselMark(() => storage, VESSEL_DIALED_KEY, true)).toBe(true);
  expect(vesselMark(() => storage, VESSEL_DIALED_KEY)).toBe(true);
  const withheld = (): never => { throw new DOMException("denied", "SecurityError"); };
  expect([vesselMark(withheld, VESSEL_STOOD_KEY), vesselMark(withheld, VESSEL_STOOD_KEY, true), vesselMark(() => undefined, VESSEL_STOOD_KEY)]).toEqual([false, false, false]);
});

test("SP6 — the one line names the peer by its origin and the vessel's own standing, with no copula and no word of loss", () => {
  const words = peerAwayWords("https://hearth.example");
  expect(words).toBe('The seeding peer at <$text text="https://hearth.example"/> does not answer; this vessel stands on what it holds.');
  expect(words).not.toMatch(/\b(is|are|was|were|be|been|being|house|visit|silent|lost)\b/i);
  expect(peerAwayWords('https://a"b')).toContain('text="https://a&quot;b"');
});

test("SP7 RED — the broker's kept seed carries the mark the page reads; CONTROL: the peer's own answer carries none", async () => {
  const caches = { "lares-seed": { "/genesis/seed.json": SEED } };
  const away = standBroker([], { built: {}, caches, peer: null });
  expect(await readPeerSeed(BASE, async (input) => (await away.ask(new URL(input).pathname))!, true)).toEqual({ kind: "kept", seed: JSON.parse(SEED), cid: CID });
  const lit = standBroker([], { built: {}, caches, peer: { "/genesis/seed.json": SEED } });
  expect((await readPeerSeed(BASE, async (input) => (await lit.ask(new URL(input).pathname))!, true)).kind).toBe("served");
});
