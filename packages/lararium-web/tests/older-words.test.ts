/** What an older page left in this browser lands as drafts, over a real TiddlyWiki: no entry leaves before its draft rests, and none leaves unsaid. */
import { createRequire } from "node:module";
import { expect, test } from "vitest";
import { addressIn } from "@lararium/tw5/page";
import { landOlderWords, wordsWaiting } from "../src/page/older-words.js";

async function rig(entries: Record<string, unknown>, over: { here?: string; face?: string | null; rests?: boolean; living?: string[] } = {}) {
  const tw = createRequire(import.meta.url)("tiddlywiki").TiddlyWiki();
  tw.boot.argv = ["--version"]; tw.boot.suppressBoot = true; tw.boot.boot?.(() => {});
  const held = new Map(Object.entries(entries).map(([key, value]) => [key, typeof value === "string" ? value : JSON.stringify(value)]));
  const local = { get length() { return held.size; }, key: (i: number) => [...held.keys()][i] ?? null, getItem: (key: string) => held.get(key) ?? null, removeItem: (key: string) => { held.delete(key); } };
  const said: string[] = [], state = { rests: over.rests ?? true };
  const land = (): Promise<void> => landOlderWords({ tw, here: over.here ?? "daemon", shared: "herm", face: over.face === undefined ? "face-a" : over.face, address: addressIn,
    rested: async (titles) => state.rests && titles.every((title) => tw.wiki.tiddlerExists(title)), say: (words) => { said.push(words); } },
  { local: () => local, mine: async () => "mine", locks: { request: async (_name, act) => act(), query: async () => ({ held: ["mine", ...(over.living ?? [])].map((tab) => ({ name: `lares:unsent-tab:${tab}` })) }) } });
  const drafts = (): Record<string, string>[] => (tw.wiki.filterTiddlers("[all[tiddlers]has[draft.of]]") as string[]).map((title) => tw.wiki.getTiddler(title).getFieldStrings());
  return { tw, held, said, state, land, drafts, local };
}

test("an entry lands as a draft of its page, the notice links it, and it leaves only once the draft rests; a second load makes no second draft", async () => {
  const key = "lares:unsent:mine:@face-a:daemon:Note: one";
  const r = await rig({ [key]: { title: "Note: one", fields: { title: "Note: one", text: "words", tags: "a [[b c]]" } } }, { rests: false });
  await r.land();
  expect(r.drafts()).toEqual([expect.objectContaining({ "draft.of": "Note: one", "draft.title": "Note: one", text: "words", tags: "a [[b c]]" })]);
  expect(r.held.has(key)).toBe(true);
  expect(r.said[0]).toContain("a change it never sent");
  r.state.rests = true;
  await r.land();
  expect(r.drafts()).toHaveLength(1);
  expect(r.held.size).toBe(0);
});

test("a change for another wiki drafts its address; words the wiki holds already leave with no draft", async () => {
  const r = await rig({ "lares:unsent:ended:@face-a:library:Left": { fields: { text: "for the library" } }, "lares:unsent:ended:@face-a:daemon:Landed": { fields: { text: "here" }, refused: "receipt-refused" } });
  r.tw.wiki.addTiddler(new r.tw.Tiddler({ title: "Landed", text: "here" }));
  await r.land();
  expect(r.drafts().map((draft) => draft["draft.of"])).toEqual(["lar://library/#Left"]);
  expect(r.held.size).toBe(0);
});

test("a delete and an entry whose words never fit get named before they leave", async () => {
  const r = await rig({ "lares:unsent:mine:@face-a:daemon:Gone": { fields: {}, tombstone: true }, "lares:unsent:mine:@face-a:daemon:Big \"one\"": { fields: {}, refused: "x", lost: 9 } });
  await r.land();
  expect(r.drafts()).toEqual([]);
  const node = r.tw.wiki.renderText("text/plain", "text/vnd.tiddlywiki", r.said[0]!);
  expect(node).toContain("Gone (a delete)");
  expect(node).toContain('Big "one" (its words did not fit in this browser)');
  expect(r.held.size).toBe(0);
});

test("another face's entry, a living tab's, an unreadable one, and a face's own words on the shared herm all stay", async () => {
  const entries = { "lares:unsent:ended:@face-b:daemon:Theirs": { fields: { text: "b" } }, "lares:unsent:alive:@face-a:daemon:Sending": { fields: { text: "a" } }, "lares:unsent:ended:@face-a:daemon:Torn": "{", "lares:unsent-face:face-b": "1", "lares:unsent:ended:herm:Bare": { fields: { text: "no face" } } };
  const r = await rig(entries, { living: ["alive"] });
  await r.land();
  expect([r.drafts(), r.said, r.held.size]).toEqual([[], [], 5]);
  expect(wordsWaiting("face-a", () => r.local)).toEqual([{ h: 1, n: 1 }, { h: null, n: 1 }]);
  const herm = await rig({ "lares:unsent:ended:@face-a:daemon:Private": { fields: { text: "mine alone" } } }, { here: "herm" });
  await herm.land();
  expect([herm.drafts(), herm.held.size]).toEqual([[], 1]);
});
