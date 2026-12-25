/**
 * e2e/vessel-reboot — the long-lived-hearth vector: a vessel MUST survive a restart on its own fed store, and
 * every record it held before the stop MUST read back after it.
 *
 * The admin island once never signalled readiness when it re-mounted existing state, so a REBOOT on a fed store
 * died at `openAdminVm ea timeout` while a fresh store booted every time ("readiness reads local").
 *
 * The vector: a staged vessel boots → LOADs the whole lares corpus, each carrier under an address canon lacks → the daemon stops AT ONCE, while the load's
 * after-waves still run (root PRESERVED via `stopDaemonOnly`) → its stop completes its main-replica flush, whatever
 * its budget cut → a second daemon boots the SAME root on the SAME port → it reaches `phase → live` → every carrier
 * of the corpus reads back whole, with no quarantine. A stop that loses or tears a LOADed record reads red here.
 */

import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { ownCarrier } from "../harness/own-carriers.js";
import { stagedTarget, stopChild, targetInstance, unlockStaged, vesselStorageDir, type LarInstance } from "../harness/instance.js";
import { withLarRoot } from "../harness/with-lar-root.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const NODE_MAIN = join(REPO_ROOT, "packages/lararium-node/dist/src/main.js");
const NODE_CWD  = join(REPO_ROOT, "packages/lararium-node");
// The WHOLE corpus — the live failure rode a 1,464-record store while a
// single-meme reboot passed; the vector must carry the real load.
// `@` marks a SURFACE (the bag); the content tree inside it reads bare.
const CORPUS    = join(REPO_ROOT, "bags/lararium/ha.ka.ba/lares");
const WORKING   = "lar:///ha.ka.ba/wikis/herm/working";
/** How many reads run at once. */
const READERS = 8;

let lar: LarInstance;
let second: ChildProcess | null = null;
let secondLog = "";
let fedFrom = "";

beforeAll(async () => {
  lar = await targetInstance();
});

afterAll(async () => {
  if (fedFrom) rmSync(fedFrom, { recursive: true, force: true });
  if (second) await stopChild(second);
  if (lar.mode === "staged") rmSync(lar.root, { recursive: true, force: true });
  await lar.stop();
});

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

/** The corpus under addresses canon lacks, in `dir`: every title it now declares. */
function ownCorpus(dir: string): string[] {
  return walk(CORPUS).filter((f) => f.endsWith(".mem")).sort()
    .flatMap((f) => ownCarrier(f, dir, `ha.ka.ba/reboot/${relative(CORPUS, f).slice(0, -".mem".length)}`)?.title ?? []);
}

/** Read each carrier through the standing vessel, off the layer the load wrote: its body, or `MISSING` and the refusal, keyed by title. */
async function readBack(uris: readonly string[]): Promise<Map<string, string>> {
  // The census's road: load the built CLI's planner and door client once. Spawning a whole CLI for every
  // carrier makes this reboot vector wait on hundreds of module loads, rather than the fed store's reads.
  return withLarRoot(lar.root, async () => {
    const [{ parseArgs }, { callPlan }, { tryDoor }, { releaseRelays }] = await Promise.all([
      import("../../packages/lares-cli/dist/src/parse-args.js"),
      import("../../packages/lares-cli/dist/src/commands/call.js"),
      import("../../packages/lares-cli/dist/src/commands/door-call.js"),
      import("../../packages/lares-cli/dist/src/vessel-dial.js"),
    ]);
    const out = new Map<string, string>();
    let next = 0;
    const reader = async (): Promise<void> => {
      while (next < uris.length) {
        const uri = uris[next++]!;
        const given = parseArgs(["get", `title=${wikiTitle("herm", uri)}`, `bag=${WORKING}`, "meme=true", "aperture=arc", "mu=!0", "json=true"]);
        const { plan } = await callPlan(given);
        const answer = await tryDoor(given, plan);
        const text = answer.ok ? (answer.output["meme"] as { text?: unknown } | undefined)?.text : undefined;
        out.set(uri, answer.ok && typeof text === "string" ? text : `MISSING ${JSON.stringify(answer)}`);
        if (out.size % 64 === 0 || out.size === uris.length) process.stderr.write(`vessel-reboot readback: ${out.size}/${uris.length}\n`);
      }
    };
    try {
      await Promise.all(Array.from({ length: READERS }, reader));
      return out;
    } finally { releaseRelays(); }
  });
}

