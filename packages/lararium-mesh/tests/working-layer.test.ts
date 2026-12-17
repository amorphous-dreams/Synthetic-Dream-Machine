/**
 * working layer — a shared wiki's working layer, kept by a private cabal of one human's faces (cabal-realm#/the-working-layer).
 *
 * The floor half, no Keyhive: the address, the ledger entries, the refusals, the admit filter, the recipe's order, and the wire
 * guard's decider over two real automerge-repo replicas. The Keyhive half (found, stand, admit, remove) stands in
 * `packages/lararium-keyhive/tests/working-layer-realm.test.ts`.
 *
 * W1 (red 4) the working layer address stays unmoved: the realm id and the slug alone derive it (NFC), no member reads in.
 * W2 (red 5) a daemon slug refuses a share: the shareable gate, the share entry's title, and a hand-edited share file.
 * W3 (red 9) one wiki registered under two realms refuses: the note refuses, and a merged ledger holding two reads none.
 * W5 every wiki's recipe reads canon -> working (the realm working layer) -> personal -> draft -> temp; the working slot writes.
 * W6 (red 1) an outsider syncs zero bytes of the working layer; a member face's device syncs it.
 * W7 (red 2) offline edits from two member faces converge: two replicas materialize the one address, each writes apart, merge.
 * W8 (red 8) personal content never syncs to another member face: a face's personal document crosses to its own devices alone,
 *    while the working layer crosses to every member face.
 * W9 seat notes: the vessel's own hand notes each seat, drops it at a revoke, and a replay writes nothing new.
 * Red 6 (tree-clean) rides `tools/tree-clean-witness.sh`: nothing here names a path, so no write reaches the tracked tree.
 */
import { describe, test, expect } from "vitest";
import * as A from "@automerge/automerge";
import { Repo, interpretAsDocumentId, type AutomergeUrl, type PeerId } from "@automerge/automerge-repo";
import { MessageChannelNetworkAdapter } from "@automerge/automerge-repo-network-messagechannel";
import {
  isFacePrivateSlug, ledgerWorkingLayerRealms, ledgerWorkingLayers, noteWorkingLayer, realmWorkingLayerDocUrl, noteWorkingLayerSeat, dropWorkingLayerSeat,
  workingLayerSeats, workingLayerSeatHolds, workingLayerDocumentSeatHolds, requireWorkingLayerShareable, workingLayerDecider, workingLayerDocIds, WorkingLayerRefusal,
} from "../src/working-layer.js";
import { realmVouchBoardDocUrl, materializeSharedLarDoc, deterministicDocUrl } from "../src/deterministic-doc.js";
import { parseShareFile, shareEntryOf, shareEntryTitle, ShareConfigRefusal, serializeShareFile } from "../src/share-config.js";
import { defaultWritableSlot, expandRecipe, wikiSlotUri, wikiBagUri, FLOOR_BAG, LIBRARY_BAG } from "../src/wiki-recipe.js";
import { protectedDocGuard } from "../src/protected-doc-guard.js";
import { shareConfigOf } from "../src/federation-gate.js";
import { storedLarRecord } from "../src/stored-record.js";
import { type LarDoc } from "../src/base-doc.js";

const REALM = "a".repeat(64);
const OTHER = "b".repeat(64);
const blank = (): LarDoc => ({ tiddlers: {} }) as LarDoc;
/** The personal set as the TW5 operator spells it (`isPersonalTitle`): handed in, as the vessel hands it. */

describe("W1 — the working layer address never moves", () => {
  test("the realm id and the slug alone derive it, a sibling of the realm's vouch board", () => {
    const url = realmWorkingLayerDocUrl(REALM, "notes");
    expect(url).toBe(realmWorkingLayerDocUrl(REALM.toUpperCase(), "notes"));
    expect(url).not.toBe(realmWorkingLayerDocUrl(OTHER, "notes"));
    expect(url).not.toBe(realmWorkingLayerDocUrl(REALM, "notes-2"));
    expect(url).not.toBe(realmVouchBoardDocUrl(REALM));
    // NFC: a composed and a decomposed spelling of one slug name one working layer.
    expect(realmWorkingLayerDocUrl(REALM, "café")).toBe(realmWorkingLayerDocUrl(REALM, "café"));
  });
  test("the ledger's binding names the same address, so every reader derives one document", () => {
    const ledger = blank();
    noteWorkingLayer(ledger, REALM, "notes");
    expect(ledgerWorkingLayers(ledger)).toEqual([{ slug: "notes", realmId: REALM, docUrl: realmWorkingLayerDocUrl(REALM, "notes") }]);
    expect(workingLayerDocIds(ledger).get(String(interpretAsDocumentId(realmWorkingLayerDocUrl(REALM, "notes"))))).toBe(REALM);
  });
});

