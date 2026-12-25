/**
 * `lares shore flush` — a hand asks the vessel to flush EVERY island that mounts a disk shore (the daemon's with each lit
 * sibling's projector, and every resident wiki's), the same whole-island flush the teardown runs, through the custody door's
 * `shore-flush` frame, and reads what each island wrote, what it could not, and why.
 *
 *   D1  the door shapes `{ op: "flush" }` and asks no confirmation (a flush moves memory toward disk and takes nothing).
 *   D2  the vessel's reading crosses whole: every island it asked, each part naming its island (a resident wiki beyond the
 *       active one among them); a part that did not answer reads unanswered by name, never as written.
 *   D3  the exit reads the reading: 0 every island wrote, 4 a carrier stayed unwritten, 3 an island could not answer or no
 *       vessel answered; none of them reads as usage (2).
 *   D4  the one frame rides the custody door, and no reach caveat rides the reading: no island stands outside it.
 *   D5  `list target=N` reads a lit sibling's shore: the list and its answers carry the face on the wire, and the act reaches
 *       the daemon island alone (where every lit face's projector stands); every other act answers the worn face's shore
 *       and takes no target (rulings/the-worn-face-is-the-default-reach).
 */
import { describe, expect, test } from "vitest";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { askShore, askShoreFlush, shoreFlushExit } from "../src/shore-core.js";
import { shoreArgs } from "../src/commands/shore.js";
import { SHORE_ACTS } from "../src/door-verbs.js";
import type { CustodyDoorAnswer } from "../src/custody-door.js";
import type { SubmitResult } from "../src/verb-result.js";
import { parseArgs, type ParsedArgs } from "../src/parse-args.js";

const flushed = (island: string, written: string[], unwritten: Array<{ uri: string; state: string; why: string }> = []): Record<string, unknown> => ({
  island, answered: true,
  written: written.map((uri) => ({ uri, bagId: "b" })), writtenCount: written.length,
  unwritten: unwritten.map((u) => ({ ...u, bagId: "b" })), unwrittenCount: unwritten.length,
  fileWrites: written.length, drained: unwritten.length === 0,
});
const vessel = (islands: Array<Record<string, unknown>>) => {
  const sent: unknown[] = [];
  const line = async (frame: unknown): Promise<CustodyDoorAnswer | null> => {
    sent.push(frame);
    return { op: "shore-flush", reading: { islands, whole: islands.every((i) => i["answered"] === true && i["unwrittenCount"] === 0) }, standing: "hearth" };
  };
  return { line, sent };
};
const parsed = (positional: string[], options: Record<string, string> = {}): ParsedArgs => ({ positional, flags: {}, options } as unknown as ParsedArgs);

