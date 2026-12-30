/**
 * library-shelf-shows — the library wiki's shelf bodies come out of the library realm's GIT, through the index's pinned line, with
 * no bag twin on disk (lar:///iris.the-shelf.shows-its-bodies).
 *
 * A scratch house root holds a library realm (a scratch git repository); acquire commits a reading onto its shelf and pins its
 * index line. The vessel's own cas door (`makeNodeCasResolver` over `libraryBlobReader`) answers the cap's reads, the replica cache
 * empty, and the realm's bag folder holds the index carrier alone: no `oracles/<kind>/` twin. The cap's records name the commit the
 * line pins; a line whose anchor names bytes no commit holds renders refused, and the shelf's projection file never answers for it.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { frameCarrier } from "@lararium/memetic-frame";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { SHELF_REFUSED_FIELD, SHELF_RESTS_FIELD, layLibraryShelf, readShelves, shelfLineTitle, shelfShadows } from "@lararium/tw5/library-shelf-cap";
import { libraryIndexTitle } from "@lararium/mesh/library-tier";
import { deserializeCarrier } from "@lararium/tw5";
import { bootTestWiki, renderWikitext, wikiSkip } from "../../lararium-tw5/tests/test-wiki.js";
import { landingOf, type NavWiki } from "../../lararium-tw5/src/navigate-landing.js";
import { acquireAllIntoLibrary, acquireIntoLibrary, folderBodies, readFolderManifest, libraryBagHome, libraryBlobReader, libraryIndexPath, libraryShelfDir } from "../src/library-store.js";
import { makeNodeCasResolver } from "../src/node-cas.js";

const READING = "lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-01";
const WORDS = "Sublime creative power can provide happiness to yourself and others.";

let root: string;
const savedRoot = process.env["LAR_ROOT"];
function realmGit(...args: string[]): string {
  const dir = join(root, "realms", "library");
  mkdirSync(dir, { recursive: true });
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", env: { ...env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } }).trim();
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lares-shelf-shows-"));
  process.env["LAR_ROOT"] = root;
  realmGit("init", "-q", "-b", "main");
  realmGit("config", "--local", "user.name", "library");
  realmGit("config", "--local", "user.email", "library@realm.invalid");
  realmGit("config", "--local", "commit.gpgsign", "false");
});
afterEach(() => {
  if (savedRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = savedRoot;
  rmSync(root, { recursive: true, force: true });
});

function reading(title: string, words: string): string {
  return frameCarrier({ head: { uri: title }, body: [
    "```toml meta", `title    = "${title}"`, 'type     = "text/memetic-wikitext+tiddlywiki"', `uri-path = "${title.slice("lar:///".length)}"`, "```",
    "", "<<~ ahu slot=`#/reading`>>", "", words, "", "<<~/ahu>>",
  ].join("\n") });
}

/** The vessel's cas door: an empty replica cache, then the library's git. */
function houseDoor(): (cid: string) => Promise<Uint8Array | null> {
  const cidDir = join(root, "hearth", "vessel", "replica", "cas");
  mkdirSync(cidDir, { recursive: true });
  return makeNodeCasResolver({ cidDir, corpusCasDir: null, shore: null, library: libraryBlobReader(join(root, "realms")) });
}

