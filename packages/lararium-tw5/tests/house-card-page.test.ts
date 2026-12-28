/**
 * THE CARDS WHOSE VERB RUNS AT THE HOUSE draw their own page: the island seats each on a house verb, awaits it, and every
 * surface reads one text. a house refusal rides out under its own name.
 */
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { makeWikiRenderReactor } from "../src/index.js";
import { seatHouseCards } from "../src/house-card-seat.js";
import { callRig, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const MEMBERS = "lar:///realm.member.reads";

describe.skipIf(wikiSkip)(`the house's cards${skipNote}`, () => {
  let r: CallRig;
  let answers: Record<string, Record<string, unknown>>, asked: Array<[string, Record<string, unknown>]>;
  beforeAll(async () => {
    r = await callRig({ cards: [MEMBERS] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    seatHouseCards(r.table, async (verb, args) => { asked.push([verb, args as Record<string, unknown>]); return answers[verb]!; });
  });
  beforeEach(() => { asked = []; answers = {}; });
  const lines = async (card: string, params: Record<string, unknown>, surface = "cli") => String((await r.on(surface, card, params))["human"]).split("\n");

  test("the members board draws its seating, members and entries, and hands the house the charter as `aid`", async () => {
    answers["nexus-members-list"] = { aid: null, island: "i1", sealEpochCid: "", threshold: 2, seatedKeys: 3, members: ["nym-a"], entries: [{ action: "admit", evidenceCid: "e".repeat(40), nym: "n".repeat(40), parents: ["p"], signers: 2, contractIn: true }] };
    expect(await lines(MEMBERS, { list: true })).toEqual([
      "nexus members — the carriage-contracts board, a public record of admits (never authority):",
      "  nexus:      (no charter — a private nexus of one)",
      "  island:     i1",
      "  epoch:      (unseated — the registry stays inert)",
      "  quorum:     2-of-N · seated keys: 3",
      "  members (1 as of last sync):",
      "    nym-a",
      "  board entries (1):",
      `    admit  ${"e".repeat(16)}…  ${"n".repeat(16)}…  (1 parent(s), 2 sig, contract-in)`,
    ]);
    answers["nexus-members-list"] = { ...answers["nexus-members-list"]!, aid: "a1", sealEpochCid: "s1", members: [], entries: [] };
    const empty = await lines(MEMBERS, { list: true, nexus: "a1" });
    expect(empty).toContain("  nexus:      a1");
    expect(empty).toContain("    (none this replica has synced — a peer may hold members; the seated kahu remain the floor)");
    expect(asked.at(-1)![1]).toEqual({ list: true, aid: "a1" });
  });

  test("a house refusal rides out under the house's own name", async () => {
    answers["nexus-members-list"] = { verb: "nexus-members-list", refused: "nexus-members-list: no charter", refusal: "nexus-members-list-refused" };
    await expect(r.call(MEMBERS, { list: true })).rejects.toMatchObject({ reason: "nexus-members-list-refused" });
  });
});
