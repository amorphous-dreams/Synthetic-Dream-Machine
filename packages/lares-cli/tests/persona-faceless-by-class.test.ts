/**
 * A HERM MINTS NO FACE AT THE CLI DOOR. `personaSlotCeiling("herm") === 0` stood in mesh while the CLI's
 * `vesselCeiling` hard-coded `"hearth"`, so nothing at the one door that mints a persona root ever asked the
 * class (measured 2026-09-12 while a harness tried to seat a charter on a Herm). The class now reads off the
 * dial the daemon boots by.
 */
import { describe, expect, test } from "vitest";
import { parseIndex, vesselCeiling } from "../src/commands/persona.js";
import { PERSONA_SLOTS_TITLE, configValue } from "@lararium/mesh/config-defaults";

describe("persona new on a Herm", () => {
  test("LAR_RECIPE=herm refuses index 0 as faceless-by-class", () => {
    expect(vesselCeiling({ LAR_RECIPE: "herm" }).cls).toBe("herm");
    expect(() => parseIndex("0", { LAR_RECIPE: "herm" })).toThrow(/no human face by class/);
  });
  /** CONTROL: a hearth (no recipe, or any other) mints index 0 as before. */
  test("a hearth still mints", () => {
    expect(vesselCeiling({}).cls).toBe("hearth");
    expect(parseIndex("0", {})).toBe(0);
    expect(parseIndex("0", { LAR_RECIPE: "lararium" })).toBe(0);
  });
  /** The slot ceiling rides the house's `$:/config/lares/persona/slots` setting; no environment name carries it. */
  test("the ceiling reads the config setting; LAR_PERSONA_SLOTS decides nothing", () => {
    const two = () => configValue(PERSONA_SLOTS_TITLE, "2");
    expect(vesselCeiling({}, two).declared).toBe(2);
    expect(parseIndex("1", {}, two)).toBe(1);
    expect(() => parseIndex("2", {}, two)).toThrow(/slot ceiling \(2\).*\$:\/config\/lares\/persona\/slots/);
    expect(vesselCeiling({ LAR_PERSONA_SLOTS: "2" }, () => configValue(PERSONA_SLOTS_TITLE, undefined)).declared).toBeUndefined();
  });
});
