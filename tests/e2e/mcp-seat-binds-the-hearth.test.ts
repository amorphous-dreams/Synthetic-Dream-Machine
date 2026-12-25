/**
 * LEAD RUNS: this suite stands a staged daemon and speaks MCP over the seat's stdio process.
 * e2e/mcp-seat-binds-the-hearth — the MCP seat a harness registers reaches THIS hearth (road L3, walk gap G4).
 *
 * A harness spawns the seat from the entry `lares home tend` writes, with nothing of its own in the
 * environment. So the walk spawns exactly what `resolveLaresMcp` hands back, under a process env that names
 * NO root, and speaks MCP to it over stdio as a harness does: a hostless `put` lands a
 * meme, and the CLI's `lares get title=lar:///… meme=true mu=!0` reads the same bytes back from the staged hearth.
 *
 * CONTROLS: before the put the CLI answers `not-found`; and the same seat spawned WITHOUT the entry's
 * `LAR_ROOT` reaches no daemon at all: the aho resolves no child, and the call answers `hearth-sleeps` from
 * the seat, the exact gap the entry closes.
 */

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { daemonWikiDir, openStaged, awaitRendezvous, stageDir, type LarInstance } from "../harness/instance.js";
import { expectEntry } from "../harness/journal-expect.js";
import { privateTitlesProjected } from "../harness/placement-mirrors.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const RESOLVER = join(REPO_ROOT, "packages/lares-cli/dist/src/mcp-resolve.js");
const NODE_DIST = join(REPO_ROOT, "packages/lararium-node/dist/src/index.js");

