/**
 * wake-counts-what-it-holds — the wake's library word follows what the store holds.
 *
 * Each case stands a real content store in a scratch folder (python `content_io.py serve` over chroma) and
 * reads it down the wake's own road: the content holder's census, the drawer list the `recall` verb answers,
 * `readStoreHolds`, then the standing law and its line. The drawers carry public text, lines of the Kumulipo
 * fixture the repository ships. A folder that holds no store reads empty with no holder asked, and stays bare.
 *
 * The interpreter rides `LARES_PYTHON`; `LARES_TEST_MEMPALACE_TREE` names a MemPalace tree where the
 * checkout's `mempalace/` submodule stands empty.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, test } from "vitest";
import { listContentDrawers, makeContentPalace, type ContentPalace } from "@lararium/node";
import { resolveContentPalaceSpawn } from "@lararium/mempalace";

import { mempalaceStanding, readStoreHolds, standingLine, withStore, type IntegrationCheck, type IntegrationReport } from "../src/integration-check.js";
import { wakeWing } from "../src/commands/stand.js";
import { wingFromDir } from "../src/wing-law.js";

const TEST_TIMEOUT = 120_000;
const here = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = resolve(here, "..", "..", "lararium-sensorium", "scripts");
const KUMULIPO = join(SCRIPTS, "fixtures", "shuffled-kumulipo", "kumulipo-liliuokalani.mem");

const resolved = resolveContentPalaceSpawn();
const tree = process.env["LARES_TEST_MEMPALACE_TREE"] ?? resolved.submoduleRoot;
const python = process.env["LARES_PYTHON"] ?? resolved.python;
const STANDS = typeof python === "string" && python.length > 0 && existsSync(join(tree, "mempalace", "__init__.py"));

/** The real holder: this checkout's `content_io.py` over the named MemPalace tree. */
const holderSpawn = (dir: string) => spawn(python as string, [join(SCRIPTS, "content_io.py"), "serve", "--palace", dir], {
  cwd: tree, env: { ...process.env, PYTHONPATH: tree }, stdio: ["pipe", "pipe", "pipe"],
}) as never;

const opened: ContentPalace[] = [];
const open = (dir: string): ContentPalace => { const p = makeContentPalace(dir, { spawn: holderSpawn }); opened.push(p); return p; };
afterEach(async () => { await Promise.all(opened.splice(0).map((p) => p.close())); });

