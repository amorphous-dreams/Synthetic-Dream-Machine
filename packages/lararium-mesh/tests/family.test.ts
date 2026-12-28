/**
 * family — the one family law and the consequence object (wiki-surface-scout #/meme-aware-actions).
 *
 * THE FIXTURE SPLITS THE THREE OLD LAWS. One root and seven neighbours, chosen so that a title prefix, the
 * address prefix and the `kahea` calls each drew a different family around the same root.
 */

import { describe, expect, test } from "vitest";
import { CARRIER_TYPE } from "../src/carrier-type.js";
import {
  consequence, componentsBeneath, familyOf, familyParentOf, isFragmentTitle, looseUnder, memeOrphanAlertTitle, rootAddressOf, tombstonesOf,
  type FamilyFields, type FamilyReference, type FamilyView,
} from "../src/family.js";

const R = "lar:///ha.ka.ba/test/family";
const OTHER = "lar:///ha.ka.ba/test/other";

/** A view over a plain map. `kahea` and `loulou` read off test-only fields, standing in for the sigil scanner. */
function viewOf(records: Record<string, FamilyFields>, extra: Partial<FamilyView> = {}): FamilyView {
  return {
    titles: () => Object.keys(records),
    read: (title) => records[title],
    refs: (title, fields): FamilyReference[] => [
      ...String(fields["calls"] ?? "").split(" ").filter(Boolean).map((slot) => ({ kind: "kahea" as const, to: `${title.split("#")[0]}${slot}` })),
      ...String(fields["links"] ?? "").split(" ").filter(Boolean).map((to) => ({ kind: "loulou" as const, to })),
    ],
    version: (title) => (records[title] ? `v:${title}` : null),
    ...extra,
  };
}

const slot = (extra: FamilyFields = {}): FamilyFields => ({ type: CARRIER_TYPE, ...extra });

function fixture(): Record<string, FamilyFields> {
  return {
    [R]:                 { type: CARRIER_TYPE, calls: "#/a #/b #/c #/gone" },          // calls a slot nobody holds
    [`${R}#/a`]:         slot({ calls: "#/a/deep" }),
    [`${R}#/a/deep`]:    slot(),
    [`${R}#/b`]:         { type: CARRIER_TYPE },                                   // called
    [`${R}#/c`]:         slot(),                                                
    [`${R}#/stale`]:     { type: "text/vnd.tiddlywiki" },                          // the prefix alone
    [`${R}/path`]:       { type: CARRIER_TYPE, links: R },                         // its own meme, linking back
    [`${R}/plain`]:      { type: "text/vnd.tiddlywiki" },
    [OTHER]:             { type: CARRIER_TYPE, links: `${R}#/a` },
    "Plain Note":        { type: "text/vnd.tiddlywiki" },
  };
}

