/**
 * A PAGE ANY FACE WRITES IN A REALM NOBODY FOUNDED REACHES ITS FILE. A realm's folder with no founder in its label declares one wiki every face of
 * the household reads; the first face worn claims the folder. The page another face writes there lands beside the rest, with the
 * claiming face's own engine of that wiki at rest.
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const FOLDER = "realms/library/wikis/library", PAGE = "lar://library/ha.ka.ba/notes/shelf", OLD = "lar://library/ha.ka.ba/old";
const WORDS = "ben puts a book on the shelf";

let two: TwoFaces;
const said: string[] = [];
const real = process.stdout.write.bind(process.stdout);

beforeAll(async () => {
  process.stdout.write = ((chunk: string | Uint8Array, ...rest: never[]) => { said.push(String(chunk)); return real(chunk as string, ...rest); }) as typeof process.stdout.write;
  two = await standTwoFaces();
  const old = join(two.root, FOLDER, "ha.ka.ba", "old.tid");
  mkdirSync(dirname(old), { recursive: true });
  writeFileSync(old, "title: lar:///ha.ka.ba/old\ntype: text/vnd.tiddlywiki\n\nan old book\n");
  await two.refound();
  await shared();
});
afterAll(async () => { process.stdout.write = real; await two?.close(); });

/** The running house shares a realm's wikis among its faces as it starts; this rig leaves that step to its caller. */
const shared = async (): Promise<void> => {
  const keys: string[] = [];
  for (const face of [0, 1]) keys[face] = /"maker":"([^"]+)"/.exec(await two.place("share-list", { face, slug: "library" }))?.[1] ?? "";
  const landed = await two.place("share-apply", { faces: [0, 1].map((handleIndex) => ({ handleIndex, petname: ["ana", "ben"][handleIndex], key: keys[handleIndex] })), household: ["library"] });
  expect(landed, landed).toContain('"pending":0');
  for (const face of [0, 1]) await vi.waitFor(async () => expect(await two.call({ title: OLD }, "get", face), `h${face} reads the library`).toContain("an old book"), { timeout: 60_000 });
};

const filesUnder = (dir: string): string[] => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).filter((e) => e.name !== ".git")
  .flatMap((e) => e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]);
const shelves = (): string[] => filesUnder(two.root).filter((path) => path.endsWith("/shelf.tid"));
/** How many engines of that wiki began since `from`. */
const engines = (id: string, from: number): number => said.slice(from).join("").split(`[engine] ${id}: boots`).length - 1;

test("the page lands in the realm's folder while the claiming face's engine of that wiki rests", async () => {
  await two.restand();
  await two.vessel.poolSettled();
  const from = said.length;
  await two.wear(1);
  const put = await two.call({ title: PAGE, text: WORDS, create: true }, "put", 1);
  expect(put).toContain('"status":"done"');
  const id = /wikis\/(id-[a-z2-7]+)\/working/.exec(put)?.[1] ?? "";
  expect(id, put).not.toBe("");
  try { await vi.waitFor(() => expect(shelves(), "one file holds the page").toEqual([join(two.root, FOLDER, "ha.ka.ba", "notes", "shelf.tid")]), { timeout: 40_000 }); }
  finally { console.log(`[measured] ${engines(id, from)} engine(s) of the library began since the house stood`); }
  expect(readFileSync(shelves()[0]!, "utf8")).toContain(WORDS);
  expect(engines(id, from), "the writer's engine alone runs that wiki").toBeLessThanOrEqual(1);
});

test("a house founded again reads the page back for both faces", async () => {
  await two.refound();
  await shared();
  for (const face of [0, 1]) await vi.waitFor(async () => expect(await two.call({ title: PAGE }, "get", face), `h${face}`).toContain(WORDS), { timeout: 60_000 });
});
