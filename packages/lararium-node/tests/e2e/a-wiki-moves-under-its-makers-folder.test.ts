/**
 * A WIKI MOVED TO ANOTHER REALM TAKES ITS MAKER'S FOLDER ALONG, whoever gets worn. Ben makes a wiki and moves it while ana wears; his
 * files follow at the next start, as ana's own do, and he reads his page there.
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => {
  two = await standTwoFaces();
  await vi.waitFor(() => expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]), { timeout: 60_000 });
});
afterAll(async () => { await two?.close(); });

const filesUnder = (dir: string): string[] => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).filter((e) => e.name !== ".git")
  .flatMap((e) => e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]);
const holding = (leaf: string): string[] => filesUnder(two.root).filter((path) => path.endsWith(`/${leaf}.tid`)).map((path) => path.slice(two.root.length + 1));

test.each([[0, "ana", "her"], [1, "ben", "his"]] as const)("h%i, %s, moves a wiki while ana wears, and %s files follow", async (face, pet, _whose) => {
  await two.wear(0);
  const from = `${pet}-yard`, to = `${pet}-den`, wiki = `${pet}-notes`, leaf = `${pet}-bean`;
  for (const realm of [from, to]) expect(await two.call({ title: `${realm}:lar:///`, create: "true" }, "put", face)).toContain('"status":"minted"');
  expect(await two.call({ title: `${from}:lar://${wiki}/`, create: "true" }, "put", face)).toContain(`"standsIn":["${from}"]`);
  expect(await two.call({ title: `lar://${wiki}/ha.ka.ba/${leaf}`, text: `a bean of ${pet}`, create: true }, "put", face)).toContain('"status":"done"');
  await vi.waitFor(() => expect(holding(leaf), "the page rests in the first realm").toEqual([`realms/${from}/wikis/${wiki}/ha.ka.ba/${leaf}.tid`]), { timeout: 60_000 });
  expect(await two.call({ title: `${from}:lar://${wiki}/`, to: `${to}:lar://${wiki}/` }, "rename", face)).toContain('"status":"moved"');
  await two.restand();
  await two.vessel.poolSettled();
  await vi.waitFor(() => expect(holding(leaf), "the page rests in the second realm, and nowhere else").toEqual([`realms/${to}/wikis/${wiki}/ha.ka.ba/${leaf}.tid`]), { timeout: 40_000 });
  await vi.waitFor(async () => expect(await two.call({ title: `lar://${wiki}/ha.ka.ba/${leaf}` }, "get", face)).toContain(`a bean of ${pet}`), { timeout: 60_000 });
});
