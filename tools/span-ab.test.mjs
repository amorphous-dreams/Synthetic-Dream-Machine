import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runCell, standTree, synth } from "./span-ab.mjs";

const ROOT = join(import.meta.dirname, "..");
const ENGINE = join(ROOT, "third-party", "automerge", "automerge-3.5.0-split-capacity.tgz");
/** The installed automerge-repo, read off the checkout's own pnpm store. */
function repoDir() {
  const store = join(ROOT, "node_modules", ".pnpm");
  const at = readdirSync(store).find((e) => e.startsWith("@automerge+automerge-repo@"));
  assert.ok(at, "the checkout installs @automerge/automerge-repo");
  return join(store, at, "node_modules", "@automerge", "automerge-repo");
}

test("THE CELL RUNNER READS A TINY FIXTURE: a fresh process loads it through the tree's repo, edits it, and reads the load's spend and a byte-identical round trip", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "span-ab-"));
  const was = process.env.LAR_ROOT;
  process.env.LAR_ROOT = scratch;
  try {
    const tree = standTree("tiny", ENGINE, repoDir());
    const { A } = await import(pathToFileURL(join(tree, "probe.mjs")).href);
    const fixture = join(scratch, "fixtures", "tiny");
    const made = await synth(fixture, A, { records: 12, textBodies: 2, textAppends: 6, ledgers: 2, ledgerAppends: 4, tail: 3 });
    assert.deepEqual([readdirSync(join(fixture, "snapshot")).length, readdirSync(join(fixture, "incremental")).length], [1, 3], "one snapshot, then each tail change as its own incremental");
    const r = runCell(tree, fixture, 5);
    assert.equal(r.crash, undefined, JSON.stringify(r.crash));
    assert.equal(r.oom, undefined, JSON.stringify(r.oom));
    assert.equal(r.changes, made.changes, "the cell loads every change the fixture rests");
    assert.equal(r.ops, made.ops);
    assert.ok(r.wasmAfterLoadMB > 0 && r.wasmAfterEditsMB >= r.wasmAfterLoadMB, "wasm pages never return, so the edits read at or above the load");
    assert.ok(r.peakRssMB > 0 && r.loadMs >= 0);
    assert.equal(r.roundTrip, true);
  } finally {
    if (was === undefined) delete process.env.LAR_ROOT; else process.env.LAR_ROOT = was;
    rmSync(scratch, { recursive: true, force: true });
  }
});

test("an unset house root refuses: every tree and fixture rests under a named scratch root", () => {
  const was = process.env.LAR_ROOT;
  process.env.LAR_ROOT = " ";
  try { assert.throws(() => standTree("x", ENGINE, "/nowhere"), /LAR_ROOT names no house root/); }
  finally { if (was === undefined) delete process.env.LAR_ROOT; else process.env.LAR_ROOT = was; }
});
