/**
 * host-bridge — the host `lares` forwards a vessel verb to the container house when LAR_ROOT names no root.
 *
 * Two halves. `decideRoute` reads argv, env and a file probe and answers `local`, `forward` or a named refusal;
 * every branch stands below. Then the built binary runs with LAR_ROOT unset against a scratch HOME holding a
 * container env file, the REAL `tools/lares-container.sh`, and a fake `docker` on PATH that logs its argv, so the
 * whole bridge (argv fidelity, stdout passthrough, exit codes, TTY, env names, Ctrl+C) reads off one log. No
 * container stands and no real docker runs.
 */
import { describe, it, expect } from "vitest";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  decideRoute, commandScope, CREDENTIAL_TTY_EXIT, HOUSE_ABSENT_EXIT, SHIM_ABSENT_EXIT, FORWARDED_ENV,
  PATH_OUTSIDE_EXIT, mountsOf, translatePaths, forwardEnvFor, shimHelpLines, waitForSummonedSeat, type Mount, type RouteInput,
} from "../src/host-bridge.js";
import { COMMAND_NAMES } from "../src/bin/lares.js";
import { ownPeerKind } from "@lararium/node";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "..", "..", "..");
const SHIM = join(REPO, "tools", "lares-container.sh");
const BIN = join(HERE, "..", "bin", "lares.mjs");

const HOME = "/home/op";
const ENV_FILE = `${HOME}/.lares/lares-surface.env`;

function input(argv: string[], over: Partial<RouteInput> = {}, files: string[] = [ENV_FILE, SHIM]): RouteInput {
  return {
    argv,
    env: { HOME },
    fsProbe: { exists: (p: string) => files.includes(p) },
    tty: true,
    shim: SHIM,
    commands: COMMAND_NAMES,
    ...over,
  };
}

describe("summoned wake seat", () => {
  it("waits through a long dark house and preserves a permanent refusal", async () => {
    let calls = 0;
    const old = console.error; console.error = () => {};
    try {
      const seat = await waitForSummonedSeat(async () => ++calls <= 100 ? { refused: "dark", dark: true as const } : { seated: true as const }, async () => {});
      expect(seat).toEqual({ seated: true }); expect(calls).toBe(101);
      const refused = await waitForSummonedSeat(async () => ({ refused: "no house" }), async () => { throw new Error("must not wait"); });
      expect(refused).toEqual({ refused: "no house" });
    } finally { console.error = old; }
  });
});

