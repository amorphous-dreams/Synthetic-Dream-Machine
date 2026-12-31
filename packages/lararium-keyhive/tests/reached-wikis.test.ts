/**
 * reached-wikis — the census one ask takes (lar:///ha.ka.ba/memory/forge/design/one-ask-visits-every-wiki): every wiki the lit faces
 * reach, once each, with the faces seated there and the road each opens by. The census reads its seats through two ports; `layer-standing` and
 * `layer-seats` prove what answers them.
 */
import { describe, expect, it } from "vitest";
import { recipeUri } from "@lararium/mesh/lar-uris";
import { handedSlugOf } from "@lararium/mesh/handed-wiki";
import { makersOf, reachedWikis, type ReachedWikisPorts } from "../src/reached-wikis.js";

async function house() {
  // mara minted notes and shared it with the engineer; the engineer minted a yard of his own.
  const seats: Record<string, readonly number[]> = { notes: [0, 1], yard: [1] };
  const opened: unknown[] = [];
  const lit = new Set<number | null>([0, 1]);
  const ports = (caller: number | null, more: Partial<ReachedWikisPorts<string>> = {}): ReachedWikisPorts<string> => ({
    caller, worn: 0, siblings: [1],
    names: caller === 0 ? { faces: { mara: "default" }, visits: { self: 0, lit: { engineer: 1 }, dark: ["quiet"] } } : { faces: { engineer: "default" }, visits: { self: 1, lit: { mara: 0 }, dark: ["quiet"] } },
    recipes: async () => new Map([["daemon", {}], ["notes", { label: "notes" }], ["lararium", { label: "lararium" }]]),
    bound: async () => Object.keys(seats),
    seated: async (face, slug) => face !== null && (seats[slug] ?? []).includes(face),
    realmOf: (slug) => (slug === "notes" ? "garden" : null),
    open: async (...at) => { opened.push(at); return "engine"; },
    stands: (face) => lit.has(face),
    ...more,
  });
  return { ports, opened, lit };
}

describe("the wikis the lit faces reach", () => {
  it("lists each once: a daemon wiki per lit face, a bound wiki by its seats, an unbound one by the worn face's recipe", async () => {
    const { ports, opened, lit } = await house();
    const seen = await reachedWikis(ports(0));
    expect(seen.wikis.map(({ realm, slug, place, faces }) => [realm, slug, place, faces[0]])).toEqual([
      ["mara", "daemon", "mara:lar:///", "mara"], ["engineer", "daemon", "engineer:lar:///", "engineer"],
      ["lararium", "lararium", "lar://lararium/", "mara"], ["garden", "notes", "lar://notes/", "mara"], ["yard", "yard", "engineer:lar://yard/", "engineer"],
    ]);
    expect(seen.locked).toEqual(["quiet"]);
    for (const wiki of seen.wikis) await wiki.open(wiki.faces[0]!);
    expect(opened).toEqual([[0, null, undefined], [1, null, "engineer"], [0, "lararium", undefined], [0, "notes", undefined], [1, "yard", "engineer"]]);
    lit.delete(1);
    expect([seen.stands("mara"), seen.stands("engineer")]).toEqual([true, false]);
  });

  it("the sibling asks from its own seat, and the worn face's wikis read as another face's", async () => {
    const { ports } = await house();
    const seen = await reachedWikis(ports(1));
    expect(Object.fromEntries(seen.wikis.map((w) => [w.realm, w.place]))).toMatchObject({ engineer: "engineer:lar:///", mara: "mara:lar:///", yard: "lar://yard/", lararium: "mara:lar://lararium/" });
    expect(seen.reach).toEqual({ faces: { engineer: "default" }, visits: { self: 1, lit: { mara: 0 }, dark: ["quiet"] } });
  });

  it("a seat the house could not read names the wiki and the face, and the rest of the census stands", async () => {
    const { ports } = await house();
    const base = ports(0);
    const seen = await reachedWikis({ ...base, seated: async (face, slug) => { if (slug === "yard") throw new Error("two realms"); return base.seated(face, slug); } });
    expect(seen.unread).toEqual([{ wiki: "lar://yard/", reason: "no read of the seat of mara landed: two realms" }, { wiki: "lar://yard/", reason: "no read of the seat of engineer landed: two realms" }]);
    expect(seen.wikis.map((w) => w.slug)).toEqual(["daemon", "daemon", "lararium", "notes"]);
  });

  it("a face no label names answers to its ordinal, and a vessel that wears none still lists its recipes", async () => {
    const { ports } = await house();
    const plain = await reachedWikis(ports(0, { names: {} }));
    expect(plain.wikis.map((w) => w.realm)).toEqual(["h0", "h1", "lararium", "garden", "yard"]);
    expect([plain.asker, plain.wikis[0]!.place, plain.reach.faces], "no realm word folds back to an unlabelled asker, so its own wiki reads blank").toEqual(["h0", "lar:///", {}]);
    const bare = await reachedWikis(ports(null, { worn: null, siblings: [], names: {}, bound: async () => [] }));
    expect(bare.wikis.map((w) => [w.slug, w.faces])).toEqual([["daemon", ["unworn"]], ["lararium", ["unworn"]], ["notes", ["unworn"]]]);
  });

  it("RED: one shared wiki draws one card though its maker and its reader run it under two slugs, beside the reader's own of that word", async () => {
    // mara (0) runs her notes under its word; the engineer (1) runs hers under a computed slug beside a notes of his own.
    const runs: Record<number, Record<string, string>> = { 0: { "id-m": "notes" }, 1: { "id-m": "notes-aa", "id-e": "notes" } };
    const same = { id: (f: number | null, slug: string) => Object.entries(runs[f ?? 0]!).find(([, s]) => s === slug)?.[0] ?? slug, at: (f: number | null, id: string) => runs[f ?? 0]![id] ?? id, word: (id: string) => id.startsWith("id-") ? "notes" : id };
    const { ports, opened } = await house();
    const seen = await reachedWikis(ports(1, {
      recipes: async () => new Map([["notes", { label: "notes" }]]), bound: async () => ["id-m", "id-e"], same, spell: (slug) => slug === "notes-aa" ? "lar://mara-notes/" : `lar://${slug}/`,
      seated: async (face, slug) => Object.values(runs[face ?? 0]!).includes(slug), realmOf: (id) => id === "id-m" ? "garden" : "engineer",
    }));
    const notes = seen.wikis.filter((w) => w.slug === "notes");
    expect(notes.map((w) => [w.realm, w.place, w.faces, w.runs])).toEqual([["engineer", "lar://notes/", ["engineer"], undefined], ["garden", "lar://mara-notes/", ["engineer", "mara"], "notes-aa"]]);
    for (const face of ["engineer", "mara"]) await notes[1]!.open(face);
    expect(opened).toEqual([[1, "notes-aa", undefined], [0, "notes", "mara"]]);
  });
});

