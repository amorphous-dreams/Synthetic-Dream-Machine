/**
 * `lares vessel census` — what a stop would drop, named item by item.
 *
 *   V1  a carrier whose reconcile failed prints one line; exit 3. A carrier the queue still owes a write (`pending`, its
 *       record at rest in the store) reads under `owed`, never as an item (V1h).
 *   V2  a clean vessel answers clean; exit 0, and the JSON names empty lists.
 *   V3  a line that cannot answer (no socket, a silent custody door, an island that refuses) exits 2 by name and
 *       never reads clean.
 *   V4  the shore census reads both islands' pages; an island that mounts no projection holds none.
 *   V7  a file a mirror's checkout never tracked reads by path, an owed commit: one line, exit 3,
 *       the JSON item names the path; both islands naming one path read it once, and a checkout git cannot read lands
 *       unanswered by its root.
 */
import { describe, test, expect, vi, afterEach } from "vitest";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { cmdCensus, readCensus, type CensusLines } from "../src/commands/census.js";
import { askShoreCensus, type ShoreCensus } from "../src/shore-core.js";
import type { ParsedArgs } from "../src/parse-args.js";
import type { SubmitResult } from "../src/verb-result.js";

const args = (json: boolean): ParsedArgs => ({ command: "vessel", positional: [], flags: { json } }) as unknown as ParsedArgs;
const lines = (over: Partial<CensusLines>): CensusLines => ({
  socketPresent: () => true,
  custody: async () => ({ op: "census", standing: "hearth" }),
  shore: async () => ({ carriers: [], unanswered: [] }),
  ...over,
});
afterEach(() => { vi.restoreAllMocks(); });

function capture(): { out: string[]; err: string[] } {
  const out: string[] = [], err: string[] = [];
  vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => { out.push(a.join(" ")); });
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => { err.push(a.join(" ")); });
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => { out.push(String(chunk)); return true; });
  return { out, err };
}