describe.skipIf(!stagedTarget)("vessel reboot — a hearth survives restarting on its own fed store", () => {
  test("boot → feed → stop at once → REBOOT reaches live → every LOADed carrier reads back", async () => {
    fedFrom = mkdtempSync(join(tmpdir(), "reboot-corpus-"));
    const uris = ownCorpus(fedFrom);
    expect(uris.length).toBeGreaterThan(300);

    const fed = await lar.cli(["lar:///carriage.bag.loads", `source-uri=${fedFrom}`, `to=${WORKING}`, "yes=true", "json=true"]);
    expect(fed.json?.["ok"], JSON.stringify(fed).slice(0, 2_000)).toBe(true);

    // THE STOP IS THE FLUSH. SIGTERM flushes the main replica before any island teardown, the budget bounds only
    // that teardown, and the main replica flushes again before the exit, cut or not. `stopDaemonOnly` returns on
    // the daemon's exit, so the second daemon meets the store the first one finished writing.
    await lar.stopDaemonOnly();
    const stopLines = lar.bootLog().split("\n").filter((l) => /shutdown|teardown|flushed durably/.test(l));
    process.stderr.write(`vessel-reboot stop: ${JSON.stringify(stopLines)}\n`);
    // H3/M17 — the clause this test actually needs: the MAIN REPLICA flushed durably, read off its
    // OWN dedicated line (`main-flush Nms`), printed the INSTANT that step resolves — never the
    // final "shutdown complete" line, which only prints once islands AND daemon have also acked (or
    // been named cut). A busy island can go ack-silent past this harness's own stop grace, which
    // SIGKILLs before that final line ever prints (measured in witness-all's local e2e run); reading
    // the early per-step line instead means a cut teardown still proves the floor landed. A handshake
    // timeout naming "islands cut (…)" on the final line (when it does print) must not read as a
    // failed stop here — only the main-replica clause is this vector's own claim.
    expect(stopLines.some((l) => /main replica flushed durably \(main-flush \d+ms\)/.test(l))).toBe(true);

    // A temp a cut island write left reads as stranded at the next open, never as a chunk; it is named, not fatal.
    const store = vesselStorageDir(lar);
    process.stderr.write(`vessel-reboot temps after stop: ${JSON.stringify(walk(store).filter((f) => f.endsWith(".tmp")))}\n`);

    // SAME port as the first daemon — the live failures all rebooted on the
    // original port; the reboot must own the dead daemon's whole seat.
    second = spawn(process.execPath, [NODE_MAIN, "--root", lar.root, "--port", String(lar.port)], {
      cwd: NODE_CWD,
      env: { ...process.env, LAR_ROOT: lar.root, LAR_PORT: String(lar.port) },
    });
    second.stdout?.on("data", (d) => { secondLog += String(d); });
    second.stderr?.on("data", (d) => { secondLog += String(d); });

    await new Promise<void>((resolve, reject) => {
      const t0 = performance.now();
      const poll = setInterval(() => {
        if (secondLog.includes("phase → live")) { clearInterval(poll); resolve(); }
        else if (second!.exitCode !== null) { clearInterval(poll); reject(new Error(`reboot daemon exited ${second!.exitCode}:\n${secondLog.slice(-800)}`)); }
        else if (performance.now() - t0 > 120_000) { clearInterval(poll); reject(new Error(`reboot never reached live:\n${secondLog.slice(-800)}`)); }
      }, 500);
    });
    expect(secondLog).toContain("phase → live");
    process.stderr.write("vessel-reboot reached live\n");
    unlockStaged(lar.root);
    process.stderr.write("vessel-reboot unlocked\n");
    expect(readdirSync(store).filter((n) => n.startsWith("quarantine"))).toEqual([]);

    const after = await readBack(uris);
    expect([...after.entries()].filter(([, v]) => v.startsWith("MISSING")).slice(0, 10)).toEqual([]);
    // Each carrier reads back as itself: its body names its own title.
    expect([...after.entries()].filter(([uri, v]) => !v.includes(`"${uri}"`)).map(([uri]) => uri).slice(0, 10)).toEqual([]);
  });
});
