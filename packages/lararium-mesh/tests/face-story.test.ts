/**
 * face-story — the FACE layout's story rides the face's CRDT across every vessel, a browser glass and a node page alike.
 *
 * An open on one vessel stands open on the other; two vessels that move the story at once, each writing at its base, merge
 * member by member (the story's `list` rests in the MEMBERS form TW5's `list` field module declares, `field-form.ts`): every
 * open and every close lands, a member both opened reads once, and no parallel draft surfaces for it. A save inside the
 * debounce window, at the older base, keeps the remote open. CONTROL: a register field's concurrent values still surface as
 * parallel drafts, and so does a base-less save's (one step down the gradient).
 */
import { describe, test, expect } from "vitest";
import { type DocHandle } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";
import type { ParallelDraftsChange } from "../src/parallel-drafts.js";
import { FACE_HISTORY_TITLE, FACE_STORY_TITLE } from "../src/face-story.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const browser: ChangeOrigin = { kind: "tw-local", instanceId: "browser-glass" };
const node: ChangeOrigin = { kind: "lares-verb", requestId: "node-page" };

/** One face's personal layer as two vessels hold it: a browser glass and a node vessel's page. */
async function twoVessels(): Promise<{ glass: AutomergeDocStore; page: AutomergeDocStore; hg: DocHandle<LarDoc>; hp: DocHandle<LarDoc> }> {
  const repo = openRepo({ backend: new MemoryBackend() });
  const hg = await repo.create<LarDoc>(emptyLarDoc());
  const hp = await repo.clone(hg);
  return { glass: new AutomergeDocStore(hg, "personal"), page: new AutomergeDocStore(hp, "personal"), hg, hp };
}

/** A write at the heads its vessel holds now: the base an island's save names once it has landed the title. */
const at = (store: AutomergeDocStore): { base: readonly string[] } => ({ base: store.headsNow()! });

describe("the face story's titles", () => {
  test("the face story and history keep their spellings", () => {
    expect(FACE_STORY_TITLE).toBe("$:/lares/story/face");
    expect(FACE_HISTORY_TITLE).toBe("$:/lares/history/face");
  });
});

describe("a browser glass and a node page share the face story", () => {
  test("a Lares's write on the node page stands open on the glass, and the glass's open stands on the page", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await page.put({ tiddler: { title: FACE_STORY_TITLE, list: ["Written By A Lares", "HelloThere"] } }, node);
    hg.merge(hp);
    expect((await glass.get(FACE_STORY_TITLE))!.tiddler["list"]).toEqual(["Written By A Lares", "HelloThere"]);
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: ["Opened On The Glass", "Written By A Lares", "HelloThere"] } }, browser);
    hp.merge(hg);
    expect((await page.get(FACE_STORY_TITLE))!.tiddler["list"]).toEqual(["Opened On The Glass", "Written By A Lares", "HelloThere"]);
  });

  test("RED: concurrent opens on two vessels both stand, each member once, and surface no parallel draft (members grain)", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    const heard: ParallelDraftsChange[] = [];
    glass.onParallelDrafts((change) => { heard.push(change); });
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: ["HelloThere"] } }, browser);
    hp.merge(hg);
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: ["Alpha", "Both", "HelloThere"] } }, browser, at(glass));
    await page.put({ tiddler: { title: FACE_STORY_TITLE, list: ["Gamma", "Both", "HelloThere", "Delta"] } }, node, at(page));
    hg.merge(hp);
    hp.merge(hg);
    const live = (await glass.get(FACE_STORY_TITLE))!.tiddler["list"] as string[];
    expect([...live].sort()).toEqual(["Alpha", "Both", "Delta", "Gamma", "HelloThere"]);   // every open stands; "Both" once
    expect(live.indexOf("HelloThere")).toBeGreaterThan(live.indexOf("Alpha"));
    expect(live.indexOf("HelloThere")).toBeGreaterThan(live.indexOf("Gamma"));
    expect(live.indexOf("Delta")).toBeGreaterThan(live.indexOf("HelloThere"));
    expect((await page.get(FACE_STORY_TITLE))!.tiddler["list"]).toEqual(live);
    expect(glass.parallelDrafts(FACE_STORY_TITLE)).toEqual([]);
    expect(heard.filter((c) => c.title === FACE_STORY_TITLE)).toEqual([]);
  });

  test("RED: TW5's list string (the form the island and the doors send) merges as members too", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: "HelloThere" } }, browser);
    hp.merge(hg);
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: "[[Note 03]] HelloThere" } }, browser, at(glass));
    await page.put({ tiddler: { title: FACE_STORY_TITLE, list: "HelloThere Handover" } }, node, at(page));
    hg.merge(hp);
    hp.merge(hg);
    expect((await glass.get(FACE_STORY_TITLE))!.tiddler["list"]).toEqual(["Note 03", "HelloThere", "Handover"]);
    expect((await page.get(FACE_STORY_TITLE))!.tiddler["list"]).toEqual(["Note 03", "HelloThere", "Handover"]);
  });

  test("RED: a close on one vessel and an open on the other both land", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: ["Keep", "Close"] } }, browser);
    hp.merge(hg);
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: ["Keep"] } }, browser, at(glass));
    await page.put({ tiddler: { title: FACE_STORY_TITLE, list: ["Opened", "Keep", "Close"] } }, node, at(page));
    hg.merge(hp);
    expect((await glass.get(FACE_STORY_TITLE))!.tiddler["list"]).toEqual(["Opened", "Keep"]);
  });

  test("RED: a save inside the debounce window, at the older base, keeps the open the page made meanwhile", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: ["HelloThere"] } }, browser);
    hp.merge(hg);
    const seen = glass.headsNow()!;                                   // the river the glass's VM still holds
    await page.put({ tiddler: { title: FACE_STORY_TITLE, list: ["From The Page", "HelloThere"] } }, node, at(page));
    hg.merge(hp);                                                     // the page's open reaches the glass's store, not its VM
    await glass.put({ tiddler: { title: FACE_STORY_TITLE, list: ["From The Glass", "HelloThere"] } }, browser, { base: seen });
    hp.merge(hg);
    const live = (await glass.get(FACE_STORY_TITLE))!.tiddler["list"] as string[];
    expect([...live].sort()).toEqual(["From The Glass", "From The Page", "HelloThere"]);
    expect((await page.get(FACE_STORY_TITLE))!.tiddler["list"]).toEqual(live);
    expect(glass.parallelDrafts(FACE_STORY_TITLE)).toEqual([]);
  });

  test("CONTROL: a register field's concurrent values still surface as parallel drafts", async () => {
    const { glass, page, hg, hp } = await twoVessels();
    await glass.put({ tiddler: { title: "Shelf", caption: "One" } }, browser);
    hp.merge(hg);
    await glass.put({ tiddler: { title: "Shelf", caption: "Two" } }, browser, at(glass));
    await page.put({ tiddler: { title: "Shelf", caption: "Three" } }, node, at(page));
    hg.merge(hp);
    expect(glass.parallelDrafts("Shelf").length).toBeGreaterThan(0);
  });
});
