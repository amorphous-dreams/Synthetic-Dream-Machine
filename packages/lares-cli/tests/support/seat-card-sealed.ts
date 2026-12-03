/**
 * seat-card-sealed — a vitest setup file: each CLI suite worker stands in a scratch cwd with no seat card above it and
 * names no `LARES_SEAT_CARD`. Every `lares` call walks up from its working directory to a bench's `.lares/seat`, so a suite
 * that drove a door from the bench's own cwd stamped that bench's `work=` onto its puts. The scratch directory carries no
 * card, a call stamps nobody, and a suite that wants a seat names its own card (a fixture bench or a `LARES_SEAT_CARD`).
 * The scratch directory stands as a git checkout with an `origin`, so a door that reads the repository from its cwd still
 * answers. The directory leaves with the worker.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SEAT_CARD_ENV } from "../../src/seat-card.js";

const scratch = realpathSync(mkdtempSync(join(tmpdir(), "lares-cli-nocard-")));
const git = (...argv: string[]) => execFileSync("git", argv, { cwd: scratch, stdio: "ignore" });
git("init", "-q");
git("remote", "add", "origin", "https://example.invalid/scratch/bench.git");
delete process.env[SEAT_CARD_ENV];
process.chdir(scratch);
process.once("exit", () => { try { process.chdir(tmpdir()); rmSync(scratch, { recursive: true, force: true }); } catch { /* the OS temp dir sweeps it */ } });
