/**
 * e2e/promote-probe — the live probe of PROMOTE on a staged hearth (a scratch `LAR_ROOT`, founded, unlocked through the test door).
 *
 * THE WARD READS THE HERM ALONE (operator, 2026-12-11): the herm wiki stands the house's entry point, so its startup guard holds code
 * written into it back as data until a hand promotes the digest; every other wiki keeps raw native caps. The gated steps run on the herm.
 *
 *   P1  code in the herm stands as inert data: a marked `startup` module and a `$:/tags/StartupAction` item land in the herm's
 *       canon; the hearth restarts TWICE and NEITHER runs (no `[probe] ran`, no `probe/action-seen`).
 *   CONTROL (daemon-native)  the same pair written into the face's daemon canon runs natively, with no promotion: the daemon island
 *       joins its face layers after its engine boots, and a joined layer's code defines and runs as it joins (`runJoinedCode`).
 *   P2  the rites wait: `lares trust list wiki=herm` shows both with origin, digest and code class; a seat session's commit refuses
 *       `promote-needs-hand`, its prepare lands on the board.
 *   P3  the hand commits: after `lares trust commit` for each and one restart the module ran once and the action ran.
 *   P4  the brake: `lares kapae raise` over the module's digest; a restart runs it NOT (the count holds); `lower` and a restart run it again.
 *   P6  the brake in place: with the module loaded, `lares kapae raise` reloads the standing herm island (no process restart) and the
 *       shadowed rite does not run again; a `lower` reloads nothing.
 *   CONTROL  the working layer's newer copy never runs: a re-put with changed bytes changes nothing that boots (`update-waits`).
 *   P5  the orphan: the herm's canon drops the module's item; the boot names the orphan and the module KEEPS running;
 *       `trust orphan keep=true` ends the asking.
 *
 * The node's own reads decide each step. Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage#/promote
 */
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { foundStagedHearth, openStaged, stagedTarget, type CliResult, type LarInstance } from "../harness/instance.js";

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
// THE DAEMON CONTROL: the same shapes under their own markers, written into the daemon wiki, where code runs natively.
const DAEMON_OBSERVER = "exports.name=\"promote-probe-daemon-observer\";exports.after=[\"lararium-writable\"];exports.synchronous=true;"
  + "exports.startup=function(){if($tw.wiki.getTiddler(\"probe/daemon-action-ran\")){if(typeof console!==\"undefined\"){console.warn(\"[probe] daemon-action-seen\");}}};";
const DAEMON_MODULE = "exports.name=\"promote-probe-daemon\";exports.after=[\"lararium-writable\"];exports.synchronous=true;"
  + "exports.startup=function(){if(typeof console!==\"undefined\"){console.warn(\"[probe] daemon-ran \"+Date.now());}};";
const DAEMON_ACTION = "<$action-setfield $tiddler=\"probe/daemon-action-ran\" text=\"yes\"/>";
const STARTUP_MODULE = JSON.stringify({ "module-type": "startup", type: "application/javascript" });
const STARTUP_ACTION = JSON.stringify({ tags: "$:/tags/StartupAction" });
const HERM = "herm";

let hearth: LarInstance | null = null;
const said = (r: CliResult): string => `rc ${r.code}; stdout: ${r.stdout.slice(-700)}; stderr: ${r.stderr.slice(-700)}`;
const answer = (r: CliResult): Record<string, any> => JSON.parse(r.stdout.trim().split("\n").pop() ?? "{}") as Record<string, any>;
/**
 * A write into the herm's own canon bag (`bags/herm`, a bag put below the engine, as a canon copy-up stages it), where the promotion
 * door reads the herm's candidates.
 */
const putInto = (recipe: string, title: string, body: string, fields: string): Promise<CliResult> =>
  hearth!.cli(["put", `title=${wikiTitle(recipe, title)}`, `bag=${recipe}`, "because=canon-copy-up", `text=${body}`, `fields=${fields}`, "json=true"]);
