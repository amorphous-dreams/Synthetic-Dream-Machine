/**
 * library-shelf-cap — the library wiki shows each shelf body through its index's pinned line, with no bag twin present
 * (lar:///iris.the-shelf.shows-its-bodies).
 *
 * A booted wiki holds ONE index record and nothing per body; the house's `resolveByCid` stands in as a map of bytes by cid. The
 * reading renders from the shadow layer the cap lays, a cast's `{{…#/reading}}` transclusion renders its words, and no tiddler (no
 * store record) stands under either title. A line whose bytes miss the anchor, a line no commit pins, and a body declaring a title
 * outside the library each render REFUSED, never a fallback; a moved index re-lays; teardown withdraws the layer.
 */
import { afterEach, describe, expect, test } from "vitest";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { libraryIndexTitle } from "@lararium/mesh/library-tier";
import { LIBRARY_SHELF_PLUGIN, SHELF_REFUSED_FIELD, SHELF_RESTS_FIELD, layLibraryShelf, shelfKindOf, shelfLineTitle, shelfShadows } from "../src/library-shelf-cap.js";
import { frameCarrier } from "@lararium/memetic-frame";
import { bootTestWiki, renderWikitext, skipNote, wikiSkip } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";

const READING = "lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-01";
const COMMIT = "9".repeat(40);
const enc = new TextEncoder();

function carrier(title: string, words: string): string {
  const body = [
    "```toml meta",
    'caption  = "1. Omar & Mal"',
    'tags     = ["oracle/reading", "oracle/e-jing"]',
    `title    = "${title}"`,
    'type     = "text/memetic-wikitext+tiddlywiki"',
    `uri-path = "${title.slice("lar:///".length)}"`,
    "```",
    "",
    "<<~ ahu slot=`#/reading`>>",
    "",
    words,
    "",
    "<<~/ahu>>",
  ].join("\n");
  return frameCarrier({ head: { uri: title }, body });
}

interface Line { name: string; bytes: Uint8Array; pinned?: boolean; anchorOf?: Uint8Array }
function indexText(kind: string, lines: readonly Line[]): string {
  const cells = lines.map((l) => {
    const anchor = niUriSha256FromHex(sha256HexBytesSync(l.anchorOf ?? l.bytes));
    const rests = l.pinned === false ? "—" : `\`library@${COMMIT}:shelves/${kind}/${l.name}\``;
    return `| ${l.name} | ${(l.anchorOf ?? l.bytes).byteLength} | \`${anchor}\` | ${rests} | — | — |`;
  });
  return ["! Library", "", "| Name | Bytes | Anchor | Rests | Origin | Licence |", "|---|---|---|---|---|---|", ...cells, ""].join("\n");
}

/** The house's cas door over a map of bodies: bytes by their own digest, as the vessel's git reader answers. */
function houseOf(bodies: readonly Uint8Array[]): (cid: string) => Promise<Uint8Array | null> {
  const held = new Map(bodies.map((b) => [sha256HexBytesSync(b), b]));
  return async (cid) => held.get(cid) ?? null;
}

