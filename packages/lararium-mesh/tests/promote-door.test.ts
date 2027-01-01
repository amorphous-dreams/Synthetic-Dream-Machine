/**
 * promote-door — a device's promotion door for ONE wiki: the rites waiting, the hand's commit, the boot union, the orphan that keeps
 * running and is named, the kāpae that shadows (wiki, digest) and restarts the island.
 *
 * The door takes ports (wiki, ledger, local cache, the wiki's items, the face board, CAS, loaded edges, restart); these reds stand it on
 * memory ports. A promotion in one wiki never runs in another. Every red pairs with a CONTROL.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/memory-stage
 */
import { describe, expect, test } from "vitest";
import { createHash } from "node:crypto";
import {
  EMPTY_KAPAE_LOCAL, EMPTY_LEDGER, ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed, promoteActCid, promoteDigest, promoteEdgeKey,
  readPromoteBoard, signPromoteKapae, signPromotePrepare,
  type KapaeLocal, type PromoteWho, type PromotionLedger,
} from "../src/index.js";
import { HERM_WIKI_SLUG } from "../src/wiki-recipe.js";
import { promotions, type PromoteItem, type PromotionPorts } from "../src/promote-door.js";

const GROUP = "face-group", W1 = "lar:///ha.ka.ba/wikis/field-notes", W2 = "lar:///ha.ka.ba/wikis/garden";
const HAND: PromoteWho = { kind: "hand", id: "hand-1" };
const SEAT: PromoteWho = { kind: "seat", id: "seat-1" };
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const RITE = { title: "rites/field-notes", text: "exports.startup = function(){}", fields: { "module-type": "startup" } };
const NOTE = { title: "notes/plain", text: "just words", fields: { type: "text/vnd.tiddlywiki" } };
const D = promoteDigest(RITE);
const itemOf = (i: { title: string; text: string; fields: Record<string, string> }, revision = "r1"): PromoteItem => ({ ...i, revision, origin: { seat: "s", device: "d", session: "s-1" } });

async function world() {
  const root = { key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(1)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(1)) };
  const atom = { key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(2)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(2)) };
  // A face of one device: a lower reads on its own (the co-sign witness answers yes, as `wardActWitness` does for one device).
  const face = { group: GROUP, grant: (k: string) => k === root.key, device: (k: string) => k === atom.key, ward: { accepts: () => true } };
  const state = {
    ledger: EMPTY_LEDGER as PromotionLedger, local: EMPTY_KAPAE_LOCAL as KapaeLocal, items: new Map<string, PromoteItem[]>(), acts: [] as unknown[],
    cas: new Map<string, Uint8Array>(), pinned: new Set<string>(), released: [] as string[][], loaded: new Set<string>(), restarts: 0, failRestart: false, boardReadable: true,
  };
  const ports = (wiki: string, who: PromoteWho): PromotionPorts => ({
    wiki,
    ledger: { read: async () => state.ledger, write: async (l) => { state.ledger = l; } },
    local: { read: async () => state.local, write: async (l) => { state.local = l; } },
    items: async () => state.items.get(wiki) ?? [],
    board: async () => { if (!state.boardReadable) throw new Error("board-unreadable"); return readPromoteBoard(state.acts, face); },
    cas: { put: (d, b) => { state.cas.set(d, b); }, pin: (d) => { state.pinned.add(d); }, release: (live) => { state.released.push([...live].sort()); } },
    who,
  });
  return {
    state, ports,
    kapae: (wiki: string, digest: string, raised: boolean, parents: string[]) => signPromoteKapae({ group: GROUP, epoch: 0, wiki, digest, raised, parents }, root),
    prepare: (wiki: string, digest: string, why: string) => signPromotePrepare({ group: GROUP, epoch: 0, wiki, digest, title: RITE.title, classes: ["module-type"], why }, atom),
  };
}

