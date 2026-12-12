/**
 * e2e/promote-probe — the live probe of PROMOTE on a staged hearth (a scratch `LAR_ROOT`, founded, unlocked through the test door).
 *
 *   P1  code lifts as inert data: a marked `startup` module and a `$:/tags/StartupAction` item lift to the kahua stage; the hearth restarts
 *       TWICE and NEITHER runs (no `probe/ran/*` file, no `probe/action-ran`). The lift never loads.
 *   P2  the rites wait: `lares trust list` shows both with origin, digest and code class; a seat session's commit refuses
 *       `promote-needs-hand`, its prepare lands on the board.
 *   P3  the hand commits: after `lares trust commit` for each and one restart the module ran once and the action ran.
 *   P4  the brake: `lares kapae raise` over the module's digest; a restart runs it NOT (the count holds); `lower` and a restart run it again.
 *   P5  the orphan: the stage withdraws the module's item; the boot names the orphan and the module KEEPS running; `promote orphan --keep`
 *       ends the asking.
 *   P6  the brake in place: with the module loaded, `lares kapae raise` makes the standing daemon island restart itself (the owner door's
 *       `island.state` counts one more restart, no process restart) and the shadowed rite does not run again; a `lower` restarts nothing.
 *   CONTROL  the stage's copy never runs: a re-lift with changed bytes changes nothing that boots (`update-waits`).
 *
 * The node's own reads decide each step. Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { foundStagedHearth, openStaged, stagedTarget, vesselStorageDir, type CliResult, type LarInstance } from "../harness/instance.js";
import { sendCustodyFrame } from "../../packages/lares-cli/src/custody-door.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const built = existsSync(join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js")) && existsSync(join(REPO_ROOT, "packages/lararium-node/dist/src/main.js"));

// A write at TW5 boot precedes the island adaptor and its change events clear after the startup actions, so a StartupAction's own tiddler
// never shows in the daemon log. The OBSERVER is a module promoted before anything else: it runs after startup, finds the action's marker
// tiddler if the action ran at boot, and copies it as a write the adaptor logs (`unrouted-save: "probe/action-seen"`). That observation
// stands apart from the module under test, so a lifted action that ran WITHOUT a promotion still reads in P1.
// Both modules order AFTER `lararium-writable`: the house's writable backing (recipe layers, adaptor, bridge, resident seed, the daemon's
// working route) stands before any promoted startup module runs, so a write made at startup lands and the module needs no timer and no
// polling. Each module also prints its OWN marker line (`[probe] ran <id>`, `[probe] action-seen`); the probe counts execution off those
// lines, never off a refusal text, so a boot that routes the write cleanly (no `unrouted-save` line) still reads as a run.
const OBSERVER = "exports.name=\"promote-probe-observer\";exports.after=[\"lararium-writable\"];exports.synchronous=true;"
  + "exports.startup=function(){if($tw.wiki.getTiddler(\"probe/action-ran\")){if(typeof console!==\"undefined\"){console.warn(\"[probe] action-seen\");}$tw.wiki.addTiddler({title:\"probe/action-seen\",text:\"yes\"});}};";
// The module under test writes once, after the backing stands: one `probe/ran/<startup ms>` title per boot.
const MODULE = "exports.name=\"promote-probe\";exports.after=[\"lararium-writable\"];exports.synchronous=true;"
  + "exports.startup=function(){var id=Date.now();if(typeof console!==\"undefined\"){console.warn(\"[probe] ran \"+id);}$tw.wiki.addTiddler({title:\"probe/ran/\"+id,text:\"ran\"});};";
const ACTION = "<$action-setfield $tiddler=\"probe/action-ran\" text=\"yes\"/>";
const SOURCES = JSON.stringify([{ title: "daemon/probe", revision: "r1" }]);

let hearth: LarInstance | null = null;
const said = (r: CliResult): string => `rc ${r.code}; stdout: ${r.stdout.slice(-700)}; stderr: ${r.stderr.slice(-700)}`;
const answer = (r: CliResult): Record<string, any> => JSON.parse(r.stdout.trim().split("\n").pop() ?? "{}") as Record<string, any>;
/**
 * A lift names a STAGED tiddler: the wiki's own put stages the body in the face's local canon (`bags/daemon-<F>`, F the relation
 * `kahua get` names; the kahua stage verb burned into the put), a lift naming no digest prints the preview and refuses
 * unconfirmed, and the lift then binds the digest that preview printed.
 */
