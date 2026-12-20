/**
 * Any lawful root sites at its own path (operator: "any path root reads; three terms read best"). A `lar:` title whose root
 * holds one word or two terms rests as a file through the real projector beside the three-term control; a fragment, a `.`,
 * `..` or blank segment owns no file; a file that states its title keeps it; a plain title wanting the same path walks the
 * one uniquifier.
 */
import { describe, expect, test, afterEach } from "vitest";
import { mkdtempSync, rmSync, existsSync, mkdirSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { carrierBaseRelPath, siteFileToTitle } from "../src/bag-paths.js";
import { LarDiskProjector } from "../src/disk-projector.js";

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

const flushOf = (projector: LarDiskProjector) =>
  (projector as unknown as { flush: (b: string, u: string) => Promise<void> }).flush.bind(projector);

describe("a loose root sites by the one siting function", () => {
  test("a one-word root and a two-term root site at their own path; the three-term control stands as before", () => {
    expect(carrierBaseRelPath("lar:///notes/x")).toBe("notes/x");
    expect(carrierBaseRelPath("lar:///two.terms/x/y")).toBe("two.terms/x/y");
    expect(carrierBaseRelPath("lar:///qa.control.page/x")).toBe("qa.control.page/x");
  });

  test("a fragment, a dot segment, a blank segment, the bag declaration word and the bare scheme own no file", () => {
    for (const uri of ["lar:///notes/x#/slot", "lar:///notes/../x", "lar:///notes/./x", "lar:///notes//x", "lar:///notes/x/", "lar:///meta", "lar:///", "lar:///notes\\x/y"]) {
      expect(carrierBaseRelPath(uri), uri).toBeNull();
    }
  });
});

describe("a root with rooms beneath it", () => {
  test("lar:///notes sites as notes beside the folder notes/, and the pair rests through the projector", async () => {
    root = mkdtempSync(join(tmpdir(), "lar-any-root-rooms-"));
    const dir = join(root, "bags", "crossroads");
    const projector = new LarDiskProjector({ mirrors: [{ bagId: "crossroads", mirrorRoot: dir }], carrierFileFn: async () => ({ ext: ".mem", body: "a body\n" }) });
    expect(carrierBaseRelPath("lar:///notes")).toBe("notes");
    const flush = flushOf(projector);
    await flush("crossroads", "lar:///notes");
    await flush("crossroads", "lar:///notes/x");
    expect(readdirSync(dir).sort()).toEqual(["notes", "notes.mem"]);
    expect(existsSync(join(dir, "notes/x.mem"))).toBe(true);
  });

  test("a plain title `notes` on a title-path mirror walks the uniquifier beside lar:///notes", async () => {
    root = mkdtempSync(join(tmpdir(), "lar-any-root-rooms-plain-"));
    const dir = join(root, "bags", "kahua");
    const projector = new LarDiskProjector({ mirrors: [{ bagId: "kahua", mirrorRoot: dir, titlePaths: true }], carrierFileFn: async (uri: string) => ({ ext: ".tid", body: `title: ${uri}\n\nwords\n` }) });
    const flush = flushOf(projector);
    await flush("kahua", "lar:///notes");
    await flush("kahua", "notes");
    expect(readdirSync(dir).filter((f) => f.endsWith(".tid")).sort()).toEqual(["notes.tid", "notes_1.tid"]);
  });
});

describe("a loose root rests through the real projector", () => {
  const rig = (): { projector: LarDiskProjector; dir: string } => {
    root = mkdtempSync(join(tmpdir(), "lar-any-root-"));
    const dir = join(root, "bags", "crossroads");
    const projector = new LarDiskProjector({ mirrors: [{ bagId: "crossroads", mirrorRoot: dir }], carrierFileFn: async () => ({ ext: ".mem", body: "a body\n" }) });
    return { projector, dir };
  };

  test("RED: lar:///notes/x gets its file, as the three-term control does", async () => {
    const { projector, dir } = rig();
    const flush = flushOf(projector);
    await flush("crossroads", "lar:///notes/x");
    await flush("crossroads", "lar:///two.terms/y");
    await flush("crossroads", "lar:///qa.control.page/x");
    expect(existsSync(join(dir, "notes/x.mem"))).toBe(true);
    expect(existsSync(join(dir, "two.terms/y.mem"))).toBe(true);
    expect(existsSync(join(dir, "qa.control.page/x.mem"))).toBe(true);
  });

  test("the answer's file reading comes from the projector: a file where one stands, a reason where none does", async () => {
    const { projector } = rig();
    const flush = flushOf(projector);
    await flush("crossroads", "lar:///notes/x");
    await flush("crossroads", "lar:///notes/../x");
    expect(await projector.fileOf("lar:///notes/x")).toEqual({ files: [expect.stringContaining("notes/x.mem")] });
    expect(await projector.fileOf("lar:///notes/../x")).toMatchObject({ why: expect.stringContaining("owns no file") });
    expect(await projector.fileOf("lar:///notes/never-flushed")).toMatchObject({ why: expect.stringContaining("no mirror holds a file") });
  });

  test("a title that owns no file writes none", async () => {
    const { projector, dir } = rig();
    await flushOf(projector)("crossroads", "lar:///notes/../x");
    expect(existsSync(dir) ? readdirSync(dir) : []).toEqual([]);
  });
});

describe("the way back keeps a stated title and never guesses a loose root", () => {
  test("a file that states its loose lar: title at its own path keeps that title; one that states another refuses", () => {
    root = mkdtempSync(join(tmpdir(), "lar-any-root-back-"));
    const plane = join(root, "bags");
    mkdirSync(join(plane, "crossroads", "notes"), { recursive: true });
    const own = join(plane, "crossroads", "notes", "x.tid");
    writeFileSync(own, "title: lar:///notes/x\n\nwords\n");
    expect(siteFileToTitle({ planeDir: plane }, own)).toEqual({ title: "lar:///notes/x", by: "in-band" });
    const other = join(plane, "crossroads", "notes", "y.tid");
    writeFileSync(other, "title: lar:///notes/x\n\nwords\n");
    expect(siteFileToTitle({ planeDir: plane }, other)).toMatchObject({ why: expect.stringContaining("not here") });
  });

  test("a file that states none keeps today's reading: the filename, never a lar: guess", () => {
    root = mkdtempSync(join(tmpdir(), "lar-any-root-none-"));
    const plane = join(root, "bags");
    mkdirSync(join(plane, "crossroads", "notes"), { recursive: true });
    const file = join(plane, "crossroads", "notes", "z.tid");
    writeFileSync(file, "tags: a\n\nwords\n");
    const siting = siteFileToTitle({ planeDir: plane }, file);
    expect(siting).toMatchObject({ title: expect.not.stringContaining("lar:") });
  });
});

describe("a plain title wanting the same path walks the uniquifier", () => {
  test("notes/x on a title-path mirror beside lar:///notes/x rests at notes/x_1", async () => {
    root = mkdtempSync(join(tmpdir(), "lar-any-root-uniq-"));
    const dir = join(root, "bags", "kahua");
    const projector = new LarDiskProjector({ mirrors: [{ bagId: "kahua", mirrorRoot: dir, titlePaths: true }], carrierFileFn: async (uri: string) => ({ ext: ".tid", body: `title: ${uri}\n\nwords\n` }) });
    const flush = flushOf(projector);
    await flush("kahua", "lar:///notes/x");
    await flush("kahua", "notes/x");
    expect(existsSync(join(dir, "notes/x.tid"))).toBe(true);
    expect(existsSync(join(dir, "notes/x_1.tid"))).toBe(true);
    await flush("kahua", "notes/x");
    expect(readdirSync(join(dir, "notes")).sort()).toEqual(["x.tid", "x_1.tid"]);
  });
});