describe("decideRoute — every branch", () => {
  it("LAR_ROOT named: always local, even for a vessel verb and a shim verb", () => {
    expect(decideRoute(input(["get", "title=x", "bag=b"], { env: { HOME, LAR_ROOT: "/h" } }))).toBe("local");
    expect(decideRoute(input(["up"], { env: { HOME, LAR_ROOT: "/h" } }))).toBe("local");
  });

  it("a blank LAR_ROOT reads as unset", () => {
    expect(decideRoute(input(["get", "title=x", "bag=b"], { env: { HOME, LAR_ROOT: "  " } }))).toBe("forward");
  });

  it("inside the vessel (the image's marker) never forwards, so a missing LAR_ROOT cannot loop", () => {
    expect(decideRoute(input(["get", "title=x", "bag=b"], { env: { HOME, LARES_VESSEL_IMAGE: "1" } }))).toBe("local");
  });

  it("a host that itself runs in a container (a CI job, a devcontainer: /.dockerenv stands) still forwards", () => {
    expect(decideRoute(input(["get", "title=x", "bag=b"], {}, [ENV_FILE, SHIM, "/.dockerenv"]))).toBe("forward");
  });

  it("a vessel verb with the container house standing forwards", () => {
    for (const argv of [["get", "title=x", "bag=b"], ["vault", "status"], ["vessel", "read"], ["vessel", "stand"], ["persona", "list"]]) {
      expect(decideRoute(input(argv)), argv.join(" ")).toBe("forward");
    }
  });

  it("the shim's own verbs forward (up, down, reset, found, logs, build, rebuild)", () => {
    for (const v of ["up", "down", "reset", "found", "logs", "build", "rebuild"]) expect(decideRoute(input([v])), v).toBe("forward");
    // The rebuild's own words ride to the shim whole: `at=<rev>` and `image=true`.
    for (const argv of [["rebuild", "at=abc123"], ["rebuild", "image=true"]]) expect(decideRoute(input(argv)), argv.join(" ")).toBe("forward");
  });

  it("host verbs stay local: home, repo, help, mempalace, mcp", () => {
    for (const argv of [["home", "read"], ["home", "tend"], ["repo", "tend"], ["help"], ["mempalace", "status"], ["mcp", "aho", "--", "surface"]]) {
      expect(decideRoute(input(argv)), argv.join(" ")).toBe("local");
    }
  });

  it("the work floor stays local: its gate reads this machine's C:, load and /proc and spawns here (floor-in-the-wiki)", () => {
    for (const argv of [["floor"], ["floor", "ledger"], ["floor", "run", "holder=door", "--", "node", "tools/door.mjs", "--inside"], ["floor", "stop", "key=1-2"]]) {
      expect(decideRoute(input(argv)), argv.join(" ")).toBe("local");
    }
    expect(commandScope("floor")).toBe("host");
  });

  it("global and per-command help stays local, and so does bare `lares`; a dash-led line stays local, where the CLI refuses it", () => {
    for (const argv of [[], ["help"], ["help", "meme"], ["help", "vault", "unlock"], ["--help"], ["-h"], ["--version"], ["meme", "--help"]]) {
      expect(decideRoute(input(argv, {}, [])), argv.join(" ")).toBe("local");
    }
  });

  it("a call by address or by stdin sigil forwards with the container house standing, and stays local under LAR_ROOT", () => {
    for (const argv of [["lar:///engine.record.reads", "title=x"], ["-"], ["-", "recipe=lararium"]]) {
      expect(decideRoute(input(argv)), argv.join(" ")).toBe("forward");
      expect(decideRoute(input(argv, { env: { HOME, LAR_ROOT: "/h" } })), argv.join(" ")).toBe("local");
    }
    // A dash-led word that names no call (`-h`, `--version`) answers here, where the CLI refuses it.
    for (const argv of [["-h"], ["--version"]]) expect(decideRoute(input(argv, {}, [])), argv.join(" ")).toBe("local");
  });

  it("each call verb word forwards: get, put, delete, rename", () => {
    for (const argv of [["get", "title=x"], ["put", "title=x", "text=y"], ["delete", "title=x"], ["rename", "title=x", "to=y"]]) {
      expect(decideRoute(input(argv)), argv.join(" ")).toBe("forward");
    }
    expect(decideRoute(input(["tiddler", "get", "x"], {}, []))).toBe("local");
  });

  it("a `--help` after `--` reads as a positional and the verb forwards", () => {
    expect(decideRoute(input(["get", "title=x", "bag=b", "--", "--help"]))).toBe("forward");
  });

  it("meme's local seats stay local; its store seats forward", () => {
    expect(decideRoute(input(["meme", "normalize", "a.mem"]))).toBe("local");
    expect(decideRoute(input(["meme", "check", "a.mem", "gradient=true"]))).toBe("local");
    expect(decideRoute(input(["meme", "project", "a.mem", "to=md"]))).toBe("local");
    expect(decideRoute(input(["meme", "project", "a.mem", "to=md", "bag=b"]))).toBe("local");
    expect(decideRoute(input(["meme", "project", "lar:///x", "to=md", "bag=b"]))).toBe("forward");
    expect(decideRoute(input(["meme", "project", "a.mem", "to=html", "bag=b"]))).toBe("forward");
  });

  it("an unknown command stays local, so the CLI names it unknown rather than reaching for a house", () => {
    expect(decideRoute(input(["nosuchverb"], {}, []))).toBe("local");
  });

  it("argv the grammar refuses stays local, where the dispatcher names the refusal", () => {
    expect(decideRoute(input(["get", "title=x", "bag=b", "--=v"], {}, []))).toBe("local");
  });

  it("no env file: a vessel verb refuses with the distinct house-absent code, naming LAR_ROOT and the shim", () => {
    const r = decideRoute(input(["vault", "unlock"], {}, [SHIM]));
    expect(typeof r).toBe("object");
    if (typeof r !== "object") return;
    expect(r.error.code).toBe(HOUSE_ABSENT_EXIT);
    expect(r.error.lines.length).toBeLessThanOrEqual(3);
    const text = r.error.lines.join("\n");
    expect(text).toMatch(/^lares: no house root/);
    expect(text).toContain("LAR_ROOT");
    expect(text).toContain(ENV_FILE);
    expect(text).toContain(`${SHIM} up`);
  });

  it("no HOME: the env file cannot be named, so it reads as absent", () => {
    const r = decideRoute(input(["get", "title=x", "bag=b"], { env: {} }));
    expect(typeof r === "object" && r.error.code).toBe(HOUSE_ABSENT_EXIT);
  });

  it("the env file stands and the shim does not: the distinct shim-absent code", () => {
    const r = decideRoute(input(["get", "title=x", "bag=b"], {}, [ENV_FILE]));
    expect(typeof r === "object" && r.error.code).toBe(SHIM_ABSENT_EXIT);
    expect(typeof r === "object" && r.error.lines.join("\n")).toContain(SHIM);
  });

  it("no shim located at all (an installed CLI outside a checkout): shim-absent", () => {
    const r = decideRoute(input(["get", "title=x", "bag=b"], { shim: null }));
    expect(typeof r === "object" && r.error.code).toBe(SHIM_ABSENT_EXIT);
  });

  it("credential verbs refuse by name with no TTY, never falling back to -T", () => {
    for (const argv of [["vault", "bind"], ["vault", "unbind"], ["found"], ["found", "hearth=true"], ["persona", "new", "1", "name=joshua-fontany-engineer"]]) {
      const r = decideRoute(input(argv, { tty: false }));
      expect(typeof r === "object" && r.error.code, argv.join(" ")).toBe(CREDENTIAL_TTY_EXIT);
      expect(typeof r === "object" && r.error.lines.join("\n")).toMatch(/terminal/);
    }
  });

  it("CONTROL: credential verbs forward on a TTY; other verbs forward without one", () => {
    expect(decideRoute(input(["vault", "unlock"]))).toBe("forward");
    expect(decideRoute(input(["vault", "status"], { tty: false }))).toBe("forward");
    expect(decideRoute(input(["up"], { tty: false }))).toBe("forward");
    expect(decideRoute(input(["persona", "new", "2", "name=joshua-fontany-referee"]))).toBe("forward");
    expect(decideRoute(input(["persona", "list"], { tty: false }))).toBe("forward");
  });
});

