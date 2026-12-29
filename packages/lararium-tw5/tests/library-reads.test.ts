/**
 * THE LIBRARY'S READING ACTS ANSWER FROM THE LIBRARY WIKI: `library.shelf.lists`, `library.collection.shows` and
 * `library.collection.resolves` draw off the shelf pages and the catalogue entries the wiki holds, through the one call.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { bodyLacks, libraryIndexTitle, renderIndexPage, renderShelfCatalogue, shelfMediaType, type LibraryEntryMeta } from "@lararium/mesh/library-tier";
import { layLibraryShelf } from "../src/library-shelf-cap.js";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { DAEMON, callRig, refusalOf, restIn, rig, type CallRig, type Rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const COMMIT = "9".repeat(40);
const catalogues = new Map<string, Uint8Array>();
const cidOf = (name: string): string => sha256HexBytesSync(new TextEncoder().encode(name));

function page(kind: string, bodies: ReadonlyArray<Partial<LibraryEntryMeta> & { name: string }>, served = true): Record<string, string> {
  const entries: LibraryEntryMeta[] = bodies.map((body) => ({
    kind, cid: cidOf(body.name), size: 7, mediaType: shelfMediaType(body.name), integrity: niUriSha256FromHex(cidOf(body.name)),
    rests: { realm: "library", commit: COMMIT, path: `shelves/${kind}/${body.name}` }, ...body,
  }));
  const bytes = new TextEncoder().encode(renderShelfCatalogue(kind, entries));
  const cid = sha256HexBytesSync(bytes);
  if (served) catalogues.set(cid, bytes);
  return { title: libraryIndexTitle(kind), text: renderIndexPage(kind, niUriSha256FromHex(cid)), kind, entries: String(entries.length), bytes: String(7 * entries.length) };
}

const CARDS = ["lar:///library.shelf.lists", "lar:///library.collection.shows", "lar:///library.collection.resolves"];

describe.skipIf(wikiSkip)(`the library's reading acts${skipNote}`, () => {
  let r: CallRig, library: Rig, teardown: () => void;
  beforeEach(async () => {
    library = await rig({ as: "library" });
    await restIn(library, DAEMON,
      page("glyphs/game-icons", [{ name: "lorc-quill.svg", fields: { artist: "lorc" }, licence: "CC BY 3.0", origin: "game-icons.net" }]),
      page("oracles/doa", [{ name: "hexagram-01.mem" }]),
      page("lost/shelf", [{ name: "gone.txt" }], false));
    const laid = layLibraryShelf(library.wiki as never, (plugin, records) => (library.engine as never as { setShadowTiddlers: (p: string, t: unknown) => void }).setShadowTiddlers(plugin, records), async (cid) => catalogues.get(cid) ?? null);
    await laid.settled();
    teardown = laid;
    r = await callRig({ wikis: { library }, plain: true, cards: CARDS });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
  });
  afterEach(() => teardown());

  const said = async (word: string, params: Record<string, unknown> = {}, surface = "mcp"): Promise<string> => String((await r.on(surface, word, params))["human"]);

  test("the shelves list with their bodies, bytes and refs, and an unread catalogue says so", async () => {
    for (const surface of ["cli", "mcp", "console", "tw5"]) {
      const text = await said("library.shelf.lists", {}, surface);
      expect(text).toContain("library:glyphs/game-icons · 1 body · 7 bytes");
      expect(text).toContain("library:oracles/doa · 1 body · 7 bytes");
      expect(text).toContain("library:lost/shelf · 1 body · 7 bytes · catalogue not read");
    }
  });

  test("a shelf shows each body with what its entry holds, and names what it does not", async () => {
    const icons = await said("library.collection.shows", { kind: "glyphs/game-icons" });
    expect(icons).toContain("lorc-quill.svg");
    expect(icons).toContain("maker: lorc");
    expect(icons).toContain(`rests: library@${COMMIT}:shelves/glyphs/game-icons/lorc-quill.svg`);
    expect(icons).toContain("licence: CC BY 3.0");
    const doa = await said("library.collection.shows", { kind: "Oracles/DOA" });
    for (const line of ["maker: not recorded", "source: not recorded", "licence: not recorded"]) expect(doa).toContain(line);
  });

  test("the show card says `not recorded` for exactly the facts an acquire names as lacking", async () => {
    for (const [kind, entry] of [
      ["glyphs/game-icons", { fields: { artist: "lorc" }, licence: "CC BY 3.0", origin: "game-icons.net" }],
      ["oracles/doa", {}],
    ] as const) {
      const text = await said("library.collection.shows", { kind });
      const silent = ["maker", "source", "licence"].filter((fact) => text.includes(`${fact}: not recorded`));
      expect(silent).toEqual(bodyLacks(entry));
    }
  });

  test("a reference resolves a shelf, a body by name and a body by cid", async () => {
    for (const ref of ["oracles/doa/hexagram-01.mem", `library:oracles/doa/${cidOf("hexagram-01.mem")}`]) {
      const text = await said("library.collection.resolves", { ref });
      expect(text).toContain("path: shelves/oracles/doa/hexagram-01.mem");
      expect(text).toContain("maker: not recorded");
      expect(text).toContain(`rests: library@${COMMIT}:shelves/oracles/doa/hexagram-01.mem`);
    }
    expect(await said("library.collection.resolves", { ref: "library:glyphs/game-icons" })).toContain("path: shelves/glyphs/game-icons");
  });

  test("a shelf that does not stand, an unread catalogue and an absent body answer under different codes", async () => {
    const code = async (word: string, params: Record<string, unknown>): Promise<string> => (await refusalOf(r.on("mcp", word, params))).reason;
    expect(await code("library.collection.shows", { kind: "no/shelf" })).toBe("library-shelf-absent");
    expect(await code("library.collection.shows", { kind: "lost/shelf" })).toBe("library-catalogue-unread");
    expect(await code("library.collection.resolves", { ref: "no/shelf/x.txt" })).toBe("library-shelf-absent");
    expect(await code("library.collection.resolves", { ref: "lost/shelf/gone.txt" })).toBe("library-catalogue-unread");
    expect(await code("library.collection.resolves", { ref: "oracles/doa/nothing.txt" })).toBe("library-body-absent");
  });
});
