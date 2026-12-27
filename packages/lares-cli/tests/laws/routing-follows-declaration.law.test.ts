/**
 * L8 · Routing follows the declared destination: every act and verb reaches the destination its
 * declaration names (the daemon, the local process, a wiki island), and the command x destination
 * matrix holds whole.
 *
 * Three matrices, each read from a live declaration:
 *   - `act`: every ACTION verb (mesh's ACTION_VERBS) x every destination shape -> daemon verb or wiki-act
 *   - `meme project`: every PROJECT_TARGETS entry x source shape -> local or daemon seat (projectPlan)
 *   - `put|delete|get|rename` (the call door): every verb word -> the one daemon verb `call`, its params riding whole (the VM
 *     routes each to its carrier; the family listing rides `get meme=true`), container riding along
 *
 * `act` mocks only the wire (`runVerb`) and records which verb the command submits: the destination
 * the routing decision chose, with the routing code itself running real. Every routed act also
 * carries its title and bags unchanged, inside the wiki-act envelope or bare, so a right reach with
 * a wrong destination reads red.
 *
 * Law: lar:///ha.ka.ba/lares/docs/pono/cli-test-laws#/the-laws
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const calls = vi.hoisted(() => [] as Array<{ verb: string; args: Record<string, unknown> }>);
vi.mock("../../src/verb-call.js", async (orig) => ({
  ...(await orig<typeof import("../../src/verb-call.js")>()),
  runVerb: async (verb: string, args: Record<string, unknown>) => {
    calls.push({ verb, args });
    return { status: "done", requestId: "r", results: { summary: { ok: true, output: {} } } };
  },
}));
vi.mock("../../src/env.js", async (orig) => ({
  ...(await orig<typeof import("../../src/env.js")>()),
  vesselDid: async () => "0x" + "ab".repeat(32),
}));

import { ACTION_VERBS } from "@lararium/mesh/residency-actions";
import { cmdAct } from "../../src/commands/act.js";
import { projectPlan, PROJECT_TARGETS } from "../../src/commands/meme.js";
import { callPlan, type CallSources } from "../../src/commands/call.js";
import { parseArgs, type ParsedArgs } from "../../src/parse-args.js";

const ROOT = "lar:///ha.ka.ba";
const CANON = `${ROOT}/bags/witness`;
const OTHER_CANON = `${ROOT}/bags/other`;
const SLOT_NAMES = ["temp", "draft", "personal", "working"] as const;
const witnessSlot = (n: string) => `${ROOT}/wikis/witness/${n}`;
const daemonSlot = (n: string) => `${ROOT}/wikis/daemon/${n}`;

type Dest = "daemon" | "wiki";
const WIKI = "wiki-act";

/** Verbs the matrix drives: the act door answers INGEST and REPACK by their own doors. */
const DRIVEN = ACTION_VERBS.filter((v) => v !== "INGEST");

/**
 * The declared matrix: where a verb lands when its DESTINATION bag names a slot of a witness wiki.
 * A slot's own address names its wiki for every verb; the act's address (`lar://<wiki>/…`, the runner's `wiki` option) names it otherwise.
 */
const SLOT_DESTINATION: Record<string, Dest> = {
  ADD: "wiki", COPY: "wiki", MOVE: "wiki", LOAD: "wiki", CLEAR: "wiki", DROP: "wiki", CREATE: "wiki",
};

/** The argv a verb takes with `bag` as its destination (its `--to`, or its `--bag`). */
function actOn(verb: string, bag: string, extra: { from?: string; inWiki?: string } = {}): ParsedArgs {
  const options: Record<string, string> = {};
  if (verb === "ADD" || verb === "COPY" || verb === "MOVE") {
    options["title"] = "lar:///witness/book/title"; options["from"] = extra.from ?? CANON; options["to"] = bag;
  } else if (verb === "LOAD") {
    options["source-uri"] = "https://example.invalid/book"; options["to"] = bag;
  } else options["bag"] = bag;
  if (extra.inWiki) options["wiki"] = extra.inWiki;
  return { command: "act", positional: [verb], options, flags: { json: true, yes: true } } as unknown as ParsedArgs;
}

/** The bag fields an act's argv names, as its submitted args must carry them. */
function carriage(verb: string, argv: ParsedArgs): Record<string, unknown> {
  const o = argv.options;
  if (verb === "ADD" || verb === "COPY" || verb === "MOVE") return { title: o["title"], "from-bag": o["from"], "to-bag": o["to"] };
  if (verb === "LOAD") return { "source-uri": o["source-uri"], "to-bag": o["to"] };
  return { bag: o["bag"] };
}

/** The verb an act submits, and the args it carries: inside the wiki-act envelope, or bare. */
function submitted(c: { verb: string; args: Record<string, unknown> }): { verb: string; args: Record<string, unknown> } {
  return c.verb === WIKI ? { verb: String(c.args["verb"]), args: c.args["args"] as Record<string, unknown> } : c;
}

