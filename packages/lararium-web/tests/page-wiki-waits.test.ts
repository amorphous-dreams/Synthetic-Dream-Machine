/**
 * page-wiki-waits — the waits module as the page's packed plugin carries it (`packPageWiki`), started over a small stand-in for `$tw`: the vessel's wait board lands
 * as `$:/temp/lares/waits/<wait>` tiddlers, no alert rises over the page while one stands (the corner's quiet mark says it,
 * templates/hud/glyph), and `tm-lares-end-wait` asks the page's end door. (No walk holds a real standing wait; `e2e/house-adds` H5 walks the message to the vessel's own door.)
 */
import { expect, test } from "vitest";
import { packPageWiki } from "../scripts/pack-page-wiki.mjs";

const packed = JSON.parse(packPageWiki().plugin.text) as { tiddlers: Record<string, { text: string }> };

type Fields = Record<string, unknown>;
function rig() {
  const store = new Map<string, Fields>();
  const listeners = new Map<string, (event: Fields) => unknown>();
  let board: (event: Fields) => void = () => {};
  const ended: string[] = [];
  const tw = {
    Tiddler: class { fields: Fields; constructor(fields: Fields) { this.fields = fields; } },
    utils: { each: (list: unknown[], run: (item: never) => void) => { for (const item of list) run(item as never); } },
    wiki: {
      addTiddler: (tiddler: { fields: Fields }) => { store.set(String(tiddler.fields["title"]), tiddler.fields); },
      deleteTiddler: (title: string) => { store.delete(title); },
      tiddlerExists: (title: string) => store.has(title),
      filterTiddlers: () => [...store.keys()].filter((title) => title.startsWith("$:/temp/lares/waits/")),
    },
    rootWidget: { addEventListener: (type: string, listener: (event: Fields) => unknown) => { listeners.set(type, listener); } },
  };
  const window = { lares: {
    boot: { state: () => ({ waits: [] }), on: (listener: (event: Fields) => void) => { board = listener; } },
    endWait: (wait: string) => { ended.push(wait); return Promise.resolve('"released"'); },
  } };
  const exports: { startup?: () => void; name?: string } = {};
  new Function("exports", "$tw", "window", packed.tiddlers["$:/plugins/lares/page/waits.js"]!.text)(exports, tw, window);
  exports.startup!();
  return { store, listeners, ended, move: (waits: Fields[]) => board({ kind: "waits", waits }) };
}

test("the vessel's wait board lands as tiddlers, and no alert covers the page while a wait stands", () => {
  const r = rig();
  expect([...r.store.keys()]).toEqual([]);
  r.move([{ wait: "wiki/notes", waitsOn: "the notes wiki to arrive", blocker: null, ends: "the page goes on without it" },
    { wait: "store", waitsOn: "the store another tab holds", blocker: "another tab", ends: "this tab takes the store" }]);
  expect(r.store.get("$:/temp/lares/waits/wiki/notes")).toEqual({ title: "$:/temp/lares/waits/wiki/notes", wait: "wiki/notes", "waits-on": "the notes wiki to arrive", blocker: "", ends: "the page goes on without it" });
  expect(r.store.get("$:/temp/lares/waits/store")?.["blocker"]).toBe("another tab");
  expect(r.store.has("$:/temp/lares/alert/waits")).toBe(false);
  r.move([{ wait: "store", waitsOn: "the store another tab holds", blocker: "another tab", ends: "this tab takes the store" }]);
  expect(r.store.has("$:/temp/lares/waits/wiki/notes")).toBe(false);
  expect(r.store.has("$:/temp/lares/waits/store")).toBe(true);
  r.move([]);
  expect([...r.store.keys()]).toEqual([]);
});

test("tm-lares-end-wait asks the page's end door by the wait's name, and the answer lands as an alert", async () => {
  const r = rig();
  r.listeners.get("tm-lares-end-wait")!({ param: "wiki/notes" });
  await Promise.resolve(); await Promise.resolve();
  expect(r.ended).toEqual(["wiki/notes"]);
  expect(r.store.get("$:/temp/lares/alert/wait-ended/wiki/notes")?.["outcome"]).toBe("ended");
  // CONTROL: a message with no wait asks nothing.
  r.listeners.get("tm-lares-end-wait")!({});
  expect(r.ended).toEqual(["wiki/notes"]);
});
