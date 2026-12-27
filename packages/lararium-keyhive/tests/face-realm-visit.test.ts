/**
 * face-realm-visit — ANOTHER FACE'S REALM IS A VISIT (lar:///ha.ka.ba/memory/forge/design/lit-faces; faces-are-one-human): the
 * address fold hands the REAL cross-face reactor (`crossFaceReactor`) the form it reads, `title=lar:///x target=h<N>`, so
 * `<realm>:lar:///x` asked from face A answers out of face B's own wiki and names B's face. The same title rests in both faces'
 * wikis; B's words come back and A's never do. The reactor's laws stand unchanged: B's draft layer refuses, a write refuses.
 */
import { describe, expect, it } from "vitest";
import { foldAddressParams, type FaceVisits } from "@lararium/mesh/address-fold";
import { islandBookOfRecords } from "@lararium/mesh/island";
import { foldedDoorArgs } from "@lararium/tw5";
import { crossFaceReactor } from "../src/face-lane.js";

const MOUNT = "a".repeat(64);
const TITLE = "lar:///ha.ka.ba/probe/face-realms.reach-their.daemon";
const WIKIS: Record<string, Record<string, string>> = { A: { [TITLE]: "FACE-A-WORDS" }, B: { [TITLE]: "FACE-B-WORDS" } };
const visits: FaceVisits = { self: 0, lit: { "ahi-nalu": 1 }, dark: ["quiet"] };
const fold = (params: Record<string, unknown>) => foldAddressParams(params, islandBookOfRecords([]), { faces: { mara: "default" }, visits });

/** The real cross-face reactor over two wikis: A's answers a read that names no target, B's answers a visit to h1. */
function reactorFor(verb: string) {
  const read = (wiki: "A" | "B", face: number) => async (args: Record<string, unknown>) => ({ face, text: WIKIS[wiki]![String(args["title"])] ?? null });
  return crossFaceReactor(verb, read("A", 0),
    (view) => read((view as unknown as { wiki: "A" | "B" }).wiki, 1),
    {
      mountedKey: () => MOUNT, mountedOrdinal: () => 0, lit: () => null,
      stands: (face) => face === 0 || face === 1,
      view: async (face) => (face === 1 ? { wiki: "B" } as never : null),
      readAs: () => async () => ({ ok: true, reason: "read" }),
    });
}
const ctx = { presenter: `0x${MOUNT}`, local: true, cap: async () => ({ ok: true, reason: "worn" }) } as never;

