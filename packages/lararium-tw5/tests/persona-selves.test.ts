/**
 * persona-selves.test — the per-field CRDT beneath a human's own-persona names on persona.
 *
 * The property that earns this module its existence reads as a REFUSAL TO CLOBBER: two vessels of one human
 * rename different things concurrently and BOTH edits survive, because each name carries its own value+stamp
 * pair and a write touches nothing else. These pin that, and pin that no stamp gates a write.
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/persona-policy
 */
import { describe, test, expect } from "vitest";
import {
  foldPersonaSelf,
  withPersonaSelfName, withoutPersonaSelfName, type PersonaSelfFields,
} from "../src/persona-selves.js";
import { PERSONA_SELF_TITLE } from "@lararium/mesh/lar-uris";

const T0 = "2026-01-01T00:00:00.000Z";
const T1 = "2026-01-02T00:00:00.000Z";
const T2 = "2026-01-03T00:00:00.000Z";

describe("one self tiddler — two names, two stamps, no shared field", () => {
  test("a name writes its own value+stamp pair and titles the record", () => {
    const f = withPersonaSelfName({}, "petname", "veil-three", T0);
    expect(f["petname"]).toBe("veil-three");
    expect(f["petname@"]).toBe(T0);
    expect(f["title"]).toBe(PERSONA_SELF_TITLE);
  });

  test("★ renaming ONE name leaves the OTHER's value and stamp untouched ★", () => {
    // The whole point: a fleet-mate renaming the Handle must not lose this device's pet-name to a merge.
    let f: PersonaSelfFields = withPersonaSelfName({}, "petname", "veil-one", T0);
    f = withPersonaSelfName(f, "handle", "Kahu Alpha", T1);
    expect(foldPersonaSelf(f)).toEqual({ petname: "veil-one", handle: "Kahu Alpha" });
    expect(f["petname@"]).toBe(T0);   // untouched by the handle write
    expect(f["handle@"]).toBe(T1);
  });

  test("★ a write stamped EARLIER than the held stamp still lands; the stamp rides as witness ★", () => {
    const fresh = withPersonaSelfName({}, "petname", "current", T2);
    const behind = withPersonaSelfName(fresh, "petname", "renamed", T0);
    expect(behind).not.toBe(fresh);
    expect(foldPersonaSelf(behind).petname).toBe("renamed");
    expect(behind["petname@"]).toBe(T0);             // the stamp witnesses the write and decides nothing
  });

  test("a LATER stamp does advance the name — a real rename lands", () => {
    const first = withPersonaSelfName({}, "petname", "old", T0);
    const next  = withPersonaSelfName(first, "petname", "current", T2);
    expect(foldPersonaSelf(next).petname).toBe("current");
  });

  test("clearing a name writes its stamp as witness, and a later write lands whatever its stamp", () => {
    const named   = withPersonaSelfName({}, "handle", "Kahu Gamma", T0);
    const cleared = withoutPersonaSelfName(named, "handle", T1);
    expect(foldPersonaSelf(cleared).handle).toBeUndefined();
    // A rename stamped BEFORE the clear lands too; the stamp gates nothing.
    expect(foldPersonaSelf(withPersonaSelfName(cleared, "handle", "renamed-again", T0)).handle).toBe("renamed-again");
  });

  test("a whitespace-only value folds ABSENT — a blank never reads as a name", () => {
    expect(foldPersonaSelf({ petname: "   " })).toEqual({});
  });
});

describe("the concurrent-fleet case, played out", () => {
  test("★ two vessels rename DIFFERENT names of the SAME persona — both survive the merge ★", () => {
    const base = withPersonaSelfName({}, "petname", "old-label", T0);
    // Vessel A renames the private label; vessel B declares a Handle. Automerge merges by FIELD, and the two
    // writes touch disjoint fields, so the merged doc carries both — no last-writer-wins over the record.
    const a = withPersonaSelfName(base, "petname", "new-label", T1);
    const b = withPersonaSelfName(base, "handle", "Kahu Alpha", T1);
    const merged: PersonaSelfFields = { ...a, ...b, petname: a["petname"], "petname@": a["petname@"] };
    expect(foldPersonaSelf(merged)).toEqual({ petname: "new-label", handle: "Kahu Alpha" });
  });

  test("two vessels rename the SAME name — each write lands its value, and the human can rename again", () => {
    const base  = withPersonaSelfName({}, "petname", "old", T0);
    const later = withPersonaSelfName(base, "petname", "b-wins", T2);
    // An earlier-stamped write arriving afterwards lands; concurrent writes settle by Automerge's field merge.
    expect(foldPersonaSelf(withPersonaSelfName(later, "petname", "a-late", T1)).petname).toBe("a-late");
  });
});
