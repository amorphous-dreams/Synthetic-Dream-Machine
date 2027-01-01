/**
 * canon-offer-verbs.test — the daemon island's skins of the offering door (offering#/the-canon-offer), the reactors node and
 * browser both register. One rig: a working layer (`wikis/herm/working`) over the canon bag (`bags/lararium`), an offer table.
 *
 * REDS:
 *   · `offer-make` from an unadmitted face lands a signed offer and moves no canon byte;
 *   · `offer-list` and `offer-show` read the offer and its field diff against canon; canon moves by the steward's checkout alone;
 *   · a `cap/**` title refuses as data (`offer-withheld-title`); a faceless floor refuses `waking-floor`.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { carrierHashOf } from "@lararium/mesh/carrier-form";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { OVERRIDE_BASE_META } from "@lararium/mesh/override-base";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import type { KahuReachSource } from "@lararium/mesh/kahu-canon-reach";
import type { OfferSigner } from "@lararium/mesh/canon-offer";
import { floorBagOfTiddlers } from "@lararium/mesh/floor-bag";
import { seatedCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { makeOfferMakeReactor, makeOfferListReactor, makeOfferShowReactor, offerCanonOf, type CanonOfferVerbOptions } from "../src/canon-offer-verbs.js";
import { tw5 } from "./test-tw5.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { strangerHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";
import { pagePlaneEntries } from "../src/read-gradient.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

test("plane entries bound empty and many answers with a checked continuation", () => {
  expect(pagePlaneEntries([])).toEqual({ entries: [], count: 0, next: null });
  const entries = Array.from({ length: 33 }, (_, i) => ({ cid: String(i) }));
  const first = pagePlaneEntries(entries);
  expect(first).toMatchObject({ count: 33, entries: entries.slice(0, 32) });
  expect(first.next).toBeTruthy();
  expect(pagePlaneEntries(entries, first.next)).toMatchObject({ entries: entries.slice(32), count: 33, next: null });
  expect(() => pagePlaneEntries(entries.slice(1), first.next)).toThrow(/plane-cursor-stale/);
});

const CANON = bagUri("lararium");
const WORKING = "lar:///ha.ka.ba/wikis/herm/working";
const T = "lar:///ha.ka.ba/lares/docs/pono/offered";
/** The Nexus is a charter's AID. */
let NEXUS: string;
beforeAll(async () => { NEXUS = (await seatedCharter({ seats: 3, threshold: 1 })).aid; });
const hand = { kind: "tw-local", instanceId: "test" } as const;

const ctxOf = (composite: CompositeStore): VerbContext => ({
  daemon: composite,
  invocation: { requestId: "r", title: "t", action: "offer", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "x" } as unknown as Verb,
  cap: async () => ({ ok: true }),
});

async function atom(fill: number): Promise<OfferSigner> {
  const a = faceAtomKeyFromSeed(new Uint8Array(32).fill(fill), "aa".repeat(32));
  return { key: a.key, sign: a.sign };
}

async function rig() {
  const repo = openRepo({ backend: new MemoryBackend() });
  const composite = new CompositeStore();
  const canon = new AutomergeDocStore(await repo.create(emptyLarDoc()), CANON);
  const working = new AutomergeDocStore(await repo.create(emptyLarDoc()), WORKING);
  composite.addLayer({ bagId: CANON, store: canon, writable: true, defaultWritable: false });
  composite.addLayer({ bagId: WORKING, store: working, writable: true, defaultWritable: true });
  // A live document that still names the bag says older words: every offer reads against git's canon, never against it.
  await canon.put({ tiddler: { title: T, text: "an older copy says" } }, hand);
  const floor = floorBagOfTiddlers("lararium", { [T]: { tiddler: { title: T, text: "canon says" } } });
  const base = carrierHashOf(floor.read(T)!.tiddler as Record<string, unknown>);
  await working.put({ tiddler: { title: T, text: "the engineer says" }, meta: { [OVERRIDE_BASE_META]: base } }, hand);
  await working.put({ tiddler: { title: "lar:///ha.ka.ba/bags/daemon/cap/x", text: "k" } }, hand);
  const boardHandle = await repo.create<LarDoc>(emptyLarDoc());
  const opts = (reach: KahuReachSource | undefined, face: OfferSigner | null, shore: string | null = NEXUS): CanonOfferVerbOptions => ({
    composite, tw5, canon: offerCanonOf({ composite, tw5, floorCanon: (bag) => (bag === CANON ? floor : null) }), ...(reach ? { kahuReach: reach } : {}),
    nexus: async () => shore,
    board: async () => ({ doc: () => boardHandle.doc(), change: (fn) => { boardHandle.change(fn); } }),
    signer: () => (face ? async () => face : null),
  });
  return { repo, composite, canon, working, opts };
}

const reasonOf = async (go: () => Promise<unknown>): Promise<string | null> => {
  try { await go(); return null; } catch (e) { return isVerbRefusal(e) ? e.reason : `(${e instanceof Error ? e.message : String(e)})`; }
};

