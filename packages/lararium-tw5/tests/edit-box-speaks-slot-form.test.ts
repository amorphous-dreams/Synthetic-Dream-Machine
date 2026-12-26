/**
 * THE EDIT BOX SPEAKS `#/slot` (lar:///ha.ka.ba/memory/rulings/a-meme-reads-like-its-file): the box of a meme's draft shows its
 * own section calls short, the draft tiddler holds each one's whole address after every keystroke, a new title moves them, and
 * the preview beside the box links each call to its section or offers to create it.
 *
 * The widget paints on TiddlyWiki's own fake document, and a keystroke arrives as the engine hands it over (`saveChanges`). The
 * caret and the live page belong to the browser walk (`lararium-web/tests/e2e/edit-box.e2e.test.ts`).
 */
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, GLOBAL_IMPORT, skipNote, wikiSkip } from "./test-wiki.js";

const PAGE = "lar:///test/edit-box", MOVED = "lar:///test/edit-box-moved", OTHER = "lar:///test/other";
const CARRIER = "text/memetic-wikitext+tiddlywiki";
const call = (slot: string): string => `<<~ kahea ahu slot=\`${slot}\`>>`;
const turn = async (): Promise<void> => { for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0)); };

describe.skipIf(wikiSkip)(`the edit box speaks slot form${skipNote}`, () => {
  let e: TW5Engine, tw: any;
  const DRAFT = `Draft of '${PAGE}'`;
  const held = (title = DRAFT): string => tw.wiki.getTiddler(title).fields.text;
  const draft = (fields: Record<string, string>, title = DRAFT): void => { tw.wiki.addTiddler(new tw.Tiddler({ title, type: CARRIER, "draft.of": PAGE, "draft.title": PAGE, text: "", ...fields })); };
  const retitle = async (to: string): Promise<void> => { tw.wiki.addTiddler(new tw.Tiddler(tw.wiki.getTiddler(DRAFT), { "draft.title": to })); await turn(); };
  const find = (widget: any, test: (widget: any) => boolean): any => {
    if (test(widget)) return widget;
    for (const child of widget.children ?? []) { const found = find(child, test); if (found) return found; }
    return null;
  };
  const paint = (wikitext: string): any => {
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", GLOBAL_IMPORT + wikitext), { document: tw.fakeDocument, parentWidget: tw.rootWidget });
    root.html = tw.fakeDocument.createElement("div");
    root.render(root.html, null);
    painted.push(root);
    return root;
  };
  /** The box the core's `<$edit>` picks for a draft: what it shows, and one keystroke's worth of typing. */
  const box = (title = DRAFT) => {
    const root = paint(`<$edit tiddler="${title}" field="text"/>`), widget = find(root, (w) => w.engine !== undefined);
    return { root, kind: find(root, (w) => w.editorType !== undefined).editorType, shows: (): string => widget.getEditInfo().value, type: (text: string): void => widget.saveChanges(text) };
  };

  beforeAll(async () => { e = await bootTestWiki(); tw = e.$tw; });
  const painted: any[] = [];
  afterEach(() => { for (const root of painted.splice(0)) root.destroy(); });
  beforeEach(() => { for (const title of tw.wiki.allTitles()) if (/^(Draft of|lar:\/\/\/test\/)/.test(title)) tw.wiki.deleteTiddler(title); });

  test("the box shows `#/slot`, and every keystroke writes the whole address", () => {
    draft({ text: `a ${call(`${PAGE}#/one`)} b ${call(`${OTHER}#/one`)}` });
    const b = box();
    expect(b.kind).toBe("lar-text");
    expect(b.shows()).toBe(`a ${call("#/one")} b ${call(`${OTHER}#/one`)}`);
    b.type(`a ${call("#/one")} b, ${call("#/two")}`);
    expect(held()).toBe(`a ${call(`${PAGE}#/one`)} b, ${call(`${PAGE}#/two`)}`);
    expect(b.shows()).toBe(`a ${call("#/one")} b, ${call("#/two")}`);
  });

  test("typing a call one key at a time: the box reads back each key, and only the finished call widens", () => {
    draft({ text: "words  here" });
    const b = box(), typed = call("#/new");
    for (let n = 1; n <= typed.length; n++) {
      const text = `words ${typed.slice(0, n)} here`;
      b.type(text);
      expect(b.shows()).toBe(text);
      expect(held()).toBe(n < typed.length ? text : `words ${call(`${PAGE}#/new`)} here`);
    }
  });

  test("a section's draft reads its page's calls the same way", () => {
    const title = `Draft of '${PAGE}#/one'`;
    draft({ "draft.of": `${PAGE}#/one`, "draft.title": `${PAGE}#/one`, text: call(`${PAGE}#/one/deep`) }, title);
    const b = box(title);
    expect(b.shows()).toBe(call("#/one/deep"));
    b.type(`${call("#/one/deep")}!`);
    expect(held(title)).toBe(`${call(`${PAGE}#/one/deep`)}!`);
  });

  test("a keystroke that changes nothing in the draft writes nothing: this page's own address, typed whole", () => {
    draft({ text: call(`${PAGE}#/one`) });
    const b = box(), before = tw.wiki.getChangeCount(DRAFT);
    b.type(call(`${PAGE}#/one`));
    expect(tw.wiki.getChangeCount(DRAFT)).toBe(before);
  });

  test("a new title typed key by key moves the draft's own calls, and the box reads the same throughout", async () => {
    draft({ text: `${call(`${PAGE}#/one`)} ${call(`${OTHER}#/one`)}` });
    const b = box(), shown = b.shows();
    // The hand empties the title and types another; every half-typed title passes through the draft.
    for (let n = 0; n <= MOVED.length; n++) { await retitle(MOVED.slice(0, n)); expect(b.shows()).toBe(shown); }
    expect(held()).toBe(`${call(`${MOVED}#/one`)} ${call(`${OTHER}#/one`)}`);
    b.type(`${shown} ${call("#/two")}`);
    expect(held()).toBe(`${call(`${MOVED}#/one`)} ${call(`${OTHER}#/one`)} ${call(`${MOVED}#/two`)}`);
    // A title no call can name leaves the calls at the last page that could.
    await retitle("A plain title");
    expect(held()).toContain(call(`${MOVED}#/two`));
  });

  test("a draft that opens under a plain title takes whole calls once a `lar:` title arrives", async () => {
    draft({ "draft.of": "New Tiddler", "draft.title": "New Tiddler", text: call("#/one") });
    const b = box();
    expect(b.shows()).toBe(call("#/one"));
    await retitle(PAGE);
    expect([b.shows(), held()]).toEqual([call("#/one"), call(`${PAGE}#/one`)]);
  });

  test("a box that left the page hears nothing more", async () => {
    draft({ text: call(`${PAGE}#/one`) });
    const b = box();
    b.root.destroy();
    await retitle(MOVED);
    expect(held()).toBe(call(`${PAGE}#/one`));
  });

  test("CONTROL: another type keeps the core's own box, and another field shows what it holds", () => {
    draft({ type: "text/vnd.tiddlywiki", text: "plain" });
    expect(box().kind).toBe("text");
    draft({ note: call(`${PAGE}#/one`) });
    const field = find(paint(`<$edit-lar-text tiddler="${DRAFT}" field="note"/>`), (w) => w.engine !== undefined);
    expect(field.getEditInfo().value).toBe(call(`${PAGE}#/one`));
  });

  describe("the preview", () => {
    const preview = (title = DRAFT): any => paint(`<$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/EditTemplate/body/preview/output"/></$tiddler>`);
    const html = (root: any): string => String(root.html.innerHTML);

    test("a call to a standing section links to it and draws its words; a call to none offers to create it", () => {
      e.setTiddler({ title: `${PAGE}#/one`, type: CARRIER, text: `The first section. ${call(`${PAGE}#/one/deep`)}` });
      draft({ text: `! Words\n\n${call(`${PAGE}#/one`)}\n\n${call(`${PAGE}#/costs`)}` });
      const root = preview(), drawn = html(root);
      expect(find(root, (w) => w.to === `${PAGE}#/one`)).not.toBeNull();
      expect(drawn).toContain("The first section.");
      expect([...drawn.matchAll(/<section[^>]*data-slot-state="unresolved"[^>]*>/g)].map((m) => /data-uri="([^"]*)"/.exec(m[0])?.[1])).toEqual([`${PAGE}#/one/deep`, `${PAGE}#/costs`]);
      expect(drawn).toContain("Create #/costs");
    });

    test("a section draft's preview reads its calls against the page, never the draft's own title", () => {
      const title = `Draft of '${PAGE}#/one'`;
      draft({ "draft.of": `${PAGE}#/one`, "draft.title": `${PAGE}#/one`, text: call(`${PAGE}#/one/edges`) }, title);
      const drawn = html(preview(title));
      expect(drawn).toContain(`data-uri="${PAGE}#/one/edges"`);
      expect(drawn).not.toMatch(/#\/one'|&#39;/);
      expect(drawn).not.toContain("Draft of");
    });

    test("the press asks the navigator for a draft of the section, a carrier like its page", () => {
      draft({ text: call(`${PAGE}#/costs`) });
      const root = preview(), asked: any[] = [];
      root.addEventListener("tm-new-tiddler", (event: any) => { asked.push(event.paramObject); return false; });
      const button = find(root, (w) => w.parseTreeNode?.type === "button" && /lar-ahu-create/.test(w.getAttribute("class", "")));
      button.invokeActionString(button.getAttribute("actions"), button, null);
      expect(asked).toEqual([{ title: `${PAGE}#/costs`, type: CARRIER }]);
    });

    test("CONTROL: outside a preview the section keeps the page's own frame, its words and its mark", () => {
      e.setTiddler({ title: `${PAGE}#/one`, type: CARRIER, text: "The first section." });
      for (const spelled of [`${PAGE}#/one`, "#/one"]) {
        const page = html(paint(`<$tiddler tiddler="${PAGE}">\n\n${call(spelled)}\n\n</$tiddler>`));
        expect(page).toContain("The first section.");
        expect(page).toMatch(/data-slot-state="filled"/);
      }
      const drawn = html(paint(`<$tiddler tiddler="${PAGE}">\n\n${call(`${PAGE}#/costs`)}\n\n</$tiddler>`));
      expect(drawn).toMatch(/data-slot-state="unresolved"/);
      expect(drawn).not.toContain("Create #/costs");
    });
  });
});
