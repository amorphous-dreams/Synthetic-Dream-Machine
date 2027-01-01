/**
 * The record doors: `landRecords` lands titled records and drops others in one change; `landCeremonyTiddlers` lands each ceremony
 * tiddler on its plane only where its title stands absent, and leaves an absent plane alone.
 */
import { describe, expect, test } from "vitest";
import { emptyLarDoc, tiddlerText, type LarDoc } from "../src/base-doc.js";
import { buildCeremonyTiddlers, landCeremonyTiddlers } from "../src/cold-boot-ceremony.js";
import { landRecords, storedLarRecord } from "../src/stored-record.js";
import { ownEntry } from "../src/stored-value.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const plane = async () => await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());
const KEY = "ab".repeat(32);

describe("landRecords", () => {
  test("puts and drops land in one change", async () => {
    const h = await plane();
    await landRecords(h, { "lar:///a/b/c": storedLarRecord("lar:///a/b/c", { text: "one" }, "t"), "lar:///d/e/f": storedLarRecord("lar:///d/e/f", { text: "two" }, "t") });
    await landRecords(h, { "lar:///g/h/i": storedLarRecord("lar:///g/h/i", { text: "three" }, "t") }, ["lar:///a/b/c"]);
    const t = h.doc()!.tiddlers;
    expect(ownEntry(t, "lar:///a/b/c")).toBeUndefined();
    expect(tiddlerText(ownEntry(t, "lar:///d/e/f"))).toBe("two");
    expect(tiddlerText(ownEntry(t, "lar:///g/h/i"))).toBe("three");
  });
});

describe("landCeremonyTiddlers", () => {
  test("a device's record names it by its key alone, and holds no word for the person behind it", () => {
    const [device] = buildCeremonyTiddlers(KEY);
    expect(Object.keys(device!.fields).sort()).toEqual(["createdAt", "did", "kind", "readPolicy", "verifyingKey"]);
  });

  test("each tiddler lands on its plane once, a held title stays, and an absent plane takes none", async () => {
    const [identity, circle] = [await plane(), await plane()];
    const tiddlers = buildCeremonyTiddlers(KEY);
    await landCeremonyTiddlers(identity, circle, tiddlers);
    const heldHeads = identity.heads();
    await landCeremonyTiddlers(identity, circle, buildCeremonyTiddlers(KEY));
    expect(identity.heads()).toEqual(heldHeads);
    expect(Object.keys(identity.doc()!.tiddlers).length + Object.keys(circle.doc()!.tiddlers).length).toBe(tiddlers.length);
    await expect(landCeremonyTiddlers(null, undefined, tiddlers)).resolves.toBeUndefined();
  });
});
