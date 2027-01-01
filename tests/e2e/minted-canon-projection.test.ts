/**
 * minted-canon-projection.test.ts — thread 1: a minted USER wiki's own
 * `@{slug}` canon projects to `bags/{slug}`.
 *
 * The disk grant carried a literal mirror for the lararium bag and a per-wiki
 * working leaf, but nothing projected a freshly-minted wiki's own canon. The
 * self-canon grant (authority) + the recipe designating wikiBagUri(slug)
 * (designation) now close it: resolveDiskMirrors expands @{slug} → bags/{slug}
 * for a minted wiki, while the system wikis keep their literal roots.
 *
 *   mint a user wiki → name it the face's home (`$:/config/lares/home/wiki` in the face's own daemon wiki; e7faf201a burned
 *   `wiki switch next-boot`) → REBOOT (the home preference reads at light) → LOAD a carrier into its working slot → MOVE it to
 *   canon → it lands under bags/{slug}, one whole file for the carrier, its words unchanged.
 *
 * THE FED CARRIER IS ONE THE FLOOR NEVER HELD: canon reaches every wiki through the floor, and floor-overlay clears a
 * write whose record equals its floor record (the floor answers beneath, nothing mirrors), so the checkout's own boot seed
 * would land cleared. A renamed copy lands live in @{slug} canon and projects.
 *
 * Staged-only (lifecycle-mutating). Rides the reboot harness pattern
 * (vessel-reboot) + the live CLI (LOAD into the minted working slot).
 */

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { existsSync, readdirSync, readFileSync, statSync, rmSync } from "node:fs";
import { join } from "node:path";
import { stagedTarget, targetInstance, unlockStaged, stopChild, wikiCanonBagDir, type LarInstance } from "../harness/instance.js";
import { freshCarrierOf, promoteLoadedTitles } from "../harness/promote.js";
import { expectEntry } from "../harness/journal-expect.js";
import { expandMemeRefs, memeticWikitextDeserializer } from "../../packages/lararium-tw5/src/deserializer.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const NODE_MAIN = join(REPO_ROOT, "packages/lararium-node/dist/src/main.js");
const NODE_CWD  = join(REPO_ROOT, "packages/lararium-node");
/** The boot seed, by its house address: the harness finds its carrier through the house's canon walk. */
const BOOT_MEME = "lar:///ha.ka.ba/lares/api/noosphere-boot";
const SLUG      = "my-world";
const PROBE     = "minted-canon-probe";

let lar: LarInstance;
let second: ChildProcess | null = null;
let secondLog = "";

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** True where `port` accepts a bind. */
function portFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.once("error", () => resolve(false));
    srv.listen(port, "127.0.0.1", () => srv.close(() => resolve(true)));
  });
}

beforeAll(async () => { lar = await targetInstance(); });
afterAll(async () => {
  // The second daemon's own exit event ends the wait (`stopChild`), never a pause after the signal.
  if (second) await stopChild(second);
  if (lar.mode === "staged") rmSync(lar.root, { recursive: true, force: true });
  await lar.stop();
});