describe("the vessel census", () => {
  test.each(["verified checkout floor cid-new stands", "last verified checkout floor cid-last stands; checkout cut refused: torn carrier", "baked floor cid-baked stands; checkout cut refused: torn carrier"])("census carries and prints the standing floor: %s", async (floor) => {
    const c = capture();
    const reading = lines({ custody: async () => ({ op: "census", standing: "hearth", floor }) });
    expect(await readCensus(reading)).toMatchObject({ clean: true, floor });
    expect(await cmdCensus(args(false), reading)).toBe(0);
    expect(c.out.join("\n")).toContain(`census: floor — ${floor}`);
  });

  test("V1 — a failed carrier prints one line, and the census exits 3", async () => {
    const c = capture();
    const code = await cmdCensus(args(false), lines({
      shore: async () => ({ carriers: [{ state: "failed", uri: "lar:///ha.ka.ba/notes/pond", bagId: "notes", island: "wiki:works" }], unanswered: [] }),
    }));
    expect(code).toBe(3);
    expect(c.out).toEqual([
      "carrier  failed  lar:///ha.ka.ba/notes/pond  bag notes  island wiki:works",
    ]);
    expect(c.err.join("\n")).toMatch(/1 item\(s\) rest nowhere yet/);
  });

  test("V1h — a carrier the queue still owes a write reads owed, never an item: its record rests in the store, so the census reads clean and a stop proceeds", async () => {
    const pending = lines({ shore: async () => ({ carriers: [{ state: "pending", uri: "lar:///ha.ka.ba/notes/pond", bagId: "notes", island: "wiki:works" }], unanswered: [] }) });
    const reading = await readCensus(pending);
    expect([reading.clean, reading.items]).toEqual([true, []]);
    expect(reading.owed).toEqual([{ uri: "lar:///ha.ka.ba/notes/pond", bagId: "notes", island: "wiki:works" }]);
    const c = capture();
    expect(await cmdCensus(args(false), pending)).toBe(0);
    expect(c.err.join("\n")).toContain("census: owed  carrier lar:///ha.ka.ba/notes/pond  bag notes  island wiki:works");
    // CONTROL: a failed reconcile beside it still blocks.
    const failed = lines({ shore: async () => ({ carriers: [{ state: "failed", uri: "lar:///a/f", bagId: "b", island: "daemon" }, { state: "pending", uri: "lar:///a/p", bagId: "b", island: "daemon" }], unanswered: [] }) });
    const both = await readCensus(failed);
    expect(both.items.map((i) => (i.kind === "carrier" ? i.uri : null))).toEqual(["lar:///a/f"]);
    expect(both.owed?.map((o) => o.uri)).toEqual(["lar:///a/p"]);
    expect(await cmdCensus(args(false), failed)).toBe(3);
  });

  test("V6b — a file that keeps older words prints with why, turns nothing red, and the last line never calls the disk whole", async () => {
    const why = "the file at /pool/pond.tid keeps its older words: it did not open (EACCES)";
    const refused = lines({ shore: async () => ({ carriers: [{ state: "refused", uri: "lar:///a.b.c/pond", bagId: "notes", island: "daemon", why }], unanswered: [] }) });
    const c = capture();
    expect(await cmdCensus(args(false), refused)).toBe(0);
    expect(c.err.join("\n")).toContain(why);
    expect(c.err.join("\n")).not.toContain("the next boot writes it");
    expect(c.out).toEqual(["census: every save rests in the store, and the files named above keep older words"]);
  });

  test("V7 — a file the checkout never tracked prints by path, an owed commit, and the census exits 3", async () => {
    const c = capture();
    const PATH = "/lar/workspaces/sdm/wikis/lararium/ha.ka.ba/lares/docs/history/first-contact.mem";
    const owed = lines({ shore: async () => ({ carriers: [], untracked: [{ path: PATH, bagId: "lararium", island: "wiki:works" }], unanswered: [] }) });
    expect(await cmdCensus(args(false), owed)).toBe(3);
    expect(c.out).toEqual([`untracked  ${PATH}  bag lararium  island wiki:works  (an owed commit: commit it, or remove it by hand)`]);
    expect(c.err.join("\n")).toMatch(/1 item\(s\) rest nowhere yet/);
    c.out.length = 0;
    expect(await cmdCensus(args(true), owed)).toBe(3);
    expect(JSON.parse(c.out.join("")).data.census.items).toEqual([{ kind: "untracked", path: PATH, bagId: "lararium", island: "wiki:works" }]);
  });

  test("V2 — a clean vessel answers clean and exits 0; the JSON names empty lists", async () => {
    const c = capture();
    expect(await cmdCensus(args(false), lines({}))).toBe(0);
    expect(c.out).toEqual(["census: clean — every save rests, and no carrier's reconcile failed"]);
    c.out.length = 0;
    expect(await cmdCensus(args(true), lines({}))).toBe(0);
    expect(JSON.parse(c.out.join(""))).toEqual({ ok: true, data: { census: { clean: true, items: [], unanswered: [] } } });
  });

  test("G4 — a face standing locked under a held key reads unanswered by name: \"h2 stands locked; unlock it\", and the census exits 2", async () => {
    const c = capture();
    const reading = await readCensus(lines({ custody: async () => ({ op: "census", standing: "hearth", locked: false, facesLocked: [2] }) }));
    expect(reading.clean).toBe(false);
    expect(reading.unanswered).toEqual([{ part: "h2", why: "h2 stands locked; unlock it (`lares pulama light 2`), then down" }]);
    expect(await cmdCensus(args(false), lines({ custody: async () => ({ op: "census", standing: "hearth", locked: false, facesLocked: [2] }) }))).toBe(2);
    expect(c.err.join("\n")).toMatch(/h2 stands locked; unlock it/);
  });

  test("G5 — the lit set reads by name: h0 and h1 open, h2 shut; the open faces never read as unanswered", async () => {
    capture();
    const reading = await readCensus(lines({ custody: async () => ({ op: "census", standing: "hearth", locked: false, facesLit: [0, 1], facesLocked: [2] }) }));
    expect(reading.facesLit).toEqual([0, 1]);
    expect(reading.unanswered).toEqual([{ part: "h2", why: "h2 stands locked; unlock it (`lares pulama light 2`), then down" }]);
  });

  test("V6 census-names-none-worn: faces lit and none worn, the census says so and names the wear; CONTROL: a worn face names none", async () => {
    const c = capture();
    const unsettled: ShoreCensus = { carriers: [{ state: "failed", uri: "lar:///ha.ka.ba/notes/pond", bagId: "notes", island: "wiki:works" }], unanswered: [] };
    const noneWorn = lines({ custody: async () => ({ op: "census", standing: "hearth", locked: false, facesLit: [0, 1, 2] }), shore: async () => unsettled });
    expect((await readCensus(noneWorn)).worn).toBeNull();
    expect(await cmdCensus(args(false), noneWorn)).toBe(3);
    expect(c.err.join("\n")).toMatch(/^census: no face worn \(h0, h1, h2 stand open\): wear one \(`lares wear N`\), then down$/m);
    c.err.length = 0;
    const worn = lines({ custody: async () => ({ op: "census", standing: "hearth", locked: false, facesLit: [0, 1, 2], worn: 1 }), shore: async () => unsettled });
    expect((await readCensus(worn)).worn).toBe(1);
    expect(await cmdCensus(args(false), worn)).toBe(3);
    expect(c.err.join("\n")).not.toMatch(/no face worn/);
  });

  test("V3 — a line that cannot answer exits 2 by name and never reads clean", async () => {
    capture();
    const noSocket = await readCensus(lines({ socketPresent: () => false }));
    expect(noSocket.clean).toBe(false);
    expect(noSocket.unanswered[0]!.why).toMatch(/no vessel answers/);
    const silent = await readCensus(lines({ custody: async () => null }));
    expect(silent.clean).toBe(false);
    expect(silent.unanswered[0]).toMatchObject({ part: "the custody door" });
    const older = await readCensus(lines({ custody: async () => ({ op: "census", status: "error", errorMessage: "unknown frame" }) }));
    expect(older.clean).toBe(false);
    const island = await readCensus(lines({ shore: async () => { throw new Error("daemon unreachable"); } }));
    expect(island.unanswered).toEqual([{ part: "the disk projector", why: "daemon unreachable" }]);
    expect(await cmdCensus(args(false), lines({ custody: async () => null }))).toBe(2);
  });

  test("V5 — a locked hearth's census says unlock first, then down, in one line; never a bare 'could not answer'", async () => {
    const c = capture();
    const lockedLines = lines({
      custody: async () => ({ op: "census", standing: "hearth", locked: true }),
      shore: async () => ({ carriers: [], unanswered: [{ part: "the daemon island's disk projector", why: "vessel-locked: the vessel's key stays shut" }] }),
    });
    const reading = await readCensus(lockedLines);
    expect(reading.clean).toBe(false);
    expect(reading.unanswered).toEqual([{ part: "the vessel", why: "vessel locked: run `lares wear`, then down" }]);
    expect(await cmdCensus(args(false), lockedLines)).toBe(2);
    expect(c.err.join("\n")).toMatch(/^census: vessel locked: run `lares wear`, then down$/m);
    // CONTROL: an open key with a refusing island keeps naming that island.
    const open = await readCensus(lines({ custody: async () => ({ op: "census", standing: "hearth", locked: false }),
      shore: async () => ({ carriers: [], unanswered: [{ part: "the daemon island's disk projector", why: "shore-op-unknown" }] }) }));
    expect(open.unanswered.map((u) => u.part)).toEqual(["the daemon island's disk projector"]);
    // CONTROL: a herm never unlocks, so its census never names the unlock.
    const herm = await readCensus(lines({ custody: async () => ({ op: "census", standing: "herm", locked: true }) }));
    expect(herm.unanswered).toEqual([]);
  });
});