describe("W2 — the daemon wiki holds one face's memory and never shares", () => {
  test("the shareable gate refuses the daemon slug and each face's daemon folder by name", () => {
    for (const slug of ["daemon", "daemon-0b0e2c1a-1111-4222-8333-944445555666"]) {
      expect(isFacePrivateSlug(slug)).toBe(true);
      expect(() => requireWorkingLayerShareable({ slug })).toThrow(WorkingLayerRefusal);
      try { requireWorkingLayerShareable({ slug }); } catch (e) { expect((e as WorkingLayerRefusal).reason).toBe("working-layer-face-private"); }
    }
    expect(() => requireWorkingLayerShareable({ slug: "notes" })).not.toThrow();
  });
  test("the share entry refuses at its title, reads as no entry, and a hand-edited share file refuses it", () => {
    try { shareEntryTitle("daemon"); expect.unreachable(); } catch (e) { expect((e as ShareConfigRefusal).reason).toBe("share-face-private"); }
    expect(shareEntryOf({ title: "$:/config/lares/share/daemon", kind: "wiki", read: "*", write: "*" })).toBeNull();
    const file = "title: $:/config/lares/share/daemon\nkind: wiki\nread: *\nwrite: *\ntype: text/vnd.tiddlywiki\n\n";
    try { parseShareFile(file); expect.unreachable(); } catch (e) { expect((e as ShareConfigRefusal).reason).toBe("share-face-private"); }
  });
  test("a sourced slug's share lands and takes no workspace (its one folder rests beside its source); a workspace name and an owner round-trip through the file", () => {
    expect(() => requireWorkingLayerShareable({ slug: "sdm", checkoutSourced: true }), "one human's faces share a sourced wiki's working layer").not.toThrow();
    try { requireWorkingLayerShareable({ slug: "sdm", checkoutSourced: true, workspace: "field-notes" }); expect.unreachable(); } catch (e) { expect((e as WorkingLayerRefusal).reason).toBe("working-layer-checkout-sourced"); }
    const owned = serializeShareFile([{ slug: "lares", kind: "wiki", read: "referee", write: "engineer", owner: "steward" }]);
    expect(parseShareFile(owned)[0]!.owner, "the vessel-private entry keeps its owner by pet-name").toBe("steward");
    expect(parseShareFile(serializeShareFile([{ slug: "lares", kind: "wiki", read: "*", write: "" }]))[0]!.owner).toBeUndefined();
    const text = serializeShareFile([{ slug: "notes", kind: "wiki", read: "*", write: "*", workspace: "field-notes" }]);
    expect(parseShareFile(text)[0]!.workspace).toBe("field-notes");
    try { requireWorkingLayerShareable({ slug: "notes", workspace: "../escape" }); expect.unreachable(); } catch (e) { expect((e as WorkingLayerRefusal).reason).toBe("working-layer-workspace-malformed"); }
  });
});

describe("W3 — the ledger binds a slug once per realm, and names every realm a face of the vessel stood", () => {
  test("the same binding again writes nothing; a second realm for the slug notes beside the first", () => {
    const ledger = blank();
    noteWorkingLayer(ledger, REALM, "notes");
    noteWorkingLayer(ledger, REALM, "notes");   // the same binding again writes nothing
    expect(ledgerWorkingLayers(ledger)).toHaveLength(1);
    noteWorkingLayer(ledger, OTHER, "notes");   // another face of the vessel stood the wiki as its own private cabal
    expect(ledgerWorkingLayerRealms(ledger, "notes")).toEqual([OTHER, REALM].sort());
    expect(ledgerWorkingLayerRealms(ledger, "elsewhere")).toEqual([]);
  });
  test("two replicas that each noted a realm merge to both entries, each at its own address", () => {
    const a = blank(), b = blank();
    noteWorkingLayer(a, REALM, "notes");
    noteWorkingLayer(b, OTHER, "notes");
    const merged = { tiddlers: { ...a.tiddlers, ...b.tiddlers } } as LarDoc;
    expect(ledgerWorkingLayers(merged).map((w) => w.docUrl).sort()).toEqual([realmWorkingLayerDocUrl(REALM, "notes"), realmWorkingLayerDocUrl(OTHER, "notes")].sort());
  });
  test("a malformed realm id refuses by name", () => {
    expect(() => noteWorkingLayer(blank(), "not-a-realm", "notes")).toThrow(/working-layer-realm-malformed/);
  });

});

describe("W5 — one recipe for every wiki: the working slot holds the realm working layer", () => {
  test("canon -> working -> personal -> draft -> temp, the working slot the one default writable", () => {
    expect(expandRecipe({ wikiSlug: "notes" })).toEqual([
      wikiSlotUri("notes", "temp"), wikiSlotUri("notes", "draft"), wikiSlotUri("notes", "personal"),
      wikiSlotUri("notes", "working"), wikiBagUri("notes"), LIBRARY_BAG, FLOOR_BAG,
    ]);
    expect(defaultWritableSlot("notes")).toBe(wikiSlotUri("notes", "working"));
  });
});

