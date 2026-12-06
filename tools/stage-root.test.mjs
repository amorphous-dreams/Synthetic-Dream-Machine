// The tools' stage root and the plugin hooks' twin read the root the mesh names.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { STAGE_ROOT, FORGE_BRANCH } from "./stage-root.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "packages/lararium-mesh/src/stage-roots.ts"), "utf8");

test("the tools' stage root equals the mesh's, and the forge branch stands under it", () => {
  assert.equal(/export const STAGE_ROOT = "([^"]+)";/.exec(source)?.[1], STAGE_ROOT);
  assert.equal(FORGE_BRANCH, `${STAGE_ROOT}forge/`);
  assert.match(source, /export const FORGE_BRANCH = `\$\{STAGE_ROOT\}forge\/`;/);
});

test("the plugin hooks' twin names the same root", () => {
  const hook = readFileSync(join(root, "packages/lares-cli/.claude-plugin/hooks/lares-wake-core.mjs"), "utf8");
  assert.equal(/export const STATE_PREFIX = "([^"]+)state\/";/.exec(hook)?.[1], STAGE_ROOT);
});
