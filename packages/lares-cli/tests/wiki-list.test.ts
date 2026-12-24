/**
 * wiki-list.test.ts — `lares wiki list` surfaces what the daemon's `list-wikis` answers: each entry's
 * `composition` and `defaultDiffers`, so a vessel that composed its system wiki and stopped following
 * a re-baked default reads that from the CLI. `json=true` emits the answer verbatim as `data`.
 */
import { afterEach, describe, test, expect, vi } from "vitest";

const ANSWER = {
  wikis: [
    { slug: "lararium", uri: "lar:///ha.ka.ba/wikis/lararium", automergeUrl: "automerge:abc", kind: "system", composition: "own", defaultDiffers: true },
    { slug: "plain", uri: "lar:///ha.ka.ba/wikis/plain", automergeUrl: null, kind: "system", composition: "default", canon: "floor" },
    { slug: "mine",  uri: "lar:///ha.ka.ba/wikis/mine",  automergeUrl: "automerge:def", kind: "user" },
    { slug: "bare",  uri: "lar:///ha.ka.ba/wikis/bare",  automergeUrl: null, kind: "user" },
  ],
};
const asFace: Array<{ name: string; face: number }> = [];
vi.mock("../src/verb-call.js", () => ({
  DaemonUnreachable: class extends Error {},
  verbFailure: (err: unknown) => ({ code: "error", message: err instanceof Error ? err.message : String(err) }),
  runVerbAsFace: async (name: string, _args: unknown, face: number) => {
    asFace.push({ name, face });
    return face === 3
      ? { status: "error", requestId: "", errorMessage: "face-not-open: face h3 stands shut on this vessel (face-locked); nothing ran" }
      : { status: "done", requestId: "r", results: { summary: { ok: true, output: ANSWER } } };
  },
  runVerb: async (name: string) => ({ status: "done", requestId: "r", results: { summary: { ok: true, output: name === "wiki-active" ? { active: ["lares"], held: [], activeSurface: "lares", activationCap: 4, holdBudget: 3 } : ANSWER } } }),
}));
vi.mock("../src/env.js", async (orig) => ({
  ...(await orig<typeof import("../src/env.js")>()),
  vesselDid: async () => "0x" + "ab".repeat(32),
}));

import { cmdWikiActive, cmdWikiList } from "../src/commands/wiki.js";
import { parseArgs } from "../src/parse-args.js";

afterEach(() => { vi.restoreAllMocks(); });

function capture(): { out: () => string } {
  const chunks: string[] = [];
  vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => { chunks.push(a.join(" ")); });
  vi.spyOn(process.stdout, "write").mockImplementation(((s: string | Uint8Array) => { chunks.push(String(s)); return true; }) as typeof process.stdout.write);
  return { out: () => chunks.join("\n") };
}

describe("lares wiki list", () => {
  test("prints each wiki's composition and whether the own stack differs from the default", async () => {
    const c = capture();
    expect(await cmdWikiList(parseArgs(["wiki", "json=false"]))).toBe(0);
    const text = c.out();
    expect(text).toMatch(/lararium[^\n]*composition: own[^\n]*default differs/);
    expect(text).toMatch(/plain[^\n]*composition: default/);
    const mine = text.split("\n").find((l) => l.includes("mine")) ?? "";
    expect(mine).not.toMatch(/composition/);
  });

  test("a system wiki whose canon reads through the floor says so plainly, never `(no doc)`; CONTROL: a user entry with no document still reads `(no doc)`", async () => {
    const c = capture();
    expect(await cmdWikiList(parseArgs(["wiki", "json=false"]))).toBe(0);
    const lines = c.out().split("\n");
    const under = (slug: string): string => lines[lines.findIndex((l) => l.includes(`wikis/${slug}`)) + 1] ?? "";
    expect(under("plain")).toMatch(/canon read through the floor/);
    expect(under("plain")).not.toMatch(/no doc/);
    expect(under("bare")).toMatch(/\(no doc\)/);
  });

  test("`json=true` emits the daemon's answer verbatim as `data`", async () => {
    const c = capture();
    expect(await cmdWikiList(parseArgs(["wiki", "json=true"]))).toBe(0);
    const payload = JSON.parse(c.out().trim()) as { ok: boolean; data: unknown };
    expect(payload.ok).toBe(true);
    expect(payload.data).toEqual(ANSWER);
  });

  test("THE WORN FACE REACHES: the list rides the worn face's one-shot, never a session a face param names", async () => {
    const c = capture();
    expect(await cmdWikiList(parseArgs(["wiki", "json=true"]))).toBe(0);
    expect(asFace).toEqual([]);
    expect(JSON.parse(c.out().trim().split("\n").pop()!)).toEqual({ ok: true, requestId: expect.any(String), data: ANSWER });
  });

  test("CONTROL: an entry with composition `own` and defaultDiffers false does not read as differing", async () => {
    ANSWER.wikis[0]!.defaultDiffers = false as unknown as true;
    const c = capture();
    await cmdWikiList(parseArgs(["wiki", "json=false"]));
    expect(c.out()).not.toMatch(/default differs/);
    ANSWER.wikis[0]!.defaultDiffers = true;
  });
});

describe("lares wiki active", () => {
  test("names the daemon's standing slot, which the list of live wikis never shows", async () => {
    const c = capture();
    expect(await cmdWikiActive(parseArgs(["wiki", "active"]))).toBe(0);
    const text = c.out();
    expect(text).toMatch(/daemon\s+\(always live; it holds one of the 4 slots and stands outside this list\)/);
    // CONTROL: the live wikis still list, counted against the cap.
    expect(text).toMatch(/wela wikis \(1\/4/);
    expect(text).toMatch(/◀ surface lares/);
  });
});
