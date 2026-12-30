/**
 * ruled-siting — a `$:/config/FileSystemPaths` rule sites a carrier, and the projector honours it.
 *
 * The render shore (`exportCarrierFile`) hands back `relPath` ONLY when a siting rule reached the
 * title; the projector then writes there, remembers the siting per mirror (the stock adaptor's
 * `$tw.boot.files` memory), unlinks the previous files when a rule moves a carrier (each read first:
 * `shore-unlink-reads-first.test.ts`), and unlinks
 * at the remembered path on delete — when the tiddler is gone and no rule can be re-run. With no
 * rule the address siting rule sites `lar:///w.w.w/…` at its uri-path, as before.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/disk-projection
 */

import { describe, test, expect, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LarDiskProjector } from "./view-projector.js";
import type { CarrierFile } from "@lararium/tw5";

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

const URI = "lar:///ha.ka.ba/lares/parity/note";
type Flushable = { flush: (b: string, u: string) => Promise<void>; _scheduleUnlinkByTitle: (t: string) => Promise<void> };

function rig(file: () => CarrierFile | null): { projector: Flushable; root: string } {
  root = mkdtempSync(join(tmpdir(), "lar-ruled-siting-"));
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: "lararium", mirrorRoot: root }],
    carrierFileFn: async () => file(),
  }) as unknown as Flushable;
  return { projector, root };
}

describe("ruled siting — the projector sites where the FileSystemPaths rule says", () => {
  test("★ a ruled relPath wins over the address siting rule ★", async () => {
    const { projector, root } = rig(() => ({ ext: ".md", body: "# note", metaBody: "type: text/markdown\n", relPath: "notes/note.md" }));
    await projector.flush("lararium", URI);
    expect(existsSync(join(root, "notes/note.md"))).toBe(true);
    expect(existsSync(join(root, "notes/note.md.meta"))).toBe(true);
    expect(existsSync(join(root, "ha.ka.ba/lares/parity/note.md"))).toBe(false);
  });

  test("no rule: the address siting rule sites the uri-path, as before", async () => {
    const { projector, root } = rig(() => ({ ext: ".md", body: "# note", metaBody: "type: text/markdown\n" }));
    await projector.flush("lararium", URI);
    expect(readFileSync(join(root, "ha.ka.ba/lares/parity/note.md"), "utf8")).toBe("# note");
  });

  test("a rule that moves a carrier unlinks its previous files (cleanupTiddlerFiles)", async () => {
    let relPath: string | undefined = "a/note.md";
    const { projector, root } = rig(() => ({ ext: ".md", body: "# note", metaBody: "type: text/markdown\n", ...(relPath ? { relPath } : {}) }));
    await projector.flush("lararium", URI);
    expect(existsSync(join(root, "a/note.md"))).toBe(true);
    relPath = "b/note.md";
    await projector.flush("lararium", URI);
    expect(existsSync(join(root, "b/note.md"))).toBe(true);
    expect(existsSync(join(root, "a/note.md"))).toBe(false);
    expect(existsSync(join(root, "a/note.md.meta"))).toBe(false);
  });

  test("★ a delete unlinks at the REMEMBERED siting — the rule cannot be re-run for a gone tiddler ★", async () => {
    const { projector, root } = rig(() => ({ ext: ".md", body: "# note", metaBody: "type: text/markdown\n", relPath: "notes/note.md" }));
    await projector.flush("lararium", URI);
    await projector._scheduleUnlinkByTitle(URI);
    expect(existsSync(join(root, "notes/note.md"))).toBe(false);
    expect(existsSync(join(root, "notes/note.md.meta"))).toBe(false);
  });

  test("a ruled path that escapes the mirror is refused by the disk ward, loudly", async () => {
    const refusals: string[] = [];
    root = mkdtempSync(join(tmpdir(), "lar-ruled-siting-"));
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: "lararium", mirrorRoot: root }],
      carrierFileFn: async () => ({ ext: ".md", body: "# note", relPath: "../escape.md" }),
      onRefusal: (r) => refusals.push(r.reason),
    }) as unknown as Flushable;
    await projector.flush("lararium", URI);
    expect(refusals).toHaveLength(1);
    expect(existsSync(join(root, "..", "escape.md"))).toBe(false);
  });
});

describe("a page's file stays where a person put it", () => {
  const PAGE = "Groceries for Luau", FILE = "ha.ka.ba/notes/shopping.tid";
  const page = (text: string, relPath?: string): CarrierFile => ({ ext: ".tid", body: `title: ${PAGE}\n\n${text}`, defaultRelPath: `${PAGE}.tid`, ...(relPath ? { relPath } : {}) }) as CarrierFile;
  const files = (at: string): string[] => (readdirSync(at, { recursive: true }) as string[]).filter((f) => f.endsWith(".tid")).sort();
  const found = (at: string): string => { const file = join(at, FILE); mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, page("poi").body as string); return file; };

  test("the wave names the file it found, so the house draws there and founds no second file; a rule still leads", async () => {
    let now = page("poi");
    const { projector, root } = rig(() => now);
    const file = found(root);
    expect((projector as unknown as { foundAt(b: string, u: string, f: string): boolean }).foundAt("lararium", PAGE, file)).toBe(true);
    await projector.flush("lararium", PAGE);
    now = page("poi and lomi");
    await projector.flush("lararium", PAGE);
    expect(files(root)).toEqual([FILE]);
    expect(readFileSync(file, "utf8")).toContain("poi and lomi");
    now = page("poi and lomi", "ruled/groceries.tid");
    await projector.flush("lararium", PAGE);
    expect(files(root)).toEqual(["ruled/groceries.tid"]);
  });

  test("a found file in another form stays, and nothing writes beside it, until the house proves it holds those words", async () => {
    const { projector, root } = rig(() => page("newer words"));
    const file = join(root, "ha.ka.ba/notes/shopping.json"), words = JSON.stringify([{ title: PAGE, text: "only here" }]);
    mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, words);
    (projector as unknown as { foundAt(b: string, u: string, f: string): boolean }).foundAt("lararium", PAGE, file);
    await projector.flush("lararium", PAGE);
    expect(readFileSync(file, "utf8")).toBe(words);
    expect(files(root)).toEqual([]);
  });

  test("CONTROL: with no file found, the page takes its title's own place", async () => {
    const { projector, root } = rig(() => page("poi"));
    await projector.flush("lararium", PAGE);
    expect(files(root)).toEqual([`${PAGE}.tid`]);
  });

  test("a file outside the mirror gives the page no place", () => {
    const { projector } = rig(() => page("poi"));
    expect((projector as unknown as { foundAt(b: string, u: string, f: string): boolean }).foundAt("lararium", PAGE, "/elsewhere/shopping.tid")).toBe(false);
  });
});