describe("shelfShadows — the records one set of indexes lays", () => {
  test("a pinned body that answers its anchor splits into its carrier records, each naming the pin it read through", async () => {
    const body = enc.encode(carrier(READING, "Sublime creative power."));
    const records = await shelfShadows([{ kind: "oracles/e-jing", text: indexText("oracles/e-jing", [{ name: "hexagram-01.mem", bytes: body }]) }], houseOf([body]));
    expect(records.map((r) => r["title"]).sort()).toEqual([READING, `${READING}#/reading`]);
    expect(records.find((r) => r["title"] === READING)?.[SHELF_RESTS_FIELD]).toBe(`library@${COMMIT}:shelves/oracles/e-jing/hexagram-01.mem`);
  });

  test("a frameless body (a .txt) lays nothing: it serves by cid alone", async () => {
    const body = enc.encode("Letters from the Earth.");
    expect(await shelfShadows([{ kind: "mark-twain", text: indexText("mark-twain", [{ name: "letters.txt", bytes: body }]) }], houseOf([body]))).toEqual([]);
  });

  test("a shelf of images asks the house for no body: only a `.mem` line can declare a carrier", async () => {
    const svg = enc.encode("<svg/>"), mem = enc.encode(carrier(READING, "one reading"));
    const asked: string[] = [];
    const door = houseOf([svg, mem]);
    const records = await shelfShadows([{ kind: "game-icons/icons", text: indexText("game-icons/icons", [{ name: "lorc-anvil.svg", bytes: svg }]) },
      { kind: "oracles/e-jing", text: indexText("oracles/e-jing", [{ name: "hexagram-01.mem", bytes: mem }]) }], (cid) => { asked.push(cid); return door(cid); });
    expect(asked).toEqual([sha256HexBytesSync(mem)]);
    expect(records.map((r) => r["title"])).toContain(READING);
  });

  test("an index title names a shelf two segments deep, or one that awaits its custody; a handle or a reading names none", () => {
    const P = "lar:///ha.ka.ba/lares/library/";
    expect(shelfKindOf(`${P}oracles/e-jing`)).toBe("oracles/e-jing");
    expect(shelfKindOf(`${P}kumulipo`)).toBe("kumulipo");
    for (const t of [`${P}oracles/e-jing/index`, `${P}oracles/e-jing/hexagram-01`, P, "lar:///ha.ka.ba/notes/x"]) expect(shelfKindOf(t), t).toBeNull();
  });

  test("a body declaring a title outside the library refuses at its line and lays none of its records", async () => {
    const body = enc.encode(carrier("lar:///ha.ka.ba/lares/api/noosphere-boot", "a seed in a shelf's clothes"));
    const records = await shelfShadows([{ kind: "oracles/e-jing", text: indexText("oracles/e-jing", [{ name: "hexagram-01.mem", bytes: body }]) }], houseOf([body]));
    expect(records.map((r) => r["title"])).toEqual([shelfLineTitle("oracles/e-jing", "hexagram-01.mem")]);
    expect(String(records[0]![SHELF_REFUSED_FIELD])).toContain("outside the library");
  });

  test("two bodies declaring one title both refuse, and neither lays its words", async () => {
    const a = enc.encode(carrier(READING, "first words"));
    const b = enc.encode(carrier(READING, "second words"));
    const records = await shelfShadows([{ kind: "oracles/e-jing", text: indexText("oracles/e-jing", [{ name: "a.mem", bytes: a }, { name: "b.mem", bytes: b }]) }], houseOf([a, b]));
    expect(records.every((r) => typeof r[SHELF_REFUSED_FIELD] === "string")).toBe(true);
    expect(records.map((r) => r["title"])).toContain(READING);
    expect(JSON.stringify(records)).not.toContain("first words");
  });
});

