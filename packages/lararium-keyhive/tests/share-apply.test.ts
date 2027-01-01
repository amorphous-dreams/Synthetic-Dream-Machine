/**
 * share-apply — the share config lands by reference and delegation, never a copy.
 *
 *   SA1 — owner and grantee both lit: the grantee's catalog half takes the owner's entry (its ONE document's url), the owner's
 *         hive delegates (edit for a writer), and no flag stands
 *   SA2 — the grantee stands shut: nothing lands, an opaque flag stands (it names no face, no bag), and the next light lands it
 *         and clears the flag
 *   SA3 — a house canon bag owes no grant (it rests in the Kahu realm); a word no face answers to waits, named
 *   SA9 — a HOUSE CANON wiki's entry delegates no canon, yet hands each grantee the wiki's recipe entry, so the grantee reaches
 *         the wiki; a shut grantee waits behind its flag, and a replay moves nothing
 *   SA10 — while the ledger binds no working layer, only a NAMED owner (the entry's, or the canon entry's minter) hands the recipe
 *         on or founds the realm: a grantee's replay does neither
 *   SA12 — a handed entry refreshes: a landing replayed after the owner changed the entry hands the grantee the new one
 */
import { describe, expect, test } from "vitest";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { emptyLarDoc, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import * as Automerge from "@automerge/automerge";
import { bookReader, placeAt } from "@lararium/mesh/book-reader";
import { bookOf, idOf } from "../../lararium-mesh/tests/support/names.js";
import { handedBagsMeant, handedWikisOf } from "@lararium/mesh/handed-wiki";
import { seatHouseCanon } from "@lararium/mesh/kahu-canon-reach";
import { setFields, storedLarRecord, storedRecord } from "@lararium/mesh/stored-record";
import { plainRecordOrNull } from "@lararium/mesh/stored-value";
import { householdShareEntries, SHARE_PENDING_PREFIX, type ShareEntry } from "@lararium/mesh/share-config";
import { seatsToGive } from "../src/seats-to-give.js";
import { SeatNeedsCard } from "../src/share-seat.js";
import { applyShares, handedEntry, handedLocks, handedTo, madeItsOwn, type LandedShare, type ShareLitFace } from "../src/share-apply.js";

const NOTES = bagUri("notes"), SDM = bagUri("sdm");
/** Where a reader's catalog names the owner's wiki: under the one id both hold it by. `MINE` names a wiki or a bag the reader made. */
const MINE = "mine", MY_NOTES = bagUri(MINE), MY_RECIPE = recipeUri("catalog", MINE), THEIRS = "notes", THEIR_NOTES = bagUri(THEIRS), THEIR_RECIPE = recipeUri("catalog", THEIRS);
const half = (entries: Record<string, string> = {}) => {
  const doc = emptyLarDoc() as LarDoc;
  for (const [bag, url] of Object.entries(entries)) doc.tiddlers[bag] = storedLarRecord(bag, { text: url, kind: "registry" }, "test") as never;
  return { doc: () => doc, change: (fn: (d: LarDoc) => void) => fn(doc) };
};

function rig(opts: { granteeLit: boolean }) {
  const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
  const granteeHalf = half();
  const flags = new Set<string>();
  const grants: Array<Record<string, unknown>> = [];
  const faces = (granteeLit: boolean): ShareLitFace[] => [
    { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
    { handleIndex: 1, key: "reader", petname: "the reader", group: granteeLit ? "g1" : null, catalog: async () => (granteeLit ? granteeHalf : null) },
  ];
  const entries: ShareEntry[] = [
    { slug: "notes", kind: "bag", read: "reader nobody", write: "" },
    { slug: "sdm", kind: "bag", read: "*", write: "" },
  ];
  const run = (granteeLit: boolean) => applyShares({
    entries: async () => entries, faces: faces(granteeLit), salt: "salt",
    grant: async (g) => { grants.push({ ...g }); },
    flag: { set: async (t) => { flags.add(t); }, clear: async (t) => { flags.delete(t); } },
  });
  return { ownerHalf, granteeHalf, flags, grants, run, initial: opts.granteeLit };
}

describe("the share config lands", () => {
  test("SA1 — both lit: the entry lands by reference and the owner delegates", async () => {
    const r = rig({ granteeLit: true });
    const out = await r.run(true);
    expect(out).toMatchObject({ granted: 1, pending: 0 });
    expect(JSON.stringify(r.granteeHalf.doc().tiddlers[THEIR_NOTES])).toContain("automerge:notesDoc");
    expect(r.grants).toEqual([{ share: "notes", bag: NOTES, owner: 0, grantee: 1, access: "read", ownerGroup: "g0", granteeGroup: "g1" }]);
    expect(r.flags.size).toBe(0);
  });

  test("SA2 — the grantee shut: a flag naming nothing waits; its light lands it and clears the flag", async () => {
    const r = rig({ granteeLit: false });
    expect(await r.run(false)).toMatchObject({ granted: 0, pending: 1 });
    expect(r.granteeHalf.doc().tiddlers[NOTES]).toBeUndefined();
    const [flag] = [...r.flags];
    expect(flag!.startsWith(SHARE_PENDING_PREFIX)).toBe(true);
    expect(flag).not.toMatch(/notes|reader|owner/);
    expect(await r.run(true)).toMatchObject({ granted: 1, pending: 0 });
    expect(r.flags.size).toBe(0);
  });

  test("RED SA4 — a grant between two lit faces lands whole in one act, whichever of them asks: the owner's hive delegates and the entry rests in the grantee's own half; a replay moves nothing", async () => {
    for (const lander of [0, 1]) {
      const ownerHalf = half({ [NOTES]: "automerge:notesDoc" }), granteeHalf = half();
      const grants: Array<Record<string, unknown>> = [], flags = new Set<string>();
      const run = () => applyShares({
        entries: async () => [{ slug: "notes", kind: "bag", read: "reader", write: "reader" }], salt: "salt", lander,
        faces: [
          { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
          { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => granteeHalf },
        ],
        grant: async (g) => { grants.push({ ...g }); return { fresh: grants.length === 1 }; },
        flag: { set: async (t) => { flags.add(t); }, clear: async (t) => { flags.delete(t); } },
      });
      expect(await run()).toMatchObject({ granted: 1, moved: 1, pending: 0 });
      expect(grants).toEqual([{ share: "notes", bag: NOTES, owner: 0, grantee: 1, access: "edit", ownerGroup: "g0", granteeGroup: "g1" }]);
      expect(flags.size).toBe(0);
      expect(JSON.stringify(granteeHalf.doc().tiddlers[THEIR_NOTES])).toContain("automerge:notesDoc");
      expect(await run()).toMatchObject({ granted: 1, moved: 0, pending: 0 });
    }
  });

  test("RED SA5 — a WIKI entry hands the grantee the wiki's recipe entry beside its canon's, both in one change, so the grantee mounts the wiki", async () => {
    const RECIPE = recipeUri("catalog", "notes");
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = storedLarRecord(RECIPE, { text: "{\"bags\":[]}", kind: "recipe" }, "test") as never; });
    const granteeHalf = half();
    // The wiki arrives whole: no change leaves its recipe standing without the document it names.
    const seen: boolean[] = [], land = granteeHalf.change.bind(granteeHalf);
    granteeHalf.change = ((fn: never) => { const landed = land(fn); const held = granteeHalf.doc().tiddlers; seen.push(THEIR_NOTES in held === THEIR_RECIPE in held); return landed; }) as never;
    await applyShares({
      entries: async () => [{ slug: "notes", kind: "wiki", read: "reader", write: "" }], salt: "salt",
      faces: [{ handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf }, { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => granteeHalf }],
      grant: async () => {}, flag: { set: async () => {}, clear: async () => {} },
    });
    expect(seen, "one change brings both entries").toEqual([true]);
    expect(Object.keys(granteeHalf.doc().tiddlers).sort()).toEqual([THEIR_NOTES, THEIR_RECIPE].sort());
  });

  test("RED SA6 — an entry whose bag no open catalog half names owes nothing here, and the landing names it instead of answering a bare zero", async () => {
    const entries: ShareEntry[] = [{ slug: "ghost", kind: "wiki", read: "reader", write: "" }];
    const out = await applyShares({
      entries: async () => entries, salt: "salt",
      faces: [{ handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => half() }, { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => null }],
      grant: async () => { throw new Error("nothing delegates"); }, flag: { set: async () => {}, clear: async () => {} },
    });
    expect(out).toMatchObject({ granted: 0, pending: 0, unowned: ["ghost"] });
    // CONTROL: an entry its owner's half names reads owned.
    const r = rig({ granteeLit: true });
    expect((await r.run(true)).unowned, "the owned entry reads owned; the rig's other entry names a bag no half holds").toEqual(["sdm"]);
  });

  test("SA3 — house canon owes nothing; a word no face answers to waits named", async () => {
    // The checkout carries sdm and the crossroads board: sdm seats as house canon, the board never does.
    seatHouseCanon(["crossroads", "sdm"]);
    const r = rig({ granteeLit: true });
    const out = await r.run(true).finally(() => seatHouseCanon([]));
    expect(r.grants.some((g) => g["bag"] === SDM)).toBe(false);
    expect(out.waiting).toEqual(["nobody"]);
  });

  test("RED SA7 — a landing counts what MOVED: the first landing of a grant moves it, and a replay over a roster that already holds it moves nothing (a walked seed printed `landed 2 grant(s)` at every seed); CONTROL: the replay still answers the grant as granted, and a flag that stood counts as a move when its face lights", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
    const granteeHalf = half();
    const roster = new Set<string>();
    const flags = new Set<string>();
    const entries: ShareEntry[] = [{ slug: "notes", kind: "bag", read: "reader", write: "" }];
    const run = (granteeLit = true) => applyShares({
      entries: async () => entries, salt: "salt",
      faces: [{ handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf }, { handleIndex: 1, key: "reader", petname: "the reader", group: granteeLit ? "g1" : null, catalog: async () => (granteeLit ? granteeHalf : null) }],
      // The owner's hive answers whether the delegation stood already (the roster's own read).
      grant: async (g) => { const key = `${g.bag}\n${g.granteeGroup}\n${g.access}`; const fresh = !roster.has(key); roster.add(key); return { fresh }; },
      flag: { set: async (t) => { flags.add(t); }, clear: async (t) => { flags.delete(t); }, has: async (t) => flags.has(t) },
    });
    expect(await run()).toMatchObject({ granted: 1, moved: 1 });
    expect(await run(), "a replay grants again by reference and moves nothing").toMatchObject({ granted: 1, moved: 0 });
    // CONTROL: a grant that waited behind a flag counts as a move at the light that lands it, though the roster held it.
    expect(await run(false)).toMatchObject({ granted: 0, pending: 1, moved: 0 });
    expect(await run()).toMatchObject({ granted: 1, pending: 0, moved: 1 });
  });

  test("RED SA8 — a face the entry names as a reader never acts as the bag's owner: while the owner stands shut, the grantee's half names the bag by reference, the entry names another face as owner, and the landing owes nothing (a walked hearth logged `grant notes h2 -> h0`); CONTROL: under the owner's wear the grant lands", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
    const granteeHalf = half({ [NOTES]: "automerge:notesDoc" });
    const otherHalf = half();
    const grants: Array<[number, number]> = [];
    const entries: ShareEntry[] = [{ slug: "notes", kind: "wiki", read: "reader other", write: "", owner: "owner" }];
    const run = (ownerLit: boolean) => applyShares({
      entries: async () => entries, salt: "salt",
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: ownerLit ? "g0" : null, catalog: async () => (ownerLit ? ownerHalf : null) },
        { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => granteeHalf },
        { handleIndex: 2, key: "other", petname: "the other", group: "g2", catalog: async () => otherHalf },
      ],
      grant: async (g) => { grants.push([g.owner, g.grantee]); return { fresh: true }; },
      flag: { set: async () => {}, clear: async () => {} },
    });
    expect(await run(false)).toMatchObject({ granted: 0, moved: 0 });
    expect(grants, "the reader delegates nothing, to the owner or to another reader").toEqual([]);
    expect(await run(true)).toMatchObject({ granted: 2 });
    expect(grants).toEqual([[0, 1], [0, 2]]);
  });

  test("RED SA9 — a HOUSE CANON wiki's entry hands each grantee the wiki's recipe entry (no delegation: canon reads from the floor); a shut grantee waits behind its flag, and a replay moves nothing", async () => {
    seatHouseCanon(["referee"]);
    try {
      const REFEREE = bagUri("referee"), RECIPE = recipeUri("catalog", "referee");
      const ownerHalf = half({ [REFEREE]: "automerge:refereeCanon" }), granteeHalf = half();
      ownerHalf.change((d) => { d.tiddlers[RECIPE] = storedLarRecord(RECIPE, { text: "{\"bags\":[]}", kind: "recipe" }, "test") as never; });
      const flags = new Set<string>(), grants: Array<Record<string, unknown>> = [];
      const run = (granteeLit: boolean, unshare?: string[]) => applyShares({
        entries: async () => [{ slug: "referee", kind: "wiki", read: "owner referee", write: "referee" }], salt: "salt", lander: 0,
        faces: [
          { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
          { handleIndex: 2, key: "referee", petname: "the referee", group: granteeLit ? "g2" : null, catalog: async () => (granteeLit ? granteeHalf : null) },
        ],
        grant: async (g) => { grants.push({ ...g }); return { fresh: true }; }, revoke: async () => {},
        ...(unshare ? { unshare } : {}),
        flag: { set: async (t) => { flags.add(t); }, clear: async (t) => { flags.delete(t); }, has: async (t) => flags.has(t) },
      });
      expect(await run(false)).toMatchObject({ granted: 0, pending: 1 });
      expect(flags.size).toBe(1);
      expect([...flags][0]).not.toMatch(/referee|owner/);
      expect(await run(true)).toMatchObject({ granted: 1, pending: 0, moved: 1 });
      expect(flags.size).toBe(0);
      expect(grants, "house canon delegates nothing: every face reads it from the floor").toEqual([]);
      expect(Object.keys(granteeHalf.doc().tiddlers), "the recipe entry alone; the canon's entry stays the owner's").toEqual([RECIPE]);
      expect(await run(true), "a replay over a half that names the recipe moves nothing").toMatchObject({ granted: 1, moved: 0 });
      expect(await run(true, ["referee"])).toMatchObject({ granted: 0, standing: [] });
    } finally { seatHouseCanon([]); }
  });

  test("RED a house canon wiki whose reader stands shut: an unshare keeps the entry standing and a name taken out stays named, until that face's light ends the share for it", async () => {
    seatHouseCanon(["referee"]);
    try {
      const RECIPE = recipeUri("catalog", "referee"), ownerHalf = half({ [bagUri("referee")]: "automerge:refereeCanon" }), readerHalf = half(), ended: number[] = [];
      ownerHalf.change((d) => { d.tiddlers[RECIPE] = storedLarRecord(RECIPE, { text: "{\"bags\":[]}", kind: "recipe" }, "test") as never; });
      const run = (lit: boolean, read: string, more: { unshare?: string[]; retract?: Array<{ slug: string; grantee: number }> }) => applyShares({
        entries: async () => [{ slug: "referee", kind: "wiki", read, write: "" }], salt: "salt", lander: 0,
        faces: [
          { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
          { handleIndex: 2, key: "reader", petname: "the reader", group: lit ? "g2" : null, catalog: async () => (lit ? readerHalf : null) },
        ],
        grant: async () => ({ fresh: true }), revoke: async () => {}, ended: async (grantee) => { ended.push(grantee); }, ...more,
        flag: { set: async () => {}, clear: async () => {}, has: async () => false },
      });
      await run(true, "owner reader", {});
      expect((await run(false, "owner reader", { unshare: ["referee"] })).standing).toEqual(["referee"]);
      expect(await run(false, "owner", { retract: [{ slug: "referee", grantee: 2 }] })).toMatchObject({ stillGranted: [{ slug: "referee", grantee: 2 }] });
      expect(ended).toEqual([]);
      expect((await run(true, "owner reader", { unshare: ["referee"] })).standing).toEqual([]);
      expect(ended).toEqual([2]);
      expect((await run(true, "owner", { retract: [{ slug: "referee", grantee: 2 }] })).stillGranted ?? []).toEqual([]);
      expect(ended).toEqual([2, 2]);
    } finally { seatHouseCanon([]); }
  });

  /** A house canon wiki's rig with a ledger that binds NO working layer (a landing whose working layer threw after the hand-over). */
  function unboundRig() {
    const REFEREE = bagUri("referee"), RECIPE = recipeUri("catalog", "referee");
    const recipeEntry = () => storedLarRecord(RECIPE, { text: "{\"bags\":[]}", kind: "recipe" }, "test") as never;
    const ownerHalf = half({ [REFEREE]: "automerge:refereeCanon" });
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry(); });
    // An earlier landing already handed the recipe entry over: its half names the recipe and never the canon's entry.
    const granteeHalf = half();
    granteeHalf.change((d) => { d.tiddlers[RECIPE] = storedRecord(handedEntry(plainRecordOrNull(recipeEntry())!)) as never; });
    const otherHalf = half();
    const founded: number[] = [];
    const entries: ShareEntry[] = [{ slug: "referee", kind: "wiki", read: "owner referee other", write: "referee" }];
    const run = (ownerLit: boolean) => applyShares({
      entries: async () => entries, salt: "salt",
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: ownerLit ? "g0" : null, catalog: async () => (ownerLit ? ownerHalf : null) },
        { handleIndex: 1, key: "other", petname: "the other", group: "g1", catalog: async () => otherHalf },
        { handleIndex: 2, key: "referee", petname: "the referee", group: "g2", catalog: async () => granteeHalf },
      ],
      grant: async () => ({ fresh: true }), revoke: async () => {},
      lander: ownerLit ? 0 : 2,
      workingLayer: async (entry, owner) => { founded.push(owner.handleIndex); return { slug: entry.slug, members: 0, removed: [] }; },
      flag: { set: async () => {}, clear: async () => {} },
    });
    return { RECIPE, otherHalf, founded, run };
  }

  test("RED SA10 — while the ledger binds no working layer, a grantee that holds a house canon wiki's recipe entry neither hands it onward nor founds the wiki's realm under itself; CONTROL: the owner who minted the canon entry hands it over and founds", async () => {
    seatHouseCanon(["referee"]);
    try {
      const r = unboundRig();
      // The owner shut, the grantee lands: no hand-over leaves its half, and no realm founds under it.
      expect(await r.run(false)).toMatchObject({ granted: 0 });
      expect(Object.keys(r.otherHalf.doc().tiddlers), "the grantee hands the recipe entry to no face").toEqual([]);
      expect(r.founded, "a grantee's replay founds no realm under itself").toEqual([]);
      // CONTROL: the owner lit, its half minted the canon's entry: it hands the recipe to the other named faces and founds.
      expect(await r.run(true)).toMatchObject({ granted: 2 });
      expect(Object.keys(r.otherHalf.doc().tiddlers)).toEqual([r.RECIPE]);
      expect(r.founded).toEqual([0]);
    } finally { seatHouseCanon([]); }
  });

  test("RED SA10b — the face that stood a house canon wiki owns it by its own unmarked recipe entry, though no half holds the canon's entry and the share names that face a reader; CONTROL: a face that holds the recipe by a hand-over owns nothing", async () => {
    seatHouseCanon(["referee"]);
    try {
      const RECIPE = recipeUri("catalog", "referee");
      const recipeEntry = storedLarRecord(RECIPE, { text: "{\"bags\":[]}", kind: "recipe" }, "test");
      const holding = (entry: unknown) => { const h = half(); h.change((d) => { d.tiddlers[RECIPE] = entry as never; }); return h; };
      const run = async (ownerHalf: ReturnType<typeof half>) => {
        const founded: number[] = [];
        const landed = await applyShares({
          entries: async () => [{ slug: "referee", kind: "wiki", read: "owner referee", write: "referee" }], salt: "salt",
          faces: [
            { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
            { handleIndex: 2, key: "referee", petname: "the referee", group: "g2", catalog: async () => half() },
          ],
          grant: async () => ({ fresh: true }), lander: 0,
          workingLayer: async (entry, owner) => { founded.push(owner.handleIndex); return { slug: entry.slug, members: 1, removed: [] }; },
          flag: { set: async () => {}, clear: async () => {} },
        });
        return { granted: landed.granted, founded };
      };
      expect(await run(holding(recipeEntry))).toEqual({ granted: 1, founded: [0] });
      expect(await run(holding(storedRecord(handedEntry(plainRecordOrNull(recipeEntry)!))))).toEqual({ granted: 0, founded: [] });
    } finally { seatHouseCanon([]); }
  });


  test("RED SA12 — a handed entry is no snapshot: the owner changes the wiki's recipe entry, and the next landing hands the grantee the new one; an unchanged entry moves nothing", async () => {
    const RECIPE = recipeUri("catalog", "notes");
    const recipeEntry = (bags: string) => storedLarRecord(RECIPE, { text: JSON.stringify({ bags: [bags] }), kind: "recipe" }, "test") as never;
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" }), granteeHalf = half();
    const run = () => applyShares({
      entries: async () => [{ slug: "notes", kind: "wiki", read: "reader", write: "" }], salt: "salt",
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
        { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => granteeHalf },
      ],
      grant: async () => ({ fresh: false }), flag: { set: async () => {}, clear: async () => {} },
    });
    for (const said of ["first", "second"]) {
      ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry(said); });
      expect(await run()).toMatchObject({ granted: 1, moved: 1 });
      expect(JSON.stringify(granteeHalf.doc().tiddlers[THEIR_RECIPE])).toContain(said);
    }
    expect(await run(), "a replay over an unchanged entry moves nothing").toMatchObject({ granted: 1, moved: 0 });
  });

  test("a published name lands beside the word, a new one replaces it and remembers the old, and a reader's edited copy takes the name too", async () => {
    const RECIPE = recipeUri("catalog", "notes"), ownerHalf = half({ [NOTES]: "automerge:notesDoc" }), granteeHalf = half();
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = storedLarRecord(RECIPE, { text: JSON.stringify({ bags: ["first"] }), kind: "recipe" }, "test") as never; });
    const run = (handle?: string) => applyShares({
      entries: async () => [{ slug: "notes", kind: "wiki", read: "reader", write: "", ...(handle ? { handle } : {}) }], salt: "salt",
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
        { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => granteeHalf },
      ],
      grant: async () => ({ fresh: false }), flag: { set: async () => {}, clear: async () => {} },
    });
    const held = () => handedWikisOf(granteeHalf.doc())[0];
    await run();
    expect(held()).toMatchObject({ slug: THEIRS, maker: "owner" });
    expect(held()?.handle, "a share that publishes no name carries none").toBeUndefined();
    expect(await run("Ana's Garden")).toMatchObject({ moved: 1 });
    expect(held()).toMatchObject({ slug: THEIRS, handle: "Ana's Garden" });
    expect(await run("Ana's Garden"), "said again it moves nothing").toMatchObject({ moved: 0 });
    granteeHalf.change((d) => { (d.tiddlers[THEIR_RECIPE] as unknown as { tiddler: Record<string, unknown> }).tiddler["caption"] = "my own caption"; });
    await run("The Rose Yard");
    expect(held()).toMatchObject({ handle: "The Rose Yard", wore: ["anas-garden"] });
    expect(JSON.stringify(granteeHalf.doc().tiddlers[THEIR_RECIPE])).toContain("my own caption");
  });

  /** One device of the reader: its own fresh load of the reader's catalog half. */
  const deviceOf = (bytes: Uint8Array, actor?: string) => {
    let doc = Automerge.load<LarDoc>(bytes, actor === undefined ? {} : { actor });
    return { doc: () => doc, change: (fn: (d: LarDoc) => void) => { doc = Automerge.change(doc, fn); }, bytes: () => Automerge.save(doc) };
  };
  const metBothWays = (a: Uint8Array, b: Uint8Array) => [[a, b], [b, a]].map(([x, y]) => Automerge.merge(Automerge.load<LarDoc>(x!), Automerge.load<LarDoc>(y!)));
  /** The owner's entry lands in the reader's half. */
  const landOn = (ownerHalf: ReturnType<typeof half>) => (readerHalf: ReturnType<typeof deviceOf>) => applyShares({
    entries: async () => [{ slug: "notes", kind: "wiki", read: "reader", write: "" }], salt: "salt",
    faces: [
      { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
      { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => readerHalf },
    ],
    grant: async () => ({ fresh: false }), flag: { set: async () => {}, clear: async () => {} },
  });
  const RECIPE_AT = recipeUri("catalog", "notes");
  const ownerSays = (ownerHalf: ReturnType<typeof half>, fields: Record<string, string>) =>
    ownerHalf.change((d) => { d.tiddlers[RECIPE_AT] = storedLarRecord(RECIPE_AT, { kind: "recipe", ...fields }, "test") as never; });

  test("RED SA14 — a reader's phone names a caption while its laptop takes the owner's newer entry: both fields stand after the merge", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
    ownerSays(ownerHalf, { text: "first" });
    const land = landOn(ownerHalf);
    const laptop = deviceOf(Automerge.save(Automerge.from(emptyLarDoc() as never)));
    await land(laptop);
    const phone = deviceOf(laptop.bytes());
    phone.change((d) => { setFields(d, THEIR_RECIPE, { caption: "mine" }); });
    ownerSays(ownerHalf, { text: "second" });
    await land(laptop);
    for (const met of metBothWays(phone.bytes(), laptop.bytes())) {
      expect(plainRecordOrNull(met.tiddlers[THEIR_RECIPE])!.tiddler).toMatchObject({ text: "second", caption: "mine" });
    }
  });

  test("RED SA15 — two devices take two different newer entries apart: what they meet as still reads as handed, so the owner's next entry lands on it; CONTROL: the reader's own edit still stands", async () => {
    for (const actors of [["aa", "bb"], ["bb", "aa"]] as const) {
      const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
      ownerSays(ownerHalf, { text: "first", caption: "one" });
      const land = landOn(ownerHalf);
      const start = deviceOf(Automerge.save(Automerge.from(emptyLarDoc() as never)));
      await land(start);
      const laptop = deviceOf(start.bytes(), actors[0].repeat(16)), phone = deviceOf(start.bytes(), actors[1].repeat(16));
      ownerSays(ownerHalf, { text: "second", caption: "one" });
      await land(laptop);
      ownerSays(ownerHalf, { text: "third", caption: "three" });
      await land(phone);
      const met = deviceOf(Automerge.save(metBothWays(laptop.bytes(), phone.bytes())[0]!));
      ownerSays(ownerHalf, { text: "fourth", caption: "four" });
      expect((await land(met)).kept, "nobody edited this copy").toBeUndefined();
      expect(plainRecordOrNull(met.doc().tiddlers[THEIR_RECIPE])!.tiddler).toMatchObject({ text: "fourth", caption: "four" });
      met.change((d) => { setFields(d, THEIR_RECIPE, { caption: "mine" }); });
      ownerSays(ownerHalf, { text: "fifth", caption: "five" });
      expect((await land(met)).kept, "CONTROL").toEqual([THEIR_RECIPE]);
      expect(plainRecordOrNull(met.doc().tiddlers[THEIR_RECIPE])!.tiddler).toMatchObject({ text: "fourth", caption: "mine" });
    }
  });

  test("RED SA13 — a grantee's own edit stands: a refresh writes only over a copy that still reads as handed; an edited copy stays and the landing names it; CONTROL: an untouched copy refreshes", async () => {
    const RECIPE = recipeUri("catalog", "notes");
    const recipeEntry = (bags: string) => storedLarRecord(RECIPE, { text: JSON.stringify({ bags: [bags] }), kind: "recipe" }, "test") as never;
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry("first"); });
    const granteeHalf = half();
    const entries: ShareEntry[] = [{ slug: "notes", kind: "wiki", read: "reader", write: "reader" }];
    const run = () => applyShares({
      entries: async () => entries, salt: "salt",
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
        { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => granteeHalf },
      ],
      grant: async () => ({ fresh: false }),
      flag: { set: async () => {}, clear: async () => {} },
    });
    const granteeRecipe = () => JSON.stringify(granteeHalf.doc().tiddlers[THEIR_RECIPE]);
    await run();
    expect(granteeRecipe()).toContain("first");
    // The owner's entry moves; meanwhile the grantee edits its own copy (a layer of its own, `lares wiki add-bag`).
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry("second"); });
    granteeHalf.change((d) => { d.tiddlers[THEIR_RECIPE] = storedLarRecord(THEIR_RECIPE, { text: JSON.stringify({ bags: ["grantee-own"] }), kind: "recipe" }, "test") as never; });
    // The landing meets the edit: it stands, and the landing names the entry.
    expect(await run()).toMatchObject({ kept: [THEIR_RECIPE] });
    expect(granteeRecipe()).toContain("grantee-own");
    // The edit still stands over the owner's newer entry, named.
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry("third"); });
    expect(await run()).toMatchObject({ kept: [THEIR_RECIPE] });
    expect(granteeRecipe()).toContain("grantee-own");
    // CONTROL: the bag entry the grantee never touched still refreshes when its owner moves it.
    ownerHalf.change((d) => { d.tiddlers[NOTES] = storedLarRecord(NOTES, { text: "automerge:notesDocTwo", kind: "registry" }, "test") as never; });
    await run();
    expect(JSON.stringify(granteeHalf.doc().tiddlers[THEIR_NOTES])).toContain("automerge:notesDocTwo");
  });
});

