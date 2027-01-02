/**
 * EVERY BAG COMES HOME AFTER A FOUNDING. A face makes a bag by hand, a wiki of hers reads from it, and the keys get cleared: the folders alone
 * give back the bag under its own id, its page, and the wiki's list of bags. A bag nobody finds gets said aloud, and the wiki still stands.
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openSyncedTree } from "../../src/ingest-scan.js";
import { printNewCards } from "../support/test-face-card.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces, id = "", larder = "", attic = "";
const ANA = 0, BEN = 1, title = "lar:///ha.ka.ba/plum-jam";
const files = (): string => execFileSync("find", [two.root, "-type", "f", "-not", "-path", "*/.git/*", "-not", "-path", "*/hearth/*"], { encoding: "utf8" });
const both = () => vi.waitFor(() => expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]), { timeout: 60_000 });
const jamFile = (): string => files().split("\n").find((path) => path.includes("/bags/pantry/") && path.includes("plum-jam")) ?? "";
const makeBag = async (word: string): Promise<string> => {
  const made = await two.place("CREATE", { face: ANA, "bag-uri": `lar:///ha.ka.ba/bags/${word}`, bag: `lar:///ha.ka.ba/bags/${word}`, yes: true });
  const bag = /lar:\/\/\/ha\.ka\.ba\/bags\/id-[a-z2-7]+/.exec(made)?.[0] ?? "";
  expect(bag, made.slice(0, 600)).not.toBe("");
  return bag;
};
beforeAll(async () => { two = await standTwoFaces(); await both(); });
afterAll(async () => { await two?.close(); });

test("SETUP Ana makes a pantry, writes a page in it, and her kitchen reads from it", async () => {
  await two.wear(ANA);
  id = await makeBag("pantry");
  expect(await two.call({ title, text: "plums and sugar", bag: "pantry", because: "sibling-lane", create: true }, "put", ANA)).toContain('"status":"done"');
  expect(await two.place("init-wiki", { face: ANA, slug: "kitchen" })).toContain("minted");
  const heard = JSON.parse(await two.place("call", { face: ANA, words: ["wiki", "add-bag"], params: { slug: "kitchen", "bag-uri": "pantry" }, surface: "cli", bind: true })) as { results?: { summary?: { output?: { params?: Record<string, string> } } }; output?: { params?: Record<string, string> } };
  const params = (heard.results?.summary?.output ?? heard.output)!.params!;
  expect(await two.place("add-bag", { face: ANA, slug: params["slug"], bagUrl: params["bag-uri"] })).toContain('"added"');
  expect(await two.call({ title: "lar://kitchen/#Table", text: "set for two", create: true }, "put", ANA)).toContain('"status":"done"');
  await expect.poll(() => two.call({ title: "lar://kitchen/ha.ka.ba/plum-jam" }, "get", ANA), { timeout: 30_000 }).toContain("plums and sugar");
});

test("the page in the bag rests in a file of its own, on her shelf alone", async () => {
  await vi.waitFor(() => expect(jamFile()).toContain("/faces/ana/bags/pantry/"), { timeout: 30_000 });
  expect(files().split("\n").filter((path) => path.includes("plum-jam"))).toHaveLength(1);
});

test("a house that kept no folder for its bags fills them at its next start", async () => {
  await two.restand(() => { rmSync(join(two.root, "config", "bag-marks"), { recursive: true }); 
    // That house never wrote the folder, so its memory of what it agreed with the disk names nothing there.
    const shelf = join(two.root, "faces", "ana", "bags", "pantry"), tree = openSyncedTree();
    tree.leavePaths(shelf); tree.dispose(); rmSync(shelf, { recursive: true }); });
  await both();
  await vi.waitFor(() => expect(jamFile()).not.toBe(""), { timeout: 60_000 });
  expect(readFileSync(jamFile(), "utf8")).toContain("plums and sugar");
});

test("words a person writes in the bag's file reach the bag after the next start", async () => {
  const path = jamFile();
  await two.restand(() => writeFileSync(path, readFileSync(path, "utf8").replace("plums and sugar", "plums and honey")));
  await both();
  await two.wear(ANA);
  await expect.poll(() => two.call({ title, bag: id }, "get", ANA), { timeout: 60_000 }).toContain("plums and honey");
});

test("a page saved in the bag just before the house rests has its file", async () => {
  expect(await two.call({ title: "lar:///ha.ka.ba/last-pear", text: "one pear", bag: id, because: "sibling-lane", create: true }, "put", ANA)).toContain('"status":"done"');
  let atRest = "";
  await two.restand(() => { atRest = files(); });
  expect(atRest).toContain("/bags/pantry/ha.ka.ba/last-pear");
  await both();
  await two.wear(ANA);
});

test("an empty bag keeps its mark, and a dropped one leaves it", async () => {
  const marks = (): string => execFileSync("sh", ["-c", `cat ${two.root}/config/bag-marks/*.json`], { encoding: "utf8" });
  larder = await makeBag("larder"); attic = await makeBag("attic");
  await vi.waitFor(() => { expect(marks()).toContain('"larder"'); expect(marks()).toContain('"attic"'); }, { timeout: 30_000 });
  expect(await two.place("DROP", { face: ANA, "bag-uri": attic, bag: attic, yes: true })).toContain('"status":"done"');
  await vi.waitFor(() => expect(marks()).not.toContain('"attic"'), { timeout: 30_000 });
});

test.each([["the same cards", () => {}], ["new cards, as a person's own founding prints", printNewCards]] as const)("after a founding with %s, the kitchen reads the jam out of the same pantry", async (_, print) => {
  print();
  await two.refound();
  await both();
  await two.wear(ANA);
  expect(await two.call({ title: "lar://kitchen/#Table" }, "get", ANA), "the wiki itself").toContain("set for two");
  await expect.poll(() => two.call({ title, bag: id }, "get", ANA), { timeout: 60_000 }).toContain("plums and honey");
  expect(await two.call({ title, bag: "pantry" }, "get", ANA), "the bag by its maker's word").toContain("plums and honey");
  await expect.poll(() => two.call({ title: "lar://kitchen/ha.ka.ba/plum-jam" }, "get", ANA), { timeout: 60_000 }).toContain("plums and honey");
  expect(await two.call({ title }, "get", ANA), "her own wiki reads the bag nowhere, since no list of hers names it").not.toContain("plums and");
  expect(files().split("\n").filter((path) => path.includes("plum-jam")), "one file holds the page").toHaveLength(1);
  expect(await two.call({ title, bag: id }, "get", BEN), "and never for the other face").not.toContain("plums and honey");
  expect(await two.call({ title: "lar:///ha.ka.ba/flour", text: "one sack", bag: larder, because: "sibling-lane" }, "put", ANA), "the empty bag stands").toContain('"status":"done"');
  expect(await two.call({ title: "lar:///ha.ka.ba/dust", text: "old", bag: attic, because: "sibling-lane", create: true }, "put", ANA), "the dropped bag stays away").not.toContain('"status":"done"');
});
