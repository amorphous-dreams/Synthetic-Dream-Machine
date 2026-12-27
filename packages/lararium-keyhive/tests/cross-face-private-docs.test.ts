/**
 * cross-face-private-docs — A LIT FACE RECEIVES VISITS (Sol H3): a cross-face view checks the DOCUMENT each binding resolves to,
 * against every document a private slot names on this island, so a label never carries a private document past it.
 *
 *   P1  RED: the deny set names every lit face's daemon draft document (the worn face's as mounted, each face's at the address its
 *       private name computes), and every personal or draft binding the daemon document records for any wiki. A lit face's own daemon
 *       PERSONAL layer stays out: one person's faces read each other's daemon pages
 *   P2  RED: working, canon and other binding kinds stay out of the set; a torn url names nothing
 *   P3  RED (Sol 407c H3): the kinds the resolver really writes: a binding entry and its mint entry, minted through
 *       `resolveOrMintBinding` itself for a personal and a draft slot, both land in the set, so the scan cannot drift
 *       from the entries production writes
 *   P4  RED (fail closed): what the deny set could not read stands by name (`unread`): a private entry whose url names no
 *       document, a lit face whose private name this island lacks, no daemon store
 */
import { describe, expect, it } from "vitest";
import { DRAFT_BINDINGS_PREFIX, PERSONAL_BINDINGS_PREFIX } from "@lararium/mesh/lar-uris";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { crossFacePrivateDocs } from "../src/face-engine-source.js";
import { resolveOrMintBinding } from "../src/resolve-binding.js";

const rec = (fields: Record<string, string>) => ({ tiddler: fields });

describe("a lit face receives visits: the documents a view refuses by identity", () => {
  const daemon = new Map<string, unknown>([
    ["b/personal", rec({ title: "b/personal", text: "automerge:garden-personal", kind: "personal-binding" })],
    ["b/draft-mint", rec({ title: "b/draft-mint", text: "automerge:garden-draft", kind: "binding-mint", "binding-kind": "draft-binding" })],
    ["b/working", rec({ title: "b/working", text: "automerge:garden-working", kind: "working-binding" })],
    ["b/torn", rec({ title: "b/torn", text: "not a url", kind: "personal-binding" })],
  ]);
  const deps = {
    faces: [{ handleIndex: 0, group: "group-0", relation: null }, { handleIndex: 1, group: "group-1", relation: null }],
    mounted: (slot: string) => (slot === wikiSlotUri("daemon", "personal") ? { documentId: "mounted-personal" } : slot === wikiSlotUri("daemon", "draft") ? { documentId: "mounted-draft" } : slot === wikiSlotUri("daemon", "working") ? { documentId: "mounted-working" } : null),
    layer: (face: number, kind: string) => `automerge:h${face}-${kind}`,
    daemon: { listVisible: async () => [...daemon.keys()], get: async (title: string) => (daemon.get(title) as never) ?? null },
  };

  it("P1 RED: every lit face's daemon draft document, and every private binding the daemon records", async () => {
    const { docs } = await crossFacePrivateDocs(deps as never);
    for (const id of ["mounted-draft", "h0-draft", "h1-draft", "garden-personal", "garden-draft"]) expect(docs.has(id), id).toBe(true);
  });

  it("P2 RED: each lit face's daemon personal and working layers, canon and other kinds stay out; a torn url names nothing", async () => {
    const { docs } = await crossFacePrivateDocs(deps as never);
    for (const id of ["mounted-personal", "h0-personal", "h1-personal", "mounted-working", "h1-working", "garden-working", "not a url"]) expect(docs.has(id), id).toBe(false);
  });

  it("P4 RED (fail closed): a private entry naming no document, a lit face whose private name this island lacks, and an absent daemon store each stand unread by name", async () => {
    const torn = await crossFacePrivateDocs(deps as never);
    expect(torn.unread, "the torn personal binding stands unread").toEqual(["b/torn names no document"]);
    const blind = await crossFacePrivateDocs({ ...deps, layer: () => null, daemon: null } as never);
    expect(blind.unread).toEqual(["face h0's daemon draft layer names no document", "face h1's daemon draft layer names no document", "the daemon document (each wiki's slot bindings)"]);
  });

  it("P3 RED: entries minted through resolveOrMintBinding itself, a binding entry and its mint entry for each private kind, all land", async () => {
    const records = new Map<string, LarTiddlerRecord>();
    const store = {
      get: async (title: string) => records.get(title) ?? null,
      put: async (record: LarTiddlerRecord) => { records.set(record.tiddler.title, record); },
      listVisible: async () => [...records.keys()],
    } as unknown as CompositeStore;
    let n = 0;
    const repo = { create: async () => { n++; return { url: `automerge:real-${n}`, documentId: `real-${n}` }; }, flush: async () => {} };
    const base = { repo, daemonStore: store, mintedByHex: "synthetic", recipeTrace: { wikiDocId: "wiki", libraryBagDocIds: [] } };
    const personal = await resolveOrMintBinding({ ...base, kind: "personal-binding", prefix: PERSONAL_BINDINGS_PREFIX, fingerprint: "a".repeat(64) });
    const draft = await resolveOrMintBinding({ ...base, kind: "draft-binding", prefix: DRAFT_BINDINGS_PREFIX, fingerprint: "b".repeat(64) });
    // Both entries each mint wrote: the binding entry keyed by fingerprint, and the mint entry beside it.
    expect([...records.values()].map((r) => r.tiddler["kind"]).sort()).toEqual(["binding-mint", "binding-mint", "draft-binding", "personal-binding"]);
    const { docs, unread } = await crossFacePrivateDocs({ faces: [], mounted: () => null, layer: () => null, daemon: store });
    expect(unread, "every private entry names its document").toEqual([]);
    expect(docs.has(personal.url.slice("automerge:".length)), "the personal binding's document").toBe(true);
    expect(docs.has(draft.url.slice("automerge:".length)), "the draft binding's document").toBe(true);
    // A mint entry alone (its binding entry not yet written) still names its document.
    for (const [title, record] of [...records]) if (record.tiddler["kind"] !== "binding-mint") records.delete(title);
    const minted = (await crossFacePrivateDocs({ faces: [], mounted: () => null, layer: () => null, daemon: store })).docs;
    expect([...minted].sort()).toEqual(["real-1", "real-2"]);
  });
});
