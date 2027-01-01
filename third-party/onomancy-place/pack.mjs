/**
 * pack.mjs: turn the built walk into one module every vessel loads, `packages/lararium-mesh/src/onomancy-walk.generated.ts`.
 *
 * wasm-bindgen's own loader fetches its bytes from beside a page and starts at import. A TiddlyWiki module has no page to fetch from, and a
 * wiki that asks no name should start no engine. So this keeps the loader's calls, drops its fetching, carries the bytes as text, and
 * puts all of it inside one function that the first walk calls.
 *
 *   node third-party/onomancy-place/pack.mjs          write the module
 *   node third-party/onomancy-place/pack.mjs check    fail where the module differs from what these files pack to
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = (name) => fileURLToPath(new URL(name, import.meta.url)), OUT = here("../../packages/lararium-mesh/src/onomancy-walk.generated.ts");
for (const line of readFileSync(here("SHA256SUMS"), "utf8").trim().split("\n")) {
  const [sum, name] = line.split(/\s+/);
  if (createHash("sha256").update(readFileSync(here(name))).digest("hex") !== sum) throw new Error(`${name} differs from its sum in SHA256SUMS`);
}
const glue = readFileSync(here("onomancy_place.js"), "utf8"), cut = glue.indexOf("async function __wbg_load(");
if (cut < 0) throw new Error("the loader carries no fetching part to drop; read its new shape before packing it");
const calls = glue.slice(0, cut).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/^export /gm, "").replace(/\n{2,}/g, "\n").trim();
if (/\b(import|export|fetch|require)\b/.test(calls)) throw new Error("the loader reaches outside itself; read it before packing it");
const text = `// @ts-nocheck
// Packed by third-party/onomancy-place/pack.mjs from our fork of Onomancy (Ink & Switch; MIT OR Apache-2.0). Edit nothing here.
/* eslint-disable */
/** The walk's compiled bytes, as base64 text. */
export const WALK_BYTES: string = "${readFileSync(here("onomancy_place_bg.wasm")).toString("base64")}";
/** Start the walk from its bytes and answer its one call. */
export function startWalk(bytes: Uint8Array): (start: string, steps: number, ask: (route: string[], step: number) => unknown) => unknown[] {
${calls.replace(/^/gm, "  ")}
  __wbg_finalize_init(new WebAssembly.Instance(new WebAssembly.Module(bytes), __wbg_get_imports()));
  return walkBooks;
}
`;
if (process.argv[2] === "check") {
  if (readFileSync(OUT, "utf8") !== text) { console.error("onomancy-walk.generated.ts differs from its sources; run pack.mjs"); process.exit(1); }
  console.log("onomancy-walk.generated.ts matches its sources");
} else { writeFileSync(OUT, text); console.log(`${text.length} characters written`); }
