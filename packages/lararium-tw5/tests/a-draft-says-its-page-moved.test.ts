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
    const k = await kitchen({ draft: [{ title: D, "draft.of": SOUP, "draft.title": SOUP, text: ANA }] });
    const drawn = k.frame();
    expect(plain(notice(drawn.html()).split("</div>")[0]!)).toBe("the page may have changed since");
    await drawn.press(/^the page may have changed since /);
    const shown = notice(drawn.html());
    expect([shown.includes("tc-diff-insert"), />accept</.test(shown), shown.includes("save yours")]).toEqual([true, false, false]);
  });

  test("a draft with no fork point saves with no gate", async () => {
    const k = await kitchen({ draft: [{ title: D, "draft.of": SOUP, "draft.title": SOUP, text: ANA }] });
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
    for (const bag of [BAGS.working, BAGS.draft]) for (const [from, to] of [[a, b], [b, a]] as const) {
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
});
