/**
 * memory-ash — wave `memory-stage-ash-restore` of lar:///ha.ka.ba/lares/docs/pono/working-memory-stage#/ash: the pin before the
 * ash (a projection-git commit naming slug, titles and tests, refused over an uncommitted projection).
 */
import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ASH_SUBJECT_PREFIX, ashManifest, pinAsh, runGit } from "../src/index.js";

/** A pool with its own history and one committed plane, as `lares surface init` and a sitting's close leave it. */
function pool(): string {
  const dir = mkdtempSync(join(tmpdir(), "memory-ash-"));
  const g = (...args: string[]) => { const r = runGit(args, dir); if (r.code !== 0) throw new Error(r.stderr); return r.stdout; };
  g("init", "-q");
  g("config", "user.email", "ash@lararium.test");
  g("config", "user.name", "ash drill");
  mkdirSync(join(dir, "wikis", "daemon"), { recursive: true });
  writeFileSync(join(dir, "wikis", "daemon", "note.tid"), "title: note\n\nbody\n");
  g("add", "-A");
  g("commit", "-q", "-m", "seed");
  return dir;
}

const RECORDS = [
  { title: "lar:///ha.ka.ba/kahua/memory/work/drill", fields: { title: "lar:///ha.ka.ba/kahua/memory/work/drill", text: "! Drill\n", tags: "a b" } },
  { title: "lar:///ha.ka.ba/kahua/memory/work/drill#/open", fields: { title: "lar:///ha.ka.ba/kahua/memory/work/drill#/open", text: "!! Open\n" } },
];

describe("pin before ash", () => {
  it("commits the manifest under the ash subject, naming the slug, every title and every test, and tags the revision", () => {
    const dir = pool();
    const manifest = ashManifest("drill-1", RECORDS, ["packages/lararium-node/tests/memory-ash.test.ts"]);
    const pinned = pinAsh(dir, manifest);
    expect(pinned.ok).toBe(true);
    if (!pinned.ok) return;
    const message = runGit(["log", "-1", "--format=%B", pinned.sha], dir).stdout;
    expect(message.startsWith(`${ASH_SUBJECT_PREFIX}drill-1`)).toBe(true);
    for (const r of RECORDS) expect(message).toContain(`TITLE ${r.title}`);
    expect(message).toContain("TEST packages/lararium-node/tests/memory-ash.test.ts");
    expect(runGit(["rev-parse", "refs/tags/ash/drill-1^{commit}"], dir).stdout.trim()).toBe(pinned.sha);
    expect(runGit(["status", "--porcelain"], dir).stdout.trim()).toBe("");
  });

  it("refuses while the projection holds uncommitted changes the ash would sweep in, and names them", () => {
    const dir = pool();
    writeFileSync(join(dir, "wikis", "daemon", "note.tid"), "title: note\n\nmoved\n");
    const pinned = pinAsh(dir, ashManifest("drill-2", RECORDS, ["t"]));
    expect(pinned.ok).toBe(false);
    if (pinned.ok) return;
    expect(pinned.code).toBe("projection-uncommitted");
    expect(pinned.detail).toContain("wikis/daemon/note.tid");
    expect(runGit(["tag", "-l", "ash/*"], dir).stdout.trim()).toBe("");
  });

  it("refuses a slug already pinned, a pool with no history, and an ash naming no test", () => {
    const dir = pool();
    expect(pinAsh(dir, ashManifest("drill-3", RECORDS, ["t"])).ok).toBe(true);
    const again = pinAsh(dir, ashManifest("drill-3", RECORDS, ["t"]));
    expect(again.ok === false && again.code).toBe("ash-slug-taken");
    const bare = mkdtempSync(join(tmpdir(), "memory-ash-bare-"));
    const none = pinAsh(bare, ashManifest("drill-4", RECORDS, ["t"]));
    expect(none.ok === false && none.code).toBe("no-pool-history");
    expect(() => ashManifest("drill-5", RECORDS, [])).toThrow(/ash-untested/);
    expect(() => ashManifest("Bad Slug", RECORDS, ["t"])).toThrow(/ash-slug-malformed/);
  });
});
