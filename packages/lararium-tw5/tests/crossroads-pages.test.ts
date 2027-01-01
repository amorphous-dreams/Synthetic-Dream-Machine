/** THE CROSSROADS SHOWS WHAT PEOPLE CLAIM, AND A FACE TENDS ITS OWN. Two may claim one word and both show; the board ranks neither. */
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { paintClaims, paintNameSaid, type BoardWaits } from "../src/claims-board-cap.js";
import { CLAIMS_TITLE, FACE_NAMES_TITLE } from "../src/record-port-projection.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const UI = "lar:///ha.ka.ba/lararium/tw5/ui/", WELCOME = "lar:///ha.ka.ba/lares/docs/welcome", CALL = "$:/temp/lares/face/name-call", TYPED = "$:/temp/lares/face/name-typed";
const ANA = `handle-${"a".repeat(40)}7f3a11`, BEN = `handle-${"b".repeat(40)}c21e22`;

describe.skipIf(!!wikiSkip)(`the crossroads pages${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki(); });
  beforeEach(() => { for (const title of e.wiki.filterTiddlers(`[all[tiddlers]prefix[${CLAIMS_TITLE}]] [all[tiddlers]prefix[${FACE_NAMES_TITLE}]] [all[tiddlers]prefix[lar:///lararium.local.vm/verb/]] [[${CALL}]] [[${TYPED}]]`)) e.wiki.deleteTiddler(title); });

  const draw = (title: string) => {
    const tw = e.$tw as any, root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", `${GLOBAL_IMPORT}<$transclude $tiddler="${title}" $mode="block"/>`), { document: tw.fakeDocument });
    const host = tw.fakeDocument.createElement("div");
    root.render(host, null);
    const all = (widget: any): any[] => [widget, ...(widget.children ?? []).flatMap(all)];
    const buttons = all(root).filter((widget) => widget.parseTreeNode?.type === "button");
    const label = (button: any): string => String(button.domNodes[0].textContent).trim();
    return {
      words: String(host.textContent).replace(/\s+/g, " "), labels: buttons.map(label),
      press: (word: string): void => { const found = buttons.find((one) => label(one) === word); expect(found, word).toBeTruthy(); if (found.actions) found.invokeActionString(found.actions, found, {}); found.invokeActions(found, {}); },
    };
  };
  const board = (claims: readonly object[], heard: "heard" | "unheard" = "heard", waits?: BoardWaits): void => { paintClaims(e, heard, claims as never, CLAIMS_TITLE, waits); };
  const mine = (claims: readonly object[], heard: "heard" | "unheard" = "heard"): void => { paintClaims(e, heard, claims as never, FACE_NAMES_TITLE); };
  const asked = (): Record<string, unknown> => { const { word, params } = (e.wiki.getTiddler(CALL)?.fields ?? {}) as Record<string, unknown>; return { word, params: JSON.parse(String(params ?? "{}")) }; };

  test("two people who claim one word both show, and a reader tells them apart by the id", () => {
    board([{ nym: ANA, word: "kiln", stands: "stands" }, { nym: BEN, word: "kiln", stands: "stands" }]);
    const { words, labels } = draw(`${UI}crossroads-board`);
    expect(words.match(/kiln/g), "one heading for the word").toHaveLength(1);
    expect(words).toContain("…7f3a11"); expect(words).toContain("…c21e22");
    expect(words).toContain("More than one person claims this word");
    expect(labels, "the board grants nothing, so it holds no button").toEqual([]);
  });

  test("a claim taken down and a name ended each say so, and only a standing pair draws the notice", () => {
    board([{ nym: ANA, lastWord: "kiln", stands: "burned" }, { nym: BEN, word: "kiln", stands: "stands" }]);
    expect(draw(`${UI}crossroads-board`).words).toContain("ended by the one who held it");
    expect(draw(`${UI}crossroads-board`).words).not.toContain("More than one person");
  });

  test("a board that has not arrived never reads as an empty one", () => {
    board([], "unheard", "nexus");
    expect(draw(`${UI}crossroads-board`).words).toMatch(/hasn't arrived here yet.*which Nexus/);
    board([]);
    expect(draw(`${UI}crossroads-board`).words).toContain("No claim has reached this house yet.");
  });

  test("the crossroads opens on its board, and another wiki on its welcome", () => {
    expect(draw(WELCOME).words).toContain("Welcome to the Lararium");
    board([{ nym: ANA, word: "kiln", stands: "stands" }]);
    expect(draw(WELCOME).words).toMatch(/Words people claim.*kiln/); expect(draw(WELCOME).words).not.toContain("Welcome to the Lararium");
  });

  test("a face claims a word, takes it down and puts it back, each by its card's address", () => {
    mine([]);
    e.setTiddler({ title: TYPED, text: " kiln " });
    draw(`${UI}my-public-names`).press("Claim this word");
    expect(asked()).toEqual({ word: "lar:///face.handle.publishes", params: { glamour: "kiln" } });
    mine([{ nym: ANA, word: "kiln", stands: "stands" }]);
    expect(draw(`${UI}my-public-names`).labels).toContain("Rename");
    expect(e.wiki.getTiddlerText(TYPED), "the board moving leaves a word somebody types").toBe(" kiln ");
    draw(`${UI}my-public-names`).press("Take my claim down");
    expect(asked()).toEqual({ word: "lar:///face.claim.rests", params: { nym: ANA, word: "kiln" } });
    mine([{ nym: ANA, lastWord: "kiln", stands: "down" }]);
    draw(`${UI}my-public-names`).press("Put it back");
    expect(asked()).toEqual({ word: "lar:///face.claim.returns", params: { nym: ANA, word: "kiln" } });
  });

  test("ending a name stays a hand act, and an ended name offers no button of its own", () => {
    mine([{ nym: ANA, word: "kiln", stands: "stands" }]);
    draw(`${UI}my-public-names`).press("End this name for good");
    expect(e.wiki.getTiddler("lar:///lararium.local.vm/verb/face-burn")!.fields).toMatchObject({ verb: "face-burn", "lares-dispatch": "1", "arg-nym": ANA, "arg-word": "kiln" });
    mine([{ nym: ANA, lastWord: "kiln", stands: "burned" }]);
    expect(draw(`${UI}my-public-names`).labels).toEqual(["Claim this word"]);
  });

  test("what an act came to shows once, in its own words", () => {
    mine([{ nym: ANA, word: "kiln", stands: "stands" }]);
    paintNameSaid(e, { verb: "face-take-down", band: "refused", text: "the board never heard of it" });
    e.setTiddler({ title: CALL, band: "void", refused: "store-refused", text: "the board never heard of it" });
    expect(draw(`${UI}my-public-names`).words.match(/never heard of it/g)).toHaveLength(1);
  });
});
