/**
 * share-apply — the share config lands by reference and delegation, never a copy.
 *
 *   SA1 — owner and grantee both lit: the grantee's catalog half takes the owner's entry (its ONE document's url), the owner's
 *         hive delegates (edit for a writer), and no flag stands
 *   SA2 — the grantee stands shut: nothing lifts, an opaque flag stands (it names no face, no bag), and the next light lands it
 *         and clears the flag
 *   SA3 — a house canon bag owes no grant (it rests in the Kahu realm); a word no face answers to waits, named
 *   SA9 — a HOUSE CANON wiki's entry delegates no canon, yet hands each grantee the wiki's recipe entry by the one carry and lift
 *         a bag entry rides, so the grantee reaches the wiki (the referee walk's `wiki-unreached` under a written share); a
 *         shut grantee waits behind its flag, a replay moves nothing, and an unshare takes the carry back
 *   SA10 — while the ledger binds no working layer, only a NAMED owner (the entry's, or the canon entry's minter) hands the recipe
 *         on or founds the realm: a grantee's replay does neither
 *   SA11 — an unshare drops the carry of every face the entry names, the recipe's holder worn or not
 *   SA12 — a carried entry refreshes: a landing replayed after the owner changed the entry hands the grantee the new entry (the
 *         grantee's open half takes it, or its next wear lifts it over the stale copy); an unchanged entry moves nothing
 */
import { describe, expect, test } from "vitest";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import * as Automerge from "@automerge/automerge";
import { derivedIslandLabels, islandBookOfRecords } from "@lararium/mesh/island";
import { handedSlugOf, handedWikisOf } from "@lararium/mesh/handed-wiki";
import { seatHouseCanon } from "@lararium/mesh/kahu-canon-reach";
import { setFields, storedLarRecord, storedRecord } from "@lararium/mesh/stored-record";
import { plainRecordOrNull } from "@lararium/mesh/stored-value";
import { householdShareEntries, SHARE_PENDING_PREFIX, type ShareEntry } from "@lararium/mesh/share-config";
import { applyShares, handedEntry, handedLocks, madeItsOwn, type ShareLitFace } from "../src/share-apply.js";

