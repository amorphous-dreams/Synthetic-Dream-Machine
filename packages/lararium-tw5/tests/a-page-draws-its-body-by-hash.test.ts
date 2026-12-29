/**
 * A PAGE THAT NAMES ITS BODY BY HASH draws a sound, a video, a document, a file, a font or a long text through the core's own parsers. The
 * page keeps every field its writer gave it, and says in one line that its bytes travel until they land.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createHash } from "node:crypto";
import { BODIES_IN_FLIGHT, BODY_PREFIX, seatBodies, standBodies, type BodyDoor, type BodyWiki } from "../src/bodies-by-cid.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { turns } from "./wiki-shore-rig.js";

const cidOf = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const RAW = new Uint8Array([0x49, 0x44, 0x33, 0xff, 0x00, 0x10]), dataOf = (type: string): string => `data:${type};base64,${Buffer.from(RAW).toString("base64")}`;
const draw = (e: TW5Engine, words: string): string => e.wiki.renderText("text/html", "text/vnd.tiddlywiki", words);
type Fields = Record<string, unknown>;
interface Wiki { getTiddler(title: string): { fields: Fields }; parseText(type: string, text: string): unknown; makeWidget(parser: unknown, options: unknown): Drawn; addEventListener(name: string, fn: (changes: Fields) => void): void }
interface Drawn { render(parent: unknown, next: null): void; refresh(changes: Fields): boolean }

describe.skipIf(wikiSkip)(`a page named by its hash${skipNote}`, () => {
  let e: TW5Engine, shelf: Map<string, Uint8Array>, asked: string[], door: BodyDoor, wiki: Wiki;
  const page = (title: string, type: string, bytes: Uint8Array): Fields => {
    const fields = { title, type, textCid: cidOf(bytes) };
    shelf.set(fields.textCid, bytes); e.setTiddler(fields); return fields;
  };
  beforeEach(async () => {
    e = await bootTestWiki(); shelf = new Map(); asked = []; wiki = e.wiki as unknown as Wiki;
    door = seatBodies(e, async (cid) => { asked.push(cid); return shelf.get(cid) ?? null; });
  });
  afterEach(() => door.stop());

  test.each([["audio/mpeg", "sound", "<audio"], ["video/mp4", "video", "<video"], ["application/pdf", "document", "<iframe"], ["application/octet-stream", "file", "<a"]])(
    "%s waits by name, then plays or opens from its bytes, and the page keeps its fields", async (type, kind, tag) => {
      const fields = page("Held", type, RAW);
      expect(draw(e, "{{Held}}")).toContain(`Held: this ${kind} waits for its bytes.`);
      await turns(4);
      const drawn = draw(e, "{{Held}}");
      expect(drawn).toContain(tag);
      expect(drawn).toContain(`"${dataOf(type)}"`);
      expect(wiki.getTiddler("Held").fields).toEqual(fields);
      expect(asked).toEqual([fields["textCid"]]);
    });

  test("a long text draws as its type draws, reads by a filter, and never enters the page", async () => {
    const fields = page("Book", "text/vnd.tiddlywiki", new TextEncoder().encode("the ''whole'' book"));
    expect(draw(e, "{{Book}}")).toContain("Book: this text waits for its bytes.");
    await turns(4);
    expect(draw(e, "{{Book}}")).toContain("the <strong>whole</strong> book");
    expect(draw(e, "{{Book!!text}}")).toContain("the <strong>whole</strong> book");
    expect(e.wiki.filterTiddlers("[[Book]lar.body[]get[text]]")).toEqual(["the ''whole'' book"]);
    expect(wiki.getTiddler("Book").fields).toEqual(fields);
  });

  test("a stylesheet loads a font its page names by hash; one that holds its own words loads as ever", async () => {
    page("Face", "font/woff2", RAW);
    e.setTiddler({ title: "Inline", type: "font/woff2", text: "AAAA" });
    const css = (title: string): string => (e.wiki as unknown as { renderText(to: string, type: string, text: string, options: Fields): string })
      .renderText("text/plain", "text/vnd.tiddlywiki", `\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\nurl(<<datauri "${title}">>)`, {});
    expect(css("Face")).toBe("url()");
    await turns(4);
    expect(css("Face")).toBe(`url(${dataOf("font/woff2")})`);
    expect(css("Inline")).toBe("url(data:font/woff2;base64,AAAA)");
  });

  test("a tag on the page leaves a playing sound as it plays; another hash draws the other sound", async () => {
    page("Song", "audio/mpeg", RAW);
    const doc = (e.$tw as unknown as { fakeDocument: { createElement(tag: string): { innerHTML: string } } }).fakeDocument, box = doc.createElement("div");
    const widget = wiki.makeWidget(wiki.parseText("text/vnd.tiddlywiki", "<$transclude $tiddler=Song $mode=block/>"), { document: doc });
    const repaints: boolean[] = [];
    widget.render(box, null);
    wiki.addEventListener("change", (changes) => { repaints.push(widget.refresh(changes)); });
    await turns(6);
    expect(box.innerHTML).toContain(dataOf("audio/mpeg"));
    repaints.length = 0;
    e.setTiddler({ ...wiki.getTiddler("Song").fields, tags: ["heard"] } as never); await turns(4);
    expect(repaints).toEqual([false]);
    page("Song", "audio/mpeg", new Uint8Array([7])); await turns(6);
    expect(box.innerHTML).toContain("data:audio/mpeg;base64,Bw==");
  });

  test("a sound with its own words, and one a web address names, draw the core's way and ask nobody", async () => {
    e.setTiddler({ title: "Whole", type: "audio/mpeg", text: "AAAA" });
    e.setTiddler({ title: "Web", type: "audio/mpeg", _canonical_uri: "https://example.org/a.mp3" });
    expect(draw(e, "{{Whole}}")).toContain("data:audio/mpeg;base64,AAAA");
    expect(draw(e, "{{Web}}")).toContain("https://example.org/a.mp3");
    await turns(2);
    expect(asked).toEqual([]);
  });
});

test("a whole list asked at once reads a counted few at a time, each hash once, and one silent read holds one lane", async () => {
  const wiki: BodyWiki = { getTiddler: (title) => landed.get(title) }, landed = new Map<string, { fields: Fields }>();
  const bodies = Array.from({ length: BODIES_IN_FLIGHT * 3 }, (_, i) => new TextEncoder().encode(`body ${i}`)), byCid = new Map(bodies.map((bytes) => [cidOf(bytes), bytes]));
  const [silent] = byCid.keys();
  let running = 0, deepest = 0, asked = 0;
  const door = standBodies(wiki, { land: (tiddler) => { landed.set(tiddler.title, { fields: tiddler }); }, bytesOf: async (cid) => {
    asked += 1; running += 1; deepest = Math.max(deepest, running);
    if (cid === silent) await new Promise(() => {});
    await turns(1); running -= 1;
    return byCid.get(cid)!;
  } });
  for (const cid of byCid.keys()) { wiki.askBody!(cid, "text/plain", cid); wiki.askBody!(cid, "text/plain", cid); }
  await turns(12);
  expect([deepest, asked]).toEqual([BODIES_IN_FLIGHT, byCid.size]);
  expect(landed.size).toBe(byCid.size - 1);
  expect(landed.has(BODY_PREFIX + silent!)).toBe(false);
  door.stop();
});
