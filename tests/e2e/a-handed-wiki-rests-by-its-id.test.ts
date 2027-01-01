/**
 * e2e/a-handed-wiki-rests-by-its-id — Ana shares her garden with Ben, and Ben's tablet, which knows no face of hers, keeps its files.
 *
 *   H1  the garden's folder on the tablet goes by the garden's id, and no realm stands for it that Ben never chose
 *   H2  Ben stands it in his realm `play` under a word of his own; at the next start the folder rests there, with the words he typed into its
 *       file while the house slept
 *
 * `wiki share` takes a person's hand, which the forge container may not attest, so this runs where a terminal proves one.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { awaitRendezvous, foundStagedHearth, joinAnotherDevice, openStaged, stagedTarget, type CliResult, type LarInstance } from "../harness/instance.js";
import { crossingOpens } from "../harness/crossing.js";

const MEET_MS = 120_000, ID = /^id-[a-z2-7]{26}$/;
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();

describe.skipIf(!stagedTarget)("a handed wiki rests by its id", () => {
  let desk: LarInstance | null = null, tablet: LarInstance | null = null, id = "";
  const did = async (lar: LarInstance, ...args: string[]): Promise<CliResult> => {
    const r = await lar.cli(args);
    expect(r.code, `${args.join(" ")}: ${said(r).slice(-900)}`).toBe(0);
    return r;
  };
  const meets = async (wiki: string, page: string, words: string): Promise<boolean> => {
    const deadline = performance.now() + MEET_MS;
    for (;;) {
      const r = await tablet!.cli(["get", `title=lar://${wiki}/#${page}`, "mu=!0", "json=true"]);
      if (r.code === 0 && said(r).includes(words)) return true;
      if (performance.now() > deadline) return false;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  };
  const realms = (...rel: string[]): string => join(tablet!.root, "realms", ...rel);
  /** The file under a realm folder that holds these words, or null. */
  const fileWith = (words: string, ...rel: string[]): string | null => {
    const dir = realms(...rel);
    if (!existsSync(dir)) return null;
    return readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((n) => /\.(tid|mem)$/.test(n)).map((n) => join(dir, n)).find((path) => readFileSync(path, "utf8").includes(words)) ?? null;
  };

  beforeAll(async () => {
    desk = await openStaged({ tag: "handed-desk", found: (cli, root) => foundStagedHearth(cli, root, "ana", ["ben"]).then(() => undefined) });
    if (!(await awaitRendezvous(desk))) throw new Error(`the desk served no door:\n${desk.bootLog().slice(-900)}`);
    await did(desk, "wear", "1");
    tablet = await joinAnotherDevice(desk, "handed-ben");
    await crossingOpens(tablet);
    await did(desk, "wear", "0");
    await did(desk, "put", "title=garden:lar:///", "create=true");
    await did(desk, "put", "title=lar://garden/#Seed", "text=ana plants", "create=true");
    await did(desk, "wiki", "share", "garden", "write=ben", "handle=garden");
    expect(await meets("garden", "Seed", "ana plants"), "CONTROL: the garden reached Ben's tablet").toBe(true);
  });
  afterAll(async () => { await tablet?.stop(); await desk?.stop(); });

  test("H1: the folder goes by the garden's id, and no realm stands that Ben never chose", async () => {
    const byId = readdirSync(realms()).filter((name) => ID.test(name));
    expect(byId, `realms/ holds ${readdirSync(realms()).join(" ")}`).toHaveLength(1);
    id = byId[0]!;
    expect(readdirSync(realms(id, "wikis"))).toEqual([id]);
    expect(readdirSync(realms()).filter((name) => name.startsWith("by-"))).toEqual([]);
    expect(said(await did(tablet!, "realm", "list"))).not.toContain(id);
  });

  test("H2: it follows into the realm Ben picks, carrying what he typed while the house slept", async () => {
    await did(tablet!, "put", `title=lar://${id}/#Snail`, "text=ben meets a snail", "create=true");
    await did(tablet!, "put", "title=play:lar:///", "create=true");
    await did(tablet!, "rename", `title=lar://${id}/`, "to=play:lar://patch/");
    const { root, port } = tablet!;
    await tablet!.stopDaemonOnly();
    const file = fileWith("ben meets a snail", id) ?? fileWith("ben meets a snail", "play");
    expect(file, "CONTROL: his page rests in a file").not.toBeNull();
    writeFileSync(file!, readFileSync(file!, "utf8").replace("ben meets a snail", "ben meets two snails"));
    tablet = await openStaged({ tag: "handed-ben", root, port, found: async () => {} });
    if (!(await awaitRendezvous(tablet))) throw new Error(`the tablet woke and served no door:\n${tablet.bootLog().slice(-900)}`);
    expect(await meets("patch", "Snail", "ben meets two snails")).toBe(true);
    expect(fileWith("ben meets two snails", "play"), "its folder rests in the realm he picked").not.toBeNull();
    expect(existsSync(realms(id)), "and nowhere else").toBe(false);
    const housesOwn = new Set(["herm", "library"]);
    expect(readdirSync(realms()).filter((realm) => !housesOwn.has(realm)), "the one realm he made, beside the house's own").toEqual(["play"]);
  });
});
