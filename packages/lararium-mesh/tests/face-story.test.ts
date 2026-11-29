/**
 * face-story — the FACE layout's story rides the face's CRDT across every vessel, a browser glass and a node page alike.
 *
 * An open on one vessel stands open on the other; two vessels that move the story at once merge by the house's last-writer-wins
 * per field over the one `list` field: the live river reads exactly one vessel's river, never an interleave, and no parallel
 * draft surfaces for it. CONTROL: an ordinary title's concurrent values still surface as parallel drafts.
 */
import { describe, test, expect } from "vitest";
import { Repo, type DocHandle } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";
import type { ParallelDraftsChange } from "../src/parallel-drafts.js";
import { FACE_HISTORY_TITLE, FACE_STORY_TITLE, mergesAsRegister } from "../src/face-story.js";

const browser: ChangeOrigin = { kind: "tw-local", instanceId: "browser-glass" };
const node: ChangeOrigin = { kind: "lares-verb", requestId: "node-page" };

/** One face's personal layer as two vessels hold it: a browser glass and a node vessel's page. */
function twoVessels(): { glass: AutomergeDocStore; page: AutomergeDocStore; hg: DocHandle<LarDoc>; hp: DocHandle<LarDoc> } {
  const repo = new Repo({ network: [] });
  const hg = repo.create<LarDoc>(emptyLarDoc());
  const hp = repo.clone(hg);
  return { glass: new AutomergeDocStore(hg, "personal"), page: new AutomergeDocStore(hp, "personal"), hg, hp };
}

describe("the face story's titles", () => {
  test("the face story and history merge as a quiet register; CONTROL: TW5's own story titles and neighbours do not", () => {
    expect(FACE_STORY_TITLE).toBe("$:/lares/story/face");
    expect(FACE_HISTORY_TITLE).toBe("$:/lares/history/face");
    expect(mergesAsRegister(FACE_STORY_TITLE)).toBe(true);
    expect(mergesAsRegister(FACE_HISTORY_TITLE)).toBe(true);
    for (const title of ["$:/StoryList", "$:/HistoryList", "$:/lares/story/faces", "HelloThere"]) expect(mergesAsRegister(title)).toBe(false);
  });
});

describe("a browser glass and a node page share the face story", () => {
  test("a Lares's write on the node page stands open on the glass, and the glass's open stands on the page", async () => {
    const { glass, page, hg, hp } = twoVessels();
    await page.put({ tiddler: { title: FACE_STORY_TITLE, list: ["Written By A Lares", "HelloThere"] } }, node);
    hg.merge(hp);
    expect((await glass.get(FACE_STORY_TITLE))!.tiddler["list"]).toEqual(["Written By A Lares", "HelloThere"]);
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: ["Opened On The Glass", "Written By A Lares", "HelloThere"] } }, browser);
    hp.merge(hg);
    expect((await page.get(FACE_STORY_TITLE))!.tiddler["list"]).toEqual(["Opened On The Glass", "Written By A Lares", "HelloThere"]);
  });

  test("concurrent moves leave exactly one vessel's river live, unmixed, and surface no parallel draft", async () => {
    const { glass, page, hg, hp } = twoVessels();
    const heard: ParallelDraftsChange[] = [];
    glass.onParallelDrafts((change) => { heard.push(change); });
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: ["HelloThere"] } }, browser);
    hp.merge(hg);
    const fromGlass = ["Alpha", "Beta", "HelloThere"];
    const fromPage = ["Gamma", "HelloThere", "Delta"];
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: fromGlass } }, browser);
    await page.put({ tiddler: { title: FACE_STORY_TITLE, list: fromPage } }, node);
    hg.merge(hp);
    hp.merge(hg);
    const live = (await glass.get(FACE_STORY_TITLE))!.tiddler["list"];
    expect([fromGlass, fromPage]).toContainEqual(live);
    expect((await page.get(FACE_STORY_TITLE))!.tiddler["list"]).toEqual(live);
    expect(glass.parallelDrafts(FACE_STORY_TITLE)).toEqual([]);
    expect(heard.filter((c) => c.title === FACE_STORY_TITLE)).toEqual([]);
  });

  test("CONTROL: an ordinary title's concurrent values still surface as parallel drafts", async () => {
    const { glass, page, hg, hp } = twoVessels();
    await glass.put({ tiddler: { title: "Shelf", list: ["One"] } }, browser);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "Shelf", list: ["Two"] } }, browser);
    await page.put({ tiddler: { title: "Shelf", list: ["Three"] } }, node);
    hg.merge(hp);
    expect(glass.parallelDrafts("Shelf").length).toBeGreaterThan(0);
  });
});
