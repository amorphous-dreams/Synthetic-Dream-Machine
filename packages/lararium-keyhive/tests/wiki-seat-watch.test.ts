/** wiki-seat-watch — an event names the wikis whose bindings moved, once, and an event that moves nothing names none. */
import { describe, expect, test } from "vitest";
import type { SlotBindings } from "@lararium/tw5";
import { WorkingLayerRefusal } from "@lararium/mesh/working-layer";
import { watchWikiSeats } from "../src/wiki-seat-watch.js";

function rig() {
  const stands: Record<string, SlotBindings> = {
    garden: { personalUrl: "p", workingUrl: "w" }, notes: { personalUrl: "p2", workingUrl: "w2" },
  };
  const posts: { slugs: readonly string[]; left: readonly string[] }[] = [];
  let reads = 0;
  const watch = watchWikiSeats({ read: async (slug) => { reads++; return { ...stands[slug]! }; }, post: (slugs, left) => { posts.push({ slugs, left }); } });
  return { stands, posts, watch, reads: () => reads };
}

describe("the seat watch", () => {
  test("one event names the one wiki that moved; a burst of events reads each wiki few times; noise names none", async () => {
    const r = rig();
    await r.watch.answer("garden", async () => ({ ...r.stands["garden"]! }));
    await r.watch.answer("notes", async () => ({ ...r.stands["notes"]! }));
    r.watch.moved();
    await r.watch.settled();
    expect(r.posts).toEqual([]);
    r.stands["garden"] = { ...r.stands["garden"]!, writeSlot: "personal" };
    const before = r.reads();
    for (let i = 0; i < 50; i++) r.watch.moved();
    await r.watch.settled();
    expect(r.posts).toEqual([{ slugs: ["garden"], left: [] }]);
    expect(r.reads() - before).toBeLessThanOrEqual(4);
  });

  test("RED: a wiki refused while its seat still travels gets named once the seat lands, and never before; another fault is remembered by nobody", async () => {
    const r = rig();
    await expect(r.watch.answer("garden", async () => { throw new WorkingLayerRefusal("not-here-yet", "on its way"); })).rejects.toMatchObject({ reason: "not-here-yet" });
    await expect(r.watch.answer("notes", async () => { throw new Error("the store fell"); })).rejects.toThrow("the store fell");
    r.stands["garden"] = { personalUrl: "p", workingUrl: null };   // a read mints nothing, so a wiki still on its way reads with no layer
    r.watch.moved();
    await r.watch.settled();
    expect(r.posts).toEqual([]);
    r.stands["garden"] = { personalUrl: "p", workingUrl: "hers" };
    r.watch.moved();
    await r.watch.settled();
    r.watch.moved();
    await r.watch.settled();
    expect(r.posts).toEqual([{ slugs: ["garden"], left: [] }]);
  });

  test("an act that moves a seat in steps names only where it ended, and still reads after it threw", async () => {
    const r = rig();
    await r.watch.answer("garden", async () => ({ ...r.stands["garden"]! }));
    await r.watch.during(async () => {
      r.stands["garden"] = { ...r.stands["garden"]!, workingUrl: null };
      r.watch.moved();
      await new Promise<void>((done) => setImmediate(done));
      r.stands["garden"] = { ...r.stands["garden"]!, workingUrl: "w" };
    });
    await r.watch.settled();
    expect(r.posts).toEqual([]);
    await r.watch.during(async () => { r.stands["garden"] = { ...r.stands["garden"]!, workingUrl: "shared" }; throw new Error("late step"); }).catch(() => undefined);
    await r.watch.settled();
    expect(r.posts).toEqual([{ slugs: ["garden"], left: [] }]);
  });

  test("an opening that mints layer by layer names no half-minted wiki, though each layer raises its own event", async () => {
    const r = rig();
    r.stands["garden"] = { personalUrl: null, workingUrl: null };
    await r.watch.answer("garden", async () => ({ ...r.stands["garden"]! }));
    await r.watch.answer("garden", async () => {
      for (const layer of ["personalUrl", "workingUrl"] as const) {
        r.stands["garden"] = { ...r.stands["garden"]!, [layer]: layer };
        r.watch.moved();
        await new Promise<void>((done) => setImmediate(done));
      }
      return { ...r.stands["garden"]! };
    });
    await r.watch.settled();
    expect(r.posts).toEqual([]);
  });

  test("a seat that moves while an answer runs still gets named; a wiki that left never does", async () => {
    const r = rig();
    await r.watch.answer("garden", async () => { const read = { ...r.stands["garden"]! }; r.stands["garden"] = { ...read, workingUrl: "shared" }; r.watch.moved(); return read; });
    await r.watch.settled();
    expect(r.posts).toEqual([{ slugs: ["garden"], left: [] }]);
    r.watch.left("garden");
    r.stands["garden"] = { personalUrl: null, workingUrl: null };
    r.watch.moved();
    await r.watch.settled();
    expect(r.posts.slice(1)).toEqual([{ slugs: [], left: ["garden"] }]);
  });
});