describe("a bag's grant rests its locks in the grantee's entry, and only the owner gives a seat", () => {
  const twoFaces = (ownerHalf: ReturnType<typeof half> | null, granteeHalf: ReturnType<typeof half> | null): ShareLitFace[] => [
    { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
    { handleIndex: 1, key: "writer", petname: "the writer", group: "g1", catalog: async () => granteeHalf },
  ];
  const entries: ShareEntry[] = [{ slug: "notes", kind: "bag", read: "writer", write: "writer" }];
  const flag = { set: async () => {}, clear: async () => {} };

  test("the entry a grant hands over names the locks its seat stands on; a later landing that seats on other locks hands those, and a grantee's edited copy keeps its words and takes the new locks", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" }), granteeHalf = half();
    let locks = ["lock-a"];
    const run = () => applyShares({ entries: async () => entries, faces: twoFaces(ownerHalf, granteeHalf), salt: "salt", flag, grant: async () => ({ fresh: false, locks }) });
    expect(await run()).toMatchObject({ granted: 1, moved: 1 });
    expect(handedLocks(granteeHalf.doc().tiddlers[THEIR_NOTES] as never)).toEqual(["lock-a"]);
    expect(await run(), "a replay over the same locks moves nothing").toMatchObject({ granted: 1, moved: 0 });
    locks = ["lock-a", "lock-b"];
    expect(await run()).toMatchObject({ moved: 1 });
    expect(handedLocks(granteeHalf.doc().tiddlers[THEIR_NOTES] as never)).toEqual(["lock-a", "lock-b"]);
    // The grantee edits its copy; the owner's seat then moves to another lock.
    (granteeHalf.doc().tiddlers[THEIR_NOTES] as unknown as { tiddler: { caption: string } }).tiddler.caption = "my notes";
    locks = ["lock-c"];
    const out = await run();
    expect(out.kept, "the edit stands and the landing names it").toEqual([THEIR_NOTES]);
    expect(String((granteeHalf.doc().tiddlers[THEIR_NOTES] as unknown as { tiddler: { caption: unknown } }).tiddler.caption)).toBe("my notes");
    expect(handedLocks(granteeHalf.doc().tiddlers[THEIR_NOTES] as never)).toEqual(["lock-c"]);
    expect(handedLocks(ownerHalf.doc().tiddlers[NOTES] as never), "the owner's own entry came by no hand-over").toBeNull();
  });

  test("the entry names the circle its seat went to; the same share given to the circle the reader joined later turns that name, on an edited copy too", async () => {
    for (const edited of [false, true]) {
      const ownerHalf = half({ [NOTES]: "automerge:notesDoc" }), granteeHalf = half(), held = () => granteeHalf.doc().tiddlers[THEIR_NOTES] as never;
      const run = (circle: string) => applyShares({ entries: async () => entries, faces: twoFaces(ownerHalf, granteeHalf).map((f) => f.handleIndex === 1 ? { ...f, group: circle } : f), salt: "salt", flag, grant: async () => ({ fresh: false, locks: ["lock-a"] }) });
      await run("g1");
      expect(handedTo(held())).toBe("g1");
      if (edited) (held() as { tiddler: { caption: string } }).tiddler.caption = "my notes";
      await run("g2");
      expect(handedTo(held()), edited ? "an edited copy" : "an untouched copy").toBe("g2");
      expect(await run("g2"), "a replay moves nothing").toMatchObject({ moved: 0 });
    }
  });

  test("a grant that refuses names no bag in the grantee's catalog", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" }), granteeHalf = half();
    const out = await applyShares({ entries: async () => entries, faces: twoFaces(ownerHalf, granteeHalf), salt: "salt", flag, grant: async () => { throw new Error("share-face-shut"); } });
    expect(out).toMatchObject({ granted: 0, pending: 1 });
    expect(granteeHalf.doc().tiddlers[NOTES]).toBeUndefined();
  });

  test("a writer who holds the bag by a share gives nobody a seat: under its own wear the landing answers not-the-owner and asks no hive", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" }), granteeHalf = half();
    await applyShares({ entries: async () => entries, faces: twoFaces(ownerHalf, granteeHalf), salt: "salt", flag, grant: async () => ({ locks: ["lock-a"] }) });
    const asked: number[] = [];
    const onward: ShareEntry[] = [{ slug: "notes", kind: "bag", read: "writer third", write: "writer" }];
    const out = await applyShares({
      entries: async () => onward, salt: "salt", flag,
      faces: [...twoFaces(null, granteeHalf), { handleIndex: 2, key: "third", petname: "the third", group: "g2", catalog: async () => half() }],
      grant: async (g) => { asked.push(g.owner); },
    });
    expect(out).toMatchObject({ granted: 0, notTheOwner: ["notes"], unowned: [] });
    expect(asked).toEqual([]);
  });

  /** One device's landings over a bag's lock and a layer's, which other devices move too: its memory, and the real rule on both roads. */
  type Lock = Map<number, "read" | "edit">;
  const device = (locks: { bag: Lock; layer: Lock }, lines: ShareEntry[]) => {
    const memory = new Map<string, LandedShare>(), at = { lines, refuses: "" }, ownerHalf = half({ [NOTES]: "automerge:notesDoc", [bagUri("diary")]: "automerge:diaryDoc" }), halves = [ownerHalf, half(), half()];
    const give = (lock: Lock, name: string, n: number, asked: "read" | "edit", landed?: ReadonlyMap<string, "read" | "edit">): boolean => {
      const seats = seatsToGive([{ lock: name, held: new Map([...lock].map(([who, right]) => [String(who), right])) }], String(n), asked, landed);
      if (seats) lock.set(n, seats.get(name)!);
      return seats !== null;
    };
    const land = (more: Partial<Parameters<typeof applyShares>[0]> = {}) => applyShares({
      entries: async () => at.lines, salt: "salt", flag, faces: ["owner", "ben", "cy"].map((key, n) => ({ handleIndex: n, key, petname: key, group: `g${n}`, catalog: async () => halves[n]! })),
      grant: async (g) => give(locks.bag, "bag", g.grantee, g.access, g.landed) ? { locks: ["bag"] } : { locks: ["bag"], gone: true as const },
      revoke: async (g) => locks.bag.delete(g.grantee),
      sits: async (_owner, grantee, asked) => asked.some((name) => locks[name as "bag" | "layer"].has(grantee)),
      workingLayer: async (entry, _owner, members, ends) => {
        if (entry.slug === at.refuses) throw new Error("seat-needs-a-hand");
        for (const n of [...locks.layer.keys()]) if (ends === "all" || ends.includes(`g${n}`)) locks.layer.delete(n);
        const gone = members.filter((m) => !give(locks.layer, "layer", m.handleIndex, m.access === "write" ? "edit" : "read", m.landed)).map((m) => m.group);
        return { slug: entry.slug, members: members.length, removed: [], locks: ["layer"], gone };
      },
      landed: { read: async () => new Map(memory), rest: async (share, one) => void memory.set(share, one), line: () => true, goesOn: () => false }, ...more,
    });
    return { at, land, memory };
  };
  const both = (): { bag: Lock; layer: Lock } => ({ bag: new Map(), layer: new Map() });
  const line = (read: string, write = "", slug = "notes"): ShareEntry => ({ slug, kind: "wiki", owner: "owner", read, write });
  const ben = (locks: { bag: Lock; layer: Lock }) => [locks.bag.get(1), locks.layer.get(1)];

  test("one device ends a guest, and the other lands its unchanged line: the guest stays out until a person names them", async () => {
    const locks = both(), desktop = device(locks, [line("ben")]);
    await desktop.land(); expect(ben(locks)).toEqual(["read", "read"]);
    locks.bag.delete(1); locks.layer.delete(1);
    for (const turn of ["at once", "and at every landing after"]) expect(await desktop.land(), turn).toMatchObject({ endedElsewhere: [{ slug: "owner/notes", kind: "wiki", grantee: 1 }] });
    desktop.at.lines = [line("", "ben")]; await desktop.land(); expect(ben(locks), "a turned right names nobody afresh").toEqual([undefined, undefined]);
    desktop.at.lines = [line("ben")]; await desktop.land({ afresh: [{ slug: "owner/notes", grantee: 1 }] }); expect(ben(locks)).toEqual(["read", "read"]);
  });

  test("a right another device turned stays as the lock gives it, and a line a person turned acts on both locks", async () => {
    const locks = both(), desktop = device(locks, [line("ben")]);
    await desktop.land(); locks.bag.set(1, "edit"); locks.layer.set(1, "edit"); await desktop.land(); expect(ben(locks)).toEqual(["edit", "edit"]);
    desktop.at.lines = [line("", "ben")]; await desktop.land(); desktop.at.lines = [line("ben")];
    await desktop.land({ retract: [{ slug: "owner/notes", grantee: 1 }] }); expect(ben(locks), "a seat this landing ended itself").toEqual(["read", "read"]);
  });

  test("a wiki that waits on a person keeps no other from resting what it seated, and the refusal still speaks", async () => {
    const locks = both(), desktop = device(locks, [line("ben"), line("ben", "", "diary")]);
    desktop.at.refuses = "notes";
    await expect(desktop.land()).rejects.toThrow("seat-needs-a-hand");
    expect([...desktop.memory.get("owner/diary")!.seats.get("ben")!.keys()].sort()).toEqual(["bag", "layer"]);
    expect([...desktop.memory.get("owner/notes")!.seats.get("ben")!.keys()], "the layer that refused seated nobody").toEqual(["bag"]);
    desktop.at.refuses = ""; locks.layer.delete(1); desktop.at.lines = [line("ben")];
    expect((await desktop.land()).endedElsewhere, "a lock nobody asked on tells of no ending").toBeUndefined(); expect(locks.layer.get(1)).toBe("read");
  });

  test("RED: a wiki's first line names whom the household default still seats, where the file alone narrowed it", async () => {
    const locks = both(), desktop = device(locks, [line("ben cy")]), byDefault = { landed: { read: async () => new Map(desktop.memory), rest: async (share: string, one: LandedShare) => void desktop.memory.set(share, one), line: () => false, goesOn: () => false } };
    expect((await desktop.land(byDefault)).endingsOwed).toBeUndefined(); expect(ben(locks)).toEqual(["read", "read"]);
    desktop.at.lines = [line("cy")];
    expect((await desktop.land(byDefault)).endingsOwed, "CONTROL: the default itself ends nobody and owes nobody").toBeUndefined();
    expect((await desktop.land()).endingsOwed).toEqual([{ slug: "owner/notes", kind: "wiki", grantee: 1 }]);
  });

  test("a name that left the file keeps its seat and gets named while the lock holds it; the line that names it ends it", async () => {
    const locks = both(), desktop = device(locks, [line("ben cy")]);
    await desktop.land(); desktop.at.lines = [line("cy")];
    expect((await desktop.land()).endingsOwed).toEqual([{ slug: "owner/notes", kind: "wiki", grantee: 1 }]); expect(ben(locks)).toEqual(["read", "read"]);
    expect((await desktop.land({ retract: [{ slug: "owner/notes", grantee: 1 }] })).endingsOwed).toBeUndefined(); expect(ben(locks)).toEqual([undefined, undefined]);
    desktop.at.lines = [];
    expect((await desktop.land()).endingsOwed, "an emptied file ends nobody").toEqual([{ slug: "owner/notes", kind: "wiki", grantee: 2, whole: true }]);
    await desktop.land({ unshare: ["owner/notes"] }); expect([locks.bag.size, locks.layer.size]).toEqual([0, 0]);
    expect((await desktop.land()).endingsOwed).toBeUndefined();
  });

  test("a memory that does not read opens nothing and says so; a line that shares it by name opens it", async () => {
    const locks = both(), desktop = device(locks, [line("ben cy")]);
    desktop.memory.set("owner/notes", { entry: { slug: "notes", kind: "wiki", owner: "owner" }, line: true, seats: new Map(), torn: true });
    expect((await desktop.land()).unremembered).toEqual(["owner/notes"]); expect([locks.bag.size, locks.layer.size]).toEqual([0, 0]);
    expect((await desktop.land({ afresh: [{ slug: "owner/notes", grantee: 1 }] })).unremembered).toBeUndefined(); expect([...locks.bag.keys()]).toEqual([1, 2]);
  });

  test("a memory that does not read for a share that left the file gets named too: whoever it let in sits on", async () => {
    const locks = both(), desktop = device(locks, []);
    desktop.memory.set("owner/notes", { entry: { slug: "notes", kind: "wiki", owner: "owner" }, line: true, seats: new Map(), torn: true });
    const landed = await desktop.land(); expect([landed.unlisted, landed.unremembered]).toEqual([["owner/notes"], undefined]);
  });

  test("a wiki that refuses silences no ending owed on another, and a share this device ended tells of no other device", async () => {
    const locks = both(), desktop = device(locks, [line("ben"), line("cy", "", "diary")]), said: string[] = [];
    await desktop.land(); desktop.at.refuses = "notes"; desktop.at.lines = [line("ben")];
    await expect(desktop.land({ log: (one) => said.push(one) })).rejects.toThrow("seat-needs-a-hand"); expect(said.join("\n")).toContain("left the line for owner/diary");
    desktop.at.refuses = ""; await desktop.land({ unshare: ["owner/notes", "owner/diary"] }); expect(ben(locks)).toEqual([undefined, undefined]);
    expect((await desktop.land()).endedElsewhere, "the same line still stands").toBeUndefined();
  });

  test("a guest another device's word holds gets named with every lock it sits on, for the card to end; once the card ended it, the same line lands", async () => {
    const locks = both(), desktop = device(locks, [line("ben cy")]), circle = "g1"; await desktop.land();
    let byLaptop = true;
    const land = (more: object) => desktop.land({
      revoke: async (g) => { if (byLaptop && g.grantee === 1) throw new SeatNeedsCard(circle, ["bag"], null); return locks.bag.delete(g.grantee); },
      workingLayer: async (entry, _owner, members) => { if (!byLaptop) locks.layer.delete(1); return { slug: entry.slug, members: members.length, removed: [], locks: ["layer"], ...(byLaptop ? { held: new Map([[circle, ["layer"]]]) } : {}) }; }, ...more,
    });
    desktop.at.lines = [line("cy")];
    const out = { retract: [{ slug: "owner/notes", grantee: 1 }] }, held = { slug: "owner/notes", kind: "wiki", owner: 0, grantee: 1, circle, locks: ["bag", "layer"] };
    expect(await land(out)).toMatchObject({ cardEnds: [held], stillGranted: [{ slug: "owner/notes", grantee: 1 }], retracted: 0 });
    desktop.at.lines = [line("ben cy")];
    expect(await land({ unshare: ["owner/notes"] })).toMatchObject({ cardEnds: [held], standing: ["owner/notes"] });
    byLaptop = false; locks.bag.delete(1); desktop.at.lines = [line("cy")];
    const landed = await land(out); expect(landed.cardEnds).toBeUndefined(); expect(landed.stillGranted ?? []).toEqual([]);
  });

  test("a lit face whose own list does not open waits as a shut one does, on both roads, and the next landing seats it", async () => {
    const locks = both(), desktop = device(locks, [line("ben cy")]), open = (ben: boolean) => ["owner", "ben", "cy"].map((key, n) => ({ handleIndex: n, key, petname: key, group: `g${n}`, catalog: async () => n === 1 && !ben ? null : n === 0 ? half({ [NOTES]: "automerge:notesDoc" }) : half() }));
    expect(await desktop.land({ faces: open(false) })).toMatchObject({ pending: 1 }); expect([ben(locks), locks.layer.get(2)]).toEqual([[undefined, undefined], "read"]);
    await desktop.land({ faces: open(true) }); expect(ben(locks)).toEqual(["read", "read"]);
  });

  test("a guest another device ended leaves no ending owed once the file drops them, and a share that goes on elsewhere owes none", async () => {
    const locks = both(), desktop = device(locks, [line("ben")]);
    await desktop.land(); locks.bag.delete(1); locks.layer.delete(1); desktop.at.lines = [line("")];
    expect((await desktop.land()).endingsOwed).toBeUndefined(); expect(desktop.memory.get("owner/notes")!.seats.size).toBe(0);
    const moved = device(both(), [line("ben")]); await moved.land(); moved.at.lines = [];
    expect((await moved.land({ landed: { read: async () => new Map(moved.memory), rest: async () => {}, line: () => true, goesOn: () => true } })).endingsOwed).toBeUndefined();
  });

  test("RED SA15 — the landing grants the face whose key the entry names, whatever word it wears today, and never the face that took its old word", async () => {
    const [HERON, MOTH] = ["1b1b1b1b-0000-4000-8000-000000000001", "2c2c2c2c-0000-4000-8000-000000000002"];
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" }), grants: number[] = [];
    const out = await applyShares({
      entries: async () => [{ slug: "notes", kind: "bag", read: HERON, write: "" }], salt: "salt", flag,
      faces: [
        { handleIndex: 0, key: "owner", petname: "owner", group: "g0", catalog: async () => ownerHalf },
        { handleIndex: 1, key: HERON, petname: "crane", group: "g1", catalog: async () => half() },
        { handleIndex: 2, key: MOTH, petname: "heron", group: "g2", catalog: async () => half() },
      ],
      grant: async (g) => { grants.push(g.grantee); },
    });
    expect(grants).toEqual([1]);
    expect(out.waiting).toEqual([]);
  });

  test("RED SA14 — a face that made its own `notes` and gets handed another maker's holds both, each whole: its own under the word, the handed one under the slug its key computes, seated and named alike whether its half opened at once or at its own wear; a replay moves nothing; CONTROL: a face with none takes it under that same slug", async () => {
    const RECIPE = recipeUri("catalog", "notes");
    const recipeOf = (bags: string) => storedLarRecord(RECIPE, { text: JSON.stringify({ bags: [bags] }), kind: "recipe" }, "test") as never;
    const land = async (own: Record<string, string>, shut: boolean) => {
      const ownerHalf = half({ [NOTES]: "automerge:theirNotes" }), granteeHalf = half(own);
      ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeOf("theirs"); });
      if (own[MY_NOTES]) granteeHalf.change((d) => { d.tiddlers[MY_RECIPE] = recipeOf("mine"); });
      const mine = () => JSON.stringify([granteeHalf.doc().tiddlers[MY_NOTES], granteeHalf.doc().tiddlers[MY_RECIPE]]);
      const before = mine(), seats: number[] = [], guests: Array<[string, number[]]> = [];
      const run = (readerLit = true) => applyShares({
        entries: async () => [{ slug: "notes", kind: "wiki", read: "reader", write: "reader", owner: "owner" }], salt: "salt",
        faces: [
          { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf },
          { handleIndex: 1, key: "reader", petname: "the reader", group: readerLit ? "g1" : null, catalog: async () => (readerLit ? granteeHalf : null) },
        ],
        grant: async (g) => { const fresh = !seats.includes(g.grantee); seats.push(g.grantee); return { fresh, locks: ["theirLock"] }; },
        workingLayer: async (entry, owner, members) => { guests.push([owner.handedAs, members.map((m) => m.handleIndex)]); return { slug: entry.slug, members: members.length, removed: [] }; },
        flag: { set: async () => {}, clear: async () => {} },
      });
      if (shut) await run(false);
      const out = await run(), whole = JSON.stringify(granteeHalf.doc().tiddlers);
      const again = await run();
      return { out, again, seats, guests, unmoved: mine() === before, still: JSON.stringify(granteeHalf.doc().tiddlers) === whole, doc: granteeHalf.doc() };
    };
    for (const shut of [false, true]) for (const own of [{ [MY_NOTES]: "automerge:myNotes" }, {}] as Record<string, string>[]) {
      const at = await land(own, shut), what = `${shut ? "after a wait" : "at once"}, ${own[MY_NOTES] ? "beside its own" : "CONTROL: with none of its own"}`;
      expect([at.unmoved, at.still], `${what}: its own keeps every byte, and a replay moves nothing`).toEqual([true, true]);
      expect([at.out.kept, at.again.moved], what).toEqual([undefined, 0]);
      expect(JSON.stringify(at.doc.tiddlers[THEIR_NOTES]), what).toContain("automerge:theirNotes");
      expect(Object.keys(at.doc.tiddlers).sort(), what).toEqual([...(own[MY_NOTES] ? [MY_NOTES, MY_RECIPE] : []), THEIR_NOTES, THEIR_RECIPE].sort());
      expect(handedWikisOf(at.doc), what).toEqual([{ slug: THEIRS, maker: "owner" }]);
      expect(handedLocks(at.doc.tiddlers[THEIR_NOTES] as never), what).toEqual(["theirLock"]);
      expect([at.seats.length > 0, at.guests.at(-1)], `${what}: the reader takes its seat, and the layer reads under the same id`).toEqual([true, [THEIRS, [1]]]);
    }
  });

  test("RED: a shared BAG lands under its maker's id beside one the reader made, and the reader's own keeps every byte", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:theirNotes" }), granteeHalf = half({ [MY_NOTES]: "automerge:myNotes" }), before = JSON.stringify(granteeHalf.doc().tiddlers[MY_NOTES]);
    const out = await applyShares({ entries: async () => entries, faces: twoFaces(ownerHalf, granteeHalf), salt: "salt", flag, grant: async () => ({ fresh: true, locks: ["lock-a"] }) });
    expect(out).toMatchObject({ granted: 1, pending: 0 });
    expect(JSON.stringify(granteeHalf.doc().tiddlers[MY_NOTES])).toBe(before);
    expect(JSON.stringify(granteeHalf.doc().tiddlers[THEIR_NOTES])).toContain("automerge:theirNotes");
    expect([handedWikisOf(granteeHalf.doc()), handedBagsMeant(granteeHalf.doc(), THEIRS)], "a bag lists as no wiki").toEqual([[], [THEIR_NOTES]]);
  });

  test("RED SA20 — a wiki that stacks its maker's other bag goes on naming it by its id: a gap until it gets shared, then the maker's, and the reader's own bag never", async () => {
    const COOKING = bagUri("cooking"), MY_COOKING = bagUri("my-cooking"), LENT = bagUri("tools"), RECIPE = recipeUri("catalog", "notes"), REALM = bagUri("commons");
    const ownerHalf = half({ [NOTES]: "automerge:theirNotes", [COOKING]: "automerge:theirCooking" }), granteeHalf = half({ [MY_COOKING]: "automerge:myCooking" });
    ownerHalf.change((d) => {
      d.tiddlers[RECIPE] = storedLarRecord(RECIPE, { "bag-stack": [bagUri("lararium"), COOKING, LENT, REALM, NOTES].join(" "), kind: "recipe" }, "test") as never;
      d.tiddlers[LENT] = storedRecord(handedEntry(plainRecordOrNull(storedLarRecord(LENT, { text: "automerge:tools" }, "test") as never)!, ["lock-t"], "third", true)) as never;
    });
    const mine = JSON.stringify(granteeHalf.doc().tiddlers[MY_COOKING]), wiki: ShareEntry = { slug: "notes", kind: "wiki", read: "writer", write: "", owner: "owner" };
    const land = (standing: ShareEntry[]) => applyShares({ entries: async () => standing, faces: twoFaces(ownerHalf, granteeHalf), salt: "salt", flag, ofRealm: (bag) => bag === REALM, grant: async () => ({ fresh: true, locks: ["lock-a"] }) });
    const first = await land([wiki]);
    expect(first.stayHome).toEqual([{ slug: "notes", bag: "cooking", grantee: 1 }, { slug: "notes", bag: LENT.slice(bagUri("").length), grantee: 1, lent: true }]);
    expect(String(plainRecordOrNull(granteeHalf.doc().tiddlers[THEIR_RECIPE] as never)!.tiddler["bag-stack"])).toBe([bagUri("lararium"), COOKING, LENT, REALM, THEIR_NOTES].join(" "));
    expect(granteeHalf.doc().tiddlers[COOKING], "no share of it stands").toBeUndefined();
    const second = await land([wiki, { slug: "cooking", kind: "bag", read: "writer", write: "", owner: "owner" }]);
    expect(second.stayHome?.map((one) => one.bag), "the lent bag alone stays home").toEqual([LENT.slice(bagUri("").length)]);
    expect(JSON.stringify(granteeHalf.doc().tiddlers[COOKING])).toContain("automerge:theirCooking");
    expect(JSON.stringify(granteeHalf.doc().tiddlers[MY_COOKING]), "the reader's own keeps every byte").toBe(mine);
  });

  test("RED SA18 — two devices of one face apart, one handed the wiki before it made its own and one after, meet with both wikis whole under one pair of ids", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:theirNotes" });
    ownerHalf.change((d) => { const at = recipeUri("catalog", "notes"); d.tiddlers[at] = storedLarRecord(at, { text: "{}", kind: "recipe" }, "test") as never; });
    const began = Automerge.from(emptyLarDoc() as unknown as Record<string, unknown>);
    const device = (actor: string) => {
      let doc = Automerge.clone(began, { actor });
      return { doc: () => doc as unknown as LarDoc, change: (fn: (d: LarDoc) => void) => { doc = Automerge.change(doc, fn as never); }, raw: () => doc };
    };
    const hear = (at: ReturnType<typeof device>) => applyShares({
      entries: async () => [{ slug: "notes", kind: "wiki", read: "writer", write: "", owner: "owner" }], salt: "salt", flag, grant: async () => ({ fresh: true, locks: ["lock-a"] }),
      faces: twoFaces(ownerHalf, at as unknown as ReturnType<typeof half>),
    });
    const make = (at: ReturnType<typeof device>) => at.change((d) => { for (const title of [MY_NOTES, MY_RECIPE]) d.tiddlers[title] = storedLarRecord(title, { text: "automerge:myNotes" }, "test") as never; });
    const first = device("aa"), second = device("bb");
    await hear(first); make(first);
    make(second); await hear(second);
    const texts = (doc: unknown) => Object.fromEntries(Object.entries((doc as LarDoc).tiddlers).filter(([title]) => title === MY_NOTES || title === THEIR_NOTES).map(([title, entry]) => [title, String((plainRecordOrNull(entry as never))!.tiddler.text)]));
    const met = [Automerge.merge(Automerge.clone(first.raw()), second.raw()), Automerge.merge(Automerge.clone(second.raw()), first.raw())];
    for (const doc of met) {
      expect(texts(doc)).toEqual({ [MY_NOTES]: "automerge:myNotes", [THEIR_NOTES]: "automerge:theirNotes" });
      expect(handedWikisOf(doc as unknown as LarDoc)).toEqual([{ slug: THEIRS, maker: "owner" }]);
      expect(madeItsOwn(doc as unknown as LarDoc, MINE)).toBe(true);
    }
  });

  test("RED SA19 — two makers each hand one face a wiki they publish as `notes`: both land, each under its own id", async () => {
    const reader = half({});
    const out = await applyShares({
      entries: async () => ["zero", "one"].map((owner) => ({ slug: `notes-${owner}`, handle: "notes", kind: "wiki" as const, read: "two", write: "", owner })), salt: "salt", flag, grant: async () => ({ fresh: true, locks: [] }),
      faces: ["zero", "one", "two"].map((key, handleIndex) => ({ handleIndex, key, petname: key, group: `g${handleIndex}`, catalog: async () => handleIndex < 2 ? half({ [bagUri(`notes-${key}`)]: `automerge:${key}` }) : reader })),
    });
    expect(out.granted).toBe(2);
    expect(Object.keys(reader.doc().tiddlers).sort()).toEqual([bagUri("notes-zero"), bagUri("notes-one")].sort());
  });

  test("RED SA16 — two faces each share a bag of their own: each landing grants its maker's document, a reader of both reads each under its own id, and one unshare leaves the other", async () => {
    const halves = [half({ [bagUri("notes-zero")]: "automerge:zero" }), half({ [bagUri("notes-one")]: "automerge:one" }), half({}), half({})];
    const NAMES = ["zero", "one", "two", "three"];
    const entries: ShareEntry[] = [
      { slug: "notes-zero", kind: "bag", read: "two", write: "", owner: "zero" },
      { slug: "notes-one", kind: "bag", read: "two three", write: "", owner: "one" },
    ];
    const granted: string[] = [], revoked: string[] = [];
    const land = (standing: ShareEntry[], unshare?: string[]) => applyShares({
      entries: async () => standing, salt: "salt",
      faces: NAMES.map((key, handleIndex) => ({ handleIndex, key, petname: key, group: `g${handleIndex}`, catalog: async () => halves[handleIndex]! })),
      grant: async (g) => { granted.push(`${g.owner}>${g.grantee}`); return { fresh: true, locks: [] }; },
      revoke: async (g) => { revoked.push(`${g.owner}>${g.grantee}`); },
      flag: { set: async () => {}, clear: async () => {} },
      ...(unshare ? { unshare } : {}),
    });
    const textsAt = (at: number) => ["zero", "one"].map((maker) => tiddlerText(halves[at]!.doc().tiddlers[bagUri(`notes-${maker}`)]));
    await land(entries);
    expect(granted.sort()).toEqual(["0>2", "1>2", "1>3"]);
    expect([2, 3].map(textsAt)).toEqual([["automerge:zero", "automerge:one"], [null, "automerge:one"]]);
    expect([0, 1].map((at) => Object.keys(halves[at]!.doc().tiddlers)), "each maker's own catalog stays as it stood").toEqual([[bagUri("notes-zero")], [bagUri("notes-one")]]);
    expect(await land(entries), "a replay moves nothing").toMatchObject({ granted: 3 });

    await land(entries, ["zero/notes-zero"]);
    expect(revoked, "one entry leaves and the other's grants stand").toEqual(["0>2"]);
  });

  test("CONTROL SA17 — a sibling face reaching a household realm wiki stands in its owner's one document: at the landing, at a replay, and on a second device that heard the share apart", async () => {
    const ID = idOf("notes"), owner = half({ [bagUri(ID)]: "automerge:ours" }), first = half({}), second = half({});
    const land = async (sibling: ReturnType<typeof half>) => applyShares({
      entries: async () => householdShareEntries([], [ID], () => "owner", [], () => "notes"), salt: "salt",
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => owner },
        { handleIndex: 1, key: "sibling", petname: "the sibling", group: "g1", catalog: async () => sibling },
      ],
      grant: async () => ({ fresh: true, locks: ["ours"] }), flag: { set: async () => {}, clear: async () => {} },
    });
    const standing = (sibling: ReturnType<typeof half>) => JSON.parse(JSON.stringify(sibling.doc().tiddlers[bagUri(ID)])) as { tiddler: { text: unknown } };
    for (const device of [first, second]) {
      expect(await land(device)).toMatchObject({ granted: 1, pending: 0 });
      const before = JSON.stringify(device.doc().tiddlers);
      await land(device);
      expect(JSON.stringify(device.doc().tiddlers), "a replay moves nothing").toBe(before);
      expect(madeItsOwn(device.doc(), ID)).toBe(false);
      const names = bookReader({ mine: bookOf(), handed: handedWikisOf(device.doc()) });
      expect(placeAt("notes", names), "the sibling types the wiki's own word and reaches it").toBe(ID);
    }
    expect(standing(first), "both devices name one document under one entry").toEqual(standing(second));
    expect(JSON.stringify(standing(first).tiddler.text)).toContain("automerge:ours");
  });
});
