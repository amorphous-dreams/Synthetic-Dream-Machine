/**
 * session-document-view.test — what a session's island may ask its own vessel for.
 *
 * The port vectors run a real island Repo over a real MessageChannel, served by the vessel's own backend under the view's
 * `reach`. A tap on the island's port reads every message that crosses toward it, so "no byte" gets counted on the port.
 */
import { afterEach, describe, expect, test } from "vitest";
import { getHeads } from "@automerge/automerge";
import { openRepo, type AutomergeUrl, type DocHandle, type Repo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { makeIslandRepo, serveIsland } from "../src/island-repo.js";
import {
  SessionDocumentView, SessionViewError, type DocumentFacet, type FacetLayer, type SessionDocumentFacets,
} from "../src/session-document-view.js";
import type { CapabilityProfile } from "../src/session-contract.js";

interface Doc { tiddlers: Record<string, string> }

// Content addresses, as this house spells them: a bare sha256, and one under its algorithm's tag.
const CID_CORE = "c0".repeat(32), CID_PLUGIN = `sha256:${"c1".repeat(32)}`;
const CID_BODY_A = "a0".repeat(32), CID_BODY_B = "b0".repeat(32), CID_NOBODY = "ee".repeat(32);

const ports: MessagePort[] = [];
afterEach(() => { for (const port of ports.splice(0)) port.close(); });

/** A vessel that holds two faces' planes, one wiki of face A, a library bag, the floor and the catalog. */
async function vessel() {
  const owner = openRepo({ backend: new MemoryBackend() });
  const make = (title: string): Promise<DocHandle<Doc>> => owner.create<Doc>({ tiddlers: { [title]: `${title} body` } });
  const planeA = await make("plane-a"), planeB = await make("plane-b"), workingA = await make("working-a"), draftA = await make("draft-a");
  const personalA = await make("personal-a"), canonA = await make("canon-a"), library = await make("library"), floor = await make("floor");
  const facet = (name: string, handle: DocHandle<Doc>, layer: FacetLayer): DocumentFacet => ({ name, document: handle.url, layer });
  const facetsA: SessionDocumentFacets = {
    documents: [
      facet("lar:///persona/a", planeA, "plane"), facet("lar:///wikis/a/working", workingA, "working"),
      facet("lar:///wikis/a/draft", draftA, "draft"), facet("lar:///wikis/a/personal", personalA, "personal"),
      facet("lar:///bags/a", canonA, "canon"), facet("lar:///bags/library", library, "library"),
      facet("lar:///bags/floor", floor, "floor"),
    ],
    content: [CID_CORE, CID_PLUGIN],
  };
  return { owner, planeA, planeB, workingA, draftA, personalA, canonA, library, floor, facetsA };
}

/** Serve one island under a view, as the pool does, and keep every message that crosses toward it. */
function mountIsland(v: Awaited<ReturnType<typeof vessel>>, profile: CapabilityProfile = "face") {
  const view = new SessionDocumentView({ profile, facets: v.facetsA });
  const { port1, port2 } = new MessageChannel(), crossed: string[] = [];
  ports.push(port1, port2);
  port2.addEventListener("message", (e) => { crossed.push(JSON.stringify((e as MessageEvent).data, (_k, x: unknown) => x instanceof Uint8Array ? Buffer.from(x).toString("latin1") : x)); });
  void view.whenClosed().then(serveIsland(v.owner, port1, view.reach));
  return { view, island: makeIslandRepo({ docsPort: port2 }), crossed };
}
const opens = (island: Repo, handle: DocHandle<Doc>): Promise<DocHandle<Doc>> => island.find<Doc>(handle.url as AutomergeUrl);

describe("an island asks its port for an arbitrary document", () => {
  test("its own facets read, and another face's plane crosses as no byte", async () => {
    const v = await vessel(), { island, crossed } = mountIsland(v);
    expect((await opens(island, v.planeA)).doc()!.tiddlers["plane-a"]).toBe("plane-a body");       // CONTROL: the tap below reads bodies
    expect(crossed.some((m) => m.includes("plane-a"))).toBe(true);
    await expect(opens(island, v.planeB)).rejects.toThrow();
    expect(crossed.some((m) => m.includes("plane-b"))).toBe(false);
  });

  test("a session makes no document", async () => {
    const v = await vessel(), { island } = mountIsland(v);
    await expect(island.create<Doc>({ tiddlers: {} }).then((made) => made.change((d) => { d.tiddlers["x"] = "y"; }))).rejects.toThrow();
  });

  test("a view that closes ends what its island had open", async () => {
    const v = await vessel(), { view, island } = mountIsland(v);
    const working = await opens(island, v.workingA);
    await v.workingA.change((d) => { d.tiddlers["before"] = "heard"; });
    await expect.poll(() => working.doc()!.tiddlers["before"]).toBe("heard");                       // CONTROL: the open document hears its owner
    view.close();
    await view.whenClosed();
    await v.workingA.change((d) => { d.tiddlers["after"] = "unheard"; });
    // Two islands take the same change in the same turn: once the standing one shows it, the closed one had its chance.
    const beside = await opens(mountIsland(v).island, v.workingA);
    await expect.poll(() => beside.doc()!.tiddlers["after"]).toBe("unheard");
    expect(working.doc()!.tiddlers["after"]).toBeUndefined();
    expect(view.fetch(v.workingA.url)).toEqual({ ok: false, refusal: "view-closed", verb: "fetch" });
  });
});

describe("writes land by the one table of profile against layer", () => {
  test("a write rests in the working layer, and a bag's refuses at the island with the owner's copy unmoved", async () => {
    const v = await vessel(), { island } = mountIsland(v);
    const write = async (handle: DocHandle<Doc>): Promise<unknown> => (await opens(island, handle)).change((d) => { d.tiddlers["edit"] = "written by the island"; });
    await write(v.workingA);
    await expect.poll(() => v.workingA.doc()!.tiddlers["edit"]).toBe("written by the island");
    for (const readOnly of [v.canonA, v.library, v.floor]) {
      const before = getHeads(readOnly.doc()!);
      await expect(write(readOnly)).rejects.toThrow();
      expect(getHeads(readOnly.doc()!)).toEqual(before);
    }
  });

  test("the table, read whole", async () => {
    const v = await vessel();
    const layers: Record<FacetLayer, DocHandle<Doc>> = {
      floor: v.floor, library: v.library, canon: v.canonA, working: v.workingA, personal: v.personalA, draft: v.draftA, plane: v.planeA,
    };
    const may = (profile: CapabilityProfile): FacetLayer[] => {
      const view = new SessionDocumentView({ profile, facets: v.facetsA });
      return (Object.keys(layers) as FacetLayer[]).filter((layer) => view.write(layers[layer].url).ok).sort();
    };
    expect(may("face")).toEqual(["draft", "personal", "plane", "working"]);
    expect(may("verb")).toEqual(["draft", "personal", "plane", "working"]);
    expect(may("ingest")).toEqual(["draft", "working"]);
    expect(may("seat")).toEqual(["working"]);
    // A document beyond the facets refuses as beyond the facets, whatever the profile.
    const view = new SessionDocumentView({ profile: "face", facets: v.facetsA });
    expect(view.write(v.planeB.url)).toEqual({ ok: false, refusal: "beyond-facets", verb: "write" });
  });
});

describe("catalog names and content addresses resolve from the facets alone", () => {
  test("a name beyond the facets refuses, and a supplied plane address grants nothing", async () => {
    const v = await vessel();
    const view = new SessionDocumentView({ profile: "face", facets: v.facetsA });
    expect(view.catalog("lar:///persona/a")).toEqual({ ok: true, documentUrl: v.planeA.url });
    expect(view.catalog("lar:///persona/b")).toEqual({ ok: false, refusal: "beyond-facets", verb: "catalog" });
    expect(view.catalog("lar:///wikis/b")).toEqual({ ok: false, refusal: "beyond-facets", verb: "catalog" });
    // The other face's plane address, supplied as a URL, a bare ID or a name, opens no gate.
    for (const supplied of [v.planeB.url, v.planeB.documentId, "lar:///persona/b", "", "automerge:not-an-address"]) {
      expect(view.fetch(supplied).ok).toBe(false);
      expect(view.write(supplied).ok).toBe(false);
    }
    expect(view.fetch(v.planeA.documentId)).toEqual({ ok: true });            // control: a bare ID of its own reads
  });

  test("content reads when the facets name it or a readable document references it", async () => {
    const v = await vessel();
    const references = new Map<string, string>([[v.workingA.documentId, CID_BODY_A], [v.planeB.documentId, CID_BODY_B]]);
    const asked: string[] = [];
    const view = new SessionDocumentView({
      profile: "face", facets: v.facetsA,
      referencesContent: (documentId, cid) => { asked.push(documentId); return references.get(documentId) === cid; },
    });
    expect(view.content(CID_CORE)).toEqual({ ok: true });
    expect(view.content(CID_PLUGIN)).toEqual({ ok: true });
    expect(view.content(CID_BODY_A)).toEqual({ ok: true });
    expect(view.content(CID_BODY_B)).toEqual({ ok: false, refusal: "beyond-facets", verb: "content" });
    expect(view.content(CID_NOBODY)).toEqual({ ok: false, refusal: "beyond-facets", verb: "content" });
    // A string that names no content address refuses before the owner's reader hears of it, whatever a
    // readable document claims to reference: a path, a separator, an empty name, a wrong length.
    const everything = new SessionDocumentView({ profile: "face", facets: v.facetsA, referencesContent: (_d, cid) => { asked.push(`!${cid}`); return true; } });
    for (const torn of ["../../identity/seed", "/etc/passwd", "", "c0", `${CID_CORE}/..`, `sha256:../${"c1".repeat(31)}`, ` ${CID_CORE}`]) {
      expect(everything.content(torn)).toEqual({ ok: false, refusal: "beyond-facets", verb: "content" });
    }
    expect(asked.filter((a) => a.startsWith("!"))).toEqual([]);
    expect(everything.content(CID_NOBODY)).toEqual({ ok: true });                        // control: a well-formed address reaches the reader
    // The owner's reader never got asked about a document beyond the facets.
    expect(asked).not.toContain(v.planeB.documentId);
    expect(asked).toContain(v.workingA.documentId);
    // With no reader, a content address opens only by the facets' own list.
    const bare = new SessionDocumentView({ profile: "face", facets: v.facetsA });
    expect(bare.content(CID_BODY_A).ok).toBe(false);
    expect(bare.content(CID_PLUGIN).ok).toBe(true);
  });

  test("facets that could answer two ways refuse at the open", async () => {
    const v = await vessel();
    const doc = (name: string, handle: DocHandle<Doc>, layer: FacetLayer): DocumentFacet => ({ name, document: handle.url, layer });
    const open = (documents: DocumentFacet[], profile: unknown = "face") =>
      new SessionDocumentView({ profile: profile as CapabilityProfile, facets: { documents, content: [] } });
    expect(() => open([doc("a", v.canonA, "canon"), doc("b", v.canonA, "working")])).toThrow("facet-layer-ambiguous");
    expect(() => open([doc("a", v.canonA, "canon"), doc("a", v.library, "canon")])).toThrow("facet-name-ambiguous");
    expect(() => open([{ name: "a", document: "not-an-address", layer: "canon" }])).toThrow(SessionViewError);
    expect(() => open([doc("a", v.canonA, "kernel" as FacetLayer)])).toThrow("facets-malformed");
    expect(() => open([], "root")).toThrow("profile-unknown");
    expect(open([doc("a", v.canonA, "canon"), doc("b", v.canonA, "canon")]).fetch(v.canonA.url).ok).toBe(true);   // control
  });
});
