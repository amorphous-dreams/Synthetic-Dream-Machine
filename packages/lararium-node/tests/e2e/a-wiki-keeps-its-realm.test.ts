/**
 * A WIKI KEEPS ITS REALM, from the folder it poured out of to the word its person gives the realm later. One house on a real disk: two folders whose
 * words cross both pour; a wiki made in a new realm lays its files there; a move and a new word for the realm carry the files at the next start,
 * and no start founds a wiki nobody asked for.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
const at = (...rel: string[]): string => join(two.root, ...rel);
const lay = (rel: string, title: string, text: string): void => { mkdirSync(dirname(at(rel)), { recursive: true }); writeFileSync(at(rel), `title: ${title}\n\n${text}\n`); };
const pour = async (): Promise<void> => { await two.wear(0); await two.seat(); await two.vessel.poolSettled(); };
const again = async (): Promise<void> => { await two.vessel.teardown(); await two.standAgain(); await two.openKeys(); await pour(); };
/** Which realms' folders hold a page of this wiki. */
const realmsHolding = (word: string, page: string): string[] => readdirSync(at("realms")).filter((realm) => { const dir = at("realms", realm, "wikis", word); return existsSync(dir) && readdirSync(dir, { recursive: true, encoding: "utf8" }).some((file) => file.includes(page)); });
interface Listed { readonly realms: { id: string; word: string }[]; readonly wikis: { slug: string; called?: string; standsIn?: string[] }[] }
const listed = async (): Promise<Listed> => {
  const line = JSON.parse(await two.place("list-wikis", {})) as { results?: { summary?: { output?: Listed } }; output?: Listed };
  return (line.results?.summary?.output ?? line.output)!;
};
const standsIn = async (word: string): Promise<readonly string[] | undefined> => (await listed()).wikis.find((one) => one.called === word)?.standsIn;
const make = (title: string): Promise<string> => two.call({ title, create: "true" }, "put"), turn = (title: string, to: string): Promise<string> => two.call({ title, to }, "rename");
const mine = async (): Promise<string[]> => (await listed()).wikis.flatMap((one) => one.called ?? []).sort();

beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

test("two folders whose words cross both pour, and the wiki whose realm could not be made stands in none", async () => {
  lay("realms/house/wikis/work/Saw.tid", "Saw", "a sharp saw");
  lay("realms/work/wikis/garden/Rose.tid", "Rose", "ana grows a rose");
  await two.refound(["ana", "ben"]); await pour();
  expect(await two.call({ title: "lar://work/#Saw" })).toContain("a sharp saw"); expect(await two.call({ title: "lar://garden/#Rose" })).toContain("ana grows a rose");
  expect([await standsIn("work"), await standsIn("garden")]).toEqual([["house"], []]);
});

test("a realm and a wiki in it get made by their addresses, a typing slip founds nothing, and a move and the realm's new word carry the files at the next start", async () => {
  const realms = async (): Promise<string[]> => (await listed()).realms.map((realm) => realm.word).sort(), before0 = await realms();
  expect(await make("plya:lar://notes/")).toMatch(/realm-unnamed.*put title=plya:lar:\/\/\/ create=true/);
  expect(await make("lar://notes/")).toMatch(/realm-unchosen.*house:lar:\/\/notes\//); expect(await realms()).toEqual(before0);
  expect(await make("play:lar:///")).toContain('"status":"minted"'); expect(await make("play:lar:///"), "made twice, it answers with the one that stands").toContain('"status":"already-exists"');
  expect(await make("play:lar://notes/")).toContain('"standsIn":["play"]');
  expect(await two.call({ title: "lar://notes/#Bean", text: "a new bean" }, "put")).toContain('"status":"done"'); await two.vessel.poolSettled();
  expect(realmsHolding("notes", "Bean")).toEqual(["play"]);

  expect(await turn("play:lar://notes/", "rest:lar://notes/")).toContain("realm-unnamed"); expect(await make("rest:lar:///")).toContain('"status":"minted"');
  expect(await turn("play:lar://notes/", "rest:lar://notes/")).toContain('"status":"moved"'); expect(await standsIn("notes")).toEqual(["rest"]);
  expect(realmsHolding("notes", "Bean"), "no folder moves while the house holds it").toEqual(["play"]);
  await again();
  expect(realmsHolding("notes", "Bean")).toEqual(["rest"]); expect(await two.call({ title: "lar://notes/#Bean" })).toContain("a new bean");

  const before = await mine();
  expect(await turn("rest:lar:///", "atelier:lar:///")).toContain('"status":"moved"');
  expect(await standsIn("notes")).toEqual(["atelier"]);
  await again(); await again();
  expect(realmsHolding("notes", "Bean")).toEqual(["atelier"]); expect(await two.call({ title: "lar://notes/#Bean" })).toContain("a new bean");
  const home = (words: readonly string[]): string[] => words.filter((word) => word !== "rest" && word !== "atelier");
  expect(home(await mine()), "the realm's own home takes its realm's word, and nothing else changes").toEqual(home(before)); expect((await mine()).length).toBe(before.length);
});
