/**
 * The page's root messages stand as the vendored TW5 core binds them (L2 of the burned glass's lessons).
 *
 * `lar-story` bound `tm-browser-refresh`, `tm-permalink`, `tm-permaview`, `tm-print`, `tm-open-external-window` and `tm-home`
 * on any engine with a browser, each to a `serviceDoor` no hand seats, so every press raised `page-action-unavailable` beside
 * the core's own act. It bound nothing on a worker island (`lar-root-services` answers there). The module burned whole; the
 * core's `story` startup answers all six on the page.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { LARARIUM_MODULES, GRAMMAR_MODULES } from "../plugin-build/skins.js";

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const MESSAGES = ["tm-browser-refresh", "tm-permalink", "tm-permaview", "tm-print"];

test("no house module rides the plugin under lar-story's title, and no source file stands for it", () => {
  expect([...LARARIUM_MODULES, ...GRAMMAR_MODULES].filter((title) => title.endsWith("modules/lar-story"))).toEqual([]);
  expect(existsSync(`${SRC}modules/lar-story.ts`)).toBe(false);
});

test("no house startup module binds the page's reload, permalink, permaview or print message under a browser", () => {
  const binders: string[] = [];
  // `lar-root-services` binds its root messages only where no browser stands (a worker island), so the page hears none of them.
  for (const name of readdirSync(`${SRC}modules`).filter((file) => file.endsWith(".ts") && file !== "lar-root-services.ts")) {
    const source = readFileSync(`${SRC}modules/${name}`, "utf8");
    for (const message of MESSAGES) if (new RegExp(`addEventListener\\(\\s*["']${message}["']`).test(source)) binders.push(`${name}: ${message}`);
  }
  expect(binders).toEqual([]);
});
