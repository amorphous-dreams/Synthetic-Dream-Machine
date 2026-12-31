/**
 * SHARING OUTLIVES A FOUNDING. A founding gives every face a new key. The share file keeps each face's word beside its old key, so
 * once the shares land again Ben reads what Ana shared with him, and the wiki she keeps to herself stays hers. The terminal's own
 * share functions run here, over a real vessel.
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ShareEntry, ShareFace } from "@lararium/mesh/share-config";
import { landShares, layShareEntry, matchlessLine, shareFileText } from "../../../lares-cli/src/share-doors.js";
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
/** The two people as their labels name them now, each with the key this founding gave. */
const faces = (): ShareFace[] => readdirSync(inConfig("face-labels"))
  .map((file) => JSON.parse(readFileSync(inConfig("face-labels", file), "utf8")) as { relation: string; petname: string; handleIndex: number })
  .map((label) => ({ handleIndex: label.handleIndex, petname: label.petname, key: label.relation })).sort((a, b) => a.handleIndex - b.handleIndex);
const read = async (face: number, title: string): Promise<string> => { await two.wear(face); return two.call({ title }); };
const put = async (face: number, title: string, text: string): Promise<void> => { await two.wear(face); expect(await two.call({ title, text }, "put")).toContain('"status":"done"'); };
const pour = async (face: number): Promise<void> => { await two.wear(face); await two.seat(); await two.vessel.poolSettled(); };

beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

test("after a founding, a shared wiki reads and takes words for both people again, and a private one stays private", async () => {
  await two.wear(ANA);
  for (const slug of ["garden", "diary"]) await ask("init-wiki", { slug });
  await put(ANA, "lar://garden/#Rose", "ana grows a rose");
  await put(ANA, "lar://diary/#Secret", "ana alone");
  const before = faces(), [ana, ben] = before.map((f) => f.key!);
  const entries: ShareEntry[] = [
    { slug: "garden", kind: "wiki", owner: ana!, read: "", write: ben! },
    { slug: "diary", kind: "wiki", owner: ana!, read: "", write: "" },
  ];
  for (const entry of entries) await layShareEntry(doors, entry);
  doors.file.write(shareFileText(doors, entries, before));
  await landShares(doors, before);
  await put(BEN, "lar://garden/#Bean", "ben plants a bean");
  expect(await read(BEN, "lar://diary/#Secret")).not.toContain("ana alone");
  await two.vessel.poolSettled();

  await two.refound();
  for (const face of [BEN, ANA]) await pour(face);
  const after = faces();
  expect(after.map((f) => f.petname)).toEqual(before.map((f) => f.petname));
  for (const [i, face] of after.entries()) expect(face.key).not.toBe(before[i]!.key);
  expect(await read(BEN, "lar://garden/#Rose"), "nothing reaches Ben before the shares land").not.toContain("ana grows a rose");
  await two.wear(ANA);
  await landShares(doors, after);

  for (const [face, title, words] of [
    [BEN, "lar://garden/#Rose", "ana grows a rose"], [BEN, "lar://garden/#Bean", "ben plants a bean"],
    [ANA, "lar://garden/#Bean", "ben plants a bean"], [ANA, "lar://diary/#Secret", "ana alone"],
  ] as const) expect(await read(face, title)).toContain(words);
  await put(BEN, "lar://garden/#Pea", "ben plants a pea");
  expect(await read(ANA, "lar://garden/#Pea")).toContain("ben plants a pea");
  const shut = await read(BEN, "lar://diary/#Secret");
  expect(shut).toContain("address-out-of-reach");
  expect(shut).not.toContain("ana alone");
  expect(matchlessLine(doors, after)).toBeNull();

  // A file whose keys carry no word beside them: nobody here matches the owner, so both wikis stay with Ana and the line says so.
  doors.file.write(doors.file.read()!.replace(/^faces: .*\n/gm, ""));
  await two.refound();
  for (const face of [BEN, ANA]) await pour(face);
  const last = faces();
  await two.wear(ANA);
  await landShares(doors, last);
  expect(await read(ANA, "lar://diary/#Secret")).toContain("ana alone");
  expect(await read(BEN, "lar://diary/#Secret")).toContain("address-out-of-reach");
  expect(matchlessLine(doors, last)).toContain("diary, garden:");
});