async function route(argv: ParsedArgs): Promise<{ verb: string; wiki: unknown; inner: unknown }> {
  calls.length = 0;
  await cmdAct(argv);
  expect(calls, "one submission per act").toHaveLength(1);
  const c = calls[0]!;
  const sent = submitted(c);
  expect(sent.verb, "the act's own verb rides").toBe(argv.positional[0]);
  expect(sent.args, "the act carries its title and bags unchanged").toMatchObject(carriage(sent.verb, argv));
  return { verb: c.verb, wiki: c.args["wiki"], inner: c.args["verb"] };
}

beforeEach(() => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { calls.length = 0; vi.restoreAllMocks(); });

describe("L8 · act: the destination bag decides the reach, for every ACTION verb", () => {
  test("the matrix covers every driven ACTION verb the live table names", () => {
    expect(Object.keys(SLOT_DESTINATION).sort()).toEqual([...DRIVEN].sort());
  });

  for (const verb of DRIVEN) {
    for (const slot of SLOT_NAMES) {
      test(`${verb} -> a witness ${slot} slot reaches ${SLOT_DESTINATION[verb]}`, async () => {
        const r = await route(actOn(verb, witnessSlot(slot)));
        if (SLOT_DESTINATION[verb] === "wiki") {
          expect(r).toEqual({ verb: WIKI, wiki: "witness", inner: verb });
        } else {
          expect(r.verb).toBe(verb);
          expect(r.wiki).toBeUndefined();
        }
      });
      test(`${verb} -> a daemon ${slot} slot keeps the daemon's reach`, async () => {
        const r = await route(actOn(verb, daemonSlot(slot)));
        expect(r.verb).toBe(verb);
      });
    }
    if (verb === "CLEAR" || verb === "DROP") {
      test(`${verb} -> a canon bag under a blank address refuses and names the line to type`, async () => {
        calls.length = 0;
        expect(await cmdAct(actOn(verb, CANON))).not.toBe(0);
        expect(calls, "nothing submits").toHaveLength(0);
        expect(vi.mocked(process.stdout.write).mock.calls.map((c) => String(c[0])).join("")).toMatch(/wiki-unnamed[\s\S]*lar:\/\/<wiki>\/carriage\.bag\./);
      });
    } else {
      test(`${verb} -> a canon bag reaches the daemon`, async () => {
        expect((await route(actOn(verb, CANON))).verb).toBe(verb);
      });
    }
    test(`${verb} by an address that names a wiki wraps for that wiki`, async () => {
      const r = await route(actOn(verb, CANON, { inWiki: "garden" }));
      expect(r).toEqual({ verb: WIKI, wiki: "garden", inner: verb });
    });
    test(`${verb} by an address that names the daemon wiki keeps the daemon's reach`, async () => {
      const r = await route(actOn(verb, CANON, { inWiki: "default" }));
      expect(r.verb).toBe(verb);
      expect(r.wiki).toBeUndefined();
    });
  }

  test("MOVE from a witness slot reaches that wiki whatever the destination; from a daemon slot reaches the daemon", async () => {
    for (const to of [CANON, OTHER_CANON]) {
      for (const slot of SLOT_NAMES) {
        expect(await route(actOn("MOVE", to, { from: witnessSlot(slot) }))).toEqual({ verb: WIKI, wiki: "witness", inner: "MOVE" });
        expect((await route(actOn("MOVE", to, { from: daemonSlot(slot) }))).verb).toBe("MOVE");
      }
    }
  });

  test("seed: a canon-to-canon MOVE between two bags keeps the daemon's reach", async () => {
    expect((await route(actOn("MOVE", OTHER_CANON, { from: CANON }))).verb).toBe("MOVE");
  });

  test("an address and a slot that name two wikis refuse naming both, and nothing submits", async () => {
    for (const verb of DRIVEN) {
      for (const slot of SLOT_NAMES) {
        calls.length = 0;
        vi.mocked(process.stdout.write).mockClear();
        expect(await cmdAct(actOn(verb, witnessSlot(slot), { inWiki: "garden" }))).not.toBe(0);
        expect(calls).toHaveLength(0);
        expect(vi.mocked(process.stdout.write).mock.calls.map((c) => String(c[0])).join("")).toMatch(/address-wikis-crossed[\s\S]*garden[\s\S]*witness/);
        expect(await route(actOn(verb, witnessSlot(slot), { inWiki: "witness" }))).toEqual({ verb: WIKI, wiki: "witness", inner: verb });
      }
    }
  });

  test("seed: a source slot beside a COPY or ADD never moves the reach (only MOVE reads its source)", async () => {
    for (const verb of ["COPY", "ADD"]) {
      expect((await route(actOn(verb, CANON, { from: witnessSlot("working") }))).verb).toBe(verb);
    }
  });

  test("CONTROL: the recorder tells the two destinations apart", async () => {
    const wiki = await route(actOn("LOAD", witnessSlot("working")));
    const daemon = await route(actOn("LOAD", CANON));
    expect(wiki.verb).not.toBe(daemon.verb);
  });

  test("CONTROL: a submission whose bag moved reads off its carriage, inside the envelope and bare", () => {
    const argv = actOn("MOVE", CANON, { from: witnessSlot("working") });
    const want = carriage("MOVE", argv);
    const sent = (bag: string) => ({ title: argv.options["title"], "from-bag": bag, "to-bag": CANON, "change-id": "c" });
    expect(submitted({ verb: WIKI, args: { verb: "MOVE", args: sent(witnessSlot("working")) } }).args).toMatchObject(want);
    expect(submitted({ verb: WIKI, args: { verb: "MOVE", args: sent(OTHER_CANON) } }).args).not.toMatchObject(want);
    expect(submitted({ verb: "CLEAR", args: { bag: OTHER_CANON } }).args).not.toMatchObject(carriage("CLEAR", actOn("CLEAR", CANON)));
  });
});

