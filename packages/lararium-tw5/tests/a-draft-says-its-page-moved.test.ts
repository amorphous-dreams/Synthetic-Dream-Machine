/**
 * A DRAFT SAYS ITS PAGE MOVED, AND A PERSON PRESSES THE WHOLE ROAD. Ana holds the draft in a real wiki over real layers (the shore rig), Ben changes
 * the page from another device, and every answer comes from the store half (`lar.draft.*`, `draft-fork.ts`). Here Ana sees the quiet mark in the
 * edit frame, opens the preview, accepts or saves, and her words and Ben's land. The wiki's own change events redraw what she sees.
 */
import { afterEach, describe, expect, test } from "vitest";
import { stand } from "../src/modules/draft-accept.js";
import { GLOBAL_IMPORT, skipNote, wikiSkip } from "./test-wiki.js";
import { BAGS, openDraft, peerWrite, shore, stopShores, turns, typeInto, type Rig } from "./wiki-shore-rig.js";

const SOUP = "Soup", D = "Draft of 'Soup'", TEXT = "one\ntwo\nthree\nfour\n", ANA = "one\nTWO ana\nthree\nfour\n";
const OPEN = `$:/temp/lares/draft-notice/open/${D}`, SAVE = /tc-btn-%24%3A%2Fcore%2Fui%2FButtons%2Fsave/;
afterEach(stopShores);