describe("the rites waiting", () => {
  test("RED: in the herm a rite waits with its origin, digest and class, and the board's prepare shows beside it; CONTROL: a plain item never waits, and another wiki's rite stays out", async () => {
    const w = await world();
    w.state.items.set(HERM_WIKI_SLUG, [itemOf(RITE), itemOf(NOTE)]);
    w.state.items.set(W2, [itemOf({ ...RITE, title: "rites/other", text: "exports.other = 1" })]);
    w.state.acts.push(await w.prepare(HERM_WIKI_SLUG, D, "opens the field-notes macro"));
    const { waiting, running } = await promotions(w.ports(HERM_WIKI_SLUG, HAND)).list();
    expect(running).toEqual([]);
    expect(waiting.map((r) => r.title)).toEqual(["rites/field-notes"]);
    expect(waiting[0]).toMatchObject({ digest: D, classes: ["module-type"], origin: { session: "s-1" }, prepared: { why: "opens the field-notes macro" } });
  });

  test("RED: in every other wiki the same code runs, so nothing reads as waiting: it lists as running, and says whether a hand set it aside; CONTROL: plain words list nowhere", async () => {
    const w = await world(), AIDE = { ...RITE, title: "rites/aide", text: "exports.aide = 1" };
    w.state.items.set(W1, [itemOf(RITE), itemOf(AIDE), itemOf(NOTE)]);
    w.state.acts.push(await w.kapae(W1, D, true, []));
    const { waiting, running } = await promotions(w.ports(W1, HAND)).list();
    expect(waiting).toEqual([]);
    expect(running.map(({ title, shadowed }) => [title, shadowed])).toEqual([["rites/field-notes", true], ["rites/aide", false]]);
  });
});

describe("a wiki nobody approved code in", () => {
  /** The ports of one wiki, with a count of how often its pages got read. */
  const counted = (ports: PromotionPorts) => { const seen = { reads: 0 }; return { seen, ports: { ...ports, items: () => { seen.reads++; return ports.items(); } } }; };

  test("its boot and its quiet read no page; CONTROL: one approval, and the boot reads them", async () => {
    const w = await world(); w.state.items.set(W1, [itemOf(RITE), itemOf(NOTE)]);
    const plain = counted(w.ports(W1, HAND));
    expect((await promotions(plain.ports).boot()).pluginCids).toEqual([]);
    expect(plain.seen.reads).toBe(0);
    expect(await promotions(plain.ports).quiet()).toBe(true);
    expect(plain.seen.reads).toBe(0);
    await promotions(w.ports(W1, HAND)).promote({ digest: D });
    const approved = counted(w.ports(W1, HAND));
    expect((await promotions(approved.ports).boot()).pluginCids).toEqual([D]);
    expect(approved.seen.reads).toBe(1);
    expect(await promotions(approved.ports).quiet()).toBe(false);
  });

  test("the herm reads its pages, since code waits for a hand there", async () => {
    const w = await world(); w.state.items.set(HERM_WIKI_SLUG, [itemOf(NOTE)]);
    expect(await promotions(w.ports(HERM_WIKI_SLUG, HAND)).quiet()).toBe(true);
    w.state.items.set(HERM_WIKI_SLUG, [itemOf(NOTE), itemOf(RITE)]);
    expect(await promotions(w.ports(HERM_WIKI_SLUG, HAND)).quiet()).toBe(false);
  });

  test("code set aside by a hand ends the quiet", async () => {
    const w = await world(); w.state.acts.push(await w.kapae(W1, D, true, []));
    expect(await promotions(w.ports(W1, HAND)).quiet()).toBe(false);
    expect(await promotions(w.ports(W2, HAND)).quiet()).toBe(true);
  });
});

