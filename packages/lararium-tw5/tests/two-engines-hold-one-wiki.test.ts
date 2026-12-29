/**
 * TWO ENGINES HOLD ONE WIKI. The page's main thread stands as the worn face's daemon wiki, with its own nalu road to the documents
 * (lar:///ha.ka.ba/memory/rulings/the-page-stands-as-the-daemon-wiki); a second tab stands another. Both wear one wiki name and one
 * hearth, each over its own copy of the documents, and every change crosses as it lands. Nobody here is a lead and nobody a follower.
 */
import { afterEach, describe, expect, test } from "vitest";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { BAGS, shore, stopShores, turns } from "./wiki-shore-rig.js";

const SOUP = "Soup", RECIPE = "one\ntwo\nthree\nfour\n";
afterEach(stopShores);

/** Two engines over one history, each hearing the other's changes a turn after they land. */
async function tabs() {
  const a = await shore({ working: [{ title: SOUP, text: RECIPE }] }, { hearth: "kitchen" }), b = await shore({}, { hearth: "kitchen", docs: a.saved() });
  const both = [a, b] as const;
  let crossing = 0;
  for (const bag of [BAGS.working, BAGS.draft]) for (const [from, to] of [[a, b], [b, a]] as const) {
    (from.handles[bag] as unknown as { on(event: "change", hear: () => void): void }).on("change", () => {
      crossing++;
      setImmediate(() => { to.handles[bag]!.merge(from.handles[bag]!); crossing--; });
    });
  }
  return {
    a, b,
    rest: async () => { for (let pass = 0; pass < 6; pass++) { for (const s of both) await s.rest(); do await turns(4); while (crossing > 0); } },
    texts: () => both.map((s) => s.says(SOUP)),
    held: () => both.map((s) => s.held("working", SOUP)),
    drafts: () => both.map((s) => s.wiki.filterTiddlers(`[draft.of[${SOUP}]] [all[tiddlers]field:draft.of[${SOUP}]]`).map((title) => `${title} = ${String(s.fields(title)["text"])}`)),
    owed: () => both.map((s) => s.adaptor.pendingTitles()),
  };
}

describe.skipIf(!!wikiSkip)(`two engines, one wiki, one hearth${skipNote}`, () => {
  test("two hands on two lines in one turn: both lines stand in both, and nothing drafts", async () => {
    const t = await tabs();
    t.a.type(SOUP, "one\nTWO a\nthree\nfour\n"); t.b.type(SOUP, "one\ntwo\nthree\nFOUR b\n"); await t.rest();
    const met = "one\nTWO a\nthree\nFOUR b\n";
    expect([t.texts(), t.held(), t.drafts(), t.owed()]).toEqual([[met, met], [met, met], [[], []], [[], []]]);
  });

  test("two hands on one line in one turn: both engines settle on one text, and one draft holds the other, the same in both", async () => {
    const t = await tabs();
    t.a.type(SOUP, "one\nTWO a\nthree\nfour\n"); t.b.type(SOUP, "one\nTWO b\nthree\nfour\n"); await t.rest();
    const [x, y] = t.texts(), [p, q] = t.drafts();
    expect(y).toBe(x);
    expect(q).toEqual(p);
    expect(p).toHaveLength(1);
    expect([x!, p![0]!.slice(p![0]!.indexOf(" = ") + 3)].sort()).toEqual(["one\nTWO a\nthree\nfour\n", "one\nTWO b\nthree\nfour\n"]);
    expect([t.held(), t.owed()]).toEqual([[x, x], [[], []]]);
  });

  test("two hands write the same words in one turn: they stand once, and nothing drafts", async () => {
    const t = await tabs(), same = "one\nboth\nthree\nfour\n";
    t.a.type(SOUP, same); t.b.type(SOUP, same); await t.rest();
    expect([t.texts(), t.drafts()]).toEqual([[same, same], [[], []]]);
  });

  test("one engine types on, save after save, while the other adds its own line: every word stands, and no save comes back as another's", async () => {
    const t = await tabs();
    for (let n = 1; n <= 12; n++) {
      t.a.type(SOUP, String(t.a.says(SOUP)).replace(/^one.*$/m, `one a${n}`));
      if (n % 3 === 0) t.b.type(SOUP, String(t.b.says(SOUP)).replace(/^four.*$/m, `four b${n}`));
      await turns(n % 4);
    }
    await t.rest();
    const met = "one a12\ntwo\nthree\nfour b12\n";
    expect([t.texts(), t.held(), t.drafts(), t.owed()]).toEqual([[met, met], [met, met], [[], []], [[], []]]);
  });
});
