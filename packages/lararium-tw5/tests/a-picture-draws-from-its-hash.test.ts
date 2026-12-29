/**
 * A PICTURE DRAWS FROM THE HASH ITS PAGE NAMES, by `<$image>` and as a page of its own, through the engine's stock drawing. The page keeps every
 * field its writer gave it, and the address one engine can draw leaves that engine by no road.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createHash } from "node:crypto";
import { cidUri } from "@lararium/mesh/lar-uris";
import { BODY_PREFIX, seatBodies, type BodyDoor } from "../src/bodies-by-cid.js";
import { seatShore } from "../src/island-recipe.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { shore, stopShores, turns, workingBag } from "./wiki-shore-rig.js";

const PNG = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));
const CID = createHash("sha256").update(PNG).digest("hex"), PAGE = { title: "Harbor", type: "image/png", textCid: CID, caption: "the harbor at dawn" };
const DRAWN = `src="data:image/png;base64,${Buffer.from(PNG).toString("base64")}"`;
const draw = (e: TW5Engine, words: string): string => e.wiki.renderText("text/html", "text/vnd.tiddlywiki", words);

afterEach(stopShores);

describe.skipIf(wikiSkip)(`a picture named by its hash${skipNote}`, () => {
  let e: TW5Engine, shelf: Map<string, Uint8Array>, asked: string[], lazy: string[], door: BodyDoor;
  beforeEach(async () => {
    e = await bootTestWiki(); shelf = new Map([[CID, PNG]]); asked = []; lazy = [];
    door = seatBodies(e, async (cid) => { asked.push(cid); return shelf.get(cid) ?? null; });
    (e.wiki as unknown as { addEventListener(name: string, fn: (title: string) => void): void }).addEventListener("lazyLoad", (title) => lazy.push(title));
    e.setTiddler(PAGE);
  });
  afterEach(() => door.stop());

  test.each([["<$image source='Harbor' alt='boats'/>"], ["{{Harbor}}"], ["[img[Harbor]]"]])("%s waits by name, then draws, and the page keeps its fields", async (words) => {
    expect(draw(e, words)).toContain("Harbor: this picture waits for its bytes.");
    await turns(4);
    expect(draw(e, words)).toContain(DRAWN);
    const { fields } = (e.wiki as unknown as { getTiddler(title: string): { fields: Record<string, unknown> } }).getTiddler("Harbor");
    expect(fields).toEqual(PAGE);
    expect(asked).toEqual([CID]);
    expect(lazy).toEqual([]);
  });

  test("bytes that have not come ask again at the next drawing; bytes under a false name never draw", async () => {
    shelf.clear();
    draw(e, "{{Harbor}}"); await turns(4);
    expect(draw(e, "{{Harbor}}")).toContain("waits for its bytes");
    await turns(4);
    shelf.set(CID, new Uint8Array([1, 2, 3]));
    draw(e, "{{Harbor}}"); await turns(4);
    expect(draw(e, "{{Harbor}}")).toContain("do not match");
    await turns(4);
    shelf.set(CID, PNG);
    draw(e, "{{Harbor}}"); await turns(4);
    expect(draw(e, "{{Harbor}}")).toContain(DRAWN);
  });

  test("bytes a page may not show say so by name, and the vessel's word that more came asks again", async () => {
    door.stop();
    let answer: Uint8Array | "private" | null = "private";
    door = seatBodies(e, async () => answer as Uint8Array | null);
    draw(e, "{{Harbor}}"); await turns(4);
    expect(draw(e, "{{Harbor}}")).toContain("Harbor: this picture rests private; this page may not show it.");
    await turns(4);
    answer = PNG; door.again(); await turns(4);
    expect(draw(e, "{{Harbor}}")).toContain(DRAWN);
  });

  test("a page naming the hash as a house address draws the same picture", async () => {
    e.setTiddler({ title: "Shelf", type: "image/png", _canonical_uri: cidUri(CID) });
    draw(e, "{{Shelf}}"); await turns(4);
    expect(draw(e, "{{Shelf}}")).toContain(DRAWN);
  });

  test("a drawing kept as words rests as words, and draws as the core draws one", async () => {
    const file = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M1 1z"/></svg>', bytes = new TextEncoder().encode(file), cid = createHash("sha256").update(bytes).digest("hex");
    shelf.set(cid, bytes);
    e.setTiddler({ title: "Quill", type: "image/svg+xml", textCid: cid });
    draw(e, "{{Quill}}"); await turns(4);
    expect(draw(e, "{{Quill}}")).toContain(`src="data:image/svg+xml,${encodeURIComponent(file)}"`);
  });

  test("a picture with its own words or a web address draws the core's way and asks nobody", async () => {
    e.setTiddler({ title: "Whole", type: "image/png", text: "AAAA" });
    e.setTiddler({ title: "Web", type: "image/png", _canonical_uri: "https://example.org/a.png" });
    expect(draw(e, "{{Whole}}")).toContain("base64,AAAA");
    expect(draw(e, "{{Web}}")).toContain('src="https://example.org/a.png"');
    await turns(2);
    expect(asked).toEqual([]);
  });
});

test("the address stays in its engine: drawing a picture writes no layer's document", async () => {
  const s = await shore({ working: [PAGE] });
  seatShore(s.engine, s.adaptor);
  const door = seatBodies(s.engine, async () => PNG), calls = s.calls.length, before = s.changes(workingBag);
  draw(s.engine, "{{Harbor}}"); await turns(6); await s.rest();
  expect(s.wiki.getTiddler(BODY_PREFIX + CID)!.fields["state"]).toBe("here");
  expect(s.calls.slice(calls)).toEqual([]);
  expect(s.changes(workingBag)).toBe(before);
  door.stop();
});