const PATH = "t.witness.seat/hearth";
const URI = `lar:///${PATH}`;
const MEME =
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${PATH}"\n\`\`\`\n\n` +
  `<<~ ahu slot=\`#/seat\`>>\n\n! the seat reached the hearth\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

const gaps = [CLI_BIN, RESOLVER, NODE_DIST].filter((p) => !existsSync(p)).map((p) => `built ${p} (pnpm build)`);
if (process.env["LAR_TARGET"] === "live") gaps.push("a STAGED target — this walk writes, and never writes to a live hearth");
if (gaps.length > 0) console.error(`mcp-seat-binds-the-hearth: SKIPPED — missing ${gaps.join("; ")}`);

interface Entry { command: string; args: string[]; env: Record<string, string> }

/** A harness's environment: the box's own, with no root of its own named. */
function harnessEnv(extra: Record<string, string>): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env["LAR_ROOT"];
  return { ...env, ...extra };
}

/** Speak MCP over stdio to one spawned seat as a harness does: initialize, list the tools, then each call in turn; resolves the results. */
async function speak(entry: Entry, env: NodeJS.ProcessEnv, calls: Array<{ name: string; arguments: Record<string, unknown> }>):
  Promise<{ results: unknown[]; stderr: string; code: number | null }> {
  const child = spawn(entry.command, entry.args, { env, stdio: ["pipe", "pipe", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (b) => { stderr += String(b); });
  const pending = new Map<number, (msg: Record<string, unknown>) => void>();
  createInterface({ input: child.stdout }).on("line", (line) => {
    let msg: Record<string, unknown>;
    try { msg = JSON.parse(line) as Record<string, unknown>; } catch { return; }
    const id = msg["id"];
    if (typeof id === "number" && pending.has(id)) { pending.get(id)!(msg); pending.delete(id); }
  });
  const exited = new Promise<number | null>((resolve) => child.on("exit", (code) => resolve(code)));
  let next = 1;
  const request = (method: string, params: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
    const id = next++;
    const answer = new Promise<Record<string, unknown>>((resolve) => pending.set(id, resolve));
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    // A seat that dies answers nothing: the exit settles the request instead, and the caller reads stderr.
    return Promise.race([answer, exited.then(() => null)]);
  };
  const results: unknown[] = [];
  const init = await request("initialize", {
    protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "mcp-seat-walk", version: "0" },
  });
  if (init !== null) {
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
    // A harness lists the tools before it calls one, as this walk does: the aho (`lares mcp aho`) holds that list until its
    // child stands, and answers a call that reaches it sooner `hearth-sleeps` at once (iris: nothing waits in the seat).
    await request("tools/list", {});
    for (const c of calls) {
      const r = await request("tools/call", c);
      results.push(r?.["error"] ?? r?.["result"] ?? null);
      if (r === null) break;
    }
  }
  child.stdin.end();
  // LIVENESS: the exit event ends the seat process; the bound kills a wedged child and reports no successful round-trip.
  const code = await Promise.race([exited, new Promise<number | null>((r) => setTimeout(() => { child.kill("SIGKILL"); r(null); }, 15_000))]);
  return { results, stderr, code };
}

/** A tool result's structured payload (the seat answers JSON). */
function payload(result: unknown): Record<string, unknown> {
  const r = result as { structuredContent?: Record<string, unknown>; content?: Array<{ type: string; text?: string }>; isError?: boolean };
  if (r.isError) throw new Error(`the tool refused: ${JSON.stringify(r.content)}`);
  if (r.structuredContent) return (r.structuredContent["result"] ?? r.structuredContent) as Record<string, unknown>;
  const text = r.content?.find((c) => c.type === "text")?.text;
  if (!text) throw new Error(`the tool answered no payload: ${JSON.stringify(result)}`);
  return JSON.parse(text) as Record<string, unknown>;
}

let lar: LarInstance;
let entry: Entry;
let priorHome: string | undefined;
let priorPython: string | undefined;

describe.skipIf(gaps.length > 0)("★ THE MCP SEAT BINDS THE HEARTH — a harness's seat writes the wiki the CLI reads ★", () => {
  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-mcp-seat-"));
    priorHome = process.env["HOME"];
    // The seat's interpreter is THE venv under the box's own home (`~/.venv`, the shard stands it); the scratch HOME
    // below holds none, so the venv rides by name (`LARES_PYTHON`) before the swap. An operator's own pin stands.
    priorPython = process.env["LARES_PYTHON"];
    if (priorPython === undefined && priorHome !== undefined) process.env["LARES_PYTHON"] = join(priorHome, ".venv", "bin", "python3");
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "mcp-seat" });
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon reached live but bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    // Resolve the seat as `lares home tend` does, for THIS hearth: the seat opens no store and needs no sensorium.
    const prior = process.env["LAR_ROOT"];
    process.env["LAR_ROOT"] = lar.root;
    try {
      const { resolveLaresMcp } = await import(RESOLVER) as { resolveLaresMcp: (clone: string) => Entry | null };
      const resolved = resolveLaresMcp(REPO_ROOT);
      if (resolved === null) throw new Error("the resolver found no seat (no interpreter holding mempalace?)");
      entry = resolved;
    } finally {
      if (prior === undefined) delete process.env["LAR_ROOT"];
      else process.env["LAR_ROOT"] = prior;
    }
  }, 180_000);

  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"];
    else process.env["HOME"] = priorHome;
    if (priorPython === undefined) delete process.env["LARES_PYTHON"];
    else process.env["LARES_PYTHON"] = priorPython;
  });

  test("the entry names this hearth's root", () => {
    expect(entry.env["LAR_ROOT"]).toBe(lar.root);
  });

  test("control: before the put, the CLI answers not-found", async () => {
    const r = await lar.cli(["get", `title=${URI}`, "mu=!0", "json=true"]);
    expect(r.code).not.toBe(0);
    expect(`${r.stdout}${r.stderr}`).toMatch(/not-found/);
  });

  test("one `act` wakes a mind through the seat: the orders rest on the stream's page in the forge wiki, and a head sets aside there", async () => {
    const page = "lar://forge/ha.ka.ba/shrine/spirit/heron/hull.takes.tar", slot = `${page}#/bench/node/amorphous-dreams-Synthetic-Dream-Machine`;
    // The orders rest in the forge wiki, which a fresh house holds only once someone makes it.
    const made = await lar.cli(["wiki", "init", "forge"]);
    expect(made.code, `${made.stdout}${made.stderr}`).toBe(0);
    const wake = { to: "heron/hull.takes.tar", work: "change", model: "opus", note: "Tar the hull.\nThen rest." };
    const said = await speak(entry, harnessEnv(entry.env), [
      { name: "act", arguments: { address: "msg", args: { ...wake, mu: "_0" } } },
      { name: "get", arguments: { title: page } },
      { name: "act", arguments: { address: "msg", args: wake } },
      { name: "act", arguments: { address: "msg", args: wake } },
    ]);
    const words = said.results.map((r) => JSON.stringify(r));
    expect(words[0], said.stderr.slice(-1500)).toContain("heron/hull.takes.tar wakes to change files, in the forge, on bench/heron/hull.takes.tar, as claude-opus-5-6; its commits land when it ends: 'Tar the hull.'");
    expect(words[0]).toContain("nothing landed");
    expect(words[1]).not.toContain("Then rest.");
    expect(words[2]).toContain(`owed: ${page}`);
    expect(words[3]).toContain("already breathes owed");
    const read = async (title: string) => (JSON.parse((await lar.cli(["get", `title=${title}`, "mu=!0", "json=true"])).stdout) as { data: { tiddler: { fields: Record<string, string> } } }).data.tiddler.fields;
    expect(await read(page)).toMatchObject({ text: wake.note, breath: "owed", work: "change", cap: "claude-cli", model: "claude-opus-5-6", "msg-from": "hand" });
    // The hold the waking card teaches (`templates/waking-card` land), typed as it prints: Talos reads these fields and readies no head they name.
    const aside = { state: "kapae", head: "a".repeat(40), by: "heron", why: "the keel lacks its tar" };
    const put = await lar.cli(["put", `title=${slot}`, `fields=${JSON.stringify(aside)}`]);
    expect(put.code, put.stderr).toBe(0);
    expect(await read(slot)).toMatchObject(aside);
  });

  test("`put` through the seat, and `lares get title=lar:///… meme=true mu=!0` read the same bytes", async () => {
    const projection = join(daemonWikiDir(lar.root), `${PATH}.mem`);
    expect(existsSync(projection), "control: the fresh daemon wiki has no seat tiddler yet").toBe(false);
    const said = await speak(entry, harnessEnv(entry.env), [
      { name: "put", arguments: { title: URI, text: MEME } },
      { name: "get", arguments: { title: URI, meme: true } },
    ]);
    expect(said.results.length, `the seat answered ${said.results.length} of 2 calls; stderr:\n${said.stderr.slice(-1500)}`).toBe(2);
    const put = payload(said.results[0]);
    // The one door answers its whole envelope: the carrier rides `meme`.
    const seatAnswer = payload(said.results[1]);
    expect(seatAnswer["lens"], JSON.stringify(seatAnswer).slice(0, 800)).toBe("meme");
    const seatGet = seatAnswer["meme"] as Record<string, unknown>;
    expect(put["decision"], JSON.stringify(put)).not.toBe("conflict");

    const r = await lar.cli(["get", `title=${URI}`, "meme=true", "mu=!0", "json=true"]);
    expect(r.code, r.stderr).toBe(0);
    const cli = (JSON.parse(r.stdout) as { data: { meme: { text: string; canonicalHash: string } } }).data.meme;
    expect(cli.text).toBe(seatGet["text"]);
    expect(cli.canonicalHash).toBe(seatGet["canonicalHash"]);
    expect(cli.canonicalHash).toBe(put["canonicalHash"]);

    // LIVENESS: the journal's event wait fails by the missing bag-projected event after 60 seconds; the bound
    // only refuses a stalled projector and does not decide whether the write succeeded.
    await expectEntry(lar, {
      kind: "bag-projected",
      match: (event) => {
        const data = event.data as Record<string, unknown>;
        return data["bagId"] === "lar:///ha.ka.ba/wikis/daemon/working" && data["path"] === daemonWikiDir(lar.root);
      },
    }, { budgetMs: 60_000 });
    expect(existsSync(projection), `MCP write never projected to ${projection}`).toBe(true);
    expect(readFileSync(projection, "utf8")).toContain(`uri-path = "${PATH}"`);
    // CONTROL (placement over patterns): the seat's write lands in the worn face's `faces/<pet name>/wikis/daemon`, and the outcome and
    // receipt it raised rest in the control document, which names no mirror: no projected file names a private home.
    expect(existsSync(join(lar.root, "bags", "daemon")), "control: the daemon document gained a mirror").toBe(false);
    expect(privateTitlesProjected(lar.root), "control: a control, secret or daemon-document title projected").toEqual([]);
  }, 120_000);

  test("a put and a get that speak `recipe` through the seat refuse with the whole call as an address, and the put as printed lands its words", async () => {
    // Commands come from the herm, whose founded floor trails the checkout; the checkout's own two cards seat there.
    for (const card of ["engine.record.puts", "engine.record.reads"]) {
      const seated = await lar.cli(["put", `title=herm:lar:///${card}`, `file=${join(REPO_ROOT, `bags/lararium/${card}.mem`)}`, "json=true"]);
      expect(seated.code, seated.stderr).toBe(0);
    }
    const words = "it's \"kept\"\n`whole`\n";
    const address = "lar://lararium/#Seat%20page";
    const said = await speak(entry, harnessEnv(entry.env), [
      { name: "put", arguments: { title: "Seat page", recipe: "lararium", text: words, fields: { mood: "dry" } } },
      { name: "get", arguments: { title: address } },
      { name: "put", arguments: { title: address, text: words, fields: { mood: "dry" } } },
      { name: "get", arguments: { title: "Seat page", recipe: "lararium" } },
      // A record within one page answers whole with no range named; the staged floor's `aperture` skins no seat yet (see the owed leg below).
      { name: "get", arguments: { title: address } },
    ]);
    expect(said.results.length, said.stderr.slice(-1500)).toBe(5);
    const refusal = (at: number): string => {
      const r = said.results[at] as { isError?: boolean; content?: Array<{ text?: string }> };
      expect(r.isError, JSON.stringify(r).slice(0, 800)).toBe(true);
      return r.content?.map((c) => c.text ?? "").join("\n") ?? "";
    };
    expect(refusal(0)).toContain("recipe-unspoken");
    expect(refusal(0)).toContain(`put(title="${address}", text=${JSON.stringify(words)}, fields={"mood":"dry"})`);
    expect(payload(said.results[1])["tiddler"], "the refused put landed nothing").toBeNull();
    expect(payload(said.results[2])["decision"]).toBe("put");
    expect(refusal(3)).toContain(`get(title="lararium:lar:///#Seat%20page")`);
    expect(JSON.stringify(payload(said.results[4]))).toContain(JSON.stringify(words).slice(1, -1));
  }, 120_000);

  // THE DIALS RIDE THE SEAT FIRST-CLASS (f5cd1a9766): engine.record.reads#/takes — "A call that names a range opens the meme
  // lens, and the `mu` lens rides beside it (`?0` cup)"; `arc` answers the whole carrier, and the cup reads "the same bytes at
  // the asked range, its has line naming what it reaches". Rides after the put above, against the bytes it landed.
  test("the seat's `get` with aperture=arc and mu=cup reads the staged daemon's meme whole", async () => {
    const said = await speak(entry, harnessEnv(entry.env), [
      { name: "get", arguments: { title: URI, aperture: "arc", mu: "cup" } },
    ]);
    expect(said.results.length, `the seat answered no call; stderr:\n${said.stderr.slice(-1500)}`).toBe(1);
    const out = payload(said.results[0]);
    expect(out["lens"], JSON.stringify(out).slice(0, 600)).toBe("meme");
    expect((out["aperture"] as Record<string, unknown> | undefined)?.["applied"], "the range that rode").toBe("arc");
    const meme = out["meme"] as Record<string, unknown>;
    // CONTROL: the CLI's byte read (mu=!0) names the same carrier, so the cup changed the lens and never the bytes.
    const r = await lar.cli(["get", `title=${URI}`, "meme=true", "mu=!0", "json=true"]);
    expect(r.code, r.stderr).toBe(0);
    const cli = (JSON.parse(r.stdout) as { data: { meme: { text: string; canonicalHash: string } } }).data.meme;
    expect(meme["text"]).toBe(cli.text);
    expect(meme["canonicalHash"]).toBe(cli.canonicalHash);
    expect(typeof out["has"], "the cup's has line names what the read reaches").toBe("string");
  }, 60_000);

  test("control: the same seat without the entry's LAR_ROOT names no house and reaches no daemon", async () => {
    const said = await speak(entry, harnessEnv({ ...entry.env, LAR_ROOT: "" }), [
      { name: "get", arguments: { title: URI, mu: "assert" } },
    ]);
    // No house root named: the aho resolves its child at each spawn and the resolver names none rather than guess a home,
    // so no child ever stands (`child-unresolved`, never `child-up`) and the read answers owed, naming the line to run once the
    // house stands (lar:///ha.ka.ba/memory/rulings/the-doors-answer-at-once): it never left the seat. The seat itself answers on (a7562300d: a resolver that names no child reads as a failed spawn).
    expect(said.stderr).toMatch(/aho: child-unresolved/);
    expect(said.stderr).not.toMatch(/aho: child-up/);
    expect(JSON.stringify(said.results[0])).toMatch(/band\/owed ~ the house sleeps/);
  }, 60_000);
});
