/**
 * A HOUSE WHOSE CATALOG ADDRESS WILL NOT OPEN SAYS SO, AND FOUNDS NOTHING. Ana writes a word, the house rests, and the small file that
 * says where its catalog rests loses its leave to be read. The next waking names that file and stops. Once it opens again, so does the house.
 */
import { chmodSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { standWholeHouse, type WholeHouse } from "../support/whole-house.js";

let h: WholeHouse;
beforeAll(async () => { h = await standWholeHouse(); }, 0);
afterAll(async () => { await h?.close(); }, 0);

test("a waking over a locked address names the file and stops, and the same word wakes the house once it opens", async () => {
  const at = join(h.house, "hearth", "vessel", "catalog-url");
  expect((await h.up()).code).toBe(0);
  expect((await h.lares("put", "title=Home", "text=ana's own page")).code).toBe(0);
  expect((await h.lares("rite", "down")).code).toBe(0);
  const address = readFileSync(at, "utf8");

  chmodSync(at, 0o000);
  const refused = await h.lares("rite", "hoala");
  chmodSync(at, 0o600);
  expect(refused.code, `${refused.out}\n${refused.err}`).not.toBe(0);
  expect(`${h.log("lares")}\n${refused.out}\n${refused.err}`).toMatch(/locked-file: \S*catalog-url/);
  expect(readFileSync(at, "utf8")).toBe(address);

  const woke = await h.lares("rite", "hoala");
  expect(woke.code, `${woke.out}\n${woke.err}`).toBe(0);
  expect((await h.lares("get", "title=Home")).out).toContain("ana's own page");
}, 0);
