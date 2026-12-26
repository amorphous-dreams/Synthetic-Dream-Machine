/**
 * visited-wiki-seated — THE SEATED PATH OF A NAMED-WIKI VISIT (`lar://B@notes/x`), over real parts.
 *
 * Which layer the face stands in reads elsewhere (`layer-standing.test.ts`); here a real Repo holds it.
 *
 *   V1  the vessel's map names the layer, and its words come back.
 *   V2  a document the map leaves out refuses `cross-face-wiki-unreached` at once: the find is never reached, and no clock decides.
 *   V3  a door that cannot ask the map refuses the same way.
 */
import { describe, expect, it, vi } from "vitest";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { ownLayerUrl } from "./own-layer.js";
import { openVisitedWorkingLayer } from "../src/visited-wiki.js";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";

const WORDS = "B-NOTES-WORDS-ONLY-A-SEATED-FACE-READS";
const TITLE = "lar:///ha.ka.ba/probe/visits.read-named.wikis";
/** The vessel's own books: a document stands in them once the island's notice names it. */
function vesselMap() {
  const named = new Set<string>();
  return { named, rests: async (url: string) => named.has(url) };
}

describe("a seated B's notes working layer opens through the vessel's map", () => {
  it("V1 — the map names the layer the face stands in, and its words come back", async () => {
    // The layer, with B's words in it, rests in a real Repo.
    const repo = openRepo({ backend: new MemoryBackend() });
    const url = ownLayerUrl("notes");
    const layer = await materializeSharedLarDoc(repo, url as never, "board:working-layer");
    await layer.change((d) => { (d.tiddlers as Record<string, unknown>)[TITLE] = storedLarRecord(TITLE, { text: WORDS }, "test"); });

    const vessel = vesselMap();
    vessel.named.add(url);
    const open = vi.fn(async (u: string) => repo.find<LarDoc>(u as never));
    const handle = await openVisitedWorkingLayer({
      handleIndex: 1, slug: "notes", url, announce: () => {}, rests: vessel.rests, open,
    });
    expect(open).toHaveBeenCalledTimes(1);
    expect(tiddlerText((handle.doc() as LarDoc).tiddlers[TITLE] as never)).toBe(WORDS);
  });

  it("V2 — a document the map leaves out refuses cross-face-wiki-unreached at once; the find is never reached", async () => {
    const vessel = vesselMap();
    const open = vi.fn(async () => { await new Promise(() => {}); return {} as never; });   // a find nothing answers
    const refused = await openVisitedWorkingLayer({
      handleIndex: 1, slug: "notes", url: ownLayerUrl("notes"), announce: () => {} /* the vessel names nothing */, rests: vessel.rests, open,
    }).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
    expect(refused?.reason).toBe("cross-face-wiki-unreached");
    expect(refused?.message).toContain("saying nothing of what the face holds a seat in");
    expect(open).not.toHaveBeenCalled();
  });

  it("V3 — a home that cannot answer refuses the same way, and names that", async () => {
    const broken = await openVisitedWorkingLayer({ handleIndex: 1, slug: "notes", url: ownLayerUrl("notes"), announce: () => {}, rests: async () => { throw new Error("vessel-unreached"); }, open: async () => ({}) }).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
    expect(broken?.reason).toBe("cross-face-wiki-unreached");
    expect(broken?.message).toContain("vessel-unreached");
  });
});
