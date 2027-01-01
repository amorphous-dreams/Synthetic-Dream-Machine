/**
 * a-new-folder-reaches-the-house: ANA LAYS WIKI FOLDERS ON DISK WHILE HER HOUSE STANDS, on one real vessel, with one restart (N12).
 *
 *   N1 RED: two files laid at once in a new folder both read as pages of one new wiki, and a file added later arrives as well
 *   N2 RED: a folder in a realm nobody had yet founds that realm's wiki
 *   N3 RED: a folder whose name no wiki can wear gets named to a person, and founds nothing
 *   N9 RED: a pour asked again names a file damaged since, and lets it go once she mends it
 *   N4 a wiki founded by the act stands once, though the house lays its folder itself; the control for N1
 *   N5 a wiki she retires stays gone while its files leave the disk one by one
 *   N7 RED: a retired wiki's name takes new words in a fresh folder, and an edit there by hand gets heard
 *   N8 RED: a backup laid over a wiki's folder in one breath gets read, and an edit there by hand gets heard
 *   N11 RED: a wiki retired and made again by the act draws its first page to disk, and reads an edit there by hand
 *   N10 a standing wiki's folder that leaves and comes back keeps every agreement its files reached; the control for N7
 *   N12 RED: a retired wiki's name takes a fresh folder while the house stands down, and the start reads it; a second one with no late agreement controls it
 *   N6 a folder laid for Ben while Ana holds the seat arrives once Ben takes it
 *
 * Canon: lar:///ha.ka.ba/lararium/api/disk-projection
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { setAsideRetiredWiki, syncedTreeDir } from "../../dist/src/index.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

describe("a wiki folder laid in a standing house", () => {
  let two: TwoFaces, shelf: string, kept: { readonly file: string; readonly bytes: string };
  const LONG = { timeout: 60_000, interval: 250 };
  const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const line = JSON.parse(await two.place(verb, args)) as { status: string; results?: { summary?: { output?: Record<string, unknown> } }; output?: Record<string, unknown>; errorMessage?: string };
    if (line.status !== "done") throw new Error(line.errorMessage ?? JSON.stringify(line).slice(0, 800));
    return line.results?.summary?.output ?? line.output ?? {};
  };
  /** The ids of the wikis Ana calls `word`. */
  const idsOf = async (word: string): Promise<string[]> => ((await ask("list-wikis", {}))["wikis"] as Array<{ slug: string; called?: string }>).filter((w) => w.called === word).map((w) => w.slug);
  const named = async (word: string): Promise<number> => (await idsOf(word)).length;
  /** A verb placed bare takes an id; a person's word turns into one at the call door. */
  const retire = async (word: string, count: number): Promise<Record<string, unknown>> => ask("retire-wiki", { slug: (await idsOf(word))[0], force: true, count });
  const reads = (wiki: string, page: string): Promise<string> => two.call({ title: `lar://${wiki}/#${page}` });
  const lay = (dir: string, page: string, text: string): void => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `${page}.tid`), `title: ${page}\n\n${text}\n`); };
  /** The house's resting agreement on the file at `path`, as it stands on disk. */
  const agreementOn = (path: string): { readonly file: string; readonly bytes: string } => {
    const at = syncedTreeDir(join(two.root, "hearth", "checkpoints", "projection"));
    for (const leaf of readdirSync(at, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".json"))) {
      const bytes = readFileSync(join(at, leaf), "utf8");
      if ((JSON.parse(bytes) as { path?: string }).path === path) return { file: join(at, leaf), bytes };
    }
    throw new Error(`no agreement rests for ${path}`);
  };
  beforeAll(async () => {
    two = await standTwoFaces();
    await two.wear(0);
    await two.seat();
    await two.vessel.poolSettled();
    shelf = join(two.root, "faces", readdirSync(join(two.root, "faces")).find((f) => f.includes("ana"))!, "wikis");
  });
  afterAll(async () => { await two?.close(); });

  test("N1 RED two files laid at once read as pages of one new wiki, and a later one arrives", async () => {
    lay(join(shelf, "plot"), "Bean", "ana plants a bean");
    lay(join(shelf, "plot"), "Pea", "ana plants a pea");
    await expect.poll(() => reads("plot", "Bean"), LONG).toContain("ana plants a bean");
    await expect.poll(() => reads("plot", "Pea"), LONG).toContain("ana plants a pea");
    lay(join(shelf, "plot", "bed"), "Leek", "ana plants a leek");
    await expect.poll(() => reads("plot", "Leek"), LONG).toContain("ana plants a leek");
    expect(await named("plot")).toBe(1);
  });

  test("N2 RED a folder in a realm nobody had yet founds that realm's wiki", async () => {
    lay(join(two.root, "realms", "orchard", "wikis", "orchard"), "Pear", "a pear tree");
    await expect.poll(() => reads("orchard", "Pear"), LONG).toContain("a pear tree");
    expect(await named("orchard")).toBe(1);
  });

  test("N3 RED a folder whose name no wiki can wear gets named, and founds nothing", async () => {
    const before = ((await ask("list-wikis", {}))["wikis"] as unknown[]).length;
    lay(join(shelf, "My Notes"), "One", "a note");
    expect((await two.vessel.poolSettled()).leaves.find((l) => l.slug === "My Notes")?.failed).toMatch(/names no wiki slug/);
    expect(((await ask("list-wikis", {}))["wikis"] as unknown[]).length).toBe(before);
  });

  test("N9 RED a pour asked again names a file damaged since, and lets it go once a person mends it", async () => {
    const hurt = join(shelf, "daemon", "hurt.tid"), unread = async (): Promise<string[]> => (await two.vessel.poolSettled()).leaves.flatMap((l) => (l.reading?.left ?? []).map((f) => basename(f.file)));
    mkdirSync(dirname(hurt), { recursive: true });
    expect(await unread()).toEqual([]);
    writeFileSync(hurt, Buffer.concat([Buffer.from("title: hurt\n\n"), Buffer.from([0xff, 0xfe, 0xe9])]));
    expect(await unread()).toEqual(["hurt.tid"]);
    writeFileSync(hurt, "title: hurt\n\nmended by hand\n");
    expect(await unread()).toEqual([]);
  });

  test("N4 a wiki founded by the act stands once, though the house lays its folder", async () => {
    await ask("init-wiki", { slug: "meadow" });
    expect(await two.call({ title: "lar://meadow/#Clover", text: "by the act" }, "put")).toContain('"status":"done"');
    await expect.poll(() => existsSync(join(two.root, "realms", "meadow", "wikis", "meadow")), LONG).toBe(true);
    const settled = await two.vessel.poolSettled();
    const [meadow] = await idsOf("meadow");
    expect(settled.leaves.filter((l) => l.slug === meadow).map((l) => l.failed)).toEqual([undefined]);
    expect(await named("meadow")).toBe(1);
    expect(await reads("meadow", "Clover")).toContain("by the act");
  });

  test("N5 a retired wiki stays gone while its files leave the disk one by one", async () => {
    kept = agreementOn(join(shelf, "plot", "Bean.tid"));
    expect(await retire("plot", 3)).toMatchObject({ status: "retired" });
    // `lares wiki retire` sets the folder aside once the verb answers (`setAsideFolderOf`), from the terminal's own side.
    expect(setAsideRetiredWiki(two.root, "plot", basename(dirname(shelf)))?.to).toMatch(/plot\.retired-[0-9a-f]+$/);
    for (const folder of readdirSync(shelf).filter((f) => f.startsWith("plot"))) {
      for (const rel of readdirSync(join(shelf, folder), { recursive: true, encoding: "utf8" })) if (rel.endsWith(".tid")) { rmSync(join(shelf, folder, rel)); await two.vessel.poolSettled(); }
    }
    expect(await named("plot")).toBe(0);
  });

  test("N7 RED a retired wiki's name takes new words in a fresh folder, and a hand's edit there gets heard", async () => {
    // The retired wiki's own agreement on this very path, landing late: the new wiki agreed to nothing yet.
    writeFileSync(kept.file, kept.bytes);
    lay(join(shelf, "plot"), "Bean", "a new year's bean");
    await expect.poll(() => reads("plot", "Bean"), LONG).toContain("a new year's bean");
    expect(await reads("plot", "Pea"), "nothing of the retired wiki returns").not.toContain("ana plants a pea");
    lay(join(shelf, "plot"), "Bean", "the bean grew by hand");
    await expect.poll(() => reads("plot", "Bean"), LONG).toContain("the bean grew by hand");
    expect(await named("plot")).toBe(1);
  });

  test("N8 RED a backup laid over a wiki's folder in one breath gets read, and a hand's edit there still gets heard", async () => {
    const plot = join(shelf, "plot");
    rmSync(plot, { recursive: true });
    lay(plot, "Bean", "the bean from the backup");
    await expect.poll(() => reads("plot", "Bean"), LONG).toContain("the bean from the backup");
    lay(plot, "Bean", "the bean after the backup");
    await expect.poll(() => reads("plot", "Bean"), LONG).toContain("the bean after the backup");
    expect(await named("plot")).toBe(1);
  });

  test("N11 RED a wiki retired and made again by the act draws its first page to disk, and reads a hand's edit there", async () => {
    const folder = join(two.root, "realms", "meadow", "wikis", "meadow"), file = join(folder, "Clover.tid");
    await expect.poll(() => { try { return agreementOn(file).bytes; } catch { return ""; } }, LONG).not.toBe("");
    const old = agreementOn(file);
    expect(await retire("meadow", 1)).toMatchObject({ status: "retired" });
    setAsideRetiredWiki(two.root, "meadow", basename(dirname(shelf)));
    writeFileSync(old.file, old.bytes);   // the retired wiki's agreement, landing late
    await ask("init-wiki", { slug: "meadow" });
    expect(await two.call({ title: "lar://meadow/#Clover", text: "a second spring" }, "put")).toContain('"status":"done"');
    await expect.poll(() => { try { return readFileSync(file, "utf8"); } catch { return ""; } }, LONG).toContain("a second spring");
    writeFileSync(file, readFileSync(file, "utf8").replace("a second spring", "a spring by hand"));
    await expect.poll(() => reads("meadow", "Clover"), LONG).toContain("a spring by hand");
  });

  test("N10 a standing wiki's folder that leaves and comes back keeps every agreement its files reached", async () => {
    const plot = join(shelf, "plot"), aside = join(two.root, "plot-lent"), before = agreementOn(join(plot, "Bean.tid")).bytes;
    renameSync(plot, aside);
    await two.vessel.poolSettled();
    renameSync(aside, plot);
    await two.vessel.poolSettled();
    expect(agreementOn(join(plot, "Bean.tid")).bytes).toBe(before);
    expect(await reads("plot", "Bean")).toContain("the bean after the backup");
    expect(await named("plot")).toBe(1);
  });

  test("N12 RED a retired wiki's name takes a fresh folder while the house stands down, and the start reads it", async () => {
    const fern = (wiki: string): string => join(shelf, wiki, "Fern.tid"), old: Record<string, ReturnType<typeof agreementOn>> = {};
    for (const wiki of ["glade", "heath"]) {
      lay(join(shelf, wiki), "Fern", `an old fern of ${wiki}`);
      await expect.poll(() => { try { return agreementOn(fern(wiki)).bytes; } catch { return ""; } }, LONG).not.toBe("");
      old[wiki] = agreementOn(fern(wiki));
      expect(await retire(wiki, 1)).toMatchObject({ status: "retired" });
      setAsideRetiredWiki(two.root, wiki, basename(dirname(shelf)));
    }
    await two.vessel.teardown();
    writeFileSync(old["glade"]!.file, old["glade"]!.bytes);   // the retired wiki's agreement, landing late
    for (const wiki of ["glade", "heath"]) lay(join(shelf, wiki), "Fern", `a new fern of ${wiki}`);
    await two.standAgain();
    await two.vessel.poolSettled();
    for (const wiki of ["heath", "glade"]) await expect.poll(() => reads(wiki, "Fern"), LONG).toContain(`a new fern of ${wiki}`);
  });

  test("N6 a folder laid for a face beside the seat arrives once that face takes the seat", async () => {
    const his = join(two.root, "faces", readdirSync(join(two.root, "faces")).find((f) => f.includes("ben"))!, "wikis");
    lay(join(his, "pond"), "Frog", "ben met a frog");
    await two.vessel.poolSettled();
    expect(await named("pond"), "Ana's list never names it").toBe(0);
    await two.wear(1);
    await two.seat();
    await two.vessel.poolSettled();
    await expect.poll(() => reads("pond", "Frog"), LONG).toContain("ben met a frog");
  });
});
