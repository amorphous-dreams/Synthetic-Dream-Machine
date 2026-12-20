/**
 * forge-door-place — A ROOT WITH NO HEARTH REACHES THE HOUSE BY ITS DOOR (vulcan-benches).
 *
 * The forge binds the vessel's door (the shared rendezvous volume) and no hearth: no vessel key rests under its root. The vessel
 * names its place (the public verifying key, never custody) in the standing it publishes beside its socket, so a call from
 * such a root presents the place the door named, as the host relay's hello already does. Seen live, 2026-12-08: every bare
 * `lares` call inside the forge answered "no vessel key under /lar/hearth/vessel" or house-down.
 */
import { createServer } from "node:net";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { rendezvousPath, standingPath, standingPlace } from "@lararium/mesh/rendezvous-path";
import { vesselDid } from "../src/env.js";
import { cmdCall } from "../src/commands/call.js";
import { parseArgs } from "../src/parse-args.js";
import { wikiTitle } from "@lararium/mesh/wiki-title";

const PLACE = `0x${"ab".repeat(32)}`;
const cleanups: Array<() => void> = [];
afterEach(() => { for (const c of cleanups.splice(0)) c(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

/** A forge-shaped root: no hearth beneath it, a vessel answering at the rendezvous its root derives, its standing naming `place`. */
async function forgeShaped(place: string | null) {
  const root = mkdtempSync(join(tmpdir(), "forge-root-"));
  const uid = process.getuid?.() ?? 0;
  const at = { root: join(root, "hearth", "vessel"), uid };
  const socket = rendezvousPath(at);
  mkdirSync(dirname(socket), { recursive: true });
  writeFileSync(standingPath(at), JSON.stringify({ standing: "hearth", faceLit: true, pid: process.pid, ...(place === null ? {} : { place }) }) + "\n");
  const lines: Record<string, unknown>[] = [];
  const server = createServer((c) => {
    c.setEncoding("utf8");
    let buf = "";
    c.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl === -1) return;
      const line = JSON.parse(buf.slice(0, nl)) as Record<string, unknown>;
      lines.push(line);
      c.end(JSON.stringify({ status: "done", requestId: line["requestId"], results: { summary: { ok: true, said: "answered" } } }) + "\n");
    });
    c.on("error", () => {});
  });
  await new Promise<void>((resolve) => server.listen(socket, resolve));
  cleanups.push(() => { server.close(); rmSync(standingPath(at), { force: true }); rmSync(root, { recursive: true, force: true }); });
  vi.stubEnv("LAR_ROOT", root);
  vi.stubEnv("LARES_SUMMONED", "");
  vi.stubEnv("LAR_BAGS", "");
  return { root, lines };
}

describe("a root with no hearth presents the place its door names", () => {
  test("the standing beside the socket names the place; a marker naming none (or a malformed key) names nothing", () => {
    expect(standingPlace(JSON.stringify({ standing: "hearth", faceLit: true, pid: 1, place: PLACE }))).toBe(PLACE);
    expect(standingPlace(JSON.stringify({ standing: "hearth", faceLit: true, pid: 1 }))).toBeNull();
    expect(standingPlace(JSON.stringify({ place: "0xnot-a-key" }))).toBeNull();
    expect(standingPlace(null)).toBeNull();
    expect(standingPlace("{")).toBeNull();
  });

  test("vesselDid reads the door's place where no vessel key rests under the root", async () => {
    await forgeShaped(PLACE);
    expect(await vesselDid()).toBe(PLACE);
  });

  test("a door that names no place still refuses by name (no key, no guess)", async () => {
    await forgeShaped(null);
    await expect(vesselDid()).rejects.toThrow(/no vessel key/);
  });

  test("a bare `lares get` answers through the door, and a `lares put` at a forge address lands, both presenting the place", async () => {
    const { lines } = await forgeShaped(PLACE);
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const err = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await cmdCall(parseArgs(["get", "title=lar:///ha.ka.ba/forge/launch/x"]))).toBe(0);
    expect(await cmdCall(parseArgs(["put", `title=${wikiTitle("forge", "lar:///ha.ka.ba/forge/launch/x")}`, "text=answered"]))).toBe(0);
    expect(err.mock.calls.map((c) => String(c[0])).filter((l) => /vessel key|house-down/.test(l))).toEqual([]);
    expect(lines.map((l) => [l["verb"], l["requestedBy"]])).toEqual([["call", PLACE], ["call", PLACE]]);
    const put = (lines[1]!["args"] as { params: Record<string, unknown> }).params;
    expect(put["title"]).toBe("lar://forge/ha.ka.ba/forge/launch/x");
  });
});