describe("the library wiki's shelf bodies read out of the realm's git", () => {
  test.skipIf(wikiSkip)("★ a link to a chapter's old title leads to the whole chapter on the shelf, with its author, order and licence ★", async () => {
    // The bag as it stands today: a chapter and its sidecar. The words hold what wikitext would bend: a heading, a macro, a tag.
    const bag = join(root, "bag"), old = "lar:///ha.ka.ba/sdm/books/one/quickstart", words = "# Chapter\n\n- <<no-macro>> & <b>bold</b>\n\nThe last line arrives.\n";
    mkdirSync(join(bag, "one"), { recursive: true });
    writeFileSync(join(bag, "one", "quickstart.md"), words);
    writeFileSync(join(bag, "one", "quickstart.md.meta"), `title: ${old}\nbook: lar:///ha.ka.ba/sdm/books/one\norder: 3\ntype: text/x-markdown\nauthor: Someone\nlicence: CC0\n`);
    const tool = resolve(import.meta.dirname, "../../../tools/sdm-shelf-manifest.mjs"), manifest = join(root, "manifest.json");
    writeFileSync(manifest, execFileSync(process.execPath, [tool, bag]));
    execFileSync(process.execPath, [tool, bag, `pointers=${bag}`], { stdio: "pipe" });
    acquireAllIntoLibrary(folderBodies(bag, readFolderManifest(manifest)).bodies, { kind: "books/sdm", keep: true });

    const page = readFileSync(libraryIndexPath("books/sdm"), "utf8");
    const library = await bootTestWiki({ extraPlugins: [JSON.parse(readFileSync(resolve(import.meta.dirname, "../../lararium-tw5/plugins/tiddlywiki-markdown.json"), "utf8")) as Record<string, unknown>], tiddlers: [{ title: libraryIndexTitle("books/sdm"), type: "text/vnd.tiddlywiki", text: page }] });
    const game = await bootTestWiki({ tiddlers: deserializeCarrier(readFileSync(join(bag, "one", "quickstart.mem"), "utf8"), {}).records as Record<string, string>[] });
    const teardown = layLibraryShelf(library.$tw.wiki as unknown as Parameters<typeof layLibraryShelf>[0], (plugin, records) => library.setShadowTiddlers(plugin, records), houseDoor());
    try {
      await teardown.settled();
      // The game wiki holds a page at the old title; its link names the library wiki, and the library reads that address as the chapter.
      const link = /href="#([^"]+)"/.exec(renderWikitext(game, `{{${old}}}`))?.[1];
      const address = decodeURIComponent(link ?? "");
      expect(landingOf(game.$tw.wiki as unknown as NavWiki, address, "game")).toEqual({ elsewhere: address });
      const title = shelfLineTitle("books/sdm", "one-quickstart.md");
      expect(landingOf(library.$tw.wiki as unknown as NavWiki, address, "library")).toEqual({ to: title });
      expect(library.$tw.wiki.getTiddler(title)?.fields).toMatchObject({ text: words, "original-title": old, order: "3", author: "Someone", licence: "CC0" });
      // Nothing entered the bytes: git still answers the file as written, under its own cid.
      expect(Buffer.from(libraryBlobReader(join(root, "realms"))(sha256HexBytesSync(Buffer.from(words)))!).toString("utf8")).toBe(words);
      const seen = renderWikitext(library, `<$tiddler tiddler="${title}">\n\n<$transclude $tiddler="$:/core/ui/ViewTemplate/body" $mode="block"/>\n\n</$tiddler>`);
      expect(seen).toMatch(/<h1[^>]*>Chapter<\/h1>/);
      expect(seen).toContain("<b>bold</b>");
      expect(seen).toContain("The last line arrives.");
      expect(renderWikitext(library, page)).toContain(`href="#${encodeURIComponent(title)}"`);
    } finally { teardown(); library.dispose(); game.dispose(); }
  });

  test("a Markdown book reads whole from git and names a missing or mismatched body", async () => {
    const incoming = join(root, "quickstart.md");
    const words = "# Quickstart\n\nA complete chapter.\n";
    writeFileSync(incoming, words);
    acquireIntoLibrary(incoming, { kind: "books/sdm" });
    const index = readFileSync(libraryIndexPath("books/sdm"), "utf8");
    const [shelf] = await readShelves([{ kind: "books/sdm", text: index }], houseDoor());
    const title = shelfLineTitle("books/sdm", "quickstart.md");
    const records = await shelfShadows([shelf!], houseDoor());
    expect(records.find((r) => r["title"] === title)).toMatchObject({ type: "text/x-markdown", text: words });

    const missing = await shelfShadows([shelf!], async () => null);
    expect(missing.find((r) => r["title"] === title)?.[SHELF_REFUSED_FIELD]).toContain("serves no bytes");
    const wrong = await shelfShadows([shelf!], async () => new TextEncoder().encode("other words"));
    expect(wrong.find((r) => r["title"] === title)?.[SHELF_REFUSED_FIELD]).toContain("digest");
  });

  test("★ a reading's records come from the commit its line pins, with no bag twin standing anywhere in the realm ★", async () => {
    const incoming = join(root, "incoming");
    mkdirSync(incoming, { recursive: true });
    writeFileSync(join(incoming, "hexagram-01.mem"), reading(READING, WORDS), "utf8");
    const { meta } = acquireIntoLibrary(join(incoming, "hexagram-01.mem"), { kind: "oracles/e-jing" });
    // THE REALM HOLDS NO TWIN: its bag folder carries the index carrier alone.
    expect(existsSync(join(libraryBagHome(), "ha.ka.ba", "lares", "library", "oracles", "e-jing"))).toBe(false);
    const records = await shelfShadows(await readShelves([{ kind: "oracles/e-jing", text: readFileSync(libraryIndexPath("oracles/e-jing"), "utf8") }], houseDoor()), houseDoor());
    const root_ = records.find((r) => r["title"] === READING);
    const slot = records.find((r) => r["title"] === `${READING}#/reading`);
    expect(root_?.[SHELF_RESTS_FIELD]).toBe(`library@${meta.rests!.commit}:shelves/oracles/e-jing/hexagram-01.mem`);
    expect(String(slot?.["text"])).toContain(WORDS);
    expect(readdirSync(join(root, "hearth", "vessel", "replica", "cas")), "the cache takes no copy").toEqual([]);
  });

  test("★ a line whose anchor names bytes no commit holds renders refused, while the shelf's projection file stands beside it ★", async () => {
    const incoming = join(root, "incoming");
    mkdirSync(incoming, { recursive: true });
    writeFileSync(join(incoming, "hexagram-01.mem"), reading(READING, WORDS), "utf8");
    acquireIntoLibrary(join(incoming, "hexagram-01.mem"), { kind: "oracles/e-jing" });
    // A hand rewrites the projection and re-anchors the line to it: git holds no commit carrying those bytes.
    const forged = reading(READING, "words no commit carries");
    writeFileSync(join(libraryShelfDir("oracles/e-jing"), "hexagram-01.mem"), forged, "utf8");
    const digest = sha256HexBytesSync(new TextEncoder().encode(forged));
    const [read] = await readShelves([{ kind: "oracles/e-jing", text: readFileSync(libraryIndexPath("oracles/e-jing"), "utf8") }], houseDoor());
    const line = { ...read!.lines[0]!, cid: digest, integrity: niUriSha256FromHex(digest), size: Buffer.byteLength(forged) };
    const records = await shelfShadows([{ ...read!, lines: [line] }], houseDoor());
    expect(records.map((r) => r["title"])).toEqual([shelfLineTitle("oracles/e-jing", "hexagram-01.mem")]);
    expect(String(records[0]![SHELF_REFUSED_FIELD])).toContain("serves no bytes");
    expect(JSON.stringify(records)).not.toContain("no commit carries");
  });
});
