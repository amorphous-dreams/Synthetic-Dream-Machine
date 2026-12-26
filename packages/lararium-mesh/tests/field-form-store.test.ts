/**
 * field-form-store — the doc store rests each field in the form `$tw.Tiddler` holds it (`field-form.ts`).
 *
 * INSTANTS: `created` and `modified` rest as Automerge timestamps. A door put carrying a `Date` and an island save carrying
 * TW5's string read back the same `Date`; a TW5 string and a `Date` of one instant compare unmoved (zero ops).
 *
 * MEMBERS: every list field (`tags` on any title included) rests as an Automerge list, and a write at the writer's base edits
 * it in place: two vessels tagging one tiddler at once both land with no draft, and a save inside the debounce window at the
 * older base keeps the remote member. A save with no base on a standing field assigns it whole (a register), so a concurrent
 * value surfaces as a parallel draft and the live value proceeds: the gradient, never a silent delete.
 *
 */
import { describe, test, expect } from "vitest";
import { type DocHandle } from "@automerge/automerge-repo";
import { ImmutableString } from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";
import type { ParallelDraftsChange } from "../src/parallel-drafts.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const door: ChangeOrigin = { kind: "lares-verb", requestId: "door" };
const island: ChangeOrigin = { kind: "tw-local", instanceId: "island" };

async function oneVessel(): Promise<{ store: AutomergeDocStore; handle: DocHandle<LarDoc> }> {
  const repo = openRepo({ backend: new MemoryBackend() });
  const handle = await repo.create<LarDoc>(emptyLarDoc());
  return { store: new AutomergeDocStore(handle, "working"), handle };
}

async function twoVessels(): Promise<{ glass: AutomergeDocStore; page: AutomergeDocStore; hg: DocHandle<LarDoc>; hp: DocHandle<LarDoc> }> {
  const repo = openRepo({ backend: new MemoryBackend() });
  const hg = await repo.create<LarDoc>(emptyLarDoc());
  const hp = await repo.clone(hg);
  return { glass: new AutomergeDocStore(hg, "working"), page: new AutomergeDocStore(hp, "working"), hg, hp };
}

/** A write at the heads its vessel holds now: the base an island's save names once it has landed the title. */
const at = (store: AutomergeDocStore): { base: readonly string[] } => ({ base: store.headsNow()! });

const INSTANT = new Date(Date.UTC(2026, 10, 28, 10, 0, 0, 7));
const TW5_STRING = "20261128100000007";

describe("instants rest as Automerge timestamps", () => {
  test("RED: a door's Date and an island's TW5 string rest as one timestamp and read as one Date", async () => {
    const { store, handle } = await oneVessel();
    await store.put({ tiddler: { title: "By Door", modified: INSTANT, created: INSTANT } }, door);
    await store.put({ tiddler: { title: "By Island", modified: TW5_STRING, created: TW5_STRING } }, island);
    for (const title of ["By Door", "By Island"]) {
      const rest = (handle.doc()!.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown> }>)[title]!.tiddler;
      expect(rest["modified"], `${title} rests`).toBeInstanceOf(Date);
      const read = (await store.get(title))!.tiddler;
      for (const field of ["created", "modified"]) {
        expect(read[field], `${title}.${field}`).toBeInstanceOf(Date);
        expect((read[field] as Date).getTime(), `${title}.${field}`).toBe(INSTANT.getTime());
      }
    }
  });

  test("RED: a TW5 string and a Date of one instant compare unmoved: the second write makes no change", async () => {
    const { store } = await oneVessel();
    await store.put({ tiddler: { title: "T", text: "x", modified: INSTANT } }, door);
    const before = store.headsNow();
    await store.put({ tiddler: { title: "T", text: "x", modified: TW5_STRING } }, island);
    expect(store.headsNow()).toEqual(before);
    await store.put({ tiddler: { title: "T", text: "x", modified: new Date(INSTANT.getTime()) } }, door);
    expect(store.headsNow()).toEqual(before);
  });

  test("RED: a moved instant lands as a new timestamp", async () => {
    const { store } = await oneVessel();
    await store.put({ tiddler: { title: "T", modified: INSTANT } }, door);
    await store.put({ tiddler: { title: "T", modified: "20261129000000000" } }, island);
    expect(((await store.get("T"))!.tiddler["modified"] as Date).toISOString()).toBe("2026-11-29T00:00:00.000Z");
  });

  test("the ISO cut: a stamp an older write rested as ISO reads as its Date, and compares unmoved against TW5's string", async () => {
    const { store, handle } = await oneVessel();
    handle.change((doc) => {
      (doc.tiddlers as unknown as Record<string, unknown>)["Old"] = { tiddler: { title: new ImmutableString("Old"), modified: new ImmutableString(INSTANT.toISOString()) } };
    });
    expect(((await store.get("Old"))!.tiddler["modified"] as Date).getTime()).toBe(INSTANT.getTime());
    const before = store.headsNow();
    await store.put({ tiddler: { title: "Old", modified: TW5_STRING } }, island);
    expect(store.headsNow()).toEqual(before);
  });

  test("an instant that reads no date stays as sent, one step down the gradient, never an Invalid Date", async () => {
    const { store } = await oneVessel();
    await store.put({ tiddler: { title: "Odd", modified: "not a date" } }, door);
    expect((await store.get("Odd"))!.tiddler["modified"]).toBe("not a date");
  });
});

