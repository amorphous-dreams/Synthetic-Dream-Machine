/**
 * page-wiki-devices: the Devices pane (`page-devices.tid`) in a real TiddlyWiki, over the tiddlers the vessel paints (`devices-panel`).
 *
 *   DP1 RED  the pane draws each device that holds a seat, this browser first; this browser alone offers no "I lost this one".
 *   DP2 RED  a name given elsewhere and a seat ended elsewhere redraw it, and a refused name says why beside that device alone.
 *   DP3 RED  a named device keeps its field folded; Rename opens it, and the new name's arrival folds it again. One device alone hears where
 *            to add another.
 */
import { createRequire } from "node:module";
import { expect, test } from "vitest";
import { paintDevices } from "@lararium/tw5";
import { houseTiddlers } from "./house-pack.js";

const PANE = "lar:///ha.ka.ba/lararium/tw5/ui/page-devices", HERE = "bb".repeat(32), LAPTOP = "aa".repeat(32), STATE = "$:/temp/lares/devices";

function page() {
  const $tw = createRequire(import.meta.url)("tiddlywiki").TiddlyWiki();
  $tw.boot.argv = ["--version"]; $tw.boot.boot();
  $tw.wiki.addTiddler(new $tw.Tiddler({ title: PANE, type: "text/vnd.tiddlywiki", text: houseTiddlers[PANE]!.text }));
  const put = (fields: Record<string, unknown>): void => $tw.wiki.addTiddler(new $tw.Tiddler(fields));
  const paint = (devices: unknown): void => paintDevices({ $tw, setTiddler: put } as never, { devices });
  const reads = (): string => $tw.wiki.renderTiddler("text/plain", PANE).replace(/\s+/g, " ");
  const count = (cls: string): number => $tw.wiki.renderTiddler("text/html", PANE).split(`class="${cls}"`).length - 1;
  return { $tw, put, paint, reads, count };
}
const here = { key: HERE, here: true, seated: true }, laptop = { key: LAPTOP, here: false, seated: true };

test("DP1 RED a person reads their devices, this one first, and only another one can be lost", () => {
  const p = page();
  expect(p.reads()).toContain("No device to show yet");
  p.paint([laptop, here]);
  expect([p.count("lar-device"), p.count("lar-device-name"), p.count("lar-device-lost")]).toEqual([2, 2, 1]);
  expect(p.reads()).toMatch(/\(this browser\) bbbbbbbb.*aaaaaaaa/);
});

test("DP2 RED the list follows what the vessel paints, and a refused name stands beside its device alone", () => {
  const p = page();
  p.paint([here, { ...laptop, name: "old laptop" }]);
  expect(p.reads()).toContain("old laptop");
  p.put({ title: `$:/temp/lares/device-name/${LAPTOP}/answer`, band: "void", refused: "EdgeDeviceError", text: "another device goes by that" });
  expect(p.$tw.wiki.filterTiddlers(`[list[${STATE}]]`)).toEqual([`${STATE}/${HERE}`, `${STATE}/${LAPTOP}`]);
  p.paint([here, { ...laptop, seated: false }]);
  expect([p.count("lar-device"), p.count("lar-device-lost"), p.$tw.wiki.tiddlerExists(`${STATE}/${LAPTOP}`)]).toEqual([1, 0, false]);
  p.paint("no list at all");
  expect(p.count("lar-device"), "another shape paints nothing").toBe(1);
});

test("DP3 RED a name folds its field, Rename opens it, and the new name folds it again", () => {
  const p = page();
  p.paint([here]);
  expect(p.reads()).toContain("This browser alone holds the face"); expect(p.count("lar-device-name")).toBe(1);
  p.paint([{ ...here, name: "desk" }, { ...laptop, name: "old laptop" }]);
  expect(p.reads()).not.toContain("This browser alone holds the face"); expect(p.reads(), "a name leaves no key on the page").not.toMatch(/aaaaaaaa|bbbbbbbb/);
  expect([p.count("lar-device-name"), p.count("lar-device-rename")]).toEqual([0, 2]);
  const host = p.$tw.fakeDocument.createElement("div"), widget = p.$tw.wiki.makeWidget(p.$tw.wiki.parseTiddler(PANE), { document: p.$tw.fakeDocument });
  widget.render(host, null);
  const all = (one: any): any[] => [one, ...(one.children ?? []).flatMap(all)];
  const rename = all(widget).filter((one) => one.parseTreeNode?.type === "button" && /Rename/.test(one.domNodes[0].textContent))[1];
  rename.invokeActions(rename, {}); rename.invokeActionString?.(rename.actions ?? "", rename, {});
  expect(p.count("lar-device-name"), "the laptop's field alone opens").toBe(1);
  p.paint([{ ...here, name: "desk" }, { ...laptop, name: "red laptop" }]);
  expect(p.count("lar-device-name")).toBe(0); expect(p.reads()).toContain("red laptop");
});
