/**
 * L6 doctor — the read-only sweep enumerates a store's docs and tallies the probe verdicts
 * without mutating anything. The mock probe pins the classification + report shape.
 */
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { sweepDocs } from "@lararium/mesh/doctor-sweep";
import { type DocLoadProbe, type ProbeResult } from "@lararium/mesh/doc-load-probe-contract";
import { describe, expect, test } from "vitest";

import { enumerateStoreDocs, formatDoctorReport } from "../src/doctor.js";

function seedDoc(root: string, documentId: string): void {
  const base = join(root, documentId.slice(0, 2), documentId.slice(2));
  mkdirSync(join(base, "snapshot"), { recursive: true });
  writeFileSync(join(base, "snapshot", "head0"), Uint8Array.from([0x85, 0x6f, 0x4a, 0x83]));
}

describe("enumerateStoreDocs", () => {
  test("finds sharded docs, skips aux dirs", () => {
    const root = mkdtempSync(join(tmpdir(), "lares-doctor-"));
    seedDoc(root, "44u4T4NwgkkCoBdze4gyY8pFSNQC");
    seedDoc(root, "ofJubP6fZHdGgKcAtYjsMwtZk95");
    // aux dirs that must NOT read as docs
    mkdirSync(join(root, "cas"), { recursive: true });
    mkdirSync(join(root, "daemon", "44", "sub"), { recursive: true });
    writeFileSync(join(root, "catalog-url"), "automerge:xyz");

    const ids = enumerateStoreDocs(root).sort();
    expect(ids).toEqual(["44u4T4NwgkkCoBdze4gyY8pFSNQC", "ofJubP6fZHdGgKcAtYjsMwtZk95"]);
  });
});

describe("sweepDocs", () => {
  const mockProbe = (verdicts: Record<string, ProbeResult["status"]>): DocLoadProbe => ({
    probe: async (documentId) => {
      const status = verdicts[documentId] ?? "ok";
      return status === "ok"
        ? { documentId, status }
        : { documentId, status, reason: "mock condemn" };
    },
  });

  test("tallies healthy vs condemned and marks degraded", async () => {
    const report = await sweepDocs(
      ["aaa1", "bbb2", "ccc3"],
      mockProbe({ bbb2: "aborted" }),
      { concurrency: 2 },
    );
    expect(report.total).toBe(3);
    expect(report.healthy).toBe(2);
    expect(report.condemned).toBe(1);
    expect(report.degraded).toBe(true);
  });

  test("all-clean store reports not degraded", async () => {
    const report = await sweepDocs(["aaa1", "bbb2"], mockProbe({}));
    expect(report.degraded).toBe(false);
    const text = formatDoctorReport(report, "/tmp/store");
    expect(text).toMatch(/all clean/);
  });

  test("names a hive directory without an archive", async () => {
    const root = mkdtempSync(join(tmpdir(), "lares-doctor-hive-"));
    const missing = join(root, "hives", "missing");
    const present = join(root, "hives", "present");
    mkdirSync(missing, { recursive: true });
    mkdirSync(present, { recursive: true });
    writeFileSync(join(present, "archive"), "archive");
    const report = await sweepDocs([], mockProbe({}));
    const text = formatDoctorReport(report, root);
    expect(text).toContain(`hive holds no archive: ${missing}`);
    expect(text).not.toContain(present);
  });

  // A probe that spent its own patience (unresolved) names NO safety verdict: it must
  // count apart from condemned, and it must NEVER flip `degraded`.
  test("unresolved counts apart from condemned and never degrades the chart", async () => {
    const report = await sweepDocs(
      ["aaa1", "bbb2", "ccc3"],
      mockProbe({ bbb2: "unresolved" }),
      { concurrency: 2 },
    );
    expect(report.total).toBe(3);
    expect(report.condemned).toBe(0);
    expect(report.unresolved).toBe(1);
    expect(report.healthy).toBe(2);
    expect(report.degraded).toBe(false);
  });

  test("formatDoctorReport names unresolved docs apart from condemned, never under 'condemned:'", () => {
    const text = formatDoctorReport(
      {
        entries: [
          { documentId: "aaa1", status: "aborted", reason: "wasm poison" },
          { documentId: "bbb2", status: "unresolved", reason: "load exceeded 30000ms — no verdict" },
        ],
        total: 2, healthy: 0, sealed: 0, condemned: 1, unresolved: 1, degraded: true,
      },
      "/tmp/store",
    );
    expect(text).toMatch(/condemned:\n\s+aaa1/);
    expect(text).toMatch(/unresolved \(no verdict/);
    expect(text).toMatch(/bbb2.*unresolved/);
    // aaa1 must not appear under the unresolved heading, and bbb2 must not appear condemned.
    const condemnedBlock = text.split("unresolved (no verdict")[0] ?? "";
    expect(condemnedBlock).not.toMatch(/bbb2/);
  });
});
