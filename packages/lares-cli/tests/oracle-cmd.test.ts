/**
 * `lares oracle cast` — the CLI skin of the `oracle-cast` verb: one cast, written by the vessel as one tiddler. The line
 * plans the verb's args (the container, the operator's coins, the caster, the time the CLI reads once at its edge),
 * prints the reading plainly by default and the verb's own answer under `json=true`, and its help says the oracle widens
 * attention and never decides. A sleeping vessel's cast reads the library realm's shelves: each shelf's index under its
 * scratch house (`$LAR_ROOT/realms/library/bags/library/…/oracles/<kind>/index.mem`) declares the method, and each reading
 * serves from the realm's git history at the commit its kind's index line pins (`shelves/oracles/<kind>/hexagram-NN.mem`).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeAll, describe, test, expect, vi } from "vitest";

const h = vi.hoisted(() => ({
  calls: [] as Array<{ verb: string; args: Record<string, unknown> }>,
  reply: {} as Record<string, unknown>,
  offline: false,
  fault: null as null | { code: string; message: string; requestId?: string },
}));
vi.mock("../src/verb-call.js", () => {
  class DaemonUnreachable extends Error {}
  return {
  DaemonUnreachable,
  verbFailure: (err: unknown) => h.fault ?? ({ code: "error", message: err instanceof Error ? err.message : String(err) }),
  runVerb: async (verb: string, args: Record<string, unknown>) => {
    h.calls.push({ verb, args });
    if (h.offline) throw new DaemonUnreachable();
    if (h.fault) throw new Error(h.fault.message);
    return { status: "done", requestId: "r", results: { summary: { ok: true, output: h.reply } } };
  },
}; });
vi.mock("../src/env.js", async (orig) => ({
  ...(await orig<typeof import("../src/env.js")>()),
  vesselDid: async () => "0x" + "ab".repeat(32),
}));

import { ORACLE_THROW_STANDS, castFromCoins, castRecord, castText } from "@lararium/mesh/oracle-cast";
import { cmdOracle, oraclePlan } from "../src/commands/oracle-cmd.js";
import { acquireIntoLibrary, larLibraryRoot, libraryBagHome, libraryShelfDir } from "@lararium/node";
import type { ParsedArgs } from "../src/parse-args.js";

const AT = "2026-11-20T23:15:02.123Z";
const argv = (positional: string[], options: Record<string, string> = {}, flags: Record<string, boolean> = {}): ParsedArgs =>
  ({ command: "oracle", positional, options, flags } as unknown as ParsedArgs);

async function run(args: ParsedArgs): Promise<{ exit: number; out: string; err: string }> {
  const out: string[] = []; const err: string[] = [];
  const so = vi.spyOn(process.stdout, "write").mockImplementation(((chunk: unknown) => { out.push(String(chunk)); return true; }) as never);
  const lo = vi.spyOn(console, "log").mockImplementation((...parts: unknown[]) => { out.push(parts.join(" ") + "\n"); });
  const le = vi.spyOn(console, "error").mockImplementation((...parts: unknown[]) => { err.push(parts.join(" ") + "\n"); });
  try { return { exit: await cmdOracle(args), out: out.join(""), err: err.join("") }; }
  finally { so.mockRestore(); lo.mockRestore(); le.mockRestore(); }
}

afterEach(() => { h.calls.length = 0; h.reply = {}; h.offline = false; h.fault = null; });

// ── THE SCRATCH REALM: each shelf's index and its sixty-four readings, laid as the library realm lays them ─────────────────
const SHELF_PREFIX = "lar:///ha.ka.ba/lares/library/oracles/";
function carrier(title: string, meta: readonly string[], body: string): string {
  return [
    "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>", "",
    `<<^ code=\`&#x0001;\` from=\`?\` to=\`${title}\`>>`, "<<^ code=`&#x0002;`>>", "",
    "```toml meta", ...meta, `title = "${title}"`, 'type = "text/memetic-wikitext+tiddlywiki"', "```", "",
    body, "", "<<^ code=`&#x0003;`>>", "", "<<^ code=`&#x0004;` to=`?`>>", "",
  ].join("\n");
}
beforeAll(() => {
  const realm = larLibraryRoot();
  mkdirSync(realm, { recursive: true });
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_"))), GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  for (const args of [["init", "-q", "-b", "main"], ["config", "--local", "user.name", "library"], ["config", "--local", "user.email", "library@realm.invalid"]]) {
    execFileSync("git", ["-C", realm, ...args], { env });
  }
  const incoming = mkdtempSync(join(tmpdir(), "oracle-shelf-in-"));
  for (const kind of ["doa", "e-jing"]) {
    const dir = join(libraryBagHome(), "ha.ka.ba/lares/library/oracles", kind);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.mem"), carrier(`${SHELF_PREFIX}${kind}/index`, ['method = "three-coins"'], `! The ${kind} fixture shelf`));
    for (let n = 1; n <= 64; n++) {
      const title = `${SHELF_PREFIX}${kind}/hexagram-${String(n).padStart(2, "0")}`;
      const file = join(incoming, `hexagram-${String(n).padStart(2, "0")}.mem`);
      writeFileSync(file, carrier(title,
        [`attribution = "the ${kind} fixture after Robert Shea"`, `caption = "${n}. Fixture"`, 'license = "Kopyleft fixture"'],
        `<<~ ahu slot=\`#/reading\`>>\n\n! ${n}. Fixture\n\nThe ${kind} fixture reading ${n}.\n\n<<~/ahu>>`));
      acquireIntoLibrary(file, { kind: `oracles/${kind}` });
    }
  }
});
// THE D6 SHELF: method `die`, six sides, one reading a face.
beforeAll(() => {
  const dir = join(libraryBagHome(), "ha.ka.ba/lares/library/oracles/d6");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.mem"), carrier(`${SHELF_PREFIX}d6/index`, ['method = "die"', "sides = 6"], "! The d6 fixture shelf"));
  const incoming = mkdtempSync(join(tmpdir(), "oracle-d6-in-"));
  for (let n = 1; n <= 6; n++) {
    const file = join(incoming, `face-${n}.mem`);
    writeFileSync(file, carrier(`${SHELF_PREFIX}d6/face-${n}`, [`caption = "face ${n}"`], `<<~ ahu slot=\`#/reading\`>>\n\nThe d6 fixture face ${n}.\n\n<<~/ahu>>`));
    acquireIntoLibrary(file, { kind: "oracles/d6" });
  }
});
const MINT = (): string => "n0";

describe("lares oracle cast", () => {

  test("a bare cast's plan names the container, the time the CLI read, and the nonce it minted at the word", () => {
    expect(oraclePlan(argv(["cast"], {}), AT, MINT)).toEqual({ verb: "oracle-cast", args: { recipe: "default", at: AT, caster: "operator", nonce: "n0" } });
  });

  test("a line that speaks recipe= throws nothing: it says the cast lands at home, and names the wiki it would never reach", () => {
    expect(() => oraclePlan(argv(["cast"], { recipe: "default", asking: "q" }), AT, MINT)).toThrow(/recipe-unspoken: .*your own wiki\. Nothing was thrown/);
    expect(() => oraclePlan(argv(["cast"], { recipe: "herm", asking: "q" }), AT, MINT)).toThrow(/your own wiki, never in herm/);
  });

  test("--coins rides as six line values, bottom first; --caster names who cast", () => {
    expect(oraclePlan(argv(["cast"], { coins: "7,8,9,6,7,7", caster: "h1" }), AT, MINT))
      .toEqual({ verb: "oracle-cast", args: { recipe: "default", at: AT, caster: "h1", nonce: "n0", coins: [7, 8, 9, 6, 7, 7] } });
  });

  test("--asking names the asking and mints no nonce, so the same words answer the same throw", () => {
    expect(oraclePlan(argv(["cast"], { asking: "which road?" }), AT, MINT))
      .toEqual({ verb: "oracle-cast", args: { recipe: "default", at: AT, caster: "operator", asking: "which road?" } });
  });


  test("an answered cast prints its read line and owes nothing; a replay names the uncertainty it kept", async () => {
    const cast = castFromCoins([8, 8, 9, 6, 8, 8], { caster: "operator", at: AT });
    h.reply = {
      band: "answered", replayed: true, decision: "exists", created: false, title: "t", cast: castRecord(cast), text: castText(cast), readings: [],
      uncertain: "the first words", slots: [{ slot: "#/figure" }],
      next: { read: "lares get title=t aperture=measure" },
      note: ORACLE_THROW_STANDS,
    };
    const r = await run(argv(["cast"], { asking: "which road?" }, { json: false }));
    expect(r.exit).toBe(0);
    expect(r.out).toContain("kept: the uncertainty of the first throw: the first words");
    expect(r.out).toContain("read: lares get title=t aperture=measure");
    expect(r.out).not.toContain("owed:");
    expect(r.out).not.toContain("append");
  });

  test("--fresh mints a nonce for the same words; --seed rides the person's words; the two never ride together", async () => {
    expect(oraclePlan(argv(["cast"], { asking: "which road?" }, { fresh: true }), AT, MINT).args)
      .toMatchObject({ asking: "which road?", nonce: "n0", fresh: true });
    expect(oraclePlan(argv(["cast"], { seed: "kahiko" }), AT, MINT).args)
      .toEqual({ recipe: "default", at: AT, caster: "operator", seed: "kahiko" });
    for (const [options, flags] of [[{ seed: "s" }, { fresh: true }], [{ seed: "s", coins: "777777" }, {}]] as const) {
      const r = await run(argv(["cast"], { ...options }, { ...flags, json: true }));
      expect(r.exit).toBe(2);
    }
    expect(h.calls).toEqual([]);
  });

  test("a seat's fresh throw answers asks: the line a person runs, and a non-zero exit", async () => {
    h.reply = { band: "asks", decision: "asks", asks: { who: "a person's hand", answer: "lares oracle cast asking=\"q\" fresh=true", why: "w" } };
    const r = await run(argv(["cast"], { asking: "q" }, { fresh: true, json: false }));
    expect(r.exit).toBe(5);
    expect(r.err).toContain("fresh=");
    const j = await run(argv(["cast"], { asking: "q" }, { fresh: true, json: true }));
    expect(JSON.parse(j.out)).toMatchObject({ ok: false, data: { band: "asks" }, error: { code: "asks-a-hand" } });
  });

  test("a lost answer reads owed, never failed: the asking's id and the read-back ride with it", async () => {
    h.fault = { code: "outcome-unknown", message: "stopped waiting", requestId: "r9" };
    const r = await run(argv(["cast"], { asking: "which road?" }, { json: true }));
    expect(r.exit).toBe(6);
    const out = JSON.parse(r.out);
    expect(out).toMatchObject({ ok: false, requestId: "r9", data: { band: "owed", asking: "which road?" }, error: { code: "outcome-unknown" } });
    expect(out.error.hint).toContain("same line");
    expect(out.error.hint).toContain("lares vessel request r9");
  });

  test("a replayed asking prints that its throw already stood", async () => {
    const cast = castFromCoins([8, 8, 9, 6, 8, 8], { caster: "operator", at: AT });
    h.reply = { band: "answered", replayed: true, decision: "exists", created: false, title: "t", cast: castRecord(cast), text: castText(cast), readings: [], note: ORACLE_THROW_STANDS };
    const r = await run(argv(["cast"], { asking: "which road?" }, { json: false }));
    expect(r.exit).toBe(0);
    expect(r.out).toContain("this asking already holds its throw");
  });

  test("coins that read wrong refuse before any vessel call", async () => {
    const r = await run(argv(["cast"], { coins: "7,8,9" }, { json: true }));
    expect(r.exit).not.toBe(0);
    expect(h.calls).toEqual([]);
  });

  test("the reading prints plainly by default: the cast and each reading the vessel answered", async () => {
    const cast = castFromCoins([8, 8, 9, 6, 8, 8], { caster: "operator", at: AT });
    h.reply = {
      decision: "put", created: true, title: castRecord(cast)["title"], cast: castRecord(cast), text: castText(cast), note: ORACLE_THROW_STANDS,
      readings: [
        { title: "lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-15", caption: "15. A Name", attribution: "DOA", license: "Kopyleft 2022", text: "! 15\n\nA reading." },
        { title: "lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-15", caption: "15. A Name", attribution: "E-Jing", license: "(K)opyLeft", text: "! 15\n\nA reading." },
        { title: "lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-16", absent: true },
      ],
    };
    const r = await run(argv(["cast"], { coins: "889688" }, { json: false }));
    expect(r.exit).toBe(0);
    expect(h.calls[0]!.verb).toBe("oracle-cast");
    expect(r.out).toContain("Hexagram 15");
    expect(r.out).toContain("15. A Name");
    expect(r.out.split("A reading.").length - 1, "one text two sources carry prints once").toBe(1);
    expect(r.out).toContain("DOA · Kopyleft 2022");
    expect(r.out).toContain("E-Jing · (K)opyLeft");
    expect(r.out).toContain("hexagram-16: this wiki holds no such reading");
    expect(r.out).toContain(String(castRecord(cast)["title"]));
    expect(r.out).toContain(ORACLE_THROW_STANDS);
  });

  test("json=true carries the verb's answer verbatim as data", async () => {
    h.reply = { decision: "put", created: true, title: "t", note: ORACLE_THROW_STANDS };
    const r = await run(argv(["cast"], {}, { json: true }));
    expect(JSON.parse(r.out)).toMatchObject({ ok: true, data: h.reply });
  });

  test("a sleeping vessel answers with both sources and the operator's changing lines", async () => {
    h.offline = true;
    const r = await run(argv(["cast"], { coins: "889688" }, { json: true }));
    expect(r.exit).toBe(0);
    const data = JSON.parse(r.out).data;
    const expected = castFromCoins([8, 8, 9, 6, 8, 8], { caster: "operator", at: data.cast.at });
    expect(data.offline).toBe(true);
    expect(data.cast).toEqual(castRecord(expected));
    expect(data.readings).toHaveLength(4);
    for (const reading of data.readings) {
      expect(reading.text).toContain("!");
      expect(reading.attribution).toBeTruthy();
      expect(reading.license).toBeTruthy();
    }
  });

  test("a sleeping vessel draws through the platform door and prints its readings", async () => {
    h.offline = true;
    const json = await run(argv(["cast"], {}, { json: true }));
    const data = JSON.parse(json.out).data;
    expect(data.cast.entropy).toBe("platform:crypto.getRandomValues");
    expect(data.cast.lines).toHaveLength(6);
    const plain = await run(argv(["cast"], { coins: "889688" }, { json: false }));
    expect(plain.exit).toBe(0);
    expect(plain.out).toContain("Robert Shea");
    expect(plain.out).toContain("Kopyleft");
    expect(plain.out).toContain("no record was saved");
  });

  test("a sleeping vessel keeps no asking: --asking refuses offline with its cure, and never draws silent coins", async () => {
    h.offline = true;
    const r = await run(argv(["cast"], { asking: "which road?" }, { json: true }));
    expect(r.exit).toBe(2);
    const out = JSON.parse(r.out);
    expect(out.error.message).toContain("lares vessel stand");
    expect(out.error.message).toContain("seed=");
  });

  test("a sleeping vessel honors --seed: the seed's coins, named by its digest", async () => {
    h.offline = true;
    const one = JSON.parse((await run(argv(["cast"], { seed: "a strong seed", asking: "q" }, { json: true }))).out).data;
    const two = JSON.parse((await run(argv(["cast"], { seed: "a strong seed" }, { json: true }))).out).data;
    expect(one.cast.entropy).toMatch(/^seed:sha256:[0-9a-f]{16}$/);
    expect(one.cast.lines).toEqual(two.cast.lines);
  });

  test("RED: --jing names the library shelf; the default shelf rides nothing, so every earlier plan keeps its bytes", () => {
    expect(oraclePlan(argv(["cast"], { asking: "which road?", jing: "oracle/doa/hexagram" }), AT, MINT).args)
      .toEqual({ recipe: "default", at: AT, caster: "operator", asking: "which road?", jing: "oracle/doa/hexagram" });
    expect(oraclePlan(argv(["cast"], { asking: "which road?", jing: "oracle/e-jing/hexagram" }), AT, MINT).args)
      .toEqual({ recipe: "default", at: AT, caster: "operator", asking: "which road?" });
  });

  test("RED: a sleeping vessel's readings serve from git at the pinned commit; CONTROL: a hand edit on every shelf projection changes no word", async () => {
    h.offline = true;
    for (let n = 1; n <= 64; n++) writeFileSync(join(libraryShelfDir("oracles/e-jing"), `hexagram-${String(n).padStart(2, "0")}.mem`), "a hand edit, no carrier at all", "utf8");
    const r = await run(argv(["cast"], { coins: "889688" }, { json: true }));
    expect(r.exit, r.err).toBe(0);
    for (const reading of JSON.parse(r.out).data.readings) {
      if (!String(reading.title).includes("/e-jing/")) continue;
      expect(reading.text).toMatch(/The e-jing fixture reading \d+\./);
    }
  });

  test("RED: a sleeping vessel reads the library realm's shelves: --jing oracle/doa/hexagram casts, an unknown kind refuses by name with the shelves that stand", async () => {
    h.offline = true;
    const doa = JSON.parse((await run(argv(["cast"], { coins: "889688", jing: "oracle/doa/hexagram" }, { json: true }))).out).data;
    expect(doa).toMatchObject({ offline: true, by: "doa", method: "three-coins" });
    const r = await run(argv(["cast"], { coins: "889688", jing: "oracle/tarot/celtic-cross" }, { json: true }));
    expect(r.exit).toBe(2);
    const message = String(JSON.parse(r.out).error.message);
    expect(message).toContain("oracle-shelf-unknown");
    expect(message).toContain("d6 (die) · doa (three-coins) · e-jing (three-coins)");
  });

  test("RED: a sleeping vessel throws a d6 through the platform door and serves the face's reading from git; typed coins never throw a die", async () => {
    h.offline = true;
    const r = await run(argv(["cast"], { jing: "oracle/die/d6" }, { json: true }));
    expect(r.exit, r.err).toBe(0);
    const data = JSON.parse(r.out).data;
    expect(data).toMatchObject({ offline: true, by: "d6", method: "die", cast: { method: "die", sides: 6, entropy: "platform:crypto.getRandomValues" } });
    expect(data.cast.face).toBeGreaterThanOrEqual(1);
    expect(data.readings).toEqual([expect.objectContaining({ title: `${SHELF_PREFIX}d6/face-${data.cast.face}`, text: expect.stringContaining(`The d6 fixture face ${data.cast.face}.`) })]);
    const coins = await run(argv(["cast"], { jing: "oracle/die/d6", coins: "889688" }, { json: true }));
    expect(coins.exit).toBe(2);
    expect(String(JSON.parse(coins.out).error.message)).toContain("oracle-cast-coins");
  });
});