describe("the shore census", () => {
  const answer = (output: Record<string, unknown>, requestId = "r"): SubmitResult =>
    ({ status: "done", requestId, results: { [VERB_RESULT_KEY]: { ok: true, output } } }) as SubmitResult;

  test("V4 — both islands' pages read to the end; an island with no projection holds none", async () => {
    const seen: Array<{ name: string; after: unknown }> = [];
    const run = async (name: string, a: Record<string, unknown>): Promise<SubmitResult> => {
      if (name === "shore-islands") return answer({ islands: ["wiki:works", "daemon"] });
      const shoreArgs = name === "wiki-act" ? (a["args"] as Record<string, unknown>) : a;
      seen.push({ name, after: shoreArgs["after"] });
      if (name === "wiki-act") {
        return shoreArgs["after"] === undefined
          ? answer({ ok: true, op: "census", carriers: [{ state: "failed", uri: "lar:///a/one", bagId: "b" }], carrierCount: 2, drained: true, next: "c1",
            untracked: [{ path: "/lar/workspaces/sdm/wikis/lararium/ha.ka.ba/lares/docs/history/first-contact.mem", bagId: "lararium" }] })
          : answer({ ok: true, op: "census", carriers: [{ state: "pending", uri: "lar:///a/two", bagId: null }], carrierCount: 2, drained: true, next: null });
      }
      return answer({ ok: true, op: "census", carriers: [], carrierCount: 0, drained: true, next: null,
        untracked: [{ path: "/lar/workspaces/sdm/wikis/lararium/ha.ka.ba/lares/docs/history/first-contact.mem", bagId: "lararium" }],
        untrackedUnread: [{ root: "/lar/workspaces/sdm/bags/lararium", why: "git cannot run in this runtime" }] });
    };
    const census = await askShoreCensus("did:test", run);
    expect(census).toEqual({
      carriers: [
        { state: "failed", uri: "lar:///a/one", bagId: "b", island: "wiki:works" },
        { state: "pending", uri: "lar:///a/two", bagId: null, island: "wiki:works" },
      ],
      untracked: [{ path: "/lar/workspaces/sdm/wikis/lararium/ha.ka.ba/lares/docs/history/first-contact.mem", bagId: "lararium", island: "wiki:works" }],
      unanswered: [{ part: "the checkout under /lar/workspaces/sdm/bags/lararium", why: "git cannot run in this runtime" }],
    });
    expect(seen).toEqual([{ name: "wiki-act", after: undefined }, { name: "wiki-act", after: "c1" }, { name: "shore", after: undefined }]);
  });

  test("V4 CONTROL — an island that refuses, or answers no carrier array, lands unanswered", async () => {
    const run = async (name: string): Promise<SubmitResult> => name === "shore-islands" ? answer({ islands: ["wiki:works", "daemon"] }) : name === "wiki-act"
      ? answer({ ok: true, op: "list" })
      : answer({ ok: false, refusal: "shore-op-unknown", why: "no census here" });
    const census = await askShoreCensus("did:test", run);
    expect(census.carriers).toEqual([]);
    expect(census.unanswered.map((u) => u.part)).toEqual(["the works wiki's island's disk projector", "the daemon island's disk projector"]);
  });
  test("R9 — a face served by custody and dark here prints its cause and clearing line, and leaves a clean census clean", async () => {
    const c = capture();
    const NOTE = "h1 served by custody, dark here: its light refused (daemon-down); clear it with `lares pulama light 1` (it replays the lit set), or the next custody event";
    const code = await cmdCensus(args(false), lines({
      custody: async () => ({ op: "census", standing: "hearth", facesLit: [0, 1], worn: 0, facesDark: [{ face: 1, cause: "daemon-down", note: NOTE }] }),
    }));
    expect(code).toBe(0);
    expect(c.err).toContain(`census: ${NOTE}`);
    expect((await readCensus(lines({ custody: async () => ({ op: "census", standing: "hearth", facesLit: [0, 1], worn: 0, facesDark: [{ face: 1, cause: "daemon-down", note: NOTE }] }) }))).facesDark)
      .toEqual([{ face: 1, cause: "daemon-down", note: NOTE }]);
  });
});