describe("L8 · meme project: the target and source shape decide the seat", () => {
  const args = (positional: string[], options: Record<string, string>): ParsedArgs =>
    ({ command: "meme", positional, options, flags: { json: true } }) as unknown as ParsedArgs;

  /** Declared: a file over `md` renders in-process; every other pairing rides the daemon. */
  const SEAT = (source: "file" | "uri", to: string): "local" | "daemon" => (source === "file" && to === "md" ? "local" : "daemon");

  for (const to of PROJECT_TARGETS) {
    for (const source of ["file", "uri"] as const) {
      test(`${source} --to ${to} seats ${SEAT(source, to)}`, () => {
        const positional = ["project", source === "file" ? "x.mem" : "lar:///t/x"];
        const plan = projectPlan(args(positional, to === "md" && source === "file" ? { to } : { to, recipe: "default" }));
        expect(plan.seat).toBe(SEAT(source, to));
        expect(plan.to).toBe(to);
      });
    }
  }

  test("CONTROL: the matrix holds both seats", () => {
    const seats = new Set(PROJECT_TARGETS.flatMap((to) => (["file", "uri"] as const).map((s) => SEAT(s, to))));
    expect([...seats].sort()).toEqual(["daemon", "local"]);
  });
});

describe("L8 · the call door: each verb word reaches the one daemon verb `call` with its container (a recipe or a bag)", () => {
  const NO_SOURCES: CallSources = { read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); } };
  const plan = async (...tokens: string[]) => (await callPlan(parseArgs(tokens), NO_SOURCES)).plan;

  for (const verb of ["get", "put", "delete", "rename"] as const) {
    for (const container of [{ recipe: "sdm" }, { bag: "lararium" }]) {
      const [name, value] = Object.entries(container)[0]!;
      test(`${verb} ${name} -> call`, async () => {
        const sent = await plan(verb, "title=lar:///t/x", `${name}=${value}`);
        expect(sent.verb).toBe("call");
        expect(sent.args).toEqual({ verb, params: { title: "lar:///t/x", ...container }, surface: "cli" });
      });
    }
    test(`${verb} names no container: the call carries none, and the VM's #/takes binds recipe=default`, async () => {
      expect((await plan(verb, "title=lar:///t/x")).args).toEqual({ verb, params: { title: "lar:///t/x" }, surface: "cli" });
    });
  }
  test("an address names its carrier as the verb, past every skin spelling", async () => {
    expect((await plan("lar:///engine.record.removes", "title=lar:///t/x", "bag=lararium")).args).toEqual({ verb: "lar:///engine.record.removes", params: { title: "lar:///t/x", bag: "lararium" }, surface: "cli" });
  });
  test("the listing addresses the wiki whole, never one meme", async () => {
    expect((await plan("get", "title=lar://sdm/", "meme=true", "tree=true")).args).toEqual({ verb: "get", params: { title: "lar://sdm/", meme: "true", tree: "true" }, surface: "cli" });
  });
  test("seed: base= rides as written on a delete and a put (the VM trims and binds it)", async () => {
    expect(((await plan("delete", "title=lar:///t/x", "bag=b", "base= h ")).args["params"] as Record<string, string>)["base"]).toBe(" h ");
    expect(((await plan("put", "title=lar:///t/x", "bag=b", "base=h")).args["params"] as Record<string, string>)["base"]).toBe("h");
  });
  test("CONTROL: two verb words ride one daemon verb and name two different carriers' verbs", async () => {
    const a = await plan("delete", "title=lar:///t/x", "bag=b");
    const b = await plan("put", "title=lar:///t/x", "bag=b");
    expect(a.verb).toBe(b.verb);
    expect(a.args["verb"]).not.toBe(b.args["verb"]);
  });
});