describe("translatePaths — a host path in a forwarded argv reads as the vessel spells it", () => {
  const H = "/home/op/lares-house", W = "/home/op/checkout";
  const mounts: Mount[] = mountsOf({ LARES_HOUSE: H, LARES_WORKSPACE: W }, null, (p) => p);
  const fs = { realpath: (p: string) => p, exists: () => true };
  const tr = (argv: string[], cwd = "/home/op") => translatePaths({ argv, cwd, home: "/home/op", mounts, fs });
  const ok = (argv: string[], cwd?: string) => { const r = tr(argv, cwd); if ("error" in r) throw new Error(r.error.lines.join("\n")); return r.argv; };

  it("the mount table: five house classes under /lar, the checkout under /workspace", () => {
    expect(mounts).toEqual(expect.arrayContaining([
      { host: `${H}/hearth`, container: "/lar/hearth" }, { host: `${H}/sensoriums`, container: "/lar/sensoriums" },
      { host: `${H}/faces`, container: "/lar/faces" }, { host: `${H}/realms`, container: "/lar/realms" },
      { host: `${H}/config`, container: "/lar/config" }, { host: W, container: "/workspace" },
    ]));
  });

  it("the env file names the mounts when the environment does not; the environment wins", () => {
    expect(mountsOf({}, `LARES_HOUSE=/a\nLARES_WORKSPACE=/b\nLARES_HOUSE=/c\n`, (p) => p)).toContainEqual({ host: "/c/config", container: "/lar/config" });
    expect(mountsOf({ LARES_WORKSPACE: "/env" }, "LARES_WORKSPACE=/file\n", (p) => p)).toContainEqual({ host: "/env", container: "/workspace" });
  });

  it("translation table: positional and option paths, both option spellings", () => {
    expect(ok(["nexus", "admit-take", `${H}/config/carry/b1`])).toEqual(["nexus", "admit-take", "/lar/config/carry/b1"]);
    expect(ok(["vault", "backup", "face=0", `out=${H}/config/f.bundle`])).toEqual(["vault", "backup", "face=0", "out=/lar/config/f.bundle"]);
    expect(ok(["ingest", `source=${W}/notes`, "to=b"])).toEqual(["ingest", "source=/workspace/notes", "to=b"]);
    expect(ok(["meme", "put", "lar:///x", "bag=b", `file=${W}/bags/x.mem`])).toEqual(["meme", "put", "lar:///x", "bag=b", "file=/workspace/bags/x.mem"]);
    expect(ok(["nexus", "admit-take", `${W}/admit.json`])).toEqual(["nexus", "admit-take", "/workspace/admit.json"]);
    expect(ok(["fleet", "join", "land", `${H}/config/answer.json`])).toEqual(["fleet", "join", "land", "/lar/config/answer.json"]);
    expect(ok(["nexus", "seal", "roll", "file", `${W}/r.mem`])).toEqual(["nexus", "seal", "roll", "file", "/workspace/r.mem"]);
    expect(ok(["circle", "card", `@${W}/card.txt`])).toEqual(["circle", "card", "@/workspace/card.txt"]);
  });

  it("a relative path reads from the cwd: inside the checkout it lands under /workspace", () => {
    expect(ok(["nexus", "admit-take", "./carry/b1"], `${H}/config`)).toEqual(["nexus", "admit-take", "/lar/config/carry/b1"]);
    expect(ok(["meme", "project", "bags/x.mem", "to=html", "bag=b"], W)).toEqual(["meme", "project", "/workspace/bags/x.mem", "to=html", "bag=b"]);
  });

  it("~ expands to HOME", () => {
    expect(ok(["nexus", "admit-take", "~/lares-house/config/b1"])).toEqual(["nexus", "admit-take", "/lar/config/b1"]);
  });

  it("realpath where the path exists: a symlinked spelling lands where it resolves", () => {
    const linked = translatePaths({ argv: ["nexus", "admit-take", "/home/op/link/b1"], cwd: "/", home: "/home/op", mounts,
      fs: { exists: () => true, realpath: (p: string) => p.replace("/home/op/link", `${H}/config`) } });
    expect(linked).toEqual({ argv: ["nexus", "admit-take", "/lar/config/b1"] });
  });

  it("a container spelling passes unchanged", () => {
    expect(ok(["nexus", "admit-take", "/lar/config/carry/b1"])).toEqual(["nexus", "admit-take", "/lar/config/carry/b1"]);
    expect(ok(["nexus", "seal", "import", "carry=/workspace/founding-roster.mem"])).toEqual(["nexus", "seal", "import", "carry=/workspace/founding-roster.mem"]);
  });

  it("only /lar/** and /workspace/** pass unchanged: the image's own /app reads as a host path, outside every mount", () => {
    const r = tr(["found", "genesis=/app/genesis"]);
    expect("error" in r && r.error.code).toBe(PATH_OUTSIDE_EXIT);
    expect(ok(["found", "genesis=/lar/config/genesis"])).toEqual(["found", "genesis=/lar/config/genesis"]);
    // A vessel spelling climbs out of its root no further: `/lar/../app/x` normalizes to /app/x and reads as a host path.
    const climbed = tr(["lar:///carriage.bundle.repacks", "source=/lar/config/b.json", "out=/lar/../app/x.json", "from=b"]);
    expect("error" in climbed && climbed.error.code).toBe(PATH_OUTSIDE_EXIT);
    expect("error" in tr(["nexus", "admit-take", "/larx/b1"])).toBe(true);           // a prefix that only shares letters with /lar
  });

  it("an argument that only looks like a path stays untouched", () => {
    expect(ok(["lar:///carriage.bundle.repacks", `source=${W}/b.tid`, "from=some/bag/like"])).toEqual(["lar:///carriage.bundle.repacks", "source=/workspace/b.tid", "from=some/bag/like"]);
    expect(ok(["lar://garden/carriage.bundle.repacks", `source=${W}/b.tid`, "from=some/bag/like"]), "an act address that names a wiki moves the same paths").toEqual(["lar://garden/carriage.bundle.repacks", "source=/workspace/b.tid", "from=some/bag/like"]);
    // A LOAD by URL names no host file: the URL rides as written.
    expect(ok(["lar:///carriage.bag.loads", "source-uri=https://example.org/notes", "to=lar:///b"])).toEqual(["lar:///carriage.bag.loads", "source-uri=https://example.org/notes", "to=lar:///b"]);
    expect(ok(["get", "title=lar:///a/b", "bag=./not/a/path"])).toEqual(["get", "title=lar:///a/b", "bag=./not/a/path"]);
    expect(ok(["meme", "project", "lar:///x/y", "to=html", "bag=b"])).toEqual(["meme", "project", "lar:///x/y", "to=html", "bag=b"]);
    expect(ok(["persona", "new", "0", "name=/etc/passwd"])).toEqual(["persona", "new", "0", "name=/etc/passwd"]);
  });

  it("cabal --bundle translates a file that exists and leaves literal JSON alone", () => {
    const has = (p: string) => p === `${W}/b.json`;
    const r1 = translatePaths({ argv: ["cabal", "join", `bundle=${W}/b.json`], cwd: "/", home: "/home/op", mounts, fs: { exists: has, realpath: (p) => p } });
    expect(r1).toEqual({ argv: ["cabal", "join", "bundle=/workspace/b.json"] });
    const r2 = translatePaths({ argv: ["cabal", "join", 'bundle={"a":1}'], cwd: "/", home: "/home/op", mounts, fs: { exists: has, realpath: (p) => p } });
    expect(r2).toEqual({ argv: ["cabal", "join", 'bundle={"a":1}'] });
  });

  it("a host path outside every mount refuses by name, in three lines, with the distinct code", () => {
    const r = tr(["nexus", "admit-take", "/tmp/carry"]);
    expect("error" in r).toBe(true);
    if (!("error" in r)) return;
    expect(r.error.code).toBe(PATH_OUTSIDE_EXIT);
    expect(r.error.lines.length).toBeLessThanOrEqual(3);
    const text = r.error.lines.join("\n");
    expect(text).toContain("/tmp/carry");
    expect(text).toContain("/lar/config");
    expect(text).toContain(`${H}/config`);
    expect(text).toContain(W);
  });

  it("a prefix that only shares letters with a mount stays outside it", () => {
    expect("error" in tr(["nexus", "admit-take", `${H}/configs/b1`])).toBe(true);
    expect("error" in tr(["nexus", "admit-take", `${W}-old/b1`])).toBe(true);
  });
});

