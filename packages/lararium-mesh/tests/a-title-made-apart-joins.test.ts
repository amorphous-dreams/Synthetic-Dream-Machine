/**
 * ONE TITLE TWO DEVICES EACH MADE BECOMES ONE TIDDLER wherever one tiddler can hold what both said (lar:///ha.ka.ba/kina/a-json-clash-loses-a-value).
 */
import { describe, expect, test } from "vitest";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { draftsOffLive } from "../src/parallel-drafts.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const hand = { kind: "tw-local", instanceId: "hand" } as const;
type Words = Record<string, unknown>;

async function apart(ours: Words, theirs: Words) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const h1 = await repo.create<LarDoc>(emptyLarDoc()), h2 = await repo.clone(h1);
  const one = new AutomergeDocStore(h1, "working"), two = new AutomergeDocStore(h2, "working");
  const say = (store: AutomergeDocStore, words: Words) => store.put({ tiddler: { ...words, title: "T" } } as never, hand, { base: store.headsNow()! });
  const meet = (): void => { for (let pass = 0; pass < 3; pass++) { h1.merge(h2); h2.merge(h1); } };
  const read = async () => {
    const [a, b] = await Promise.all([one, two].map(async (store) => {
      const { title: _t, ...words } = (await store.get("T"))!.tiddler as Words;
      return { words: { ...words, ...(Array.isArray(words["tags"]) ? { tags: [...words["tags"]].sort() } : {}) }, drafts: draftsOffLive(store.parallelDrafts("T")).map(({ tiddler }) => tiddler.text) };
    }));
    expect(b, "both devices read alike").toEqual(a);
    return a!;
  };
  await say(one, ours); await say(two, theirs); meet();
  return { one, two, say, meet, read, heads: () => one.headsNow() };
}

describe("a title made on two devices apart", () => {
  test("RED: the same words under other dates and another hand raise no draft, and the meeting writes nothing", async () => {
    const rig = await apart({ text: "same", modified: "20261228010000000", modifier: "A" }, { text: "same", modified: "20261228020000000", modifier: "B" });
    expect(await rig.read()).toMatchObject({ words: { text: "same" }, drafts: [] });
    expect(rig.heads()).toHaveLength(2);
  });

  test("RED: a field each: both stand on one tiddler, and a further meeting moves nothing", async () => {
    const rig = await apart({ text: "same", color: "red" }, { text: "same", caption: "hi" });
    expect(await rig.read()).toEqual({ words: { text: "same", color: "red", caption: "hi" }, drafts: [] });
    const settled = rig.heads();
    rig.meet();
    expect(rig.heads()).toEqual(settled);
  });

  test("RED: a tag each: both stand", async () => {
    expect(await (await apart({ text: "same", tags: ["x", "ours"] }, { text: "same", tags: ["x", "theirs"] })).read()).toEqual({ words: { text: "same", tags: ["ours", "theirs", "x"] }, drafts: [] });
  });

  test("what a hand lets go afterwards stays gone: a joined field, a field both made, a joined tag", async () => {
    const rig = await apart({ text: "same", kind: "k", color: "red", tags: ["ours"] }, { text: "same", kind: "k", caption: "hi", tags: ["theirs"] });
    await rig.say(rig.one, { text: "same", tags: ["ours"] });
    rig.meet();
    await rig.say(rig.two, { text: "same, and more", tags: ["ours"] });
    rig.meet();
    expect(await rig.read()).toEqual({ words: { text: "same, and more", tags: ["ours"] }, drafts: [] });
  });

  test("the same words made twice, one edited before they meet: the edit stands or waits, never lost", async () => {
    for (const [ours, theirs] of [["same, edited", null], [null, "same, edited"]] as const) {
      const repo = openRepo({ backend: new MemoryBackend() });
      const h1 = await repo.create<LarDoc>(emptyLarDoc()), h2 = await repo.clone(h1);
      const one = new AutomergeDocStore(h1, "working"), two = new AutomergeDocStore(h2, "working");
      const say = (store: AutomergeDocStore, text: string) => store.put({ tiddler: { title: "T", text } }, hand, { base: store.headsNow()! });
      await say(one, "same"); await say(two, "same");
      await say(ours === null ? two : one, "same, edited");
      h1.merge(h2); h2.merge(h1);
      const seen = [(await one.get("T"))!.tiddler.text, ...one.parallelDrafts("T").map(({ tiddler }) => tiddler.text)];
      expect(seen).toContain("same, edited");
      expect((await two.get("T"))!.tiddler.text).toBe(seen[0]);
    }
  });

  test("CONTROL: a field both say two ways parts: one stands, the other waits whole, and what one alone says joins", async () => {
    const { words, drafts } = await (await apart({ text: "ours", color: "red" }, { text: "theirs", caption: "hi" })).read();
    expect(words).toMatchObject({ color: "red", caption: "hi" });
    expect([words["text"], ...drafts].sort()).toEqual(["ours", "theirs"]);
  });
});