/** Chant lines of the public fixture: plain prose lines, markup and blanks left out. */
function kumulipoLines(n: number): string[] {
  const lines = readFileSync(KUMULIPO, "utf8").split("\n").map((l) => l.trim())
    .filter((l) => l.length > 24 && /^[A-Za-zʻāēīōū]/.test(l) && !/[=<>`{}|\[\]]/.test(l));
  expect(lines.length).toBeGreaterThanOrEqual(n);
  return lines.slice(0, n);
}

const installed: IntegrationCheck[] = ["submodule", "integration-package", "holder-deps"].map((name) => ({ name, ok: true, detail: "present" }));
const report = (): IntegrationReport => ({ ok: true, standing: mempalaceStanding(installed), checks: installed });
/** The wake's ask, minus the socket hop: the drawer list the daemon's `recall` verb answers for one wing. */
const askOf = (store: ContentPalace) => (wing: string) => listContentDrawers(store, { wing, limit: 5 });

const suite = STANDS ? describe : process.env["CI"]
  ? (name: string, _fn: () => void) => describe(name, () => { test("the runner holds no MemPalace python: this suite would read nothing", () => { throw new Error("no python holds mempalace; name LARES_PYTHON"); }); })
  : (name: string, fn: () => void) => describe.skip(`INCONCLUSIVE (no python holds mempalace; name LARES_PYTHON and LARES_TEST_MEMPALACE_TREE): ${name}`, fn);

describe("the install checks alone claim no memory", () => {
  test("every check holds and nobody read the store: INSTALLED, and the line says the store went unread", () => {
    expect(report().standing).toBe("installed");
    expect(standingLine(report())).toBe("installed, store unread (the node stands down, so nothing opened it)");
  });

  test("a folder that holds no store reads INSTALLED, EMPTY with no holder asked, and the folder stays bare", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wake-none-"));
    let asked = 0;
    const holds = await readStoreHolds({ storeDir: dir, wing: "wing_proj_one", ask: async () => { asked++; return {}; } });
    expect(asked).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
    expect(holds.opens).toBe(false);
    const read = withStore(report(), holds);
    expect(read.standing).toBe("installed, empty");
    expect(standingLine(read)).toBe(`installed, empty: no store rests at ${dir}; the wake opened none`);
  });

  test("a read the holder refuses leaves the word at INSTALLED and carries the refusal", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wake-refused-"));
    writeFileSync(join(dir, "chroma.sqlite3"), "");
    const holds = await readStoreHolds({ storeDir: dir, wing: "wing_proj_one", ask: async () => { throw new Error("daemon unreachable"); } });
    const read = withStore(report(), holds);
    expect(read.standing).toBe("installed");
    expect(standingLine(read)).toBe("installed, store unread (daemon unreachable)");
  });
});

describe("the wake's wing follows the session's folder", () => {
  test("the session folder the hook hands across names the wing, whatever folder the stand runs in", () => {
    const args = (options: Record<string, string>) => ({ options, flags: {}, positionals: [] }) as never;
    expect(wakeWing(args({ "session-cwd": "/home/kanaka/Proj-One" }))).toBe("wing_proj_one");
    expect(wakeWing(args({ "session-cwd": "/home/kanaka/Proj-One/" }))).toBe("wing_proj_one");
    expect(wakeWing(args({ "session-cwd": "C:\\Users\\kanaka\\Proj-One" }))).toBe("wing_proj_one");
    // No folder handed across: the stand's own folder answers, by the same law.
    expect(wakeWing(args({}))).toBe(wingFromDir(process.cwd()));
  });
});

suite("a real scratch store, read down the wake's road", () => {
  test("an empty store reads INSTALLED, EMPTY", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wake-empty-"));
    const store = open(dir);
    expect((await store.census()).total).toBe(0);            // the holder opened the folder: a store now rests there
    expect(existsSync(join(dir, "chroma.sqlite3"))).toBe(true);
    const holds = await readStoreHolds({ storeDir: dir, wing: "wing_proj_one", ask: askOf(store) });
    expect(holds).toMatchObject({ opens: true, drawers: 0, inWing: 0, storedModel: null });
    expect(typeof holds.runningModel).toBe("string");
    const read = withStore(report(), holds);
    expect(read.standing).toBe("installed, empty");
    expect(standingLine(read)).toBe(`installed, empty: the store at ${dir} opens and holds 0 drawers (0 in wing_proj_one); embedder stored none stamped, running ${holds.runningModel}`);
  }, TEST_TIMEOUT);

  test("a store filled from public text reads REMEMBERS with the right counts, and the container's own folder names an empty wing", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wake-full-"));
    const store = open(dir);
    const lines = kumulipoLines(12);
    const session = wingFromDir("/home/kanaka/Proj-One"), other = wingFromDir("/home/kanaka/elsewhere");
    // Three drawers land first under another project's wing, then nine under the session's, so the session's
    // drawers rest past the store's first entries.
    for (let i = 0; i < lines.length; i++) {
      const wing = i < 3 ? other : session;
      await store.put(`kumulipo-${i}`, lines[i]!, [Math.cos(i), Math.sin(i), i / 12], { wing, room: "conversations", lar_embedder_model: "minilm" });
    }
    const holds = await readStoreHolds({ storeDir: dir, wing: session, ask: askOf(store) });
    expect(holds).toMatchObject({ opens: true, drawers: 12, inWing: 9, storedModel: "minilm" });
    expect([...holds.recent!.map((d) => d.preview)].sort()).toEqual(lines.slice(7, 12).map((l) => l.replace(/\s+/g, " ").slice(0, 140)).sort());
    const read = withStore(report(), holds);
    expect(read.standing).toBe("remembers");
    const differ = holds.modelsAgree === false ? " (THEY DIFFER)" : "";
    expect(standingLine(read)).toBe(`remembers: 12 drawers in the store, 9 in wing_proj_one; embedder stored minilm, running ${holds.runningModel}${differ}`);

    // The wing the wake asked before: the container's working folder. The store remembers, and that wing holds nothing.
    const app = await readStoreHolds({ storeDir: dir, wing: wingFromDir("/app"), ask: askOf(store) });
    expect(app).toMatchObject({ opens: true, drawers: 12, inWing: 0 });
    expect(app.recent).toEqual([]);
  }, TEST_TIMEOUT);
});
