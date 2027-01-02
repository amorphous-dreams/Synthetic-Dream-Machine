/**
 * A PUBLISHED NAME REACHES ITS READER. Ana shares the wiki she calls `garden` as "Ana's Garden". Ben opens it by that name, hears that
 * name back, and his own list never learns her word. In this one house the folder on its disk still says it, so it opens here; with no such folder it leads nowhere.
 * She publishes another name, and his next landing brings it, his pages untouched and his older links still open.
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ShareEntry, ShareFace } from "@lararium/mesh/share-config";
import { landShares, layShareEntry, shareFileText } from "../../../lares-cli/src/share-doors.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const [ANA, BEN] = [0, 1];
let two: TwoFaces;
const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
  const line = JSON.parse(await two.place(verb, args)) as { status: string; errorMessage?: string; results?: { summary?: { output?: Record<string, unknown> } } };
  if (line.status !== "done") throw new Error(line.errorMessage ?? JSON.stringify(line));
  return line.results?.summary?.output ?? {};
};
const file = (): string => join(two.root, "config", "share.tid");
const doors = {
  projections: () => two.root, verb: ask,
  file: { read: () => (existsSync(file()) ? readFileSync(file(), "utf8") : null), write: (text: string) => { mkdirSync(join(two.root, "config"), { recursive: true }); writeFileSync(file(), text); } },
};
const faces = (): ShareFace[] => readdirSync(join(two.root, "config", "face-labels"))
  .map((name) => JSON.parse(readFileSync(join(two.root, "config", "face-labels", name), "utf8")) as { relation: string; petname: string; handleIndex: number })
  .map((label) => ({ handleIndex: label.handleIndex, petname: label.petname, key: label.relation })).sort((a, b) => a.handleIndex - b.handleIndex);
const read = async (face: number, title: string): Promise<string> => { await two.wear(face); return two.call({ title }); };
const put = async (face: number, title: string, text: string): Promise<string> => { await two.wear(face); return two.call({ title, text }, "put"); };

beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

test("Ben opens Ana's garden by the name she published, writes in it, and follows her to the next name", async () => {
  await two.wear(ANA);
  await ask("init-wiki", { slug: "garden" });
  await put(ANA, "lar://garden/#Rose", "ana grows a rose");
  const now = faces(), [ana, ben] = now.map((f) => f.key!);
  const share = async (handle: string): Promise<void> => {
    await two.wear(ANA);
    const entry: ShareEntry = { slug: "garden", kind: "wiki", owner: ana!, read: "", write: ben!, handle };
    await layShareEntry(doors, entry);
    doors.file.write(shareFileText(doors, [entry], now));
    await landShares(doors, now);
  };
  await share("Ana's Garden");
  expect(await read(BEN, "lar://anas-garden/#Rose")).toContain("ana grows a rose");
  const his = ((await ask("list-wikis", {}))["wikis"] as Array<Record<string, unknown>>).filter((one) => one["handed"] === true);
  expect(his.map((one) => one["word"]), "his list says the name she published").toEqual(["anas-garden"]);
  expect(JSON.stringify(his), "and never her own word").not.toContain('"garden"');
  const wrote = await put(BEN, "lar://anas-garden/#Bean", "ben plants a bean");
  expect(wrote).toContain('"status":"done"');
  expect(wrote, "the answer speaks the name he knows").not.toMatch(/lar:\/\/[a-z0-9-]*-?garden-[0-9a-f]{10}/);
  expect(await read(ANA, "lar://garden/#Bean"), "she reads it under her own word").toContain("ben plants a bean");

  await share("The Rose Yard");
  expect(await read(BEN, "lar://the-rose-yard/#Bean")).toContain("ben plants a bean");
  expect(await read(BEN, "lar://anas-garden/#Rose"), "a link he wrote under the earlier name still opens").toContain("ana grows a rose");
  expect(await read(ANA, "lar://garden/#Rose")).toContain("ana grows a rose");

  expect(await read(BEN, "lar://garden/#Rose"), "the folder on this house's disk says her word").toContain("ana grows a rose");
  rmSync(join(two.root, "config", "realm-labels"), { recursive: true });
  expect(await read(BEN, "lar://garden/#Rose"), "where no folder says it, her word leads nowhere for him").toContain("address-out-of-reach");
  expect(await read(ANA, "lar://garden/#Rose"), "her own book still leads her there").toContain("ana grows a rose");
});
