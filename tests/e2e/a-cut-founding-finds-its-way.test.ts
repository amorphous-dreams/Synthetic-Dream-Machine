/**
 * a-cut-founding-finds-its-way — FOUNDING DAY, STOPPED BY A HARD HAND.
 *
 * The terminal closes, the power goes, the disk fills. The person runs the same command again, as many times as it takes. They
 * end with one whole house, one set of keys, papers that open it, and every page of their folders in it. Each stop here kills the
 * real `lares found` process with SIGKILL as a named file comes to rest (`harness/cut-founding.mjs`); no `finally` runs.
 *
 *   CF1  one founding, stopped at each step that once left a house nobody could open, finishes under the same command
 *   CF2  a paper an earlier run printed and no key answers gets named on screen before its replacement prints
 *   CF3  the last papers printed open the house: the place's and the chair's stand committed, and the face card grew the face
 *   CF4  the house stands, and a pour killed partway pours whole on the next stand: each page reads back
 *
 * Staged-only (it kills what it starts).
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { coldKeyFromSeed, coldKeySeedFromCode } from "../../packages/lararium-mesh/src/cold-key-card.js";
import { placeNextDigest } from "../../packages/lararium-mesh/src/vessel-kel.js";
import { cliFor, openStaged, stagedTarget, stageDir, type CliResult } from "../harness/instance.js";
import { unlockTestCustody } from "../harness/test-door.js";

const CUT = pathToFileURL(join(import.meta.dirname, "..", "harness", "cut-founding.mjs")).href;
const NODE_OPTIONS = `--import=${CUT} ${process.env["NODE_OPTIONS"] ?? ""}`;

/** Where each run stops, in the order one founding reaches them: a file, which of its landings, and whether half its bytes landed. */
const STOPS: ReadonlyArray<{ readonly at: string; readonly file: string; readonly nth?: number; readonly half?: boolean }> = [
  { at: "the vessel's keys rest and its root does not",        file: "/s-slots\\.bin$" },
  { at: "the place's first name rests and its key does not",   file: "/\\.vessel-kel\\.json$" },
  { at: "the place rests and its seed witness does not",       file: "/social-bootstrap\\.json$" },
  { at: "the face's keys rest and nothing names the face",     file: "/fk-slots\\.bin$" },
  { at: "the chair's card reads back and no charter stands",   file: "/founding-roster\\.mem", half: true },
  { at: "the face's own record takes its group",               file: "/face-owner\\.bin$" },
  { at: "the face takes its group and its seed waits",         file: "/face-index\\.json$" },
  { at: "half the line that makes the face stand rests",       file: "/social-bootstrap\\.json", half: true },
];

interface Paper { readonly who: string; readonly code: string }
/** Each paper a run printed, in order. */
const papersOf = (out: string): Paper[] =>
  [...out.matchAll(/cold-key card · (.+?) ──[\s\S]*?\n((?:  (?:[0-9a-f]{4}-){5}[0-9a-f]{4}\n){3})/g)]
    .map((m) => ({ who: m[1]!, code: m[2]!.trim().replace(/\s+/g, "-") }));

/** The folders a person keeps: the face's own wiki, and one wiki of a shared realm. */
const LEAVES = [["", "faces/mara/wikis/daemon"], ["garden", "realms/garden/wikis/garden"]] as const;
const PAGES = 24;
const POURED = "ha.ka.ba/poured/p";
const page = (at: string, n: number): string => [
  "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>", "",
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`lar:///${at}\`>>`, "<<^ code=`&#x0002;`>>", "",
  "```toml meta", `title     = "lar:///${at}"`, 'type      = "text/memetic-wikitext+tiddlywiki"', `uri-path  = "${at}"`, "```", "",
  "<<~ ahu slot=`#/entry`>>", "", "! Entry", "", `Page ${n} says what it says.`, "", "<<~/ahu>>", "",
  "<<^ code=`&#x0003;`>>", "", "<<^ code=`&#x0004;` to=`?`>>", "",
].join("\n");

let root = "";
const runs: Array<{ readonly at: string; readonly run: CliResult; readonly papers: readonly Paper[] }> = [];
const read = (path: string): string => (existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : "");
const lastPaper = (who: string): string => runs.flatMap((r) => r.papers).filter((p) => p.who === who).at(-1)?.code ?? "";
const coldKeyOf = async (who: string) => coldKeyFromSeed(coldKeySeedFromCode(lastPaper(who)));

