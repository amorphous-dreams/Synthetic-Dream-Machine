/** A PAGE UNDER A PLAIN TITLE LANDS WHOLE: the shore cuts sections out of a `lar:` page alone, so no word of another page leaves in the cut. */
import { afterEach, describe, expect, test } from "vitest";
import { wikiSkip, skipNote } from "./test-wiki.js";
import { shore, stopShores } from "./wiki-shore-rig.js";

const OPEN = "<" + "<~ ahu slot=`", SHUT = "<" + "<~/ahu>>";
const section = (slot: string, words: string): string => `${OPEN}${slot}\`>>\n\n${words}\n\n${SHUT}`;
const PAGE = `Before.\n\n${section("#/a", "the first section's words")}\n\nBetween.\n\n${section("#/b", `outer words\n\n${section("#/b/in", "inner words")}`)}\n\nAfter.`;
const MEMETIC = "text/memetic-wikitext+tiddlywiki";
afterEach(stopShores);

describe.skipIf(wikiSkip)(`a plain page keeps its sections${skipNote}`, () => {
  test.each([
    ["a plain title", "Shopping List", "working", MEMETIC],
    ["a plain title of no memetic type", "Kept paste", "working", "text/vnd.tiddlywiki"],
    ["a section of a plain title", "Shopping List#/more", "working", MEMETIC],
    ["scratch", "$:/temp/t/paste", "temp", "text/vnd.tiddlywiki"],
    ["view state", "$:/state/folded/paste", "personal", "text/vnd.tiddlywiki"],
  ] as const)("%s reads back every word it was saved with", async (_name, title, layer, type) => {
    const s = await shore();
    s.type(title, { text: PAGE, type });
    await s.rest();
    expect(layer === "temp" ? (await s.temp.get(title))?.tiddler.text : s.held(layer, title)).toBe(PAGE);
    expect([s.says(title), s.sent(), s.alerts()]).toEqual([PAGE, [`${layer}: ${title}`], []]);
  });

  test("control: a `lar:` page lands cut, and each section as its own tiddler", async () => {
    const s = await shore(), title = "lar:///t/save/cut";
    s.type(title, { text: PAGE, type: MEMETIC });
    await s.rest();
    expect(s.held("working", title)).not.toContain("the first section's words");
    expect([s.held("working", `${title}#/a`), s.held("working", `${title}#/b/in`)]).toEqual(["the first section's words", "inner words"]);
  });

  test("a second save over sections already cut away keeps the new words whole", async () => {
    const title = "Shopping List", call = (slot: string): string => "<" + `<~ kahea ahu slot=\`${title}${slot}\`>>`;
    const s = await shore({ working: [{ title, text: `Before.\n\n${call("#/a")}`, type: MEMETIC }, { title: `${title}#/a`, text: "standing words", type: MEMETIC }] });
    s.type(title, { text: `Before, again.\n\n${call("#/a")}`, type: MEMETIC });
    await s.rest();
    expect([s.held("working", title), s.held("working", `${title}#/a`)]).toEqual([`Before, again.\n\n${call("#/a")}`, "standing words"]);
    s.type(title, { text: PAGE, type: MEMETIC });
    await s.rest();
    expect(s.held("working", title)).toBe(PAGE);
  });

  test("two sections of one name on a `lar:` page leave the page whole, so neither one's words go", async () => {
    const s = await shore(), title = "lar:///t/save/twice", text = `${section("#/a", "first words")}\n\n${section("#/a", "second words")}`;
    s.type(title, { text, type: MEMETIC });
    await s.rest();
    expect([s.held("working", title), s.sent(), s.alerts()]).toEqual([text, [`working: ${title}`], []]);
  });

  test("a draft saved over a plain page lands every section it holds", async () => {
    const title = "Shopping List", s = await shore({ working: [{ title, text: "milk", type: MEMETIC }] });
    const draft = await s.draftOf(title, PAGE);
    expect(s.held("working", draft) ?? s.held("draft", draft)).toBe(PAGE);
    s.save(draft);
    await s.rest();
    expect([s.held("working", title), s.says(title)]).toEqual([PAGE, PAGE]);
  });
});