const plain = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const notice = (html: string): string => html.match(/<div class="lar-draft-notice[\s\S]*/)?.[0] ?? "";

type Shore = Awaited<ReturnType<typeof shore>>;

/** The surfaces a person looks at over one shore, drawn once and redrawn by the wiki's own changes as a page redraws them. */
function surfaces(a: Shore) {
  const tw = a.engine.$tw as any;
  /** Each accept this tab's own listener heard. */
  const accepts: string[] = [];
  /** A surface drawn once, redrawn by the wiki's own changes as a page redraws it. */
  const draw = (wikitext: string) => {
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$navigator story="$:/StoryList" history="$:/HistoryList">${wikitext}</$navigator>`), { document: tw.fakeDocument });
    const host = tw.fakeDocument.createElement("div");
    root.render(host, null);
    stand({ wiki: tw.wiki, rootWidget: root });
    root.addEventListener("lar-draft-accept", (event: { param?: string }) => { accepts.push(String(event.param)); return false; });
    tw.wiki.addEventListener("change", (changes: unknown) => root.refresh(changes, host, null));
    const all = (widget: any): any[] => [widget, ...(widget.children ?? []).flatMap(all)];
    const press = async (match: RegExp): Promise<void> => {
      const button = all(root).find((widget) => widget.parseTreeNode?.type === "button" && match.test(`${widget.domNodes?.[0]?.innerHTML} ${widget.domNodes?.[0]?.getAttribute?.("class") ?? ""}`));
      expect(button, `a button matching ${match}`).toBeTruthy();
      if (button.domNodes?.[0]) button.domNodes[0].getBoundingClientRect ??= () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 });
      if (button.actions) button.invokeActionString(button.actions, button, {});
      button.invokeActions(button, {});
      await a.rest();
    };
    const box = (): unknown => all(root).flatMap((widget) => widget.domNodes ?? []).find((node: any) => node.tag === "textarea");
    return { html: () => host.innerHTML as string, press, box };
  };
  const frame = (draft = D) => draw(`<$tiddler tiddler="${draft}"><$transclude $tiddler="$:/core/ui/StoryTiddlerTemplate" $mode="block"/></$tiddler>`);
  return { tw, draw, frame, accepts };
}

async function kitchen(layers: Record<string, unknown> = {}) {
  const a = await shore({ working: [{ title: SOUP, text: TEXT, caption: "plain" }], ...layers } as never), r = a as unknown as Rig;
  const { tw, draw, frame, accepts } = surfaces(a);
  return {
    a, r, tw, draw, frame, accepts,
    open: async (text = TEXT, target = SOUP) => { openDraft(r, target, text); await a.rest(); },
    types: async (text: string) => { typeInto(r, D, text); await a.rest(); },
    ben: async (fields: Record<string, unknown>) => { await peerWrite(r, BAGS.working, [{ tiddler: { title: SOUP, ...fields } }]); await a.rest(); },
    page: () => tw.wiki.getTiddler(SOUP)?.fields as Record<string, string> | undefined,
    drafts: () => a.wiki.filterTiddlers("[all[tiddlers]has[draft.of]]"),
  };
}

/** Ana types on one line; Ben changes another and the caption. */
async function moved() {
  const k = await kitchen();
  await k.open(); await k.types(ANA);
  await k.ben({ text: "one\ntwo\nthree\nFOUR ben\n", caption: "ben" });
  return k;
}
/** Both change one line. */
async function clashed() {
  const k = await kitchen();
  await k.open(); await k.types(ANA);
  await k.ben({ text: "one\nTWO ben\nthree\nFOUR ben\n", caption: "plain" });
  return k;
}

describe.skipIf(!!wikiSkip)(`the notice over a draft whose page moved${skipNote}`, () => {
  test("the whole road: the mark, the preview, accept, save, and both hands' words stand on the page", async () => {
    const k = await moved(), drawn = k.frame();
    expect(notice(drawn.html())).toContain(`aria-label="the page changed since this draft began: caption, text"`);
    expect(plain(notice(drawn.html()).split("</div>")[0]!)).toBe("⇅");
    await drawn.press(/⇅/);
    const shown = notice(drawn.html());
    expect([shown.includes("what accepting does to your draft"), shown.includes("what the page changed"), /tc-diff-insert[^>]*>[^<]*ben/.test(shown)]).toEqual([true, true, true]);
    await drawn.press(/^accept /);
    expect(k.a.says(D)).toBe("one\nTWO ana\nthree\nFOUR ben\n");
    expect(drawn.html()).not.toContain("lar-draft-mark");
    await drawn.press(SAVE);
    expect([k.page()?.["text"], k.page()?.["caption"], k.drafts()]).toEqual(["one\nTWO ana\nthree\nFOUR ben\n", "ben", []]);
  });

  test("a page that moves while the frame stands draws the mark, and the editor keeps its own box", async () => {
    const k = await kitchen(); await k.open(); await k.types(ANA);
    const drawn = k.frame(), box = drawn.box();
    expect(box).toBeTruthy();
    expect(drawn.html()).not.toContain("lar-draft-mark");
    await k.ben({ text: "one\ntwo\nthree\nFOUR ben\n", caption: "plain" });
    expect(drawn.html()).toContain("lar-draft-mark");
    expect(drawn.box()).toBe(box);
  });

  test("a page that moves under an open preview: the newer words draw, accept waits for one press that reads them, and takes what drew", async () => {
    const k = await moved(), drawn = k.frame();
    await drawn.press(/⇅/);
    await k.ben({ text: "ONE later\ntwo\nthree\nFOUR ben\n", caption: "ben" });
    expect(notice(drawn.html())).toContain("the page moved again: read it");
    expect(notice(drawn.html())).not.toMatch(/>accept</);
    await drawn.press(/^the page moved again/);
    await drawn.press(/^accept /);
    expect(k.a.says(D)).toBe("ONE later\nTWO ana\nthree\nFOUR ben\n");
  });

  test("a save under a waiting notice writes nothing and shows the preview with two choices; taking theirs keeps the draft open", async () => {
    const k = await moved(), drawn = k.frame();
    await drawn.press(SAVE);
    expect([k.page()?.["text"], k.drafts()]).toEqual(["one\ntwo\nthree\nFOUR ben\n", [D]]);
    expect(notice(drawn.html())).toContain("save yours as it is");
    await drawn.press(/^take their changes /);
    expect([k.a.says(D), k.page()?.["text"], k.drafts()]).toEqual(["one\nTWO ana\nthree\nFOUR ben\n", "one\ntwo\nthree\nFOUR ben\n", [D]]);
  });

  test("save yours as it is writes the draft plainly and leaves no flag", async () => {
    const k = await moved(), drawn = k.frame();
    await drawn.press(SAVE);
    await drawn.press(/^save yours as it is /);
    expect([k.page()?.["text"], k.drafts()]).toEqual([ANA, []]);
    expect(k.tw.wiki.filterTiddlers("[prefix[$:/temp/lares/draft-notice/]]")).toEqual([]);
  });

  test("CONTROL: with nothing moved a save goes through untouched", async () => {
    const k = await kitchen(); await k.open(); await k.types(ANA);
    await k.frame().press(SAVE);
    expect([k.page()?.["text"], k.drafts()]).toEqual([ANA, []]);
  });

  test("both change one line: the mark says so, accept keeps Ana's line, and Ben's waits in a kept copy the notice links", async () => {
    const k = await clashed(), drawn = k.frame();
    expect(notice(drawn.html())).toContain("; you both changed: text");
    await drawn.press(/⇅/);
    expect(notice(drawn.html())).toContain("You both changed this");
    await drawn.press(/^accept /);
    const [copy] = k.drafts().filter((title) => title !== D);
    expect([k.a.says(D), k.a.says(copy!)]).toEqual(["one\nTWO ana\nthree\nFOUR ben\n", "one\nTWO ben\nthree\nFOUR ben\n"]);
    expect(notice(drawn.html())).toMatch(/<a[^>]*lar-draft-second[^>]*>⋔<\/a>/);
    expect(k.frame(copy!).html()).not.toContain("lar-draft-mark");
  });

  test("Edit opens Ana's own draft, never the copy an accept kept", async () => {
    const k = await clashed();
    await k.frame().press(/⇅/);
    await k.frame().press(/^accept /);
    k.tw.wiki.addTiddler({ title: "$:/StoryList", list: SOUP });
    await k.draw(`<$button actions="<$action-sendmessage $message='tm-edit-tiddler' $param='${SOUP}'/>">edit</$button>`).press(/^edit /);
    expect(k.tw.wiki.getTiddlerList("$:/StoryList")).toEqual([D]);
  });

  test("after Ana saves, the kept copy still waits where the page lists other versions", async () => {
    const k = await clashed(), drawn = k.frame();
    await drawn.press(/⇅/); await drawn.press(/^accept /); await drawn.press(SAVE);
    expect(k.page()?.["text"]).toBe("one\nTWO ana\nthree\nFOUR ben\n");
    const badge = k.draw(`<$tiddler tiddler="${SOUP}"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/parallel-drafts/badge" $mode="block"/></$tiddler>`).html();
    expect(badge).toContain("lar-parallel-draft-badge");
  });

  test("a draft with no fork point shows one quiet line, and the press sets the page beside the draft with no accept", async () => {
    const k = await kitchen({ working: [{ title: SOUP, text: TEXT }, { title: D, "draft.of": SOUP, "draft.title": SOUP, text: ANA }] });
    const drawn = k.frame();
    expect(plain(notice(drawn.html()).split("</div>")[0]!)).toBe("the page may have changed since");
    await drawn.press(/^the page may have changed since /);
    const shown = notice(drawn.html());
    expect([shown.includes("tc-diff-insert"), />accept</.test(shown), shown.includes("save yours")]).toEqual([true, false, false]);
  });

  test("a draft with no fork point saves with no gate", async () => {
    const k = await kitchen({ working: [{ title: SOUP, text: TEXT }, { title: D, "draft.of": SOUP, "draft.title": SOUP, text: ANA }] });
    await k.frame().press(SAVE);
    expect([k.page()?.["text"], k.drafts()]).toEqual([ANA, []]);
    expect(k.tw.wiki.filterTiddlers("[prefix[$:/temp/lares/draft-notice/]]")).toEqual([]);
  });

  test("a canon page moves under Ana's draft: the mark says so, she takes it, and her save covers canon with both", async () => {
    const k = await kitchen({ working: [], canon: [{ title: SOUP, text: TEXT, tags: "stew" }] }), { canon } = k.r, read = canon.readNow.bind(canon);
    // Canon keeps no history in the wiki.
    canon.readNow = (title) => ({ record: read(title).record }); canon.getAt = () => null; canon.holdsHeads = () => false;
    await k.open(); await k.types(ANA);
    await peerWrite(k.r, BAGS.canon, [{ tiddler: { title: SOUP, text: "one\ntwo\nthree\nFOUR canon\n", tags: "stew" } }]); await k.a.rest();
    const drawn = k.frame();
    expect(notice(drawn.html())).toContain(`aria-label="the page changed since this draft began: text"`);
    await drawn.press(/⇅/); await drawn.press(/^accept /); await drawn.press(SAVE);
    expect([k.a.held("working", SOUP), k.a.held("canon", SOUP), k.drafts()]).toEqual(["one\nTWO ana\nthree\nFOUR canon\n", "one\ntwo\nthree\nFOUR canon\n", []]);
  });

  test("two engines stand as two tabs: a button acts in the tab pressed, the accept message never leaves it, and the words reach both", async () => {
    const k = await kitchen(), a = k.a;
    const b = await shore({}, { docs: a.saved() });
    let crossing = 0;
    for (const bag of [BAGS.working]) for (const [from, to] of [[a, b], [b, a]] as const) {
      (from.handles[bag] as unknown as { on(event: "change", hear: () => void): void }).on("change", () => {
        crossing++;
        setImmediate(() => { to.handles[bag]!.merge(from.handles[bag]!); crossing--; });
      });
    }
    const rest = async (): Promise<void> => { for (let pass = 0; pass < 6; pass++) { await a.rest(); await b.rest(); do await turns(4); while (crossing > 0); } };
    await k.open(); await k.types(ANA); await rest();
    await k.ben({ text: "one\ntwo\nthree\nFOUR ben\n", caption: "plain" }); await rest();
    const there = surfaces(b), here = k.frame(), other = there.frame();
    expect([notice(here.html()).includes("lar-draft-mark"), notice(other.html()).includes("lar-draft-mark")]).toEqual([true, true]);
    await here.press(/⇅/); await rest();
    expect([here.html().includes("lar-draft-preview"), other.html().includes("lar-draft-preview")]).toEqual([true, false]);
    await here.press(/^accept /); await rest();
    expect([k.accepts, there.accepts]).toEqual([[D], []]);
    expect([a.says(D), b.says(D)]).toEqual(["one\nTWO ana\nthree\nFOUR ben\n", "one\nTWO ana\nthree\nFOUR ben\n"]);
    expect(other.html()).not.toContain("lar-draft-mark");
  });

  test("the page Ana drafts gets deleted: the mark says her save brings it back, and save yours does", async () => {
    const k = await kitchen(); await k.open(); await k.types(ANA);
    await peerWrite(k.r, BAGS.working, [{ tiddler: { title: SOUP, text: TEXT }, meta: { deleted: true } }]); await k.a.rest();
    const drawn = k.frame();
    expect(notice(drawn.html())).toContain("the page is gone; its save brings the page back");
    await drawn.press(SAVE);
    await drawn.press(/^save yours as it is /);
    expect(k.page()?.["text"]).toBe(ANA);
  });

  test("the red pencil's words and the bottom drafts line say the same, and the line's press opens the preview", async () => {
    const k = await moved(), words = "the page changed since this draft began: caption, text";
    expect(k.draw(`<$transclude $variable="lar-mark-pencil" edits="${SOUP}"/>`).html()).toContain(`1 draft waits on these words; ${words}`);
    const line = k.draw(`<$transclude $tiddler="$:/core/ui/PageTemplate/drafts" $mode="block"/>`);
    expect(line.html()).toContain(`aria-label="${words}"`);
    await line.press(/⇅/);
    expect(k.tw.wiki.getTiddler(OPEN)?.fields["intent"]).toBe("look");
  });

  test("the page stands renamed under a draft: no notice in any of its four places, no kept-copy link, no gate and no accept", async () => {
    const k = await kitchen(); await k.open(); await k.types(ANA);
    k.tw.wiki.addTiddler({ title: "$:/status/UserName", text: "bf7c7adfb525" });
    k.tw.wiki.addTiddler({ title: "Draft of 'Soup' by bf7c7adfb525 #0a1b2c3d", "draft.of": SOUP, "draft.title": SOUP, text: "kept words", "lar-conflict-words": "0a1b2c3d" });
    await peerWrite(k.r, BAGS.working, [{ tiddler: { title: SOUP, text: "moved on", "forward-to": "Stew" } }]); await k.a.rest();
    expect(k.tw.wiki.filterTiddlers(`[[${D}]lar.draft.state[]]`)).toEqual(["renamed"]);
    const frame = k.frame();
    expect([notice(frame.html()), frame.html().includes("lar-draft-second")]).toEqual(["", false]);
    const line = k.draw(`<$transclude $tiddler="$:/core/ui/PageTemplate/drafts" $mode="block"/>`).html();
    const pencil = k.draw(`<$transclude $variable="lar-mark-pencil" edits="${SOUP}"/>`).html();
    const foot = k.draw(`<$let _ahu-draft="${D}" storyTiddler="${SOUP}"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/ahu/edit" $mode="block"/></$let>`).html();
    expect([line.includes("lar-draft-notice-mark"), pencil.includes("wait on these words;"), pencil.includes("waits on these words;"), notice(foot), foot.includes("lar-draft-second")]).toEqual([false, false, false, "", false]);
    await frame.press(SAVE);
    expect([k.tw.wiki.getTiddler(OPEN), k.drafts().includes(D)]).toEqual([undefined, false]);
  });

  test("the section editor's done meets the same gate", async () => {
    const SECTION = `${SOUP}#/entry`, draft = `Draft of '${SECTION}'`;
    const k = await kitchen({ working: [{ title: SOUP, text: "root" }, { title: SECTION, text: TEXT }] });
    openDraft(k.r, SECTION, TEXT); await k.a.rest();
    typeInto(k.r, draft, ANA); await k.a.rest();
    await peerWrite(k.r, BAGS.working, [{ tiddler: { title: SECTION, text: "one\ntwo\nthree\nFOUR ben\n" } }]); await k.a.rest();
    const editor = k.draw(`<$let _ahu-draft="${draft}" storyTiddler="${SOUP}"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/ahu/edit" $mode="block"/></$let>`);
    expect(editor.html()).toContain("lar-draft-mark");
    await editor.press(/lar-ahu-done/);
    expect(k.a.says(SECTION)).toBe("one\ntwo\nthree\nFOUR ben\n");
    await editor.press(/^save yours as it is /);
    expect(k.a.says(SECTION)).toBe(ANA);
  });

  test("a draft of a page in the personal layer: the notice says the page moved, and accept takes the words", async () => {
    const k = await kitchen({ working: [], personal: [{ title: SOUP, text: TEXT }] });
    await k.open(); await k.types(ANA);
    await peerWrite(k.r, BAGS.personal, [{ tiddler: { title: SOUP, text: "one\ntwo\nthree\nFOUR mine\n" } }]); await k.a.rest();
    const drawn = k.frame();
    expect(notice(drawn.html())).toContain(`aria-label="the page changed since this draft began: text"`);
    await drawn.press(/⇅/); await drawn.press(/^accept /);
    expect([k.a.says(D), k.a.held("working", D)]).toEqual(["one\nTWO ana\nthree\nFOUR mine\n", null]);
  });
});