describe("members cover every list field, tags on any title included", () => {
  test("RED: two vessels tag one tiddler at once; both tags stand and no parallel draft surfaces", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    const heard: ParallelDraftsChange[] = [];
    glass.onParallelDrafts((change) => { heard.push(change); });
    await glass.put({ tiddler: { title: "Note", text: "words", tags: "Shared" } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "Note", text: "words", tags: "Shared [[From Glass]]" } }, island, at(glass));
    await page.put({ tiddler: { title: "Note", text: "words", tags: ["Shared", "FromPage"] } }, door, at(page));
    hg.merge(hp);
    hp.merge(hg);
    const live = (await glass.get("Note"))!.tiddler["tags"] as string[];
    expect([...live].sort()).toEqual(["From Glass", "FromPage", "Shared"]);
    expect((await page.get("Note"))!.tiddler["tags"]).toEqual(live);
    expect(glass.parallelDrafts("Note")).toEqual([]);
    expect(heard).toEqual([]);
  });

  test("RED: a debounce-window save at the older base keeps the remote member", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: "Note", tags: ["A"] } }, island);
    hp.merge(hg);
    const seen = glass.headsNow()!;                                   // the VM has landed ["A"] and nothing since
    await page.put({ tiddler: { title: "Note", tags: ["A", "Remote"] } }, door, at(page));
    hg.merge(hp);                                                     // the remote tag reaches the store, not yet the VM
    await glass.put({ tiddler: { title: "Note", tags: "A Local" } }, island, { base: seen });
    const live = (await glass.get("Note"))!.tiddler["tags"] as string[];
    expect([...live].sort()).toEqual(["A", "Local", "Remote"]);
    expect(glass.parallelDrafts("Note")).toEqual([]);
  });

  test("a member both vessels added reads once, at its first place, on both", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: "Note", tags: ["A"] } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "Note", tags: ["A", "Both"] } }, island, at(glass));
    await page.put({ tiddler: { title: "Note", tags: ["A", "Both"] } }, door, at(page));
    hg.merge(hp);
    hp.merge(hg);
    expect((await glass.get("Note"))!.tiddler["tags"]).toEqual(["A", "Both"]);
    expect((await page.get("Note"))!.tiddler["tags"]).toEqual(["A", "Both"]);
  });

  test("a created record's members rest as a list from its first write, whatever form the hand sent", async () => {
    const { store, handle } = await oneVessel();
    await store.put({ tiddler: { title: "New", tags: "[[a b]] c", list: "x" } }, island);
    const rest = (handle.doc()!.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown> }>)["New"]!.tiddler;
    expect(Array.isArray(rest["tags"]) && Array.isArray(rest["list"])).toBe(true);
    expect((await store.get("New"))!.tiddler).toMatchObject({ tags: ["a b", "c"], list: ["x"] });
  });

  test("GRADIENT: a save with no base on a standing field assigns it whole; a concurrent value surfaces as a draft, the live value proceeds", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: "Note", tags: ["A"] } }, island);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "Note", tags: ["A", "G"] } }, island);
    await page.put({ tiddler: { title: "Note", tags: ["A", "P"] } }, door);
    hg.merge(hp);
    const live = (await glass.get("Note"))!.tiddler["tags"] as string[];
    expect([["A", "G"], ["A", "P"]]).toContainEqual(live);
    const drafts = glass.parallelDrafts("Note");
    expect(drafts.length).toBeGreaterThan(0);
    expect(drafts.map((d) => d.tiddler["tags"])).toContainEqual(live[1] === "G" ? ["A", "P"] : ["A", "G"]);
  });
});
