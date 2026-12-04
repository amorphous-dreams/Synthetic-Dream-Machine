/**
 * api-surface-canon — the API root gathers its acts by tag: each affordance carrier rests at its bearing (`lar:///<t1.t2.t3>`,
 * the file at its holding bag's top), wears `lar:///ha.ka.ba/lares/api`, and its old seat (`lar:///ha.ka.ba/lares/afford/<bearing>`)
 * stands as a forwarder whose `forward-to` names the bearing (operator, 2026-12-04, RULED on lar:///ha.ka.ba/kahua/memory/work/affords-surface).
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { describe, test, expect } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { AFFORDANCE_TAG, bareAddressOf } from "../src/affordance-rows.js";
import { carrierFiles } from "../src/carrier-files.js";

const REPO = new URL("../../..", import.meta.url).pathname;
const LARES = path.join(REPO, "bags/lares");
const SEATS = path.join(LARES, "ha.ka.ba/lares/afford");
const API = "lar:///ha.ka.ba/lares/api";
const OLD_TAG = "lar:///ha.ka.ba/lares/api/pono/affordance";

const metaOf = (text: string): { title?: string; tags: string[]; uriPath?: string } => {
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

  test("every act rests at its bearing, at its bag's top, titled and sited by the bearing alone", () => {
    expect(acts.length).toBeGreaterThanOrEqual(300);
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

  test("each old seat forwards to its bearing, and no carrier stays behind at a seat", () => {
    const seats = existsSync(SEATS) ? readdirSync(SEATS) : [];
    expect(seats.filter((f) => f.endsWith(".mem"))).toEqual([]);
    const forwarders = seats.filter((f) => f.endsWith(".tid"));
    expect(forwarders.length).toBe(acts.length);
    for (const f of forwarders) {
      const bearing = f.replace(/\.tid$/, "");
      const text = readFileSync(path.join(SEATS, f), "utf8");
      expect(text).toContain(`title: lar:///ha.ka.ba/lares/afford/${bearing}\n`);
      expect(text).toContain(`forward-to: lar:///${bearing}\n`);
      expect(existsSync(path.join(LARES, `${bearing}.mem`)), `${bearing} stands at its bearing`).toBe(true);
    }
  });
});
