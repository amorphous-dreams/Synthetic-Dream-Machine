/** `lares wiki init` holds the wiki it mints, within the face's hold budget; a full budget is named, never silent, and nothing is evicted. */
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const sent: string[] = [];
let minted = "minted";
let held: string[] = [];
let budget = 3;
let extra: Record<string, unknown> = {};
let holdOut: Record<string, unknown> | null = null;
let house: Record<string, unknown> = { wikis: [] };
let asked: Record<string, unknown> = {};
vi.mock("../src/verb-call.js", () => ({
  DaemonUnreachable: class extends Error {},
  verbFailure: () => null,
  runVerb: async (name: string, args: Record<string, unknown>) => {
    sent.push(name);
    if (name === "init-wiki") asked = args;
    if (name === "list-wikis") return { status: "done", requestId: "r", results: { summary: { ok: true, output: house } } };
    const output = name === "init-wiki" ? { status: minted, ...extra, wikiUri: "u", wikiDocUrl: "d", recipeUri: "r" }
      : name === "wiki-active" ? { active: [], held, holdBudget: budget, activationCap: 4 }
      : holdOut ?? { held: true, holds: [...held, "fresh"], budget };
    return { status: "done", requestId: "r", results: { summary: { ok: true, output } } };
  },
}));
vi.mock("../src/env.js", async (orig) => ({ ...(await orig<typeof import("../src/env.js")>()), vesselDid: async () => "0x" + "ab".repeat(32) }));

import { cmdWikiInit } from "../src/commands/wiki.js";
import { parseArgs } from "../src/parse-args.js";

let text = "";
beforeEach(() => {
  sent.length = 0; text = ""; minted = "minted"; held = []; budget = 3; extra = {}; holdOut = null; house = { wikis: [] }; asked = {};
  vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => { text += a.join(" ") + "\n"; });
  vi.spyOn(process.stdout, "write").mockImplementation(((s: string | Uint8Array) => { text += String(s); return true; }) as typeof process.stdout.write);
});
afterEach(() => { vi.restoreAllMocks(); });

test("a freshly minted wiki is held within the budget", async () => {
  expect(await cmdWikiInit(parseArgs(["wiki", "fresh", "json=false"]))).toBe(0);
  expect(sent).toContain("wiki-hold");
});

test("a full budget holds nothing, names the budget and the verb that frees a hold", async () => {
  held = ["a", "b", "c"];
  expect(await cmdWikiInit(parseArgs(["wiki", "fresh", "json=false"]))).toBe(0);
  expect(sent).not.toContain("wiki-hold");
  expect(text).toMatch(/3\/3/);
  expect(text).toContain("lares wiki release <slug>");
  expect(text).toContain("fresh");
});

test("control: a wiki that already stood is not held by a re-init", async () => {
  minted = "already-exists";
  expect(await cmdWikiInit(parseArgs(["wiki", "fresh", "json=false"]))).toBe(0);
  expect(sent).not.toContain("wiki-hold");
});

test("RED (referee walk #1/#6) an init that completed a partial says plainly what it stood, and holds the wiki", async () => {
  minted = "completed";
  extra = { canonReused: "floor", recipeWritten: true };
  expect(await cmdWikiInit(parseArgs(["wiki", "fresh", "json=false"]))).toBe(0);
  expect(sent).toContain("wiki-hold");
  expect(text).not.toMatch(/completed-partial/);
  expect(text).toMatch(/completed: canon reused from the floor; recipe entry written$/m);
});

test("a hold the vessel refuses names its cause and its detail, and the mint still stands", async () => {
  holdOut = { held: false, cause: "hold-full", detail: "the hold budget stands full (3/3); this face holds b", holds: [], budget };
  expect(await cmdWikiInit(parseArgs(["wiki", "fresh", "json=false"]))).toBe(0);
  expect(sent).toContain("wiki-hold");
  expect(text).toContain("hold-full");
  expect(text).toContain("this face holds b");
  expect(text).not.toContain("face-0");
});

test("a making that picks no realm makes nothing, and prints one whole line for each realm and one for a new one", async () => {
  house = { wikis: [], realms: [{ id: "id-a", word: "work" }, { id: "id-b", word: "play" }] };
  const err = vi.spyOn(console, "error").mockImplementation(() => undefined);
  expect(await cmdWikiInit(parseArgs(["wiki", "garden", "json=false"]))).toBe(2);
  expect(sent).not.toContain("init-wiki");
  expect(err.mock.calls.flat().filter((line) => String(line).startsWith("  "))).toEqual(["  lares wiki init garden realm=play", "  lares wiki init garden realm=work", "  lares wiki init garden new-realm=garden"]);
});
test("the realm its maker picks rides the one act, and the answer says where the wiki stands", async () => {
  house = { wikis: [], realms: [{ id: "id-a", word: "work" }] }; extra = { standsIn: ["work"] };
  expect(await cmdWikiInit(parseArgs(["wiki", "garden", "realm=work", "json=false"]))).toBe(0);
  expect(asked).toEqual({ slug: "garden", realm: "work" }); expect(text).toMatch(/realm: +work$/m);
});
test("a wiki that stands already asks for no realm", async () => {
  house = { wikis: [{ slug: "id-g", called: "garden" }], realms: [] }; minted = "already-exists";
  expect(await cmdWikiInit(parseArgs(["wiki", "garden", "json=false"]))).toBe(0); expect(asked).toEqual({ slug: "garden" });
});
