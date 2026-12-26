/**
 * library-tier — the pure law of the library realm's shelves: the reference grammar (a shelf, a body by
 * pet-name, a body by cid) and the index table each kind's carrier holds.
 */
import { describe, expect, test } from "vitest";
import {
  cidFromAnchor, isShelfKind, isStandingKind, libraryIndexTitle, libraryRef, parseLibraryRef, parseShelfCatalogue, readShelfIndex, readShelfTable, renderCatalogueMeta, renderIndexPage, renderShelfCatalogue, shelfMediaType, shelfPath,
  catalogueCidOf, entryTitles, isCatalogueField,
  type LibraryEntryMeta,
} from "../src/library-tier.js";
import { niUriSha256FromHex, sha256HexBytesSync, sha256HexSync } from "../src/crypto.js";

describe("the reference grammar", () => {
  const cid = sha256HexSync("a body");

  test("★ library:<custody>/<content> names the shelf; …/<name> a body by pet-name; …/<cid> the same body by cid ★", () => {
    expect(parseLibraryRef("library:Oracles/e-jing")).toEqual({ kind: "oracles/e-jing" });
    expect(parseLibraryRef("library:oracles/e-jing/ejing.html")).toEqual({ kind: "oracles/e-jing", name: "ejing.html" });
    expect(parseLibraryRef("library:Books/Twain/The Fly by Mark Twain.txt")).toEqual({ kind: "books/twain", name: "The Fly by Mark Twain.txt" });
    expect(parseLibraryRef(`library:oracles/doa/${cid.toUpperCase()}`)).toEqual({ kind: "oracles/doa", cid });
  });

  test("★ a body lands two folders deep alone: one segment, three, or a cid for its content names no landing shelf ★", () => {
    for (const good of ["oracles/e-jing", "glyphs/game-icons", "a.b/c_1"]) expect(isShelfKind(good), good).toBe(true);
    for (const bad of ["e-jing", "a/b/c", "a/", "/b", "a//b", "../b", "a/..", "a/.git", "Oracles/doa", `oracles/${cid}`, ""]) expect(isShelfKind(bad), bad).toBe(false);
  });

  test("a shelf one folder deep still reads: itself, a body by cid, and a body whose name could be no content segment", () => {
    expect(parseLibraryRef("library:Kumulipo")).toEqual({ kind: "kumulipo" });
    expect(parseLibraryRef(`library:kumulipo/${cid}`)).toEqual({ kind: "kumulipo", cid });
    expect(parseLibraryRef("library:mark-twain/The Fly by Mark Twain.txt")).toEqual({ kind: "mark-twain", name: "The Fly by Mark Twain.txt" });
    for (const good of ["kumulipo", "oracles/doa"]) expect(isStandingKind(good), good).toBe(true);
    for (const bad of ["", "..", "a/b/c", "Upper", "a/"]) expect(isStandingKind(bad), bad).toBe(false);
  });

  test("★ anything that could walk out of a shelf reads null ★", () => {
    for (const bad of ["library:", "library:../x", "library:a/../b", "library:a/b/c/d", "library:a/.git", "library:a/b/.git", "library:a/", "library:a/ x", "library:a/b/", "library:a/b/ x", "library:a//b", "bags/lararium", 7, null]) {
      expect(parseLibraryRef(bad), String(bad)).toBeNull();
    }
  });

  test("refs, index titles and shelf paths format as the carriers name them", () => {
    expect(libraryRef("oracles/doa")).toBe("library:oracles/doa");
    expect(libraryRef("oracles/doa", "hexagram-01.mem")).toBe("library:oracles/doa/hexagram-01.mem");
    expect(libraryIndexTitle("oracles/doa")).toBe("lar:///ha.ka.ba/lares/library/oracles/doa");
    expect(shelfPath("oracles/doa", "hexagram-01.mem")).toBe("shelves/oracles/doa/hexagram-01.mem");
  });
});

