/**
 * THE LANDING OFFERS A FIRST FACE. A browser that holds no face opens on the welcome page, and that page carries the Face tab's own
 * form and the way to the Join tab. A page still waiting for its reading draws neither, so a person who holds a face never sees them.
 */
import { beforeEach, describe, expect, test } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const WELCOME = "lar:///ha.ka.ba/lares/docs/welcome";
const JOIN = "lar:///ha.ka.ba/lararium/tw5/ui/page-join";
const READING = { title: "$:/temp/lares/faces/reading", known: "yes", drawn: "here", text: "" };

describe.skipIf(wikiSkip)(`the landing${skipNote}`, () => {
  let e: TW5Engine;
  const draw = (): string => {
    e.setTiddler({ title: "$:/temp/test/landing", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}<$transclude $tiddler="${WELCOME}" $mode="block"/>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/landing");
  };
  beforeEach(async () => { e = await bootTestWiki(); });

  test("a browser that holds no face reads how to make one, how a kept card returns, and where to join", () => {
    e.setTiddler(READING);
    const html = draw();
    expect(html).toContain("Make a face with this name</button>");
    expect(html).toMatch(/I already have a face card/);
    expect(html).toContain(encodeURIComponent(JOIN));
    expect(html.indexOf("Make a face with this name")).toBeLessThan(html.indexOf("Welcome to the Lararium"));
  });

  test("a page with no reading yet, and a browser that holds a face, draw the welcome alone", () => {
    const waits = draw();
    e.setTiddler(READING);
    e.setTiddler({ title: "$:/temp/lares/faces/face/h0", short: "face h0", ordinal: "0", here: "yes", stands: "lit", text: "" });
    for (const html of [waits, draw()]) {
      expect(html).toContain("Welcome to the Lararium");
      expect(html).not.toContain("<button");
      expect(html).not.toContain("lar-first-door");
    }
  });
});