describe("shim help — the pūlama entry names the LIT face verbs", () => {
  it("pulama help names light, lock, a bare admit and unadmit; up names no unlock", () => {
    const pulama = (shimHelpLines("pulama") ?? []).join("\n");
    expect(pulama).toMatch(/light \[<N>…\] \[admit=true\]/);
    expect(pulama).toMatch(/lock \[<N>…\]/);
    expect(pulama).toMatch(/\| admit \|/);
    expect(pulama).toMatch(/unadmit <digest>/);
    expect(pulama).not.toMatch(/admit \[face/);
    expect((shimHelpLines("up") ?? []).join("\n")).not.toMatch(/vault unlock/);
  });

  it("lei-help-reads-the-bench: the keeper lei's help names CI and the bench verdict as annotations, never a green-in-CI gate (keeperNameSuccessorByLei blocks on neither)", () => {
    const pulama = (shimHelpLines("pulama") ?? []).join("\n");
    expect(pulama).not.toMatch(/green in CI/);
    expect(pulama).toContain("the bench verdict and CI annotate the commit and block nothing; the live raise judges");
  });
});

describe("commandScope — help marks every verb", () => {
  it("every command in the table carries a scope", () => {
    for (const name of COMMAND_NAMES) expect(["host", "vessel", "mixed"], name).toContain(commandScope(name));
  });
  it("home and repo read host; vault reads vessel; meme reads mixed", () => {
    expect(commandScope("home")).toBe("host");
    expect(commandScope("repo")).toBe("host");
    expect(commandScope("vault")).toBe("vessel");
    expect(commandScope("meme")).toBe("mixed");
  });
  it("the forwarded env names carry display and debug alone", () => {
    expect([...FORWARDED_ENV].sort()).toEqual(["COLORTERM", "LARES_DEBUG", "NO_COLOR", "TERM"]);
  });
});

// ── the built binary, the real shim, a fake docker ─────────────────────────────────────────────────

interface Bench { dir: string; home: string; log: string; env: Record<string, string> }

function bench(opts: { envFile?: boolean; running?: boolean } = {}): Bench {
  const dir = mkdtempSync(join(tmpdir(), "host-bridge-"));
  const home = join(dir, "home");
  mkdirSync(join(home, ".lares"), { recursive: true });
  const house = join(dir, "house");
  if (opts.envFile !== false) writeFileSync(join(home, ".lares", "lares-surface.env"), `LARES_HOUSE=${house}\nLARES_WORKSPACE=/w\n`);
  const log = join(dir, "calls.log");
  // One argv per call, each arg on its own line between markers, so quoting and empty strings read exact.
  writeFileSync(join(dir, "docker"), [
    "#!/bin/sh",
    `{ printf 'CALL\\n'; for a in "$@"; do printf '[%s]\\n' "$a"; done; } >> "$CALL_LOG"`,
    `case " $* " in *" ps --filter "*) [ -z "\${FAKE_RUNNING_ID:-}" ] || printf '%s lares' "\${FAKE_RUNNING_ID}"; exit 0;; esac`,
    `case " $* " in *" ps -q --status running lares "*) printf '%s' "\${FAKE_RUNNING_ID:-}"; exit 0;; esac`,
    `case " $* " in *" observe=true json=true "*) printf '%s\\n' '{"data":{"standing":{"act":"attach","reason":"steady"}}}'; exit 0;; esac`,
    `case " $* " in *" sh -c "*|*" stop "*|*" rm -f "*) exit 0;; esac`,
    `case " $* " in *" exec "*|*" run "*) [ -n "\${FAKE_SLEEP:-}" ] && { echo $$ > "$CALL_LOG.pid"; exec sleep 30; }; printf 'stdout-from-the-vessel\\n'; printf 'stderr-from-the-vessel\\n' >&2; exit "\${FAKE_EXEC_RC:-0}";; esac`,
    "exit 0",
  ].join("\n") + "\n");
  chmodSync(join(dir, "docker"), 0o755);
  writeFileSync(join(dir, "compose.yml"), "services: {}\n");
  const env: Record<string, string> = {
    PATH: `${dir}:${process.env.PATH ?? ""}`,
    HOME: home,
    CALL_LOG: log,
    LARES_COMPOSE_FILE: join(dir, "compose.yml"),
    ...(opts.running !== false ? { FAKE_RUNNING_ID: "cid" } : {}),
  };
  return { dir, home, log, env };
}

const calls = (b: Bench): string[][] => {
  if (!existsSync(b.log)) return [];
  return readFileSync(b.log, "utf8").split("CALL\n").filter(Boolean)
    .map((c) => c.split("\n").filter(Boolean).map((l) => l.slice(1, -1)));
};
const execCall = (b: Bench): string[] | undefined => calls(b).find((c) => c.includes("exec") && !c.includes("observe=true"));

const builtExists = existsSync(join(HERE, "..", "dist", "src", "host-bridge.js"));
const haveScript = spawnSync("script", ["--version"]).status === 0;

/**
 * THE BUDGET A BUILT-CLI CASE NEEDS. Each case below spawns the built `lares` (a cold Node start that loads the whole command
 * table) one to three times, each through the real shell shim and its fake docker. One cold start measured 4.0-4.5 s on a
 * 10-core box at load 30 (2026-11-23), and these cases failed vitest's 5 s default on origin/develop and on this branch
 * alike, a different set each run: the budget, never the code. Three spawns at that measure, with room: 60 s.
 */
const BUILT_CLI_BUDGET = { timeout: 60_000 };

describe.skipIf(!builtExists)("the built `lares` forwards through the real shim", BUILT_CLI_BUDGET, () => {
  it("a summoned om waits before the shim when no vessel runs", async () => {
    const b = bench({ running: false });
    writeFileSync(join(b.dir, "compose.yml"), "name: testhouse\nservices: {}\n");
    const child = spawn(process.execPath, [BIN, "spirit", "om", "pueo", "stream=lar://forge/ha.ka.ba/shrine/spirit/pueo/a.b.c"], { env: { ...b.env, LARES_SUMMONED: "pueo" }, stdio: ["ignore", "ignore", "pipe"] });
    try {
      const words = await new Promise<string>((resolve, reject) => {
        let output = "";
        child.stderr!.on("data", (chunk: Buffer) => { output += chunk.toString(); if (output.includes("wake waits for its door")) resolve(output); });
        child.once("exit", (code) => reject(new Error(`the wake exited before waiting: ${code} ${output}`)));
      });
      expect(words).toContain("house stands down");
      expect(child.exitCode).toBeNull();
      expect(execCall(b)).toBeUndefined();
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
        child.kill("SIGTERM"); await exited;
      }
      rmSync(b.dir, { recursive: true, force: true });
    }
  });

  it("RED: a spirit ah against a stopped vessel rests in the outbox, then pours ahead of the next breath", () => {
    const b = bench({ running: false });
    writeFileSync(join(b.dir, "compose.yml"), "name: testhouse\nservices: {}\n");
    const outbox = join(b.dir, "house", "run", "outbox");
    const resting = () => existsSync(outbox) ? readdirSync(outbox).filter((n) => n.endsWith(".json")) : [];
    const breathe = (verb: string, env: Record<string, string>, input: string) => spawnSync(process.execPath, [BIN, "spirit", verb, "pueo"], { env, input, encoding: "utf8" });
    try {
      const dark = breathe("ah", b.env, "the landed words\n");
      expect(dark.status, dark.stderr).toBe(6);
      expect(execCall(b)).toBeUndefined();
      expect(resting()).toHaveLength(1);
      expect(JSON.parse(readFileSync(join(outbox, resting()[0]!), "utf8")).intent).toMatchObject({ kind: "line", argv: ["spirit", "ah", "pueo"], stdin: "the landed words\n" });
      const lit = breathe("hum", { ...b.env, FAKE_RUNNING_ID: "cid" }, "closing\n");
      expect(lit.status, lit.stderr).toBe(0);
      const poured = calls(b).filter((c) => c.includes("exec") && c.includes("spirit")).map((c) => c[c.indexOf("spirit") + 1]);
      expect(poured).toEqual(["ah", "hum"]);
      expect(resting()).toEqual([]);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("a vessel verb forwards: argv faithful (quotes, spaces, empty, --), stdout untouched, -T off a TTY", () => {
    const b = bench();
    try {
      const argv = ["bag", "list", "title=lar:///a b", "bag=", "it's", "--", "--json"];
      const r = spawnSync(process.execPath, [BIN, ...argv], { env: b.env, encoding: "utf8" });
      expect(r.status, r.stderr).toBe(0);
      expect(r.stdout).toBe("stdout-from-the-vessel\n");
      expect(r.stderr).toContain("stderr-from-the-vessel");
      const exec = execCall(b);
      expect(exec).toBeDefined();
      const at = exec!.indexOf("packages/lares-cli/bin/lares.mjs");
      // The call's own argv rides whole and alone: the standing arrives as the image's report, asked by no word.
      expect(exec!.slice(at + 1)).toEqual(argv);
      expect(exec).toContain("-T");
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  // THE HOST CHAIN CROSSES THE WALL AS THE SEAT MARK (hitl-reads-a-hand). Inside the vessel an exec'd process has no parent to
  // walk (ppid 0), so the forwarder reads its own host ancestry before it forwards, and a harness anywhere up that chain sends the
  // forwarded child the seat mark, a stripped mark (`env -u CLAUDECODE`) included. The shell below carries the mark; the CLI it
  // launches does not, and `; true` keeps the shell its parent.
  const fromHarnessShell = (b: Bench, argv: string[]) => spawnSync("sh", ["-c", `env -u CLAUDECODE "$0" "$@"; true`, process.execPath, BIN, ...argv], {
    env: { ...b.env, CLAUDECODE: "1" }, encoding: "utf8",
  });
  const marks = (exec: string[]): string[] => exec.flatMap((a, i) => a === "-e" && exec[i + 1] === "CLAUDECODE" ? ["CLAUDECODE"] : []);

  it("RED: a sense hand verb forwarded from a harness shell with the mark stripped carries the seat mark into the vessel", () => {
    const b = bench();
    try {
      const r = fromHarnessShell(b, ["sense", "purge", "x", "approve=true"]);
      expect(r.status, r.stderr).toBe(0);
      expect(marks(execCall(b)!)).toEqual(["CLAUDECODE"]);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("RED: a socket hand verb (wiki retire) forwarded the same way carries the seat mark, so the vessel's CLI asks as the seat", () => {
    const b = bench();
    try {
      const r = fromHarnessShell(b, ["wiki", "retire", "x"]);
      expect(r.status, r.stderr).toBe(0);
      expect(marks(execCall(b)!)).toEqual(["CLAUDECODE"]);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("CONTROL: the forwarder's seat mark follows its reading of the host chain alone", () => {
    expect(forwardEnvFor({ PATH: "/bin" }, "hand")).toEqual({ PATH: "/bin" });
    expect(forwardEnvFor({ PATH: "/bin" }, "ai")).toEqual({ PATH: "/bin", CLAUDECODE: "1" });
    // An unread chain never reads as a person: the child carries the seat mark, so a hand verb inside refuses.
    expect(forwardEnvFor({ PATH: "/bin" }, "unknown")).toEqual({ PATH: "/bin", CLAUDECODE: "1" });
  });

  it("the vessel's exit code returns unchanged", () => {
    const b = bench();
    try {
      const r = spawnSync(process.execPath, [BIN, "bag", "list", "bag=b"], { env: { ...b.env, FAKE_EXEC_RC: "4" }, encoding: "utf8" });
      expect(r.status).toBe(4);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("a record call never reaches the shim: with no door it refuses by name, its cure named, and docker execs nothing", () => {
    const b = bench();
    try {
      const r = spawnSync(process.execPath, [BIN, "put", "title=x", "text=y", "bag=b"], { env: b.env, encoding: "utf8" });
      expect(r.status).toBe(3);
      expect(r.stderr).toMatch(/^lares put: no-(house|vessel): .*cure: .*`lares up`/m);
      expect(execCall(b)).toBeUndefined();
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("display and debug env ride by NAME alone; nothing else crosses", () => {
    const b = bench();
    try {
      spawnSync(process.execPath, [BIN, "bag", "list", "bag=b"], {
        env: { ...b.env, NO_COLOR: "1", TERM: "xterm-256color", LARES_DEBUG: "1", SOME_TOKEN: "s3cret" }, encoding: "utf8",
      });
      const exec = execCall(b)!;
      const named = exec.flatMap((a, i) => a === "-e" ? [exec[i + 1]] : []);
      // The seat mark crosses too wherever this suite itself runs under a harness: the forwarder reads its own host chain.
      const seat = ownPeerKind({}) !== "hand" ? ["CLAUDECODE"] : [];
      // The shim's own tag rides beside them (the image's standing report rests under it); no word and no env name asks.
      expect(named.sort()).toEqual([...seat, "LARES_DEBUG", "LARES_EXEC_TAG", "NO_COLOR", "TERM"].sort());
      expect(exec).not.toContain("--standing-report");
      expect(exec.join(" ")).not.toMatch(/xterm-256color|s3cret|SOME_TOKEN/);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("a write against a stood-down house rests in that house's outbox and exits 6; a withdrawal burns it; a get queues nothing", () => {
    // RED before (two-keeps-share-a-snapshot): the bridge refused the put with 3 before the outbox could take it, so the down's
    // closing words dropped; and a host shell names no house root, so the outbox found no seat either.
    const b = bench({ running: false });
    try {
      writeFileSync(join(b.dir, "compose.yml"), "name: lares-surface\nservices: {}\n");
      const box = join(b.dir, "house", "run", "outbox");
      const run = (argv: string[], input = ""): { status: number | null; stderr: string } => spawnSync(process.execPath, [BIN, ...argv], { env: { ...b.env, TERM: "dumb" }, encoding: "utf8", input });
      const r = run(["put", "title=Room 4", "file=-"], "the down's closing words");
      expect(r.status, r.stderr).toBe(6);
      expect(r.stderr).toMatch(/no-vessel/);
      const [name] = readdirSync(box);
      const entry = JSON.parse(readFileSync(join(box, name!), "utf8")) as { id: string; intent: { args: { verb: string; params: Record<string, string> } } };
      expect(entry.intent.args.verb).toBe("put");
      expect(JSON.stringify(entry.intent.args.params)).toContain("the down's closing words");
      expect(run(["get", "title=Room 4"]).status).not.toBe(6);
      expect(readdirSync(box)).toHaveLength(1);
      const gone = run(["put", `act=${entry.id}`, "mu=arcana"]);
      expect(gone.status, gone.stderr).toBe(0);
      expect(readdirSync(box)).toEqual([]);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("with no vessel standing the shim's void refusal passes through: code 3, the stand as its cure, no container run", () => {
    const b = bench({ running: false });
    try {
      const r = spawnSync(process.execPath, [BIN, "persona", "list"], { env: { ...b.env, TERM: "dumb" }, encoding: "utf8" });
      expect(r.status, r.stderr).toBe(3);
      expect(r.stderr).toMatch(/band\/void refused\/vessel-dark/);
      expect(r.stderr).toMatch(/^<<~ lares vessel stand>>$/m);
      expect(calls(b).some((c) => c.includes("run"))).toBe(false);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("a host path under the house reaches the vessel as /lar/<class>; a path outside every mount refuses before docker runs", () => {
    const b = bench();
    try {
      const house = join(b.dir, "house");
      mkdirSync(join(house, "config"), { recursive: true });
      const r = spawnSync(process.execPath, [BIN, "nexus", "admit-take", "carry/b1"], { env: b.env, cwd: join(house, "config"), encoding: "utf8" });
      expect(r.status, r.stderr).toBe(0);
      expect(execCall(b)!.slice(-3)).toEqual(["nexus", "admit-take", "/lar/config/carry/b1"]);
      const b2 = bench();
      try {
        const out = spawnSync(process.execPath, [BIN, "nexus", "admit-take", join(b2.dir, "elsewhere")], { env: b2.env, encoding: "utf8" });
        expect(out.status).toBe(PATH_OUTSIDE_EXIT);
        expect(out.stderr.trim().split("\n").length).toBeLessThanOrEqual(3);
        expect(out.stderr).toContain(join(b2.dir, "elsewhere"));
        expect(calls(b2)).toEqual([]);
      } finally { rmSync(b2.dir, { recursive: true, force: true }); }
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  // `help` asks the house (its render rides the house door, house-door.ts); a host verb that asks nothing stays local.
  it("a host verb stays local: no docker call", () => {
    const b = bench();
    try {
      spawnSync(process.execPath, [BIN, "ddate"], { env: b.env, encoding: "utf8" });
      expect(calls(b)).toEqual([]);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("no env file and LAR_ROOT unset: the short refusal, no stack, the distinct code; LARES_DEBUG adds nothing secret", () => {
    const b = bench({ envFile: false });
    try {
      const r = spawnSync(process.execPath, [BIN, "vault", "bind"], { env: b.env, encoding: "utf8" });
      expect(r.status).toBe(HOUSE_ABSENT_EXIT);
      expect(r.stdout).toBe("");
      expect(r.stderr).toMatch(/^lares: no house root/);
      expect(r.stderr.trim().split("\n").length).toBeLessThanOrEqual(3);
      expect(r.stderr).not.toMatch(/\n\s+at /);
      expect(calls(b)).toEqual([]);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("a credential verb with no TTY refuses by name before docker runs", () => {
    const b = bench();
    try {
      const r = spawnSync(process.execPath, [BIN, "vault", "bind"], { env: b.env, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
      expect(r.status).toBe(CREDENTIAL_TTY_EXIT);
      expect(r.stderr).toMatch(/vault bind/);
      expect(calls(b)).toEqual([]);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it.skipIf(!haveScript)("on a pseudo-terminal the exec runs attached (no -T)", () => {
    const b = bench();
    try {
      spawnSync("script", ["-qec", `'${process.execPath}' '${BIN}' vault bind`, "/dev/null"], { env: b.env, encoding: "utf8" });
      const exec = execCall(b)!;
      expect(exec).toBeDefined();
      expect(exec).not.toContain("-T");
      expect(exec.slice(-2)).toEqual(["vault", "bind"]);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

  it("Ctrl+C ends the host process with the child: no orphan", async () => {
    const b = bench();
    try {
      const child = spawn(process.execPath, [BIN, "bag", "list", "bag=b"], { env: { ...b.env, FAKE_SLEEP: "1" }, stdio: "ignore", detached: true });
      const pidFile = `${b.log}.pid`;
      // The sleeper starts at the call's own exec, after a cold CLI start (4-4.5 s under load, BUILT_CLI_BUDGET) and the shim's
      // standing reads, so the wait for it spans 15 s inside the case's 60 s budget.
      for (let i = 0; i < 300 && !existsSync(pidFile); i++) await new Promise((r) => setTimeout(r, 50));
      expect(existsSync(pidFile)).toBe(true);
      const sleeper = Number(readFileSync(pidFile, "utf8").trim());
      // The terminal's Ctrl+C reaches the whole foreground group: this test's own child group, never -1.
      process.kill(-child.pid!, "SIGINT");
      const ended = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((r) => child.on("exit", (code, signal) => r({ code, signal })));
      expect(ended.signal === "SIGINT" || ended.code === 130).toBe(true);
      let alive = true;
      try { process.kill(sleeper, 0); } catch { alive = false; }
      expect(alive).toBe(false);
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });
});

describe.skipIf(!builtExists)("a lone SIGTERM to the host process leaves nothing running", BUILT_CLI_BUDGET, () => {
  async function lone(sig: NodeJS.Signals, running: boolean): Promise<{ b: Bench; ended: { code: number | null; signal: NodeJS.Signals | null }; sleeperAlive: boolean }> {
    const b = bench({ running });
    const child = spawn(process.execPath, [BIN, "persona", "list"], { env: { ...b.env, FAKE_SLEEP: "1" }, stdio: "ignore" });
    const pidFile = `${b.log}.pid`;
    // THE WAIT FOR THE ACT TO START reads the act, never a clock the box sets: a cold start of the built CLI measured 4.0-4.5 s
    // at load 30 (BUILT_CLI_BUDGET), so a 5 s poll read a loaded box as a shim that never ran. It polls inside the case's
    // own budget, and a start that never came names itself.
    const started = Date.now();
    while (!existsSync(pidFile) && child.exitCode === null && Date.now() - started < 40_000) await new Promise((r) => setTimeout(r, 50));
    expect(existsSync(pidFile), `the shim's act never started (host process exit ${child.exitCode}, calls ${JSON.stringify(calls(b))})`).toBe(true);
    const sleeper = Number(readFileSync(pidFile, "utf8").trim());
    // The host node pid ALONE: no terminal, no group.
    process.kill(child.pid!, sig);
    const ended = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((r) => child.on("exit", (code, signal) => r({ code, signal })));
    await new Promise((r) => setTimeout(r, 200));
    let sleeperAlive = true;
    try { process.kill(sleeper, 0); } catch { sleeperAlive = false; }
    if (sleeperAlive) process.kill(sleeper, "SIGKILL");
    return { b, ended, sleeperAlive };
  }

  it("standing vessel: the compose client ends, and the shim stops the tagged process inside the vessel", async () => {
    const { b, ended, sleeperAlive } = await lone("SIGTERM", true);
    try {
      expect(ended.signal === "SIGTERM" || ended.code === 143, `the host process ended ${JSON.stringify(ended)}`).toBe(true);
      expect(sleeperAlive).toBe(false);
      const exec = execCall(b)!;
      expect(exec).toContain("LARES_EXEC_TAG");
      const cleanup = calls(b).find((c) => c.includes("sh") && c.includes("-c"));
      expect(cleanup, JSON.stringify(calls(b))).toBeDefined();
      expect(cleanup).toContain("TERM");
    } finally { rmSync(b.dir, { recursive: true, force: true }); }
  });

});

describe("crashReading — an unnamed house root reads in two lines, no stack", () => {
  it("names the cure; LARES_DEBUG=1 hands back the whole error", async () => {
    const { crashReading } = await import("../src/host-bridge.js");
    const err = Object.assign(new Error("LAR_ROOT names no house root"), { name: "HouseRootUnnamed" });
    const short = crashReading(err, {});
    expect(typeof short).toBe("string");
    expect(String(short).split("\n").length).toBe(2);
    expect(String(short)).toMatch(/^lares: no house root/);
    expect(crashReading(err, { LARES_DEBUG: "1" })).toBe(err);
    const other = new Error("other");
    expect(crashReading(other, {})).toBe(other);
  });
});

describe.skipIf(!builtExists)("a local verb that reaches for the root inside the vessel", BUILT_CLI_BUDGET, () => {
  it("exits with the house-absent code and the short reading", () => {
    const env = { ...process.env, LARES_VESSEL_IMAGE: "1" } as Record<string, string>;
    delete env["LAR_ROOT"];
    const r = spawnSync(process.execPath, [BIN, "hooks", "status"], { env, encoding: "utf8" });
    expect(r.status).toBe(HOUSE_ABSENT_EXIT);
    expect(r.stderr).toMatch(/^lares: no house root/);
    expect(r.stderr).not.toMatch(/\n\s+at /);
  });
});