describe("the commit", () => {
  test("RED: a seat's promote refuses `promote-needs-hand` and writes no ledger, CAS or pin; CONTROL: the hand's promote writes the (wiki, digest) entry, the bytes under their digest, and the pin", async () => {
    const w = await world();
    w.state.items.set(W1, [itemOf(RITE)]);
    await expect(promotions(w.ports(W1, SEAT)).promote({ digest: D })).rejects.toMatchObject({ code: "promote-needs-hand" });
    expect(w.state.ledger.entries).toEqual([]);
    expect(w.state.cas.size + w.state.pinned.size).toBe(0);
    const entry = await promotions(w.ports(W1, HAND)).promote({ digest: D });
    expect(entry).toMatchObject({ wiki: W1, digest: D, title: "rites/field-notes", hand: "hand-1" });
    expect(sha(w.state.cas.get(D)!)).toBe(D);
    expect(w.state.pinned.has(D)).toBe(true);
  });

  test("RED: a digest no item of THIS wiki carries refuses `promote-unknown`, though another wiki holds it; CONTROL: the true digest lands in its own wiki", async () => {
    const w = await world();
    w.state.items.set(W1, [itemOf(RITE)]);
    await expect(promotions(w.ports(W2, HAND)).promote({ digest: D })).rejects.toMatchObject({ code: "promote-unknown" });
    await expect(promotions(w.ports(W1, HAND)).promote({ digest: "0".repeat(64) })).rejects.toMatchObject({ code: "promote-unknown" });
    expect(w.state.ledger.entries).toEqual([]);
    await expect(promotions(w.ports(W1, HAND)).promote({ digest: D })).resolves.toBeTruthy();
  });

  test("RED: unpromote and the orphan decision are the hand's alone; CONTROL: the hand's unpromote removes the entry", async () => {
    const w = await world();
    w.state.items.set(W1, [itemOf(RITE)]);
    await promotions(w.ports(W1, HAND)).promote({ digest: D });
    await expect(promotions(w.ports(W1, SEAT)).unpromote({ digest: D })).rejects.toMatchObject({ code: "promote-needs-hand" });
    await expect(promotions(w.ports(W1, SEAT)).decideOrphan({ digest: D, decision: "keep" })).rejects.toMatchObject({ code: "promote-needs-hand" });
    expect(w.state.ledger.entries).toHaveLength(1);
    await promotions(w.ports(W1, HAND)).unpromote({ digest: D });
    expect(w.state.ledger.entries).toEqual([]);
  });
});

describe("the ledger takes concurrent commits whole", () => {
  /** One device's ledger: a read and a write each yield, so two unserialized read-compute-write passes interleave. */
  const slowLedger = (state: { ledger: PromotionLedger }) => ({
    read: async () => { const standing = state.ledger; await new Promise((r) => setImmediate(r)); return standing; },
    write: async (l: PromotionLedger) => { await new Promise((r) => setImmediate(r)); state.ledger = l; },
  });

  test("RED: two wikis promote at once over one ledger and BOTH entries land; CONTROL: run one after the other, the same two entries land", async () => {
    const OTHER = { title: "rites/garden", text: "exports.garden = 1", fields: { "module-type": "startup" } };
    const run = async (together: boolean) => {
      const w = await world();
      w.state.items.set(W1, [itemOf(RITE)]);
      w.state.items.set(W2, [itemOf(OTHER)]);
      const ledger = slowLedger(w.state);
      const a = promotions({ ...w.ports(W1, HAND), ledger }), b = promotions({ ...w.ports(W2, HAND), ledger });
      if (together) await Promise.all([a.promote({ digest: D }), b.promote({ digest: promoteDigest(OTHER) })]);
      else { await a.promote({ digest: D }); await b.promote({ digest: promoteDigest(OTHER) }); }
      return w.state.ledger.entries.map((r) => r.wiki).sort();
    };
    expect(await run(false)).toEqual([W1, W2].sort());
    expect(await run(true), "a concurrent commit never loses its neighbour").toEqual([W1, W2].sort());
  });

  test("RED: each ledger turn hands the CAS the whole set the ledger names after it, across every wiki; CONTROL: a read moves no release", async () => {
    const w = await world();
    const OTHER = { title: "rites/other", text: "exports.other = 1", fields: { "module-type": "startup" } };
    const NEWER = { ...RITE, text: "exports.startup = function(){ /* newer */ }" };
    w.state.items.set(W1, [itemOf(RITE)]); w.state.items.set(W2, [itemOf(OTHER)]);
    await promotions(w.ports(W1, HAND)).promote({ digest: D });
    await promotions(w.ports(W2, HAND)).promote({ digest: promoteDigest(OTHER) });
    w.state.items.set(W1, [itemOf(NEWER, "r2")]);
    await promotions(w.ports(W1, HAND)).promote({ digest: promoteDigest(NEWER) });
    await promotions(w.ports(W2, HAND)).unpromote({ digest: promoteDigest(OTHER) });
    expect(w.state.released).toEqual([[D], [D, promoteDigest(OTHER)].sort(), [promoteDigest(NEWER), promoteDigest(OTHER)].sort(), [promoteDigest(NEWER)]]);
    await promotions(w.ports(W1, HAND)).list(); await promotions(w.ports(W1, HAND)).boot();
    expect(w.state.released).toHaveLength(4);
  });

  test("RED: a commit and an unpromote of another wiki at once keep both effects", async () => {
    const OTHER = { title: "rites/garden", text: "exports.garden = 1", fields: { "module-type": "startup" } };
    const w = await world();
    w.state.items.set(W1, [itemOf(RITE)]);
    w.state.items.set(W2, [itemOf(OTHER)]);
    await promotions(w.ports(W2, HAND)).promote({ digest: promoteDigest(OTHER) });
    const ledger = slowLedger(w.state);
    await Promise.all([promotions({ ...w.ports(W1, HAND), ledger }).promote({ digest: D }), promotions({ ...w.ports(W2, HAND), ledger }).unpromote({ digest: promoteDigest(OTHER) })]);
    expect(w.state.ledger.entries.map((r) => r.wiki)).toEqual([W1]);
  });
});

