/** A DRAFT WHOSE PAGE TOOK ANOTHER NAME says so in its editor, and one press points it at the page. */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { rig } from "./door-rig.js";
import { forwarderAt } from "../src/relink-caught.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const NOTE = readFileSync(new URL("../tiddlers-lararium/draft-page-moved.tid", import.meta.url), "utf8").split("\n\n").slice(1).join("\n\n");
const OLD = "lar:///a.b.c/old", NEW = "lar:///a.b.c/new", DRAFT = `Draft of '${OLD}'`;

describe.skipIf(wikiSkip)(`the note over a draft whose page moved${skipNote}`, () => {
  async function stand(draftTitle: string, former: Record<string, unknown>) {
    const tw = (await rig()).wiki as any;
    tw.addTiddler(former);
    tw.addTiddler({ title: NEW, text: "The page." });
    tw.addTiddler({ title: DRAFT, text: "Half typed.", "draft.of": OLD, "draft.title": draftTitle });
    const says = (): string => String(tw.renderText("text/plain", "text/vnd.tiddlywiki", NOTE, { variables: { currentTiddler: DRAFT } })).replace(/\s+/g, " ").trim();
    const press = (): void => {
      const root = tw.makeWidget(tw.parseText("text/vnd.tiddlywiki", NOTE), { variables: { currentTiddler: DRAFT } });
      root.render(root.document.createElement("div"), null);
      const find = (widget: any): any => widget.parseTreeNode?.type === "button" ? widget : (widget.children ?? []).map(find).find(Boolean);
      const button = find(root);
      button.invokeActions(button, {});
    };
    const at = (): unknown[] => { const f = tw.getTiddler(DRAFT).fields; return [f["draft.of"], f["draft.title"], f.text]; };
    return { says, press, at };
  }

  test.each([["the name the page had", OLD, NEW], ["a title of the person's own", "lar:///a.b.c/mine", "lar:///a.b.c/mine"]])("a press follows the page, for a draft that saves under %s", async (_name, typed, keeps) => {
    const d = await stand(typed, forwarderAt(OLD, NEW));
    expect(d.says()).toMatch(/^This page now stands at .*new.*Follow the page$/);
    d.press();
    expect(d.at()).toEqual([NEW, keeps, "Half typed."]);
    expect(d.says()).toBe("");
  });

  test("a page that never moved draws no note", async () => {
    expect((await stand(OLD, { title: OLD, text: "The page." })).says()).toBe("");
  });
});