const stageThenLift = async (title: string, body: string, fields: string, extra: readonly string[] = []): Promise<CliResult> => {
  const relation = String(answer(await hearth!.cli(["kahua", "get"]))["relation"] ?? "");
  const staged = await hearth!.cli(["put", `title=${title}`, "recipe=default", `bag=daemon-${relation}`, "because=canon-copy-up", `text=${body}`, `fields=${fields}`, "json=true"]);
  if (staged.code !== 0) return staged;
  const preview = await hearth!.cli(["kahua", "lift", title, "taint=none", `sources=${SOURCES}`, ...extra]);
  const digest = /entry digest\s+([0-9a-f]{64})/.exec(preview.stderr)?.[1];
  if (digest === undefined) return preview;
  return hearth!.cli(["kahua", "lift", title, `digest=${digest}`, "taint=none", `sources=${SOURCES}`, ...extra]);
};
// The staged hearth routes no plain title to a bag (its wiki bag holds nothing), so a tiddler the module writes never persists; the island
// adaptor names each write it could not land (`unrouted-save: "<title>"`) in the daemon's log. That line IS the observable: the module ran
// (one `probe/ran/<ms>` title per boot) and the StartupAction ran (its own marker `probe/action-ran`).
// Execution reads from the module's OWN marker line (`[probe] ran <id>`), never from a refusal: once the daemon fills `current-wiki-bag` a routed
// save logs no `unrouted-save`, and a faster boot would turn the refusal text into a silent success this count reads as zero.
const ranFiles = (): string[] => [...new Set([...hearth!.bootLog().matchAll(/\[probe\] ran (\d+)|unrouted-save: "probe\/ran\/(\d+)"/g)].map((m) => m[1] ?? m[2]!))];
// An unpromoted action that wrongly ran AFTER the seed writes its marker once the bridge is attached, so the adaptor logs it by name.
const actionWrote = (): boolean => /unrouted-save: "probe\/action-ran"/.test(hearth!.bootLog());
const actionRan = (): boolean => /\[probe\] action-seen|unrouted-save: "probe\/action-seen"/.test(hearth!.bootLog());
async function settle<T>(read: () => T, done: (v: T) => boolean, ms = 30_000): Promise<T> {
  const deadline = performance.now() + ms;
  for (;;) { const v = read(); if (done(v) || performance.now() > deadline) return v; await new Promise((r) => setTimeout(r, 250)); }
}
async function restart(): Promise<void> {
  await hearth!.stopDaemonOnly();
  hearth = await openStaged({ root: hearth!.root, port: hearth!.port, found: async () => {} });
}
const list = async (): Promise<Record<string, any>> => { const r = await hearth!.cli(["trust", "list"]); expect(r.code, said(r)).toBe(0); return answer(r); };
const digestOf = (listing: Record<string, any>, title: string): string => {
  const hit = [...(listing["entries"] ?? []), ...(listing["waiting"] ?? [])].find((r: { title: string }) => r.title === title);
  if (!hit) throw new Error(`no ${title} in ${JSON.stringify(listing).slice(0, 800)}`);
  return hit.digest as string;
};

