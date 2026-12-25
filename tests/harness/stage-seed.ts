/**
 * stage-seed — one seed per run, cut from this checkout's canon, so a scratch house holds the carriers its terminal speaks.
 *
 * The tracked `genesis/` carries the last release's floor (lar:///ha.ka.ba/lararium/node/genesis-island#/the-floor-rides-releases);
 * a house grown from it answers today's terminal with that release's carriers.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const REPO = resolve(import.meta.dirname, "../..");

export default function setup(): () => void {
  const seed = mkdtempSync(join(process.env["LAR_STAGE_DIR"] || tmpdir(), "lares-seed-"));
  cpSync(join(REPO, "genesis"), seed, { recursive: true });
  execFileSync("npx", ["tsx", "scripts/build-genesis-island.ts", "--release", "--genesis", seed], { cwd: join(REPO, "packages/lararium-node"), stdio: ["ignore", "ignore", "inherit"] });
  process.env["LAR_STAGED_SEED"] = seed;
  return () => rmSync(seed, { recursive: true, force: true });
}
