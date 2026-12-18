/**
 * floor-card-seed-pin — the seed entry reads the pin: a pin whose offering already carries the seed's skins reads level and names
 * no offer, while a seed the pin lacks still reads as an offer the image's next boot follows.
 */
import { describe, expect, test } from "vitest";
import { readFloorDrifts } from "../src/floor-card.js";

const ratchets = (engine: "same" | "moved") => (["engine", "grammar", "lararium", "plugins", "floor"] as const).map((ratchet) => ({
  ratchet, record: "a", other: "b", reading: ratchet === "engine" ? engine : "moved" as const,
}));
const entryOf = (onPin: boolean | undefined, engine: "same" | "moved" = "same", more: { engineOnPin?: boolean; engineFollows?: boolean } = {}) => readFloorDrifts({
  seed: { cid: "s".repeat(8), ratchets: ratchets(engine), ...(onPin === undefined ? {} : { onPin }), ...more }, shadow: null, lag: undefined,
}).find((r) => r.word === "seed offer")!;

describe("the seed entry reads the pin", () => {
  test("a pin that carries the seed reads level and names no offer", () => {
    const entry = entryOf(true);
    expect(entry.state).toBe("level");
    expect(entry.detail).toContain("the pin already carries this seed; serving stands on the founding record because");
    expect(entry.detail).not.toContain("follow at the next boot");
  });
  test("CONTROL: a seed the pin lacks still waits as an offer the next boot follows", () => {
    const entry = entryOf(undefined);
    expect(entry.state).toBe("drifts");
    expect(entry.detail).toContain("a newer seed waits");
    expect(entry.detail).toContain("follow at the next boot by themselves");
    expect(entry.next).toBe("lares vessel floor seed");
  });
  test("RED (floor.road.reads-whole): a moved engine reads held alone where the skins stand on the pin, never a newer seed that waits for a follow already done", () => {
    const entry = entryOf(true, "moved");
    expect(entry.state).toBe("drifts");
    expect(entry.count).toBe(1);
    expect(entry.carriers).toEqual(["engine"]);
    expect(entry.detail).toContain("the pin already carries this seed's skins over the base's engine; the engine alone waits: held (engine)");
    expect(entry.detail).not.toContain("a newer seed waits");
    expect(entry.detail).not.toContain("follow at the next boot");
    expect(entry.next).toBe("lares vessel floor status grain=seed");
  });
  test("RED (engine.follows.the-holder): a household pin naming the seed's engine carries the whole seed and reads level, never a held engine", () => {
    const entry = entryOf(true, "moved", { engineOnPin: true, engineFollows: true });
    expect(entry.state).toBe("level");
    expect(entry.detail).toContain("the pin already carries this seed; serving stands on the founding record because");
    expect(entry.detail).not.toContain("held (engine)");
  });
  test("RED (engine.follows.the-holder): a household pin carrying the skins and not yet the engine waits on the next boot's follow, never on a cadence", () => {
    const entry = entryOf(true, "moved", { engineFollows: true });
    expect(entry.state).toBe("drifts");
    expect(entry.detail).toContain("its engine waits on the next boot's follow, pinned to the seed's engine CID");
    expect(entry.detail).not.toContain("held (engine)");
    expect(entry.next).toBe("lares vessel floor seed");
  });
  test("CONTROL: a moved engine with the skins off the pin still reads the offer and the held engine both", () => {
    const entry = entryOf(false, "moved");
    expect(entry.detail).toContain("a newer seed waits");
    expect(entry.detail).toContain("held (engine)");
  });
});
