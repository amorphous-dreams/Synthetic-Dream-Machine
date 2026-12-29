/**
 * LEAD RUNS: this suite stands a staged daemon with two faces.
 * e2e/a-moved-page-keeps-both-words — A LEAVE WHOSE PAGE MOVED LANDS BESIDE IT, OVER A REAL STAGED DAEMON
 * (lar:///ha.ka.ba/memory/claude/project/fields-merge-drafts-stand-apart, lar:///ha.ka.ba/memory/forge/design/a-leave-breathes-as-a-change).
 *
 * The steward (h0) leaves a page at the engineer's daemon wiki naming the base it read (`base=`); the engineer moved the page since.
 * The leave lands at the heads the steward read (the base the engineer's put handed back), so it stands concurrent with the engineer's move:
 * Automerge keeps one value live and the house's own shard keeps the other as `Draft of '<page>' by <who>` (`draft.of`), which `[has[draft.of]]` finds.
 * No person's hand sits in this walk.
 *
 *   M1  both lit: the leave lands; both words stand (page plus draft); the filter finds the draft
 *   M2  the engineer locked: the leave rests owed with its base; the engineer lights; both words stand
 *
 * Every answer the walk reads prints as a `[walk]` line. SKIPS LOUDLY when the built CLI or vessel stands absent. Staged only.
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { openStaged, awaitRendezvous, foundStagedHearth, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";
import { wornKey } from "./writer-key.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_DIST = join(REPO_ROOT, "packages/lararium-node/dist/src/index.js");
const TEST_DOOR = join(REPO_ROOT, "tools/unlock-test-custody.mjs");
const PID = process.pid;

const gaps = [CLI_BIN, NODE_DIST].filter((p) => !existsSync(p)).map((p) => `built ${p} (pnpm build)`);
if (process.env["LAR_TARGET"] === "live") gaps.push("a STAGED target: this walk writes, and never writes to a live hearth");
if (gaps.length > 0) console.error(`a-moved-page-keeps-both-words: SKIPPED, missing ${gaps.join("; ")}`);

const T0 = Date.now();
const mark = (what: string): void => console.log(`[walk +${Math.round((Date.now() - T0) / 1000)}s] ${what}`);
/** A step that outlasts its bound names itself and fails the test: a hang reads as one named line within the bound, never a silent wait. */
const bound = async <T,>(what: string, pending: Promise<T>, ms: number): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const hung = new Promise<never>((_, reject) => { timer = setTimeout(() => { mark(`HUNG at ${what} past ${ms / 1000}s`); reject(new Error(`HUNG at ${what} past ${ms / 1000}s`)); }, ms); });
  try { const out = await Promise.race([pending, hung]); mark(`${what}: done`); return out; } finally { clearTimeout(timer); }
};
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();
const say = (what: string, r: CliResult): void => console.log(`[walk] ${what} (rc ${r.code}): ${said(r).split("\n").slice(0, 6).join(" | ")}`);

