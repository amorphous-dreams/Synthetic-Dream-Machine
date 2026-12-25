/**
 * api-surface-canon — the API root gathers its acts by tag: each affordance carrier rests at its bearing (`lar:///<t1.t2.t3>`,
 * the file at its holding bag's top), wears `lar:///ha.ka.ba/lares/api`, and no forwarder stands at a former seat (operator,
 * 2026-12-04, RULED on lar:///ha.ka.ba/memory/work/affords-surface; the forwarders burned on lar:///ha.ka.ba/memory/work/forwarders-burn).
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { describe, test, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { AFFORDANCE_TAG, bareAddressOf } from "../src/affordance-lines.js";
import { carrierFiles } from "../src/carrier-files.js";

const REPO = new URL("../../..", import.meta.url).pathname;
const LARES = path.join(REPO, "bags/lararium");
const FORMER_SEATS = path.join(LARES, "ha.ka.ba/lares", ["af", "ford"].join(""));
const API = "lar:///ha.ka.ba/lares/api";
const OLD_TAG = "lar:///ha.ka.ba/lares/api/pono/affordance";

const metaOf = (text: string): { title: string | undefined; tags: string[]; uriPath: string | undefined } => {
  const title = /^title\s*=\s*"([^"]*)"/m.exec(text)?.[1];
  const uriPath = /^uri-path\s*=\s*"([^"]*)"/m.exec(text)?.[1];
  const tagLine = /^tags\s*=\s*\[(.*)\]/m.exec(text)?.[1] ?? "";
  return { title, uriPath, tags: [...tagLine.matchAll(/"([^"]*)"/g)].map((m) => m[1]!) };
};
const files = carrierFiles(REPO).map((f) => (f.startsWith("/") ? f : path.join(REPO, f)));
const acts = files.filter((f) => metaOf(readFileSync(f, "utf8")).tags.includes(API));

describe("the API root gathers its acts by tag", () => {
  test("the type tag reads the API root", () => {
    expect(AFFORDANCE_TAG).toBe(API);
  });

  // The floor lowers only by a deliberate burn: 285 once the bundle burn took export, import and the keep-seat reseat (2026-12-13).
  test("every act rests at its bearing, at its bag's top, titled and sited by the bearing alone", () => {
    expect(acts.length).toBeGreaterThanOrEqual(285);
    for (const file of acts) {
      const meta = metaOf(readFileSync(file, "utf8"));
      const bearing = bareAddressOf(meta.title ?? "");
      expect(bearing, `${file} titles a bare bearing`).not.toBeNull();
      expect(meta.uriPath).toBe(bearing);
      expect(path.relative(LARES, file)).toBe(`${bearing}.mem`);
      expect(meta.tags, `${file} drops the self-tag`).not.toContain(meta.title);
    }
  });

  test("no canon record wears the old type tag", () => {
    const wearers = files.filter((f) => metaOf(readFileSync(f, "utf8")).tags.includes(OLD_TAG));
    expect(wearers).toEqual([]);
  });

  test("no forwarder stands at a former seat: the directory holds nothing", () => {
    expect(existsSync(FORMER_SEATS)).toBe(false);
  });
});
