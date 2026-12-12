/**
 * kahua-adopt — the stage a device mounts reads off the face's verified pin; a catalog entry stays a mount hint only.
 *
 * SECURITY CLASS (authority input: the catalog entry, the projection's pin). Reds: a pinned face mounts its pin, with or
 * without an agreeing entry. Controls: an entry naming another document refuses by name and mounts nothing; an entry with no
 * pin behind it refuses the same; a face with no pin and no entry stands the layer absent, by name.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { describe, expect, test } from "vitest";
import { adoptKahuaPlane, adoptedKahuaUrl, kahuaStageDocUrl, KAHUA_PLANE } from "../src/index.js";

const GROUP = "0x" + "4b".repeat(16);
const PIN = kahuaStageDocUrl(GROUP);
const pinned = { planes: { intents: "automerge:intents", [KAHUA_PLANE]: PIN } };
const unpinned = { planes: { intents: "automerge:intents" } };

describe("a device adopts the face's kahua stage from its verified pin", () => {
  test("RED: the pin mounts, with no entry and with an agreeing entry", () => {
    expect(adoptKahuaPlane(pinned, GROUP, null)).toEqual({ mount: PIN });
    expect(adoptKahuaPlane(pinned, GROUP, undefined)).toEqual({ mount: PIN });
    expect(adoptKahuaPlane(pinned, GROUP, PIN)).toEqual({ mount: PIN });
    expect(adoptedKahuaUrl(adoptKahuaPlane(pinned, GROUP, PIN))).toBe(PIN);
  });

  test("RED: a catalog entry naming another document never blocks the pin: the pin mounts and the stale entry reads by name", () => {
    // The entry carries a mount hint alone and the mount reads the pin alone, so an entry naming another document redirects
    // nothing; a joinee's floor face leaves exactly such an entry before the join, and refusing on it left the page unmounted.
    const r = adoptKahuaPlane(pinned, GROUP, "automerge:forged");
    expect(r).toEqual({ mount: PIN, staleEntry: "automerge:forged" });
    expect(adoptedKahuaUrl(r)).toBe(PIN);
  });

  test("CONTROL: a catalog entry with no pin behind it mounts nothing: the layer stands absent and the entry reads stale", () => {
    const r = adoptKahuaPlane(unpinned, GROUP, "automerge:forged");
    expect(r).toEqual({ absent: "kahua-unpinned", staleEntry: "automerge:forged" });
    expect(adoptedKahuaUrl(r)).toBeNull();
  });

  test("CONTROL: a face with no pinned kahua stands the layer absent, by name, never a throw", () => {
    expect(adoptKahuaPlane(unpinned, GROUP, null)).toEqual({ absent: "kahua-unpinned" });
    expect(adoptKahuaPlane(unpinned, GROUP, "")).toEqual({ absent: "kahua-unpinned" });
    expect(adoptedKahuaUrl(adoptKahuaPlane(unpinned, GROUP, null))).toBeNull();
  });
});
