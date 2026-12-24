/**
 * library-tier — the pure law of the library realm's shelves: the reference grammar (a shelf, a body by
 * pet-name, a body by cid) and the index table each kind's carrier holds.
 */
import { describe, expect, test } from "vitest";
import {
  cidFromAnchor, libraryIndexTitle, libraryRef, parseLibraryRef, parseShelfTable, renderShelfTable,
  type LibraryEntryMeta,
} from "../src/library-tier.js";
import { niUriSha256FromHex, sha256HexSync } from "../src/crypto.js";

describe("the reference grammar", () => {
  const cid = sha256HexSync("a body");

  test("★ library:<kind> names the shelf; <kind>/<name> a body by pet-name; <kind>/<cid> the same body by cid ★", () => {
    expect(parseLibraryRef("library:Kumulipo")).toEqual({ kind: "kumulipo" });
    expect(parseLibraryRef("library:e-jing/e-jing-a-ling-thing.html")).toEqual({ kind: "e-jing", name: "e-jing-a-ling-thing.html" });
    expect(parseLibraryRef("library:mark-twain/The Fly by Mark Twain.txt")).toEqual({ kind: "mark-twain", name: "The Fly by Mark Twain.txt" });
    expect(parseLibraryRef(`library:kumulipo/${cid.toUpperCase()}`)).toEqual({ kind: "kumulipo", cid });
  });

  test("★ anything that could walk out of a shelf reads null ★", () => {
    for (const bad of ["library:", "library:../x", "library:a/../b", "library:a/b/c", "library:a/.git", "library:a/", "library:a/ x", "bags/lararium", 7, null]) {
      expect(parseLibraryRef(bad), String(bad)).toBeNull();
    }
  });

  test("refs and index titles format as the carriers name them", () => {
    expect(libraryRef("kumulipo")).toBe("library:kumulipo");
    expect(libraryRef("kumulipo", "kumulipo-beckwith.mem")).toBe("library:kumulipo/kumulipo-beckwith.mem");
    expect(libraryIndexTitle("kumulipo")).toBe("lar:///ha.ka.ba/lares/library/kumulipo");
  });
});

describe("the index table", () => {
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
    const lines = parseShelfTable(`! Library — x\n\n${table}\n`);
    expect(lines.map((r) => [r.name, r.size, r.origin, r.licence])).toEqual([
      ["are-discordians-serious.mem", 4817, undefined, undefined],
      ["WHAT IS MAN by Mark Twain.txt", 570110, "Project Gutenberg", undefined],
    ]);
    expect(lines[0]!.cid).toMatch(/^[0-9a-f]{64}$/);
  });

  test("★ render → parse round-trips every line, a `|` in a cell included ★", () => {
    const e = (name: string, text: string, more: Partial<LibraryEntryMeta> = {}): LibraryEntryMeta => {
      const cid = sha256HexSync(text);
      return { cid, name, kind: "k", size: text.length, mediaType: "text/plain", integrity: niUriSha256FromHex(cid), ...more };
    };
    const entries = [e("b.txt", "bb", { origin: "a | b", licence: "public domain" }), e("a.txt", "a")];
    const lines = parseShelfTable(renderShelfTable(entries));
    expect(lines.map((r) => r.name)).toEqual(["a.txt", "b.txt"]);
    expect(lines[1]).toEqual({ name: "b.txt", size: 2, cid: entries[0]!.cid, integrity: entries[0]!.integrity, origin: "a | b", licence: "public domain" });
  });
});
