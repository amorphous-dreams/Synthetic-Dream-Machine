import { afterEach, describe, expect, test, vi } from "vitest";

const calls = vi.hoisted(() => [] as Array<{ verb: string; args: Record<string, unknown> }>);
vi.mock("../src/verb-call.js", async (orig) => ({
  ...(await orig<typeof import("../src/verb-call.js")>()),
  runVerb: async (verb: string, args: Record<string, unknown>) => {
    calls.push({ verb, args });
    return { status: "done", requestId: "r", results: { summary: { ok: true, output: {} } } };
  },
}));
vi.mock("../src/env.js", async (orig) => ({
  ...(await orig<typeof import("../src/env.js")>()),
  vesselDid: async () => "0x" + "ab".repeat(32),
}));

import { actHostDoor, cmdAct, promotionHostArgsOf, wikiShareHostArgsOf } from "../src/commands/act.js";
import { isCallWord, type ParsedArgs } from "../src/parse-args.js";
import { recordCall } from "../src/host-bridge.js";

const root = "lar:///ha.ka.ba";
const canon = `${root}/bags/witness`;
const slot = `${root}/wikis/witness/working`;
const act = (verb: string, options: Record<string, string>, wiki: string | null = "garden") =>
  cmdAct({ command: "act", positional: [verb], options: { ...options, ...(wiki === null ? {} : { wiki }) }, flags: { json: true, yes: true } } as ParsedArgs);
const said = (): string => vi.mocked(process.stdout.write).mock.calls.map((c) => String(c[0])).join("");

afterEach(() => { calls.length = 0; vi.restoreAllMocks(); });

describe("the wiki an act's own address names (the runner's `wiki`, bound from lar://<wiki>/<act>)", () => {
  test("the realm promotion host door runs its address-bound wiki without a wiki= argument", () => {
    const digest = "a".repeat(64);
    const routes = [
      ["realm.kapae.flags", "kapae", "flag"], ["realm.kapae.lowers", "kapae", "lower"], ["realm.kapae.raises", "kapae", "raise"],
      ["realm.offer.commits", "trust", "commit"], ["realm.offer.drops", "trust", "drop"], ["realm.offer.orphans", "trust", "orphan"],
      ["realm.offer.prepares", "trust", "prepare"], ["realm.offer.reads", "trust", "list"],
    ] as const;
    for (const [root, command, action] of routes) {
      const address = `lar:///${root}`;
      expect(actHostDoor(address), address).not.toBeNull();
      const routed = promotionHostArgsOf(address, { command: "act", positional: [], options: {}, flags: {} } as ParsedArgs,
        { recipe: "garden", digest, why: "because" }, null)!;
      expect(routed.command, address).toBe(command);
      expect(routed.args.positional, address).toEqual(action === "list" ? [action, `lar://garden/${root}`] : [action, digest, `lar://garden/${root}`]);
      expect(routed.args.options, address).toMatchObject({ why: "because" });
      expect(routed.args.options, address).not.toHaveProperty("wiki");
    }
    const blank = promotionHostArgsOf("lar:///realm.offer.reads", { command: "act", positional: [], options: {}, flags: {} } as ParsedArgs, {}, null)!;
    expect(blank.args.positional).toEqual(["list"]);
    expect(actHostDoor("lar:///realm.wiki.shares")).not.toBeNull();
    expect(wikiShareHostArgsOf({ command: "act", positional: [], options: {}, flags: {} } as ParsedArgs,
      { recipe: "garden", read: "alice", note: "shared" }, null)).toMatchObject({ positional: ["garden"], options: { read: "alice", note: "shared" } });
    expect(wikiShareHostArgsOf({ command: "act", positional: [], options: {}, flags: {} } as ParsedArgs, {}, null).positional).toEqual(["herm"]);
  });

  test("wraps a canon LOAD and a canon CLEAR for the wiki it names", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    await act("LOAD", { "source-uri": "https://example.invalid/book", to: canon });
    await act("CLEAR", { bag: canon });
    expect(calls.map((call) => call.verb)).toEqual(["wiki-act", "wiki-act"]);
    expect(calls.map((call) => call.args["wiki"])).toEqual(["garden", "garden"]);
    expect(calls.map((call) => call.args["verb"])).toEqual(["LOAD", "CLEAR"]);
  });

  test("refuses, naming both, where the address and a slot name two wikis", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await act("LOAD", { "source-uri": "https://example.invalid/book", to: slot })).not.toBe(0);
    expect(calls).toHaveLength(0);
    expect(said()).toMatch(/address-wikis-crossed/);
    expect(said()).toMatch(/garden/);
    expect(said()).toMatch(/witness/);
  });

  test("a blank address reads a slot's own wiki for a CLEAR, and refuses a CLEAR whose bag names none", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    await act("CLEAR", { bag: slot }, null);
    expect(calls.map((call) => [call.verb, call.args["wiki"]])).toEqual([["wiki-act", "witness"]]);
    calls.length = 0;
    expect(await act("DROP", { bag: canon }, null)).not.toBe(0);
    expect(calls).toHaveLength(0);
    expect(said()).toMatch(/wiki-unnamed/);
    expect(said()).toContain("lares lar://<wiki>/carriage.bag.drops bag=" + canon);
  });

  test("the daemon wiki named in the address keeps the daemon's own reach", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    await act("CLEAR", { bag: canon }, "default");
    expect(calls.map((call) => call.verb)).toEqual(["CLEAR"]);
  });
});

describe("an address that names a wiki heads a call line", () => {
  test("blank, wiki and realm forms all read as a call; a bare word and a path do not", () => {
    for (const head of ["lar:///carriage.bag.clears", "lar://garden/carriage.bag.clears", "forge:lar://notes/carriage.bag.clears", "forge:lar:///carriage.bag.clears"]) {
      expect(isCallWord(head), head).toBe(true);
      expect(recordCall([head, "bag=x"]), head).toBe(true);
    }
    for (const head of ["carriage", "lar:/x", "./lar://x/y", "c:lar"]) expect(isCallWord(head), head).toBe(false);
  });
});
