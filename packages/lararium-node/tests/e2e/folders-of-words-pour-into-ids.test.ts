/**
 * FOLDERS OF WORDS POUR INTO WIKIS OF IDS. A founding finds the folders a person kept on disk, each wearing a plain word. Each word's wiki
 * runs under an id, its pages pour in, and the folder keeps its word. A mark says which id a folder holds; where the mark got lost, the
 * person's own book of names says the same id, and where its bytes read torn the pour makes nothing.
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { LARES_LARARIUM_FORGE_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { ORACLE_SPREAD_PARAM, oracleShelfTitle } from "@lararium/mesh/oracle-cast";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
const at = (...rel: string[]): string => join(two.root, ...rel);
const lay = (rel: string, title: string, text: string): void => { mkdirSync(dirname(at(rel)), { recursive: true }); writeFileSync(at(rel), `title: ${title}\n\n${text}\n`); };
const pour = async (face: number): Promise<void> => { await two.wear(face); await two.vessel.poolSettled(); };
const read = async (face: number, title: string): Promise<string> => { await two.wear(face); return two.call({ title }); };
const markFile = (): string => at("config", "folder-marks", readdirSync(at("config", "folder-marks"))[0]!);
const marks = (): Array<{ id: string; word: string }> => existsSync(at("config", "folder-marks")) ? readdirSync(at("config", "folder-marks")).flatMap((file) => (JSON.parse(readFileSync(at("config", "folder-marks", file), "utf8")) as { folders: Array<{ id: string; word: string }> }).folders) : [];
const idFolders = (): string[] => readdirSync(two.root, { recursive: true, encoding: "utf8" }).filter((rel) => /^(realms|faces)\//.test(rel) && /(^|\/)id-[a-z2-7]{26}$/.test(rel));

beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

test("a folder laid by its word pours whole, keeps its word, and holds one wiki through a lost mark and a torn one", async () => {
  lay("realms/garden/wikis/garden/Rose.tid", "Rose", "ana grows a rose");
  lay("realms/garden/bags/garden/Soil.tid", "Soil", "dark and wet");
  lay("faces/ana/wikis/journal/Day.tid", "Day", "ana rests");
  await two.refound(["ana", "ben"]);
  await pour(0);
  for (const [title, words] of [["lar://garden/#Rose", "ana grows a rose"], ["lar://garden/#Soil", "dark and wet"], ["lar://journal/#Day", "ana rests"]] as const) expect(await read(0, title), title).toContain(words);
  const held = marks(), id = held.find((one) => one.word === "garden")?.id;
  expect(held.map((one) => one.word).sort()).toEqual(["garden", "journal"]);
  expect(id).toMatch(/^id-[a-z2-7]{26}$/);
  // A page written now rests in the folder a person already knows.
  expect(await two.call({ title: "lar://garden/#Bean", text: "a new bean" }, "put")).toContain('"status":"done"');
  await two.vessel.poolSettled();
  expect(readdirSync(at("realms", "garden", "wikis", "garden"), { recursive: true, encoding: "utf8" }).some((file) => file.includes("Bean")), "the folder takes the new page").toBe(true);
  expect(idFolders(), "no folder wears an id").toEqual([]);

  // The mark got lost: the book of names came back with the face's own pages, and says the id the folder held.
  rmSync(at("config", "folder-marks"), { recursive: true });
  await two.refound(["ana", "ben"]);
  await pour(0);
  expect(marks().find((one) => one.word === "garden")?.id, "no twin").toBe(id);
  expect(await read(0, "lar://garden/#Bean")).toContain("a new bean");

  // The mark's bytes read torn: nobody guesses, and the files rest whole.
  const torn = markFile();
  writeFileSync(torn, '{ "schema": "lar-folder-');
  await two.refound(["ana", "ben"]);
  await pour(0);
  expect(readFileSync(torn, "utf8"), "nothing writes over it").toBe('{ "schema": "lar-folder-');
  expect(await read(0, "lar://garden/#Rose"), "its wiki waits").not.toContain("ana grows a rose");
  expect(existsSync(at("realms", "garden", "wikis", "garden", "Rose.tid"))).toBe(true);
  // A person clears the torn file, so the next story's folders begin under the face that reads them first.
  rmSync(at("config", "folder-marks"), { recursive: true });
});

test("the forge's folder pours into a wiki that carries the forge plugin, on a first stand and the next", async () => {
  lay("realms/forge/wikis/forge/Anvil.tid", "Anvil", "hot iron");
  lay("realms/orchard/wikis/orchard/Pear.tid", "Pear", "a ripe pear");
  await two.refound(["ana", "ben"]);
  await pour(0);
  const plugins = (word: string): Promise<string> => two.call({ title: `lar://${word}/`, filter: "[has[plugin-type]]" });
  for (const stand of ["first", "next"]) {
    expect(await read(0, "lar://forge/#Anvil"), stand).toContain("hot iron");
    expect(await plugins("forge"), stand).toContain(LARES_LARARIUM_FORGE_PLUGIN_URI);
    const orchard = await plugins("orchard");
    expect(orchard, `${stand}: the ask reads plugins there`).toContain("$:/plugins/flibbles/graph");
    expect(orchard, `${stand}: another wiki carries none of it`).not.toContain(LARES_LARARIUM_FORGE_PLUGIN_URI);
    if (stand === "first") { await two.vessel.teardown(); await two.standAgain(); await two.openKeys(); await pour(0); }
  }
  expect(idFolders()).toEqual([]);
});

test("a cast asks the library by its word, and reads the shelf of the wiki that runs under an id", async () => {
  lay("realms/library/wikis/library/Lamp.tid", "Lamp", "a reading lamp");
  await two.refound(["ana", "ben"]);
  await pour(0);
  expect(await read(0, "lar://library/#Lamp")).toContain("a reading lamp");
  // No baked pack knows this shelf, so a cast that never reached the library refuses its kind.
  const shelf = oracleShelfTitle("probe").replace("lar:///", "lar://library/");
  expect(await two.call({ title: shelf, text: "", fields: { method: "die", sides: "6" }, create: true }, "put")).toContain('"status":"done"');
  const cast = { [ORACLE_SPREAD_PARAM]: "oracle/probe/d6", at: "2026-12-31T00:00:00.000Z", nonce: "one" };
  const said = await two.place("oracle-cast", cast);
  expect(said, `the terminal's own line: ${said}`).toContain('"decision":"put"');
  expect(await two.call({ ...cast, nonce: "two" }, "lar:///library.oracle.speaks"), "the one call door").not.toContain("oracle-shelf");
});
