/**
 * doctor (node) — the nodefs read-side of the health sweep. Enumerates every doc in a
 * NodeFS store root, probes each through the L1 child_process boundary, and hands back the
 * isomorphic `DoctorReport`. Read-only — the `git fsck` role. `lares vessel read vessel` renders
 * it; restore a known-good disk carrier before returning a condemned document to a writable plane.
 */

import { readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { sweepDocs, type DoctorReport } from "@lararium/mesh/doctor-sweep";
import { makeChildProcessDocLoadProbe } from "./doc-load-probe.js";
import { storeLayout, vesselHomeDirs } from "./vessel-homes.js";

const SHARD_RE = /^[0-9A-Za-z]{2}$/;

/**
 * List every documentId stored under a NodeFS root: under its two homes (`custody/`, `replica/`) where it rests by fate,
 * else flat. A doc lives at `<home or root>/<shard2>/<rest>/{snapshot,incremental}` — the id reads back as `shard2 + rest`.
 * The aux dirs (`cas`, `capture-nalu`, `daemon`/`lares` sub-stores, quarantine folders)
 * carry no 2-char shard name and drop out.
 */
export function enumerateStoreDocs(storageDir: string): string[] {
  // A store that rests by fate lists its two durable homes; any other store lists flat (`storeLayout`).
  if (storeLayout(storageDir) !== "fate") return enumerateFlatDocs(storageDir);
  const homes = vesselHomeDirs(storageDir);
  return [...enumerateFlatDocs(homes.custody), ...enumerateFlatDocs(homes.replica)];
}

function enumerateFlatDocs(storageDir: string): string[] {
  const out: string[] = [];
  let shards: string[];
  try {
    shards = readdirSync(storageDir);
  } catch {
    return out;
  }
  for (const shard of shards) {
    if (!SHARD_RE.test(shard)) continue;
    const shardPath = join(storageDir, shard);
    try {
      if (!statSync(shardPath).isDirectory()) continue;
    } catch {
      continue;
    }
    for (const rest of readdirSync(shardPath)) {
      const docPath = join(shardPath, rest);
      try {
        if (!statSync(docPath).isDirectory()) continue;
      } catch {
        continue;
      }
      if (existsSync(join(docPath, "snapshot")) || existsSync(join(docPath, "incremental"))) {
        out.push(shard + rest);
      }
    }
  }
  return out;
}

/** Probe every doc in the store and tally the health chart. Read-only. */
export async function runDoctor(
  storageDir: string,
  opts: { concurrency?: number } = {},
): Promise<DoctorReport> {
  const ids = enumerateStoreDocs(storageDir);
  const probe = makeChildProcessDocLoadProbe(storageDir);
  return sweepDocs(ids, probe, { concurrency: opts.concurrency ?? 4 });
}

/** Render a DoctorReport as an operator-facing prose block. */
export function formatDoctorReport(report: DoctorReport, storageDir: string): string {
  const lines: string[] = [];
  lines.push(`vessel doctor — ${storageDir}`);
  const hives = join(storageDir, "hives");
  let missingArchive = false;
  try {
    for (const entry of readdirSync(hives, { withFileTypes: true })) {
      if (entry.isDirectory() && !existsSync(join(hives, entry.name, "archive"))) {
        missingArchive = true;
        lines.push(`  hive holds no archive: ${join(hives, entry.name)}`);
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  lines.push(`  ${report.total} docs · ${report.healthy} healthy · ${report.sealed} sealed (sound envelopes; only the vessel's key reads inside) · ${report.condemned} condemned · ${report.unresolved} unresolved (liveness, no verdict)`);
  const bad        = report.entries.filter((e) => e.status === "torn" || e.status === "load-error" || e.status === "aborted").sort((a, b) => a.documentId.localeCompare(b.documentId));
  const unresolved = report.entries.filter((e) => e.status === "unresolved").sort((a, b) => a.documentId.localeCompare(b.documentId));
  if (bad.length === 0 && unresolved.length === 0) {
    if (!missingArchive) lines.push(`  all clean ✓`);
  } else {
    if (bad.length > 0) {
      lines.push(`  condemned:`);
      for (const e of bad) {
        lines.push(`    ${e.documentId}  [${e.status}]  ${e.reason ?? ""}`.trimEnd());
      }
      lines.push(`  recovery: restore its disk mirror, then stand the vessel (\`lares vessel stand\`): the stand's pour lands the mirror again (canon reads the floor beneath and pours nothing)`);
    }
    if (unresolved.length > 0) {
      // H2 — never named "condemned": this door never learned whether these docs are sound.
      lines.push(`  unresolved (no verdict — re-probe, never auto-quarantine):`);
      for (const e of unresolved) {
        lines.push(`    ${e.documentId}  [${e.status}]  ${e.reason ?? ""}`.trimEnd());
      }
    }
  }
  return lines.join("\n");
}
