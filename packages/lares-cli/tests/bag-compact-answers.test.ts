/**
 * bag-compact-answers — THE HAND ANSWERS THE PROPOSAL IT GRANTED.
 *
 * Agathodaemon's compaction pass stands one proposal per bag over the line in the herm; `lares bag compact <bag>` grants it, and
 * the outcome lands on that proposal as its `answer`: `compacted <new doc>` where the cut landed, `refused <name>` where the
 * vessel refused it by name. A bag no proposal stands for answers nothing, and the hand never founds a proposal.
 *
 *   H1  a landed cut lays `compacted <new doc>` on the proposal the pass stood for the bag
 *   H2  a refusal by name lays `refused <name>`; an unnamed failure lays `refused compact-failed`
 *   H3  no proposal standing: nothing lands
 *   H4  a lay the door refuses prints the put that lays it by hand
 */
import { describe, expect, test } from "vitest";
import { wikiTitle } from "@lararium/mesh/wiki-title";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { compactProposalTitle } from "@lararium/tw5/compact-pass";
import { compactAnswerOf, layCompactAnswer, type CompactAnswerDoor } from "../src/commands/bag.js";

const SLOT = wikiSlotUri("daemon", "working");

function door(standing: string[], refuse = false): CompactAnswerDoor & { laid: [string, string][] } {
  const laid: [string, string][] = [];
  return {
    laid,
    standing: async (title) => standing.includes(title),
    lay: async (title, answer) => { if (refuse) throw new Error("wiki-unreached"); laid.push([title, answer]); },
  };
}

describe("the hand answers the proposal it granted", () => {
  test("H1 — a landed cut lays compacted <new doc> on the pass's proposal", async () => {
    const d = door([compactProposalTitle(SLOT)]);
    const line = await layCompactAnswer(d, SLOT, { newDocUrl: "automerge:cutDoc" });
    expect(d.laid).toEqual([[compactProposalTitle(SLOT), "compacted automerge:cutDoc"]]);
    expect(line).toContain("answered");
  });

  test("H2 — a refusal by name lays refused <name>", async () => {
    expect(compactAnswerOf({ error: "bag-compact-slot-unnamed: the vessel state names no document. Nothing moved." })).toBe("refused bag-compact-slot-unnamed");
    expect(compactAnswerOf({ error: "socket closed" })).toBe("refused compact-failed");
    const d = door([compactProposalTitle(SLOT)]);
    await layCompactAnswer(d, SLOT, { error: "bag-compact-sealed: rests sealed. Nothing moved." });
    expect(d.laid).toEqual([[compactProposalTitle(SLOT), "refused bag-compact-sealed"]]);
  });

  test("H3 — no proposal standing: nothing lands", async () => {
    const d = door([]);
    expect(await layCompactAnswer(d, SLOT, { newDocUrl: "automerge:cutDoc" })).toBeNull();
    expect(d.laid).toEqual([]);
  });

  test("H4 — a refused lay prints the put that lays it by hand", async () => {
    const line = await layCompactAnswer(door([compactProposalTitle(SLOT)], true), SLOT, { newDocUrl: "automerge:cutDoc" });
    expect(line).toContain(`lares put title=${wikiTitle("herm", compactProposalTitle(SLOT))} fields='{"answer":"compacted automerge:cutDoc"}'`);
  });
});
