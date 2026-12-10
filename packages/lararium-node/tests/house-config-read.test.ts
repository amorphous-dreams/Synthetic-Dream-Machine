/**
 * house-config-read — a setting read with no wiki standing rests in the house's config home, and nowhere else.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { CARRIAGE_RADIUS_TITLE, SIBLING_HERMS_TITLE, configList } from "@lararium/mesh/config-defaults";
import { readHouseConfig } from "../src/house-config-read.js";
import { makeConfigCell } from "../src/config-cell.js";

let dir: string, prior: string | undefined;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "house-config-read-")); prior = process.env["LAR_ROOT"]; process.env["LAR_ROOT"] = dir; mkdirSync(join(dir, "config")); });
afterEach(() => { if (prior === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = prior; rmSync(dir, { recursive: true, force: true }); });

describe("readHouseConfig", () => {
  test("no file leaves the shipped default; the file's body overrides it", () => {
    expect(readHouseConfig(CARRIAGE_RADIUS_TITLE)).toEqual({ text: "1", source: "default", note: null });
    writeFileSync(join(dir, "config", "config-carriage-radius.tid"), `title: ${CARRIAGE_RADIUS_TITLE}\ntype: text/vnd.tiddlywiki\n\n4\n`);
    expect(readHouseConfig(CARRIAGE_RADIUS_TITLE)).toEqual({ text: "4", source: "live", note: null });
    writeFileSync(join(dir, "config", "config-mesh-sibling-herms.tid"), `title: ${SIBLING_HERMS_TITLE}\n\nwss://a.example\nwss://b.example\n`);
    expect(configList(readHouseConfig(SIBLING_HERMS_TITLE))).toEqual(["wss://a.example", "wss://b.example"]);
  });

  test("a file naming another tiddler leaves the default and says so", () => {
    writeFileSync(join(dir, "config", "config-carriage-radius.tid"), "title: $:/config/lares/else\n\n9\n");
    const r = readHouseConfig(CARRIAGE_RADIUS_TITLE);
    expect(r.source).toBe("default");
    expect(r.note).toContain(CARRIAGE_RADIUS_TITLE);
  });

  test("RED an unnamed house root refuses; no home directory stands in", () => {
    delete process.env["LAR_ROOT"];
    expect(() => readHouseConfig(CARRIAGE_RADIUS_TITLE)).toThrow(/LAR_ROOT names no house root/);
  });
});

describe("makeConfigCell", () => {
  test("the cell holds the default until a refresh reads the record through the door, on the named recipe", async () => {
    const asks: Array<Record<string, unknown>> = [];
    let text: string | undefined = "5";
    const moved: string[] = [];
    const cell = makeConfigCell(async (verb, args) => { asks.push({ verb, ...args }); return text === undefined ? { tiddler: null } : { tiddler: { fields: { text } } }; }, {
      title: "T", recipe: "herm", read: (t, unreadable) => unreadable ?? t ?? "default", same: (a, b) => a === b, moved: (next) => moved.push(next),
    });
    expect(cell.now()).toBe("default");
    expect(await cell.refresh()).toBe("5");
    expect(asks).toEqual([{ verb: "tiddler-get", recipe: "herm", title: "T", aperture: "arc" }]);
    text = undefined;
    expect(await cell.refresh()).toBe("default");
    expect(await cell.refresh()).toBe("default");
    expect(moved).toEqual(["5", "default"]);
  });

  test("a door that refuses returns the reading to its default with the cause", async () => {
    const cell = makeConfigCell(async () => { throw new Error("herm down"); }, { title: "T", recipe: "herm", read: (t, unreadable) => unreadable ?? t ?? "default", same: (a, b) => a === b });
    expect(await cell.refresh()).toMatch(/the herm wiki's T did not read \(herm down\); the default stands/);
  });
});