describe("who made each wiki, off the lit faces' own catalogs", () => {
  const BEN = "6e8f3a19-0000-4000-8000-000000000001", ANA = "6e8f3a19-0000-4000-8000-000000000002";
  const recipe = (slug: string, meta: Record<string, unknown> = {}) => [recipeUri("catalog", slug), { tiddler: { title: recipeUri("catalog", slug) }, meta }] as const;
  const shelf = (relation: string | null, ...recipes: ReturnType<typeof recipe>[]) => ({ relation, catalog: { tiddlers: Object.fromEntries(recipes) }, handed: [], slugs: [] });
  const shelves: Record<number, unknown> = {
    0: shelf(ANA, recipe("kitchen"), recipe(handedSlugOf(BEN, "garden"), { shareHanded: "yes", shareWord: "garden", shareMaker: BEN }), recipe("herm")),
    1: shelf(BEN, recipe("garden"), recipe("shed", { deleted: true })), 2: null, 3: shelf(null, recipe("yard")),
  };
  const asked: number[] = [], bindings = { wikisOfFace: async (_ctx: unknown, face: number) => { asked.push(face); if (face === 4) throw new Error("shut"); return shelves[face] ?? null; } };
  const names: Record<number, string> = { 0: "Ana", 1: "Ben of Hilo", 2: "Cleo", 3: "Dov", 4: "Eli" };

  it("RED: names each maker's own wikis as an address spells them; a wiki handed on, one deleted and a place's own name nobody", async () => {
    expect(await makersOf({} as never, bindings as never, [0, 1, 1, 2, 3, 4, 5], (face) => names[face] ?? null)).toEqual([
      { owner: "ana", slug: "kitchen", space: handedSlugOf(ANA, "kitchen"), maker: true }, { owner: "ben-of-hilo", slug: "garden", space: handedSlugOf(BEN, "garden"), maker: true },
    ]);
    expect(asked, "a face with no pet name here gets no read, and each other face one").toEqual([0, 1, 2, 3, 4]);
  });
});