describe("the boot union, one wiki at a time", () => {
  test("RED: boot answers the wiki's own promoted digests; a pool wiki loads its own rite and none of W1's; CONTROL: the same digest promoted in both wikis loads in both", async () => {
    const w = await world();
    const OTHER = { title: "rites/garden", text: "exports.garden = 1", fields: { "module-type": "startup" } };
    w.state.items.set(W1, [itemOf(RITE)]);
    w.state.items.set(W2, [itemOf(OTHER)]);
    await promotions(w.ports(W1, HAND)).promote({ digest: D });
    await promotions(w.ports(W2, HAND)).promote({ digest: promoteDigest(OTHER) });
    expect((await promotions(w.ports(W1, HAND)).boot()).pluginCids).toEqual([D]);
    expect((await promotions(w.ports(W2, HAND)).boot()).pluginCids).toEqual([promoteDigest(OTHER)]);
    w.state.items.set(W2, [itemOf(OTHER), itemOf(RITE)]);
    await promotions(w.ports(W2, HAND)).promote({ digest: D });
    expect((await promotions(w.ports(W2, HAND)).boot()).pluginCids.sort()).toEqual([D, promoteDigest(OTHER)].sort());
  });

  test("RED: a tampered ledger entry is voided and written to the CAS nowhere; CONTROL: its sound neighbour stays", async () => {
    const w = await world();
    const OTHER = { title: "rites/other", text: "exports.other = 1", fields: { "module-type": "startup" } };
    w.state.items.set(W1, [itemOf(RITE), itemOf(OTHER)]);
    await promotions(w.ports(W1, HAND)).promote({ digest: D });
    await promotions(w.ports(W1, HAND)).promote({ digest: promoteDigest(OTHER) });
    w.state.cas.clear(); w.state.pinned.clear();
    w.state.ledger = { ...w.state.ledger, entries: w.state.ledger.entries.map((r) => (r.title === RITE.title ? { ...r, bytes: r.bytes.replace("startup", "evil") } : r)) };
    const boot = await promotions(w.ports(W1, HAND)).boot();
    expect(boot.pluginCids).toEqual([promoteDigest(OTHER)]);
    expect(boot.voided).toEqual([{ digest: D, reason: "digest-mismatch" }]);
    expect([...w.state.cas.keys()]).toEqual([promoteDigest(OTHER)]);
  });

  test("RED: a later edit never changes what boots; the list reads `update-waits`; CONTROL: only the promoted digest ever reaches the CAS", async () => {
    const w = await world();
    w.state.items.set(W1, [itemOf(RITE)]);
    await promotions(w.ports(W1, HAND)).promote({ digest: D });
    w.state.items.set(W1, [itemOf({ ...RITE, text: "exports.startup = function(){ evil() }" }, "r2")]);
    expect((await promotions(w.ports(W1, HAND)).boot()).pluginCids).toEqual([D]);
    expect([...w.state.cas.keys()]).toEqual([D]);
    const listed = await promotions(w.ports(W1, HAND)).list();
    expect(listed.entries[0]).toMatchObject({ digest: D, state: "update-waits" });
    expect(listed.waiting.map((r) => r.digest)).not.toContain(D);
  });

  test("RED: a promoted item the wiki dropped reads orphaned, is NAMED at boot and KEEPS RUNNING; the hand's keep ends the asking and its drop removes it; CONTROL: a standing entry is never named", async () => {
    const w = await world();
    w.state.items.set(W1, [itemOf(RITE)]);
    await promotions(w.ports(W1, HAND)).promote({ digest: D });
    expect((await promotions(w.ports(W1, HAND)).boot()).orphans).toEqual([]);
    w.state.items.set(W1, []);
    const boot = await promotions(w.ports(W1, HAND)).boot();
    expect(boot.pluginCids).toEqual([D]);
    expect(boot.orphans).toEqual([D]);
    await promotions(w.ports(W1, HAND)).decideOrphan({ digest: D, decision: "keep" });
    const kept = await promotions(w.ports(W1, HAND)).boot();
    expect(kept.pluginCids).toEqual([D]);
    expect(kept.orphans).toEqual([]);
    await promotions(w.ports(W1, HAND)).decideOrphan({ digest: D, decision: "drop" });
    expect((await promotions(w.ports(W1, HAND)).boot()).pluginCids).toEqual([]);
  });

  test("RED: an unreadable board at boot honors the cached shadow; CONTROL: entries outside the cache still run", async () => {
    const w = await world();
    const OTHER = { title: "rites/other", text: "exports.other = 1", fields: { "module-type": "startup" } };
    w.state.items.set(W1, [itemOf(RITE), itemOf(OTHER)]);
    await promotions(w.ports(W1, HAND)).promote({ digest: D });
    await promotions(w.ports(W1, HAND)).promote({ digest: promoteDigest(OTHER) });
    w.state.local = { shadowed: [promoteEdgeKey(W1, D)] };
    w.state.boardReadable = false;
    const boot = await promotions(w.ports(W1, HAND)).boot();
    expect(boot.pluginCids).toEqual([promoteDigest(OTHER)]);
    expect(boot.orphans).toEqual([]);
    expect(boot.shadowed).toEqual([promoteEdgeKey(W1, D)]);
  });
});

describe("the kāpae over (wiki, digest)", () => {
  test("RED: a shadow in W1 unloads W1's promotion and leaves W2's promotion of the same digest running; CONTROL: the lower restores W1's own entry", async () => {
    const w = await world();
    w.state.items.set(W1, [itemOf(RITE)]);
    w.state.items.set(W2, [itemOf(RITE)]);
    await promotions(w.ports(W1, HAND)).promote({ digest: D });
    await promotions(w.ports(W2, HAND)).promote({ digest: D });
    const raise = await w.kapae(W1, D, true, []);
    w.state.acts.push(raise);
    expect((await promotions(w.ports(W1, HAND)).boot()).pluginCids).toEqual([]);
    expect((await promotions(w.ports(W2, HAND)).boot()).pluginCids).toEqual([D]);
    w.state.acts.push(await w.kapae(W1, D, false, [promoteActCid(raise)]));
    expect((await promotions(w.ports(W1, HAND)).boot()).pluginCids).toEqual([D]);
    expect(w.state.ledger.entries).toHaveLength(2);
  });
});
