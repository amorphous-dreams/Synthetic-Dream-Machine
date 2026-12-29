/**
 * persona-selves-plane — a human's own-persona names land on the persona plane's store, read back, and touch
 * nothing beside their own self tiddler.
 *
 *   P1  one write moves ONE name's value+stamp pair; the fold reads it back.
 *   P2  the two names carry separate stamps: a Handle write never re-stamps the pet-name.
 *   P4  an empty value clears one name and leaves the other standing.
 *   P5  a write stamped earlier than the held stamp still lands; the stamp rides as witness.
 *   P6  only the persona's own self tiddler moves; the identity machinery beside it stays untouched and unread.
 *   P8  no move takes a seat claim: the written tiddler carries the two names, their stamps and its title alone.
 *   P9  FILL writes only where the plane never held the name: it lands over nothing, and it replaces neither a
 *       standing name nor a clear, whatever its stamp.   CONTROL: the same write without `fill` replaces.
 */
import { describe, expect, test } from "vitest";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { readPersonaSelf, writePersonaSelfName } from "../src/persona-selves-plane.js";
import { PERSONA_SELF_TITLE, PERSONA_NAMESPACE } from "@lararium/mesh/lar-uris";
import { mutableLarRecord } from "@lararium/mesh/base-doc";

const store = (): MemoryTiddlerStore => new MemoryTiddlerStore(PERSONA_NAMESPACE);
const fieldsOf = async (s: MemoryTiddlerStore): Promise<Record<string, unknown>> =>
  ((await s.get(PERSONA_SELF_TITLE))?.tiddler ?? {}) as Record<string, unknown>;

describe("the two names on the persona plane", () => {
  test("P1 — one write lands one name and the fold reads it back", async () => {
    const s = store();
    expect(await writePersonaSelfName(s, "petname", "veil-two", "t1")).toEqual({ written: true });
    expect(await readPersonaSelf(s)).toEqual({ petname: "veil-two" });
    await writePersonaSelfName(s, "handle", "Kahu Beta", "t2");
    expect(await readPersonaSelf(s)).toEqual({ petname: "veil-two", handle: "Kahu Beta" });
  });

  test("P2 — a Handle write never re-stamps the pet-name", async () => {
    const s = store();
    await writePersonaSelfName(s, "petname", "veil-one", "t1");
    await writePersonaSelfName(s, "handle", "Kahu Alpha", "t9");
    const fields = await fieldsOf(s);
    expect(fields["petname@"]).toBe("t1");
    expect(fields["handle@"]).toBe("t9");
  });

  test("P4 — an empty value clears one name and leaves the other standing", async () => {
    const s = store();
    await writePersonaSelfName(s, "petname", "burner", "t1");
    await writePersonaSelfName(s, "handle", "Kahu Gamma", "t1");
    expect(await writePersonaSelfName(s, "petname", "", "t2")).toEqual({ written: true });
    expect(await readPersonaSelf(s)).toEqual({ handle: "Kahu Gamma" });
  });

  test("P5 — a write stamped earlier than the held stamp still lands", async () => {
    const s = store();
    await writePersonaSelfName(s, "petname", "the-newer-name", "t5");
    expect(await writePersonaSelfName(s, "petname", "a-behind-clock-name", "t4")).toEqual({ written: true });
    expect(await readPersonaSelf(s)).toEqual({ petname: "a-behind-clock-name" });
    expect(await writePersonaSelfName(s, "petname", "the-newest-name", "t6")).toEqual({ written: true });
    expect(await readPersonaSelf(s)).toEqual({ petname: "the-newest-name" });
  });

  test("P6 — only the persona's own self tiddler moves; the identity machinery stays untouched and unread", async () => {
    const s = store();
    s._seed(mutableLarRecord(`${PERSONA_NAMESPACE}/binding/signer-did`, { text: "0xdead" }, "lararium-seed"));
    await writePersonaSelfName(s, "petname", "veil-three", "t1");
    await writePersonaSelfName(s, "handle", "Kahu Gamma", "t1");
    expect((await s.listVisible()).sort()).toEqual([`${PERSONA_NAMESPACE}/binding/signer-did`, PERSONA_SELF_TITLE].sort());
    expect(await readPersonaSelf(s)).toEqual({ petname: "veil-three", handle: "Kahu Gamma" });
    expect(((await s.get(`${PERSONA_NAMESPACE}/binding/signer-did`))?.tiddler as { text?: string })?.text).toBe("0xdead");
  });

  test("P8 — the written tiddler carries the two names, their stamps and its title alone", async () => {
    const s = store();
    await writePersonaSelfName(s, "petname", "veil-one", "t1");
    await writePersonaSelfName(s, "handle", "Kahu Alpha", "t1");
    expect(Object.keys(await fieldsOf(s)).sort()).toEqual(["handle", "handle@", "petname", "petname@", "title"]);
  });

  test("P9 — fill lands over nothing and never over a standing name or a clear", async () => {
    const s = store();
    expect(await writePersonaSelfName(s, "petname", "carried-up", "t9", { fill: true })).toEqual({ written: true });
    expect(await writePersonaSelfName(s, "petname", "an-old-local-name", "t99", { fill: true })).toEqual({ written: false });
    expect(await readPersonaSelf(s)).toEqual({ petname: "carried-up" });
    await writePersonaSelfName(s, "petname", "", "t100");                                        // a fleet-mate cleared it
    expect(await writePersonaSelfName(s, "petname", "an-old-local-name", "t200", { fill: true })).toEqual({ written: false });
    expect(await readPersonaSelf(s)).toBeNull();
    expect(await writePersonaSelfName(s, "handle", "Kahu Alpha", "t1", { fill: true })).toEqual({ written: true });   // the other name never stood
    expect(await writePersonaSelfName(s, "petname", "a-rename", "t300")).toEqual({ written: true });                 // control
    expect(await readPersonaSelf(s)).toEqual({ petname: "a-rename", handle: "Kahu Alpha" });
  });
});