describe("the offer verbs", () => {
  test("a page the herm does not hold refuses, naming each layer the offer read", async () => {
    const r = await rig();
    const out = await makeOfferMakeReactor(r.opts(undefined, await atom(7)))({ bag: "lararium", titles: ["lar:///ha.ka.ba/lares/docs/pono/elsewhere"] }, ctxOf(r.composite));
    expect(out).toMatchObject({ ok: false, refusal: "offer-not-in-source" });
    expect(String((out as { why?: unknown }).why)).toContain(`${WORKING} holds no live record of "lar:///ha.ka.ba/lares/docs/pono/elsewhere"`);
  });

  test("a private page offers no local writer names", async () => {
    const r = await rig();
    try {
      const bag = "lar:///ha.ka.ba/wikis/herm/personal";
      const personal = new AutomergeDocStore(await r.repo.create(emptyLarDoc()), bag);
      r.composite.addLayer({ bagId: bag, store: personal, writable: true });
      await personal.put({ tiddler: { title: T, text: "private words", creator: "mara", modifier: "steward" } }, hand);
      const signer = await atom(41);
      const made = await makeOfferMakeReactor(r.opts(undefined, signer))({ bag: "lararium", titles: [T] }, ctxOf(r.composite));
      const shown = await makeOfferShowReactor(r.opts(undefined, signer))({ cid: made["cid"] }, ctxOf(r.composite));
      const fields = (shown["diffs"] as Array<{ fields: Array<{ field: string }> }>)[0]!.fields.map((field) => field.field);
      expect(fields).not.toContain("creator");
      expect(fields).not.toContain("modifier");
    } finally { await r.repo.shutdown(); }
  });
  test("RED: an unadmitted face offers, the list and show read it, and canon stays unmoved", async () => {
    const r = await rig();
    try {
      const h1 = await atom(41);
      const canonHeads = r.canon.headsNow();
      const made = await makeOfferMakeReactor(r.opts(await strangerHand("joined-without-admission"), h1))({ bag: "lararium", titles: [T] }, ctxOf(r.composite));
      expect(made).toMatchObject({ ok: true, landed: true, nexus: NEXUS });
      expect(r.canon.headsNow()).toEqual(canonHeads);
      const cid = String(made["cid"]);
      const listed = await makeOfferListReactor(r.opts(undefined, h1))({ bag: "lararium" }, ctxOf(r.composite));
      expect(listed).toMatchObject({ source: "nexus-offer-table", grain: "list", count: 1, next: null });
      expect(String(listed["has"])).toMatch(/^<<~ has /);
      expect((listed["offers"] as Array<{ cid: string; records: Array<{ freshness: string }> }>)[0]).toMatchObject({ cid, records: [{ freshness: "base-holds" }] });
      const shown = await makeOfferShowReactor(r.opts(undefined, h1))({ cid }, ctxOf(r.composite));
      expect(shown).toMatchObject({ source: "nexus-offer-table", grain: "item", carried: false });
      expect(shown["nextOperation"]).toBeUndefined();
      expect(String(shown["has"])).toMatch(/^<<~ has /);
      expect(await makeOfferShowReactor(r.opts(undefined, h1))({ cid: "f".repeat(64) }, ctxOf(r.composite))).toMatchObject({ ok: false, refusal: "offer-unknown" });
      expect(shown["diffs"]).toEqual([{ title: T, fields: [{ field: "text", canon: "canon says", offered: "the engineer says" }] }]);

      expect(r.canon.headsNow()).toEqual(canonHeads);
    } finally { await r.repo.shutdown(); }
  });

  test("a page named by its herm address offers the page the herm's layer holds", async () => {
    const r = await rig();
    try {
      const made = await makeOfferMakeReactor(r.opts(undefined, await atom(41)))({ bag: "lararium", titles: [T.replace("lar:///", "lar://herm/")] }, ctxOf(r.composite));
      expect(made).toMatchObject({ ok: true, landed: true, records: [{ title: T }] });
    } finally { await r.repo.shutdown(); }
  });

  test("RED: a cap/** title refuses as data; a faceless floor refuses waking-floor", async () => {
    const r = await rig();
    try {
      const out = await makeOfferMakeReactor(r.opts(undefined, await atom(41)))({ bag: "lararium", titles: ["lar:///ha.ka.ba/bags/daemon/cap/x"] }, ctxOf(r.composite));
      expect(out).toMatchObject({ ok: false, refusal: "offer-withheld-title" });
      expect(await reasonOf(() => makeOfferMakeReactor(r.opts(undefined, null))({ bag: "lararium", titles: [T] }, ctxOf(r.composite)))).toBe("waking-floor");
    } finally { await r.repo.shutdown(); }
  });

  test("RED: node (the charter names the Nexus) and browser (the page names it) reach one decision through the one reactor", async () => {
    const decide = async (host: "node" | "browser") => {
      const r = await rig();
      try {
        const shore = host === "node" ? NEXUS : null;
        const named = host === "browser" ? { nexus: NEXUS } : {};
        const made = await makeOfferMakeReactor(r.opts(undefined, await atom(41), shore))({ bag: "lararium", titles: [T], ...named }, ctxOf(r.composite));
        const shown = await makeOfferShowReactor(r.opts(undefined, await atom(41), shore))({ cid: made["cid"], ...named }, ctxOf(r.composite));
        return { made, shown, text: (await r.canon.get(T))?.tiddler.text };
      } finally { await r.repo.shutdown(); }
    };
    expect(await decide("browser")).toEqual(await decide("node"));
    // CONTROL: a page naming a Nexus other than the charter's refuses by name; naming none where no charter stands refuses too.
    const r = await rig();
    try {
      expect(await makeOfferMakeReactor(r.opts(undefined, await atom(41)))({ bag: "lararium", titles: [T], nexus: "nexus-other" }, ctxOf(r.composite))).toMatchObject({ ok: false, refusal: "offer-foreign-nexus" });
      expect(await makeOfferMakeReactor(r.opts(undefined, await atom(41), null))({ bag: "lararium", titles: [T] }, ctxOf(r.composite))).toMatchObject({ ok: false, refusal: "offer-no-nexus" });
    } finally { await r.repo.shutdown(); }
  });
});
