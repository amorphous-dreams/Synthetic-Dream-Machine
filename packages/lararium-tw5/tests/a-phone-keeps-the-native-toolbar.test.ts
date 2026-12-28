/**
 * A PHONE KEEPS THE NATIVE TOOLBAR. The house may restyle any piece of TiddlyWiki's frame and hides none from a person who
 * knows where it rests (lar:///ha.ka.ba/memory/rulings/native-tw5-affordances-stand-as-the-floor). At a phone's width the
 * view toolbar's dial gives way to the strip of dots under the trail; every other toolbar child stays, a card's among them,
 * and a draft keeps its dial, since no strip stands in an edit frame.
 */
import { describe, test, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";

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

// Under 960 px the core pins its sidebar chevron over the story river's right edge, where a card's toolbar ends.
const dir = new URL("../tiddlers/", import.meta.url).pathname;
const bare = (name: string): string => readFileSync(`${dir}${name}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("the sidebar chevron and a card's toolbar, in the sheets", () => {
  test("under 960 px a card's toolbar reserves the chevron's room", () => {
    const narrow = [...sheet.matchAll(/@media \(max-width: 959px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map((m) => m[1]!).join("\n");
    expect(narrow).toMatch(/\.tc-tiddler-frame \.tc-titlebar > \.tc-tiddler-controls \{\s*padding-right:\s*30px;/);
  });

  test("under 960 px a draft's toolbar reserves the same room, and no element takes it twice", () => {
    const narrow = [...sheet.matchAll(/@media \(max-width: 959px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map((m) => m[1]!).join("\n");
    const rules = [...narrow.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /padding-right:\s*30px/.test(m[2]!));
    expect(rules.flatMap((m) => m[1]!.split(",").map((x) => x.trim()))).toContain(".tc-tiddler-edit-frame .tc-tiddler-controls.tc-titlebar");
    // A draft's head wears both classes on one span and nests under no title bar, so the view frame's child selector misses it.
    const head = readFileSync(`${dir}frame-draft-head.tid`, "utf8");
    expect(head.match(/class="[^"]*tc-titlebar[^"]*"/g)).toEqual(['class="tc-tiddler-controls tc-titlebar"']);
  });

  test("no frame sheet hides the core's sidebar buttons", () => {
    const sheets = readdirSync(dir).filter((name) => /^frame-.*style\.tid$/.test(name));
    expect(sheets.length).toBeGreaterThan(1);
    const hiding = sheets.flatMap((name) => [...bare(name).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selector, body]) => /\.tc-(hide|show)-sidebar-btn/.test(selector!) && /display:\s*none|visibility:\s*hidden|opacity:\s*0(?![.\d])/.test(body!))
      .map(() => name));
    expect(hiding).toEqual([]);
  });
});