/** A SHARED WIKI STANDS EVERY MEMBER'S DRAFTS IN ONE STORE, and each surface shows a person their own. A draft's title names its drafter. */
describe.skipIf(!!wikiSkip)(`two drafters, one page${skipNote}`, () => {
  const ME = "bf7c7adfb525", BEN = "81b0e2c8ae58", CY = "0123456789ab", KEY = "$:/status/UserName";
  const MINE = `Draft of 'Soup' by ${ME}`, BENS = `Draft of 'Soup' by ${BEN}`;
  const VIEW = `<$tiddler tiddler="${SOUP}"><$transclude $tiddler="$:/core/ui/StoryTiddlerTemplate" $mode="block"/></$tiddler>`;
  const mark = (html: string): string => html.match(/<span[^>]*lar-draft-others[^>]*>[^<]*<\/span>/)?.[0] ?? "";
  const draftOf = (title: string, of: string, text: string): Record<string, string> => ({ title, "draft.of": of, "draft.title": of, text });

  async function shared(drafts: ReadonlyArray<Record<string, string>>) {
    const k = await kitchen();
    k.tw.wiki.addTiddler({ title: KEY, text: ME });
    for (const draft of drafts) k.tw.wiki.addTiddler(draft);
    await k.a.rest();
    return k;
  }
  const both = () => shared([draftOf(MINE, SOUP, TEXT), draftOf(BENS, SOUP, ANA)]);

  test("the bottom drafts line, the corner count and the pencil's words show mine alone", async () => {
    const k = await both();
    const line = k.draw(`<$transclude $tiddler="$:/core/ui/PageTemplate/drafts" $mode="block"/>`).html();
    expect([line.includes(BEN), (line.match(/draft of Soup/g) ?? []).length]).toEqual([false, 1]);
    const glyph = k.draw(`<$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/hud/glyph" $mode="block"/>`).html();
    expect(glyph).toContain("1 draft stands open");
    const pencil = k.draw(`<$transclude $variable="lar-mark-pencil" edits="${SOUP}"/>`).html();
    expect(pencil).toContain("1 draft waits on these words");
  });

  test("the pencil's press opens mine", async () => {
    const k = await both(), drawn = k.draw(`<$transclude $variable="lar-mark-pencil" edits="${SOUP}"/>`);
    await drawn.press(/lar-mark-pencil/);
    expect([k.tw.wiki.findDraft(SOUP), k.tw.wiki.filterTiddlers("[prefix[Draft of 'Soup']]").sort()]).toEqual([MINE, [BENS, MINE]]);
  });

  test("another member's draft wears one quiet mark by local name on the page's frame, with nothing to press", async () => {
    const k = await both(), drawn = k.draw(VIEW);
    expect(mark(drawn.html())).toContain(`aria-label="81b0e2c8 drafts this page"`);
    k.tw.wiki.addTiddler({ title: `$:/lares/names/${BEN}`, caption: "Benny" }); await k.a.rest();
    expect(mark(drawn.html())).toContain(`title="Benny drafts this page"`);
    expect(mark(drawn.html())).not.toContain(BEN);
    expect(drawn.html().match(/class="lar-draft-others"/g)).toHaveLength(1);
    k.tw.wiki.addTiddler(draftOf(`Draft of 'Soup' by ${CY}`, `${SOUP}#/entry`, "x")); await k.a.rest();
    expect(mark(drawn.html())).toContain(`aria-label="01234567, Benny draft this page"`);
  });

  test("CONTROL: my own draft alone draws no such mark", async () => {
    const k = await shared([draftOf(MINE, SOUP, TEXT)]);
    expect(mark(k.draw(VIEW).html())).toBe("");
  });

  test("another member's section draft opens no editor on my page, and my own starts beside it under my key", async () => {
    const SECTION = `${SOUP}#/entry`;
    const k = await shared([draftOf(`Draft of '${SECTION}' by ${BEN}`, SECTION, "Ben's words.")]);
    k.tw.wiki.addTiddler({ title: SECTION, text: "The entry's words." }); await k.a.rest();
    const drawn = k.draw(`<$tiddler tiddler="${SECTION}"><$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/ahu/html" $mode="block"/></$tiddler>`);
    expect([drawn.html().includes("<textarea"), drawn.html().includes("lar-mark-pencil")]).toEqual([false, true]);
  });

  test("a note card another member writes stays out of my margin's list, and a hand-made draft title carries my key", async () => {
    const card = (who: string): Record<string, string> => ({ ...draftOf(`Draft of 'note abc' by ${who}`, "note abc", ""), "lar-note-card": "yes", "note-of": SOUP, "annotate-text": "two" });
    const k = await shared([card(BEN), card(ME)]);
    expect(k.tw.wiki.filterTiddlers(`[[${SOUP}]lar.notes:writing[]lar.draft.mine[]]`)).toEqual([card(ME).title]);
    const margin = k.tw.wiki.getTiddlerText("lar:///ha.ka.ba/lararium/templates/note/margin") as string;
    expect(margin).toContain("lar.notes:writing[]lar.draft.mine[]");
    expect(k.draw(`<$text text={{{ [[Soup]addprefix[Draft of ']addsuffix[']addsuffix<lar.draft.tail>] }}}/>`).html()).toContain(ME);
  });

  test("the notice links the kept copy this person's accept set aside, never one another member keeps", async () => {
    const k = await both(), copy = (who: string) => ({ ...draftOf(`Draft of 'Soup' by ${who} #0a1b2c3d`, SOUP, "kept words"), "lar-conflict-words": "0a1b2c3d" });
    k.tw.wiki.addTiddler(copy(ME)); k.tw.wiki.addTiddler(copy(BEN)); await k.a.rest();
    const links = notice(k.frame(MINE).html()).match(/class="[^"]*lar-draft-second[^"]*"[^>]*href="[^"]*"|href="[^"]*"[^>]*class="[^"]*lar-draft-second/g) ?? [];
    expect(links.map((link) => [link.includes(ME), link.includes(BEN)])).toEqual([[true, false]]);
  });

  test("a kept copy reads as a kept copy in every drafts list, and the counts hold drafts alone", async () => {
    const COPY = `Draft of 'Soup' by ${ME} #0a1b2c3d`;
    const k = await shared([draftOf(MINE, SOUP, TEXT), { ...draftOf(COPY, SOUP, "kept words"), "lar-conflict-words": "0a1b2c3d" }]);
    const line = plain(k.draw(`<$transclude $tiddler="$:/core/ui/PageTemplate/drafts" $mode="block"/>`).html());
    expect([(line.match(/draft of Soup/g) ?? []).length, (line.match(/⋔ ?kept copy of Soup/g) ?? []).length]).toEqual([1, 1]);
    expect(plain(k.draw(`<$transclude $tiddler="$:/core/ui/MoreSideBar/Drafts" $mode="block"/>`).html())).toMatch(/⋔ ?kept copy of Soup/);
    const glyph = k.draw(`<$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/hud/glyph" $mode="block"/>`).html();
    expect([glyph.includes("1 draft stands open"), /lar-hud-count">1</.test(glyph)]).toEqual([true, true]);
    k.tw.wiki.addTiddler({ title: "$:/temp/lares/aperture/hud", text: "arc" }); await k.a.rest();
    const panel = plain(k.draw(`<$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/hud/panel" $mode="block"/>`).html());
    expect(panel, "the copy lists beneath the drafts").toMatch(/draft of Soup.*⋔ ?kept copy of Soup/);
    expect(k.draw(`<$transclude $variable="lar-mark-pencil" edits="${SOUP}"/>`).html()).toContain("1 draft waits on these words");
  });

  test("a kept copy alone keeps the corner glyph drawn, with no count, and the house owed nothing", async () => {
    const COPY = `Draft of 'Soup' by ${ME} #0a1b2c3d`;
    const k = await shared([{ ...draftOf(COPY, SOUP, "kept words"), "lar-conflict-words": "0a1b2c3d" }]);
    const glyph = k.draw(`<$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/hud/glyph" $mode="block"/>`).html();
    expect([glyph.includes(`data-lar-hud="glyph"`), glyph.includes("lar-hud-count"), glyph.includes("stands open")]).toEqual([true, false, false]);
    k.tw.wiki.addTiddler({ title: "$:/temp/lares/aperture/hud", text: "arc" }); await k.a.rest();
    const panel = plain(k.draw(`<$transclude $tiddler="lar:///ha.ka.ba/lararium/templates/hud/panel" $mode="block"/>`).html());
    expect([panel.includes("kept copy of Soup"), panel.includes("owes the house nothing")]).toEqual([true, true]);
  });
});
