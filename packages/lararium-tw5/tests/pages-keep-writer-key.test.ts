import { describe, expect, test } from "vitest";
import { trailKeyOf } from "@lararium/mesh/face-who";
import { rig, everywhere } from "./door-rig.js";

describe("a page keeps the writer's trail", () => {
  test("the daemon save replaces a visitor's local name, keeps explicit fields and ignores stamp-only saves", async () => {
    const r = await rig(), title = "lar:///t/writer-key", lineage = "writer-lineage";
    const by = { cap: everywhere, lineage };
    await r.put({ title, text: "left", fields: { modifier: "visitor" } }, by);
    await r.put({ title, text: "mine" }, by);
    expect(r.fields(title)?.modifier).toBe(trailKeyOf(lineage));
    const same = await r.put({ title, text: "mine" }, { cap: everywhere, lineage: "another" });
    expect(same.decision).toBe("noop");
    expect(r.fields(title)?.modifier).toBe(trailKeyOf(lineage));
    await r.put({ title, text: "signed", fields: { modifier: "explicit" } }, by);
    expect(r.fields(title)?.modifier).toBe("explicit");
  });

  test("a write with no speaking key never preserves a visitor's name", async () => {
    const r = await rig(), title = "lar:///t/no-key";
    await r.put({ title, text: "left", fields: { modifier: "visitor" } }, everywhere);
    await r.put({ title, text: "mine", leftBy: "visitor" }, everywhere);
    expect(r.fields(title)?.modifier).toBeUndefined();
  });

  test("a bag write outside the daemon wiki omits the automatic key", async () => {
    const r = await rig(), title = "lar:///t/bag-write";
    await r.put({ bag: "daemon", because: "sibling-lane", title, text: "words", leftBy: "visitor" }, { cap: everywhere, lineage: "writer-lineage" });
    const record = await r.composite.storeForBag("lar:///ha.ka.ba/bags/daemon")!.get(title);
    expect(record?.tiddler.modifier).toBeUndefined();
  });

  test("a leave never mistakes the receiving face's lineage for the sender", async () => {
    const r = await rig(), title = "lar:///t/leave";
    await r.put({ title, text: "left", leftBy: "visitor" }, { cap: everywhere, lineage: "recipient-lineage" });
    expect(r.fields(title)?.modifier).toBeUndefined();
  });
});
