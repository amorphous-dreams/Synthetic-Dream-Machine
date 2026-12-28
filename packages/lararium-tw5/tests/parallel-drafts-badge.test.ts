/**
 * A PAGE SAYS WHICH PART WAITS. A section rests as its own tiddler (`<page>#/<slot>`), so its waiting draft names the section in
 * `draft.of`; the page that shows the section says so beside its own waiting drafts.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

/** The badge as its source file says it. */
const BADGE = readFileSync(new URL("../tiddlers-lararium/parallel-drafts-badge.tid", import.meta.url), "utf8").split("\n\n").slice(1).join("\n\n");
const WHO = readFileSync(new URL("../tiddlers-lararium/who.tid", import.meta.url), "utf8").split("\n\n").slice(1).join("\n\n");
const PAGE = "lar:///t/story", ENTRY = `${PAGE}#/entry`, DEEP = `${PAGE}#/entry/inner`;

describe.skipIf(wikiSkip)(`the badge for a page's waiting sections${skipNote}`, () => {
  async function stand(drafts: Array<Record<string, string>>) {
    const tw = (await rig()).wiki as any;
    for (const fields of drafts) tw.addTiddler(fields);
    const draw = (type: string, title: string): string =>
      String(tw.renderText(type, "text/vnd.tiddlywiki", `${WHO}\n${BADGE}`, { variables: { currentTiddler: title } })).replace(/\s+/g, " ").trim();
    return { says: (title: string) => draw("text/plain", title), html: (title: string) => draw("text/html", title) };
  }
  const draft = (title: string, of: string, actor: string, more: Record<string, string> = {}) =>
    ({ title, text: "theirs", "draft.of": of, "draft.title": of, "lar-conflict-actor": actor, ...more });
  const OPEN_SECTION = "Open it to read it: the check mark there puts it in place of that section, and the cross throws it away.";
  const OPEN_PAGE = "Open it to read it: the check mark there puts it in place of this one, and the cross throws it away.";

  test("names each waiting section, links its draft and says why the house could not take it in", async () => {
    const b = await stand([
      draft("Draft B", ENTRY, "bob", { "lar-conflict-why": "the title inside names Another" }),
      draft("Draft C", ENTRY, "cat"),
      draft("Draft D", DEEP, "dee"),
    ]);
    expect(b.says(PAGE)).toBe(
      `Another version of this page's section /entry waits, from ⋔bob (the house could not take it in: the title inside names Another), ⋔cat. ${OPEN_SECTION}` +
      `Another version of this page's section /entry/inner waits, from ⋔dee. ${OPEN_SECTION}`);
    for (const title of ["Draft%20B", "Draft%20C", "Draft%20D"]) expect(b.html(PAGE)).toContain(`href="#${title}"`);
  });

  test("keeps the page's own waiting draft first, in today's words, and a section opened alone reads as a page does", async () => {
    const b = await stand([draft("Draft A", PAGE, "ann"), draft("Draft B", ENTRY, "bob")]);
    expect(b.says(PAGE)).toBe(
      `Another version of this page waits, from ⋔ann. ${OPEN_PAGE}Another version of this page's section /entry waits, from ⋔bob. ${OPEN_SECTION}`);
    expect(b.says(ENTRY)).toBe(`Another version of this page waits, from ⋔bob. ${OPEN_PAGE}`);
  });

  test("never takes another page whose title only starts with this one's, nor a draft with no other writer", async () => {
    const b = await stand([
      draft("Draft E", `${PAGE}book`, "eve"),
      draft("Draft F", `${PAGE}book#/entry`, "fay"),
      draft("Draft G", `${PAGE}#fragment`, "gil"),
      draft("Draft H", `${PAGE}/child#/entry`, "hal"),
      { title: "Draft I", "draft.of": ENTRY, "draft.title": ENTRY, text: "my own open edit" },
    ]);
    expect(b.says(PAGE)).toBe("");
  });
});
