/** A DRY WRITE answers what the real write then lands, field for field, and moves nothing in the wiki or any layer. */
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { lineDiff } from "../src/tiddler-verbs.js";
import { AFFORDANCE_TAG } from "../src/affordance-lines.js";
import { CANON, DAEMON, MEME, callRig, historyRig, refusalOf, rig, type Answer, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

// A preview and the write after it wear one date here, so their hashes compare.
beforeAll(() => { vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 0, 5) }); });
afterAll(() => { vi.useRealTimers(); });

let r: CallRig;
const A = `${MEME}#/a`, B = `${MEME}#/b`;
/** Everything the wiki and its layers hold. */
const world = async (): Promise<string> => JSON.stringify([
  r.wiki.allTitles().sort().map((title: string) => r.fields(title)),
  await Promise.all([CANON, DAEMON].flatMap((bag) => r.wiki.allTitles().sort().map((title: string) => r.layer(bag, title)))),
]);
const dryly = async (verb: string, params: Record<string, unknown>): Promise<Answer> => {
  const before = await world();
  const answer = await r.call(verb, params);
  expect(await world(), `${verb} moved something`).toBe(before);
  return answer;
};

describe.skipIf(wikiSkip)(`a dry write${skipNote}`, () => {
  beforeEach(async () => {
    r = await callRig({ relink: true, wikis: { herm: await rig({ as: "herm linked", relink: true }) } });
    await r.family("a", "b");
    await r.hold(DAEMON, "Note 03", "Note 04", MEME, A, B);
  });

  test.each<[string, string, Record<string, unknown>]>([
    ["an edit", "put", { title: "Note 04", text: "rewritten" }], ["a slot", "put", { title: A, text: "! a\n\nrewritten" }], ["a new record", "put", { title: "Fresh", text: "first", create: true }],
    ["a delete", "delete", { title: "Note 04" }], ["a slot's cut", "delete", { title: B }], ["a family's delete", "delete", { title: MEME, family: true }],
    ["a rename", "rename", { title: "Note 03", to: "Moved" }], ["a rename onto a standing title", "rename", { title: "Note 03", to: "Note 04" }],
  ])("%s", async (_what, verb, params) => {
    const dry = await dryly(verb, { ...params, mu: "pentacle" }), real = await r.call(verb, params);
    expect(dry["dry"]).toBe("summary");
    expect(real["dry"]).toBeUndefined();
    for (const key of ["decision", "refusal", "bag", "mode", "created", "changed", "hash", "textHash", "canonicalHash", "landed", "kept", "tombstoned", "retracted", "consequence", "relinked", "forwarder"]) expect(dry[key], key).toEqual(real[key]);
  });

  test("shows its diff: each record that would move, its fields and its lines", async () => {
    expect((await dryly("put", { title: "Note 04", text: "rewritten", "tag-add": "reviewed", mu: "precision" }))["diff"])
      .toEqual([{ title: "Note 04", act: "change", fields: { modified: { before: null, after: "20260105000000000" }, tags: { before: "memory", after: "memory reviewed" } }, text: ["@@ -1,1 +1,1 @@", "-see [[Note 01]] and note 4", "+rewritten"] }]);
    expect((await dryly("delete", { title: MEME, family: true, mu: "precision" }))["diff"].map((entry: Answer) => [entry["title"], entry["act"]]).sort()).toEqual([A, B, MEME].map((title) => [title, "remove"]));
    const far = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`), moved = far.map((line, i) => (i === 1 || i === 17 ? "new" : line));
    expect(lineDiff(far.join("\n"), moved.join("\n")).filter((line) => line.startsWith("@@"))).toEqual(["@@ -1,5 +1,5 @@", "@@ -15,6 +15,6 @@"]);
  });

  test("of a rename names what moves, what follows, and what will not; a hidden referrer rides as a count", async () => {
    await r.seat(DAEMON, { title: "Shelf", list: `[[${MEME}]] Other` }, { title: "Prose", text: `the room at ${MEME} follows` }, { title: "Coded", text: `the room at \`${MEME}\` stays` });
    const hidden = "$:/temp/lares/hidden";
    r.wiki.addTiddler({ title: hidden, text: `also names \`${MEME}\`` });
    const to = "lar:///t/moved", dry = await dryly("rename", { title: MEME, to, mu: "pentacle" });
    expect(dry["preview"]).toMatchObject({ moves: { count: 3, titles: { [MEME]: to, [A]: `${to}#/a`, [B]: `${to}#/b` } }, relinks: { count: 2, titles: ["Prose", "Shelf"] }, stays: { count: 2, titles: ["Coded"], withheld: 1 }, forwarder: MEME });
    expect(JSON.stringify(dry)).not.toContain(hidden);
  });

  test("of a delete says who still names the title, what still lives first; the real one says the same", async () => {
    const past = ["lar:///ha.ka.ba/memory/hooili/a-1", "lar:///ha.ka.ba/memory/hooili/a-2", "lar:///ha.ka.ba/memory/hooili/a-3"], living = ["Reader 1", "Reader 2", "Reader 3"];
    for (const title of [...past, ...living]) r.wiki.addTiddler({ title, text: "see [[Note 03]]" });
    const mentions = { count: 6, named: [...living, ...past.slice(0, 2)] };
    expect(await dryly("delete", { title: "Note 03", mu: "pentacle" })).toMatchObject({ mentions });
    expect(await r.call("delete", { title: "Note 03" })).toMatchObject({ decision: "removed", mentions });
    expect(await r.call("delete", { title: "Reader 1" })).not.toHaveProperty("mentions");
  });

  test("never runs live by mistake: a door with no dry road refuses, and so does a lens its write never answers", async () => {
    r = await callRig(); // a house with no herm reads its cards at home
    const wick = "lar:///lantern.wick.trims";
    r.wiki.addTiddler({ title: wick, text: "! lantern.wick.trims ~ trims", tags: `[[${AFFORDANCE_TAG}]]` });
    r.wiki.addTiddler({ title: `${wick}#/takes`, text: "<<has entity=`arg` name=`wick` params=`takes/words ~ the wick`>>\n<<has entity=`arg` name=`mu` params=`takes/depth ~ the depth`>>\n<<has entity=`cell` name=`_?` params=`mu/dry-relate ~ a dry trim`>>" });
    r.wiki.addTiddler({ title: `${wick}#/skins/console`, text: "<<has entity=`skin` name=`console` params=`spells/trim ~ trim`>>" });
    let ran = 0;
    r.table.register("wick-trim", async () => ({ trimmed: ++ran }));
    r.table.answer(wick, { verb: "wick-trim" });
    const refused = await refusalOf(r.call("trim", { wick: "long", mu: "overview" }));
    expect([refused.reason, ran]).toEqual(["mu-cell-empty", 0]);
    expect(await r.sigil(refused.cure!)).toMatchObject({ trimmed: 1 });
    const puts = "lar:///engine.record.puts#/takes", takes = r.fields(puts)!;
    r.wiki.addTiddler({ ...takes, text: `${takes["text"]}\n<<has entity=\`cell\` name=\`*?\` params=\`mu/relation ~ a page\`>>\n` });
    await expect(r.call("put", { title: "Lensed", text: "x", create: true, mu: "relation" })).rejects.toMatchObject({ reason: "mu-cell-empty" });
    expect(r.stands("Lensed")).toBe(false);
  });
});

test("a dry write at an older version keeps the words that moved since, as the real one does, and says what the real one says", async () => {
  const h = await historyRig({ lane: true }), title = "lar:///ha.ka.ba/probe/note";
  const base = (await h.put({ title, text: "read", create: true, leftId: "1" }))["base"];
  await h.put({ title, text: "the newer words" });
  const settled = h.heads();
  for (const ask of [{ text: "read", fields: { b: "2" }, base }, { text: "x", leftId: "1" }, { fields: { c: "3" }, base: "heads:never" }]) {
    const dry = await h.put({ title, ...ask, dry: "summary" });
    expect(h.heads()).toBe(settled);
    const again = await historyRig({ lane: true });
    const at = (await again.put({ title, text: "read", create: true, leftId: "1" }))["base"];
    await again.put({ title, text: "the newer words" });
    const real = await again.put({ title, ...ask, ...(ask.base === base ? { base: at } : {}) });
    for (const key of ["decision", "changed", "hash", "already"]) expect(dry[key], `${JSON.stringify(ask)} ${key}`).toEqual(real[key]);
    expect(dry["note"]).toContain(real["note"] ?? "a dry run");
  }
});