describe("W9 — the vessel's seat notes", () => {
  test("revoking a wiki seat withholds that wiki even when another seat remains", async () => {
    const ledger = blank();
    noteWorkingLayer(ledger, REALM, "notes");
    noteWorkingLayer(ledger, REALM, "other");
    noteWorkingLayerSeat(ledger, REALM, "notes", "face-a", "agent-a");
    noteWorkingLayerSeat(ledger, REALM, "other", "face-a", "agent-a");
    dropWorkingLayerSeat(ledger, REALM, "notes", "face-a");
    const id = String(interpretAsDocumentId(realmWorkingLayerDocUrl(REALM, "notes")));
    const decide = workingLayerDecider({
      realmOfDoc: (doc) => workingLayerDocIds(ledger).get(doc),
      faceOfPeer: () => "face-a",
      holds: (realm, face, documentId) => workingLayerDocumentSeatHolds(ledger, realm, documentId, face),
    });
    expect(await decide("device-a", id)).toBe(false);
  });
  test("a seat notes once, a replay writes nothing, a revoke drops it", () => {
    const ledger = blank();
    noteWorkingLayer(ledger, REALM, "notes");
    noteWorkingLayerSeat(ledger, REALM, "notes", "face-a", "0xagent-a");
    const before = JSON.stringify(ledger);
    noteWorkingLayerSeat(ledger, REALM, "notes", "face-a", "0xagent-a");
    expect(JSON.stringify(ledger), "a replay lands nothing new").toBe(before);
    expect([...workingLayerSeats(ledger, REALM, "notes")]).toEqual([["face-a", "0xagent-a"]]);
    expect(workingLayerSeatHolds(ledger, REALM, "face-a")).toBe(true);
    dropWorkingLayerSeat(ledger, REALM, "notes", "face-a");
    expect(workingLayerSeatHolds(ledger, REALM, "face-a")).toBe(false);
    expect(ledgerWorkingLayers(ledger), "the seat entries never read as working layer entries").toHaveLength(1);
  });
});

const settle = async <T,>(p: Promise<T>, ms: number): Promise<"ready" | "unavailable" | "timeout"> =>
  Promise.race([
    p.then(() => "ready" as const, () => "unavailable" as const),
    new Promise<"timeout">((r) => setTimeout(() => r("timeout"), ms)),
  ]);

/** The hearth holds the working layer; one peer (a device of `face`) asks for it through the one guard's `realm-working-layer` class. */
async function peerReach(face: string | null, members: readonly string[]): Promise<{ reached: string; bytes: number }> {
  const ledger = blank();
  noteWorkingLayer(ledger, REALM, "notes");
  const ids = new Map<string, "realm-working-layer">([...workingLayerDocIds(ledger).keys()].map((id) => [id, "realm-working-layer"]));
  const guard = protectedDocGuard({
    ids: () => ids,
    decide: {
      "realm-working-layer": workingLayerDecider({
        realmOfDoc: (id) => workingLayerDocIds(ledger).get(id),
        faceOfPeer: () => face,
        holds: (_realm, f) => members.includes(f),
      }),
    },
  });
  const hearth = new Repo({
    network: [], peerId: "hearth" as PeerId,
    shareConfig: shareConfigOf(async (peerId, documentId) => documentId !== undefined && !(await guard.withholds(String(peerId), String(documentId)))),
  });
  const url = realmWorkingLayerDocUrl(REALM, "notes");
  const bench = await materializeSharedLarDoc(hearth, url, "board:working-layer");
  bench.change((d) => { d.tiddlers["Notes"] = storedLarRecord("Notes", { text: "shared among the faces" }, "workingLayer"); });
  const { port1, port2 } = new MessageChannel();
  hearth.networkSubsystem.addNetworkAdapter(new MessageChannelNetworkAdapter(port1));
  const other = new Repo({ network: [new MessageChannelNetworkAdapter(port2)], peerId: "device" as PeerId });
  try {
    await Promise.all([hearth.networkSubsystem.whenReady(), other.networkSubsystem.whenReady()]);
    const reached = await settle(other.find<LarDoc>(url as AutomergeUrl).then((h) => h.doc()), 3_000);
    let bytes = 0;
    if (reached === "ready") bytes = A.save((await other.find<LarDoc>(url as AutomergeUrl)).doc() as A.Doc<LarDoc>).byteLength;
    return { reached, bytes };
  } finally {
    port1.close(); port2.close();
    await Promise.allSettled([hearth.shutdown(), other.shutdown()]);
  }
}

