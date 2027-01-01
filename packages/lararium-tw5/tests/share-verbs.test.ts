/**
 * share-verbs — the share entries rest in the vessel's control document: `share-set` writes or removes one entry (its filters read
 * as a title list of pet-names), `share-list` answers them; a filter operator or a torn slug refuses by name.
 */
import { describe, expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { VESSEL_STATE_HOME } from "@lararium/mesh/vessel-state";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeShareListReactor, makeShareSetReactor } from "../src/share-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";

const ctx = (composite: CompositeStore): VerbContext => ({ daemon: composite, invocation: { requestId: "r", action: "share-set", args: {} } as unknown as Verb, cap: async () => ({ ok: true }) }) as VerbContext;

describe("the share entries in the control document", () => {
  test("set, list, replace and remove one entry; a filter operator and a torn slug refuse", async () => {
    const control = new CompositeStore();
    control.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: true });
    const set = makeShareSetReactor({ state: () => control }), list = makeShareListReactor({ state: () => control });
    await set({ slug: "notes", read: "reader [[the referee]]", write: "owner", note: "why" }, ctx(control));
    expect((await control.get("$:/config/lares/share/notes"))?.tiddler["read"]).toBe("reader [[the referee]]");
    expect((await list({}, ctx(control)))["entries"]).toEqual([{ slug: "notes", kind: "bag", read: "reader [[the referee]]", write: "owner", note: "why" }]);
    await set({ slug: "notes", read: "*", write: "" }, ctx(control));
    expect((await list({}, ctx(control)))["entries"]).toEqual([{ slug: "notes", kind: "bag", read: "*", write: "" }]);
    await expect(set({ slug: "notes", read: "[tag[x]]" }, ctx(control))).rejects.toMatchObject({ reason: "share-filter-unsupported" });
    await expect(set({ slug: "Not A Slug", read: "*" }, ctx(control))).rejects.toMatchObject({ reason: "share-slug-malformed" });
    await set({ slug: "notes", remove: true }, ctx(control));
    expect((await list({}, ctx(control)))["entries"]).toEqual([]);
  });

  test("an entry of another kind standing for the slug refuses share-kind-standing and writes nothing; unshared first, the other kind sets", async () => {
    const control = new CompositeStore();
    control.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: true });
    const set = makeShareSetReactor({ state: () => control }), list = makeShareListReactor({ state: () => control });
    await set({ slug: "cold-shelf", kind: "wiki", read: "referee", write: "", owner: "steward" }, ctx(control));
    const refused = set({ slug: "cold-shelf", kind: "bag", read: "engineer referee", write: "" }, ctx(control));
    await expect(refused).rejects.toMatchObject({ reason: "share-kind-standing" });
    await expect(set({ slug: "cold-shelf", kind: "bag", read: "x", write: "" }, ctx(control))).rejects.toThrow(/stands shared as a wiki entry.*unshare it first/);
    expect((await list({}, ctx(control)))["entries"], "the wiki tiddler stands whole").toEqual([{ slug: "cold-shelf", kind: "wiki", read: "referee", write: "", owner: "steward" }]);
    await set({ slug: "cold-shelf", owner: "steward", remove: true }, ctx(control));
    await set({ slug: "cold-shelf", kind: "bag", read: "engineer", write: "" }, ctx(control));
    expect((await list({}, ctx(control)))["entries"]).toEqual([{ slug: "cold-shelf", kind: "bag", read: "engineer", write: "" }]);
  });

  test("RED: a bag typed by the id a shared wiki already rests under refuses too, whatever word the wiki wears", async () => {
    const control = new CompositeStore(), id = `id-${"a".repeat(26)}`;
    control.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: true });
    const set = makeShareSetReactor({ state: () => control });
    await set({ slug: "garden", kind: "wiki", wiki: id, read: "ben", write: "", owner: "ana" }, ctx(control));
    await expect(set({ slug: id, kind: "bag", read: "cy", write: "", owner: "ana" }, ctx(control))).rejects.toMatchObject({ reason: "share-kind-standing" });
    await set({ slug: id, kind: "bag", read: "cy", write: "", owner: "ben" }, ctx(control));
  });

  test("an entry set with its owner keeps the owner by pet-name, as the file's entry does", async () => {
    const control = new CompositeStore();
    control.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: true });
    const set = makeShareSetReactor({ state: () => control }), list = makeShareListReactor({ state: () => control });
    expect(await set({ slug: "notes", kind: "wiki", read: "referee", write: "engineer", owner: " steward " }, ctx(control))).toMatchObject({ entry: { owner: "steward" } });
    expect((await list({}, ctx(control)))["entries"]).toEqual([{ slug: "notes", kind: "wiki", read: "referee", write: "engineer", owner: "steward" }]);
    await set({ slug: "garden", kind: "wiki", read: "referee", write: "engineer", owner: "" }, ctx(control));
    const garden = async () => ((await list({}, ctx(control)))["entries"] as Array<{ slug: string }>).filter((r) => r.slug === "garden");
    expect(await garden(), "CONTROL: a blank owner sets none").toEqual([{ slug: "garden", kind: "wiki", read: "referee", write: "engineer" }]);
    await set({ slug: "garden", kind: "wiki", read: "referee", write: "", owner: "steward" }, ctx(control));
    expect(await garden(), "the entry no owner claimed turns into its owner's").toEqual([{ slug: "garden", kind: "wiki", read: "referee", write: "", owner: "steward" }]);
    await set({ slug: "garden", kind: "bag", read: "steward", write: "", owner: "engineer" }, ctx(control));
    expect(await garden(), "another face shares its own beside it").toHaveLength(2);
    await set({ slug: "garden", owner: "engineer", remove: true }, ctx(control));
    expect(await garden(), "one leaves and the other stands").toEqual([{ slug: "garden", kind: "wiki", read: "referee", write: "", owner: "steward" }]);
  });
});