// Execution reads from each module's OWN marker line (`[probe] ran <id>`), never from a refusal: a routed save logs no `unrouted-save`,
// and a faster boot would turn the refusal text into a silent success this count reads as zero.
const ranFiles = (): string[] => [...new Set([...hearth!.bootLog().matchAll(/\[probe\] ran (\d+)|unrouted-save: "probe\/ran\/(\d+)"/g)].map((m) => m[1] ?? m[2]!))];
// An unpromoted action that wrongly ran AFTER the seed writes its marker once the bridge is attached, so the adaptor logs it by name.
const actionWrote = (): boolean => /unrouted-save: "probe\/action-ran"/.test(hearth!.bootLog());
const actionRan = (): boolean => /\[probe\] action-seen|unrouted-save: "probe\/action-seen"/.test(hearth!.bootLog());
/** Every line that names an engine's boot, reload or run: what a second run came from. */
const bootLines = (): string => hearth!.bootLog().split("\n").filter((l) => /\[promote\]|\[probe\]|reload|boots in|wakes|closes|evict|respawn/i.test(l)).slice(-40).join("\n");
/** How often the module ran once it had run at all, read after every engine had time to boot: a second engine starts seconds behind the first. */
async function runsAfterBoot(): Promise<number> {
  await settle(ranFiles, (f) => f.length >= 1, 60_000);
  await new Promise((r) => setTimeout(r, 12_000));
  return ranFiles().length;
}
const daemonRan = (): number => [...hearth!.bootLog().matchAll(/\[probe\] daemon-ran (\d+)/g)].length;
const daemonActionSeen = (): boolean => /\[probe\] daemon-action-seen/.test(hearth!.bootLog());
async function settle<T>(read: () => T, done: (v: T) => boolean, ms = 30_000): Promise<T> {
  const deadline = performance.now() + ms;
  for (;;) { const v = read(); if (done(v) || performance.now() > deadline) return v; await new Promise((r) => setTimeout(r, 250)); }
}
async function restart(): Promise<void> {
  await hearth!.stopDaemonOnly();
  hearth = await openStaged({ root: hearth!.root, port: hearth!.port, found: async () => {} });
  // The herm wiki wakes on its first ask: one read stands its island, which boots over its promoted set.
  const woke = await hearth.cli(["get", `title=${wikiTitle(HERM, "rites/probe-observer")}`]);
  expect(woke.code, said(woke)).toBe(0);
}
const list = async (): Promise<Record<string, any>> => { const r = await hearth!.cli(["trust", "list", `wiki=${HERM}`]); expect(r.code, said(r)).toBe(0); return answer(r); };
const digestOf = (listing: Record<string, any>, title: string): string => {
  const hit = [...(listing["entries"] ?? []), ...(listing["waiting"] ?? [])].find((r: { title: string }) => r.title === title);
  if (!hit) throw new Error(`no ${title} in ${JSON.stringify(listing).slice(0, 800)}`);
  return hit.digest as string;
};
const trust = (...args: string[]): Promise<CliResult> => hearth!.cli(["trust", ...args, `wiki=${HERM}`]);
const kapae = (...args: string[]): Promise<CliResult> => hearth!.cli(["kapae", ...args, `wiki=${HERM}`]);

