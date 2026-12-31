/**
 * a-folder-comes-back-edited — ANA'S WIKI FOLDER LEAVES AND COMES BACK EDITED WHILE THE HOUSE STANDS, as a folder carried to another
 * machine on a stick does. One real vessel, its real watch, no restart.
 *
 *   F1  an edited page, a new page and a page nobody touched come back: her edit arrives, and no older word covers it on disk or in the wiki
 *   F2  a page she took out of the folder while it stood away waits on her hand, named by the house's list; the rest stay
 *   F3  the house writes one page while the folder stands away, and she edits another there: both words stand
 *   F4  both hands change one page meanwhile: neither word goes without a trace
 *   F5  the folder comes back after its wiki retired: her edited words begin the wiki anew, and nothing of the retired one returns
 *
 * Canon: lar:///ha.ka.ba/lararium/api/disk-projection
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { setAsideRetiredWiki } from "../../dist/src/index.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

describe("a wiki folder that leaves and comes back edited", () => {
  let two: TwoFaces, shelf: string, plot: string, away: string;
  const LONG = { timeout: 30_000, interval: 250 };
  const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const line = JSON.parse(await two.place(verb, args)) as { status: string; results?: { summary?: { output?: Record<string, unknown> } }; output?: Record<string, unknown>; errorMessage?: string };
    if (line.status !== "done") throw new Error(`${verb}: ${line.errorMessage ?? line.status}`);
    return line.results?.summary?.output ?? line.output ?? {};
  };
  const reads = (page: string): Promise<string> => two.call({ title: `lar://plot/#${page}` });
  const lay = (dir: string, page: string, text: string): void => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `${page}.tid`), `title: ${page}\n\n${text}\n`); };
  const onDisk = (page: string): string => { const at = join(plot, `${page}.tid`); return existsSync(at) ? readFileSync(at, "utf8") : "(no file)"; };
  /** An edit by hand in the file as it stands, its other fields kept. */
  const edits = (dir: string, page: string, from: string, to: string): void => {
    const at = join(dir, `${page}.tid`), text = readFileSync(at, "utf8");
    expect(text, `CONTROL: ${page} holds what she edits`).toContain(from);
    writeFileSync(at, text.replace(from, to));
  };
  const leaves = async (): Promise<void> => { rmSync(away, { recursive: true, force: true }); renameSync(plot, away); await two.vessel.poolSettled(); };
  /** The folder comes back: moved whole where nothing stands at its place, laid over what the house wrote there meanwhile. */
  const returns = async (): Promise<void> => { if (existsSync(plot)) cpSync(away, plot, { recursive: true }); else renameSync(away, plot); await two.vessel.poolSettled(); };
  beforeAll(async () => {
    two = await standTwoFaces();
    await two.wear(0);
    await two.seat();
    await two.vessel.poolSettled();
    shelf = join(two.root, "faces", readdirSync(join(two.root, "faces")).find((f) => f.includes("ana"))!, "wikis");
    plot = join(shelf, "plot"); away = join(two.root, "plot-on-a-stick");
  });
  afterAll(async () => { await two?.close(); });

  test("F0 CONTROL: the folder's four pages stand in the wiki", async () => {
    for (const [page, text] of [["Bean", "a bean"], ["Pea", "a pea"], ["Leek", "a leek"], ["Kale", "some kale"]] as const) lay(plot, page, text);
    for (const [page, text] of [["Bean", "a bean"], ["Pea", "a pea"], ["Leek", "a leek"], ["Kale", "some kale"]] as const) await expect.poll(() => reads(page), LONG).toContain(text);
    await two.vessel.poolSettled();
  });

  test("F1 her edit and her new page arrive, and nothing older covers them", async () => {
    await leaves();
    expect(await reads("Bean"), "CONTROL: a folder that left takes no page with it").toContain("a bean");
    edits(away, "Bean", "a bean", "the bean she grew elsewhere");
    lay(away, "Fig", "a fig from elsewhere");
    await returns();
    await expect.poll(() => reads("Bean"), LONG).toContain("the bean she grew elsewhere");
    await expect.poll(() => reads("Fig"), LONG).toContain("a fig from elsewhere");
    await two.vessel.poolSettled();
    expect([await reads("Bean"), await reads("Pea")].map((text, n) => text.includes(["the bean she grew elsewhere", "a pea"][n]!))).toEqual([true, true]);
    expect(onDisk("Bean")).toContain("the bean she grew elsewhere");
  });

  test("F2 a page she took out of the folder waits on her hand: the house names it, keeps its word, and the rest stay", async () => {
    await leaves();
    rmSync(join(away, "Leek.tid"));
    await returns();
    await expect.poll(async () => JSON.stringify(await ask("wiki-act", { wiki: "plot", verb: "shore", args: { op: "list" } })), LONG).toContain("Leek");
    expect(await reads("Leek"), "no hand answered yet, so the word stands").toContain("a leek");
    expect(await reads("Pea")).toContain("a pea");
    expect(onDisk("Leek")).toBe("(no file)");
  });

  test("F3 the house writes one page while the folder stands away and she edits another: both stand", async () => {
    await leaves();
    expect(await two.call({ title: "lar://plot/#Pea", text: "the pea the house wrote" }, "put")).toContain('"status":"done"');
    await two.vessel.poolSettled();
    edits(away, "Kale", "some kale", "the kale she grew elsewhere");
    await returns();
    await expect.poll(() => reads("Kale"), LONG).toContain("the kale she grew elsewhere");
    await two.vessel.poolSettled();
    expect(await reads("Pea"), "the house's later word").toContain("the pea the house wrote");
    expect(await reads("Kale")).toContain("the kale she grew elsewhere");
  });

  test("F4 both hands change one page meanwhile: each word still reads somewhere", async () => {
    await leaves();
    expect(await two.call({ title: "lar://plot/#Bean", text: "the bean the house wrote" }, "put")).toContain('"status":"done"');
    await two.vessel.poolSettled();
    edits(away, "Bean", "the bean she grew elsewhere", "the bean she grew twice");
    await returns();
    const everywhere = async (): Promise<string> => {
      const list = await two.call({ title: "lar://plot/", filter: "[all[tiddlers]search:text[bean]]", fields: "title,text,draft.of", all: true });
      const files = readdirSync(plot, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tid")).map((f) => `${f}: ${readFileSync(join(plot, f), "utf8")}`).join("\n");
      return `${await reads("Bean")}\n${list}\n${files}`;
    };
    await expect.poll(everywhere, LONG).toContain("the bean she grew twice");
    await two.vessel.poolSettled();
    const held = await everywhere();
    expect(held).toContain("the bean she grew twice");
    expect(held, "the house's word").toContain("the bean the house wrote");
  });

  test("F5 the folder comes back once its wiki retired: her edited words begin it anew, and nothing retired returns", async () => {
    rmSync(away, { recursive: true, force: true });
    cpSync(plot, away, { recursive: true });
    // Leek's removal still waits on a hand (F2), so the wiki holds one record more than the folder shows.
    const count = 1 + readdirSync(plot, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tid")).length;
    const retired = await ask("retire-wiki", { slug: "plot", force: true, count }).catch((err: Error) => ({ status: err.message }));
    expect(retired).toMatchObject({ status: "retired" });
    setAsideRetiredWiki(two.root, "plot", basename(dirname(shelf)));
    await two.vessel.poolSettled();
    expect(existsSync(plot), "CONTROL: the folder left with its wiki").toBe(false);
    edits(away, "Fig", "a fig from elsewhere", "a fig after the retiring");
    rmSync(join(away, "Pea.tid"));
    await returns();
    await expect.poll(() => reads("Fig"), LONG).toContain("a fig after the retiring");
    await expect.poll(() => reads("Kale"), LONG).toContain("the kale she grew elsewhere");
    await two.vessel.poolSettled();
    expect(await reads("Pea")).not.toContain("the pea the house wrote");
    expect(await reads("Leek"), "the retired wiki's own page, absent from the folder").not.toContain("a leek");
    edits(plot, "Fig", "a fig after the retiring", "a fig edited once more");
    await expect.poll(() => reads("Fig"), LONG).toContain("a fig edited once more");
  });
});
