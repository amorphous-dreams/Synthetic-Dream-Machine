/**
 * share-config — who may read and write a bag, in ONE place: TW5-native entries over face keys, one resolver, the file wins.
 *
 *   SC1 — a filter reads as a title list: bare names, [[bracketed]] names, `*`; any filter operator refuses by name
 *   SC2 — the one resolver: house canon reads the floor for every face and takes no write by an entry; a custom bag with no entry stays its owner's; an entry
 *         reads and writes for the faces it names (the owner always, a writer reads), and a word matching no face waits named
 *   SC3 — the grants an entry owes: owner -> each other face it names, `edit` for a writer; a house canon bag owes none
 *   SC4 — the opaque flag names no face, no bag and no access
 *   SC5 — share.tid round-trips, a person's hand edit reads, a torn record refuses by its place
 *   SC6 — the boot's reconcile: the file wins (puts what differs, removes what it no longer names); no file, nothing moves
 *
 * Written beside the cure (written, unrun here; CI runs it).
 */
import { describe, expect, test } from "vitest";
import { opensToHouse,
  ShareConfigRefusal, faceKeyOf, householdShareEntries, unseatedHousehold, keyedShareEntries, matchlessShares, keyedShareEntry, owedGrants, parseShareFile, parseShareFilter, reconcileShareEntries, resolveShare, serializeShareFile,
  shareEntryBag, shareEntryOf, shareEntryFields, shareEntryTitle, sharePendingTitle, SHARE_PENDING_PREFIX, type ShareFace, type ShareEntry,
} from "../src/share-config.js";
import { bagUri } from "../src/lar-uris.js";

const FACES: ShareFace[] = [
  { handleIndex: 0, key: "key-human", petname: "joshua-fontany" },
  { handleIndex: 1, key: "key-engineer", petname: "joshua-fontany-engineer" },
  { handleIndex: 2, key: "key-referee", petname: "joshua fontany referee" },
];

