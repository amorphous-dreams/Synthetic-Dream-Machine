/**
 * page-wiki-links — the links module as the page's packed plugin carries it (`packPageWiki`), started over a small stand-in for
 * `$tw` whose `th-navigating` hook answers as `lar-navigate` does before any wiki stands beside the page. An address bar that names
 * another wiki hands the core that whole address, so the story draws it beside; a permalink taken inside a wiki beside the face
 * names that wiki.
 */
import { expect, test } from "vitest";
import { packPageWiki } from "../scripts/pack-page-wiki.mjs";

const packed = JSON.parse(packPageWiki().plugin.text) as { tiddlers: Record<string, { text: string }> };
type Event = { param?: string; tiddlerTitle?: string; widget?: { getVariable(name: string): string | undefined } };

function rig(hash: string, here = "daemon") {
  const listeners = new Map<string, (event: Event) => unknown>();
  const asked: string[] = [];
  const tw = {
    locationHash: hash,
    lares: { here },
    utils: { decodeURIComponentSafe: (text: string) => decodeURIComponent(text), getLocationHash: () => hash },
    hooks: { invokeHook: (_name: string, event: { navigateTo: string }) => {
      asked.push(event.navigateTo);
      const own = `lar://${here}/`;
      return { navigateTo: event.navigateTo.startsWith(own) ? `lar:///${event.navigateTo.slice(own.length)}` : event.navigateTo.startsWith("lar:///") ? event.navigateTo : "" };
    } },
    rootWidget: { addEventListener: (type: string, listener: (event: Event) => unknown) => { listeners.set(type, listener); } },
  };
  const exports: { startup?: () => void } = {};
  new Function("exports", "$tw", "window", packed.tiddlers["$:/plugins/lares/page/links.js"]!.text)(exports, tw, { lares: { here }, addEventListener: () => { /* no hash moves here */ } });
  exports.startup!();
  const permalink = (event: Event): string => { listeners.get("tm-permalink")!(event); return event.param!; };
  return { opens: () => decodeURIComponent(tw.locationHash.slice(1)), asked, permalink };
}

const AT_HERM = "lar://herm/ha.ka.ba/notes";

test("an address bar that names a wiki beside the face hands the core that whole address, raw or encoded", () => {
  for (const hash of [`#${AT_HERM}`, `#${encodeURIComponent(AT_HERM)}`]) {
    const r = rig(hash);
    expect(r.opens(), hash).toBe(AT_HERM);
    expect(r.asked, "no hook alerts that nothing walks there").toEqual([]);
  }
});

test("a page that knows no wiki word of its own hands the core a wiki-worded address whole", () => {
  expect(rig(`#${AT_HERM}`, "").opens()).toBe(AT_HERM);
});

test("CONTROL: an address of the page's own wiki folds to the title it holds, and a plain title stands as written", () => {
  expect(rig("#lar://daemon/ha.ka.ba/notes").opens()).toBe("lar:///ha.ka.ba/notes");
  expect(rig(`#${AT_HERM}`, "herm").opens()).toBe("lar:///ha.ka.ba/notes");
  expect(rig("#Room%204").opens()).toBe("Room 4");
});

test("a permalink names the wiki its frame draws from: the wiki beside inside its frame, the page's own elsewhere", () => {
  const r = rig("");
  const inside = { getVariable: (name: string) => name === "lar-wiki" ? "herm" : undefined }, outside = { getVariable: () => undefined };
  expect(r.permalink({ param: "lar:///ha.ka.ba/notes", widget: inside })).toBe(AT_HERM);
  expect(r.permalink({ param: "lar:///ha.ka.ba/notes", widget: outside })).toBe("lar://daemon/ha.ka.ba/notes");
  expect(r.permalink({ param: AT_HERM, widget: outside }), "a story entry titled by an address already names its wiki").toBe(AT_HERM);
});