describe("three-laws-agree — one answer to which records make a family", () => {
  const records = fixture();
  const view = viewOf(records);
  const FAMILY = [R, `${R}#/a`, `${R}#/a/deep`, `${R}#/b`, `${R}#/c`];

  test("the family holds the root and every called section that stands, at every depth", () => {
    expect(componentsBeneath(view, R)).toEqual(FAMILY);
  });

  test("every member reads the same family, whichever title a caller names", () => {
    for (const title of FAMILY) {
      const reading = familyOf(view, title);
      expect(reading.root, title).toBe(R);
      expect(reading.members, title).toEqual(FAMILY);
      expect(reading.position, title).toBe(title === R ? "root" : "slot");
    }
  });

  test("a prefix makes no member: a path child stands as its own meme, a bare fragment title stands plain", () => {
    expect(familyOf(view, `${R}/path`)).toMatchObject({ position: "root", root: `${R}/path`, members: [`${R}/path`] });
    expect(familyOf(view, `${R}/plain`)).toMatchObject({ position: "plain", root: null });
    expect(familyOf(view, `${R}#/stale`)).toMatchObject({ position: "plain", root: null });
    expect(familyOf(view, "Plain Note")).toMatchObject({ position: "plain", stands: true });
    expect(familyOf(view, "Nobody")).toMatchObject({ position: "plain", stands: false, members: [] });
  });

  test("each edge names its kind: component for a part, reference for another meme", () => {
    const edges = familyOf(view, R).edges;
    expect(edges.find((e) => e.to === `${R}#/a`)).toMatchObject({ kind: "component", via: "kahea", stands: true });
    expect(edges.find((e) => e.to === `${R}#/b`)).toMatchObject({ kind: "component", via: "kahea", stands: true });
    expect(edges.find((e) => e.to === `${R}#/c`)).toMatchObject({ kind: "component", via: "kahea", stands: true });
    expect(edges.find((e) => e.to === `${R}#/gone`)).toMatchObject({ kind: "component", via: "kahea", stands: false });
    expect(familyOf(view, OTHER).edges).toEqual([{ from: OTHER, to: `${R}#/a`, kind: "reference", via: "loulou", stands: true }]);
  });

  test("a carried field reads its root's family", () => {
    expect(familyOf(view, R, { field: "status" })).toMatchObject({ position: "field", field: "status", root: R, members: FAMILY });
  });

  test("a house part joins the title it hangs on, uncalled, at any depth", () => {
    const parts = { [`${R}#/$preamble`]: slot(), [`${R}#/a/$postamble`]: slot(), [`${R}#/$other`]: slot() };
    const held = viewOf({ ...fixture(), ...parts });
    expect(componentsBeneath(held, R)).toEqual(expect.arrayContaining([`${R}#/$preamble`, `${R}#/a/$postamble`]));
    expect(familyParentOf(held, `${R}#/a/$postamble`)).toBe(`${R}#/a`);
    expect(familyOf(held, `${R}#/$other`), "a name the house never gave stands plain").toMatchObject({ position: "plain" });
  });

  test("a title keeps its own marks: only `lar:` with `#/` offers a section, and the call makes it", () => {
    for (const title of ["C# notes", "#hashtag", "My Notes#/a", `${R}#Plain%20Title`]) expect([isFragmentTitle(title), rootAddressOf(title)], title).toEqual([false, title]);
    expect([isFragmentTitle(`${R}#/a/b`), rootAddressOf(`${R}#/a/b`)]).toEqual([true, R]);
  });

  test("calls that ring back on themselves end, and a section called from beside holds one parent", () => {
    const ring = viewOf({ [R]: { type: CARRIER_TYPE, calls: "#/a" }, [`${R}#/a`]: slot({ calls: "#/b" }), [`${R}#/b`]: slot({ calls: "#/a #/b" }) });
    expect(componentsBeneath(ring, R)).toEqual([R, `${R}#/a`, `${R}#/b`]);
    expect(familyParentOf(ring, `${R}#/b`)).toBe(`${R}#/a`);
  });
});

describe("loose titles — sections no page calls", () => {
  test("a page that left leaves its sections standing plain", () => {
    const records = fixture();
    delete records[R];
    const view = viewOf(records);
    expect(looseUnder(view, R)).toEqual([`${R}#/a`, `${R}#/a/deep`, `${R}#/b`, `${R}#/c`, `${R}#/stale`]);
    expect(familyOf(view, `${R}#/a/deep`)).toMatchObject({ position: "plain", root: null });
    expect(memeOrphanAlertTitle(R)).toBe(`$:/temp/lares/alert/meme-orphan/${R}`);
  });

  test("a section that left loosens what it alone called", () => {
    const records = fixture();
    delete records[`${R}#/a`];
    const view = viewOf(records);
    expect(looseUnder(view, R)).toEqual([`${R}#/a/deep`, `${R}#/stale`]);
    expect(componentsBeneath(view, R)).toEqual([R, `${R}#/b`, `${R}#/c`]);
  });

  test("a whole family leaves loose only what it never called", () => {
    expect(looseUnder(viewOf(fixture()), R)).toEqual([`${R}#/stale`]);
  });
});

