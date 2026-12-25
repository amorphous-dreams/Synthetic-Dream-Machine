/** THE LAW CARDS RUN THEMSELVES: each canon carrier brings its own act and page, and the call door runs them with no reactor of theirs. */
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { LAW_BOOT_SEED, LAW_MU_ROOT, LAW_PINS_TITLE } from "../src/daemon-law-tiddlers.js";
import { makeCarrierActReactor, makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { CANON, callRig, reader, refusalOf, rig, type Answer, type By, type CallRig, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const API = "lar:///ha.ka.ba/lares/api", CHAO = `${API}/mu/chao`, WARD = `${API}/pono/drift-ward`, ADDRESS = `${API}/pono/lar-uri`;
const LAW: ReadonlyArray<readonly [string, Record<string, string>]> = [[LAW_BOOT_SEED, { role: "the constitution" }], [LAW_MU_ROOT, { role: "null-oracle core" }], [CHAO, {}], [WARD, { role: "the\n  ward" }], [ADDRESS, { description: "the address law", role: "unread" }]];
let c: CallRig, herm: Rig;
/** A terminal's line: its words by place, its params by name. */
const line = (words: string, params: Record<string, unknown> = {}, by?: By): Promise<Answer> => c.ask({ verb: words, words: words.split(" "), params, surface: "cli" }, by);
const said = async (words: string, params: Record<string, unknown> = {}, by?: By): Promise<string> => String((await line(words, params, by))["human"]);
const pins = (): string => herm.text(LAW_PINS_TITLE) ?? "";

describe.skipIf(wikiSkip)(`the law cards${skipNote}`, () => {
  beforeAll(async () => {
    herm = await rig({ as: "herm" });
    c = await callRig({ wikis: { herm }, cards: ["lar:///engine.law.indexes", "lar:///engine.law.pins", "lar:///engine.law.unpins", `${API}/filters`] });
    c.table.register("carrier-act", makeCarrierActReactor(c.opts));
    c.table.register("wiki-render", makeWikiRenderReactor(c.opts));
    c.seatCanon(herm, CANON, "lar:///engine.law.indexes", "lar:///engine.law.pins", "lar:///engine.law.unpins", `${API}/filters`);
    for (const [title, fields] of LAW) herm.wiki.addTiddler({ title, text: "x", type: "text/vnd.tiddlywiki", ...fields, "$origin-bag": CANON });
  });
  let seeded: string;
  beforeEach(() => { seeded = pins(); });

  test("the index draws the pins first, each entry with its one line, and turns its pages by count", async () => {
    const all = (await said("law index", { all: "true" })).split("\n");
    expect(all.slice(0, 4)).toEqual([expect.stringMatching(/^Lares law \(pinned first\): 3 pinned · \d+ entries$/), `📌 ${LAW_BOOT_SEED} — the constitution`, `📌 ${LAW_MU_ROOT} — null-oracle core`, `📌 ${CHAO}`]);
    expect(all).toEqual(expect.arrayContaining([`   ${WARD} — the ward`, `   ${ADDRESS} — the address law`]));
    const first = (await said("law index", { limit: "2" })).split("\n"), next = (await said("law index", { limit: "1", after: "2" })).split("\n");
    expect(first[0]).toMatch(/entries \(2 shown\)$/);
    expect(first[3]).toBe("read further: lares law index after=2  (or all=true)");
    expect(next[1]).toBe(`📌 ${CHAO}`);
    expect((await c.on("mcp", "lar:///engine.law.indexes", { limit: 2 }))["human"]).toBe(first.join("\n"));
  });

  test("a pin lands one run and the unpin returns the set byte for byte", async () => {
    const pinned = await line(`law pin ${WARD}`);
    expect(pinned).toMatchObject({ human: `pinned: ${WARD}`, wrote: [LAW_PINS_TITLE] });
    expect(pins()).toBe(`${seeded} [[${WARD}]]`);
    expect((await said("law index")).split("\n")[4]).toBe(`📌 ${WARD} — the ward`);
    expect(await said(`law pin ${WARD}`)).toBe(`pinned: ${WARD}`);
    expect(pins()).toBe(`${seeded} [[${WARD}]]`);
    expect(await said("law unpin", { uri: WARD })).toBe(`stands unpinned: ${WARD}`);
    expect(pins()).toBe(seeded);
  });

  test("a member a broader run names leaves by a run of its own, and the pin takes that run back", async () => {
    expect(await said(`law unpin ${CHAO}`)).toBe(`stands unpinned: ${CHAO}`);
    expect(pins()).toBe(`${seeded} -[[${CHAO}]]`);
    expect(await said(`law pin ${CHAO}`)).toBe(`pinned: ${CHAO}`);
    expect(pins()).toBe(seeded);
  });

  test("a title no canon holds, words no seat takes and a face with no write move nothing", async () => {
    for (const uri of [`${API}/pono/absent`, `x]] [[${WARD}`]) {
      const answer = await c.on("cli", "law pin", { uri });
      expect(answer).toMatchObject({ wrote: [], human: expect.stringContaining("no canon law stands at") });
    }
    expect((await refusalOf(line("law index extra"))).reason).toBe("call-unrouted");
    expect((await refusalOf(line("law pin"))).reason).toMatch(/^param-/);
    await expect(line(`law pin ${WARD}`, {}, reader)).rejects.toThrow(/cap-denied/);
    expect(pins()).toBe(seeded);
  });
});
