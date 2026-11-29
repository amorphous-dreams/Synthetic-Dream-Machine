/**
 * field-form-store — the doc store rests each field in the form `$tw.Tiddler` holds it (`field-form.ts`).
 *
 * INSTANTS: `created` and `modified` rest as Automerge timestamps. A door put carrying a `Date` and an island save carrying
 * TW5's string read back the same `Date`; a TW5 string and a `Date` of one instant compare unmoved (zero ops).
 *
 * Research: lar:///ha.ka.ba/kahua/memory/research/tw5-field-forms-crdt-bindings
 */
import { describe, test, expect } from "vitest";
import { Repo, type DocHandle } from "@automerge/automerge-repo";
import { ImmutableString } from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";

const door: ChangeOrigin = { kind: "lares-verb", requestId: "door" };
const island: ChangeOrigin = { kind: "tw-local", instanceId: "island" };

function oneVessel(): { store: AutomergeDocStore; handle: DocHandle<LarDoc> } {
  const repo = new Repo({ network: [] });
  const handle = repo.create<LarDoc>(emptyLarDoc());
  return { store: new AutomergeDocStore(handle, "working"), handle };
}

const INSTANT = new Date(Date.UTC(2026, 10, 28, 10, 0, 0, 7));
const TW5_STRING = "20261128100000007";

describe("instants rest as Automerge timestamps", () => {
  test("RED: a door's Date and an island's TW5 string rest as one timestamp and read as one Date", async () => {
    const { store, handle } = oneVessel();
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
    const { store } = oneVessel();
    await store.put({ tiddler: { title: "T", text: "x", modified: INSTANT } }, door);
    const before = store.headsNow();
    await store.put({ tiddler: { title: "T", text: "x", modified: TW5_STRING } }, island);
    expect(store.headsNow()).toEqual(before);
    await store.put({ tiddler: { title: "T", text: "x", modified: new Date(INSTANT.getTime()) } }, door);
    expect(store.headsNow()).toEqual(before);
  });

  test("RED: a moved instant lands as a new timestamp", async () => {
    const { store } = oneVessel();
    await store.put({ tiddler: { title: "T", modified: INSTANT } }, door);
    await store.put({ tiddler: { title: "T", modified: "20261129000000000" } }, island);
    expect(((await store.get("T"))!.tiddler["modified"] as Date).toISOString()).toBe("2026-11-29T00:00:00.000Z");
  });

  test("the ISO cut: a stamp an older write rested as ISO reads as its Date, and compares unmoved against TW5's string", async () => {
    const { store, handle } = oneVessel();
    handle.change((doc) => {
      (doc.tiddlers as unknown as Record<string, unknown>)["Old"] = { tiddler: { title: new ImmutableString("Old"), modified: new ImmutableString(INSTANT.toISOString()) } };
    });
    expect(((await store.get("Old"))!.tiddler["modified"] as Date).getTime()).toBe(INSTANT.getTime());
    const before = store.headsNow();
    await store.put({ tiddler: { title: "Old", modified: TW5_STRING } }, island);
    expect(store.headsNow()).toEqual(before);
  });

  test("an instant that reads no date stays as sent, one step down the gradient, never an Invalid Date", async () => {
    const { store } = oneVessel();
    await store.put({ tiddler: { title: "Odd", modified: "not a date" } }, door);
    expect((await store.get("Odd"))!.tiddler["modified"]).toBe("not a date");
  });
});
