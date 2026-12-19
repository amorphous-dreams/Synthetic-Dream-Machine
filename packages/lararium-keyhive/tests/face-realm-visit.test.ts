/**
 * face-realm-visit — ANOTHER FACE'S REALM IS A VISIT (lar:///ha.ka.ba/memory/forge/design/lit-faces; faces-are-one-human): the
 * address fold hands the REAL cross-face reactor (`crossFaceReactor`) the form it reads, `title=lar:///x target=h<N>`, so
 * `<face>:lar:///x` asked from face A answers out of face B's own wiki and names B's face. The same title rests in both faces'
 * wikis; B's words come back and A's never do. The reactor's laws stand unchanged: B's personal layer refuses, a write refuses.
 */
import { describe, expect, it } from "vitest";
import { foldAddressParams, type FaceVisits } from "@lararium/mesh/address-fold";
import { islandBookOfRecords } from "@lararium/mesh/island";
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
  });

  it("the reactor's laws stand: B's personal layer refuses cross-face-private; a write refuses cross-face-write-refused", async () => {
    const visited = fold({ title: `ahi-nalu:${TITLE}`, bag: "lar:///ha.ka.ba/wikis/daemon/personal" });
    await expect(reactorFor("tiddler-get")(visited.params!, ctx)).rejects.toMatchObject({ reason: "cross-face-private" });
    await expect(reactorFor("tiddler-put")(fold({ title: `ahi-nalu:${TITLE}` }).params!, ctx)).rejects.toMatchObject({ reason: "cross-face-write-refused" });
  });

  it("refusals by name: a dark face, a wiki inside B's realm, a crossed target; and a stranger stays unknown", () => {
    expect(fold({ title: `quiet:${TITLE}` }).refusal).toMatchObject({ reason: "face-not-open" });
    expect(fold({ title: `ahi-nalu:lar://garden/${TITLE.slice("lar:///".length)}` }).refusal).toMatchObject({ reason: "cross-face-wiki-unreached" });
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
    // Another lit face's NAMED wiki stands a gap, in the house's own words, apart from any fact about a seat.
    const gap = fold({ title: `lar://ahi-nalu@notes/${TITLE.slice("lar:///".length)}` }).refusal;
    expect(gap).toMatchObject({ reason: "cross-face-wiki-unreached" });
    expect(gap?.detail).toContain("this house cannot visit that yet");
  });
});