describe.skipIf(!stagedTarget || !built)("promote, live", () => {
  beforeAll(async () => {
    hearth = await openStaged({
      tag: "promote-probe",
      found: async (cli, root) => { await foundStagedHearth(cli, root, "hearth"); },
    });
  }, 600_000);
  afterAll(async () => { await hearth?.stop(); });

  test("P1 — code lifts as inert data: two restarts and neither the module nor the StartupAction runs", async () => {
    const obs = await stageThenLift("rites/probe-observer", OBSERVER, JSON.stringify({ "module-type": "startup", type: "application/javascript" }));
    expect(obs.code, said(obs)).toBe(0);
    const committed = await hearth!.cli(["trust", "commit", digestOf(await list(), "rites/probe-observer")]);
    expect(committed.code, said(committed)).toBe(0);
    const mod = await stageThenLift("rites/probe-module", MODULE, JSON.stringify({ "module-type": "startup", type: "application/javascript" }));
    expect(mod.code, said(mod)).toBe(0);
    const act = await stageThenLift("rites/probe-action", ACTION, JSON.stringify({ tags: "$:/tags/StartupAction" }));
    expect(act.code, said(act)).toBe(0);
    for (const n of [1, 2]) {
      await restart();
      await new Promise((r) => setTimeout(r, 9000));
      expect(ranFiles(), `restart ${n}: the lifted module ran\n${hearth!.bootLog().slice(-1500)}`).toEqual([]);
      expect(actionRan(), `restart ${n}: the lifted StartupAction ran (the promoted observer saw its marker)`).toBe(false);
      expect(actionWrote(), `restart ${n}: the lifted StartupAction wrote its marker after the seed`).toBe(false);
    }
  }, 900_000);

  test("P2 — the rites wait with origin, digest and class; a seat's commit refuses and its prepare lands", async () => {
    const listing = await list();
    const titles = (listing["waiting"] as Array<{ title: string; classes: string[]; origin: unknown }>).map((r) => r.title).sort();
    expect(titles).toEqual(["rites/probe-action", "rites/probe-module"]);
    const mod = (listing["waiting"] as Array<{ title: string; classes: string[] }>).find((r) => r.title === "rites/probe-module")!;
    expect(mod.classes).toEqual(expect.arrayContaining(["module-type"]));
    const { openLocalSession } = await import(join(REPO_ROOT, "packages/lares-cli/dist/src/session-connector.js")) as {
      openLocalSession: (o: { faceRef: string; hand?: string; dataDir?: string | null }) => Promise<{ act(act: string, args: Record<string, unknown>): Promise<Record<string, unknown>>; call(verb: string, args: Record<string, unknown>, opts?: { timeoutMs?: number }): Promise<Record<string, unknown>>; close(): Promise<void> }>;
    };
    const seat = await openLocalSession({ faceRef: "h0", hand: "seat", dataDir: join(hearth!.root, "hearth/vessel") });
    try {
      const digest = digestOf(listing, "rites/probe-module");
      const refused = await seat.act("promote-commit", { digest }).catch((e: Error) => ({ refused: e.message }));
      expect(JSON.stringify(refused)).toContain("promote-needs-hand");
      const prepared = await seat.act("promote-prepare", { digest, why: "the probe wants its startup module" });
      expect(prepared, JSON.stringify(prepared)).not.toHaveProperty("refused");
      // A verb summoned over a session (origin `channel`, the seat's or the CLI hand's) never commits: only the page's own control path does.
      for (const verb of ["promote-commit", "kapae-raise"]) {
        const refused = await seat.call(verb, { wiki: "daemon", digest }, { timeoutMs: 30_000 }).catch((e: Error) => ({ refused: e.message }));
        expect(JSON.stringify(refused), verb).toMatch(/promote-needs-hand|kapae-needs-hand|answers-on-the-socket/);
      }
    } finally { await seat.close(); }
    expect(((await list())["entries"] as Array<{ title: string }>).map((r) => r.title), "only the observer stands promoted").toEqual(["rites/probe-observer"]);
    expect(ranFiles()).toEqual([]);
  }, 300_000);

  test("P3 — the hand commits both; one restart and the module ran once and the action ran", async () => {
    const listing = await list();
    for (const title of ["rites/probe-module", "rites/probe-action"]) {
      const r = await hearth!.cli(["trust", "commit", digestOf(listing, title)]);
      expect(r.code, said(r)).toBe(0);
    }
    await restart();
    const ran = await settle(ranFiles, (f) => f.length >= 1, 60_000);
    expect(ran, hearth!.bootLog().slice(-2500)).toHaveLength(1);
    expect(actionRan(), `the promoted action ran at boot and the observer saw its marker; log: ${hearth!.bootLog().split("\n").filter((l) => /probe|promote/.test(l)).slice(-10).join("\n")}`).toBe(true);
  }, 600_000);

  test("P4 — the brake: a raise keeps the module off at the next boot; a lower brings it back", async () => {
    const digest = digestOf(await list(), "rites/probe-module");
    const raised = await hearth!.cli(["kapae", "raise", digest]);
    expect(raised.code, said(raised)).toBe(0);
    await restart();
    await new Promise((r) => setTimeout(r, 9000));
    expect(ranFiles().length, "a shadowed rite ran").toBe(0);
    expect((await list())["shadowed"]).toEqual(expect.arrayContaining([digest]));
    const lowered = await hearth!.cli(["kapae", "lower", digest]);
    expect(lowered.code, said(lowered)).toBe(0);
    await restart();
    expect((await settle(ranFiles, (f) => f.length >= 1, 60_000)).length).toBe(1);
  }, 900_000);

  test("P6 — the brake in place: a raise restarts the standing daemon island at once and the shadowed rite stays off; a lower restarts nothing", async () => {
    const dataDir = vesselStorageDir(hearth!);
    const restarts = async (): Promise<number> => ((await sendCustodyFrame({ op: "act", act: "island.state", args: {} } as never, dataDir)) as Record<string, any> | null)?.["result"]?.restarts as number;
    const digest = digestOf(await list(), "rites/probe-module");
    const ranBefore = ranFiles().length;
    expect(ranBefore, "the module must stand loaded before the raise").toBeGreaterThanOrEqual(1);
    const before = await restarts();
    const raised = await hearth!.cli(["kapae", "raise", digest]);
    expect(raised.code, said(raised)).toBe(0);
    let seen = before;
    // The re-opened island replays its registrations (lit faces take a while), so the count lands well after the raise answered.
    const deadline = performance.now() + 300_000;
    while (performance.now() < deadline) { seen = await restarts(); if (seen > before) break; await new Promise((r) => setTimeout(r, 500)); }
    expect(seen, `a raise over a loaded rite restarts the daemon island in place; log: ${hearth!.bootLog().split("\n").filter((l) => /\[promote\]|\[daemon\]/.test(l)).slice(-20).join("\n")}`).toBe(before + 1);
    await new Promise((r) => setTimeout(r, 9000));
    expect(ranFiles().length, "the shadowed rite ran again after the in-place restart").toBe(ranBefore);
    const lowered = await hearth!.cli(["kapae", "lower", digest]);
    expect(lowered.code, said(lowered)).toBe(0);
    await new Promise((r) => setTimeout(r, 6000));
    expect(await restarts(), "a lower restarts nothing").toBe(before + 1);
  }, 600_000);

  test("CONTROL — a re-lift with changed bytes changes nothing that boots; the tiddler reads `update-waits`", async () => {
    const digest = digestOf(await list(), "rites/probe-module");
    const head = answer(await hearth!.cli(["kahua", "get", "rites/probe-module"]))["item"]?.heads?.[0]?.cid as string;
    const relift = await stageThenLift("rites/probe-module", `${MODULE}/*v2*/`, JSON.stringify({ "module-type": "startup", type: "application/javascript" }), [`parent=${head}`]);
    expect(relift.code, said(relift)).toBe(0);
    const listing = await list();
    expect((listing["entries"] as Array<{ digest: string; state: string }>).find((r) => r.digest === digest)?.state).toBe("update-waits");
    await restart();
    expect((await settle(ranFiles, (f) => f.length >= 1, 60_000)).length).toBe(1);
  }, 600_000);

  test("P5 — the stage withdraws the item: the boot names the orphan, the module keeps running, and a keep ends the asking", async () => {
    const digest = digestOf(await list(), "rites/probe-module");
    const got = answer(await hearth!.cli(["kahua", "get", "rites/probe-module", "history=true"]));
    for (const rev of got["history"] as Array<{ cid: string; withdrawn: boolean }>) if (!rev.withdrawn) await hearth!.cli(["kahua", "withdraw", rev.cid]);
    await restart();
    expect((await settle(ranFiles, (f) => f.length >= 1, 60_000)).length).toBe(1);
    expect(hearth!.bootLog()).toMatch(new RegExp(`\\[promote\\].*orphan.*${digest.slice(0, 12)}`));
    const kept = await hearth!.cli(["trust", "orphan", digest, "keep=true"]);
    expect(kept.code, said(kept)).toBe(0);
    await restart();
    expect(hearth!.bootLog()).not.toMatch(new RegExp(`\\[promote\\].*orphan.*${digest.slice(0, 12)}`));
    expect((await settle(ranFiles, (f) => f.length >= 1, 60_000)).length, "a kept orphan stopped running").toBe(1);
  }, 900_000);
});