describe("W6 — an outsider syncs zero bytes", () => {
  test("a device of a face outside the realm reaches nothing of the working layer", async () => {
    const r = await peerReach("face-stranger", ["face-a", "face-b"]);
    expect(r.reached).not.toBe("ready");
    expect(r.bytes).toBe(0);
  });
  test("a peer that proved no face reaches nothing", async () => {
    const r = await peerReach(null, ["face-a"]);
    expect(r.reached).not.toBe("ready");
  });
  test("CONTROL — a device of a member face syncs the working layer", async () => {
    const r = await peerReach("face-b", ["face-a", "face-b"]);
    expect(r.reached).toBe("ready");
    expect(r.bytes).toBeGreaterThan(0);
  });
});

describe("W7 — offline edits from two member faces converge", () => {
  test("two replicas materialize the one address, write apart, and merge to both edits", async () => {
    const url = realmWorkingLayerDocUrl(REALM, "notes");
    const a = new Repo({ network: [], peerId: "face-a" as PeerId });
    const b = new Repo({ network: [], peerId: "face-b" as PeerId });
    try {
      const ha = await materializeSharedLarDoc(a, url, "board:working-layer");
      const hb = await materializeSharedLarDoc(b, url, "board:working-layer");
      ha.change((d) => { d.tiddlers["From A"] = storedLarRecord("From A", { text: "engineer" }, "workingLayer"); });
      hb.change((d) => { d.tiddlers["From B"] = storedLarRecord("From B", { text: "referee" }, "workingLayer"); });
      const merged = A.merge(A.clone(ha.doc() as A.Doc<LarDoc>), hb.doc() as A.Doc<LarDoc>);
      expect(Object.keys(merged.tiddlers).sort()).toEqual(["From A", "From B"]);
      // The other way round reads the same: the merge commutes.
      const back = A.merge(A.clone(hb.doc() as A.Doc<LarDoc>), ha.doc() as A.Doc<LarDoc>);
      expect(A.getHeads(back).sort()).toEqual(A.getHeads(merged).sort());
    } finally {
      await Promise.allSettled([a.shutdown(), b.shutdown()]);
    }
  });
});

describe("W8 — personal content never syncs to another member face", () => {
  test("the one guard: the working layer crosses to every member face's device, a face's personal document to its own alone", async () => {
    const ledger = blank();
    noteWorkingLayer(ledger, REALM, "notes");
    const bench = String(interpretAsDocumentId(realmWorkingLayerDocUrl(REALM, "notes")));
    // Face A's personal document for the wiki: a vessel-private document its owning face alone reaches (lane `ralias`).
    const personalOfA = String(interpretAsDocumentId(deterministicDocUrl("personal-of-face-a")));
    const ownerOf = new Map([[personalOfA, "face-a"]]);
    const faceOfPeer = new Map([["device-of-a", "face-a"], ["device-of-b", "face-b"]]);
    const guard = protectedDocGuard({
      ids: () => new Map([[bench, "realm-working-layer" as const], [personalOfA, "vessel-private" as const]]),
      decide: {
        "realm-working-layer": workingLayerDecider({ realmOfDoc: (id) => workingLayerDocIds(ledger).get(id), faceOfPeer: (p) => faceOfPeer.get(p), holds: (_r, f) => f === "face-a" || f === "face-b" }),
        "vessel-private": (peerId, documentId) => ownerOf.get(documentId) === faceOfPeer.get(peerId),
      },
    });
    expect(await guard.withholds("device-of-b", bench), "the working layer reaches a member face").toBe(false);
    expect(await guard.withholds("device-of-b", personalOfA), "A's personal layer never reaches face B").toBe(true);
    expect(await guard.withholds("device-of-a", personalOfA), "A's own device carries A's personal").toBe(false);
    // The working layer's id map names the working layer alone: no personal document rides the realm's class.
    expect([...workingLayerDocIds(ledger).keys()]).toEqual([bench]);
  });
});

describe("W10 — a private cabal of one names its realm by its face and slug", () => {
  test("two devices of one face derive one realm; another face or slug derives another; NFC holds", async () => {
    const { privateCabalRealmId } = await import("../src/working-layer.js");
    const a = privateCabalRealmId("joshua-fontany", "notes");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(privateCabalRealmId("joshua-fontany", "notes")).toBe(a);
    expect(privateCabalRealmId("JOSHUA-FONTANY", "notes"), "the face reads case-free").toBe(a);
    expect(privateCabalRealmId("joshua-fontany-engineer", "notes")).not.toBe(a);
    expect(privateCabalRealmId("joshua-fontany", "notes-2")).not.toBe(a);
    expect(privateCabalRealmId("f", "café")).toBe(privateCabalRealmId("f", "café"));
    expect(() => privateCabalRealmId("", "notes")).toThrow(/working-layer-realm-malformed/);
  });
});
