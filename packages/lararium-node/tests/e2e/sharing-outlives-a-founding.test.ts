/**
 * SHARING OUTLIVES A FOUNDING. A face founded again from its own card wears the key it wore, so once the shares land again Ben reads
 * what Ana shared with him, and the wiki she keeps to herself stays hers. The terminal's own
 * share functions run here, over a real vessel.
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ShareEntry, ShareFace } from "@lararium/mesh/share-config";
import { landShares, layShareEntry, matchlessLine, shareFileText } from "../../../lares-cli/src/share-doors.js";
import { facePrivateDir } from "../../src/bag-paths.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const [ANA, BEN] = [0, 1];
let two: TwoFaces;
const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
  const line = JSON.parse(await two.place(verb, args)) as { status: string; errorMessage?: string; results?: { summary?: { output?: Record<string, unknown> } } };
  if (line.status !== "done") throw new Error(line.errorMessage ?? JSON.stringify(line));
  return line.results?.summary?.output ?? {};
};
const inConfig = (...path: string[]): string => join(two.root, "config", ...path);
const doors = {
  projections: () => two.root,
  verb: ask,
  file: {
    read: () => (existsSync(inConfig("share.tid")) ? readFileSync(inConfig("share.tid"), "utf8") : null),
    write: (text: string) => { mkdirSync(inConfig(), { recursive: true }); writeFileSync(inConfig("share.tid"), text); },
  },
};
/** The two people as their labels name them now, each with the key this founding gave. A label an earlier founding left holds no place. */
const faces = (): ShareFace[] => readdirSync(inConfig("face-labels"))
  .map((file) => JSON.parse(readFileSync(inConfig("face-labels", file), "utf8")) as { relation: string; petname: string; handleIndex: number })
  .map((label) => ({ handleIndex: label.handleIndex, petname: label.petname, key: label.relation })).filter((face) => face.handleIndex >= 0).sort((a, b) => a.handleIndex - b.handleIndex);
const read = async (face: number, title: string): Promise<string> => { await two.wear(face); return two.call({ title }); };
const put = async (face: number, title: string, text: string): Promise<void> => { await two.wear(face); expect(await two.call({ title, text }, "put")).toContain('"status":"done"'); };
/** How many pages of their own face a person's book of names holds on disk. */
const ownPages = (pet: string): number => {
  const dir = facePrivateDir(two.root, pet, { realm: "daemon", slug: "daemon", layer: "personal" });
  return readdirSync(dir).filter((name) => /^names: face$/m.test(readFileSync(join(dir, name), "utf8"))).length;
};
const pour = async (face: number): Promise<void> => { await two.wear(face); await two.vessel.poolSettled(); };

beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

test("after a founding, a shared wiki reads and takes words for both people again, and a private one stays private", async () => {
  await two.wear(ANA);
  for (const slug of ["garden", "diary"]) await ask("init-wiki", { slug });
  await put(ANA, "lar://garden/#Rose", "ana grows a rose");
  await put(ANA, "lar://diary/#Secret", "ana alone");
  const before = faces(), [ana, ben] = before.map((f) => f.key!);
  const entries: ShareEntry[] = [
    // The door offers Ana her own word as the name Ben sees; she says yes to it here.
    { slug: "garden", kind: "wiki", owner: ana!, read: "", write: ben!, handle: "garden" },
    { slug: "diary", kind: "wiki", owner: ana!, read: "", write: "" },
  ];
  for (const entry of entries) await layShareEntry(doors, entry);
  doors.file.write(shareFileText(doors, entries, before));
  await landShares(doors, before);
  // The landing read each word in Ana's book, and the file keeps the id beside it.
  expect(doors.file.read()!.match(/^wiki: id-/gm)).toHaveLength(2);
  await put(BEN, "lar://garden/#Bean", "ben plants a bean");
  expect(await read(BEN, "lar://diary/#Secret")).not.toContain("ana alone");
  await two.vessel.poolSettled();

  const keys = (): Record<string, string> => Object.fromEntries(faces().map((f) => [f.petname!, f.key!]));
  const again = async (order: readonly string[]): Promise<ShareFace[]> => {
    await two.refound(order);
    for (const face of [0, 1, 0, 1]) await pour(face);
    const now = faces();
    await two.wear(now.findIndex((f) => f.petname === "ana"));
    await landShares(doors, now);
    for (const face of [0, 1]) await pour(face);
    return now;
  };
  const bothReadOn = async (now: readonly ShareFace[]): Promise<void> => {
    expect(keys(), "each face wears the key it wore").toEqual({ ana, ben });
    for (const pet of ["ana", "ben"]) expect(ownPages(pet), `${pet} keeps one page of their own face, however often the house gets founded`).toBe(1);
    for (const [face, title, words] of [
      [BEN, "lar://garden/#Rose", "ana grows a rose"], [BEN, "lar://garden/#Bean", "ben plants a bean"],
      [ANA, "lar://garden/#Bean", "ben plants a bean"], [ANA, "lar://diary/#Secret", "ana alone"],
    ] as const) expect(await read(face, title)).toContain(words);
    const shut = await read(BEN, "lar://diary/#Secret");
    expect(shut).toContain("address-out-of-reach");
    expect(shut).not.toContain("ana alone");
    expect(matchlessLine(doors, now)).toBeNull();
  };
  await bothReadOn(await again(["ana", "ben"]));
  await put(BEN, "lar://garden/#Pea", "ben plants a pea");
  expect(await read(ANA, "lar://garden/#Pea")).toContain("ben plants a pea");
  await two.vessel.poolSettled();

  // The card gives its first place to whoever comes first, so Ben now wears Ana's key: her pages open to nobody, and the line says why.
  const turned = await again(["ben", "ana"]);
  expect(keys()["ben"]).toBe(ana);
  for (const face of [1, 0]) expect(await read(face, "lar://diary/#Secret"), `${faces()[face]!.petname} reads the diary`).not.toContain("ana alone");
  expect(matchlessLine(doors, turned)).toContain("ben wears the key this file knows as ana");

  // Founded again with Ana first, everything stands as it stood.
  await bothReadOn(await again(["ana", "ben"]));
  expect(await read(ANA, "lar://garden/#Pea")).toContain("ben plants a pea");
});
