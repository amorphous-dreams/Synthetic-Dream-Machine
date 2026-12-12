/**
 * probe-ceremony-events — the civic probes wait on the shared volume's own events, never on an attempt count.
 *
 * `ProbeVolume.waitFor` once polled every half second for two minutes and threw `timeout`. Now the parent directory's
 * watch stands before the first read, a file publishes whole (written beside its name, renamed onto it), and a file that
 * never comes leaves the wait pending until the harness owner cancels.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { existsSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ProbeVolume, awaitFile, publishWhole } from "../probes/probe-ceremony.js";

const dirs: string[] = [];
const scratch = (): string => { const d = mkdtempSync(join(tmpdir(), "probe-ceremony-")); dirs.push(d); return d; };
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); vi.restoreAllMocks(); });
const turns = async (n = 30): Promise<void> => { for (let i = 0; i < n; i++) await new Promise<void>((res) => setImmediate(res)); };

describe("the shared-volume ceremony waits on events", () => {
  test("RED: a file that stands before the wait reads at once, and no timer arms", async () => {
    const timers = vi.spyOn(globalThis, "setTimeout");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const vol = new ProbeVolume(scratch(), "founder");
    vol.putText("device-card", "card-bytes");
    expect(await vol.waitFor("device-card", "device card")).toBe("card-bytes");
    expect(timers).not.toHaveBeenCalled();
    expect(log, "a file already standing announces no wait").not.toHaveBeenCalled();
  });

  test("RED: a long live wait never becomes a timeout; the file's publication ends it with whole bytes", async () => {
    const timers = vi.spyOn(globalThis, "setTimeout");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const dir = scratch();
    const reader = new ProbeVolume(dir, "device"), writer = new ProbeVolume(dir, "founder");
    let got: string | null = null;
    const waiting = reader.waitFor("phase-1-ready", "founder v1").then((t) => { got = t; return t; });
    await turns();
    expect(got).toBeNull();
    expect(log).toHaveBeenCalledWith("[probe] (device) awaiting founder v1…");
    writer.putBytes("phase-1-ready", new Uint8Array(4096).fill(7));
    expect((await waiting).length).toBeGreaterThan(4096);   // base64 of the whole 4096 bytes, never a torn prefix
    expect(writer.readBytes("phase-1-ready")).toEqual(new Uint8Array(4096).fill(7));
    expect(timers).not.toHaveBeenCalled();
    expect(readdirSync(dir).filter((n) => n.endsWith(".part"))).toEqual([]);
  });

  test("a split publication reads only the finished name: the part beside it wakes nothing", async () => {
    const dir = scratch();
    const path = join(dir, "crossing.json");
    let got: string | null = null;
    const waiting = awaitFile(path).then((t) => { got = t; return t; });
    writeFileSync(`${path}.part`, '{"port":');
    await turns();
    expect(got).toBeNull();
    writeFileSync(`${path}.part`, '{"port":8080}');
    renameSync(`${path}.part`, path);
    expect(JSON.parse(await waiting)).toEqual({ port: 8080 });
  });

  test("a rename onto the name and a mark each end their waits; several waiters on one name all read", async () => {
    const dir = scratch();
    const vol = new ProbeVolume(dir);
    vi.spyOn(console, "log").mockImplementation(() => {});
    const waits = [vol.waitFor("kahu-done", "the kahu's verdict"), vol.waitFor("kahu-done", "the kahu's verdict"), awaitFile(join(dir, "citizen-sealed"))];
    await turns(5);
    vol.mark("kahu-done");
    publishWhole(join(dir, "citizen-sealed"), "sealed");
    expect(await Promise.all(waits)).toEqual(["ok", "ok", "sealed"]);
    expect(existsSync(join(dir, "kahu-done"))).toBe(true);
  });

  test("the owner's cancellation ends a wait by name; a cancelled wait leaves no watch that a late file could wake", async () => {
    const dir = scratch();
    const stop = new AbortController();
    const waiting = awaitFile(join(dir, "device-done"), { signal: stop.signal });
    await turns(5);
    stop.abort();
    await expect(waiting).rejects.toThrow(/cancelled awaiting device-done/);
    publishWhole(join(dir, "device-done"), "late");
    await turns(5);
    const already = new AbortController(); already.abort();
    await expect(awaitFile(join(dir, "never"), { signal: already.signal })).rejects.toThrow(/cancelled awaiting never/);
  });
});