describe.skipIf(!stagedTarget)("minted-canon projection — a user wiki's @{slug} canon reaches bags/{slug}", () => {
  test("mint → activate → reboot → LOAD into @{slug} canon → projects to bags/{slug}", async () => {

    // 1) mint a fresh user wiki + 2) set it active for the next boot
    const minted = await lar.cli(["put", `title=${SLUG}:lar:///`, "create=true", "json=true"]);
    expect(minted.json?.["ok"], `mint failed: ${JSON.stringify(minted.json)}`).toBe(true);
    const id = String((minted.json!["data"] as Record<string, unknown>)["slug"]), WORKING = `lar:///ha.ka.ba/wikis/${id}/working`, CANON_BAG = `lar:///ha.ka.ba/bags/${id}`;
    // THE FACE NAMES ITS HOME by the word it calls that wiki, in its own daemon wiki: a filter whose first title names it, read at the face's light.
    const homed = await lar.cli(["put", "title=$:/config/lares/home/wiki", `text=[[${SLUG}]]`, "because=e2e-home-preference", "json=true"]);
    expect(homed.json?.["ok"], `home preference refused: ${homed.stdout.slice(-400)}${homed.stderr.slice(-400)}`).toBe(true);

    // 3) REBOOT — the home preference reads at the face's light (a standing vessel remounts nothing)
    // `stopDaemonOnly` returns on the old daemon's own `exit` event (`stopChild`): every descriptor it held, the
    // port included, went with the process. The reboot reuses lar.port, so a port still held reads here by name.
    await lar.stopDaemonOnly();
    expect(await portFree(lar.port), `port ${lar.port} still held after the old daemon exited`).toBe(true);
    second = spawn(process.execPath, [NODE_MAIN, "--root", lar.root, "--port", String(lar.port)], {
      cwd: NODE_CWD,
      env: { ...process.env, LAR_ROOT: lar.root, LAR_PORT: String(lar.port) },
    });
    second.stdout?.on("data", (d) => { secondLog += String(d); });
    second.stderr?.on("data", (d) => { secondLog += String(d); });
    // TWO MARKERS, AND THE UNLOCK BETWEEN THEM. Every boot rests at the floor: the reboot reaches `phase → live`
    // holding no vessel key, as a wiki-less floor that activates no wiki at all. The custody unlock composes the
    // hearth again, and only that composition reads the active-wiki marker. So the vector waits for the floor's
    // `phase → live`, opens the vessel through the test door, and then waits for `[lararium] live — wiki:`.
    // `main.ts` prints that line straight after the ACTIVE-WIKI-MARKER line (naming which wiki activated), so
    // its presence proves the activation decision already stands in the log: a causal marker, never a timing
    // guess, and never the hearth's own `phase → live`, which prints before the marker line.
    // Each wait rides the child's own output and exit events. One budget alarms; it decides nothing.
    const awaitLogLine = (line: string, what: string): Promise<void> => new Promise<void>((resolve, reject) => {
      const child = second!;
      if (secondLog.includes(line)) { resolve(); return; }
      const finish = (settle: () => void): void => {
        clearTimeout(alarm);
        child.stdout?.off("data", onData); child.stderr?.off("data", onData); child.off("exit", onExit);
        settle();
      };
      const onData = (): void => { if (secondLog.includes(line)) finish(resolve); };
      const onExit = (code: number | null): void => finish(() => reject(new Error(`reboot exited ${code} before ${what}:\n${secondLog.slice(-800)}`)));
      const alarm = setTimeout(() => finish(() => reject(new Error(`reboot never reached ${what}:\n${secondLog.slice(-800)}`))), 120_000);
      child.stdout?.on("data", onData); child.stderr?.on("data", onData); child.once("exit", onExit);
    });
    await awaitLogLine("phase → live", "the floor's live phase");
    unlockStaged(lar.root);
    await awaitLogLine("[lararium] live — wiki:", "the hearth's live line after the unlock");
    // The home preference settles after the live line (the boot never waits on it): its own line is the causal marker.
    await awaitLogLine(`[lararium] home wiki preference:`, "the lit face's home preference");
    expect(secondLog, "reboot did not activate the minted wiki").toContain(`→ ${id}`);

    // 4) LOAD into the minted wiki's working slot, then promote its landed family.
    const fed = freshCarrierOf(BOOT_MEME, "noosphere-boot", PROBE);
    const r = await lar.cli(["lar:///carriage.bag.loads", `source-uri=${fed}`, `to=${WORKING}`, "yes=true", "json=true"]);
    expect(r.json?.["ok"], `LOAD --to ${WORKING} failed: ${JSON.stringify(r.json)}`).toBe(true);
    await promoteLoadedTitles(lar, r.json, id);

    // 5) the self-canon mirror projects @{slug} canon to its realm folder, realms/{pet}/bags/{slug}. barrier: the projector journals
    // `bag-projected` once the first file of the bag stands (it writes the file, then appends the entry), so the
    // entry is the far-side event; the carrier reads present the moment it comes.
    await expectEntry(lar, { kind: "bag-projected", match: (e) => (e.data as Record<string, unknown>)["bagId"] === CANON_BAG }, { budgetMs: 90_000 });
    const files = walk(wikiCanonBagDir(lar.root, SLUG));
    // 6) THE CARRIER RESTS WHOLE: one carrier in, one file out (its sections never become files), its words byte-exact against
    // the canonical render of what went in; only the meta block's framing normalizes.
    expect(files.map((f) => f.slice(f.lastIndexOf("/") + 1)), `what bags/${SLUG} holds`).toEqual([`${PROBE}.mem`]);
    const unframed = (text: string): string => text.replace(/```toml meta\n[\s\S]*?```\n/g, "");
    const uri = BOOT_MEME.replace("noosphere-boot", PROBE), records = memeticWikitextDeserializer(readFileSync(fed, "utf8"), { title: uri });
    const byTitle = new Map(records.map((x) => [String(x.title), x] as const));
    expect(records.length, "the carrier held sections to fold").toBeGreaterThan(5);
    const rested = readFileSync(files[0]!, "utf8");
    expect(unframed(rested)).toBe(unframed(expandMemeRefs((t) => byTitle.get(t), uri) ?? ""));
    expect(rested, "the framing keeps the carrier's identity").toMatch(new RegExp(`^uri-path\\s+= "ha\\.ka\\.ba/lares/api/${PROBE}"$`, "m"));
    expect(rested).toMatch(/^type\s+= "text\/memetic-wikitext\+tiddlywiki"$/m);
  });
});
