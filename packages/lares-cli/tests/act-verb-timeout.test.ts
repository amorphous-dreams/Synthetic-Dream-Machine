/**
 * A SOCKET THAT GOES IS NOT A VERDICT ON THE ACT, AND NEVER AN ABSENT DAEMON.
 *
 * The residency act door's call holds until the vessel answers; only a socket that goes after the line left ends it, and
 * that reads "outcome unknown" (`OutcomeUnknown`), names the request id, and reads ONE receipt through `queryReceipt`, a
 * dedicated read that dispatches nothing. A genuinely absent daemon keeps `daemon-unreachable` and its standing hint; no
 * clock names a verdict on the act (`verb-timeout` never returns).
 */
import { describe, test, expect, vi, afterEach } from "vitest";
import { readFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const wire = vi.hoisted(() => ({ requestId: "", receiptId: "", root: "" }));
vi.mock("../src/verb-call.js", async (orig) => ({
  ...(await orig<typeof import("../src/verb-call.js")>()),
  runVerb: async (verb: string, _args: unknown, _did: string, opts: { requestId: string }) => {
    wire.requestId = opts.requestId;
    const { OutcomeUnknown } = await import("../src/local-connector.js");
    throw new OutcomeUnknown(verb, opts.requestId);
  },
}));
vi.mock("../src/local-connector.js", async (orig) => ({
  ...(await orig<typeof import("../src/local-connector.js")>()),
  queryReceipt: async (requestId: string) => {
    wire.receiptId = requestId;
    return { requestId, state: "unknown" };
  },
}));
vi.mock("../src/env.js", async (orig) => ({
  ...(await orig<typeof import("../src/env.js")>()),
  vesselDid: async () => "did:key:ztest",
  larRoot: () => wire.root,
  larBagsDir: () => join(wire.root, "bags"),
  larWikisDir: () => join(wire.root, "wikis"),
}));
import { cmdAct } from "../src/commands/act.js";
import type { ParsedArgs } from "../src/parse-args.js";

const SRC = (f: string): string => readFileSync(join(import.meta.dirname, "..", "src", f), "utf8");

afterEach(() => { vi.restoreAllMocks(); });

describe("what the residency act door says when its own local wait ends", () => {
  test("★ an outcome-unknown wait carries its own code — never `daemon-unreachable` ★", () => {
    const src = SRC("commands/act.ts");
    // BOTH runVerb catches must branch — `act` holds two (the derived-budget LOAD and REPACK). Each
    // arm's genuinely-still-unknown branch carries ITS OWN `outcome-unknown` emit; count instead of
    // windowing, so neither arm's growth silently escapes this proof.
    const arms = src.match(/code: "outcome-unknown"/g) ?? [];
    expect(arms.length, "an act catch still names every fault `daemon-unreachable`").toBe(2);
    // M3′: an ABANDONED read-back (H1 fix item 6) now carries its OWN code — `request-abandoned` —
    // never `outcome-unknown` (this vessel has already settled "did it run"; the answer is no, and it
    // never will under this id, which is a sharper answer than "outcome unknown").
    const abandoned = src.match(/code: "request-abandoned"/g) ?? [];
    expect(abandoned.length, "the abandoned read-back lost its own code").toBe(2);
  });

  test.each(["CLEAR", "REPACK"])("%s reports an unknown outcome with its receipt read-back", async (verb) => {
    const root = mkdtempSync(join(tmpdir(), "lares-outcome-"));
    wire.root = root;
    wire.requestId = "";
    wire.receiptId = "";
    try {
      const dir = join(root, "bags", "sdm", "ha.ka.ba", "packs");
      mkdirSync(dir, { recursive: true });
      const source = join(dir, "bundle.json");
      writeFileSync(source, "[]");
      const options = verb === "REPACK" ? { source, from: "lar:///sdm" } : { bag: "lar:///ha.ka.ba/wikis/daemon/working" };
      const output: string[] = [];
      vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => { output.push(String(chunk)); return true; });
      const code = await cmdAct({ command: "act", positional: [verb], options, flags: { json: true, yes: true } } as ParsedArgs);
      const payload = JSON.parse(output.join(""));
      expect(code).not.toBe(0);
      expect(payload.error.code).toBe("outcome-unknown");
      expect(payload.requestId).toBe(wire.requestId);
      expect(wire.receiptId).toBe(wire.requestId);
      expect(payload.error.hint).toContain("lares vessel request " + wire.requestId);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("★ both arms branch on OutcomeUnknown, never a message-sniffing regex ★", () => {
    const src = SRC("commands/act.ts");
    const arms = src.match(/err instanceof OutcomeUnknown/g) ?? [];
    expect(arms.length, "an act catch stopped checking the error's TYPE").toBe(2);
  });

  test("★ each read-back READS the same request id, through queryReceipt, never a second runVerb dispatch ★ (H1)", () => {
    // P2.5 iter 2, H1 (gp25-episkopos1): the OLD shape re-submitted through `runVerb` a second time,
    // trusting the dispatcher's outcome dedup to make the re-issue safe — but an id this vessel had
    // already dropped as ABANDONED (the caller gave up before commit) carried no outcome to dedup
    // against, so the "read-back" ran the act a SECOND time under the same id. `queryReceipt` rides a
    // dedicated `{op:"receipt"}` line the vessel can only answer, never dispatch from.
    const src = SRC("commands/act.ts");
    const arms = src.match(/await queryReceipt\(/g) ?? [];
    expect(arms.length, "both the LOAD and REPACK read-backs must call queryReceipt, not runVerb").toBe(2);
    // Exactly TWO `runVerb(submitName, submitArgs, did, …)` calls may stand in the whole file — the
    // ORIGINAL LOAD dispatch and the ORIGINAL REPACK dispatch. A THIRD or FOURTH would be a read-back
    // that regressed back to a second dispatch under the retired shape.
    const dispatches = src.match(/runVerb\(submitName, submitArgs, did,/g) ?? [];
    expect(dispatches.length, "a read-back regressed to a second runVerb dispatch under the retired shape").toBe(2);
  });

  test("CONTROL — a genuinely unreachable daemon KEEPS its code and its standing hint", () => {
    // M3′: both else-arms now route through the SHARED `verbFailure` mapper (verb-call.ts) rather than
    // hand-rolling `daemon-unreachable` + its hint inline — the same fault-by-TYPE discipline this
    // file's other arms already use for OutcomeUnknown. `verbFailure` itself still answers
    // `daemon-unreachable` + "vessel stand --foreground" for a genuine `DaemonUnreachable` (proved live
    // in verb-call.test.ts); this proof only needs act.ts to still DELEGATE to it, twice (REPACK + LOAD).
    const src = SRC("commands/act.ts");
    const delegations = src.match(/const f = verbFailure\(err\)/g) ?? [];
    expect(delegations.length, "both else-arms must delegate to the shared verbFailure mapper").toBe(2);
    const render = SRC("render.ts");
    expect(render, "the mapper's own daemon-unreachable code must stay ranked").toMatch(/"daemon-unreachable"/);
  });

  test("CONTROL — `outcome-unknown` reads as a routable exit class (falls to the generic failure code, never `ok`)", () => {
    // render.ts is not this builder's file (P2.5 S1 owns act.ts and local-connector.ts, not the shared
    // exit-code table); an unranked code falls to EXIT_FOR's generic bucket rather than 0/success, which
    // is still a distinct, non-zero failure exit. A dedicated rank (alongside `verb-timeout`'s old 4) is
    // owed to whoever owns render.ts — see this builder's handback.
    const render = SRC("render.ts");
    if (/"outcome-unknown":/.test(render)) {
      expect(render).toMatch(/"outcome-unknown":\s*[1-9]/); // ranked, and not success
    } else {
      expect(render, "render.ts's exitFor fallback must still be non-zero").toMatch(/EXIT_FOR\[code\] \?\? 1/);
    }
  });
});