let lar: LarInstance;
let priorHome: string | undefined;
let door: { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
const wear = async (face: number): Promise<void> => {
  const a = await bound(`wear h${face}`, door.unlockTestCustody(lar.root, "unlock", face), 150_000);
  console.log(`[walk] the test door wears h${face}: ${JSON.stringify(a)}`);
  expect(a?.["wears"]).toBe(face);
};
const lock = async (face: number): Promise<void> => {
  const a = await bound(`lock h${face}`, door.unlockTestCustody(lar.root, "lock", face), 60_000);
  console.log(`[walk] the test door locks h${face}: ${JSON.stringify(a)}`);
};
const pageOf = (name: string) => `ha.ka.ba/probe/owed-${name}-${PID}`;
const read1 = (name: string) => bound(`get ${name}`, lar.cli(["get", `title=lar:///${pageOf(name)}`, "json=false"]), 90_000);

/** The base a put hands back: the heads the layer stood at once it landed (a write lands at the heads it read). */
const headsIn = (r: CliResult): string => { const m = /base: (heads:[\w,]+)/.exec(said(r)); if (!m) throw new Error(`no base in: ${said(r)}`); return m[1]!; };
const own = (name: string, words: string, create: boolean) => bound(`h1 puts ${name}`, lar.cli(["put", `title=lar:///${pageOf(name)}`, `text=${words}`, ...(create ? ["create=true"] : []), "json=false"]), 90_000);
const waiting = () => bound("filter drafts for the engineer", lar.cli(["get", "filter=[has[draft.of]]", "fields=title,text,modifier,draft.of,lar-conflict-fields,lar-conflict-live,lar-conflict-actor", "all=true", "json=false"]), 90_000);
const drafted = async (words: string): Promise<CliResult> => {
  let last = await waiting();
  for (let tries = 0; tries < 40 && !said(last).includes(words); tries++) { await new Promise<void>((resume) => setTimeout(resume, 500)); last = await waiting(); }
  return last;
};
const leaveStale = (name: string, words: string, base: string) => bound(`put for engineer (${name}, stale base)`, lar.cli(["put", `title=engineer:lar:///${pageOf(name)}`, `text=${words}`, `base=${base}`, "json=false"]), 90_000);

describe.skipIf(gaps.length > 0)("★ a leave whose page moved lands beside it ★", () => {
  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-moved-page-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "moved-page", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "steward", ["engineer"]); } });
    if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon reached live but bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
    // THE HOUSE GREW FROM THIS CHECKOUT'S SEED: an exported LAR_GENESIS wins over the staged one, and the walk would read another build.
    const seed = JSON.parse(readFileSync(join(root, "hearth", "vessel", "genesis-pin.json"), "utf8")) as { dir: string; seedCid: string };
    console.log(`[walk] SEED: ${seed.seedCid} at ${seed.dir} (scratch root ${root})`);
    expect(seed.dir, "the seed lies under the scratch root").toBe(join(root, "genesis"));
    const p = await lar.cli(["persona", "new", "1", "name=engineer", "json=true"]);
    if (p.code !== 0) throw new Error(`persona 1 failed (${p.code})\n${p.stdout.slice(-400)}\n${p.stderr.slice(-800)}`);
    door = await import(TEST_DOOR) as typeof door;
  });

  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome;
  });

  test("M1: both lit, the engineer moved the page after the steward read it: the leave lands as a draft, the page keeps the engineer's words, one filter finds the draft", async () => {
    await wear(0); await wear(1);
    const first = await own("m1", `the page as the steward read it ${PID}`, true);
    say("h1 creates the page", first);
    const read = headsIn(first);
    const moved = `the engineer moved the page ${PID}`;
    say("h1 moves the page", await own("m1", moved, false));
    await wear(0);
    const key = await wornKey((args) => lar.cli(args));
    const words = `the steward's words on a moved page ${PID}`;
    const put = await leaveStale("m1", words, read);
    say("h0 leaves with the stale base", put);
    expect(put.code, said(put)).toBe(0);
    expect(said(put), "a moved page never refuses a leave").not.toMatch(/conflict|refused/);
    await wear(1);
    const found = await drafted("Draft of");
    say("h1 filters the drafts", found);
    const page = await read1("m1");
    say("h1 reads the page", page);
    // THE HOUSE'S OWN SHARD: the leave landed at the heads the steward read, so it stands concurrent with the engineer's move; Automerge keeps one
    // value live by its own deterministic order and the other stands as `Draft of '<page>' by <who>` with `draft.of` set (`has[draft.of]` finds it).
    expect(said(found), "a draft stands beside the page").toContain("draft.of=lar:///" + pageOf("m1"));
    expect(said(found)).toContain("lar-conflict-fields=text");
    const both = said(found) + said(page);
    expect(both, "the leaver's words stand").toContain(words);
    expect(both, "the engineer's newer words stand").toContain(moved);
    expect(both, "the leaver's key stands with its words").toContain(key);
    await wear(0);
  });

  test("M2: the engineer locked, the leave rests owed with its stale base; the engineer lights; the draft stands and the page keeps its words", async () => {
    await wear(0); await wear(1);
    const first = await own("m2", `read by the steward ${PID}`, true);
    const read = headsIn(first);
    const moved = `moved before the engineer locked ${PID}`;
    await own("m2", moved, false);
    await wear(0);
    await lock(1);
    const words = `the steward's words, owed ${PID}`;
    const put = await leaveStale("m2", words, read);
    say("h0 leaves for the locked engineer", put);
    expect(said(put)).toMatch(/owed/);
    await wear(1);
    const found = await drafted("Draft of");
    say("h1 filters the drafts", found);
    const page = await read1("m2");
    say("h1 reads the page", page);
    expect(said(found), "a draft stands beside the page").toContain("draft.of=lar:///" + pageOf("m2"));
    const both = said(found) + said(page);
    expect(both, "the leaver's words stand").toContain(words);
    expect(both, "the engineer's words stand").toContain(moved);
    await wear(0);
  });

  test("M3: one visiting hand saves twice over one page, the second from an older base: the page's own wiki holds the draft, and the visitor hears of it", async () => {
    await wear(0); await wear(1);
    const read = headsIn(await own("m3", `the page as it stood ${PID}`, true));
    await wear(0);
    const words = [`the visitor's first save ${PID}`, `the visitor's second save ${PID}`];
    say("h0 saves over the page", await leaveStale("m3", words[0]!, read));
    const second = await leaveStale("m3", words[1]!, read);
    say("h0 saves again from the older base", second);
    const visited = await bound("the visitor reads the page", lar.cli(["get", `title=engineer:lar:///${pageOf("m3")}`, "json=false"]), 90_000);
    say("h0 reads the page", visited);
    const asked = await bound("the visitor filters drafts", lar.cli(["get", "title=engineer:lar:///", "filter=[has[draft.of]]", "fields=title,text", "all=true", "json=false"]), 90_000);
    say("h0 filters the engineer's drafts", asked);
    expect(said(asked), "the visit names the layers it never opened").toMatch(/unsearched: .*temp/);
    const names = /"(Draft of [^"]+)"/.exec(said(second))?.[1];
    expect(names, `the save names the draft: ${said(second)}`).toBeDefined();
    expect(said(second)).toMatch(/(your text reads live, and steward's|steward's text reads live, and yours) rests whole as the draft .*whoever reads that layer may open it/);
    const way = /lares get (title=engineer:lar:\S+)((?: \S+=\S+)*) at=(heads:[\w,]+)/.exec(said(second).replaceAll('"', ""));
    if (way !== null) {
      const met = await bound("the visitor follows the read the save named", lar.cli(["get", way[1]!, ...way[2]!.trim().split(" ").filter(Boolean), `at=${way[3]!}`, "json=false"]), 90_000);
      say("h0 reads the words it met", met);
      expect(said(met), "the visitor reads the first save's words").toContain(words[0]!);
    }
    await wear(1);
    const found = await drafted(pageOf("m3"));
    say("h1 filters the drafts", found);
    const page = await read1("m3");
    for (const said1 of words) expect(said(found) + said(page), "both saves stand").toContain(said1);
    expect(said(found), "the owner finds the draft under the title the save named").toContain(names!);
    // THE OWNER'S OWN WORDS CROSSED: the owner writes, the visitor saves from the older base, and the owner's next calls print whole.
    const stood = headsIn(await own("m3-owner", `as the visitor read it ${PID}`, true));
    await own("m3-owner", `the owner's newer words ${PID}`, false);
    await wear(0);
    const late = await leaveStale("m3-owner", `the visitor's late words ${PID}`, stood);
    console.log(`[walk] LATE SAVE HEARS: ${said(late)}`);
    expect(said(late)).toMatch(/rests whole as the draft .*whoever reads that layer may open it/);
    await wear(1);
    const elsewhere = await bound("the owner's next call, another page", lar.cli(["get", `title=lar:///${pageOf("m3")}`, "json=false"]), 90_000);
    console.log(`[walk] OWNER HEARS, ANOTHER PAGE: ${said(elsewhere)}`);
    console.log(`[walk] OWNER HEARS, THE PAGE: ${said(await read1("m3-owner"))}`);
    console.log(`[walk] OWNER HEARS, A PUT: ${said(await own("m3-next", `the owner goes on ${PID}`, true))}`);
    // THE OWNER HEARS ONCE where their words stepped down, and nothing where they still read live or the saver wrote the words that left.
    const stepped = /your text reads live/.test(said(late));
    // The inbox also holds a msg for each earlier page a save covered, so this reads only the notes that name this page.
    const inbox = async (): Promise<string[]> => {
      const all = await bound("the owner reads the inbox", lar.cli(["msg", "stream=engineer", "mu=?0", "json=true"]), 90_000);
      const { inbox: entries } = (JSON.parse(all.stdout) as { data: { inbox: { note: string }[] } }).data;
      return entries.map((entry) => entry.note).filter((note) => note.startsWith(`lar:///${pageOf("m3-owner")}: saved over by steward`));
    };
    let heard = await inbox();
    for (let tries = 0; stepped && tries < 40 && heard.length === 0; tries++) { await new Promise<void>((resume) => setTimeout(resume, 500)); heard = await inbox(); }
    console.log(`[walk] OWNER'S INBOX (stepped ${stepped}): ${heard.join(" | ")}`);
    expect(heard, "one msg for the one save that covered the owner's words").toHaveLength(stepped ? 1 : 0);
    // ONE STEP REACHES THE OWNER'S WORDS: the call runs as the msg prints it, its words split by a real shell, and nothing added.
    if (stepped) {
      const line = /lares get title=(?:"[^"\n]*"|[^\s;]+)/.exec(heard[0]!)?.[0];
      expect(line, "the msg prints a call that opens the draft").toBeDefined();
      console.log(`[walk] OWNER RUNS, AS PRINTED: ${line}`);
      const argv = execFileSync("sh", ["-c", `lares() { printf '%s\\0' "$@"; }; ${line}`], { encoding: "utf8" }).split("\0").slice(0, -1);
      const opened = await bound("the owner runs the printed call", lar.cli(argv), 90_000);
      console.log(`[walk] OWNER READS (rc ${opened.code}): ${said(opened)}`);
      expect(said(opened), "one step reaches the owner's own words").toContain(`the owner's newer words ${PID}`);
    }
    await wear(0);
  });
});
