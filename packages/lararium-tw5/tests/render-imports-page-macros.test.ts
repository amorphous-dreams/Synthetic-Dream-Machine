/**
 * render-imports-page-macros — A RAW RENDER STANDS THE MACROS TIDDLYWIKI'S OWN PAGE STANDS. The render door imports through
 * `$:/core/config/GlobalImportFilter`, as the page template does, so the core's `$:/tags/Macro` definitions (`<<list-links>>`)
 * draw beside the `$:/tags/Global` ones, and a tiddler's own `currentTiddler` rides its render. Found live 2026-12-20: a
 * stream card listing its claims through `<<list-links filter:"[tag<currentTiddler>]">>` rendered nothing.
 * (render-visitor-links keeps the `$:/tags/Global` half: the house cascade `lar.address` draws its hrefs.)
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWikiRenderReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const DAEMON = bagUri("daemon");
const ctx: VerbContext = { daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) };
const CARD = "lar:///ha.ka.ba/shrine/spirit/x/a.b.c";
const links = (html: string): string[] => [...html.matchAll(/<a [^>]*>([^<]*)<\/a>/g)].map((m) => m[1]!);

async function render(args: Record<string, unknown>): Promise<string> {
  const engine = await bootTestWiki({ tiddlers: [
    { title: "lar:///ha.ka.ba/lararium/config/current-wiki-bag", text: DAEMON },
    { title: CARD, type: "text/vnd.tiddlywiki", text: '!! What this stream carries\n\n<<list-links filter:"[tag<currentTiddler>sort[title]]">>' },
    { title: "lar:///course/one", tags: `[[${CARD}]]`, text: "" },
    { title: "lar:///course/two", tags: `[[${CARD}]]`, text: "" },
  ] });
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
  const opts: TiddlerVerbOptions = { composite, tw5: engine };
  return ((await makeWikiRenderReactor(opts)(args, ctx)) as { text: string }).text;
}

describe.skipIf(wikiSkip)(`a render stands the page's macros${skipNote}`, () => {
  test("RED a tiddler's <<list-links>> over its own currentTiddler draws each tagged title", async () => {
    expect(links(await render({ title: CARD, form: "html" }))).toEqual(["lar:///course/one", "lar:///course/two"]);
  });
  test("RED a span's <<list-links>> draws too", async () => {
    expect(links(await render({ text: '<<list-links filter:"[[a]] [[b]]">>', form: "html" }))).toEqual(["a", "b"]);
  });
});