describe("lares shore flush", () => {
  test("D1 — the door shapes the op and asks no confirmation", () => {
    expect(SHORE_ACTS).toContain("flush");
    expect(shoreArgs("flush", parsed(["flush"]))).toEqual({ args: { op: "flush" } });
  });

  test("RED D2 — the vessel's reading crosses whole: every resident wiki, the daemon and its lit siblings; none that fails reads as written", async () => {
    const v = vessel([
      flushed("daemon", ["lar:///a/d"], [{ uri: "lar:///a/x", state: "failed", why: "its reconcile threw again" }]),
      flushed("wiki:home", ["lar:///a/w"]),
      flushed("wiki:notes", ["lar:///a/n"]),
      { island: "wiki:silent", answered: false, why: "the island gave no answer within 15000ms" },
    ]);
    const reading = await askShoreFlush(v.line);
    expect(reading.islands.map((i) => [i.island, i.answered])).toEqual([["daemon", true], ["wiki:home", true], ["wiki:notes", true], ["wiki:silent", false]]);
    expect(reading.islands[0]).toMatchObject({ unwritten: [{ uri: "lar:///a/x", state: "failed", why: "its reconcile threw again" }], unwrittenCount: 1 });
    expect(reading.islands[3]).toEqual({ island: "wiki:silent", answered: false, refusal: "unanswered", why: "the island gave no answer within 15000ms" });
    expect(reading.whole).toBe(false);
  });

  test("RED D3 — the exit reads the reading; no vessel, or a refusal, reads unanswered", async () => {
    expect(shoreFlushExit(await askShoreFlush(vessel([flushed("wiki:home", ["w"]), flushed("wiki:other", ["o"])]).line))).toBe(0);
    expect(shoreFlushExit(await askShoreFlush(vessel([flushed("wiki:other", [], [{ uri: "u", state: "pending", why: "w" }])]).line))).toBe(4);
    expect(shoreFlushExit(await askShoreFlush(vessel([{ island: "daemon", answered: false, why: "engine-terminated", refusal: "engine-terminated" }]).line))).toBe(3);
    const none = await askShoreFlush(async () => null);
    expect(none.islands).toEqual([{ island: "vessel", answered: false, refusal: "unanswered", why: expect.stringMatching(/no vessel answered/) }]);
    expect(shoreFlushExit(none)).toBe(3);
    const refused = await askShoreFlush(async () => ({ op: "shore-flush", status: "error", errorMessage: "no composition sits", refusal: { reason: "flush-unavailable" } }));
    expect(refused.islands).toEqual([{ island: "vessel", answered: false, refusal: "flush-unavailable", why: "no composition sits" }]);
  });

  test("RED D4 — one custody frame, and no reach caveat: no island stands outside the door", async () => {
    const v = vessel([flushed("daemon", ["d"])]);
    const reading = await askShoreFlush(v.line);
    expect(v.sent).toEqual([{ op: "shore-flush" }]);
    expect(Object.keys(reading).sort()).toEqual(["islands", "whole"]);
  });

  test("RED D5 — `list target=N` reads a sibling's shore; every act answers the worn face's and takes no target", async () => {
    expect(shoreArgs("list", parsed(["list"], { target: "2" }))).toEqual({ args: { op: "list", face: 2 } });
    expect(shoreArgs("list", parsed(["list"], { target: "h2" }))).toEqual({ args: { op: "list", face: 2 } });
    expect(shoreArgs("list", parsed(["list"], { target: "two" }))).toMatchObject({ usage: expect.stringMatching(/target= names a lit face/) });
    expect(shoreArgs("restore", parsed(["restore", "lar:///a/x"], { target: "1" }))).toMatchObject({ usage: expect.stringMatching(/restore takes no target=.*lares wear N/) });
    expect(shoreArgs("restore", parsed(["restore", "lar:///a/x"]))).toEqual({ args: { op: "restore", uris: ["lar:///a/x"] } });
    expect(shoreArgs("flush", parsed(["flush"], { target: "2" }))).toMatchObject({ usage: expect.stringMatching(/flush takes no target=/) });
    expect(shoreArgs("settle", parsed(["settle"], { bag: "b" }))).toEqual({ args: { op: "settle", bag: "b" } });
    expect(() => parseArgs(["shore", "list", "face=2"])).toThrow(/face-refused/);
  });

  test.each([["the worn face", ["daemon"], "daemon"], ["a lit hat", ["daemon", "wiki:garden", "wiki:140ae733af31@daemon"], "wiki:140ae733af31@daemon"]])(
    "RED D6: an act naming %s lists and restores at that face's own shore, page after page, and reaches no other", async (_who, roster, home) => {
      const asked = new Set<string>();
      const run = async (name: string, args: Record<string, unknown>): Promise<SubmitResult> => {
        const said = (output: Record<string, unknown>) => ({ status: "done", requestId: "r", results: { [VERB_RESULT_KEY]: { ok: true, output } } }) as SubmitResult;
        if (name === "shore-islands") return said({ islands: roster, hats: { 2: "wiki:140ae733af31@daemon" } });
        const shore = (name === "wiki-act" ? args["args"] : args) as Record<string, unknown>;
        asked.add(name === "wiki-act" ? `wiki:${String(args["wiki"])}` : "daemon");
        // A hat's island serves one face, so no act carries the number there.
        expect(shore["face"]).toBe(name === "wiki-act" ? undefined : 2);
        const at = (n: number) => ({ uri: `lar:///a/${n}`, bagId: "b", path: `/m/${n}.mem` });
        return said(shore["op"] === "list" ? { ok: true, op: "list", pending: [at(shore["after"] === undefined ? 1 : 2)], pendingCount: 2, mark: "m", next: shore["after"] === undefined ? "one" : null }
          : { ok: true, op: shore["op"], done: shore["uris"], doneCount: 1, left: [], leftCount: 0 });
      };
      const listed = await askShore({ op: "list", face: 2 }, "did:test", run);
      expect((listed.output["pending"] as Array<{ uri: string; island: string }>).map((p) => [p.uri, p.island])).toEqual([["lar:///a/1", home], ["lar:///a/2", home]]);
      expect(await askShore({ op: "restore", uris: ["lar:///a/1"], face: 2 }, "did:test", run)).toMatchObject({ ok: true, output: { op: "restore", doneCount: 1 } });
      expect([...asked]).toEqual([home]);
    });
});