describe("the share config", () => {
  test("SC1 — a filter reads as a title list; a filter operator refuses", () => {
    expect(parseShareFilter("joshua-fontany [[joshua fontany referee]]")).toEqual({ all: false, names: ["joshua-fontany", "joshua fontany referee"] });
    expect(parseShareFilter(" * ")).toEqual({ all: true, names: [] });
    expect(parseShareFilter("")).toEqual({ all: false, names: [] });
    for (const bad of ["[tag[x]]", "a +b", "[[open", "-x"]) expect(() => parseShareFilter(bad)).toThrow(ShareConfigRefusal);
  });

  test("SC2 — the one resolver", () => {
    const garden = bagUri("garden"), notes = bagUri("notes"), sdm = bagUri("sdm");
    // House canon reads the floor for every face and takes no write by an entry, whatever an entry names: the Kahu steward writes it.
    expect(resolveShare({ bag: sdm, entries: [], faces: FACES, houseCanon: true })).toMatchObject({ read: [0, 1, 2], write: [], source: "house-canon" });
    expect(resolveShare({ bag: sdm, entries: [{ slug: "sdm", kind: "bag", read: "*", write: "*" }], faces: FACES, owner: 1, houseCanon: true })).toMatchObject({ write: [], source: "house-canon" });
    expect(resolveShare({ bag: garden, entries: [], faces: FACES, owner: 1 })).toMatchObject({ read: [1], write: [1], source: "private" });
    const entries: ShareEntry[] = [{ slug: "notes", kind: "bag", read: "key-referee nobody-here", write: "key-human" }];
    const answer = resolveShare({ bag: notes, entries, faces: FACES, owner: 1 });
    expect(answer).toMatchObject({ read: [0, 1, 2], write: [0, 1], waiting: ["nobody-here"], source: "entry" });
    expect(shareEntryBag(entries[0]!)).toBe(notes);
  });

  test("SC3 — the grants an entry owes; house canon owes none", () => {
    const entries: ShareEntry[] = [
      { slug: "notes", kind: "bag", read: "key-referee", write: "key-human" },
      { slug: "sdm", kind: "bag", read: "*", write: "" },
    ];
    const grants = owedGrants({ entries, faces: FACES, ownerOf: (b) => (b === bagUri("notes") ? 1 : 0), houseCanon: (b) => b === bagUri("sdm") });
    expect(grants).toEqual([
      { share: "notes", bag: bagUri("notes"), owner: 1, grantee: 0, access: "edit" },
      { share: "notes", bag: bagUri("notes"), owner: 1, grantee: 2, access: "read" },
    ]);
  });

  test("RED SC7 — two faces each share a wiki of one word: two titles, two entries through the file, each owner's own answer", () => {
    const mine: ShareEntry = { slug: "notes", kind: "wiki", read: "key-referee", write: "", owner: "key-human" };
    const theirs: ShareEntry = { slug: "notes", kind: "wiki", read: "", write: "key-referee", owner: "key-engineer" };
    const file = parseShareFile(serializeShareFile([mine, theirs]));
    expect(file).toEqual([theirs, mine]);
    expect(new Set(file.map((r) => shareEntryTitle(r.slug, r.kind, r.owner))).size).toBe(2);
    expect(reconcileShareEntries(file, [mine, theirs]), "the vessel holds both already").toEqual({ put: [], remove: [] });
    expect(resolveShare({ bag: bagUri("notes"), entries: file, faces: FACES, owner: 0 })).toMatchObject({ read: [0, 2], write: [0] });
    expect(resolveShare({ bag: bagUri("notes"), entries: file, faces: FACES, owner: 1 })).toMatchObject({ read: [1, 2], write: [1, 2] });
    const bare: ShareEntry = { slug: "notes", kind: "wiki", read: "key-referee", write: "" };
    expect(reconcileShareEntries([mine], [bare]), "an entry that found its owner leaves its bare title").toEqual({ put: [mine], remove: [shareEntryTitle("notes")] });
    expect(householdShareEntries([theirs], ["notes"], () => "key-human", FACES).map((r) => r.owner), "another face's own entry narrows nothing of mine").toEqual(["key-engineer", "key-human"]);
    expect(householdShareEntries([mine], ["notes"], () => "key-human", FACES), "CONTROL").toEqual([mine]);
  });

  test("SC4 — the pending flag names nothing", () => {
    const title = sharePendingTitle({ bag: bagUri("notes"), owner: 1, grantee: 2, access: "read" }, "vessel-salt");
    expect(title.startsWith(SHARE_PENDING_PREFIX)).toBe(true);
    expect(title).not.toMatch(/notes|referee|read/);
    expect(sharePendingTitle({ bag: bagUri("notes"), owner: 1, grantee: 2, access: "read" }, "another-vessel")).not.toBe(title);
  });

  test("RED: one maker's wiki named twice reads as a fault, in the file or once a typed word turns into the key beside it", () => {
    const [was, now] = ["3d3d3d3d-0000-4000-8000-000000000003", "4e4e4e4e-0000-4000-8000-000000000004"];
    const entry = (owner: string, write: string) => ({ slug: "garden", kind: "wiki" as const, read: "", write, owner });
    expect(() => parseShareFile(serializeShareFile([entry(was, "ben"), entry(was, "cy")]))).toThrow(/share-entry-twice/);
    const two = parseShareFile(serializeShareFile([entry("ana", "ben"), entry(now, "cy")])), ana = [{ handleIndex: 0, petname: "ana", key: now }];
    expect(keyedShareEntries([entry(was, "ben"), entry(now, "cy")], ana), "an older key speaks for nobody, so the two never meet").toHaveLength(2);
    expect(() => keyedShareEntries(two, ana)).toThrow(/share-entry-twice.*garden/);
  });

  test("SC5 — the file round-trips and reads a hand's edit; a torn record refuses", () => {
    const entries: ShareEntry[] = [
      { slug: "notes", kind: "bag", read: "[[joshua fontany referee]]", write: "joshua-fontany", note: "the referee reads the notes" },
      { slug: "garden", kind: "wiki", read: "*", write: "" },
    ];
    const text = serializeShareFile(entries);
    expect(parseShareFile(text)).toEqual([...entries].sort((a, b) => (a.slug < b.slug ? -1 : 1)));
    const edited = text.replace("write: joshua-fontany", "write: joshua-fontany joshua-fontany-engineer");
    expect(parseShareFile(edited).find((r) => r.slug === "notes")!.write).toBe("joshua-fontany joshua-fontany-engineer");
    expect(() => parseShareFile("title: not-a-share-entry\n\n")).toThrow(/share-file-malformed: record 1/);
    expect(shareEntryOf(shareEntryFields(entries[0]!))).toEqual(entries[0]);
  });

  test("SC6 — the file wins at boot; with no file nothing moves", () => {
    const control: ShareEntry[] = [{ slug: "notes", kind: "bag", read: "a", write: "" }, { slug: "old", kind: "bag", read: "*", write: "" }];
    const file: ShareEntry[] = [{ slug: "notes", kind: "bag", read: "a b", write: "" }, { slug: "new", kind: "bag", read: "*", write: "" }];
    const r = reconcileShareEntries(file, control);
    expect(r.put.map((x) => x.slug).sort()).toEqual(["new", "notes"]);
    expect(r.remove).toEqual(["$:/config/lares/share/old"]);
    expect(reconcileShareEntries(null, control)).toEqual({ put: [], remove: [] });
    const owned = [{ ...control[0]!, owner: "key-human" }];
    expect(reconcileShareEntries(owned, [control[0]!]).put, "RED: an owner alone in the file reaches the vessel state").toEqual(owned);
  });

  test("SC7 — a door turns a word into the key of the face that wears it; a key stands; a word no face wears, or two wear, waits", () => {
    const entry: ShareEntry = { slug: "notes", kind: "wiki", read: "* [[joshua fontany referee]] nobody", write: "key-engineer", owner: "joshua-fontany" };
    const keyed = keyedShareEntry(entry, FACES);
    expect(keyed).toEqual({ ...entry, read: "* key-referee nobody", owner: "key-human" });
    expect(keyedShareEntry(keyed, FACES), "a keyed entry comes back untouched").toBe(keyed);
    const twins: ShareFace[] = [...FACES, { handleIndex: 3, key: "key-twin", petname: "joshua-fontany" }];
    expect(faceKeyOf("joshua-fontany", twins)).toBeNull();
    expect(faceKeyOf("joshua-fontany", [{ handleIndex: 0, key: null, petname: "joshua-fontany" }])).toBeNull();
  });

  test("RED: SC7b — the file reads a name as an address does", () => {
    expect(faceKeyOf("Joshua-Fontany", FACES)).toBe("key-human");
    expect(faceKeyOf("joshua", FACES), "a part of a name names nobody").toBeNull();
  });

  test("SC8 — a key names the face that carries it and nobody else", () => {
    const old = "3d3d3d3d-0000-4000-8000-000000000003";
    expect(faceKeyOf(old, FACES)).toBeNull();
    expect(faceKeyOf(old, [...FACES, { handleIndex: 4, key: old, petname: "moth" }]), "a face back from its card carries it again").toBe(old);
  });
});

