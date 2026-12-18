/**
 * config-defaults — one table ships every `$:/config/lares/…` default, and one pure reader turns a tiddler's text into
 * the standing value: blank leaves the default, unreadable text falls to it and names the title.
 */
import { describe, expect, test } from "vitest";
import {
  BROKER_MAX_GB_TITLE, CARRIAGE_RADIUS_TITLE, CONFIG_DEFAULTS, DISK_MIN_C_GB_TITLE, MEMORY_PREWARM_TITLE, PERSONA_SLOTS_TITLE,
  SIBLING_HERMS_TITLE, TALOS_ERA_TITLE, TRUNK_TITLE, configFileName, configList, configNumber, configOn, configShadowBody, configValue, talosEra, trunkName,
} from "../src/config-defaults.js";

describe("config-defaults", () => {
  test("every tiddler sits under $:/config/lares/ and its own default reads under its kind", () => {
    for (const title of Object.keys(CONFIG_DEFAULTS)) {
      expect(title.startsWith("$:/config/lares/")).toBe(true);
      expect(configValue(title, CONFIG_DEFAULTS[title]!.text)).toEqual({ text: CONFIG_DEFAULTS[title]!.text, source: "default", note: null });
    }
  });

  test("blank or absent text leaves the default standing; a live value reads live", () => {
    expect(configValue(CARRIAGE_RADIUS_TITLE, undefined)).toEqual({ text: "1", source: "default", note: null });
    expect(configValue(CARRIAGE_RADIUS_TITLE, "  \n")).toEqual({ text: "1", source: "default", note: null });
    expect(configValue(CARRIAGE_RADIUS_TITLE, " 3\n")).toEqual({ text: "3", source: "live", note: null });
    expect(configNumber(configValue(DISK_MIN_C_GB_TITLE, "12.5"))).toBe(12.5);
  });

  test("text the kind cannot read falls to the default and the note names the title", () => {
    const whole = configValue(CARRIAGE_RADIUS_TITLE, "1.5");
    expect(whole).toMatchObject({ text: "1", source: "default" });
    expect(whole.note).toContain(CARRIAGE_RADIUS_TITLE);
    expect(configValue(BROKER_MAX_GB_TITLE, "lots").note).toContain(BROKER_MAX_GB_TITLE);
    expect(configValue(DISK_MIN_C_GB_TITLE, "-1").source).toBe("default");
  });

  test("an unset numeric setting reads no number; a set one reads its number", () => {
    expect(configNumber(configValue(PERSONA_SLOTS_TITLE, undefined))).toBeUndefined();
    expect(configNumber(configValue(PERSONA_SLOTS_TITLE, "4"))).toBe(4);
  });

  test("a list parts on lines and commas; empty names nothing", () => {
    expect(configList(configValue(SIBLING_HERMS_TITLE, undefined))).toEqual([]);
    expect(configList(configValue(SIBLING_HERMS_TITLE, "wss://a.example\n wss://b.example , wss://c.example\n"))).toEqual(["wss://a.example", "wss://b.example", "wss://c.example"]);
  });

  test("the memory pre-warm switch ships off, and `on` alone lights it", () => {
    expect(configOn(configValue(MEMORY_PREWARM_TITLE, undefined))).toBe(false);
    expect(configOn(configValue(MEMORY_PREWARM_TITLE, " ON \n"))).toBe(true);
    expect(configOn(configValue(MEMORY_PREWARM_TITLE, "yes"))).toBe(false);
    expect(configFileName(MEMORY_PREWARM_TITLE)).toBe("config-sensorium-memory-prewarm.tid");
  });

  test("the talos era ships alpha, and `beta` alone flips it", () => {
    expect(talosEra(configValue(TALOS_ERA_TITLE, undefined))).toBe("alpha");
    expect(talosEra(configValue(TALOS_ERA_TITLE, " Beta \n"))).toBe("beta");
    expect(talosEra(configValue(TALOS_ERA_TITLE, "gamma"))).toBe("alpha");
    expect(configFileName(TALOS_ERA_TITLE)).toBe("config-talos-era.tid");
  });

  test("the trunk ships develop, and a repo's tiddler names its own", () => {
    expect(trunkName(configValue(TRUNK_TITLE, undefined))).toBe("develop");
    expect(trunkName(configValue(TRUNK_TITLE, " main \n"))).toBe("main");
    expect(configFileName(TRUNK_TITLE)).toBe("config-trunk.tid");
  });

  test("an unreadable source leaves the default and carries the cause", () => {
    expect(configValue(CARRIAGE_RADIUS_TITLE, "7", "the herm did not answer")).toEqual({ text: "1", source: "default", note: "the herm did not answer" });
  });

  test("a title outside the table refuses, and each tiddler names one flat file", () => {
    expect(() => configValue("$:/config/lares/nowhere", "1")).toThrow(/names no shipped setting/);
    expect(configFileName(DISK_MIN_C_GB_TITLE)).toBe("config-disk-min-c-gb.tid");
    expect(configShadowBody(CARRIAGE_RADIUS_TITLE)).toBe("title: $:/config/lares/carriage/radius\ntype: text/vnd.tiddlywiki\n\n1\n");
    expect(configShadowBody(PERSONA_SLOTS_TITLE)).toBe("title: $:/config/lares/persona/slots\ntype: text/vnd.tiddlywiki\n");
  });
});
