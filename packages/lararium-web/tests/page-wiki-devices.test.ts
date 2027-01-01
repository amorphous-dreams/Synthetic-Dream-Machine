/**
 * page-wiki-devices: the Devices pane (`page-devices.tid`, `devices-panel.ts`) in a real TiddlyWiki, over a stand-in for the vessel's port.
 *
 *   DP1 RED  the pane lists each device of the worn face, names one, and ends one; this browser alone offers no "I lost this one".
 *   DP2 RED  a refusal says why and the list stands as it stood: no face worn, no name typed, a card that never read.
 */
import { createRequire } from "node:module";
import { expect, test } from "vitest";
import { houseTiddlers } from "./house-pack.js";
import { seatDevices, type DevicesPort } from "../src/page/devices-panel.js";

const PANE = "lar:///ha.ka.ba/lararium/tw5/ui/page-devices", HERE = "aa".repeat(32), LAPTOP = "bb".repeat(32);

function page(o: { face?: string | null; refuses?: string; went?: number } = {}) {
  const $tw = createRequire(import.meta.url)("tiddlywiki").TiddlyWiki();
  $tw.boot.argv = ["--version"]; $tw.boot.boot();
  $tw.wiki.addTiddler(new $tw.Tiddler({ title: PANE, type: "text/vnd.tiddlywiki", text: houseTiddlers[PANE]!.text }));
  const names = new Map<string, string>(), ended = new Set<string>(), asked: string[] = [];
  const list = () => [HERE, LAPTOP].map((key) => ({ key, ...(names.has(key) ? { name: names.get(key)! } : {}), here: key === HERE, aside: ended.has(key), seated: !ended.has(key) }));
  const port: DevicesPort = {
    session: () => ({ face: o.face === undefined ? "g-gecko" : o.face }),
    faceDevices: async (face) => { asked.push(`read ${face}`); return { kind: "devices", devices: list() }; },
    nameDevice: async (_face, device, name) => { names.set(device, name); return { kind: "devices", devices: list() }; },
    endDevice: async (_face, device) => { if (o.refuses) throw new Error(o.refuses); ended.add(device); return { kind: "devices", devices: list(), ended: { did: "ended", went: o.went ?? 0 } }; },
  };
  const seat = seatDevices({ wiki: $tw.wiki, Tiddler: $tw.Tiddler, rootWidget: { addEventListener: () => {} } } as never, () => port);
  const type = (key: string, text: string): void => $tw.wiki.addTiddler(new $tw.Tiddler({ title: `$:/temp/lares/device-name/${key}`, text }));
  const reads = (): string => $tw.wiki.renderTiddler("text/plain", PANE).replace(/\s+/g, " ");
  const count = (cls: string): number => $tw.wiki.renderTiddler("text/html", PANE).split(`class="${cls}"`).length - 1;
  return { seat, type, reads, count, asked };
}

test("DP1 RED a person reads their devices, names one and ends one", async () => {
  const p = page({ went: 1 });
  expect(p.count("lar-device"), "nothing stands before the press").toBe(0);
  await p.seat.press("read");
  expect([p.count("lar-device"), p.count("lar-device-lost"), p.asked]).toEqual([2, 1, ["read g-gecko"]]);
  expect(p.reads()).toContain("(this browser)");
  expect(p.reads(), "two unnamed devices still tell apart").toMatch(/aaaaaaaa.*bbbbbbbb|bbbbbbbb.*aaaaaaaa/);
  p.type(LAPTOP, " old laptop ");
  await p.seat.press("name", LAPTOP);
  expect(p.reads()).toContain("old laptop");
  await p.seat.press("lost", LAPTOP);
  expect([p.count("lar-device"), p.count("lar-device-lost")]).toEqual([1, 0]);
  expect(p.reads()).toContain("1 guest it alone had let in left with it");
});

test("DP2 RED a refusal says why and moves nothing on the page", async () => {
  const bare = page({ face: null });
  await bare.seat.press("read");
  expect(bare.reads()).toContain("This tab wears no face");
  const p = page({ refuses: "the face card never read back, so nothing landed." });
  await p.seat.press("read"); await p.seat.press("name", LAPTOP);
  expect(p.reads()).toContain("Type a name for that device first.");
  await p.seat.press("lost", LAPTOP);
  expect(p.reads()).toContain("nothing landed");
  expect(p.count("lar-device"), "both still stand on the list").toBe(2);
});
