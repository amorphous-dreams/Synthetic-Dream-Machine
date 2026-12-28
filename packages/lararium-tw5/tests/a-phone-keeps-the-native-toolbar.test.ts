/**
 * A PHONE KEEPS THE NATIVE TOOLBAR. The house may restyle any piece of TiddlyWiki's frame and hides none from a person who
 * knows where it rests (lar:///ha.ka.ba/memory/rulings/native-tw5-affordances-stand-as-the-floor). At a phone's width the
 * view toolbar's dial gives way to the strip of dots under the trail; every other toolbar child stays, a card's among them,
 * and a draft keeps its dial, since no strip stands in an edit frame.
 */
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";

const sheet = readFileSync(new URL("../tiddlers/frame-grain-style.tid", import.meta.url).pathname, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const phone = [...sheet.matchAll(/@media \(max-width: 600px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map((m) => m[1]!).join("\n");
const hidden = [...phone.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /display:\s*none/.test(m[2]!)).flatMap((m) => m[1]!.split(",").map((x) => x.trim()));

describe("the frame at a phone's width", () => {
  test("the sheet holds a phone block, and it rests something", () => {
    expect(phone).not.toBe("");
    expect(hidden.length).toBeGreaterThan(0);
  });
  test("the one toolbar child that rests is the view frame's dial, which the strip of dots stands in for", () => {
    expect(hidden.filter((s) => s.includes(".tc-tiddler-controls"))).toEqual([".tc-tiddler-view-frame .tc-tiddler-controls .lar-dial"]);
  });
  test("no rule rests a toolbar whole, at any grain", () => {
    expect(hidden.filter((s) => /\.tc-tiddler-controls$/.test(s))).toEqual([]);
  });
});
