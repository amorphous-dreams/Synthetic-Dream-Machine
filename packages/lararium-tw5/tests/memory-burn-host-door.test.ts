/** Exercise the host burn against the packed wiki's actual retain gate, not a fabricated verdict. */
import { describe, expect, test } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { burnWithAsh } from "../../lararium-node/src/memory-ash.js";
import { runGit } from "../../lararium-node/src/watch-core.js";
import { FACE_PROFILE, MEMORY_PROFILE_BINDING } from "../src/memory-profile.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";

const title = "lar:///ha.ka.ba/kahua/memory/misc/burn-door-orphan";
const profile = "lar:///ha.ka.ba/kahua/memory/state/burn-door-profile";
function pool() {
  const dir = mkdtempSync(join(tmpdir(), "burn-door-"));
  const git = (...args: string[]) => { const r = runGit(args, dir); if (r.code) throw new Error(r.stderr); };
  git("init", "-q"); git("config", "user.email", "test@example.invalid"); git("config", "user.name", "burn door");
  writeFileSync(join(dir, "seed"), "seed"); git("add", "seed"); git("commit", "-qm", "seed");
  return dir;
}

describe.skipIf(wikiSkip)(`host burn through the actual wiki gate${skipNote}`, () => {
  test("a retained record never pins; an eligible orphan pins, drills and burns", async () => {
    const e = await bootTestWiki();
    const face = e.wiki.getTiddler(FACE_PROFILE)!.fields as Record<string, string>;
    const setProfile = (extra = "") => e.setTiddler({ ...face, title: profile, keeper: "operator", "frontier-policy": "declared", text: `${face.text}\n${extra}` });
    setProfile(`HOLD ${title} preserve this record`);
    e.setTiddler({ title: MEMORY_PROFILE_BINDING, text: profile });
    e.setTiddler({ title, text: "orphan", "memory-kind": "log", keeper: "lane-done" });
    const wiki = {
      fields: (t: string) => (e.wiki.getTiddler(t) as { fields?: Record<string, unknown> } | undefined)?.fields,
      filter: (expr: string) => e.wiki.filterTiddlers(expr),
      put: (_t: string, fields: Readonly<Record<string, unknown>>) => e.setTiddler(fields as Record<string, string>),
      remove: (t: string) => e.wiki.deleteTiddler(t),
    };
    const dir = pool();
    const opts = { pool: dir, slug: "door-test", titles: [title], tests: ["memory-burn-host-door"], day: "2026-12-02", wiki };
    const refused = await burnWithAsh(opts);
    expect(refused).toMatchObject({ ok: false, code: "burn-retained", detail: expect.stringContaining("hold preserve this record") });
    expect(runGit(["tag", "-l", "ash/*"], dir).stdout.trim()).toBe("");
    expect(wiki.fields(title)).toBeDefined();
    setProfile();
    const burned = await burnWithAsh(opts);
    expect(burned).toMatchObject({ ok: true, burned: [title] });
    expect(wiki.fields(title)).toBeUndefined();
  }, 60_000);
});
