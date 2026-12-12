/**
 * socket-claim — unit proofs for the extracted claim primitive (M6).
 *
 * Control: a held name refuses a second claimant (known positive — the whole point of the
 * primitive). Mutation proofs: release frees the name for a fresh claimant; a corpse (server closed
 * without release, so the rendezvous file is orphaned) gets reaped by the next claimant rather than
 * refusing forever; `onConnection` really wires through to the bound server.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/socket-claim-tests
 */
import { describe, test, expect, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createConnection } from "node:net";
import { claimName, anchoredName, nameMoved, NameHeld } from "../src/socket-claim.js";

const dirs: string[] = [];
function scratchSocketPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "socket-claim-"));
  dirs.push(dir);
  return join(dir, "claim.sock");
}

afterEach(() => {
  for (const d of dirs.splice(0)) { try { rmSync(d, { recursive: true, force: true }); } catch { /* best effort */ } }
});

describe("socket-claim — claimName (M6)", () => {
  test("control: a second claim on a held name refuses by name", async () => {
    const path = scratchSocketPath();
    const first = await claimName(path);
    await expect(claimName(path)).rejects.toBeInstanceOf(NameHeld);
    await first.release();
  });

  test("release frees the name — a fresh claimant binds it right after", async () => {
    const path = scratchSocketPath();
    const first = await claimName(path);
    await first.release();
    const second = await claimName(path);
    expect(second.path).toBe(path);
    await second.release();
  });

  test("a corpse (listener closed without release) gets reaped by the next claimant, never refused forever", async () => {
    const path = scratchSocketPath();
    const first = await claimName(path);
    // Close the server directly, bypassing release() — the rendezvous file is now an orphaned
    // hard link to a dead listener: a corpse, not a live holder. (Skips first.release()'s own
    // dropIfOurs so the name on disk really is the corpse case, not a normal hand-off.)
    await new Promise<void>((resolve) => first.server.close(() => resolve()));
    const second = await claimName(path);
    expect(second.path).toBe(path);
    await second.release();
  });

  test("onConnection wires through to the bound server", async () => {
    const path = scratchSocketPath();
    const claim = await claimName(path, {
      onConnection: (sock) => { sock.end("hello\n"); },
    });
    const got = await new Promise<string>((resolve, reject) => {
      const sock = createConnection(path);
      let buf = "";
      sock.setEncoding("utf8");
      sock.on("data", (c: string) => { buf += c; });
      sock.on("close", () => resolve(buf));
      sock.on("error", reject);
    });
    expect(got).toBe("hello\n");
    await claim.release();
  });

  test("double release is safe (idempotent)", async () => {
    const path = scratchSocketPath();
    const claim = await claimName(path);
    await claim.release();
    await expect(claim.release()).resolves.toBeUndefined();
  });
});

describe("socket-claim — claimName under `await`", () => {
  test("RED: a holder that hangs up on every caller hears one look and no redial; the claim lands when the name moves", async () => {
    // No clock and no pace port: the holder counts its own callers, and only its release (the name's unlink) wakes the waiter.
    const path = scratchSocketPath();
    const timers = vi.spyOn(globalThis, "setTimeout");
    let callers = 0;
    let onCaller: () => void = () => undefined;
    const holder = await claimName(path, { onConnection: (sock) => { callers += 1; try { sock.end(); } catch { /* gone */ } onCaller(); } });
    const callersReach = (n: number) => new Promise<void>((res) => { if (callers >= n) res(); else onCaller = () => { if (callers >= n) res(); }; });
    let claimed = false;
    const waiting = claimName(path, { await: true }).then((claim) => { claimed = true; return claim; });
    // One look reaches the holder four times: the bind's ask and the waiter's ask find it live, one connection waits for
    // its release, and one more ask after the hang-up sees that it still answers.
    await callersReach(4);
    // Host turns pass with the holder at work: the waiter dials nothing more.
    for (let i = 0; i < 20; i++) await new Promise<void>((res) => setImmediate(res));
    expect(callers).toBe(4);
    expect(claimed).toBe(false);
    expect(timers).not.toHaveBeenCalled();
    timers.mockRestore();
    await holder.release();
    const claim = await waiting;
    expect(callers).toBe(4);
    await expect(claimName(path)).rejects.toBeInstanceOf(NameHeld);   // CONTROL: the waiter holds the name
    await claim.release();
  });

  test("a holder that keeps each caller's connection open hands over on its release, with one waiter connection", async () => {
    const path = scratchSocketPath();
    let callers = 0;
    let onCaller: () => void = () => undefined;
    const holder = await claimName(path, { onConnection: () => { callers += 1; onCaller(); } });
    const callersReach = (n: number) => new Promise<void>((res) => { if (callers >= n) res(); else onCaller = () => { if (callers >= n) res(); }; });
    const waiting = claimName(path, { await: true });
    await callersReach(3);                           // the bind's ask, the waiter's ask, the one held connection
    for (let i = 0; i < 20; i++) await new Promise<void>((res) => setImmediate(res));
    expect(callers).toBe(3);
    await holder.release();
    const claim = await waiting;
    expect(claim.path).toBe(path);
    await claim.release();
  });

  test("the name's unlink between the watch and the read wakes the look; simultaneous waiters leave one owner", async () => {
    const path = scratchSocketPath();
    const holder = await claimName(path, { onConnection: (sock) => { try { sock.end(); } catch { /* gone */ } } });
    const won: string[] = [];
    let onWin: () => void = () => undefined;
    const wins = (n: number) => new Promise<void>((res) => { if (won.length >= n) res(); else onWin = () => { if (won.length >= n) res(); }; });
    const claims = new Map<string, Awaited<ReturnType<typeof claimName>>>();
    const waiters = ["a", "b", "c"].map((who) => claimName(path, { await: true, onConnection: () => {} }).then((claim) => { claims.set(who, claim); won.push(who); onWin(); }));
    await holder.release();
    // Each owner's release hands the name to exactly one more.
    for (let n = 1; n <= 3; n++) {
      await wins(n);
      for (let i = 0; i < 20; i++) await new Promise<void>((res) => setImmediate(res));
      expect(won.length).toBe(n);
      await claims.get(won[n - 1]!)!.release();
    }
    await Promise.all(waiters);
  });

  test("an aborted signal ends the wait with the refusal and leaves no watch standing", async () => {
    const path = scratchSocketPath();
    const holder = await claimName(path, { onConnection: (sock) => { try { sock.end(); } catch { /* gone */ } } });
    const stop = new AbortController();
    const waiting = claimName(path, { await: true, signal: stop.signal });
    for (let i = 0; i < 20; i++) await new Promise<void>((res) => setImmediate(res));
    stop.abort();
    await expect(waiting).rejects.toBeInstanceOf(NameHeld);
    const look = new AbortController();
    const moved = nameMoved(path, look.signal);
    look.abort();
    await expect(moved).resolves.toBeUndefined();
    await holder.release();
  });
});

describe("socket-claim — anchoredName", () => {
  test("a claim under a directory past sun_path binds, refuses a second, and releases", async () => {
    const base = mkdtempSync(join(tmpdir(), "socket-claim-"));
    dirs.push(base);
    const deep = join(base, "a".repeat(50), "b".repeat(50));
    expect(join(deep, "x.sock").length).toBeGreaterThan(108);
    const anchor = anchoredName(deep, "x.sock");
    const first = await claimName(anchor.path);
    await expect(claimName(anchor.path)).rejects.toBeInstanceOf(NameHeld);
    await first.release();
    const again = await claimName(anchor.path);
    await again.release();
    anchor.release();
  });
});