describe("household scope by default (operator ruling 2026-12-09): every face of the one human seats in every household realm", () => {
  test("RED: each face hears the maker's own word, and a word no address spells leaves the id alone to open it", () => {
    const words = new Map([["kahu", "Forge Notes"], ["forge", "???"], ["plain", "garden"]]);
    const said = householdShareEntries([], [...words.keys()], () => "hearth", FACES, (slug) => words.get(slug) ?? null);
    expect(Object.fromEntries(said.map((entry) => [entry.slug, entry.handle]))).toEqual({ forge: undefined, kahu: "Forge Notes", plain: "garden" });
  });

  const faces: ShareFace[] = [{ handleIndex: 0, key: "hearth", petname: "a" }, { handleIndex: 1, key: "second", petname: "b" }, { handleIndex: 2, key: "third", petname: "c" }];
  test("RED: a realm wiki no entry names takes the default entry, and the landing owes every sibling face a writer's grant", () => {
    const entries = householdShareEntries([], ["kahu", "forge"], () => "hearth", faces);
    expect(entries.map((r) => [r.slug, r.kind, r.read, r.write, r.owner])).toEqual([["forge", "wiki", "*", "*", "hearth"], ["kahu", "wiki", "*", "*", "hearth"]]);
    const owed = owedGrants({ entries, faces, ownerOf: () => 0, houseCanon: () => false });
    expect(owed.filter((g) => g.bag === bagUri("kahu")).map((g) => [g.grantee, g.access])).toEqual([[1, "edit"], [2, "edit"]]);
  });
  test("an entry of the share config stands as the exception and narrows its realm; the default never overrides it", () => {
    const narrow: ShareEntry = { slug: "kahu", kind: "wiki", read: "second", write: "" };
    const entries = householdShareEntries([narrow], ["kahu"], () => "hearth", faces);
    expect(entries).toEqual([narrow]);
    expect(resolveShare({ bag: bagUri("kahu"), entries, faces, owner: 0 }).read).toEqual([0, 1]);
  });
  test("RED: a realm no face of this house owns (another human's) owes no grant by the default", () => {
    expect(owedGrants({ entries: householdShareEntries([], ["theirs"], () => "hearth", faces), faces, ownerOf: () => null, houseCanon: () => false })).toEqual([]);
  });
  test("RED: a wiki whose entry names an owner no face here matches takes no default, so what somebody narrowed never opens to everyone", () => {
    const left: ShareEntry = { slug: "diary", kind: "wiki", read: "", write: "", owner: "a-key-a-founding-retired" };
    expect(householdShareEntries([left], ["diary", "kahu"], () => "hearth", faces).map((r) => [r.slug, r.write])).toEqual([["diary", ""], ["kahu", "*"]]);
    expect(matchlessShares([left], faces)).toEqual(["diary"]);
    const again: ShareEntry = { ...left, owner: faces[0]!.key! };
    expect(matchlessShares([left, again], faces), "its maker shared it again, so nothing waits on the old entry").toEqual([]);
  });
  test("RED: two faces here wearing one key match nobody, so neither reads, writes or owns by it", () => {
    const key = "83d8fe64-a567-4cea-add2-c2127fe773ed", twins: ShareFace[] = [{ handleIndex: 0, petname: "ana", key: "ana-key" }, { handleIndex: 1, petname: "ben", key }, { handleIndex: 2, petname: "copy", key }];
    const garden: ShareEntry = { slug: "garden", kind: "wiki", read: "", write: key, owner: "ana-key" }, diary: ShareEntry = { slug: "diary", kind: "wiki", read: "", write: "", owner: key };
    const by = (faces: ShareFace[]) => resolveShare({ bag: bagUri("garden"), entries: [garden], faces, owner: 0 });
    expect(by(twins)).toMatchObject({ read: [0], write: [0], waiting: [key] });
    expect(faceKeyOf(key, twins)).toBeNull();
    expect(matchlessShares([diary], twins)).toEqual(["diary"]);
    expect(by(twins.slice(0, 2)), "CONTROL: one face wearing it writes").toMatchObject({ write: [0, 1], waiting: [] });
  });
  test("RED: a share finds its people by key alone: back from their cards in any order they match, and on new cards the same names and places match nobody", () => {
    const wasAna = "83d8fe64-a567-4cea-add2-c2127fe773ed", wasBen = "542c50a0-8687-46c1-be86-7acba350db01";
    const diary: ShareEntry = { slug: "diary", kind: "wiki", read: "", write: wasBen, owner: wasAna };
    const named = (key: string) => ({ petname: key === wasAna ? "ana" : "ben", handleIndex: key === wasAna ? 0 : 1 });
    const [kept] = parseShareFile(serializeShareFile([diary], named));
    const back: ShareFace[] = [{ handleIndex: 0, petname: "ben", key: wasBen }, { handleIndex: 1, petname: "ana", key: wasAna }];
    expect(resolveShare({ bag: bagUri("diary"), entries: [keyedShareEntry(kept!, back)], faces: back, owner: 1 })).toMatchObject({ write: [0, 1], waiting: [] });
    const fresh: ShareFace[] = [{ handleIndex: 0, petname: "ana", key: "new-ana" }, { handleIndex: 1, petname: "ben", key: "new-ben" }], keyed = keyedShareEntry(kept!, fresh);
    expect(keyed).toEqual(diary);
    expect(matchlessShares([keyed], fresh)).toEqual(["diary"]);
    expect(householdShareEntries([keyed], ["diary"], () => "new-ana", fresh), "and the household default never opens it").toEqual([diary]);
  });
  test("an entry whose owner stands and whose reader matches nobody drops that person alone and names the word", () => {
    const entry: ShareEntry = { slug: "diary", kind: "wiki", read: "gone", write: faces[1]!.key!, owner: faces[0]!.key! };
    const entries = householdShareEntries([entry], ["diary"], () => faces[0]!.key!, faces);
    expect(entries).toEqual([entry]);
    expect(resolveShare({ bag: bagUri("diary"), entries, faces, owner: 0 })).toMatchObject({ read: [0, 1], write: [0, 1], waiting: ["gone"] });
  });
  test("a face-private or malformed slug takes no default entry", () => {
    expect(householdShareEntries([], ["daemon", "Bad Slug", "daemon-0x1"], () => "hearth", faces).map((r) => r.slug)).toEqual([]);
  });
  test("RED: a default entry names its owner, the face whose realm binds the working layer, so a grantee's wear never reads as owner; no owner lit, no default entry this landing", () => {
    const entries = householdShareEntries([], ["kahu", "forge"], (slug) => (slug === "kahu" ? "hearth" : null), faces);
    expect(entries.map((r) => [r.slug, r.owner])).toEqual([["kahu", "hearth"]]);
    expect(unseatedHousehold(["kahu", "forge", "herm", "daemon"], entries, faces), "the wiki nobody here made says so; the herm and a private one stay quiet").toEqual(["forge"]);
  });
});

