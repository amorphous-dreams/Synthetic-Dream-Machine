/**
 * THE REAL LOCK, FROM THE TERMINAL, ON A FULL DISK. A vessel's own process stands on a small tmpfs. Its person writes while the disk stands
 * full, types `lares vault lock`, and reads on the terminal which words wait. The house stands on at its floor with no key; once the disk
 * has room and the person unlocks, the words read back.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { foundSeedCharter, runFoundTheFace, runInit, seatFaceCard, seatFaceRoute, seatWardGatherer } from "../../dist/src/index.js";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
// @ts-expect-error a plain script speaks no types
import { daemonStood } from "../../../../tools/daemon-stood.mjs";
// @ts-expect-error a plain script speaks no types
import { stageScratchMarker } from "../../../../tools/test-scratch-marker.mjs";
// @ts-expect-error a plain script speaks no types
import { sendCustodyFrame } from "../../../../tools/unlock-test-custody.mjs";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import { fillDisk, mounts, REAL_DISK, runOnSmallDisk } from "../support/full-disk.js";
import { houseFaceCard } from "../support/test-face-card.js";

const REPO = join(import.meta.dirname, "..", "..", "..", ".."), CLI = join(REPO, "packages/lares-cli/dist/src/bin/lares.js"), MAIN = join(REPO, "packages/lararium-node/dist/src/main.js");

test.skipIf(REAL_DISK || !mounts())("a real vessel locks on a really full tmpfs", () => { runOnSmallDisk("tests/e2e/a-real-lock-on-a-full-disk.test.ts"); });

describe.runIf(REAL_DISK)("the lock door of a standing process", () => {
  let root: string, env: NodeJS.ProcessEnv, child: ChildProcess, log = "";
  const lares = (...args: string[]) => { const ran = spawnSync(process.execPath, [CLI, ...args], { cwd: root, encoding: "utf8", env }); console.log(`$ lares ${args.join(" ")} -> ${ran.status}\n${ran.stdout}${ran.stderr}`); return { status: ran.status, said: `${ran.stdout}${ran.stderr}` }; };
  const lives = (): number => (log.match(/phase → live/g) ?? []).length;
  const unlock = (): Promise<Record<string, unknown> | null> => sendCustodyFrame(root, { op: "unlock", credentials: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }], all: true, face: 0 });

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), "a-real-lock-"));
    await stageScratchMarker(root);
    seatFaceRoute(async () => [TEST_SLOT]); seatFaceCard(houseFaceCard); seatWardGatherer(async () => [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
    const genesisDir = join(root, "genesis"), storageDir = join(root, "hearth", "vessel");
    cpSync(join(REPO, "genesis"), genesisDir, { recursive: true });
    mkdirSync(join(root, "home"));
    await withLarRoot(root, async () => {
      await direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } });
      await foundSeedCharter({ name: "a full disk", readBack: async () => {} });
      await direct(runFoundTheFace)({ storageDir, genesisDir, handleIndex: 0, petname: "ana" });
    });
    const port = await new Promise<number>((free) => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const { port: at } = s.address() as AddressInfo; s.close(() => { free(at); }); }); });
    env = { ...process.env, LAR_ROOT: root, HOME: join(root, "home"), LAR_PORT: String(port), LAR_SAME_ORIGIN: "true" };
    delete env["LARES_HOUSE"]; delete env["LARES_OUTBOX"];
    child = spawn(process.execPath, [MAIN, "--root", root, "--port", String(port)], { cwd: join(REPO, "packages/lararium-node"), env });
    for (const out of [child.stdout!, child.stderr!]) out.on("data", (said: Buffer) => { log += String(said); process.stdout.write(said); });
    await vi.waitFor(() => { expect(child.exitCode, "the vessel still runs").toBeNull(); expect(daemonStood(log)).toBe(true); }, { timeout: 180_000, interval: 200 });
  });
  afterAll(async () => { if (child?.exitCode === null) { const gone = new Promise((left) => child.once("exit", left)); child.kill("SIGTERM"); await gone; } rmSync(root, { recursive: true, force: true }); });

  test("the terminal names what waits, the floor stands, and the words read back after the unlock", async () => {
    expect(await unlock()).toMatchObject({ reading: "opens", held: true });
    const early = "lar:///ha.ka.ba/memory/early-page", late = "lar:///ha.ka.ba/memory/late-page";
    expect(lares("put", `title=${early}`, "text=early words").status).toBe(0);
    const stood = lives(), empty = fillDisk(root);
    const put = lares("put", `title=${late}`, "text=late words");
    expect(put.said).toContain("ENOSPC"); expect(put.said).toContain("late-page");
    expect(put.status, "a word on no disk never exits as done").not.toBe(0);

    const lock = lares("vault", "lock");
    expect(lock.status, "the lock lands").toBe(0);
    for (const word of ["locked:", "late-page", "wait here, sealed", "once the disk has room"]) expect(lock.said).toContain(word);
    expect(lock.said).not.toContain("early-page"); expect(lock.said).not.toContain("no home at all");
    expect(await sendCustodyFrame(root, { op: "custody" }), "no key stands open").toMatchObject({ unlocked: false });
    await vi.waitFor(() => { expect(lives(), "the floor stood on the full disk").toBe(stood + 1); }, { timeout: 60_000 });
    expect(child.exitCode).toBeNull();

    empty();
    expect(await unlock()).toMatchObject({ reading: "opens", held: true });
    for (const [title, words] of [[early, "early words"], [late, "late words"]] as const) expect(lares("get", `title=${title}`).said).toContain(words);
  });
});
