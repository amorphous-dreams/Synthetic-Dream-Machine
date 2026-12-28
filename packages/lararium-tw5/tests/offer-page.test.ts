/**
 * offer-page — `lar:///realm.offer.shows` DRAWS THE OFFER TABLE: the seat awaits `offer-list`, or `offer-show` with a cid.
 *
 *   O1  cli · mcp · tw5 · console print the same list
 *   O2  a cid draws that offer's field diff, an absent side named
 *   O3  a door's refusal refuses the call by name, and a cid takes no list filter
 */
import { beforeAll, describe, expect, test } from "vitest";
import { OFFER_SHOWS_SEAT } from "../src/offer-card-seat.js";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { callRig, refusalOf, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///realm.offer.shows";
const CID = "a".repeat(64), OFFERER = "b".repeat(64), TITLE = "lar:///t/x";
const RECORD = { title: TITLE, freshness: "canon-is-fresher" };

describe.skipIf(wikiSkip)(`the offer page${skipNote}`, () => {
  let r: CallRig;
  const page = async (params: Record<string, unknown> = {}, surface = "cli"): Promise<string> => String((await r.on(surface, CARD, params))["human"]);
  beforeAll(async () => {
    r = await callRig({ cards: [CARD] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    r.table.register("offer-list", async (args) => ({ ok: true, has: "the offers", grain: "list", next: args["limit"] === 1 ? "c1" : null,
      offers: [{ cid: CID, bag: "lar:///ha.ka.ba/bags/lararium", offerer: OFFERER, carried: false, fresher: true, records: [RECORD] }] }));
    r.table.register("offer-show", async (args) => args["cid"] !== CID ? { ok: false, refusal: "offer-unknown", why: "offer-unknown: no such offer" }
      : { ok: true, has: "one offer", grain: "item", cid: CID, bag: "lar:///ha.ka.ba/bags/lararium", carried: true, records: [RECORD],
        diffs: [{ title: TITLE, fields: [{ field: "text", canon: null, offered: "two\nlines" }] }] });
    r.table.answer(CARD, OFFER_SHOWS_SEAT);
  });

  test("O1 — every surface prints the same list", async () => {
    const said = await page();
    expect(said).toContain(`${CID}  lar:///ha.ka.ba/bags/lararium  offerer ${"b".repeat(16)}…  ⚠ canon is fresher`);
    expect(said).toContain(`  ⚠ canon is fresher  ${TITLE}`);
    expect(said).not.toContain("more:");
    expect(await page({ limit: "1" })).toContain("more: after=c1");
    for (const surface of ["mcp", "tw5", "console"]) expect(await page({}, surface), surface).toBe(said);
  });

  test("O2 — a cid draws its diff", async () => {
    const said = await page({ cid: CID });
    expect(said).toContain(`offer ${CID} → lar:///ha.ka.ba/bags/lararium (carried)`);
    expect(said).toContain(`  ${TITLE}  ⚠ canon is fresher`);
    expect(said).toContain('    text: (absent) → "two\\nlines"');
  });

  test("O2b — the terminal's own words bind: `meme offer show` bare and with a cid", async () => {
    const words = async (...line: string[]): Promise<string> => String((await r.ask({ verb: line.join(" "), words: line, params: {}, surface: "cli" }))["human"]);
    expect(await words("meme", "offer", "show")).toContain("offerer");
    expect(await words("meme", "offer", "show", CID)).toContain(`offer ${CID} →`);
  });

  test("O3 — refusals cross by name", async () => {
    expect((await refusalOf(page({ cid: "c".repeat(64) }))).reason).toBe("offer-unknown");
    expect((await refusalOf(page({ cid: CID, all: "true" }))).reason).toBe("usage");
  });
});
