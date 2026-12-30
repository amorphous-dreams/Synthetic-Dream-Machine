/**
 * A DELETE OVER WORDS ITS HAND NEVER READ: the page leaves, and those words come back whole as one draft, whether or not a page shows
 * beneath (lar:///ha.ka.ba/kina/a-delete-covers-words-in-silence). A person who pressed hears it from one line that names the draft and
 * leaves with it.
 */
import { afterEach, describe, expect, test } from "vitest";
import { wikiSkip, skipNote } from "./test-wiki.js";
import { remote, shore, stopShores, type Shore } from "./wiki-shore-rig.js";
import { historyRig } from "./door-rig.js";
import { leftDraftAlertTitle } from "../src/left-draft.js";

const X = "lar:///t/unread/x";
const theirs = (text: string) => async (store: Shore["working"]): Promise<void> => { await store.put({ tiddler: { title: X, text } }, remote); };
/** TiddlyWiki's own delete button: the hook names the press, then the page goes. */
const press = (s: Shore, title = X): void => {
  const hooks = (s.engine.$tw as unknown as { hooks: { invokeHook(name: string, tiddler: unknown): unknown } }).hooks;
  hooks.invokeHook("th-deleting-tiddler", s.wiki.getTiddler(title)); s.wiki.deleteTiddler(title);
};
const drafts = (s: Shore): string[] => s.wiki.filterTiddlers(`[all[tiddlers]field:draft.of[${X}]]`);
afterEach(stopShores);

describe.skipIf(wikiSkip)(`a delete over unread words${skipNote}`, () => {
  test.each([["pressed by a person", true], ["made by house code", false]] as const)("%s: the page leaves, the words wait in one draft, and only a person's press gets a line", async (_who, pressed) => {
    for (const order of ["theirs stands unheard", "theirs comes after"]) {
      const s = await shore({ working: [{ title: X, text: "old" }] });
      const act = (): void => pressed ? press(s) : s.wiki.deleteTiddler(X);
      if (order === "theirs stands unheard") { s.hold(); await s.peer("working", theirs("newer")); act(); await s.rest(); await s.release(); }
      else await s.peer("working", theirs("newer"), async () => { act(); await s.rest(); });
      await s.rest();
      expect([order, s.says(X), s.held("working", X), s.kept(X)]).toEqual([order, null, null, ["newer"]]);
      const [draft] = drafts(s);
      expect(s.alerts()).toEqual(pressed ? [`left-draft/${draft}`] : []);
      if (pressed) {
        expect(s.fields(leftDraftAlertTitle(draft!))).toMatchObject({ "alert-kind": "delete-left-a-draft", "draft-title": draft, page: X });
        s.wiki.deleteTiddler(draft!); await s.rest();
        expect(s.alerts(), "the line leaves with its draft").toEqual([]);
      }
      await s.stop();
    }
  });

  test("a delete that read the words leaves no draft and no line", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    await s.peer("working", theirs("newer")); await s.rest();
    press(s); await s.rest();
    expect([s.says(X), s.held("working", X), s.kept(X), s.alerts()]).toEqual([null, null, [], []]);
  });
});

describe("the store names the draft ahead of the delete", () => {
  test("a move of stamps alone reads as no edit; a page made anew since stays, and the answer says so", async () => {
    const h = await historyRig(), base = String((await h.put({ title: X, text: "read", create: true }))["base"]);
    await h.put({ title: X, fields: { modified: "20260101000000000", modifier: "somebody" } });
    const gone = await h.del({ title: X, base });
    expect([gone["decision"], gone["covered"]]).toEqual(["removed", undefined]);
    await h.put({ title: X, text: "made anew", create: true });
    expect(await h.del({ title: X, base })).toMatchObject({ decision: "absent", tombstoned: [], retracted: [], note: expect.stringContaining("made another of that name") });
    expect(await h.held(X)).toEqual({ text: "made anew", deleted: false });
  });

  test("the answer names the very draft the store raises", async () => {
    const h = await historyRig(), raised: string[] = [];
    h.store.onParallelDrafts(({ drafts }) => { raised.push(...drafts.map((draft) => String(draft.tiddler.title))); });
    const base = String((await h.put({ title: X, text: "read", create: true }))["base"]);
    await h.put({ title: X, text: "newer" });
    const gone = await h.del({ title: X, base });
    expect([...new Set(raised)]).toEqual([(gone["covered"] as { draftTitle: string }).draftTitle]);
  });
});