describe("one name law: a wiki slug reads the wiki word, a bag slug keeps its dots", () => {
  test("a dotted wiki slug refuses by name and takes no default entry; a digit wiki stands; a dotted bag stands", () => {
    expect(() => shareEntryTitle("my.wiki", "wiki")).toThrow(/share-slug-malformed/);
    expect(shareEntryTitle("4821", "wiki")).toMatch(/4821$/);
    expect(shareEntryTitle("my.bag", "bag")).toMatch(/my\.bag$/);
    expect(householdShareEntries([], ["my.wiki", "4821"], () => "hearth", FACES).map((r) => r.slug)).toEqual(["4821"]);
    const fields = (slug: string, kind: string) => ({ title: shareEntryTitle(slug.replace(/\./g, "-"), "bag").replace(/[^/]+$/, slug), kind, read: "*", write: "*" });
    expect(shareEntryOf(fields("my.wiki", "wiki"))).toBeNull();
    expect(shareEntryOf(fields("my.bag", "bag"))?.slug).toBe("my.bag");
  });

  test("a published name rides the file whole, as typed, and one an address cannot spell refuses by name", () => {
    const entry: ShareEntry = { slug: "garden", kind: "wiki", read: "*", write: "", handle: "Ana's Garden" };
    expect(parseShareFile(serializeShareFile([entry]))).toEqual([entry]);
    expect(() => serializeShareFile([{ ...entry, handle: "庭" }])).toThrow(/share-name-wordless|no plain word/);
    expect(() => serializeShareFile([{ ...entry, handle: "a\nread: *" }])).toThrow(/no plain word/);
    for (const handle of ["Herm", "Daemon", "Catalog", "The Library".slice(4)]) expect(() => serializeShareFile([{ ...entry, handle }])).toThrow(/every house keeps/);
    expect(() => serializeShareFile([{ ...entry, handle: "The Herm of Ana" }])).not.toThrow();
  });
});

test("RED: a wiki reads for every face of its house until its maker writes a line for it, by its word or by its id", () => {
  const id = `id-${"d".repeat(26)}`, line = (more: Record<string, unknown>) => [{ slug: "diary", kind: "wiki" as const, read: "", write: "", ...more }], diary = { slug: id, called: "diary" };
  expect(opensToHouse([], diary, "mine")).toBe(true);
  expect(opensToHouse(line({ owner: "mine" }), diary, "mine")).toBe(false);
  expect(opensToHouse(line({ slug: "journal", wiki: id, owner: "mine" }), diary, "mine"), "a wiki renamed since keeps its line").toBe(false);
  expect(opensToHouse(line({}), diary, "mine"), "a line that names no maker may mean this one").toBe(false);
  expect(opensToHouse(line({ owner: "theirs" }), diary, "mine"), "a sister's line speaks for her own diary").toBe(true);
  expect(opensToHouse(line({ kind: "bag", owner: "mine" }), diary, "mine")).toBe(true);
});