describe.skipIf(wikiSkip)(`the library wiki renders its shelf bodies from the index, with no bag twin${skipNote}`, () => {
  let engine: TW5Engine | undefined;
  afterEach(() => { engine?.dispose(); engine = undefined; });

  /** A booted wiki holding one index record, the cap laying through the engine's own shadow road. */
  async function wikiOver(text: string, bodies: readonly Uint8Array[]): Promise<{ engine: TW5Engine; settled: () => Promise<void>; teardown: () => void }> {
    const e = await bootTestWiki({ tiddlers: [{ title: libraryIndexTitle("oracles/e-jing"), type: "text/vnd.tiddlywiki", text }] });
    const wiki = e.$tw.wiki as unknown as Parameters<typeof layLibraryShelf>[0];
    const teardown = layLibraryShelf(wiki, (records) => e.setShadowTiddlers(LIBRARY_SHELF_PLUGIN, records), houseOf(bodies));
    await teardown.settled();
    return { engine: e, settled: teardown.settled, teardown };
  }

  test("★ a reading renders its body, and a cast's transclusion its words, while no tiddler stands under either title ★", async () => {
    const body = enc.encode(carrier(READING, "Sublime creative power can provide happiness."));
    const stood = await wikiOver(indexText("oracles/e-jing", [{ name: "hexagram-01.mem", bytes: body }]), [body]);
    engine = stood.engine;
    const wiki = engine.$tw.wiki;
    expect(wiki.tiddlerExists(READING), "no store record: the bag twin stands absent").toBe(false);
    expect(wiki.tiddlerExists(`${READING}#/reading`)).toBe(false);
    expect(wiki.isShadowTiddler(READING)).toBe(true);
    expect(renderWikitext(engine, `{{${READING}#/reading}}`)).toContain("Sublime creative power can provide happiness.");
    expect(wiki.filterTiddlers("[all[tiddlers]prefix[lar:///ha.ka.ba/lares/library/]]"), "the wiki keeps its one index record and nothing per body").toEqual([libraryIndexTitle("oracles/e-jing")]);
  });

  test("★ bytes that miss the anchor render REFUSED where the words would stand, never a fallback ★", async () => {
    const honest = enc.encode(carrier(READING, "the words the anchor vouches for"));
    const tampered = enc.encode(carrier(READING, "words someone slipped onto the shelf"));
    // The line anchors the honest bytes; the house serves the tampered ones under that cid (a cas that lies).
    const lying = async (): Promise<Uint8Array> => tampered;
    const e = await bootTestWiki({ tiddlers: [{ title: libraryIndexTitle("oracles/e-jing"), type: "text/vnd.tiddlywiki", text: indexText("oracles/e-jing", [{ name: "hexagram-01.mem", bytes: honest }]) }] });
    engine = e;
    const teardown = layLibraryShelf(e.$tw.wiki as unknown as Parameters<typeof layLibraryShelf>[0], (records) => e.setShadowTiddlers(LIBRARY_SHELF_PLUGIN, records), lying);
    await teardown.settled();
    const rendered = renderWikitext(e, `{{${READING}}} {{${READING}#/reading}} {{${shelfLineTitle("oracles/e-jing", "hexagram-01.mem")}}}`);
    expect(rendered).toContain("Refused.");
    expect(rendered).not.toContain("someone slipped");
    expect(rendered).not.toContain("the anchor vouches");
  });

  test("a line no commit pins renders refused at its own address", async () => {
    const body = enc.encode(carrier(READING, "unpinned words"));
    const stood = await wikiOver(indexText("oracles/e-jing", [{ name: "hexagram-01.mem", bytes: body, pinned: false }]), [body]);
    engine = stood.engine;
    expect(String(engine.$tw.wiki.getTiddler(shelfLineTitle("oracles/e-jing", "hexagram-01.mem"))?.fields[SHELF_REFUSED_FIELD])).toContain("names no commit");
    expect(engine.$tw.wiki.isShadowTiddler(READING)).toBe(false);
  });

  test("a moved index re-lays on its change event, and teardown withdraws every shelf shadow", async () => {
    const one = enc.encode(carrier(READING, "first reading"));
    const two = enc.encode(carrier("lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-02", "second reading"));
    const stood = await wikiOver(indexText("oracles/e-jing", [{ name: "hexagram-01.mem", bytes: one }]), [one, two]);
    engine = stood.engine;
    const wiki = engine.$tw.wiki;
    expect(wiki.isShadowTiddler("lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-02")).toBe(false);
    engine.setTiddler({ title: libraryIndexTitle("oracles/e-jing"), type: "text/vnd.tiddlywiki", text: indexText("oracles/e-jing", [{ name: "hexagram-01.mem", bytes: one }, { name: "hexagram-02.mem", bytes: two }]) });
    // TiddlyWiki tells its change event on its next tick; the laying it starts then lands.
    await new Promise<void>((resolve) => { (wiki as unknown as { addEventListener(n: string, f: () => void): void }).addEventListener("change", () => resolve()); });
    await stood.settled();
    expect(renderWikitext(engine, "{{lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-02#/reading}}")).toContain("second reading");
    stood.teardown();
    expect(wiki.isShadowTiddler(READING)).toBe(false);
  });
});
