/**
 * memory-ash — wave `memory-stage-ash-restore` of lar:///ha.ka.ba/lares/docs/pono/working-memory-stage#/ash: the pin before the
 * ash (a projection-git commit naming slug, titles and tests, refused over an uncommitted projection).
 */
import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ASH_SUBJECT_PREFIX, GHOST_PREFIX, ashManifest, burnWithAsh, captureFamily, ghostAnswer, ghostRecords, ghostTitle, pinAsh, readAsh, restoreAsh, restoreCommand, restoreDrill, runGit } from "../src/index.js";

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

  it("leaves another writer's dirt out of its commit and pins its own candidate paths with the ash", () => {
    const dir = pool();
    writeFileSync(join(dir, "wikis", "daemon", "note.tid"), "title: note\n\nmoved\n");
    const own = join(dir, "wikis", "daemon", "ha.ka.ba", "kahua", "memory", "work");
    mkdirSync(own, { recursive: true });
    writeFileSync(join(own, "drill.tid"), "title: drill\n\nown\n");
    const pinned = pinAsh(dir, ashManifest("drill-2", RECORDS, ["t"]));
    expect(pinned.ok).toBe(true);
    if (!pinned.ok) return;
    const files = runGit(["show", "--name-only", "--format=", pinned.sha], dir).stdout.trim().split("\n").sort();
    expect(files).toEqual(["ash/drill-2.json", "wikis/daemon/ha.ka.ba/kahua/memory/work/drill.tid"]);
    expect(runGit(["status", "--porcelain"], dir).stdout.trimEnd()).toBe(" M wikis/daemon/note.tid");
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

/** A wiki as the restore reads and writes it: an in-memory engine stand-in whose put stamps `modified`, as the engine does. */
function wiki(seed: ReadonlyArray<{ title: string; fields: Record<string, unknown> }> = []) {
  const store = new Map<string, Record<string, unknown>>(seed.map((r) => [r.title, { ...r.fields }]));
  const puts: string[] = [];
  return {
    store, puts,
    fields: (title: string) => store.get(title),
    slotsOf: (base: string) => [...store.keys()].filter((t) => t.startsWith(`${base}#`)),
    put: (title: string, fields: Record<string, unknown>) => { puts.push(title); store.set(title, { ...fields, modified: "20261202000000000" }); },
  };
}

describe("verified restore", () => {
  const BASE = RECORDS[0]!.title;
  const SLOT = RECORDS[1]!.title;

  it("captures a base with its family of #/ slots, and refuses an absent record", () => {
    const live = wiki(RECORDS);
    const captured = captureFamily(live, [BASE]);
    expect(captured.ok && captured.records.map((r) => r.title)).toEqual([BASE, SLOT]);
    const gone = captureFamily(live, ["lar:///ha.ka.ba/kahua/memory/work/none"]);
    expect(gone.ok === false && gone.code).toBe("record-absent");
  });

  it("reads a burned record back from the ash commit into the live wiki through the put door, with its family, and verifies it", async () => {
    const dir = pool();
    const pinned = pinAsh(dir, ashManifest("restore-1", RECORDS, ["t"]));
    expect(pinned.ok).toBe(true);
    const read = readAsh(dir, "restore-1");
    expect(read.ok).toBe(true);
    if (!read.ok || !pinned.ok) return;
    expect(read.sha).toBe(pinned.sha);
    const live = wiki();
    const restored = await restoreAsh(read.manifest, [BASE], live);
    expect(restored.ok && restored.restored).toEqual([BASE, SLOT]);
    expect(live.store.get(BASE)?.["text"]).toBe("! Drill\n");
    expect(live.store.get(SLOT)?.["text"]).toBe("!! Open\n");
  });

  it("restores a slot with its base when the base stands burned, and leaves a byte-equal live record standing", async () => {
    const dir = pool();
    pinAsh(dir, ashManifest("restore-2", RECORDS, ["t"]));
    const read = readAsh(dir, "restore-2");
    if (!read.ok) throw new Error(read.detail);
    const live = wiki([RECORDS[1]!]);
    const restored = await restoreAsh(read.manifest, [SLOT], live);
    expect(restored.ok && restored.restored).toEqual([BASE]);
    expect(restored.ok && restored.standing).toEqual([SLOT]);
  });

  it("refuses to overwrite a newer live version, writing nothing", async () => {
    const dir = pool();
    pinAsh(dir, ashManifest("restore-3", RECORDS, ["t"]));
    const read = readAsh(dir, "restore-3");
    if (!read.ok) throw new Error(read.detail);
    const live = wiki([{ title: SLOT, fields: { title: SLOT, text: "!! Open, since revised\n" } }]);
    const restored = await restoreAsh(read.manifest, [BASE], live);
    expect(restored.ok === false && restored.code).toBe("newer-live");
    expect(live.puts).toEqual([]);
  });

  it("refuses a corrupt, an unreachable and an incomplete ash", () => {
    const dir = pool();
    expect(readAsh(dir, "never-pinned").ok === false && (readAsh(dir, "never-pinned") as { code: string }).code).toBe("ash-unreachable");
    // A corrupt ash: the manifest's bytes moved after the hash was taken.
    const corrupt = ashManifest("restore-4", RECORDS, ["t"]);
    const bent = { ...corrupt, records: corrupt.records.map((r, i) => (i === 0 ? { ...r, fields: { ...r.fields, text: "bent" } } : r)) };
    pinAsh(dir, bent);
    const c = readAsh(dir, "restore-4");
    expect(c.ok === false && c.code).toBe("ash-corrupt");
    // An incomplete ash: the commit body names a title the manifest no longer carries.
    const whole = ashManifest("restore-5", RECORDS, ["t"]);
    pinAsh(dir, { ...whole, records: whole.records.slice(0, 1) }, (args, cwd) => {
      if (args[0] === "commit") {
        const body = args.indexOf("-m", 3);
        const extended = [...args];
        extended[body + 1] = `${String(args[body + 1])}\nTITLE ${SLOT} ${whole.records[1]!.hash}`;
        return runGit(extended, cwd);
      }
      return runGit(args, cwd);
    });
    const i = readAsh(dir, "restore-5");
    expect(i.ok === false && i.code).toBe("ash-incomplete");
  });

  it("drills the restore on the fixture into an isolated target before any burn", async () => {
    const dir = pool();
    pinAsh(dir, ashManifest("drill-6", RECORDS, ["t"]));
    const drilled = await restoreDrill(dir, "drill-6");
    expect(drilled.ok && drilled.verified).toEqual([BASE, SLOT]);
  });
});

describe("ghosts", () => {
  const BASE = RECORDS[0]!.title;

  it("leaves one ghost entry per burned title, naming the day, the ash commit and the restore command", () => {
    const manifest = ashManifest("ghost-1", RECORDS, ["t"]);
    const ghosts = ghostRecords(manifest, "a".repeat(40), "2026-12-02");
    expect(ghosts.map((g) => g.fields["ghost-of"])).toEqual(RECORDS.map((r) => r.title));
    const first = ghosts[0]!;
    expect(first.title).toBe(ghostTitle(BASE));
    expect(first.title.startsWith(GHOST_PREFIX)).toBe(true);
    expect(first.fields["ash"]).toBe("a".repeat(40));
    expect(first.fields["ash-slug"]).toBe("ghost-1");
    expect(first.fields["burned"]).toBe("2026-12-02");
    expect(String(first.fields["text"])).toContain(restoreCommand("ghost-1", BASE));
  });

  it("answers a later reach for a burned title with \"burned on…, restore?\" instead of a bare not-found", () => {
    const [ghost] = ghostRecords(ashManifest("ghost-2", RECORDS, ["t"]), "b".repeat(40), "2026-12-02");
    const line = ghostAnswer(BASE, ghost!.fields);
    expect(line).toBe(`${BASE} burned on 2026-12-02 into ash ghost-2 (${"b".repeat(12)}); restore? ${restoreCommand("ghost-2", BASE)}`);
    expect(ghostAnswer(BASE, undefined)).toBeNull();
    expect(ghostAnswer(BASE, { ...ghost!.fields, "ghost-of": "lar:///other" })).toBeNull();
  });
});

describe("reachability gates the burn", () => {
  const BASE = RECORDS[0]!.title;
  const SLOT = RECORDS[1]!.title;

  /** The live wiki a burn reads: the retain verdict answers per title off `verdicts`, and the remove door logs each title. */
  function burnable(verdicts: Record<string, string>) {
    const w = wiki(RECORDS);
    const removed: string[] = [];
    const filters: string[] = [];
    return {
      ...w, removed, filters,
      filter: (expr: string) => { filters.push(expr); const rows = Object.keys(verdicts).filter((t) => expr.includes(`[${t}]`)).map((t) => verdicts[t]!); const retained = rows.find(row => row.startsWith("RETAIN ")); return [JSON.stringify(retained ? { ok: false, code: "burn-retained", detail: retained, cure: "inspect" } : { ok: true })]; },
      remove: (title: string) => { removed.push(title); w.store.delete(title); },
    };
  }

  it("refuses the burn while lares.retain reads RETAIN for any title of the family, pinning and removing nothing", async () => {
    const dir = pool();
    const live = burnable({ [BASE]: `REVIEW ${BASE} · kind=working · owner=drill`, [SLOT]: `RETAIN ${SLOT} · hold dissent (cure: …)` });
    const burn = await burnWithAsh({ pool: dir, slug: "burn-1", titles: [BASE], tests: ["t"], day: "2026-12-02", wiki: live });
    expect(burn.ok === false && burn.code).toBe("burn-retained");
    expect(burn.ok === false && burn.detail).toContain("hold dissent");
    expect(live.filters[0]).toContain("lares.burn-gate[]");
    expect(live.removed).toEqual([]);
    expect(runGit(["tag", "-l", "ash/*"], dir).stdout.trim()).toBe("");
  });

  it("burns a REVIEW family only after the pin and the drill, slots before the base, leaving a ghost per title", async () => {
    const dir = pool();
    const live = burnable({ [BASE]: `REVIEW ${BASE} · kind=working · owner=drill`, [SLOT]: `REVIEW ${SLOT} · kind=working · owner=drill` });
    const burn = await burnWithAsh({ pool: dir, slug: "burn-2", titles: [BASE], tests: ["t"], day: "2026-12-02", wiki: live });
    expect(burn.ok).toBe(true);
    if (!burn.ok) return;
    expect(live.removed).toEqual([SLOT, BASE]);
    expect(runGit(["rev-parse", "refs/tags/ash/burn-2^{commit}"], dir).stdout.trim()).toBe(burn.sha);
    expect(ghostAnswer(BASE, live.store.get(ghostTitle(BASE)))).toContain("burned on 2026-12-02 into ash burn-2");
    expect(ghostAnswer(SLOT, live.store.get(ghostTitle(SLOT)))).toContain("restore?");
    // And the ash restores what burned.
    const read = readAsh(dir, "burn-2");
    if (!read.ok) throw new Error(read.detail);
    const back = await restoreAsh(read.manifest, [BASE], live);
    expect(back.ok && back.restored).toEqual([BASE, SLOT]);
  });

  it("burns through a pool a neighbour writer keeps dirty, committing only its own paths and leaving the neighbour's", async () => {
    const dir = pool();
    writeFileSync(join(dir, "wikis", "daemon", "note.tid"), "title: note\n\nneighbour moved\n");
    const live = burnable({ [BASE]: `REVIEW ${BASE} · kind=working · owner=drill`, [SLOT]: `REVIEW ${SLOT} · kind=working · owner=drill` });
    const burn = await burnWithAsh({ pool: dir, slug: "burn-dirty", titles: [BASE], tests: ["t"], day: "2026-12-02", wiki: live });
    expect(burn.ok).toBe(true);
    expect(runGit(["status", "--porcelain"], dir).stdout.trimEnd()).toBe(" M wikis/daemon/note.tid");
  });

  it("refuses a title the filter grammar cannot carry, before any read", async () => {
    const live = burnable({});
    const burn = await burnWithAsh({ pool: pool(), slug: "burn-3", titles: ["a]]b"], tests: ["t"], day: "2026-12-02", wiki: live });
    expect(burn.ok === false && burn.code).toBe("title-unfilterable");
  });
});

describe("Aftermath rechecks and resumes from the immutable ash", () => {
  const first = "lar:///ha.ka.ba/kahua/memory/residue/ferry/a";
  const second = "lar:///ha.ka.ba/kahua/memory/residue/ferry/b";
  const seed = [first, second].map(title => ({ title, fields: { title, text: "whole provenance", "memory-kind": "log" } }));
  function staged() {
    const w = wiki(seed);
    let fail = true;
    const removed: string[] = [];
    return { ...w, removed, retry: () => { fail = false; },
      filter: () => [JSON.stringify({ ok: true })],
      remove: (title: string, expected?: Readonly<Record<string, unknown>>) => {
        expect(expected).toEqual(w.fields(title));
        if (title === second && fail) throw new Error("temporary door refusal");
        removed.push(title); w.store.delete(title);
      },
    };
  }
  it("retries a partial burn without recapturing, deleting completed titles twice or losing a concurrent version", async () => {
    const live = staged(); const dir = pool();
    const opts = { pool: dir, slug: "resume-1", titles: [first, second], tests: ["ladder-and-restore"], day: "2026-12-02", wiki: live, resume: true, authorize: () => ({ ok: true as const }) };
    const partial = await burnWithAsh(opts);
    expect(partial.ok === false && partial.code).toBe("burn-partial");
    expect(live.removed).toEqual([first]);
    expect(live.fields(ghostTitle(first))?.["burn-state"]).toBe("complete");
    live.store.get(second)!.text = "concurrent version";
    live.retry();
    const moved = await burnWithAsh(opts);
    expect(moved.ok === false && moved.code).toBe("burn-moved");
    expect(live.store.get(second)!.text).toBe("concurrent version");
    expect(live.removed).toEqual([first]);
  });
  it("resumes untouched remainder and restores the whole deterministic family from its rooted ash", async () => {
    const live = staged(); const dir = pool();
    const opts = { pool: dir, slug: "resume-2", titles: [first, second], tests: ["ladder-and-restore"], day: "2026-12-02", wiki: live, resume: true };
    expect((await burnWithAsh(opts)).ok).toBe(false);
    live.retry();
    expect((await burnWithAsh(opts)).ok).toBe(true);
    expect((await burnWithAsh(opts)).ok).toBe(true);
    expect(live.removed).toEqual([first, second]);
    const read = readAsh(dir, opts.slug);
    if (!read.ok) throw new Error(read.detail);
    expect((await restoreAsh(read.manifest, null, live)).ok).toBe(true);
    expect(live.fields(first)?.text).toBe("whole provenance");
    expect(live.fields(second)?.text).toBe("whole provenance");
  });
  it("rechecks approval after the drill and refuses a fresh stop before remove", async () => {
    const live = staged(); let checks = 0;
    const result = await burnWithAsh({ pool: pool(), slug: "resume-3", titles: [first], tests: ["t"], day: "2026-12-02", wiki: live, resume: true,
      authorize: () => ++checks === 1 ? { ok: true } : { ok: false, code: "dissent", detail: "stop received", cure: "route to resolver" },
    });
    expect(result.ok === false && result.code).toBe("dissent");
    expect(live.removed).toEqual([]);
  });
  it("refuses a retry that widens scope or changes the context binding", async () => {
    const live = staged(); const dir = pool();
    const opts = { pool: dir, slug: "resume-4", titles: [first, second], tests: ["context-v1"], day: "2026-12-02", wiki: live, resume: true };
    await burnWithAsh(opts);
    const changed = await burnWithAsh({ ...opts, tests: ["context-v2"] });
    expect(changed.ok === false && changed.code).toBe("burn-resume-scope");
  });
});

describe("decision evidence stays separate from disposal", () => {
  it("pins and verifies whole source snapshots but never burns or restores them over live sources", async () => {
    const dir = pool();
    const source = { title: "living-source", fields: { title: "living-source", text: "complete context", provenance: "original" } };
    const manifest = ashManifest("evidence-1", RECORDS, ["restore-and-review"], [source]);
    expect(pinAsh(dir, manifest).ok).toBe(true);
    const read = readAsh(dir, "evidence-1");
    if (!read.ok) throw new Error(read.detail);
    expect(read.manifest.evidence?.[0]?.fields).toEqual(source.fields);
    expect((await restoreDrill(dir, "evidence-1")).ok).toBe(true);
    const restored = new Map();
    expect((await restoreAsh(read.manifest, null, { fields: t => restored.get(t), put: (t, f) => { restored.set(t, f); } })).ok).toBe(true);
    expect(restored.has(source.title)).toBe(false);
  });
});

describe("restore lowers its ghost; a burn reads a ghost over a live record as stale", () => {
  const BASE = RECORDS[0]!.title;
  const SLOT = RECORDS[1]!.title;
  function standing(seed: typeof RECORDS) {
    const store = new Map<string, Record<string, unknown>>(seed.map(r => [r.title, { ...r.fields }]));
    const removed: string[] = [];
    return {
      store, removed,
      fields: (t: string) => store.get(t),
      slotsOf: (b: string) => [...store.keys()].filter(t => t.startsWith(`${b}#`)),
      // The host put door: a standing record refuses unless the same ash and record hash receipt it.
      put: (t: string, f: Record<string, unknown>) => {
        const cur = store.get(t);
        if (cur && !(cur["ash"] && cur["ash"] === f["ash"] && cur["ash-record-hash"] === f["ash-record-hash"])) throw new Error(`put refuses a standing record: ${t}`);
        store.set(t, { ...f });
      },
      remove: (t: string) => { removed.push(t); store.delete(t); },
      filter: () => [JSON.stringify({ ok: true })],
    };
  }
  it("removes each restored title's ghost in the same act", async () => {
    const dir = pool();
    const live = standing(RECORDS);
    const burn = await burnWithAsh({ pool: dir, slug: "lower-1", titles: [BASE], tests: ["t"], day: "2026-12-02", wiki: live });
    expect(burn.ok).toBe(true);
    expect(live.store.has(ghostTitle(BASE))).toBe(true);
    const read = readAsh(dir, "lower-1");
    if (!read.ok) throw new Error(read.detail);
    const back = await restoreAsh(read.manifest, [BASE], live);
    expect(back.ok).toBe(true);
    expect(live.store.has(ghostTitle(BASE))).toBe(false);
    expect(live.store.has(ghostTitle(SLOT))).toBe(false);
  });
  it("burns a second time over a stale ghost, replacing it", async () => {
    const dir = pool();
    const live = standing(RECORDS);
    expect((await burnWithAsh({ pool: dir, slug: "stale-1", titles: [BASE], tests: ["t"], day: "2026-12-02", wiki: live })).ok).toBe(true);
    const read = readAsh(dir, "stale-1");
    if (!read.ok) throw new Error(read.detail);
    // A restore from an older door left the ghost standing over a live record.
    const ghost = { ...live.store.get(ghostTitle(BASE))! };
    for (const r of RECORDS) live.store.set(r.title, { ...r.fields });
    live.store.set(ghostTitle(BASE), ghost);
    const second = await burnWithAsh({ pool: dir, slug: "stale-2", titles: [BASE], tests: ["t"], day: "2026-12-03", wiki: live });
    expect(second.ok).toBe(true);
    expect(live.store.get(ghostTitle(BASE))?.["ash-slug"]).toBe("stale-2");
  });
});

describe("a burn takes its paperwork", () => {
  const a = "lar:///ha.ka.ba/kahua/memory/residue/ferry/a";
  const req = "lar:///ha.ka.ba/kahua/memory/aftermath/ferry";
  const yes = `${req}/yes/1`;
  const inv = "lar:///ha.ka.ba/kahua/memory/aftermath-invitation/ferry";
  const rec = (title: string, text: string) => ({ title, fields: { title, text, "memory-kind": "log" } });
  function staged() {
    const w = wiki([rec(a, "leaf"), rec(req, "[]"), rec(yes, "yes"), rec(inv, "inv")]);
    const live = { ...w, filter: () => [JSON.stringify({ ok: true })], remove: (t: string) => { w.store.delete(t); } };
    return live;
  }
  it("ashes the request, yes records and invitations after the candidates, leaving one receipt on the request", async () => {
    const dir = pool();
    const live = staged();
    const evidence = [req, yes, inv].map(t => ({ title: t, fields: live.fields(t)! }));
    const burn = await burnWithAsh({ pool: dir, slug: "paper-1", titles: [a], tests: ["t"], day: "2026-12-02", wiki: live, evidence, paperwork: [req, yes, inv] });
    expect(burn.ok ? "" : `${burn.code} ${burn.detail}`).toBe("");
    for (const t of [a, req, yes, inv]) expect(live.store.has(t)).toBe(false);
    expect(ghostAnswer(req, live.store.get(ghostTitle(req)))).toContain("burned on 2026-12-02 into ash paper-1");
    expect(live.store.has(ghostTitle(yes))).toBe(false);
    const read = readAsh(dir, "paper-1");
    if (!read.ok) throw new Error(read.detail);
    expect(read.manifest.paperwork).toEqual([req, yes, inv]);
    const back = await restoreAsh(read.manifest, [a], live);
    expect(back.ok && back.paperwork).toEqual([req, yes, inv]);
    for (const t of [a, req, yes, inv]) expect(live.store.has(t)).toBe(true);
    expect(live.store.has(ghostTitle(req))).toBe(false);
  });
  it("leaves a paperwork record standing that moved after capture, and refuses paperwork outside the evidence", async () => {
    const dir = pool();
    const live = staged();
    const evidence = [req, yes, inv].map(t => ({ title: t, fields: { ...live.fields(t)! } }));
    live.store.set(yes, { ...live.store.get(yes)!, text: "changed" });
    const burn = await burnWithAsh({ pool: dir, slug: "paper-2", titles: [a], tests: ["t"], day: "2026-12-02", wiki: live, evidence, paperwork: [req, yes, inv] });
    expect(burn.ok ? "" : `${burn.code} ${burn.detail}`).toBe("");
    expect(live.store.has(yes)).toBe(true);
    const bad = await burnWithAsh({ pool: pool(), slug: "paper-3", titles: [a], tests: ["t"], day: "2026-12-02", wiki: staged(), evidence: [], paperwork: [req] });
    expect(bad.ok === false && bad.code).toBe("paperwork-unevidenced");
  });
});
