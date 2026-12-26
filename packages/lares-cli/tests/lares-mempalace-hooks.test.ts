/**
 * lares-mempalace-hooks — the three wrappers that hand a Claude hook event to upstream's `mempalace hook run`.
 *
 *   MPH1  no `~/.mempalace/config.json`: each wrapper exits 0, says nothing and runs nothing;
 *   MPH2  the hook lever standing under LAR_ROOT, or under the shim's LARES_HOUSE, silences each wrapper the same way;
 *   MPH3  otherwise stdin reaches `mempalace hook run --hook <event> --harness claude-code` whole, and its stdout comes back;
 *   MPH4  the variables that aim upstream's config, palace, embedding or mining elsewhere leave the child's environment;
 *   MPH5  a failing or absent upstream answers 1, never the 2 a Stop hook reads as a block.
 *
 * A scratch HOME and a stub `mempalace` on PATH; every word here stands invented.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const HOOKS = join(import.meta.dirname, "..", ".claude-plugin", "hooks");
const EVENTS = ["stop", "session-end", "precompact"] as const;
const AIMING = [
  "MEMPALACE_CONFIG_DIR", "MEMPALACE_PALACE_PATH", "MEMPALACE_PALACE", "MEMPAL_PALACE_PATH",
  "MEMPALACE_EMBEDDING_API_URL", "MEMPALACE_EMBEDDING_API_MODEL", "MEMPALACE_EMBEDDING_MODEL", "MEMPAL_DIR",
  "MEMPALACE_BACKEND", "MEMPALACE_BACKEND_EXPLICIT", "MEMPALACE_QDRANT_URL", "MEMPALACE_MILVUS_URI",
  "MEMPALACE_PGVECTOR_DSN", "MEMPALACE_PGVECTOR_DSN_FILE", "MEMPALACE_DAEMON_STATE_ROOT",
];
const PAYLOAD = JSON.stringify({ session_id: "invented-session", transcript_path: "/nowhere/invented.jsonl" });

let scratch: string, home: string, bin: string, seen: string;
beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "lar-mempalace-hook-"));
  home = join(scratch, "home"); bin = join(scratch, "bin"); seen = join(scratch, "seen.json");
  mkdirSync(home); mkdirSync(bin);
});
afterEach(() => { rmSync(scratch, { recursive: true, force: true }); });

const stub = (exit = 0): void => {
  const file = join(bin, "mempalace");
  writeFileSync(file, `#!${process.execPath}\nconst fs = require("node:fs");\nfs.writeFileSync(${JSON.stringify(seen)}, JSON.stringify({ argv: process.argv.slice(2), stdin: fs.readFileSync(0, "utf8"), env: Object.keys(process.env).filter((k) => k.startsWith("MEMPAL")) }));\nprocess.stdout.write('{"stub":true}');\nprocess.exit(${exit});\n`);
  chmodSync(file, 0o755);
};
const raised = (): void => { mkdirSync(join(home, ".mempalace")); writeFileSync(join(home, ".mempalace", "config.json"), "{}"); };
const run = (event: string, extra: Record<string, string> = {}) => spawnSync(process.execPath, [join(HOOKS, `lares-mempalace-${event}-hook.mjs`)], { env: { PATH: bin, HOME: home, ...extra }, input: PAYLOAD, encoding: "utf8", timeout: 20_000 });

describe("the guest MemPalace hook wrappers", () => {
  test.each(EVENTS)("MPH1 %s: no config, silent exit 0 and no upstream run", (event) => {
    stub();
    const r = run(event);
    expect([r.status, r.stdout, r.stderr]).toEqual([0, "", ""]);
    expect(existsSync(seen)).toBe(false);
  });

  test.each(["LAR_ROOT", "LARES_HOUSE"])("MPH2: the lever under %s silences every wrapper", (name) => {
    stub(); raised();
    const root = join(scratch, "house");
    mkdirSync(join(root, "run"), { recursive: true });
    writeFileSync(join(root, "run", "hooks.paused"), "");
    for (const event of EVENTS) expect([run(event, { [name]: root }).status, existsSync(seen)]).toEqual([0, false]);
  });

  test.each(EVENTS)("MPH3 MPH4 %s: stdin reaches upstream whole and no redirecting variable rides along", (event) => {
    stub(); raised();
    const r = run(event, Object.fromEntries(AIMING.map((name) => [name, "/nowhere/invented"])));
    expect([r.status, r.stdout]).toEqual([0, '{"stub":true}']);
    expect(JSON.parse(readFileSync(seen, "utf8"))).toEqual({ argv: ["hook", "run", "--hook", event, "--harness", "claude-code"], stdin: PAYLOAD, env: [] });
  });

  test("MPH5: a failing upstream answers 1, and an absent one answers 1 with its cure", () => {
    raised(); stub(2);
    expect(run("stop").status).toBe(1);
    rmSync(join(bin, "mempalace"));
    const r = run("stop");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("lares rite mempalace");
  });
});
