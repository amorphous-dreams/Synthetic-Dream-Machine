import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { repoRoot } from "@lararium/mesh/node";
import {
  loadLaresConfig, originDeclaration, daemonCorpusRoot, daemonGenesisDir, daemonBagsDir, daemonCasDir,
  type LaresConfig,
} from "../src/lares-config.js";
import { declaredReachFace } from "../src/house-config-read.js";
import { FLOW_ORIGIN_TITLE, REACH_FACE_TITLE, WEB_ORIGIN_TITLE, configFileName } from "@lararium/mesh/config-defaults";

// The env vars the resolvers read — saved + restored so one test never leaks into the next.
const ENV_KEYS = ["LAR_ROOT", "LAR_GENESIS", "LAR_BAGS", "LAR_PUBLIC_URL"] as const;

describe("lares-config — the per-daemon resource-override reader", () => {
  let dir: string;
  let saved: Record<string, string | undefined>;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "lares-config-"));
    saved = {};
    for (const k of ENV_KEYS) { saved[k] = process.env[k]; delete process.env[k]; }
  });
  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    rmSync(dir, { recursive: true, force: true });
  });

  const writeConfig = (obj: unknown): string => {
    const p = join(dir, "config.json");
    writeFileSync(p, JSON.stringify(obj), "utf8");
    return p;
  };

  // ── The reader: missing → empty, malformed → clear throw ────────────────────────────────────────

  test("a missing config file reads as empty — the defaults stand, never a throw", () => {
    expect(loadLaresConfig(join(dir, "does-not-exist.json"))).toEqual({});
  });

  test("malformed JSON throws a clear error naming the path — a typo SURFACES", () => {
    const p = join(dir, "config.json");
    writeFileSync(p, "{ not json", "utf8");
    expect(() => loadLaresConfig(p)).toThrow(/malformed JSON/);
    expect(() => loadLaresConfig(p)).toThrow(p);
  });

  test("a non-object top-level (array / scalar) throws — config must hold an object", () => {
    expect(() => loadLaresConfig(writeConfig([1, 2]))).toThrow(/must hold a JSON object/);
    expect(() => loadLaresConfig(writeConfig(42))).toThrow(/must hold a JSON object/);
  });

  test("a well-formed override parses back the sited resource roots", () => {
    const cfg = loadLaresConfig(writeConfig({ resources: { bags: "/srv/bags", genesis: "/srv/gen" } }));
    expect(cfg.resources?.bags).toBe("/srv/bags");
    expect(cfg.resources?.genesis).toBe("/srv/gen");
  });

  test("the house's settings name a Web or read origin of its own; unset, neither stands", () => {
    expect(originDeclaration(() => dir)).toEqual({});
    writeFileSync(join(dir, configFileName(WEB_ORIGIN_TITLE)), `title: ${WEB_ORIGIN_TITLE}\n\nhttps://web.home\n`);
    expect(originDeclaration(() => dir)).toEqual({ webOrigin: "https://web.home" });
    writeFileSync(join(dir, configFileName(FLOW_ORIGIN_TITLE)), `title: ${FLOW_ORIGIN_TITLE}\n\nhttps://flow.home\n`);
    expect(originDeclaration(() => dir)).toEqual({ webOrigin: "https://web.home", flowOrigin: "https://flow.home" });
  });

  test("the reach-face setting outranks the address the starter mapped; that address answers where no setting stands", () => {
    expect(declaredReachFace(() => dir)).toBeNull();
    process.env["LAR_PUBLIC_URL"] = "http://localhost:4321";
    expect(declaredReachFace(() => dir)).toBe("http://localhost:4321");
    writeFileSync(join(dir, configFileName(REACH_FACE_TITLE)), `title: ${REACH_FACE_TITLE}\n\nhttps://hearth.example\n`);
    expect(declaredReachFace(() => dir)).toBe("https://hearth.example");
  });

  // ── The composable caps: no-config → repo-relative; config → sited; env wins ─────────────────────

  test("with NO config sited, every resource derives off the repo checkout (boot-safe)", () => {
    const empty: LaresConfig = {};
    expect(daemonCorpusRoot()).toBe(repoRoot);
    expect(daemonGenesisDir(empty)).toBe(join(repoRoot, "genesis"));
    expect(daemonBagsDir(empty)).toBe(join(repoRoot, "bags"));
    expect(daemonCasDir(empty)).toBe(join(repoRoot, "genesis", "cas"));
  });

  test("a config override sites genesis + bags away from the repo default", () => {
    const cfg: LaresConfig = { resources: { genesis: "/home/op/.lares/genesis", bags: "/home/op/.lares/bags" } };
    expect(daemonGenesisDir(cfg)).toBe("/home/op/.lares/genesis");
    expect(daemonBagsDir(cfg)).toBe("/home/op/.lares/bags");
    // cas rides genesis by default → follows the genesis override
    expect(daemonCasDir(cfg)).toBe(join("/home/op/.lares/genesis", "cas"));
  });

  test("a standalone cas override splits cas out of the genesis dir", () => {
    const cfg: LaresConfig = { resources: { cas: "/mnt/blobs/cas" } };
    expect(daemonCasDir(cfg)).toBe("/mnt/blobs/cas");
  });

  test("the env var WINS over a config override (env > config > repo-default)", () => {
    const cfg: LaresConfig = { resources: { genesis: "/from/config", bags: "/from/config-bags" } };
    process.env["LAR_GENESIS"] = "/from/env";
    process.env["LAR_BAGS"] = "/from/env-bags";
    expect(daemonGenesisDir(cfg)).toBe("/from/env");
    expect(daemonBagsDir(cfg)).toBe("/from/env-bags");
  });

  test("LAR_ROOT re-bases the corpus root, and derived dirs follow it", () => {
    // The instance holds its own seed (a root holding none reaches the build's shipped genesis: genesis-resolve.test.ts).
    const instance = mkdtempSync("/tmp/lares-config-instance-");
    try {
      mkdirSync(join(instance, "genesis"), { recursive: true });
      writeFileSync(join(instance, "genesis", "seed.json"), "{}");
      process.env["LAR_ROOT"] = instance;
      expect(daemonCorpusRoot()).toBe(instance);
      expect(daemonGenesisDir({})).toBe(join(instance, "genesis"));
      expect(daemonBagsDir({})).toBe(join(instance, "bags"));
    } finally { rmSync(instance, { recursive: true, force: true }); }
  });
});