describe.skipIf(!stagedTarget || !built)("promote, live", () => {
  beforeAll(async () => {
    hearth = await openStaged({
      tag: "promote-probe",
      found: async (cli, root) => { await foundStagedHearth(cli, root, "hearth"); },
    });
    // A hearth's floor names no herm recipe yet (the herm composition on a hearth waits on Y16/Y17), so the probe mints the herm wiki by
    // its slug: the ward reads the slug (`isHermWiki`), and the herm's canon bag carries the probe's code as any herm layer would.
    const mint = await hearth!.cli(["wiki", "init", HERM]);
    expect(mint.code, said(mint)).toBe(0);
  }, 600_000);
  afterAll(async () => { await hearth?.stop(); });

  test("P1 — code in the herm stands as inert data: two restarts and neither the module nor the StartupAction runs", async () => {
    const obs = await putInto(HERM, "rites/probe-observer", OBSERVER, STARTUP_MODULE);
    expect(obs.code, said(obs)).toBe(0);
    const committed = await trust("commit", digestOf(await list(), "rites/probe-observer"));
    expect(committed.code, said(committed)).toBe(0);
    for (const [title, body, fields] of [["rites/probe-module", MODULE, STARTUP_MODULE], ["rites/probe-action", ACTION, STARTUP_ACTION]] as const) {
      const put = await putInto(HERM, title, body, fields);
      expect(put.code, said(put)).toBe(0);
    }
    for (const n of [1, 2]) {
      await restart();
      await new Promise((r) => setTimeout(r, 9000));
      expect(ranFiles(), `restart ${n}: the herm's unpromoted module ran\n${hearth!.bootLog().slice(-1500)}`).toEqual([]);
      expect(actionRan(), `restart ${n}: the herm's unpromoted StartupAction ran (the promoted observer saw its marker)`).toBe(false);
      expect(actionWrote(), `restart ${n}: the herm's unpromoted StartupAction wrote its marker after the seed`).toBe(false);
    }
  }, 900_000);

  test("CONTROL (daemon-native) — the same pair written into the daemon wiki runs natively at boot, with no promotion", async () => {
    // The daemon CONTROL rests in the face's own daemon canon (`bags/daemon-<F>`, F the relation the face's founding pins); no ward
    // stands there, so nothing waits on a hand.
    const relation = String(answer(await hearth!.cli(["kahua", "get"]))["relation"] ?? "");
    expect(relation, "the face names its relation").toMatch(/^[0-9a-f-]{36}$/);
    for (const [title, body, fields] of [["rites/probe-daemon-observer", DAEMON_OBSERVER, STARTUP_MODULE], ["rites/probe-daemon-module", DAEMON_MODULE, STARTUP_MODULE], ["rites/probe-daemon-action", DAEMON_ACTION, STARTUP_ACTION]] as const) {
      const put = await hearth!.cli(["put", `title=${title}`, `bag=daemon-${relation}`, "because=canon-copy-up", `text=${body}`, `fields=${fields}`, "json=true"]);
      expect(put.code, said(put)).toBe(0);
    }
    await restart();
    expect(await settle(daemonRan, (c) => c >= 1, 60_000), `the daemon wiki's module runs natively\n${hearth!.bootLog().slice(-1500)}`).toBeGreaterThanOrEqual(1);
    expect(await settle(daemonActionSeen, (v) => v, 30_000), "the daemon wiki's StartupAction runs natively").toBe(true);
  }, 600_000);

  test("P2 — the rites wait with origin, digest and class; a seat's commit refuses and its prepare lands", async () => {
    const listing = await list();
    const titles = (listing["waiting"] as Array<{ title: string; classes: string[]; origin: unknown }>).map((r) => r.title).sort();
    expect(titles).toEqual(["rites/probe-action", "rites/probe-module"]);
    const mod = (listing["waiting"] as Array<{ title: string; classes: string[] }>).find((r) => r.title === "rites/probe-module")!;
    expect(mod.classes).toEqual(expect.arrayContaining(["module-type"]));
    const act = (listing["waiting"] as Array<{ title: string; classes: string[] }>).find((r) => r.title === "rites/probe-action")!;
    expect(act.classes).toEqual(expect.arrayContaining(["startup-action"]));
    const { openLocalSession } = await import(join(REPO_ROOT, "packages/lares-cli/dist/src/session-connector.js")) as {
      openLocalSession: (o: { faceRef: string; hand?: string; dataDir?: string | null }) => Promise<{ act(act: string, args: Record<string, unknown>): Promise<Record<string, unknown>>; call(verb: string, args: Record<string, unknown>, opts?: { timeoutMs?: number }): Promise<Record<string, unknown>>; close(): Promise<void> }>;
    };
    const seat = await openLocalSession({ faceRef: "h0", hand: "seat", dataDir: join(hearth!.root, "hearth/vessel") });
    try {
      const digest = digestOf(listing, "rites/probe-module");
      const refused = await seat.act("promote-commit", { digest, wiki: HERM }).catch((e: Error) => ({ refused: e.message }));
      expect(JSON.stringify(refused)).toContain("promote-needs-hand");
      const prepared = await seat.act("promote-prepare", { digest, wiki: HERM, why: "the probe wants its startup module" });
      expect(prepared, JSON.stringify(prepared)).not.toHaveProperty("refused");
      // A verb summoned over a session (origin `channel`, the seat's or the CLI hand's) never commits: only the page's own control path does.
      for (const verb of ["promote-commit", "kapae-raise"]) {
        const refused = await seat.call(verb, { wiki: HERM, digest }, { timeoutMs: 30_000 }).catch((e: Error) => ({ refused: e.message }));
        expect(JSON.stringify(refused), verb).toMatch(/promote-needs-hand|kapae-needs-hand|answers-on-the-socket/);
      }
    } finally { await seat.close(); }
    expect(((await list())["entries"] as Array<{ title: string }>).map((r) => r.title), "only the observer stands promoted").toEqual(["rites/probe-observer"]);
    expect(ranFiles()).toEqual([]);
  }, 300_000);

  test("P3 — the hand commits both; one restart and the module ran once and the action ran", async () => {
    const listing = await list();
    for (const title of ["rites/probe-module", "rites/probe-action"]) {
      const r = await trust("commit", digestOf(listing, title));
      expect(r.code, said(r)).toBe(0);
    }
    await restart();
    expect(await runsAfterBoot(), bootLines()).toBe(1);
    expect(await settle(actionRan, (v) => v, 30_000), `the promoted action ran at boot and the observer saw its marker; log: ${hearth!.bootLog().split("\n").filter((l) => /probe|promote/.test(l)).slice(-10).join("\n")}`).toBe(true);
  }, 600_000);

  test("P4 — the brake: a raise keeps the module off at the next boot; a lower brings it back", async () => {
    const digest = digestOf(await list(), "rites/probe-module");
    const raised = await kapae("raise", digest);
    expect(raised.code, said(raised)).toBe(0);
    await restart();
    await new Promise((r) => setTimeout(r, 9000));
    expect(ranFiles().length, "a shadowed rite ran").toBe(0);
    expect((await list())["shadowed"]).toEqual(expect.arrayContaining([digest]));
    const lowered = await kapae("lower", digest);
    expect(lowered.code, said(lowered)).toBe(0);
    await restart();
    expect(await runsAfterBoot(), bootLines()).toBe(1);
  }, 900_000);

  test("P6 — the brake in place: a raise reloads the standing herm island at once and the shadowed rite stays off; a lower reloads nothing", async () => {
    const digest = digestOf(await list(), "rites/probe-module");
    const ranBefore = ranFiles().length;
    expect(ranBefore, "the module must stand loaded before the raise").toBeGreaterThanOrEqual(1);
    const reloads = (): number => [...hearth!.bootLog().matchAll(/\[promote\] herm: boots with/g)].length;
    const before = reloads();
    const raised = await kapae("raise", digest);
    expect(raised.code, said(raised)).toBe(0);
    // The reloaded herm island reads its promoted set afresh, and the boot log names it (`[promote] herm: boots with N promoted`).
    const seen = await settle(reloads, (n) => n > before, 300_000);
    expect(seen, `a raise over a loaded rite reloads the herm island in place; log: ${hearth!.bootLog().split("\n").filter((l) => /\[promote\]/.test(l)).slice(-20).join("\n")}`).toBe(before + 1);
    await new Promise((r) => setTimeout(r, 9000));
    expect(ranFiles().length, "the shadowed rite ran again after the in-place reload").toBe(ranBefore);
    const lowered = await kapae("lower", digest);
    expect(lowered.code, said(lowered)).toBe(0);
    await new Promise((r) => setTimeout(r, 6000));
    expect(reloads(), "a lower reloads nothing").toBe(before + 1);
  }, 600_000);

  test("CONTROL — a re-put with changed bytes changes nothing that boots; the tiddler reads `update-waits`", async () => {
    const digest = digestOf(await list(), "rites/probe-module");
    const reput = await putInto(HERM, "rites/probe-module", `${MODULE}/*v2*/`, STARTUP_MODULE);
    expect(reput.code, said(reput)).toBe(0);
    const listing = await list();
    expect((listing["entries"] as Array<{ digest: string; state: string }>).find((r) => r.digest === digest)?.state).toBe("update-waits");
    await restart();
    expect(await runsAfterBoot(), bootLines()).toBe(1);
  }, 600_000);

  test("P5 — the herm drops the item: the boot names the orphan, the module keeps running, and a keep ends the asking", async () => {
    const digest = digestOf(await list(), "rites/probe-module");
    const removed = await hearth!.cli(["delete", `title=${wikiTitle(HERM, "rites/probe-module")}`, `bag=${HERM}`, "because=canon-copy-up", "json=true"]);
    expect(removed.code, said(removed)).toBe(0);
    await restart();
    expect(await runsAfterBoot(), bootLines()).toBe(1);
    expect(hearth!.bootLog()).toMatch(new RegExp(`\\[promote\\].*orphan.*${digest.slice(0, 12)}`));
    const kept = await trust("orphan", digest, "keep=true");
    expect(kept.code, said(kept)).toBe(0);
    await restart();
    expect(hearth!.bootLog()).not.toMatch(new RegExp(`\\[promote\\].*orphan.*${digest.slice(0, 12)}`));
    expect(await runsAfterBoot(), `a kept orphan runs once\n${bootLines()}`).toBe(1);
  }, 900_000);
});
