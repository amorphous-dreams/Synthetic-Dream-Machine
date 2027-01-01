/**
 * promote-panel-api — what the page's "rites waiting here" list asks of the vessel: one snapshot across the wikis, and the hand's
 * click as commit, drop, orphan, raise and lower. Platform-blind; a wiki that cannot read answers an error tiddler and never hides the others.
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/memory-stage
 */
import { describe, expect, test } from "vitest";
import { promotePanelApi } from "../src/promote-panel-api.js";
import type { PromoteWho } from "../src/index.js";

const D = "d".repeat(64), HAND: PromoteWho = { kind: "hand", id: "h" };

function api(opts: { broken?: string } = {}) {
  const calls: Array<[string, unknown]> = [];
  const listing = (wiki: string) => ({ tiddlers: [], waiting: [{ title: `rites/${wiki}`, digest: D, classes: ["module-type"], origin: { seat: "s", device: "d", session: "s-1" }, revision: "r" }], shadowed: [] });
  const a = promotePanelApi({
    who: HAND,
    wikis: async () => ["daemon", "garden"],
    promotionsFor: (wiki) => ({
      list: async () => { if (wiki === opts.broken) throw new Error("wiki unreadable"); return listing(wiki); },
      promote: async (x: unknown) => { calls.push(["promote", { wiki, x }]); return {}; },
      unpromote: async (x: unknown) => { calls.push(["unpromote", { wiki, x }]); },
      decideOrphan: async (x: unknown) => { calls.push(["decideOrphan", { wiki, x }]); },
    }) as never,
    boardDoor: { kapae: async (x: unknown) => { calls.push(["kapae", x]); return { cid: "c" }; }, prepare: async () => ({}), flag: async () => ({}) } as never,
  });
  return { a, calls };
}

describe("the snapshot", () => {
  test("RED: the snapshot lists every wiki's tiddlers and waiting rites, each wiki under its own name; CONTROL: a wiki that cannot read answers an error tiddler and the others still list", async () => {
    const ok = await api().a.snapshot();
    expect(ok.wikis.map((w) => w.wiki)).toEqual(["daemon", "garden"]);
    expect(ok.wikis[1]).toMatchObject({ wiki: "garden", waiting: [{ title: "rites/garden", digest: D }] });
    const bad = await api({ broken: "garden" }).a.snapshot();
    expect(bad.wikis[0]).toMatchObject({ wiki: "daemon", waiting: [{ title: "rites/daemon" }] });
    expect(bad.wikis[1]).toEqual({ wiki: "garden", error: "wiki unreadable" });
  });
});

describe("the panel's news", () => {
  test("a quiet panel lists no wiki and has no news; code that stirs lists once, and so does its going quiet again; a person's refresh always lists", async () => {
    let lists = 0, stirred = false;
    const door = { quiet: async () => !stirred, list: async () => { lists++; return { entries: [], waiting: stirred ? [{}] : [], running: [], shadowed: [] }; } } as never;
    const a = promotePanelApi({ who: HAND, wikis: async () => ["daemon"], promotionsFor: () => door, boardDoor: {} as never });
    expect(await a.news()).toBeNull(); expect(lists).toBe(0);
    stirred = true; expect((await a.news())?.wikis).toHaveLength(1); expect(lists).toBe(1);
    stirred = false; expect(await a.news()).not.toBeNull(); expect(await a.news()).toBeNull(); expect(lists).toBe(2);
    expect(await a.news(true)).not.toBeNull();
  });
  test("a wiki that cannot read makes news", async () => {
    const door = { quiet: async () => { throw new Error("wiki unreadable"); }, list: async () => { throw new Error("wiki unreadable"); } } as never;
    const a = promotePanelApi({ who: HAND, wikis: async () => ["daemon"], promotionsFor: () => door, boardDoor: {} as never });
    expect(await a.news()).toEqual({ wikis: [{ wiki: "daemon", error: "wiki unreadable" }] });
  });
});

describe("the hand's click", () => {
  test("RED: commit, drop and orphan reach the named wiki's door, raise and lower the board door for that wiki and digest; CONTROL: a malformed digest refuses before any door", async () => {
    const { a, calls } = api();
    await a.commit("garden", D); await a.drop("garden", D); await a.orphan("garden", D, "keep"); await a.raise("garden", D); await a.lower("garden", D);
    expect(calls).toEqual([
      ["promote", { wiki: "garden", x: { digest: D } }], ["unpromote", { wiki: "garden", x: { digest: D } }],
      ["decideOrphan", { wiki: "garden", x: { digest: D, decision: "keep" } }],
      ["kapae", { action: "raise", wiki: "garden", digest: D, who: HAND }], ["kapae", { action: "lower", wiki: "garden", digest: D, who: HAND }],
    ]);
    calls.length = 0;
    await expect(a.commit("garden", "nope")).rejects.toMatchObject({ code: "promote-digest-malformed" });
    expect(calls).toEqual([]);
  });
});

describe("the wiki loads what the hand changed", () => {
  test("a commit, a drop and an orphan dropped each reload the named wiki; a kept orphan, a raise and a lower ask for none; a reload that fails leaves the act standing and says why", async () => {
    const seen: string[] = [], door = { promote: async () => ({ digest: D }), unpromote: async () => {}, decideOrphan: async () => {} } as never;
    const over = (reload: (wiki: string) => Promise<unknown>) => promotePanelApi({ who: HAND, wikis: async () => [], promotionsFor: () => door, boardDoor: { kapae: async () => ({}) } as never, reload });
    const a = over(async (wiki) => { seen.push(wiki); });
    await a.commit("daemon", D); await a.drop("garden", D); await a.orphan("side", D, "drop");
    await a.orphan("kept", D, "keep"); await a.raise("raised", D); await a.lower("lowered", D);
    expect(seen).toEqual(["daemon", "garden", "side"]);
    expect(await over(async () => { throw new Error("no room"); }).commit("daemon", D)).toEqual({ digest: D, restart: "failed", reason: "no room" });
  });
});

describe("a quiet snapshot writes nothing at boot (the second-boot law: a boot mints no content head)", () => {
  test("RED: a snapshot with no rite waiting, promoted or shadowed anywhere reads quiet; CONTROL: a waiting rite, a promoted tiddler, a shadow or an error tiddler each read busy", async () => {
    const { isQuietSnapshot } = await import("../src/promote-panel-api.js");
    expect(isQuietSnapshot({ wikis: [{ wiki: "daemon", tiddlers: [], waiting: [], shadowed: [] } as never] })).toBe(true);
    expect(isQuietSnapshot({ wikis: [] })).toBe(true);
    const busy = (entry: Record<string, unknown>) => isQuietSnapshot({ wikis: [{ wiki: "daemon", tiddlers: [], waiting: [], shadowed: [], ...entry } as never] });
    expect(busy({ waiting: [{ title: "t" }] })).toBe(false);
    expect(busy({ tiddlers: [{ title: "t" }] })).toBe(false);
    expect(busy({ shadowed: ["d"] })).toBe(false);
    expect(busy({ error: "unreadable" })).toBe(false);
  });
});