describe("consequence — what follows, named before the act", () => {
  const SLOTS = [`${R}#/a`, `${R}#/a/deep`, `${R}#/b`, `${R}#/c`];

  test("delete-root-previews-family: the family leaves as one set of tombstones, no orphan; a reference dangles into leaves", () => {
    const c = consequence(viewOf(fixture()), { kind: "delete", title: R });
    expect(c).toMatchObject({ position: "root", family: R, orphans: [], refusals: [] });
    expect(tombstonesOf(c)).toEqual([R, ...SLOTS]);
    expect(c.leaves).toEqual(expect.arrayContaining([
      { title: `${R}/path`, why: "path-child-stands-as-its-own-meme" },
      { title: `${R}/plain`, why: "path-child-stands-as-its-own-meme" },
      { title: OTHER, why: "reference-dangles:loulou" },
    ]));
    expect(tombstonesOf(c)).not.toContain(`${R}/path`);
    expect(tombstonesOf(c)).not.toContain(`${R}#/stale`);
  });

  test("control: a plain tiddler's delete names `plain` and one tombstone", () => {
    const c = consequence(viewOf(fixture()), { kind: "delete", title: "Plain Note" });
    expect(c).toMatchObject({ position: "plain", family: null, acts: [{ title: "Plain Note", act: "tombstone", bag: null }], leaves: [], orphans: [], refusals: [] });
  });

  test("a delete names each title beneath that no text calls, and leaves it standing", () => {
    const stale = { title: `${R}#/stale`, why: "loose-title-stands-alone" };
    expect(consequence(viewOf(fixture()), { kind: "delete", title: R }).leaves).toContainEqual(stale);
    const plain = consequence(viewOf({ Room: { text: "no call" }, "Room#/bench": { text: "x" } }), { kind: "delete", title: "Room" });
    expect(tombstonesOf(plain)).toEqual(["Room"]);
    expect(plain.leaves).toEqual([{ title: "Room#/bench", why: "loose-title-stands-alone" }]);
  });

  test("a bare delete of a root names every child it orphans", () => {
    const c = consequence(viewOf(fixture()), { kind: "delete", title: R, bare: true });
    expect(tombstonesOf(c)).toEqual([R]);
    expect(c.orphans).toEqual(SLOTS);
  });

  test("delete of a slot takes its subtree and drops the parent's call in the same change", () => {
    const c = consequence(viewOf(fixture()), { kind: "delete", title: `${R}#/a` });
    expect(c.position).toBe("slot");
    expect(tombstonesOf(c)).toEqual([`${R}#/a`, `${R}#/a/deep`]);
    expect(c.acts).toContainEqual({ title: R, act: "put", bag: null });
    expect(c.leaves).toContainEqual({ title: OTHER, why: "reference-dangles:loulou" });
    const bare = consequence(viewOf(fixture()), { kind: "delete", title: `${R}#/a`, bare: true });
    expect(tombstonesOf(bare)).toEqual([`${R}#/a`]);
    expect(bare.orphans).toEqual([`${R}#/a/deep`]);
    expect(bare.leaves).toContainEqual({ title: R, why: "reference-dangles:kahea" });
  });

  test("an absent target refuses by name", () => {
    expect(consequence(viewOf(fixture()), { kind: "delete", title: "Nobody" }).refusals).toEqual([{ title: "Nobody", code: "absent" }]);
  });

  test("put: a root that stops declaring a slot tombstones that slot and spares the prefix", () => {
    const c = consequence(viewOf(fixture()), { kind: "put", title: R, lands: [R, `${R}#/a`, `${R}#/new`] });
    expect(c.acts.filter((a) => a.act === "put").map((a) => a.title)).toEqual([R, `${R}#/a`, `${R}#/new`]);
    expect(tombstonesOf(c)).toEqual([`${R}#/a/deep`, `${R}#/b`, `${R}#/c`]);
  });

  test("move-slot-refuses: a slot moves only with the root that holds it", () => {
    const view = viewOf(fixture());
    const refused = consequence(view, { kind: "move", title: `${R}#/a`, toBag: "bag:dest" });
    expect(refused.refusals).toEqual([{ title: `${R}#/a`, code: "slot-without-root" }]);
    expect(refused.acts).toEqual([]);
    expect(refused.leaves).toContainEqual({ title: R, why: "the-caller-names-the-root" });
    const widened = consequence(view, { kind: "move", title: `${R}#/a`, toBag: "bag:dest", withRoot: true });
    expect(widened.acts.filter((a) => a.act === "put").map((a) => a.title)).toEqual([R, ...SLOTS]);
    const bare = consequence(view, { kind: "copy", title: `${R}#/a`, toBag: "bag:dest", bare: true });
    expect(bare.orphans).toEqual([`${R}#/a`]);
  });

  test("control: a root move carries the family and leaves each path child", () => {
    const c = consequence(viewOf(fixture()), { kind: "move", title: R, toBag: "bag:dest" });
    expect(c.refusals).toEqual([]);
    expect(c.acts.filter((a) => a.act === "put")).toEqual([R, ...SLOTS].map((title) => ({ title, act: "put", bag: "bag:dest" })));
    expect(c.acts.filter((a) => a.act === "retract").map((a) => a.title)).toEqual([R, ...SLOTS]);
    expect(c.leaves).toContainEqual({ title: `${R}/path`, why: "path-child-stands-as-its-own-meme" });
  });

  test("rename-root-carries-family: every slot re-titles under the new root; the bare act names the orphans", () => {
    const TO = "lar:///ha.ka.ba/test/renamed";
    const c = consequence(viewOf(fixture()), { kind: "rename", title: R, to: TO });
    expect(c.acts).toEqual([R, ...SLOTS].map((title) => ({ title, act: "retitle", bag: null, to: TO + title.slice(R.length) })));
    expect(c.orphans).toEqual([]);
    expect(c.leaves).toContainEqual({ title: OTHER, why: "reference-dangles:loulou" });
    const bare = consequence(viewOf(fixture()), { kind: "rename", title: R, to: TO, bare: true });
    expect(bare.acts).toEqual([{ title: R, act: "retitle", bag: null, to: TO }]);
    expect(bare.orphans).toEqual(SLOTS);
    expect(consequence(viewOf(fixture()), { kind: "rename", title: `${R}#/a`, to: `${R}#/z` }).refusals).toEqual([{ title: `${R}#/a`, code: "slot-without-root" }]);
    expect(consequence(viewOf(fixture()), { kind: "rename", title: R, to: OTHER }).refusals).toContainEqual({ title: OTHER, code: "rename-target-stands" });
  });

  test("control: a plain rename re-titles one record", () => {
    expect(consequence(viewOf(fixture()), { kind: "rename", title: "Plain Note", to: "Other Note" }))
      .toMatchObject({ position: "plain", acts: [{ title: "Plain Note", act: "retitle", bag: null, to: "Other Note" }], orphans: [], refusals: [] });
  });

  test("a field write on a root names the carried field and the block check it moves", () => {
    const c = consequence(viewOf(fixture()), { kind: "field", title: R, field: "status", value: "draft" });
    expect(c).toMatchObject({ position: "field", family: R, acts: [{ title: R, act: "put", bag: null }], leaves: [{ title: R, why: "block-check-re-mints" }] });
  });

  test("versions name every title the consequence names, so an apply can bind to them", () => {
    const c = consequence(viewOf(fixture()), { kind: "delete", title: R });
    for (const title of [R, ...SLOTS]) expect(c.versions[title]).toBe(`v:${title}`);
    for (const tiddler of c.leaves) expect(c.versions[tiddler.title]).toBe(`v:${tiddler.title}`);
    expect(c.versions[`${R}#/gone`]).toBeUndefined();
  });
});

