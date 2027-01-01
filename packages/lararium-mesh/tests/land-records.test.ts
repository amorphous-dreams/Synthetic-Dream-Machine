/**
 * The record doors: `landRecords` lands titled records and drops others in one change; `landDeviceEntry` lands a device's
 * entry on its face's identities plane only where its title stands absent.
 */
import { describe, expect, test } from "vitest";
import { emptyLarDoc, tiddlerText, type LarDoc } from "../src/base-doc.js";
import { deviceEntryOf, landDeviceEntry } from "../src/cold-boot-ceremony.js";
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

describe("landDeviceEntry", () => {
  test("a device's record names it by its key alone, and holds no word for the person behind it", () => {
    expect(Object.keys(deviceEntryOf(KEY).fields).sort()).toEqual(["createdAt", "did", "kind", "readPolicy", "verifyingKey"]);
  });

  test("the entry lands once, and a held title stays", async () => {
    const identities = await plane();
    expect(await landDeviceEntry(identities, KEY)).toBe(true);
    const heldHeads = identities.heads();
    expect(await landDeviceEntry(identities, KEY)).toBe(false);
    expect(identities.heads()).toEqual(heldHeads);
    expect(Object.keys(identities.doc()!.tiddlers)).toHaveLength(1);
  });
});