const NOTES = bagUri("notes"), SDM = bagUri("sdm");
/** Where a reader's catalog names the owner's `notes`: under the slug its key computes. */
const THEIRS = handedSlugOf("owner", "notes"), THEIR_NOTES = bagUri(THEIRS), THEIR_RECIPE = recipeUri("catalog", THEIRS);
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
  test("SA1 — both lit: the entry lifts by reference and the owner delegates", async () => {
    const r = rig({ granteeLit: true });
    const out = await r.run(true);
    expect(out).toMatchObject({ granted: 1, pending: 0 });
    expect(JSON.stringify(r.granteeHalf.doc().tiddlers[NOTES])).toContain("automerge:notesDoc");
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

  test("RED SA4 — the grantee stands LIT beside the worn owner, and its catalog half opens only while IT stands worn: the grant delegates now, its entry carries in the control document, and the grantee's own wear lifts it", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
    const granteeHalf = half();
    const flags = new Set<string>();
    const grants: Array<Record<string, unknown>> = [];
    const carried = new Map<string, { group: string; bag: string; entry: unknown }>();
    const carry = {
      put: async (group: string, bag: string, entry: unknown) => { carried.set(`${group}\n${bag}`, { group, bag, entry }); },
      list: async (group: string) => [...carried.values()].filter((c) => c.group === group).map((c) => ({ bag: c.bag, entry: c.entry as never })),
      clear: async (group: string, bag: string) => { carried.delete(`${group}\n${bag}`); },
    };
    const entries: ShareEntry[] = [{ slug: "notes", kind: "bag", read: "reader", write: "reader" }];
    // `worn` names the one face whose catalog half this island opens; a lit sibling's half answers null, at once.
    const run = (worn: 0 | 1) => applyShares({
      entries: async () => entries, salt: "salt", carry,
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => (worn === 0 ? ownerHalf : null) },
        { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => (worn === 1 ? granteeHalf : null) },
      ],
      grant: async (g) => { grants.push({ ...g }); },
      flag: { set: async (t) => { flags.add(t); }, clear: async (t) => { flags.delete(t); } },
    });
    // The owner worn: the delegation lands and the entry carries; nothing waits behind a shut face, for none stands shut.
    expect(await run(0)).toMatchObject({ granted: 1, pending: 0, carried: 1, lifted: 0 });
    expect(grants).toEqual([{ share: "notes", bag: NOTES, owner: 0, grantee: 1, access: "edit", ownerGroup: "g0", granteeGroup: "g1" }]);
    expect(flags.size).toBe(0);
    expect(granteeHalf.doc().tiddlers[NOTES], "no byte of the grantee's sealed half moved while another face stood worn").toBeUndefined();
    expect([...carried.values()].map((c) => `${c.group} ${c.bag}`)).toEqual([`g1 ${NOTES}`]);
    // Idempotent: the same landing again carries the same one entry and delegates through the same door.
    expect(await run(0)).toMatchObject({ granted: 1, pending: 0, carried: 1 });
    expect(carried.size).toBe(1);
    // The grantee worn: its own half takes the carried entry by reference, and the carry leaves the control document.
    expect(await run(1)).toMatchObject({ lifted: 1, pending: 0 });
    expect(JSON.stringify(granteeHalf.doc().tiddlers[NOTES])).toContain("automerge:notesDoc");
    expect(carried.size).toBe(0);
    // A replay lifts nothing.
    expect(await run(1)).toMatchObject({ lifted: 0 });
  });

  test("RED SA5 — a WIKI entry hands the grantee the wiki's recipe entry beside its canon's, so the grantee mounts the wiki: both carry, both lift", async () => {
    const RECIPE = recipeUri("catalog", "notes");
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = storedLarRecord(RECIPE, { text: "{\"bags\":[]}", kind: "recipe" }, "test") as never; });
    const granteeHalf = half();
    const carried = new Map<string, { group: string; bag: string; entry: unknown }>();
    const carry = {
      put: async (group: string, bag: string, entry: unknown) => { carried.set(`${group}\n${bag}`, { group, bag, entry }); },
      list: async (group: string) => [...carried.values()].filter((c) => c.group === group).map((c) => ({ bag: c.bag, entry: c.entry as never })),
      clear: async (group: string, bag: string) => { carried.delete(`${group}\n${bag}`); },
    };
    const entries: ShareEntry[] = [{ slug: "notes", kind: "wiki", read: "reader", write: "" }];
    const run = (worn: 0 | 1) => applyShares({
      entries: async () => entries, salt: "salt", carry,
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => (worn === 0 ? ownerHalf : null) },
        { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => (worn === 1 ? granteeHalf : null) },
      ],
      grant: async () => {},
      flag: { set: async () => {}, clear: async () => {} },
    });
    expect(await run(0)).toMatchObject({ granted: 1, carried: 1, pending: 0 });
    expect([...carried.values()].map((c) => c.bag).sort()).toEqual([THEIR_NOTES, THEIR_RECIPE].sort());
    // The wiki arrives whole: no change leaves its recipe standing without the document it names, whichever entry the carry lists first.
    const seen: boolean[] = [], land = granteeHalf.change.bind(granteeHalf);
    granteeHalf.change = ((fn: never) => { const landed = land(fn); const held = granteeHalf.doc().tiddlers; seen.push(THEIR_NOTES in held === THEIR_RECIPE in held); return landed; }) as never;
    expect(await run(1)).toMatchObject({ lifted: 2 });
    expect(seen, "one change brings both entries").toEqual([true]);
    expect(JSON.stringify(granteeHalf.doc().tiddlers[THEIR_RECIPE])).toContain("recipe");
    expect(JSON.stringify(granteeHalf.doc().tiddlers[THEIR_NOTES])).toContain("automerge:notesDoc");
    // CONTROL: both halves open in one island (a rig, or a face that holds both): the recipe entry lands directly.
    const direct = half();
    await applyShares({
      entries: async () => entries, salt: "salt",
      faces: [{ handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf }, { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => direct }],
      grant: async () => {}, flag: { set: async () => {}, clear: async () => {} },
    });
    expect(Object.keys(direct.doc().tiddlers).sort()).toEqual([THEIR_NOTES, THEIR_RECIPE].sort());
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

  test("RED SA8 — a face the entry names as a reader never acts as the bag's owner: under the grantee's own wear its half names the bag by reference, the entry names another face as owner, and the landing owes nothing (a walked hearth logged `grant notes h2 -> h0`); CONTROL: under the owner's wear the grant lands", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
    const granteeHalf = half({ [NOTES]: "automerge:notesDoc" });
    const grants: Array<[number, number]> = [];
    const entries: ShareEntry[] = [{ slug: "notes", kind: "wiki", read: "reader other", write: "", owner: "owner" }];
    const run = (worn: 0 | 1) => applyShares({
      entries: async () => entries, salt: "salt",
      carry: { put: async () => {}, list: async () => [], clear: async () => {} },
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => (worn === 0 ? ownerHalf : null) },
        { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => (worn === 1 ? granteeHalf : null) },
        { handleIndex: 2, key: "other", petname: "the other", group: "g2", catalog: async () => null },
      ],
      grant: async (g) => { grants.push([g.owner, g.grantee]); return { fresh: true }; },
      flag: { set: async () => {}, clear: async () => {} },
    });
    expect(await run(1)).toMatchObject({ granted: 0, pending: 0, moved: 0 });
    expect(grants, "the reader delegates nothing, to the owner or to another reader").toEqual([]);
    expect(await run(0)).toMatchObject({ granted: 2 });
    expect(grants).toEqual([[0, 1], [0, 2]]);
  });

  test("RED SA9 — a HOUSE CANON wiki's entry hands each grantee the wiki's recipe entry (no delegation: canon reads from the floor), through the carry and the wear's lift a bag entry rides; a shut grantee waits behind its flag and lands at its light; a replay moves nothing; an unshare takes the carry back", async () => {
    seatHouseCanon(["referee"]);
    try {
      const REFEREE = bagUri("referee"), RECIPE = recipeUri("catalog", "referee");
      const ownerHalf = half({ [REFEREE]: "automerge:refereeCanon" });
      ownerHalf.change((d) => { d.tiddlers[RECIPE] = storedLarRecord(RECIPE, { text: "{\"bags\":[]}", kind: "recipe" }, "test") as never; });
      const granteeHalf = half();
      const flags = new Set<string>();
      const grants: Array<Record<string, unknown>> = [];
      const carried = new Map<string, { group: string; bag: string; entry: unknown }>();
      const carry = {
        put: async (group: string, bag: string, entry: unknown) => { carried.set(`${group}\n${bag}`, { group, bag, entry }); },
        list: async (group: string) => [...carried.values()].filter((c) => c.group === group).map((c) => ({ bag: c.bag, entry: c.entry as never })),
        clear: async (group: string, bag: string) => { carried.delete(`${group}\n${bag}`); },
      };
      const entries: ShareEntry[] = [{ slug: "referee", kind: "wiki", read: "owner referee", write: "referee" }];
      const run = (worn: 0 | 2, opts: { granteeLit?: boolean; unshare?: string[] } = {}) => applyShares({
        entries: async () => entries, salt: "salt", carry,
        faces: [
          { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => (worn === 0 ? ownerHalf : null) },
          { handleIndex: 2, key: "referee", petname: "the referee", group: opts.granteeLit === false ? null : "g2", catalog: async () => (worn === 2 && opts.granteeLit !== false ? granteeHalf : null) },
        ],
        grant: async (g) => { grants.push({ ...g }); return { fresh: true }; },
        revoke: async () => {},
        lander: worn,
        ...(opts.unshare ? { unshare: opts.unshare } : {}),
        flag: { set: async (t) => { flags.add(t); }, clear: async (t) => { flags.delete(t); }, has: async (t) => flags.has(t) },
      });
      // The grantee SHUT: the hand-over waits behind an opaque flag, named by the count; nothing carries, nothing delegates.
      expect(await run(0, { granteeLit: false })).toMatchObject({ granted: 0, pending: 1, carried: 0 });
      expect(flags.size).toBe(1);
      expect([...flags][0]).not.toMatch(/referee|owner/);
      // Its light, the owner worn: the recipe entry carries for the grantee's own wear, the flag clears, and no delegation rides.
      expect(await run(0)).toMatchObject({ granted: 1, pending: 0, carried: 1, moved: 1 });
      expect(flags.size).toBe(0);
      expect(grants, "house canon delegates nothing: every face reads it from the floor").toEqual([]);
      expect([...carried.values()].map((c) => `${c.group} ${c.bag}`), "the recipe entry alone carries; the canon's entry stays the owner's").toEqual([`g2 ${RECIPE}`]);
      // Idempotent: the same landing again holds the same one carry.
      expect(await run(0)).toMatchObject({ granted: 1, carried: 1 });
      expect(carried.size).toBe(1);
      // The grantee worn: its own half takes the recipe entry, and the carry leaves.
      expect(await run(2)).toMatchObject({ lifted: 1, pending: 0 });
      expect(JSON.stringify(granteeHalf.doc().tiddlers[RECIPE])).toContain("recipe");
      expect(granteeHalf.doc().tiddlers[REFEREE]).toBeUndefined();
      expect(carried.size).toBe(0);
      // CONTROL: both halves open in one island: the recipe entry lands directly, once; a replay writes nothing more.
      const direct = half();
      const both = () => applyShares({
        entries: async () => entries, salt: "salt",
        faces: [{ handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => ownerHalf }, { handleIndex: 2, key: "referee", petname: "the referee", group: "g2", catalog: async () => direct }],
        grant: async () => ({ fresh: true }), flag: { set: async () => {}, clear: async () => {} },
      });
      expect(await both()).toMatchObject({ granted: 1, moved: 1 });
      expect(Object.keys(direct.doc().tiddlers)).toEqual([RECIPE]);
      expect(await both(), "a replay over a half that names the recipe moves nothing").toMatchObject({ granted: 1, moved: 0 });
      // THE UNSHARE TAKES THE CARRY BACK: a carried recipe entry the grantee never wore leaves, so no later wear lifts it.
      await run(0);
      expect(carried.size).toBe(1);
      expect(await run(0, { unshare: ["referee"] })).toMatchObject({ granted: 0, carried: 0, standing: [] });
      expect(carried.size).toBe(0);
    } finally { seatHouseCanon([]); }
  });

  /** A house canon wiki's rig with a ledger that binds NO working layer (a landing whose working layer threw after the grants carried). */
  function unboundRig() {
    const REFEREE = bagUri("referee"), RECIPE = recipeUri("catalog", "referee");
    const recipeEntry = () => storedLarRecord(RECIPE, { text: "{\"bags\":[]}", kind: "recipe" }, "test") as never;
    const ownerHalf = half({ [REFEREE]: "automerge:refereeCanon" });
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry(); });
    // The grantee's own wear already lifted the recipe entry: its half names the recipe and never the canon's entry.
    const granteeHalf = half();
    granteeHalf.change((d) => { d.tiddlers[RECIPE] = storedRecord(handedEntry(plainRecordOrNull(recipeEntry())!)) as never; });
    const carried = new Map<string, { group: string; bag: string; entry: unknown }>();
    const carry = {
      put: async (group: string, bag: string, entry: unknown) => { carried.set(`${group}\n${bag}`, { group, bag, entry }); },
      list: async (group: string) => [...carried.values()].filter((c) => c.group === group).map((c) => ({ bag: c.bag, entry: c.entry as never })),
      clear: async (group: string, bag: string) => { carried.delete(`${group}\n${bag}`); },
    };
    const founded: number[] = [];
    const entries: ShareEntry[] = [{ slug: "referee", kind: "wiki", read: "owner referee other", write: "referee" }];
    const run = (worn: 0 | 1 | 2 | null, opts: { unshare?: string[] } = {}) => applyShares({
      entries: async () => entries, salt: "salt", carry,
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => (worn === 0 ? ownerHalf : null) },
        { handleIndex: 1, key: "other", petname: "the other", group: "g1", catalog: async () => null },
        { handleIndex: 2, key: "referee", petname: "the referee", group: "g2", catalog: async () => (worn === 2 ? granteeHalf : null) },
      ],
      grant: async () => ({ fresh: true }), revoke: async () => {},
      ...(opts.unshare ? { unshare: opts.unshare } : {}),
      // The worn face lands the share.
      lander: worn,
      workingLayer: async (entry, owner) => { founded.push(owner.handleIndex); return { slug: entry.slug, members: 0, removed: [] }; },
      flag: { set: async () => {}, clear: async () => {} },
    });
    return { RECIPE, carried, founded, run };
  }

  test("RED SA10 — while the ledger binds no working layer, a grantee whose wear lifted a house canon wiki's recipe entry neither hands it onward nor founds the wiki's realm under itself; CONTROL: the owner who minted the canon entry hands it over and founds", async () => {
    seatHouseCanon(["referee"]);
    try {
      const r = unboundRig();
      // The grantee worn (a wear's replay of the landing): no hand-over leaves its half, and no realm founds under it.
      expect(await r.run(2)).toMatchObject({ granted: 0, carried: 0, pending: 0 });
      expect([...r.carried.keys()], "the grantee hands the recipe entry to no face").toEqual([]);
      expect(r.founded, "a grantee's replay founds no realm under itself").toEqual([]);
      // CONTROL: the owner worn, its half minted the canon's entry: it hands the recipe to the other named faces and founds.
      expect(await r.run(0)).toMatchObject({ granted: 2, carried: 2 });
      expect([...r.carried.values()].map((c) => `${c.group} ${c.bag}`).sort()).toEqual([`g1 ${r.RECIPE}`, `g2 ${r.RECIPE}`]);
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
            { handleIndex: 2, key: "referee", petname: "the referee", group: "g2", catalog: async () => null },
          ],
          carry: { put: async () => {}, list: async () => [], clear: async () => {} },
          grant: async () => ({ fresh: true }), lander: 0,
          workingLayer: async (entry, owner) => { founded.push(owner.handleIndex); return { slug: entry.slug, members: 1, removed: [] }; },
          flag: { set: async () => {}, clear: async () => {} },
        });
        return { granted: landed.granted, carried: landed.carried, founded };
      };
      expect(await run(holding(recipeEntry))).toEqual({ granted: 1, carried: 1, founded: [0] });
      expect(await run(holding(storedRecord(handedEntry(plainRecordOrNull(recipeEntry)!))))).toEqual({ granted: 0, carried: 0, founded: [] });
    } finally { seatHouseCanon([]); }
  });

  test("RED SA11 — an unshare of a house canon wiki drops the carry of every face the entry names, while no face that holds the recipe stands worn; the grantee's next wear lifts nothing", async () => {
    seatHouseCanon(["referee"]);
    try {
      const r = unboundRig();
      await r.run(0);
      expect(r.carried.size).toBe(2);
      // No face worn that holds the recipe (a third face stands worn, its half naming nothing): the unshare still drops every carry.
      await r.run(1, { unshare: ["referee"] });
      expect(r.carried.size, "every face the entry names loses its carry").toBe(0);
      expect(await r.run(2), "the grantee's next wear lifts nothing the share took back").toMatchObject({ lifted: 0 });
    } finally { seatHouseCanon([]); }
  });
  test("RED SA12 — a carried entry is no snapshot: the owner changes the wiki's recipe entry after the grantee lifted it, and the next landing hands the grantee the new entry (its next wear lifts it over the stale copy); CONTROL: both halves open, the stale copy refreshes in place, and a replay over an unchanged entry moves nothing", async () => {
    const RECIPE = recipeUri("catalog", "notes");
    const recipeEntry = (bags: string) => storedLarRecord(RECIPE, { text: JSON.stringify({ bags: [bags] }), kind: "recipe" }, "test") as never;
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry("first"); });
    const granteeHalf = half();
    const carried = new Map<string, { group: string; bag: string; entry: unknown }>();
    const carry = {
      put: async (group: string, bag: string, entry: unknown) => { carried.set(`${group}\n${bag}`, { group, bag, entry }); },
      list: async (group: string) => [...carried.values()].filter((c) => c.group === group).map((c) => ({ bag: c.bag, entry: c.entry as never })),
      clear: async (group: string, bag: string) => { carried.delete(`${group}\n${bag}`); },
    };
    const entries: ShareEntry[] = [{ slug: "notes", kind: "wiki", read: "reader", write: "" }];
    const run = (worn: 0 | 1 | "both") => applyShares({
      entries: async () => entries, salt: "salt", ...(worn === "both" ? {} : { carry }),
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => (worn !== 1 ? ownerHalf : null) },
        { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => (worn !== 0 ? granteeHalf : null) },
      ],
      grant: async () => ({ fresh: false }),
      flag: { set: async () => {}, clear: async () => {} },
    });
    const granteeRecipe = () => JSON.stringify(granteeHalf.doc().tiddlers[THEIR_RECIPE]);
    await run(0);
    await run(1);
    expect(granteeRecipe()).toContain("first");
    // The owner changes its recipe entry; the landing replays under its wear, and the grantee's next wear lifts the new entry.
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry("second"); });
    await run(0);
    expect(await run(1)).toMatchObject({ lifted: 2 });
    expect(granteeRecipe(), "the lift refreshed the stale copy").toContain("second");
    // CONTROL: both halves open in one landing: the stale copy refreshes in place and counts as a move.
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry("third"); });
    expect(await run("both")).toMatchObject({ granted: 1, moved: 1 });
    expect(granteeRecipe()).toContain("third");
    expect(await run("both"), "a replay over an unchanged entry moves nothing").toMatchObject({ granted: 1, moved: 0 });
  });

  /** One device of the reader: its own fresh load of the reader's catalog half. */
  const deviceOf = (bytes: Uint8Array, actor?: string) => {
    let doc = Automerge.load<LarDoc>(bytes, actor === undefined ? {} : { actor });
    return { doc: () => doc, change: (fn: (d: LarDoc) => void) => { doc = Automerge.change(doc, fn); }, bytes: () => Automerge.save(doc) };
  };
  const metBothWays = (a: Uint8Array, b: Uint8Array) => [[a, b], [b, a]].map(([x, y]) => Automerge.merge(Automerge.load<LarDoc>(x!), Automerge.load<LarDoc>(y!)));
  /** The owner's entry lands in the reader's half: both halves open at once, or carried and lifted at the reader's wear. */
  const landWay = (way: "open" | "carried", ownerHalf: ReturnType<typeof half>) => async (readerHalf: ReturnType<typeof deviceOf>) => {
    const carried = new Map<string, { bag: string; entry: unknown }>();
    const carry = { put: async (_g: string, bag: string, entry: unknown) => { carried.set(bag, { bag, entry }); },
      list: async (g: string) => (g === "g1" ? [...carried.values()] as never : []), clear: async (_g: string, bag: string) => { carried.delete(bag); } };
    const run = (worn: 0 | 1 | "both") => applyShares({
      entries: async () => [{ slug: "notes", kind: "wiki", read: "reader", write: "" }], salt: "salt", ...(way === "open" ? {} : { carry }),
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => (worn !== 1 ? ownerHalf : null) },
        { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => (worn !== 0 ? readerHalf : null) },
      ],
      grant: async () => ({ fresh: false }), flag: { set: async () => {}, clear: async () => {} },
    });
    if (way === "open") return run("both");
    await run(0);
    return run(1);
  };
  const RECIPE_AT = recipeUri("catalog", "notes");
  const ownerSays = (ownerHalf: ReturnType<typeof half>, fields: Record<string, string>) =>
    ownerHalf.change((d) => { d.tiddlers[RECIPE_AT] = storedLarRecord(RECIPE_AT, { kind: "recipe", ...fields }, "test") as never; });

  for (const way of ["open", "carried"] as const) {
    test(`RED SA14 (${way}) — a reader's phone names a caption while its laptop takes the owner's newer entry: both fields stand after the merge`, async () => {
      const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
      ownerSays(ownerHalf, { text: "first" });
      const land = landWay(way, ownerHalf);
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

    test(`RED SA15 (${way}) — two devices take two different newer entries apart: what they meet as still reads as handed, so the owner's next entry lands on it; CONTROL: the reader's own edit still stands`, async () => {
      for (const actors of [["aa", "bb"], ["bb", "aa"]] as const) {
        const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
        ownerSays(ownerHalf, { text: "first", caption: "one" });
        const land = landWay(way, ownerHalf);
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
  }

  test("RED SA13 — a grantee's own edit stands: a refresh writes only over a copy that still reads as handed; an edited copy stays and the landing names it, and an older carry never overwrites a newer edit; CONTROL: an untouched copy refreshes", async () => {
    const RECIPE = recipeUri("catalog", "notes");
    const recipeEntry = (bags: string) => storedLarRecord(RECIPE, { text: JSON.stringify({ bags: [bags] }), kind: "recipe" }, "test") as never;
    const ownerHalf = half({ [NOTES]: "automerge:notesDoc" });
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry("first"); });
    const granteeHalf = half();
    const carried = new Map<string, { group: string; bag: string; entry: unknown }>();
    const carry = {
      put: async (group: string, bag: string, entry: unknown) => { carried.set(`${group}\n${bag}`, { group, bag, entry }); },
      list: async (group: string) => [...carried.values()].filter((c) => c.group === group).map((c) => ({ bag: c.bag, entry: c.entry as never })),
      clear: async (group: string, bag: string) => { carried.delete(`${group}\n${bag}`); },
    };
    const entries: ShareEntry[] = [{ slug: "notes", kind: "wiki", read: "reader", write: "reader" }];
    const run = (worn: 0 | 1 | "both") => applyShares({
      entries: async () => entries, salt: "salt", ...(worn === "both" ? {} : { carry }),
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => (worn !== 1 ? ownerHalf : null) },
        { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => (worn !== 0 ? granteeHalf : null) },
      ],
      grant: async () => ({ fresh: false }),
      flag: { set: async () => {}, clear: async () => {} },
    });
    const granteeRecipe = () => JSON.stringify(granteeHalf.doc().tiddlers[THEIR_RECIPE]);
    await run(0); await run(1);
    expect(granteeRecipe()).toContain("first");
    // The owner's entry moves and carries; meanwhile the grantee edits its own copy (a layer of its own, `lares wiki add-bag`).
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry("second"); });
    await run(0);
    granteeHalf.change((d) => { d.tiddlers[THEIR_RECIPE] = storedLarRecord(THEIR_RECIPE, { text: JSON.stringify({ bags: ["grantee-own"] }), kind: "recipe" }, "test") as never; });
    // The older carry lifts at the grantee's wear: the newer edit stands, and the landing names the entry.
    expect(await run(1)).toMatchObject({ kept: [THEIR_RECIPE] });
    expect(granteeRecipe()).toContain("grantee-own");
    // Both halves open: the edit still stands over the owner's newer entry, named.
    ownerHalf.change((d) => { d.tiddlers[RECIPE] = recipeEntry("third"); });
    expect(await run("both")).toMatchObject({ kept: [THEIR_RECIPE] });
    expect(granteeRecipe()).toContain("grantee-own");
    // CONTROL: the bag entry the grantee never touched still refreshes when its owner moves it.
    ownerHalf.change((d) => { d.tiddlers[NOTES] = storedLarRecord(NOTES, { text: "automerge:notesDocTwo", kind: "registry" }, "test") as never; });
    await run("both");
    expect(JSON.stringify(granteeHalf.doc().tiddlers[THEIR_NOTES])).toContain("automerge:notesDocTwo");
  });

  test("a named face that stands shut keeps its working layer seat: the landing says it went unheard; CONTROL: with every face lit nobody goes unheard", async () => {
    const said: Array<[number, boolean]> = [];
    const land = (lit: boolean) => applyShares({
      entries: async () => [{ slug: "notes", kind: "wiki", read: "*", write: "*", owner: "owner" }], salt: "salt",
      flag: { set: async () => {}, clear: async () => {} }, grant: async () => {},
      faces: [{ handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => half({ [NOTES]: "automerge:notesDoc" }) }, { handleIndex: 1, key: "second", petname: "the second", group: lit ? "g1" : null, catalog: async () => null }],
      workingLayer: async (entry, _owner, members, unheard) => { said.push([members.length, unheard]); return { slug: entry.slug, members: members.length, seated: 0, removed: [], demoted: [], realmId: "r", founded: false }; },
    });
    await land(false); await land(true);
    expect(said).toEqual([[0, true], [1, false]]);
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
    expect(handedLocks(granteeHalf.doc().tiddlers[NOTES] as never)).toEqual(["lock-a"]);
    expect(await run(), "a replay over the same locks moves nothing").toMatchObject({ granted: 1, moved: 0 });
    locks = ["lock-a", "lock-b"];
    expect(await run()).toMatchObject({ moved: 1 });
    expect(handedLocks(granteeHalf.doc().tiddlers[NOTES] as never)).toEqual(["lock-a", "lock-b"]);
    // The grantee edits its copy; the owner's seat then moves to another lock.
    (granteeHalf.doc().tiddlers[NOTES] as unknown as { tiddler: { caption: string } }).tiddler.caption = "my notes";
    locks = ["lock-c"];
    const out = await run();
    expect(out.kept, "the edit stands and the landing names it").toEqual([NOTES]);
    expect(String((granteeHalf.doc().tiddlers[NOTES] as unknown as { tiddler: { caption: unknown } }).tiddler.caption)).toBe("my notes");
    expect(handedLocks(granteeHalf.doc().tiddlers[NOTES] as never)).toEqual(["lock-c"]);
    expect(handedLocks(ownerHalf.doc().tiddlers[NOTES] as never), "the owner's own entry came by no hand-over").toBeNull();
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

  test("a named face that stands shut keeps its layer seat: the landing says it went unheard; CONTROL: with every face lit, or none left named, nobody goes unheard", async () => {
    const said: Array<[number, boolean]> = [];
    const land = (lit: boolean, unshare?: readonly string[]) => applyShares({
      entries: async () => [{ slug: "notes", kind: "wiki", read: "*", write: "*", owner: "owner" }], salt: "salt", flag, grant: async () => {}, ...(unshare ? { unshare } : {}),
      faces: [{ handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => half({ [NOTES]: "automerge:notesDoc" }) }, { handleIndex: 1, key: "second", petname: "the second", group: lit ? "g1" : null, catalog: async () => null }],
      workingLayer: async (entry, _owner, members, unheard) => { said.push([members.length, unheard]); return { slug: entry.slug, members: members.length, seated: 0, removed: [], demoted: [] }; },
    });
    await land(false); await land(true); await land(false, ["notes"]);
    expect(said).toEqual([[0, true], [1, false], [0, false]]);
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
      if (own[NOTES]) granteeHalf.change((d) => { d.tiddlers[RECIPE] = recipeOf("mine"); });
      const mine = () => JSON.stringify([granteeHalf.doc().tiddlers[NOTES], granteeHalf.doc().tiddlers[RECIPE]]);
      const before = mine(), seats: number[] = [], guests: Array<[string, number[]]> = [];
      const carried = new Map<string, { bag: string; entry: never }>();
      const run = (worn: 0 | 1 | "both") => applyShares({
        entries: async () => [{ slug: "notes", kind: "wiki", read: "reader", write: "reader", owner: "owner" }], salt: "salt",
        faces: [
          { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => (worn !== 1 ? ownerHalf : null) },
          { handleIndex: 1, key: "reader", petname: "the reader", group: "g1", catalog: async () => (worn !== 0 ? granteeHalf : null) },
        ],
        carry: {
          put: async (_group, bag, entry) => { carried.set(bag, { bag, entry: entry as never }); },
          list: async (group) => group === "g1" ? [...carried.values()] : [],
          clear: async (_group, bag) => { carried.delete(bag); },
        },
        grant: async (g) => { const fresh = !seats.includes(g.grantee); seats.push(g.grantee); return { fresh, locks: ["theirLock"] }; },
        workingLayer: async (entry, owner, members) => { guests.push([owner.handedAs, members.map((m) => m.handleIndex)]); return { slug: entry.slug, members: members.length, removed: [] }; },
        flag: { set: async () => {}, clear: async () => {} },
      });
      if (shut) await run(0);
      const out = await run(shut ? 1 : "both"), whole = JSON.stringify(granteeHalf.doc().tiddlers);
      if (shut) await run(0);
      const again = await run(shut ? 1 : "both");
      return { out, again, seats, guests, unmoved: mine() === before, still: JSON.stringify(granteeHalf.doc().tiddlers) === whole, doc: granteeHalf.doc() };
    };
    for (const shut of [false, true]) for (const own of [{ [NOTES]: "automerge:myNotes" }, {}] as Record<string, string>[]) {
      const at = await land(own, shut), what = `${shut ? "carried" : "at once"}, ${own[NOTES] ? "beside its own" : "CONTROL: with none of its own"}`;
      expect([at.unmoved, at.still], `${what}: its own keeps every byte, and a replay moves nothing`).toEqual([true, true]);
      expect([at.out.sameWord, at.out.kept, at.again.moved], what).toEqual([undefined, undefined, 0]);
      expect(JSON.stringify(at.doc.tiddlers[THEIR_NOTES]), what).toContain("automerge:theirNotes");
      expect(Object.keys(at.doc.tiddlers).sort(), what).toEqual([...(own[NOTES] ? [NOTES, RECIPE] : []), THEIR_NOTES, THEIR_RECIPE].sort());
      expect(handedWikisOf(at.doc), what).toEqual([{ slug: THEIRS, word: "notes", maker: "owner" }]);
      expect(handedLocks(at.doc.tiddlers[THEIR_NOTES] as never), what).toEqual(["theirLock"]);
      expect([at.seats.length > 0, at.guests[0]], `${what}: the reader takes its seat, and the layer reads under the same slug`).toEqual([true, [THEIRS, [1]]]);
    }
  });

  test("a shared BAG of a word its reader already holds waits, named: a lone bag names no maker's word, so nothing tells two apart", async () => {
    const ownerHalf = half({ [NOTES]: "automerge:theirNotes" }), granteeHalf = half({ [NOTES]: "automerge:myNotes" }), before = JSON.stringify(granteeHalf.doc().tiddlers);
    const out = await applyShares({ entries: async () => entries, faces: twoFaces(ownerHalf, granteeHalf), salt: "salt", flag, grant: async () => { throw new Error("no seat lands"); } });
    expect(out).toMatchObject({ sameWord: [{ slug: "notes", grantee: 1 }], pending: 1, granted: 0 });
    expect(JSON.stringify(granteeHalf.doc().tiddlers)).toBe(before);
  });

  test("RED SA18 — two devices of one face apart, one handed the wiki before it made its own and one after, meet with both wikis whole under one pair of slugs", async () => {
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
    const make = (at: ReturnType<typeof device>) => at.change((d) => { for (const title of [NOTES, recipeUri("catalog", "notes")]) d.tiddlers[title] = storedLarRecord(title, { text: "automerge:myNotes" }, "test") as never; });
    const first = device("aa"), second = device("bb");
    await hear(first); make(first);
    make(second); await hear(second);
    const texts = (doc: unknown) => Object.fromEntries(Object.entries((doc as LarDoc).tiddlers).filter(([title]) => title === NOTES || title === THEIR_NOTES).map(([title, entry]) => [title, String((plainRecordOrNull(entry as never))!.tiddler.text)]));
    const met = [Automerge.merge(Automerge.clone(first.raw()), second.raw()), Automerge.merge(Automerge.clone(second.raw()), first.raw())];
    for (const doc of met) {
      expect(texts(doc)).toEqual({ [NOTES]: "automerge:myNotes", [THEIR_NOTES]: "automerge:theirNotes" });
      expect(handedWikisOf(doc as unknown as LarDoc)).toEqual([{ slug: THEIRS, word: "notes", maker: "owner" }]);
      expect(madeItsOwn(doc as unknown as LarDoc, "notes")).toBe(true);
    }
  });

  test("RED SA19 — two makers each hand one face a wiki named `notes`, and it made none: both land, and an unshare of one leaves the other's carry", async () => {
    const reader = half({}), carried = new Map<string, { bag: string; entry: never }>();
    const entries: ShareEntry[] = ["zero", "one"].map((owner) => ({ slug: "notes", kind: "wiki", read: "two", write: "", owner }));
    const land = (open: boolean, unshare?: string[]) => applyShares({
      entries: async () => entries, salt: "salt", flag, grant: async () => ({ fresh: true, locks: [] }), revoke: async () => {}, ...(unshare ? { unshare } : {}),
      carry: { put: async (_g, bag, entry) => { carried.set(bag, { bag, entry: entry as never }); }, list: async (g) => g === "g2" ? [...carried.values()] : [], clear: async (_g, bag) => { carried.delete(bag); } },
      faces: ["zero", "one", "two"].map((key, handleIndex) => ({ handleIndex, key, petname: key, group: `g${handleIndex}`, catalog: async () => handleIndex < 2 ? half({ [NOTES]: `automerge:${key}` }) : open ? reader : null })),
    });
    const at = (key: string) => bagUri(handedSlugOf(key, "notes"));
    expect((await land(false)).sameWord).toBeUndefined();
    expect([...carried.keys()].sort()).toEqual([at("zero"), at("one")].sort());
    await land(false, ["zero/notes"]);
    expect([...carried.keys()]).toEqual([at("one")]);
    await land(true);
    expect(Object.keys(reader.doc().tiddlers).sort()).toEqual([at("zero"), at("one")].sort());
  });

  test("RED SA16 — two faces each share a `notes` of their own: each landing grants its maker's document, a reader of both keeps the first whole and hears of the second, and one unshare leaves the other", async () => {
    const halves = [half({ [NOTES]: "automerge:zero" }), half({ [NOTES]: "automerge:one" }), half({}), half({})];
    const NAMES = ["zero", "one", "two", "three"];
    const entries: ShareEntry[] = [
      { slug: "notes", kind: "bag", read: "two", write: "", owner: "zero" },
      { slug: "notes", kind: "bag", read: "two three", write: "", owner: "one" },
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
    const textAt = (at: number) => String((halves[at]!.doc().tiddlers[NOTES] as { tiddler: { text: unknown } } | undefined)?.tiddler.text);
    const out = await land(entries);
    expect(granted.sort()).toEqual(["0>2", "1>3"]);
    expect([0, 1, 2, 3].map(textAt)).toEqual(["automerge:zero", "automerge:one", "automerge:zero", "automerge:one"]);
    expect(out.sameWord).toEqual([{ slug: "notes", grantee: 2, maker: 1 }]);
    await land(entries);
    expect(textAt(2), "a replay moves nothing").toBe("automerge:zero");

    await land(entries, ["zero/notes"]);
    expect(revoked, "one entry leaves and the other's grants stand").toEqual(["0>2"]);
    await land([entries[1]!]);
    expect(textAt(2), "with the first share gone, the second arrives").toBe("automerge:one");
  });

  test("CONTROL SA17 — a sibling face reaching a household realm wiki stands in its owner's one document: at the landing, at a replay, and on a second device that heard the share apart", async () => {
    const owner = half({ [NOTES]: "automerge:ours" }), first = half({}), second = half({});
    const land = async (sibling: ReturnType<typeof half>) => applyShares({
      entries: async () => householdShareEntries([], ["notes"], () => "owner"), salt: "salt",
      faces: [
        { handleIndex: 0, key: "owner", petname: "the owner", group: "g0", catalog: async () => owner },
        { handleIndex: 1, key: "sibling", petname: "the sibling", group: "g1", catalog: async () => sibling },
      ],
      grant: async () => ({ fresh: true, locks: ["ours"] }), flag: { set: async () => {}, clear: async () => {} },
    });
    const standing = (sibling: ReturnType<typeof half>) => JSON.parse(JSON.stringify(sibling.doc().tiddlers[THEIR_NOTES])) as { tiddler: { text: unknown } };
    for (const device of [first, second]) {
      expect(await land(device)).toMatchObject({ granted: 1, pending: 0 });
      const before = JSON.stringify(device.doc().tiddlers);
      expect((await land(device)).sameWord, "the sibling made none of its own").toBeUndefined();
      expect(JSON.stringify(device.doc().tiddlers), "a replay moves nothing").toBe(before);
      expect(madeItsOwn(device.doc(), "notes")).toBe(false);
      const book = islandBookOfRecords(derivedIslandLabels([], [], handedWikisOf(device.doc())));
      expect(book.spaceOf("notes"), "the sibling types the wiki's own word and reaches it").toBe(THEIRS);
    }
    expect(standing(first), "both devices name one document under one entry").toEqual(standing(second));
    expect(JSON.stringify(standing(first).tiddler.text)).toContain("automerge:ours");
  });
});