describe("★ L46: delete-receipt-names-the-family ★", () => {
  const SLOTS = [`${R}#/a`, `${R}#/a/deep`, `${R}#/b`, `${R}#/c`];
  /** Every title a consequence names: the target, each act and its `to`, each leave, orphan and refusal. */
  const named = (c: ReturnType<typeof consequence>): Set<string> => new Set<string>([
    c.target, ...c.acts.flatMap((tiddler) => (tiddler.to === undefined ? [tiddler.title] : [tiddler.title, tiddler.to])),
    ...c.leaves.map((tiddler) => tiddler.title), ...c.orphans, ...c.refusals.map((tiddler) => tiddler.title),
  ]);

  test("★ RED: a delete over a wiki of unrelated tiddlers names versions for the family alone ★", () => {
    const records = fixture();
    for (let n = 0; n < 200; n += 1) records[`$:/boot/noise-${n}`] = { type: "text/vnd.tiddlywiki" };
    const c = consequence(viewOf(records), { kind: "delete", title: R });
    expect(Object.keys(c.versions).filter((title) => title.startsWith("$:/boot/"))).toEqual([]);
    expect(Object.keys(c.versions).sort()).toEqual([...named(c)].sort());
    for (const title of [R, ...SLOTS]) expect(c.versions[title]).toBe(`v:${title}`);
  });

  test("CONTROL: a plain delete names its own title's version", () => {
    const c = consequence(viewOf(fixture()), { kind: "delete", title: "Plain Note" });
    expect(c.versions).toEqual({ "Plain Note": "v:Plain Note" });
  });
});