describe("the index table an older shelf rests as", () => {
  test("★ an RFC-6920 anchor carries the hex cid back, and nothing else reads as one ★", () => {
    const cid = sha256HexSync("x");
    expect(cidFromAnchor(niUriSha256FromHex(cid))).toBe(cid);
    expect(cidFromAnchor("ni:///sha-256;short")).toBeNull();
    expect(cidFromAnchor("sha256:" + cid)).toBeNull();
  });

  test("★ a four-column table (discordia.mem's shape) reads every licence absent ★", () => {
    const table = [
      "| Name | Bytes | Anchor | Origin |",
      "|---|---|---|---|",
      "| are-discordians-serious.mem | 4817 | `ni:///sha-256;oVRoEeWZDiYjan3jYZKI60_81nM7LQi5lMj2Rk8oJKk` | //(unrecorded)// |",
      "| WHAT IS MAN by Mark Twain.txt | 570110 | `ni:///sha-256;Jo3Gsysz8RDZlzQtINr2EJsmlI874CouHdmze_GkBSI` | Project Gutenberg |",
    ].join("\n");
    const { lines, unread } = readShelfTable(`! Library — x\n\n${table}\n| torn.txt | many | no anchor | — |\n`);
    expect(unread, "a line that describes no body reads as unread, never as absent").toEqual(["| torn.txt | many | no anchor | — |"]);
    expect(lines.map((r) => [r.name, r.size, r.origin, r.licence])).toEqual([
      ["are-discordians-serious.mem", 4817, undefined, undefined],
      ["WHAT IS MAN by Mark Twain.txt", 570110, "Project Gutenberg", undefined],
    ]);
    expect(lines[0]!.cid).toMatch(/^[0-9a-f]{64}$/);
  });

  test("a table reads each pin and unescapes a `|`", () => {
    const at = "a".repeat(40);
    const { lines } = readShelfTable(["| Name | Bytes | Anchor | Rests | Origin | Licence |", "|---|---|---|---|---|---|",
      `| b.txt | 2 | \`${niUriSha256FromHex(sha256HexSync("bb"))}\` | \`library@${at}:shelves/k/k/b.txt\` | a &#124; b | //(unrecorded)// |`].join("\n"));
    expect(lines).toEqual([{ name: "b.txt", size: 2, cid: sha256HexSync("bb"), integrity: niUriSha256FromHex(sha256HexSync("bb")), rests: { realm: "library", commit: at, path: "shelves/k/k/b.txt" }, origin: "a | b" }]);
  });
});

