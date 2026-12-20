// vitest-scratch-house — a vitest setup file: a suite worker that inherits no house root names a fresh scratch one.
//
// Every house-state resolver reads LAR_ROOT alone and refuses an unnamed root (`HouseRootUnnamed`); none falls back.
// A suite that drives those resolvers without naming its own root would refuse, so each worker that starts with no
// LAR_ROOT names one here: a fresh `mkdtemp` directory under the OS temp dir, carrying the harness's scratch marker
// (`.lar-test-scratch`, the file `tools/test-scratch-marker.mjs` writes), so the ephemeral verdict and the custody test
// door both read it as scratch. A worker keeps an inherited LAR_ROOT ONLY where that root carries the marker (a suite
// that staged its own scratch); a live house root it inherited (a forge bench body wakes with LAR_ROOT=/lar) never
// reaches a suite: the worker names a fresh scratch over it, so no test writes into the house it runs beside.
// The directory leaves on exit; before creating one, a worker sweeps marked siblings whose recorded PID names no living process.
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MARKER_NAME = ".lar-test-scratch";

// The outbox seats on a forge body's home before the house root, and a put rests there before it is sent: an inherited seat
// would rest suite writes beside the body's real ones, which the next real call pours into the live house.
delete process.env.LARES_OUTBOX;
delete process.env.LARES_FORGE_HOME;

const inherited = process.env.LAR_ROOT?.trim();
if (!inherited || !existsSync(join(inherited, MARKER_NAME))) {
  // Each candidate stands alone: races and inaccessible entries never prevent the suite from starting.
  let entries = [];
  try { entries = readdirSync(tmpdir()); } catch { /* leave the sweep for another worker */ }
  for (const entry of entries) {
    if (!entry.startsWith("lar-suite-house-")) continue;
    const candidate = join(tmpdir(), entry);
    let marker;
    try { marker = readFileSync(join(candidate, MARKER_NAME), "utf8"); } catch { continue; }
    const match = /\bpid (\d+)\b/.exec(marker);
    if (!match) continue;
    const pid = Number(match[1]);
    if (!Number.isSafeInteger(pid) || pid <= 0) continue;
    let dead = false;
    try { process.kill(pid, 0); } catch (error) { dead = error.code === "ESRCH"; }
    if (dead) { try { rmSync(candidate, { recursive: true, force: true }); } catch { /* another worker may race */ } }
  }
  const root = mkdtempSync(join(tmpdir(), "lar-suite-house-"));
  writeFileSync(join(root, MARKER_NAME), `staged by a vitest worker (pid ${process.pid}); the custody test door acts only where this stands\n`);
  process.env.LAR_ROOT = root;
  process.once("exit", () => { try { rmSync(root, { recursive: true, force: true }); } catch { /* the OS temp dir sweeps it */ } });
}