describe("caps versus family — where a cap alone cannot decide", () => {
  const CANON = "bag:canon";
  const WORKING = "bag:working";
  const layered = (extra: Partial<FamilyView> = {}): FamilyView => {
    const records = fixture();
    const bags: Record<string, string> = Object.fromEntries(Object.keys(records).map((t) => [t, CANON]));
    bags[`${R}#/c`] = WORKING;
    return viewOf(records, { bagOf: (t) => bags[t] ?? null, writable: (bag) => bag === WORKING, workingBag: () => WORKING, ...extra });
  };

  test("a slot write under a canon root lands in working and names the root read-only", () => {
    const c = consequence(layered(), { kind: "put", title: `${R}#/c` });
    expect(c).toMatchObject({ family: R, refusals: [], acts: [{ title: `${R}#/c`, act: "put", bag: WORKING }] });
    expect(c.leaves).toContainEqual({ title: R, why: `read-only:${CANON}` });
  });

  test("a root delete names every shadowing tombstone and its layer", () => {
    const c = consequence(layered(), { kind: "delete", title: R });
    expect(c.refusals).toEqual([]);
    expect(c.acts).toContainEqual({ title: R, act: "tombstone", bag: WORKING, shadows: CANON });
    expect(c.acts).toContainEqual({ title: `${R}#/c`, act: "tombstone", bag: WORKING });
    expect(c.leaves).toContainEqual({ title: R, why: `stands-beneath:${CANON}` });
  });

  test("with no working layer the same delete refuses, naming each member the grant cannot reach", () => {
    const c = consequence(layered({ workingBag: () => null }), { kind: "delete", title: R });
    expect(c.refusals).toContainEqual({ title: R, code: "family-spans-unwritable-layer" });
    expect(c.refusals).not.toContainEqual({ title: `${R}#/c`, code: "family-spans-unwritable-layer" });
  });

  test("a root rename refuses while any member rests in a bag the grant cannot write", () => {
    const c = consequence(layered(), { kind: "rename", title: R, to: "lar:///ha.ka.ba/test/renamed" });
    expect(c.refusals).toContainEqual({ title: R, code: "family-spans-unwritable-layer" });
    expect(c.family).toBe(R);
  });

  test("a reader's seat refuses before any write and still names the family", () => {
    const c = consequence(layered({ readOnly: true }), { kind: "delete", title: `${R}#/c` });
    expect(c.refusals).toContainEqual({ title: `${R}#/c`, code: "read-only-seat" });
    expect(c.family).toBe(R);
  });
});

describe("a title that wraps an address reads whole — its inner # names no fragment of its own", () => {
  const SLOT = `${R}#/a`;
  const DRAFT = `Draft of '${SLOT}' by disk`;

  test("rootAddressOf splits a slot address at its fragment mark and reads a Draft-of wrapper whole", () => {
    expect(rootAddressOf(SLOT)).toBe(R);
    expect(rootAddressOf(`${R}#/a/deep`)).toBe(R);
    expect(rootAddressOf(DRAFT)).toBe(DRAFT);
    expect(rootAddressOf(`Draft 2 of '${SLOT}'`)).toBe(`Draft 2 of '${SLOT}'`);
    expect(rootAddressOf("Plain Note #3")).toBe("Plain Note #3");
  });

  test("a draft carrying its base's carriage fields stands plain, apart from the family, and joins no closure", () => {
    const records: Record<string, ReturnType<typeof slot>> = { ...fixture(), [DRAFT]: slot({ "draft.of": SLOT, "draft.title": SLOT }) };
    const view = viewOf(records);
    expect(familyOf(view, DRAFT)).toMatchObject({ position: "plain", parent: null, root: null, members: [DRAFT] });
    expect(familyOf(view, R).members).not.toContain(DRAFT);
    expect(familyOf(view, SLOT)).toMatchObject({ position: "slot", root: R, parent: R });
  });
});
