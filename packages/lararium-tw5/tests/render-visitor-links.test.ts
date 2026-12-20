/**
 * render-visitor-links — A VISITOR'S LINKS LEAVE WHOLE (lar:///ha.ka.ba/kina/the-house-speaks-part-of-the-address, "The click: one
 * visitor drawn the engine way"): a render that answers for a meme/tiddler in another wiki than the reader's draws in that wiki's own
 * engine, and each internal link leaves as the full address `addressOf` spells, so the reader's glass opens the record it meant.
 * The reader's own wiki keeps today's hrefs. A real engine boots here (`bootTestWiki`); the visit runs on the same engine, as
 * the cross-face door hands it the folded call (`target` gone).
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { foldAddressParams, type FaceVisits } from "@lararium/mesh/address-fold";
import { islandBookOfRecords } from "@lararium/mesh/island";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { linksSpelled, makeWikiRenderReactor, renderByAddress, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const DAEMON = bagUri("daemon");
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const ctx: VerbContext = { daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) };
const visits: FaceVisits = { self: 0, lit: { "ahi-nalu": 1 }, dark: [] };
const VISITED = "lar:///notes/vis";
const hrefs = (html: string): string[] => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]!);
const hrefTitle = (href: string): string => decodeURIComponent(href.slice(1));

async function rig() {
  const engine = await bootTestWiki({ tiddlers: [
    { title: WORKING_POINTER, text: DAEMON },
    { title: "Leaf", type: "text/vnd.tiddlywiki", text: "the leaf links [[Room 4]]" },
    { title: VISITED, type: "text/vnd.tiddlywiki", text: "[[Room 4]] · [[lar:///notes/home]] · [[out|https://example.com/x]] · {{Leaf}}" },
  ] });
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
  const opts: TiddlerVerbOptions = { composite, tw5: engine, faceRealms: () => ({ mara: "default" }), visits: () => visits };
  const render = makeWikiRenderReactor(opts);
  const asked: Array<Record<string, unknown>> = [];
  // The cross-face door's hand-off: the folded call reaches the visited face's engine with its `target` gone.
  const door = renderByAddress(opts, async (args, at) => { asked.push({ ...args }); const { target: _t, ...rest } = args; return render(rest, at); });
  return { door, asked };
}

describe("linksSpelled, pure", () => {
  test("RED a TiddlyWiki link's href takes the spelled address; an external link, a link no spelling reaches and other tags stand", () => {
    const html = `<p><a class="tc-tiddlylink tc-tiddlylink-missing" href="#Room%204">r</a><a class="tc-tiddlylink-external" href="https://x.example/#y">e</a><a class="tc-tiddlylink" href="#Lost">l</a><span href="#Room%204"></span></p>`;
    const out = linksSpelled(html, (title) => (title === "Room 4" ? "ahi-nalu:lar:///#Room%204" : null));
    expect(hrefs(out)).toEqual(["#ahi-nalu%3Alar%3A%2F%2F%2F%23Room%25204", "https://x.example/#y", "#Lost", "#Room%204"]);
  });
});

describe.skipIf(wikiSkip)(`a visit's render spells each link as the reader's address${skipNote}`, () => {
  test("RED the CLI's exact title (lar://<face>@/notes/vis form=html): each internal link, the transcluded one too, leaves as the visited face's address and folds back to its record there", async () => {
    const { door, asked } = await rig();
    const answer = await door({ title: "lar://ahi-nalu@/notes/vis", form: "html" }, ctx) as { text: string };
    expect(asked).toEqual([{ title: VISITED, form: "html", target: "h1" }]);
    const internal = hrefs(answer.text).filter((h) => h.startsWith("#"));
    expect(internal.map(hrefTitle)).toEqual(["ahi-nalu:lar:///#Room%204", "ahi-nalu:lar:///notes/home", "ahi-nalu:lar:///#Room%204"]);
    expect(hrefs(answer.text)).toContain("https://example.com/x");
    // Each spelled href folds back to the record it meant, in the visited face's wiki.
    const book = islandBookOfRecords([]);
    expect(foldAddressParams({ title: "ahi-nalu:lar:///#Room%204" }, book, { faces: { mara: "default" }, visits }).params).toMatchObject({ title: "Room 4", target: "h1" });
    expect(foldAddressParams({ title: "ahi-nalu:lar:///notes/home" }, book, { faces: { mara: "default" }, visits }).params).toMatchObject({ title: "lar:///notes/home", target: "h1" });
  });

  test("CONTROL: the reader's own wiki keeps today's hrefs, and a text render carries no href", async () => {
    const { door } = await rig();
    const own = await door({ title: VISITED, form: "html" }, ctx) as { text: string };
    expect(hrefs(own.text).filter((h) => h.startsWith("#"))).toEqual(["#Room%204", "#lar%3A%2F%2F%2Fnotes%2Fhome", "#Room%204"]);
    const text = await door({ title: "lar://ahi-nalu@/notes/vis", form: "text" }, ctx) as { text: string };
    expect(text.text).not.toMatch(/href|ahi-nalu/);
  });

  test("the byte cap pages the spelled render: the pages join into the whole, and the cursor reads it", async () => {
    const { door } = await rig();
    const whole = (await door({ title: "lar://ahi-nalu@/notes/vis", form: "html" }, ctx) as { text: string }).text;
    let joined = "", after: string | null = null;
    do {
      const page = await door({ title: "lar://ahi-nalu@/notes/vis", form: "html", maxBytes: 64, ...(after ? { after } : {}) }, ctx) as { text: string; next: string | null };
      joined += page.text; after = page.next;
    } while (after !== null);
    expect(joined).toBe(whole);
  });
});