describe("a face's realm folds to the visit the cross-face reactor already answers", () => {
  it("RED: face A's own realm reads A's wiki; another lit face's realm reads B's own wiki, B's words come back naming B's face, and A's never answer", async () => {
    const own = fold({ title: `mara:${TITLE}` });
    expect(own.params).toMatchObject({ title: TITLE, recipe: "default" });
    expect(own.params?.["target"]).toBeUndefined();
    expect(await reactorFor("tiddler-get")(own.params!, ctx)).toMatchObject({ face: 0, text: "FACE-A-WORDS" });
    const visited = fold({ title: `ahi-nalu:${TITLE}` });
    expect(visited.params).toMatchObject({ title: TITLE, target: "h1" });
    expect(await reactorFor("tiddler-get")(visited.params!, ctx)).toEqual({ face: 1, text: "FACE-B-WORDS", worn: 0, visit: true });
    // A list from another face's wiki names the layers it never opened, so "none" never reads as the whole answer; a list at home names none.
    expect(await reactorFor("wiki-filter")(visited.params!, ctx)).toMatchObject({ visit: true, unsearched: ["draft", "temp"] });
    expect(await reactorFor("wiki-filter")(own.params!, ctx)).not.toHaveProperty("unsearched");
  });

  it("RED: a door verb run straight carries the address itself: a whole wiki and a record of another lit face each visit, a rename there refuses, and no `target` gets named", async () => {
    const wiki = { $tw: { wiki: { filterTiddlers: () => [], getTiddler: () => undefined } } } as never;
    const door = (verb: string) => {
      const ran: Array<Record<string, unknown>> = [];
      const answer = (face: number) => async (args: Readonly<Record<string, unknown>>) => { ran.push({ ...args }); return { face }; };
      const reactor = crossFaceReactor(verb, answer(0), () => answer(1), {
        mountedKey: () => MOUNT, mountedOrdinal: () => 0, lit: () => null, stands: () => true,
        view: async () => ({}) as never, wikiView: async () => ({}) as never, readAs: () => async () => ({ ok: true }),
        fold: (args, at, named) => foldedDoorArgs({ tw5: wiki, faceRealms: () => ({ mara: "default" }), visits: () => visits }, named, args, at),
      });
      return { reactor, ran };
    };
    const status = door("wiki-status");
    for (const title of ["lar://ahi-nalu@/", "ahi-nalu:lar:///"]) expect(await status.reactor({ title }, ctx), title).toMatchObject({ face: 1, worn: 0, visit: true });
    expect(await status.reactor({ title: "lar://ahi-nalu@notes/" }, ctx)).toMatchObject({ face: 1, visit: true, wiki: "notes" });
    expect(await status.reactor({ title: "lar://mara@/" }, ctx), "the worn face's own seat reads home").toEqual({ face: 0 });
    await expect(status.reactor({ title: "lar://quiet@/" }, ctx)).rejects.toMatchObject({ reason: "face-not-open" });
    await expect(status.reactor({ title: "lar://ahi-nalu@/", target: "h2" }, ctx)).rejects.toMatchObject({ reason: "address-target-crossed" });
    const render = door("wiki-render");
    expect(await render.reactor({ title: `ahi-nalu:${TITLE}` }, ctx)).toMatchObject({ face: 1, visit: true });
    expect(render.ran, "the view hears the title as its own wiki holds it").toEqual([{ title: TITLE }]);
    const rename = door("tiddler-rename");
    await expect(rename.reactor({ title: `ahi-nalu:${TITLE}`, to: `ahi-nalu:${TITLE}-two` }, ctx)).rejects.toMatchObject({ reason: "cross-face-write-refused" });
    expect(rename.ran).toEqual([]);
  });

  it("the reactor's laws stand: B's personal daemon layer answers and its draft refuses cross-face-private; a write refuses cross-face-write-refused", async () => {
    const visited = fold({ title: `ahi-nalu:${TITLE}`, bag: "lar:///ha.ka.ba/wikis/daemon/draft" });
    const kept = fold({ title: `ahi-nalu:${TITLE}`, bag: "lar:///ha.ka.ba/wikis/daemon/personal" });
    expect(await reactorFor("tiddler-get")(kept.params!, ctx)).toMatchObject({ face: 1, text: "FACE-B-WORDS" });
    await expect(reactorFor("tiddler-get")(visited.params!, ctx)).rejects.toMatchObject({ reason: "cross-face-private" });
    await expect(reactorFor("tiddler-put")(fold({ title: `ahi-nalu:${TITLE}` }).params!, ctx)).rejects.toMatchObject({ reason: "cross-face-write-refused" });
  });

  it("refusals by name: a dark face, a wiki inside B's realm, a crossed target; and a stranger stays unknown", () => {
    expect(fold({ title: `quiet:${TITLE}` }).refusal).toMatchObject({ reason: "face-not-open" });
    // A wiki word inside B's realm names B's named wiki: it folds to a visit of that wiki (the island decides seat and reach).
    expect(fold({ title: `ahi-nalu:lar://garden/${TITLE.slice("lar:///".length)}` }).params).toMatchObject({ title: TITLE, recipe: "garden", target: "h1" });
    expect(fold({ title: `ahi-nalu:lar://garden/${TITLE.slice("lar:///".length)}`, recipe: "notes" }).refusal).toMatchObject({ reason: "address-target-crossed" });
    expect(fold({ title: `ahi-nalu:${TITLE}`, target: "h2" }).refusal).toMatchObject({ reason: "address-target-crossed" });
    expect(fold({ title: `mara:${TITLE}`, target: "h1" }).refusal).toMatchObject({ reason: "address-target-crossed" });
    expect(fold({ title: `ahi-nalu:${TITLE}`, target: "h1" }).params).toMatchObject({ target: "h1" });
    expect(fold({ title: `nowhere:${TITLE}` }).refusal).toMatchObject({ reason: "address-owner-unknown" });
  });

  it("who@ names the seat: another lit face's seat with its default wiki visits, the worn face's own who folds away, a dark seat and a stranger refuse by name, and a named wiki stays a gap", async () => {
    const seat = fold({ title: `lar://ahi-nalu@default/${TITLE.slice("lar:///".length)}` });
    expect(seat.params).toMatchObject({ title: TITLE, target: "h1" });
    expect(await reactorFor("tiddler-get")(seat.params!, ctx)).toEqual({ face: 1, text: "FACE-B-WORDS", worn: 0, visit: true });
    const worn = foldAddressParams({ title: `lar://mara@default/${TITLE.slice("lar:///".length)}` }, islandBookOfRecords([{ title: "lar:///ha.ka.ba/lararium/islands/house/default", petname: "default", space: "default", owner: "house", slug: "default" }]), { faces: { mara: "default" }, visits });
    expect(worn.params?.["target"]).toBeUndefined();
    expect(worn.params).toMatchObject({ title: TITLE, recipe: "default" });
    expect(fold({ title: `lar://quiet@default/${TITLE.slice("lar:///".length)}` }).refusal).toMatchObject({ reason: "face-not-open" });
    expect(fold({ title: `lar://stranger@default/${TITLE.slice("lar:///".length)}` }).refusal).toMatchObject({ reason: "address-who-unknown" });
    // A seat beside a target naming another face refuses as crossed.
    expect(fold({ title: `lar://ahi-nalu@default/${TITLE.slice("lar:///".length)}`, target: "h2" }).refusal).toMatchObject({ reason: "address-target-crossed" });
    // Another lit face's NAMED wiki folds to a visit of that wiki, under that face's own seat.
    expect(fold({ title: `lar://ahi-nalu@notes/${TITLE.slice("lar:///".length)}` }).params).toMatchObject({ title: TITLE, recipe: "notes", target: "h1" });
  });

  it("B's named wiki: the same title in A's and B's notes wikis answers B's words alone; the place's own layer, B's private layers, a write, and B darkened mid-life each refuse by name", async () => {
    // The reactor over two NOTES wikis (A's routed read never answers a visit); B's engine of notes composes only where a face holds the layer.
    const NOTES: Record<string, Record<string, string>> = { A: { [TITLE]: "A-NOTES-WORDS" }, B: { [TITLE]: "B-NOTES-WORDS" } };
    let facesOwn = true, lit = true, opened = 0, closed = 0;
    const reach = (wiki: "A" | "B", face: number) => async (args: Record<string, unknown>) => ({ face, text: NOTES[wiki]![String(args["title"])] ?? null, recipe: args["recipe"] ?? null });
    const reactor = (verb: string) => crossFaceReactor(verb, reach("A", 0), (view) => reach((view as unknown as { wiki: "A" | "B" }).wiki, 1), {
      mountedKey: () => MOUNT, mountedOrdinal: () => 0, lit: () => null,
      stands: (face) => face === 0 || (face === 1 && lit),
      view: async () => null,
      readAs: () => async () => ({ ok: true, reason: "read" }),
      wikiView: async (face, slug) => {
        if (!facesOwn) throw Object.assign(new Error(`cross-face-wiki-unseated: the working layer of ${slug} belongs to the place, never to h${face}`), { reason: "cross-face-wiki-unseated" });
        opened++;
        return { wiki: "B", close: () => { closed++; } } as never;
      },
    });
    const visit = fold({ title: `lar://ahi-nalu@notes/${TITLE.slice("lar:///".length)}` }).params!;
    // B's words back, naming B's face and the wiki; the recipe leaves the call (B's engine is the wiki).
    expect(await reactor("tiddler-get")(visit, ctx)).toEqual({ face: 1, text: "B-NOTES-WORDS", recipe: null, worn: 0, visit: true, wiki: "notes" });
    // The worn face's own read of the same title answers A's words (control: the title stands in both wikis).
    expect(await reactor("tiddler-get")({ title: TITLE, recipe: "notes" }, ctx)).toMatchObject({ face: 0, text: "A-NOTES-WORDS" });
    // B's personal and draft layers refuse, whichever wiki is named.
    await expect(reactor("tiddler-get")({ ...visit, bag: "lar:///ha.ka.ba/wikis/notes/personal" }, ctx)).rejects.toMatchObject({ reason: "cross-face-private" });
    await expect(reactor("tiddler-get")({ ...visit, bag: "lar:///ha.ka.ba/wikis/notes/draft" }, ctx)).rejects.toMatchObject({ reason: "cross-face-private" });
    // A write names no visit.
    await expect(reactor("tiddler-put")(visit, ctx)).rejects.toMatchObject({ reason: "cross-face-write-refused" });
    // A layer the place holds: refused by the fact, never by the gap.
    facesOwn = false;
    await expect(reactor("tiddler-get")(visit, ctx)).rejects.toThrow(/cross-face-wiki-unseated/);
    // B darkened mid-life: refused face-not-open.
    facesOwn = true; lit = false;
    await expect(reactor("tiddler-get")(visit, ctx)).rejects.toMatchObject({ reason: "face-not-open" });
    expect(opened).toBe(1);
    // ONE HERM STANDS UNDER EVERY FACE: another face named beside it visits nobody, and composes no engine.
    lit = true;
    const hermAnswer = await reactor("tiddler-get")({ title: TITLE, recipe: "herm", target: "h1" }, ctx);
    expect(hermAnswer).toMatchObject({ face: 0, recipe: "herm" });
    expect(hermAnswer).not.toHaveProperty("visit");
    expect(opened, "no second herm stands").toBe(1);
    // With no wikiView port the house names the gap.
    const bare = crossFaceReactor("tiddler-get", reach("A", 0), (view) => reach((view as unknown as { wiki: "A" | "B" }).wiki, 1), { mountedKey: () => MOUNT, mountedOrdinal: () => 0, lit: () => null, stands: () => true, view: async () => null, readAs: () => async () => ({ ok: true, reason: "read" }) });
    await expect(bare(visit, ctx)).rejects.toMatchObject({ reason: "cross-face-wiki-unreached" });
    expect(closed).toBe(0);
  });
});
