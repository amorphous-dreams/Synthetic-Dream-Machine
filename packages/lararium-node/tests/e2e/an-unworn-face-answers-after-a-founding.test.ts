/**
 * AN UNWORN FACE ANSWERS AFTER A FOUNDING. Ana and Ben stand unlocked in one house founded again over its folders, and only Ana gets worn.
 * Ben's folder holds the sole copy of his words, so whoever asks for them, by address or to land a share he gave, must meet that folder
 * poured: an empty answer, or a blank page written over his, would lose them.
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ShareEntry, ShareFace } from "@lararium/mesh/share-config";
import { landShares, layShareEntry, shareFileText } from "../../../lares-cli/src/share-doors.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const [ANA, BEN] = [0, 1];
const HIS = "lar:///ha.ka.ba/memory/ben-plants-beans", LEFT = "lar:///ha.ka.ba/memory/ana-leaves-a-note";
let two: TwoFaces;
beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
  const line = JSON.parse(await two.place(verb, args)) as { status: string; errorMessage?: string; results?: { summary?: { output?: Record<string, unknown> } } };
  if (line.status !== "done") throw new Error(line.errorMessage ?? JSON.stringify(line));
  return line.results?.summary?.output ?? {};
};
const inConfig = (...path: string[]): string => join(two.root, "config", ...path);
const doors = {
  projections: () => two.root, verb: ask,
  file: {
    read: () => (existsSync(inConfig("share.tid")) ? readFileSync(inConfig("share.tid"), "utf8") : null),
    write: (text: string) => { mkdirSync(inConfig(), { recursive: true }); writeFileSync(inConfig("share.tid"), text); },
  },
};
const faces = (): ShareFace[] => readdirSync(inConfig("face-labels"))
  .map((file) => JSON.parse(readFileSync(inConfig("face-labels", file), "utf8")) as { relation: string; petname: string; handleIndex: number })
  .map((label) => ({ handleIndex: label.handleIndex, petname: label.petname, key: label.relation })).sort((a, b) => a.handleIndex - b.handleIndex);
const textsUnder = (dir: string): string => !existsSync(dir) ? "" : readdirSync(dir).filter((name) => name !== ".git")
  .map((name) => { const at = join(dir, name); return statSync(at).isDirectory() ? textsUnder(at) : readFileSync(at, "utf8"); }).join("\n");
const benFolder = (): string => textsUnder(join(two.root, "faces", "ben"));

test("Ana alone gets worn: a share Ben gave lands, she reads his page by its address, leaves him one, and his folder holds both", async () => {
  await two.wear(BEN);
  await ask("init-wiki", { slug: "garden" });
  for (const [title, text] of [[HIS, "beans by the east wall"], ["lar://garden/#Rose", "ben grows a rose"]] as const) expect(await two.call({ title, text }, "put")).toContain('"status":"done"');
  const before = faces(), [ana, ben] = before.map((face) => face.key!);
  const entry: ShareEntry = { slug: "garden", kind: "wiki", owner: ben!, read: "", write: ana!, handle: "garden" };
  await layShareEntry(doors, entry);
  doors.file.write(shareFileText(doors, [entry], before));
  await landShares(doors, before);
  await two.vessel.poolSettled();
  expect(benFolder(), "his page rests on disk before the hearth clears").toContain("beans by the east wall");

  await two.refound(undefined, { wornOnce: false });
  expect(two.vessel.wornOrdinal(), "Ana stands worn, and Ben has not worn this house").toBe(ANA);
  expect(await landShares(doors, faces()), "his garden founds at his own wear, so his share waits and says which").toMatchObject({ granted: 0, unowned: [`${ben}/garden`] });

  expect(await two.call({ title: HIS }), "her own wiki never holds his page").not.toContain("beans by the east wall");
  expect(await two.call({ title: `ben:${HIS}` }), "the first ask reads his folder's words").toContain("beans by the east wall");
  // Somebody edits his page on disk, and the next ask meets the edit.
  const page = readdirSync(join(two.root, "faces", "ben"), { recursive: true, encoding: "utf8" }).filter((rel) => !rel.includes(".git/")).map((rel) => join(two.root, "faces", "ben", rel))
    .filter((at) => statSync(at).isFile() && readFileSync(at, "utf8").includes("beans by the east wall"));
  expect(page, "his page rests in one file").toHaveLength(1);
  writeFileSync(page[0]!, readFileSync(page[0]!, "utf8").replace("east wall", "east wall and the gate"));
  await vi.waitFor(async () => expect(await two.call({ title: `ben:${HIS}` }), "an edit on his disk reaches her next ask").toContain("east wall and the gate"), { timeout: 30_000, interval: 250 });
  expect(await two.call({ title: `ben:${LEFT}`, text: "the beans want water" }, "put")).toMatch(/"status":"(done|landed)"/);
  await two.vessel.poolSettled();
  expect(await two.call({ title: `ben:${LEFT}` })).toContain("the beans want water");
  const folder = benFolder();
  expect(folder, "what she left reached his folder").toContain("the beans want water");
  expect(folder, "and his still stands there").toContain("beans by the east wall");

  // The share's own words: wear the face that owns it, then share again.
  await two.wear(BEN); await two.seat(); await two.vessel.poolSettled();
  expect(await landShares(doors, faces())).toMatchObject({ granted: 1, unowned: [] });
  await two.wear(ANA);
  expect(await two.call({ title: "lar://garden/#Rose" })).toContain("ben grows a rose");
});