describe("the catalogue: a shelf's bodies as one TiddlyWiki plugin", () => {
  const A = "a".repeat(40), B = "b".repeat(40), GLYPHS = "glyphs/game-icons";
  const e = (name: string, text: string, commit: string | null = A, more: Partial<LibraryEntryMeta> = {}): LibraryEntryMeta => {
    const cid = sha256HexSync(text);
    return { cid, name, kind: GLYPHS, size: text.length, mediaType: shelfMediaType(name), integrity: niUriSha256FromHex(cid), ...(commit ? { rests: { realm: "library", commit, path: shelfPath(GLYPHS, name) } } : {}), ...more };
  };
  const told = ({ kind: _k, mediaType: _m, ...line }: LibraryEntryMeta) => line;
  const byName = <T extends { name: string }>(list: readonly T[]): T[] => [...list].sort((a, b) => a.name.localeCompare(b.name));

  test("★ an icon's entry stands at its glyph address and wears the house's pointer; the shared commit stands once; every line reads back ★", () => {
    const entries = [
      e("lorc-quill.svg", "<svg>q</svg>", A, { origin: "https://x/lorc/quill.svg", licence: "CC-BY-3.0", fields: { artist: "lorc", tags: "write [[old school]]" } }),
      e("lorc-anvil.svg", "<svg>a</svg>", A, { fields: { artist: "lorc" } }),
      e("delapouite-bow.svg", "<svg>b</svg>", B, { fields: { artist: "delapouite" } }),
      e("loose.svg", "<svg>l</svg>", null),
    ];
    const text = renderShelfCatalogue(GLYPHS, entries);
    const plugin = JSON.parse(text) as { tiddlers: Record<string, Record<string, string>> };
    expect(Object.keys(plugin.tiddlers)).toEqual(["lar:///game-icons.delapouite.bow", "lar:///game-icons.lorc.anvil", "lar:///game-icons.lorc.quill", "lar:///glyphs.game-icons.loose"]);
    expect(plugin.tiddlers["lar:///game-icons.lorc.quill"]).toEqual({
      type: "image/svg+xml", _is_skinny: "yes", textCid: entries[0]!.cid, size: "12", rests: "shelves/glyphs/game-icons/lorc-quill.svg",
      source: "https://x/lorc/quill.svg", licence: "CC-BY-3.0", artist: "lorc", tags: "lar:///ha.ka.ba/lares/library/glyphs/game-icons write [[old school]]",
    });
    expect(text.split(A).length - 1, "the commit most bodies share stands once").toBe(1);
    expect(plugin.tiddlers["lar:///game-icons.delapouite.bow"]!["rests"], "another commit spells its own pin whole").toBe(`library@${B}:shelves/glyphs/game-icons/delapouite-bow.svg`);
    const back = parseShelfCatalogue(text)!;
    expect(back.unread).toEqual([]);
    expect(byName(back.lines)).toEqual(byName(entries).map(told));
    expect(renderShelfCatalogue(GLYPHS, [...entries].reverse()), "the same bodies write the same bytes in any order").toBe(text);
    expect(text.split("\n").filter((l) => l.startsWith('"lar:')), "one line per body").toHaveLength(4);
    expect(text + renderCatalogueMeta(GLYPHS), "no counting number names a catalogue").not.toMatch(/version/);
  });

  test("★ an entry spells its digest once: a pointer's `textCid`, or the `ni:` anchor of a body that rides as text; the page says how a stranger checks each ★", () => {
    const text = renderShelfCatalogue("a/b", [{ ...e("x.svg", "<svg/>"), kind: "a/b" }, { ...e("y.txt", "words"), kind: "a/b" }]);
    const { tiddlers } = JSON.parse(text) as { tiddlers: Record<string, Record<string, string>> };
    expect([tiddlers["lar:///a.b.x"]!["textCid"], "anchor" in tiddlers["lar:///a.b.x"]!]).toEqual([sha256HexSync("<svg/>"), false]);
    expect([tiddlers["lar:///a.b.y"]!["anchor"], "textCid" in tiddlers["lar:///a.b.y"]!]).toEqual([niUriSha256FromHex(sha256HexSync("words")), false]);
    expect(parseShelfCatalogue(text)!.lines.map((l) => [l.name, l.cid, l.integrity])).toEqual([["x.svg", "<svg/>"], ["y.txt", "words"]].map(([n, t]) => [n, sha256HexSync(t!), niUriSha256FromHex(sha256HexSync(t!))]));
    const page = renderIndexPage("a/b", niUriSha256FromHex(sha256HexSync(text)));
    for (const word of ["sha256sum", "textCid", "anchor"]) expect(page).toContain(word);
  });

  test("★ an address takes a body's last three facts; two names that spell one title both keep what sets them apart ★", () => {
    const titles = (kind: string, ...names: string[]) => names.map((n) => entryTitles(kind, names.map((name) => ({ name }))).get(n));
    expect(titles("oracles/e-jing", "hexagram-01.mem")).toEqual(["lar:///oracles.e-jing.hexagram-01"]);
    expect(entryTitles(GLYPHS, [{ name: "carl-olsen-flame.svg", fields: { artist: "carl-olsen" } }]).get("carl-olsen-flame.svg")).toBe("lar:///game-icons.carl-olsen.flame");
    expect(titles("kumulipo", "kumulipo-beckwith.mem")).toEqual(["lar:///kumulipo.kumulipo-beckwith"]);
    expect(titles("books/twain", "The Fly by Mark Twain.txt", "Où.txt")).toEqual(["lar:///books.twain.the-fly-by-mark-twain", "lar:///books.twain.ou"]);
    expect(titles("a/b", "x.txt", "x.mem", "y.txt")).toEqual(["lar:///a.b.x-txt", "lar:///a.b.x-mem", "lar:///a.b.y"]);
    const tied = titles("a/b", "x y.txt", "x-y.txt", "易.txt");
    expect(new Set(tied).size).toBe(3);
    for (const t of tied) expect(t).toMatch(/^lar:\/\/\/a\.b\.[a-z0-9-]+$/);
  });

  test("an entry that names its bytes two ways, or describes no body, reads as unread; text that holds no plugin reads as null", () => {
    const text = renderShelfCatalogue(GLYPHS, [e("lorc-quill.svg", "q"), e("lorc-anvil.svg", "a")]);
    const read = parseShelfCatalogue(text.replace(`"textCid":"${sha256HexSync("q")}"`, `"textCid":"${sha256HexSync("q")}","anchor":"${niUriSha256FromHex(sha256HexSync("other"))}"`))!;
    expect([read.lines.map((l) => l.name), read.unread]).toEqual([["lorc-anvil.svg"], ["lar:///glyphs.game-icons.lorc-quill"]]);
    for (const none of ["", "{}", "[]", "null", "| Name |"]) expect(parseShelfCatalogue(none), none).toBeNull();
  });

  test("a manifest's word rides unless the catalogue writes that field itself", () => {
    for (const good of ["artist", "glyph-name", "site-tags", "tags"]) expect(isCatalogueField(good), good).toBe(true);
    for (const own of ["title", "text", "version", "plugin-type", "module-type", "textCid", "rests", "source", "shelf", "A b"]) expect(isCatalogueField(own), own).toBe(false);
  });

  test("★ a page names its catalogue by anchor, and the read answers only bytes that hash to it ★", async () => {
    const text = renderShelfCatalogue(GLYPHS, [e("lorc-quill.svg", "q")]), bytes = new TextEncoder().encode(text);
    const cid = sha256HexBytesSync(bytes), page = renderIndexPage(GLYPHS, niUriSha256FromHex(cid));
    expect(catalogueCidOf(page)).toBe(cid);
    expect((await readShelfIndex(page, async (c) => (c === cid ? bytes : null))).lines.map((l) => l.name)).toEqual(["lorc-quill.svg"]);
    expect(await readShelfIndex(page, async () => null)).toMatchObject({ lines: [], why: expect.stringContaining("serves no bytes") });
    expect(await readShelfIndex(page, async () => new TextEncoder().encode("{}"))).toMatchObject({ lines: [], why: expect.stringContaining("miss the anchor") });
  });
});