/** Run the one command a person runs, with the last face card they wrote down in hand, stopped where `stop` names. */
async function found(stop?: (typeof STOPS)[number]): Promise<CliResult> {
  const card = lastPaper("your face card");
  const run = await cliFor({
    LAR_ROOT: root, LAR_PORT: "1", LAR_GENESIS: join(root, "genesis"), NODE_OPTIONS, ...(card ? { LAR_CUT_CARD: card } : {}),
    ...(stop ? { LAR_CUT_AT: stop.file, LAR_CUT_NTH: String(stop.nth ?? 1), LAR_CUT_WHEN: stop.half ? "half" : "after" } : {}),
  })(["found", "hearth=true", "name=mara", "faces=robin", `root=${root}`, "skip-build=true"]);
  runs.push({ at: stop?.at ?? "the last run", run, papers: papersOf(run.stdout) });
  return run;
}

beforeAll(() => { root = mkdtempSync(join(stageDir(), "lares-cut-")); });
afterAll(() => { rmSync(root, { recursive: true, force: true }); });

describe.skipIf(!stagedTarget)("a founding stopped by a hard hand finds its way", () => {
  test("CF1: stopped at each step in turn, the same command finishes one whole house", async () => {
    for (const stop of STOPS) {
      const run = await found(stop);
      expect(run.code, `the run stops where ${stop.at}:\n${run.stderr.slice(-800)}`).toBe(-1);
    }
    const last = await found();
    expect(last.code, last.stderr.slice(-1500)).toBe(0);
    const index = JSON.parse(read("hearth/identity/face-index.json")) as { faces: Array<{ group: string | null; ask: string | null }> };
    expect(index.faces, "two faces stand, each under its own group, no founding left open").toHaveLength(2);
    for (const face of index.faces) expect(face).toMatchObject({ group: expect.stringMatching(/^[0-9a-f]{64}$/) as string, ask: null });
    expect(read("hearth/vessel/genesis-pin.json")).toContain("seedCid");
  }, 600_000);

  test("CF2: each paper that a later one replaces gets named before that one prints", () => {
    const seen = new Set<string>();
    let replaced = 0;
    for (const { at, run, papers } of runs) for (const { who, code } of papers) {
      if (seen.has(who)) {
        replaced++;
        const before = run.stdout.slice(0, run.stdout.indexOf(code.slice(0, 29)));
        expect(before.split("── cold-key card").at(-2), `where ${at}, ${who} prints again`).toMatch(/An earlier run began here\. If it gave you .*throw that one away/);
      }
      seen.add(who);
    }
    expect(replaced, "a place card, a face card and a chair card each printed twice").toBe(3);
  });

  test("CF3: the last papers printed open the house", async () => {
    expect(read("hearth/identity/.vessel-kel.json"), "the place card").toContain(placeNextDigest((await coldKeyOf("place")).verifyingKey));
    expect(read("hearth/nexus/founding-roster.mem"), "the chair card").toContain((await coldKeyOf("chair-h0")).digest);
    // The face card proved itself in CF1: once the root rests, each run asks for it back, and only the card that grew the root lands.
  });

  test("CF4: a pour killed partway pours whole on the next stand, and each page reads back", async () => {
    for (const [, dir] of LEAVES) for (let n = 0; n < PAGES; n++) {
      const file = join(root, dir, `${POURED}${n}.mem`);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, page(`${POURED}${n}`, n));
    }
    writeFileSync(join(root, "cut-now"), "");
    const cut = await openStaged({ root, locked: true, found: async () => {}, daemonEnv: { NODE_OPTIONS, LAR_CUT_AFTER: "cut-now", LAR_CUT_AT: `/${POURED}\\d+\\.mem$`, LAR_CUT_NTH: String(PAGES / 2) } });
    unlockTestCustody(root);   // the pour starts as the faces open; whether the door hears back before the kill proves nothing
    const partway = await cut.cli(["wear", "pour=true", "json=true"]);
    expect(partway.code, `the vessel dies while it pours: ${partway.stdout.slice(0, 400)}`).not.toBe(0);
    await cut.cutDaemon();
    rmSync(join(root, "cut-now"));

    const lar = await openStaged({ root, found: async () => {} });
    try {
      const poured = await lar.cli(["wear", "pour=true", "json=true"]);
      expect(poured.code, poured.stdout.slice(0, 1200)).toBe(0);
      for (const [wiki] of LEAVES) {
        const read = await lar.cli(["get", `title=lar://${wiki}/`, `filter=[prefix[lar:///${POURED}]]`, "fields=title,text", "all=true", "json=true"]);
        expect(new Set(read.stdout.match(/Page \d+ says/g)).size, `every page of ${wiki || "the face's own wiki"}`).toBe(PAGES);
      }
    } finally { await lar.stopDaemonOnly(); }
  }, 900_000);
});
