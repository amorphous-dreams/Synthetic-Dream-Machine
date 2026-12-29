import { describe, expect, test } from "vitest";
import { DAEMON, rig, everywhere, doorOver, idOf, speaks } from "./door-rig.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";

describe("a page keeps the writer's trail", () => {
  test("the daemon save replaces a visitor's local name, keeps explicit fields and ignores stamp-only saves", async () => {
    const r = await rig(), title = "lar:///t/writer-key";
    const by = { cap: everywhere, ...speaks("writer") };
    await r.put({ title, text: "left", fields: { modifier: "visitor" } }, by);
    await r.put({ title, text: "mine" }, by);
    expect(r.fields(title)?.modifier).toBe(idOf("writer"));
    const same = await r.put({ title, text: "mine" }, { cap: everywhere, ...speaks("another") });
    expect(same.decision).toBe("noop");
    expect(r.fields(title)?.modifier).toBe(idOf("writer"));
    await r.put({ title, text: "signed", fields: { modifier: "explicit" } }, by);
    expect(r.fields(title)?.modifier).toBe("explicit");
  });

  test("a write nobody signs never preserves a visitor's name", async () => {
    const r = await rig(), title = "lar:///t/no-key";
    await r.put({ title, text: "left", fields: { modifier: "visitor" } }, everywhere);
    await r.put({ title, text: "mine", leftBy: "visitor" }, everywhere);
    expect(r.fields(title)?.modifier).toBeUndefined();
  });

  test("a bag write outside the daemon wiki omits the automatic key", async () => {
    const r = await rig(), title = "lar:///t/bag-write";
    await r.put({ bag: "daemon", because: "sibling-lane", title, text: "words", leftBy: "visitor" }, { cap: everywhere, ...speaks("writer") });
    const record = await r.composite.storeForBag("lar:///ha.ka.ba/bags/daemon")!.get(title);
    expect(record?.tiddler.modifier).toBeUndefined();
  });

  test("a leave never mistakes the receiving face for the sender", async () => {
    const r = await rig(), title = "lar:///t/leave";
    await r.put({ title, text: "left", leftBy: "abcdef123456" }, { cap: everywhere, ...speaks("recipient") });
    expect(r.fields(title)?.modifier).toBeUndefined();
  });

  test("a leave carrying the sender's id stamps it, not the recipient's", async () => {
    const r = await rig(), title = "lar:///t/left-key", key = idOf("sender");
    await r.put({ title, text: "left", leftBy: "visitor", leftAs: key }, { cap: everywhere, ...speaks("recipient") });
    expect(r.fields(title)?.modifier).toBe(key);
  });

  test("a shared bag drops a leave's sender key", async () => {
    const r = await rig(), title = "lar:///t/shared-leave";
    await r.put({ bag: "daemon", because: "sibling-lane", title, text: "left", leftBy: "visitor", leftAs: idOf("sender") }, { cap: everywhere, ...speaks("recipient") });
    expect((await r.composite.storeForBag("lar:///ha.ka.ba/bags/daemon")!.get(title))?.tiddler.modifier).toBeUndefined();
  });

  test.each([["daemon", true, "in a lane"], ["daemon", true, "in its own engine"], ["forge", false, "in a lane"], ["forge", false, "in its own engine"], ["herm", false, "in a lane"], ["herm", false, "in its own engine"]] as const)("a leave into the %s layer keeps the sender's key: %s, %s", async (wiki, stamps, road) => {
    const r = await rig(), bag = `lar:///ha.ka.ba/wikis/${wiki}/working`, title = `lar:///t/lane-${wiki}`;
    const store = new MemoryTiddlerStore(bag);
    r.composite.addLayer({ bagId: bag, store, writable: true });
    const put = doorOver(road === "in a lane" ? { ...r.opts, faceLane: { bag, store } } : r.opts).put;
    const key = idOf("sender");
    await put({ bag, because: "sibling-lane", title, text: "left", leftBy: "visitor", leftAs: key }, { cap: everywhere, ...speaks("recipient") });
    expect((await store.get(title))?.tiddler.modifier).toBe(stamps ? key : undefined);
  });

  test("a rename another face left in the daemon wiki names them on its forwarder", async () => {
    const r = await rig({ shore: true, relink: true }), key = idOf("sender");
    await r.seat(DAEMON, { title: "Soup", text: "one" });
    expect(await r.rename({ title: "Soup", to: "Stew", leftBy: "visitor", leftAs: key }, { cap: everywhere, ...speaks("recipient") })).toMatchObject({ decision: "renamed" });
    expect(r.fields("Soup")).toMatchObject({ "forward-to": "Stew", modifier: key });
  });

  test.each([["forge", "forge/working", true], ["forge", "forge/personal", true], ["herm", "herm/working", false]] as const)("a save at the %s wiki's %s layer signs as a page there signs: %s", async (wiki, slot, signs) => {
    const r = await rig(), bag = `lar:///ha.ka.ba/wikis/${slot}`, title = "lar:///t/two-pens", store = new MemoryTiddlerStore(bag);
    r.composite.addLayer({ bagId: bag, store, writable: true });
    await doorOver({ ...r.opts, faceLane: { bag, store } }).put({ bag, because: "sibling-lane", title, text: "mine" }, { cap: everywhere, ...speaks("writer") });
    expect((await store.get(title))?.tiddler.modifier).toBe(signs ? idOf("writer", wiki) : undefined);
  });
});
