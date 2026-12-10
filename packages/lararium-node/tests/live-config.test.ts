/**
 * live-config — radius and sibling herms follow their `$:/config/lares/…` tiddler once the wiki stands.
 *
 * The boot reading (the config home's `.tid`) stands before any wiki answers. A change of the title in the wiki wakes one
 * read through the tiddler-get door; the wiki's live record rules, its bare shadow leaves the boot reading standing, and
 * no timer re-reads.
 */
import { describe, expect, test, vi } from "vitest";
import { CARRIAGE_RADIUS_TITLE, SIBLING_HERMS_TITLE, configList, configNumber, configValue } from "@lararium/mesh/config-defaults";
import { makeConfigCell } from "../src/config-cell.js";
import { makeLiveConfig } from "../src/live-config.js";

const wikiOf = (title: string) => {
  let text: string | undefined;
  let asks = 0;
  let gate: Promise<void> | null = null;
  let down: string | null = null;
  const ask = async (verb: string, args: Record<string, unknown>): Promise<unknown> => {
    asks++;
    expect(verb).toBe("tiddler-get");
    expect(args).toEqual({ recipe: "herm", title, aperture: "arc" });
    if (gate) await gate;
    if (down !== null) throw new Error(down);
    return text === undefined ? { tiddler: null } : { tiddler: { fields: { text } } };
  };
  const cell = makeConfigCell(ask, { title, recipe: "herm", read: (t, unreadable) => configValue(title, t, unreadable), same: (a, b) => a.text === b.text && a.source === b.source && a.note === b.note });
  return { cell, put: (t: string | undefined) => { text = t; }, asks: () => asks, hold: (g: Promise<void> | null) => { gate = g; }, fail: (why: string | null) => { down = why; } };
};

describe("a live setting follows its wiki's change event", () => {
  test("RED: the boot reading stands until the wiki changes; a change wakes one read and the live record rules", async () => {
    const timers = vi.spyOn(globalThis, "setInterval");
    const wiki = wikiOf(CARRIAGE_RADIUS_TITLE);
    const moves: Array<[number, number]> = [];
    const radius = makeLiveConfig({
      cell: wiki.cell, boot: configValue(CARRIAGE_RADIUS_TITLE, "3"),
      value: (r) => configNumber(r) ?? 1, same: (a, b) => a === b, moved: (next, held) => { moves.push([held, next]); }, log: () => {},
    });
    expect(radius.now()).toBe(3);
    await radius.settled();
    expect(wiki.asks(), "nothing reads the wiki before its change event").toBe(0);
    wiki.put("5");
    radius.wake();
    await radius.settled();
    expect(radius.now()).toBe(5);
    expect(moves).toEqual([[3, 5]]);
    expect(wiki.asks()).toBe(1);
    expect(timers).not.toHaveBeenCalled();
    timers.mockRestore();
  });

  test("the wiki's bare shadow (no live record) leaves the boot reading standing, and a removed override returns to it", async () => {
    const wiki = wikiOf(CARRIAGE_RADIUS_TITLE);
    const radius = makeLiveConfig({ cell: wiki.cell, boot: configValue(CARRIAGE_RADIUS_TITLE, "3"), value: (r) => configNumber(r) ?? 1, same: (a, b) => a === b, log: () => {} });
    wiki.put("1");               // the shipped default's own text
    radius.wake();
    await radius.settled();
    expect(radius.now()).toBe(3);
    wiki.put("7"); radius.wake(); await radius.settled();
    expect(radius.now()).toBe(7);
    wiki.put(undefined); radius.wake(); await radius.settled();
    expect(radius.now()).toBe(3);
  });

  test("a wiki that cannot answer leaves the boot reading and says why", async () => {
    const wiki = wikiOf(SIBLING_HERMS_TITLE);
    const said: string[] = [];
    const herms = makeLiveConfig({ cell: wiki.cell, boot: configValue(SIBLING_HERMS_TITLE, "wss://a.example"), value: configList, same: (a, b) => a.join("\n") === b.join("\n"), log: (l) => said.push(l) });
    wiki.fail("the island restarts");
    herms.wake();
    await herms.settled();
    expect(herms.now()).toEqual(["wss://a.example"]);
    expect(said.join("\n")).toMatch(/did not read \(the island restarts\)/);
  });

  test("changes that land mid-read owe exactly one more read, and a moved hook that throws leaves the value moved", async () => {
    const wiki = wikiOf(SIBLING_HERMS_TITLE);
    const moved: string[][] = [];
    const herms = makeLiveConfig({
      cell: wiki.cell, boot: configValue(SIBLING_HERMS_TITLE, ""), value: configList, same: (a, b) => a.join("\n") === b.join("\n"),
      moved: (next) => { moved.push(next); if (next.length === 1) throw new Error("no channel stands over one herm"); }, log: () => {},
    });
    expect(herms.now()).toEqual([]);
    let release: () => void = () => {};
    wiki.hold(new Promise<void>((res) => { release = res; }));
    wiki.put("wss://a.example");
    herms.wake();
    await new Promise<void>((res) => setImmediate(res));
    wiki.put("wss://a.example, wss://b.example");
    herms.wake(); herms.wake(); herms.wake();
    wiki.hold(null); release();
    await herms.settled();
    expect(wiki.asks()).toBe(2);
    expect(herms.now()).toEqual(["wss://a.example", "wss://b.example"]);
    expect(moved.at(-1)).toEqual(["wss://a.example", "wss://b.example"]);
  });
});
