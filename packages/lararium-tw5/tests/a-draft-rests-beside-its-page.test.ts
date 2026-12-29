/** A DRAFT RESTS BESIDE ITS PAGE, and its title alone says whose it is (lar:///ha.ka.ba/memory/rulings/drafts-rest-in-the-working-layer). */
import { afterEach, describe, expect, test } from "vitest";
import { BAGS, openDraft, shore, stopShores, storeText, typeInto } from "./wiki-shore-rig.js";

const ANA = "bf7c7adfb525", BEN = "81b0e2c8ae58", KEY = "$:/status/UserName";
afterEach(stopShores);

const wikiOf = (s: Awaited<ReturnType<typeof shore>>) => s.engine.$tw.wiki as unknown as {
  addTiddler(fields: object): void; generateDraftTitle(title: string): string; findDraft(title: string): string | undefined; filterTiddlers(filter: string): string[];
};

describe("a draft rests beside its page", () => {
  test("the draft of a page everybody reads rests in working, where the others see it and its save lands", async () => {
    const s = await shore({ working: [{ title: "Soup", text: "stew" }] });
    const draft = openDraft(s, "Soup"); typeInto(s, draft, "stew and salt");
    await s.rest();
    expect([storeText(s, BAGS.working, draft), storeText(s, BAGS.personal, draft)]).toEqual(["stew and salt", undefined]);
  });

  test("a private draft of a shared page keeps every keystroke private until its save, and the save reaches the shared page", async () => {
    const draft = "Draft of 'Soup'", s = await shore({ working: [{ title: "Soup", text: "stew" }], personal: [{ title: draft, "draft.of": "Soup", "draft.title": "Soup", text: "stew, half a thought" }] });
    s.type(draft, { text: "stew and salt" }); await s.rest();
    expect([storeText(s, BAGS.personal, draft), storeText(s, BAGS.working, draft)]).toEqual(["stew and salt", undefined]);
    s.save(draft); await s.rest();
    expect([storeText(s, BAGS.working, "Soup"), storeText(s, BAGS.personal, "Soup"), storeText(s, BAGS.personal, draft)]).toEqual(["stew and salt", undefined, undefined]);
  });

  test("the draft of a page in the personal layer never reaches a layer another member reads", async () => {
    const s = await shore({ working: [{ title: "Soup", text: "stew" }], personal: [{ title: "Diary", text: "tired" }] });
    const draft = openDraft(s, "Diary"); typeInto(s, draft, "tired, and I will not say why");
    await s.rest();
    expect([storeText(s, BAGS.personal, draft), storeText(s, BAGS.working, draft)]).toEqual(["tired, and I will not say why", undefined]);
  });

  test("a private page a delete took unseen: its lost words come back in the private layer, though no page stands there", async () => {
    const s = await shore({ personal: [{ title: "Diary", text: "tired" }] });
    await s.adaptor.onParallelDrafts({ title: "Diary", bag: BAGS.personal, drafts: [{ tiddler: { title: "Draft of 'Gone' #1", "draft.of": "Gone", "draft.title": "Gone", text: "secret", "lar-conflict-fields": "*", "lar-conflict-live": "" } }] });
    await s.rest();
    expect([storeText(s, BAGS.personal, "Draft of 'Gone' #1"), storeText(s, BAGS.working, "Draft of 'Gone' #1")]).toEqual(["secret", undefined]);
  });

  test("an edit of canon drafts and saves in working, and canon stands untouched", async () => {
    const s = await shore({ canon: [{ title: "Law", text: "breathe" }] });
    const draft = openDraft(s, "Law"); typeInto(s, draft, "breathe out");
    await s.rest();
    expect([storeText(s, BAGS.working, draft), storeText(s, BAGS.canon, "Law"), storeText(s, BAGS.canon, draft)]).toEqual(["breathe out", "breathe", undefined]);
  });
});

describe("whose draft", () => {
  test("the title carries the face's key, the filter reads it back, and the pencil opens a person's own", async () => {
    const s = await shore({ working: [{ title: "Soup", text: "stew" }] }), wiki = wikiOf(s);
    expect(wiki.generateDraftTitle("Soup")).toBe("Draft of 'Soup'");
    wiki.addTiddler({ title: KEY, text: ANA });
    const mine = wiki.generateDraftTitle("Soup"), bens = `Draft of 'Soup' by ${BEN}`;
    expect(mine).toBe(`Draft of 'Soup' by ${ANA}`);
    wiki.addTiddler({ title: mine, "draft.of": "Soup", "draft.title": "Soup", text: "ana" });
    wiki.addTiddler({ title: bens, "draft.of": "Soup", "draft.title": "Soup", text: "ben" });
    expect(wiki.findDraft("Soup")).toBe(mine);
    expect(wiki.filterTiddlers("[all[tiddlers]lar.draft.mine[]]")).toEqual([mine]);
    expect(wiki.filterTiddlers(`[[${bens}]lar.draft.by[]] [[${bens} 2]lar.draft.by[]] [[Draft of 'Soup' by ${ANA} #0a1b2c3d]lar.draft.by[]] [[Draft of 'Soup']lar.draft.by[]]`)).toEqual([BEN, ANA]);
  });

  test("where only Ben drafts, Ana's pencil finds none and starts her own", async () => {
    const s = await shore({ working: [{ title: "Soup", text: "stew" }] }), wiki = wikiOf(s);
    wiki.addTiddler({ title: KEY, text: ANA });
    wiki.addTiddler({ title: `Draft of 'Soup' by ${BEN}`, "draft.of": "Soup", "draft.title": "Soup", text: "ben" });
    expect(wiki.findDraft("Soup")).toBeUndefined();
  });
});
