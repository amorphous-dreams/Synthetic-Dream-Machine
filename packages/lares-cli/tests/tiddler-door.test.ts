/**
 * tiddler-door.test.ts — the CLI skin of the tiddler door: `lares get · put · delete · rename name=value…`, `lares lar:///<address>`,
 * `lares -` (the call shape, comms-ux-enacts landing 8), and `lares wiki render|status|act`.
 *
 * ONE SPLIT, AND EVERYTHING ELSE IN THE VM. The call door splits its line by one token rule and sends `{verb, params, surface:
 * "cli"}` to the vessel's `call` verb; the route, the `#/takes` binding and the value conversion run in the VM (census-tests
 * holds that side). So this half asserts the plan the door sends, the host crossings it folds in, and the answer it prints by
 * the carrier that shaped it.
 *
 * VERB-TABLE PARITY: one table (`lararium-sensorium/scripts/fixtures/tiddler-door-answers.json`) drives this skin and the MCP
 * seat's (`test_tiddler_tools.py`). A call-shape entry names the `{verb, params}` the CLI sends (`call`); every other entry the
 * daemon wire itself. Either way the entry's `output` comes back verbatim as `json=true` `data`.
 */
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { wikiOfLine } from "../src/line-bind.js";
import { speakFacesBy } from "@lararium/mesh/face-who";
import { afterEach, describe, test, expect, vi } from "vitest";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const h = vi.hoisted(() => ({
  calls: [] as Array<{ verb: string; args: Record<string, unknown> }>,
  reply: {} as Record<string, unknown>,
  refuse: "" as string,
  replyFor: null as null | ((args: Record<string, unknown>) => Record<string, unknown>),
  refuseAs: null as string | null,
  rest: null as null | Record<string, unknown>,
}));
vi.mock("../src/verb-call.js", () => ({
  DaemonUnreachable: class extends Error {},
  verbFailure: (err: unknown) => ({ code: "error", message: err instanceof Error ? err.message : String(err) }),
  runVerb: async (verb: string, args: Record<string, unknown>) => {
    h.calls.push({ verb, args });
    if (h.refuse) return { status: "error", requestId: "r", errorMessage: h.refuse, ...(h.refuseAs ? { refusal: { reason: h.refuseAs } } : {}) };
    return { status: "done", requestId: "r", results: { summary: { ok: true, output: { ...(h.replyFor ? h.replyFor(args) : h.reply), ...(h.rest ?? {}) } } } };
  },
  runVerbAsFace: async (verb: string, args: Record<string, unknown>) => {
    h.calls.push({ verb, args });
    return { status: "done", requestId: "r", results: { summary: { ok: true, output: { ...(h.replyFor ? h.replyFor(args) : h.reply), ...(h.rest ?? {}) } } } };
  },
}));
vi.mock("../src/store-door.js", () => ({
  storeVerb: async (verb: string, args: Record<string, unknown>) => { h.calls.push({ verb, args }); return { output: h.reply }; },
  StoreDoorRefusal: class extends Error {},
}));
// A suite a summoned spirit runs carries `LARES_SUMMONED`, which would stamp `work=` on every put: these entries read an unsummoned hand.
delete process.env["LARES_SUMMONED"];
// A daemon stands for these doors (the mocked verbs answer for it); a bench with no socket reads the house-down answer otherwise.
vi.mock("../src/local-connector.js", async (orig) => ({ ...(await orig<typeof import("../src/local-connector.js")>()), udsSocketPresent: () => true }));
vi.mock("../src/env.js", async (orig) => ({
  ...(await orig<typeof import("../src/env.js")>()),
  vesselDid: async () => "0x" + "ab".repeat(32),
}));

import { normalizeMemeSource } from "@lararium/tw5/meme-normalize";
import { cmdCall, callPlan, type CallSources } from "../src/commands/call.js";
import { actArgsOf, actHostDoor } from "../src/commands/act.js";
import { surfaceCommitHostDoor } from "../src/host-doors.js";
import { DoorUsage } from "../src/commands/door-call.js";
import { cmdWiki, wikiRenderPlan } from "../src/commands/wiki.js";
import { cmdMeme } from "../src/commands/meme.js";
import { COMMANDS, dispatch } from "../src/bin/lares.js";
import { parseArgs, isCallWord, type ParsedArgs } from "../src/parse-args.js";
import { wikiTitle } from "@lararium/mesh/wiki-title";

interface Entry {
  readonly cliWire?: { verb: string; args: Record<string, unknown> };
  tool: string;
  cli: { command: string; positional: string[]; options: Record<string, string>; flags: Record<string, boolean> };
  call?: { verb: string; params: Record<string, string> };
  wire: { verb: string; args: Record<string, unknown> };
  output: Record<string, unknown>;
}
const TABLE = JSON.parse(readFileSync(new URL("../../lararium-sensorium/scripts/fixtures/tiddler-door-answers.json", import.meta.url), "utf8")) as { entries: Entry[] };
const fixture = (value: string): string =>
  value.startsWith("@fixture/") ? new URL(`../../lararium-sensorium/scripts/fixtures/${value.slice(9)}`, import.meta.url).pathname : value;

const argv = (command: string, positional: string[], options: Record<string, string> = {}, flags: Record<string, boolean> = {}): ParsedArgs =>
  ({ command, positional, options, flags: { json: true, ...flags } } as unknown as ParsedArgs);
/** A call line as a terminal types it, parsed by the CLI's own parser; `json=true` asks the envelope unless the line names `json=false`. */
const line = (...tokens: string[]): ParsedArgs => {
  const parsed = parseArgs(tokens);
  return parsed.flags["json"] === undefined ? { ...parsed, flags: { ...parsed.flags, json: true } } : parsed;
};
/** The carrier stamp a call's answer carries (the VM's `call` names the carrier that shaped it). */
const by = (address: string): Record<string, unknown> => ({ carrier: { carrier: `lar:///${address}`, hash: "sha256:c" } });
/** No host crossing reached: a test that names none reads neither a file nor stdin. */
const NO_SOURCES: CallSources = { read: () => { throw new Error("no file read"); }, stdin: async () => { throw new Error("no stdin read"); } };

/** Run a command and read the one JSON object it printed. */
async function run(args: ParsedArgs): Promise<{ exit: number; printed: Record<string, unknown> }> {
  const chunks: string[] = [];
  const spy = vi.spyOn(process.stdout, "write").mockImplementation(((chunk: unknown) => { chunks.push(String(chunk)); return true; }) as never);
  const log = vi.spyOn(console, "log").mockImplementation((...parts: unknown[]) => { chunks.push(parts.join(" ") + "\n"); });
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const exit = args.command === "wiki" ? await cmdWiki(args)
      : args.command === "meme" ? await cmdMeme(args) : await cmdCall(args);
    const printed = JSON.parse(chunks.join("").trim().split("\n").at(-1)!) as Record<string, unknown>;
    return { exit, printed };
  } finally { spy.mockRestore(); log.mockRestore(); err.mockRestore(); }
}

/** Run a call in prose (no `json=true`) and read stdout, stderr and the exit apart; `pipe` reads stdout as no terminal. */
async function prose(args: ParsedArgs, pipe = false): Promise<{ exit: number; out: string; err: string[] }> {
  const out: string[] = []; const err: string[] = [];
  const w = vi.spyOn(process.stdout, "write").mockImplementation(((chunk: unknown) => { out.push(String(chunk)); return true; }) as never);
  const l = vi.spyOn(console, "log").mockImplementation((...parts: unknown[]) => { out.push(parts.map(String).join(" ") + "\n"); });
  const e = vi.spyOn(console, "error").mockImplementation((...parts: unknown[]) => { err.push(parts.map(String).join(" ")); });
  const tty = process.stdout.isTTY;
  if (pipe) Object.defineProperty(process.stdout, "isTTY", { value: false, configurable: true });
  try {
    const exit = await cmdCall(args);
    return { exit, out: out.join(""), err };
  } finally {
    if (pipe) Object.defineProperty(process.stdout, "isTTY", { value: tty, configurable: true });
    w.mockRestore(); l.mockRestore(); e.mockRestore();
  }
}
/** A prose call line: the tokens parsed, `json=true` left unasked (`json=false` where a terminal is not assumed). */
const said = (...tokens: string[]): ParsedArgs => parseArgs([...tokens, "json=false"]);
const piped = (...tokens: string[]): ParsedArgs => parseArgs(tokens);

/** The plan a call line sends, every param it names, the surface `cli`. */
const call = (verb: string, params: Record<string, unknown>) => ({ verb: "call", args: { verb, params, surface: "cli" } });

afterEach(() => { h.calls.length = 0; h.refuse = ""; h.replyFor = null; h.reply = {}; h.rest = null; });

describe("verb-table-parity — the CLI half of the tiddler door's one table", () => {
  test("the table names all its tools, and every door it names stands in the command table", () => {
    expect(new Set(TABLE.entries.map((r) => r.tool))).toEqual(new Set(["act", "get", "put", "delete", "wiki_render", "meme_offer_show"]));
    const names = new Set(COMMANDS.map((c) => c.name));
    for (const entry of TABLE.entries) expect(names.has(entry.cli.command) || isCallWord(entry.cli.command), entry.cli.command).toBe(true);
  });

  test("every record, filter and act entry speaks the call shape: its line is params alone, and it names the call it sends", () => {
    const calls = TABLE.entries.filter((r) => ["get", "put", "delete", "rename", "act"].includes(r.tool));
    expect(calls.length).toBeGreaterThan(10);
    for (const entry of calls) {
      expect(entry.call, entry.tool).toBeDefined();
      expect(isCallWord(entry.cli.command), entry.tool).toBe(true);
      expect(entry.cli.options, entry.tool).toEqual({});
      expect(entry.cli.flags, entry.tool).toEqual({});
    }
  });

  for (const entry of TABLE.entries) {
    test(`${entry.tool} (${entry.cli.command} ${entry.cli.positional.join(" ")}): the entry's ${entry.call ? "call" : "wire"} rides the socket and the entry's output comes back verbatim`, async () => {
      h.reply = entry.output;
      const options = Object.fromEntries(Object.entries(entry.cli.options).map(([key, value]) => [key, fixture(value)]));
      const positional = entry.call ? entry.cli.positional.map((tok) => tok.replace(/^([a-z][a-z0-9-]*=)(@fixture\/.*)$/, (_m, head: string, value: string) => head + fixture(value))) : entry.cli.positional;
      const { exit, printed } = await run(argv(entry.cli.command, positional, options, entry.cli.flags));
      // `cliWire`: a door whose terminal line reads a card sends the call there, while the MCP tool keeps `wire`.
      expect(h.calls).toEqual([entry.cliWire ?? (entry.call ? call(entry.call.verb, entry.call.params) : entry.wire)]);
      expect(exit).toBe(0);
      expect(printed).toMatchObject({ ok: true });
      expect(printed["data"]).toEqual(entry.output);
    });
  }
});

describe("a line the terminal prints hands straight back: another wiki's record prints its address", () => {
  const carrier = (name: string) => ({ carrier: { carrier: `lar:///${name}`, bag: "b", base: "h" } });
  const AT = "lar://herm/ha.ka.ba/x", TITLE = "lar:///ha.ka.ba/x";

  test("a page prints each address, the pages joined; entries print theirs; a page with no second list prints its titles", async () => {
    h.replyFor = (args) => ((args["params"] as Record<string, unknown>)["after"] === "c1"
      ? { recipe: "herm", titles: ["Room 4"], addresses: ["lar://herm/#Room%204"], total: 2, next: null, ...carrier("engine.filter.pages") }
      : { recipe: "herm", titles: [TITLE], addresses: [AT], total: 2, next: "c1", ...carrier("engine.filter.pages") });
    expect((await prose(said("get", "title=lar://herm/", "filter=[all[]]", "all=true"))).out).toBe(`${AT}\nlar://herm/#Room%204\n`);
    expect((await run(parseArgs(["get", "title=lar://herm/", "filter=[all[]]", "all=true", "json=true"]))).printed["data"]).toMatchObject({ titles: [TITLE, "Room 4"], addresses: [AT, "lar://herm/#Room%204"] });
    h.replyFor = null;
    h.reply = { recipe: "herm", entries: [{ title: TITLE, address: AT, fields: { role: "r" } }], total: 1, next: null, ...carrier("engine.filter.pages") };
    expect((await prose(said("get", "title=lar://herm/", "filter=[all[]]", "fields=role"))).out).toBe(`${AT}\trole=r\n`);
    h.reply = { recipe: "default", titles: [TITLE], total: 1, next: null, ...carrier("engine.filter.pages") };
    expect((await prose(said("get", "filter=[all[]]"))).out).toBe(`${TITLE}\n`);
  });

  test("a write, a delete and a rename print the address; a miss and a standing record name it in their cure, with no recipe beside it", async () => {
    h.reply = { recipe: "herm", title: TITLE, address: AT, decision: "put", created: true, changed: ["text"], ...carrier("engine.record.puts") };
    expect((await prose(said("put", `title=${AT}`, "text=x"))).out).toContain(`put: ${AT}\n`);
    h.reply = { recipe: "herm", title: TITLE, address: AT, decision: "exists", ...carrier("engine.record.puts") };
    const held = (await prose(said("put", `title=${AT}`, "text=x", "create=true"))).err.join("\n");
    expect(held).toContain(`lares get title=${AT} aperture=measure`);
    h.reply = { recipe: "herm", title: TITLE, address: AT, decision: "removed", consequence: { acts: [{ title: TITLE, address: AT, act: "retract", bag: "w", reveals: null }] }, ...carrier("engine.record.removes") };
    expect((await prose(said("delete", `title=${AT}`))).out).toContain(`removed: ${AT}\n  delete ${AT} from w`);
    h.reply = { recipe: "herm", title: TITLE, address: AT, to: "Room 4", toAddress: "lar://herm/#Room%204", decision: "renamed", relinked: ["A"], relinkedAddresses: ["lar://herm/#A"], ...carrier("engine.record.renames") };
    const moved = (await prose(said("rename", `title=${AT}`, "to=Room 4"))).out;
    expect(moved).toContain(`renamed: ${AT} -> lar://herm/#Room%204\n`);
    expect(moved).toContain("relinked lar://herm/#A");
    expect(moved).not.toContain("still named");
    h.reply = { ...h.reply as object, mentions: { count: 1, named: [], herm: ["herm:lar:///x.y.z"], words: "still named by 1 meme/tiddler: herm:lar:///x.y.z" } };
    expect((await prose(said("rename", `title=${AT}`, "to=Room 4"))).out).toContain("  still named by 1 meme/tiddler: herm:lar:///x.y.z\n");
    h.reply = { recipe: "herm", title: TITLE, address: AT, tiddler: null, ...carrier("engine.record.reads") };
    expect((await prose(said("get", `title=${AT}`))).err.join("\n")).toContain(`no meme/tiddler at ${AT}`);
  });

  test("RED: a get of a renamed title says first that it moved; a delete and its preview each print who still names the title in one line; CONTROL: an answer with neither prints neither", async () => {
    const record = { recipe: "herm", title: TITLE, address: AT, tiddler: { fields: { title: TITLE, text: "x" }, hash: "h", textHash: null, bag: null, position: "plain" }, has: "<<~ has>>", ...carrier("engine.record.reads") };
    const words = "this meme/tiddler moved to lar://herm/ha.ka.ba/y", said5 = "still named by 2 memes/tiddlers: lar://herm/#A · lar://herm/#B";
    h.reply = { ...record, movedTo: { title: "lar:///ha.ka.ba/y", address: "lar://herm/ha.ka.ba/y", words } };
    expect((await prose(said("get", `title=${AT}`))).err[0]).toBe(`lares get: ${words}`);
    h.reply = record;
    expect((await prose(said("get", `title=${AT}`))).err.join("\n")).not.toContain("moved");
    const removed = { recipe: "herm", title: TITLE, address: AT, decision: "removed", ...carrier("engine.record.removes") };
    const mentions = { count: 2, named: ["lar://herm/#A", "lar://herm/#B"], words: said5 };
    h.reply = { ...removed, mentions };
    expect((await prose(said("delete", `title=${AT}`))).out.split("\n").filter((line) => line.includes("still named"))).toEqual([`  ${said5}`]);
    h.reply = { ...removed, note: "the herm gave no answer" };
    expect((await prose(said("delete", `title=${AT}`))).out).toContain("  ! the herm gave no answer\n");
    h.reply = { ...removed, dry: "summary", mentions };
    expect((await prose(said("delete", `title=${AT}`, "mu=pentacle"))).out).toContain(`mentions: ${said5}\n`);
    h.reply = removed;
    expect((await prose(said("delete", `title=${AT}`))).out).not.toContain("still named");
    // A KĀPAE RAISED OVER A NEWER EDIT says so in one line, in the prose and in the dry preview alike; an answer without it prints none.
    const coveredWords = `set aside over ana's newer edit; those words stay in history: lares get title=${AT} at=heads:abc`;
    const covered = { named: [{ title: TITLE, by: "ana" }], words: coveredWords };
    h.reply = { ...removed, covered };
    expect((await prose(said("delete", `title=${AT}`))).out.split("\n").filter((line) => line.includes("set aside over"))).toEqual([`  ${coveredWords}`]);
    h.reply = { ...removed, dry: "summary", covered };
    expect((await prose(said("delete", `title=${AT}`, "mu=pentacle"))).out).toContain(`covered: ${coveredWords}\n`);
    h.reply = removed;
    expect((await prose(said("delete", `title=${AT}`))).out).not.toContain("set aside over");
  });
});

describe("the call door plans one call: {verb, params, surface: cli}", () => {
  test("★ each verb word sends its params as written, past every flag table ★", async () => {
    const plans: Array<[string[], ReturnType<typeof call>]> = [
      [["get", "title=lar:///t/x", "aperture=measure"], call("get", { title: "lar:///t/x", aperture: "measure" })],
      [["get", "title=lar://kahu/#Room%204", "form=text"], call("get", { title: "lar://kahu/#Room%204", form: "text" })],
      [["put", "title=T", "text=new words"], call("put", { title: "T", text: "new words" })],
      [["put", "title=T", "tag-add=a", "tag-add=[[b c]]"], call("put", { title: "T", "tag-add": "a [[b c]]" })],
      [["delete", "title=lar:///t/x", "family=true"], call("delete", { title: "lar:///t/x", family: "true" })],
      [["rename", "title=Old", "to=New"], call("rename", { title: "Old", to: "New" })],
      [["get", "filter=[tag[x]]", "limit=5"], call("get", { filter: "[tag[x]]", limit: "5" })],
      [["get", "meme=true", "tree=true", "bag=lararium"], call("get", { meme: "true", tree: "true", bag: "lararium" })],
    ];
    for (const [tokens, plan] of plans) expect((await callPlan(parseArgs(tokens), NO_SOURCES)).plan, tokens.join(" ")).toEqual(plan);
  });

  test("★ an address names its own verb: `lares lar:///engine.record.reads title=x` sends the call; `act` heads no call ★", async () => {
    const plan = call("lar:///engine.record.reads", { title: "x" });
    expect((await callPlan(parseArgs(["lar:///engine.record.reads", "title=x"]), NO_SOURCES)).plan).toEqual(plan);
    expect(isCallWord("lar:///engine.record.reads")).toBe(true);
    expect(isCallWord("act")).toBe(false);
    expect(isCallWord("tiddler")).toBe(false);
  });

  test("★ `lares -` reads one call sigil from stdin and sends it whole; params beside the `-` ride as params ★", async () => {
    const sigil = "<<~ lares get=`Room 4`>>";
    const stdin = (bytes: string): CallSources => ({ read: () => { throw new Error("no file read"); }, stdin: async () => Buffer.from(bytes) });
    expect((await callPlan(parseArgs(["-"]), stdin(`${sigil}\n`))).plan).toEqual({ verb: "call", args: { sigil, params: {}, surface: "cli" } });
    expect((await callPlan(parseArgs(["-", "recipe=kahu"]), stdin(sigil))).plan).toEqual({ verb: "call", args: { sigil, params: { recipe: "kahu" }, surface: "cli" } });
    await expect(callPlan(parseArgs(["-"]), stdin("  \n"))).rejects.toThrow(/read no call sigil on stdin/);
    await expect(callPlan(parseArgs(["-", "extra"]), stdin(sigil))).rejects.toThrow(DoorUsage);
  });

  test("a msg's file= fills its note, whichever msg head the line names; note and file together refuse", async () => {
    const words: CallSources = { ...NO_SOURCES, read: () => Buffer.from("Tar the hull.\nThen rest.\n"), stdin: async () => Buffer.from("From a pipe.") };
    const wake = ["to=heron/hull.takes.tar", "work=change", "model=opus"], params = { to: "heron/hull.takes.tar", work: "change", model: "opus" };
    expect((await callPlan(parseArgs(["msg", ...wake, "file=orders.md"]), words)).plan).toEqual(call("msg", { ...params, note: "Tar the hull.\nThen rest.\n" }));
    expect((await callPlan(parseArgs(["lar:///engine.msg.wakes", ...wake, "file=-"]), words)).plan).toEqual(call("lar:///engine.msg.wakes", { ...params, note: "From a pipe." }));
    await expect(callPlan(parseArgs(["msg", ...wake, "note=x", "file=orders.md"]), words)).rejects.toThrow(/never both/);
  });

  test("RED: a msg hands the raw summons word (LARES_SUMMONED) to the vessel as summoned, for the vessel to fill; other verbs never take one", async () => {
    const summoned: CallSources = { ...NO_SOURCES, summoned: () => "braid" };
    expect((await callPlan(parseArgs(["msg", "note=built"]), summoned)).plan).toEqual(call("msg", { note: "built", summoned: "braid" }));
    expect((await callPlan(parseArgs(["lar:///engine.msg.lands", "mu=?0"]), summoned)).plan).toEqual(call("lar:///engine.msg.lands", { mu: "?0", summoned: "braid" }));
    expect((await callPlan(parseArgs(["msg", "stream=tern", "note=built"]), summoned)).plan).toEqual(call("msg", { stream: "tern", note: "built", summoned: "braid" }));
    expect((await callPlan(parseArgs(["put", "title=T", "text=x"]), summoned)).plan).toEqual(call("put", { title: "T", text: "x" }));
    expect((await callPlan(parseArgs(["put", "title=T", "text=x"]), summoned)).plan.args).not.toHaveProperty("params.work");
    expect((await callPlan(parseArgs(["get", "title=T"]), summoned)).plan).toEqual(call("get", { title: "T" }));
    expect((await callPlan(parseArgs(["msg", "note=built"]), NO_SOURCES)).plan).toEqual(call("msg", { note: "built" }));
  });

  test("the call rides the worn face: `face=` refuses by name at the binder, naming `lares wear N`, and nothing rides the wire", async () => {
    expect(() => parseArgs(["get", "title=T", "face=1"])).toThrow(/face-refused: lares get takes no face=.*lares wear N/);
  });

  test("a word after a param refuses as usage before anything rides the wire; so does a line naming no verb", async () => {
    await expect(callPlan(parseArgs(["get", "title=x", "stray"]), NO_SOURCES)).rejects.toThrow(DoorUsage);
    const r = await run(line("get", "title=x", "stray"));
    expect(r).toMatchObject({ exit: 2, printed: { ok: false, error: { code: "usage", message: expect.stringContaining("\"stray\" stands after a param") } } });
    expect(h.calls).toEqual([]);
  });

  test("★ the dispatcher rides an address straight to the call door; a dash flag beside it refuses, and `act` answers unknown command ★", async () => {
    h.reply = { has: "<<~ has name=`x`>>", title: "x" };
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await dispatch(["lar:///engine.record.reads", "title=x", "json=true"])).toBe(0);
      expect(h.calls).toEqual([call("lar:///engine.record.reads", { title: "x" })]);
      h.calls.length = 0;
      expect(await dispatch(["act", "lar:///engine.record.reads", "title=x", "json=true"])).toBe(2);
      expect(err.mock.calls.flat().join(" ")).toContain('unknown command "act"');
      expect(await dispatch(["lar:///engine.record.reads", "title=x", "--meme"])).toBe(2);
      expect(err.mock.calls.flat().join(" ")).toContain("dash-flag-refused: dash flags refused; params ride as name=value (lares help lar:///engine.record.reads)");
      expect(h.calls).toEqual([]);
    } finally { out.mockRestore(); err.mockRestore(); }
  });

  test("★ the one act: a residency act rides by its address, the vessel binds it and answers handler/host, and the terminal's door submits the bound act; mu=pentacle reaches it as the island's preview ★", async () => {
    const ADDS = "lar:///carriage.record.adds";
    const bound = { title: "T", from: "lar:///a", to: "lar:///b", yes: true };
    h.replyFor = (args) => (h.calls.length === 1
      ? { has: "<<~ has name=`" + ADDS + "`>>", handler: "host", address: ADDS, params: bound, ...(String((args["params"] as Record<string, unknown>)["mu"] ?? "") === "pentacle" ? { mu: { asked: "pentacle", carry: "_0" } } : {}) }
      : { verb: "ADD" });
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await dispatch([ADDS, "title=T", "from=lar:///a", "to=lar:///b", "yes=true", "json=true"])).toBe(0);
      expect(h.calls[0]).toEqual(call(ADDS, { title: "T", from: "lar:///a", to: "lar:///b", yes: "true" }));
      expect(h.calls[1]).toMatchObject({ verb: "ADD", args: { title: "T", "from-bag": "lar:///a", "to-bag": "lar:///b" } });
      expect(h.calls[1]!.args["dry-run"]).toBeUndefined();
      h.calls.length = 0;
      expect(await dispatch([ADDS, "title=T", "from=lar:///a", "to=lar:///b", "mu=pentacle", "json=true"])).toBe(0);
      expect(h.calls[1]).toMatchObject({ verb: "ADD", args: { title: "T", "dry-run": true } });
      h.calls.length = 0;
      // CONTROL: a verb word no door answers meets the unknown-command refusal and sends nothing.
      expect(await dispatch(["ADD", "title=T", "json=true"])).toBe(2);
      expect(h.calls).toEqual([]);
    } finally { h.refuse = ""; h.replyFor = null; out.mockRestore(); err.mockRestore(); }
  });

  test("★ `wiki hold|release|switch` cross whole to their cards and print the receipt; an act the house did not land exits 5; only a switch names remount ★", async () => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    let unmet: Record<string, unknown> = {};
    h.replyFor = () => ({ page: "lar:///engine.wiki.holds#/draws", human: "held → works", ...unmet });
    try {
      for (const [word, params] of [["hold", {}], ["release", {}], ["switch", { remount: "true" }]] as const) {
        h.calls.length = 0;
        expect(await dispatch(["wiki", word, "works"]), word).toBe(0);
        expect(h.calls, word).toHaveLength(1);
        expect(h.calls[0], word).toMatchObject({ verb: "call", args: { words: ["wiki", word, "works"], params } });
      }
      expect(out.mock.calls.flat().join(" ")).toContain("held → works");
      unmet = { unmet: "hold-full" };
      expect(await dispatch(["wiki", "hold", "works"])).toBe(5);
      h.calls.length = 0;
      expect(await dispatch(["wiki", "hold"])).toBe(2);
      expect(h.calls).toEqual([]);
    } finally { h.replyFor = null; out.mockRestore(); err.mockRestore(); }
  });

  test("★ `nexus members` prints the page its card drew; a place that draws none asks the store; a missing list= stops before either ★", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    h.replyFor = (args) => "words" in args ? { page: "lar:///realm.member.reads#/draws", human: "nexus members — drawn" } : { members: [] };
    try {
      h.calls.length = 0;
      expect(await dispatch(["nexus", "members", "list=true", "nexus=a1"])).toBe(0);
      expect(h.calls.map((c) => c.verb)).toEqual(["call"]);
      expect(log.mock.calls.flat().join(" ")).toContain("nexus members — drawn");
      h.refuse = "place-faceless: no"; h.refuseAs = "place-faceless"; h.calls.length = 0;
      await dispatch(["nexus", "members", "list=true"]);
      expect(h.calls.map((c) => c.verb)).toEqual(["call", "nexus-members-list"]);
      h.calls.length = 0;
      expect(await dispatch(["nexus", "members"])).toBe(2);
      expect(h.calls).toEqual([]);
    } finally { h.replyFor = null; h.refuse = ""; h.refuseAs = null; log.mockRestore(); err.mockRestore(); }
  });

  test("★ `library list` and `library show` cross whole to their cards, and print the page the library wiki drew ★", async () => {
    const out = vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never), log = vi.spyOn(console, "log").mockImplementation(() => {});
    h.replyFor = () => ({ has: "<<~ has name=`lar:///library.shelf.lists`>>", page: "lar:///library.shelf.lists#/draws", human: "library:oracles/doa · 69 bodies" });
    try {
      for (const line of [["library", "list"], ["library", "show", "oracles/doa"]]) {
        h.calls.length = 0;
        expect(await dispatch(line), line.join(" ")).toBe(0);
        expect(h.calls, line.join(" ")).toHaveLength(1);
        expect(JSON.stringify(h.calls[0]), line.join(" ")).toContain(line[line.length - 1]!);
      }
      expect([...out.mock.calls, ...log.mock.calls].flat().join(" ")).toContain("library:oracles/doa · 69 bodies");
    } finally { h.replyFor = null; out.mockRestore(); log.mockRestore(); }
  });

  test("★ `bag census` crosses whole to its card and prints the page it drew; a refusal prints its words and exits 4 ★", async () => {
    const out = vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never), log = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    h.replyFor = () => ({ has: "<<~ has name=`lar:///carriage.bag.ranks`>>", page: "lar:///carriage.bag.ranks#/draws", human: "bag census: lar:///ha.ka.ba/bags/x", ranked: [] });
    try {
      h.calls.length = 0;
      expect(await dispatch(["bag", "census", "lar:///ha.ka.ba/bags/x", "top=5"])).toBe(0);
      expect(h.calls).toEqual([{ verb: "call", args: { verb: "bag census lar:///ha.ka.ba/bags/x", params: { top: "5" }, words: ["bag", "census", "lar:///ha.ka.ba/bags/x"], surface: "cli" } }]);
      expect([...out.mock.calls, ...log.mock.calls].flat().join(" ")).toContain("bag census: lar:///ha.ka.ba/bags/x");
      h.refuse = "bag-census-unresolved: no catalog entry"; h.refuseAs = "bag-census-unresolved";
      expect(await dispatch(["bag", "census", "lar:///ha.ka.ba/bags/x"])).toBe(4);
      expect(err.mock.calls.flat().join(" ")).toContain("no catalog entry");
    } finally { h.replyFor = null; h.refuse = ""; h.refuseAs = null; out.mockRestore(); log.mockRestore(); err.mockRestore(); }
  });

  test("★ `lares shore list` prints the page its card drew; a place that draws none, and `json=true`, read each island's pages ★", async () => {
    const out = vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never), log = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    const entry = { uri: "lar:///t/x", bagId: "lar:///b", path: "/nowhere/x" };
    h.replyFor = (args) => "words" in args ? { page: "lar:///carriage.disk.reads#/draws", human: "1 pending removal(s)" }
      : args["op"] === "list" ? { ok: true, op: "list", pending: [entry], pendingCount: 1, mark: "m", next: null } : { islands: ["daemon"], hats: {} };
    try {
      expect(await dispatch(["shore", "list"])).toBe(0);
      expect(h.calls).toEqual([{ verb: "call", args: { verb: "shore list", params: {}, words: ["shore", "list"], surface: "cli" } }]);
      expect([...out.mock.calls, ...log.mock.calls].flat().join(" ")).toContain("1 pending removal(s)");
      h.calls.length = 0; out.mockClear();
      expect(await dispatch(["shore", "list", "json=true"])).toBe(0);
      expect(h.calls.map((c) => c.verb)).toEqual(["shore-islands", "shore"]);
      expect(JSON.parse(String(out.mock.calls.at(-1)![0]))).toMatchObject({ ok: true, data: { pending: [{ ...entry, island: "daemon" }], pendingCount: 1 } });
      h.refuse = "face-unprojected: that face stands no projection"; h.refuseAs = "face-unprojected"; h.calls.length = 0;
      expect(await dispatch(["shore", "list"])).toBe(4);
      expect(err.mock.calls.flat().join(" ")).toContain("stands no projection");
      h.refuseAs = "place-faceless"; h.calls.length = 0;
      await dispatch(["shore", "list"]);
      expect(h.calls.map((c) => c.verb)).toEqual(["call", "shore-islands"]);
    } finally { h.replyFor = null; h.refuse = ""; h.refuseAs = null; out.mockRestore(); log.mockRestore(); err.mockRestore(); }
    });

  test("★ `meme offer show` prints the page its card drew; a place that draws none asks the verb; any other refusal stands ★", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    h.replyFor = () => ({ has: "<<~ has name=`lar:///realm.offer.shows`>>", page: "lar:///realm.offer.shows#/draws", human: "offer show: no open offer" });
    try {
      h.calls.length = 0;
      expect(await dispatch(["meme", "offer", "show"])).toBe(0);
      expect(h.calls.map((c) => c.verb)).toEqual(["call"]);
      expect(log.mock.calls.flat().join(" ")).toContain("offer show: no open offer");
      for (const [named, verbs] of [["place-faceless", ["call", "offer-list"]], ["offer-no-nexus", ["call"]]] as const) {
        h.calls.length = 0; h.refuse = `${named}: no`; h.refuseAs = named;
        expect(await dispatch(["meme", "offer", "show"])).not.toBe(0);
        expect(h.calls.map((c) => c.verb)).toEqual(verbs);
      }
    } finally { h.replyFor = null; h.refuse = ""; h.refuseAs = null; log.mockRestore(); err.mockRestore(); }
  });

  test("★ `wiki parse` crosses whole to its card and prints the page it drew; a refusal prints its words ★", async () => {
    const out = vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never), log = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    h.replyFor = () => ({ has: "<<~ has name=`lar:///engine.wiki.parses`>>", page: "lar:///engine.wiki.parses#/draws", human: "{ \"aperture\": \"arc\" }" });
    try {
      h.calls.length = 0;
      expect(await dispatch(["wiki", "parse", "T", "aperture=arc", "max-bytes=4096"])).toBe(0);
      expect(h.calls).toEqual([{ verb: "call", args: { verb: "wiki parse T", params: { aperture: "arc", "max-bytes": "4096" }, words: ["wiki", "parse", "T"], surface: "cli" } }]);
      expect([...out.mock.calls, ...log.mock.calls].flat().join(" ")).toContain("\"aperture\": \"arc\"");
      h.refuse = "tiddler-absent: no tiddler stands"; h.refuseAs = "tiddler-absent";
      expect(await dispatch(["wiki", "parse", "T"])).not.toBe(0);
      expect(err.mock.calls.flat().join(" ")).toContain("no tiddler stands");
    } finally { h.replyFor = null; h.refuse = ""; h.refuseAs = null; out.mockRestore(); log.mockRestore(); err.mockRestore(); }
  });

  test("★ `vessel unbound` prints the page its card drew; a place that draws none answers the floor's read; any other refusal stands ★", async () => {
    const out = vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never), log = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    h.replyFor = () => ({ has: "<<~ has name=`lar:///engine.unbound.lists`>>", page: "lar:///engine.unbound.lists#/draws", human: "no minted document stands outside a binding" });
    try {
      h.calls.length = 0;
      expect(await dispatch(["vessel", "unbound"])).toBe(0);
      expect(h.calls.map((c) => c.verb)).toEqual(["call"]);
      expect([...out.mock.calls, ...log.mock.calls].flat().join(" ")).toContain("no minted document stands outside a binding");
      for (const [named, verbs, exit] of [["place-faceless", ["call", "unbound-docs"], 2], ["cap-denied", ["call"], 2]] as const) {
        h.calls.length = 0; h.refuse = `${named}: no`; h.refuseAs = named;
        expect(await dispatch(["vessel", "unbound"])).toBe(exit);
        expect(h.calls.map((c) => c.verb)).toEqual(verbs);
      }
    } finally { h.replyFor = null; h.refuse = ""; h.refuseAs = null; out.mockRestore(); log.mockRestore(); err.mockRestore(); }
  });

  test("★ `vessel fresher` crosses whole to its card, the wiki named in its address, and prints the page that wiki drew ★", async () => {
    const out = vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never), log = vi.spyOn(console, "log").mockImplementation(() => {});
    h.replyFor = () => ({ has: "<<~ has name=`lar:///carriage.fresher.reads`>>", page: "lar:///carriage.fresher.reads#/draws", human: "fresher: no working copy here" });
    try {
      h.calls.length = 0;
      expect(await dispatch(["vessel", "fresher", "title=lar://herm/"])).toBe(0);
      expect(h.calls).toEqual([{ verb: "call", args: { verb: "vessel fresher", params: { title: "lar://herm/" }, words: ["vessel", "fresher"], surface: "cli" } }]);
      expect([...out.mock.calls, ...log.mock.calls].flat().join(" ")).toContain("fresher: no working copy here");
    } finally { h.replyFor = null; out.mockRestore(); log.mockRestore(); }
  });

  test("★ whether a host door previews is a fact of its code: a layer that claims dry/walks for the draft pull makes the dry call refuse mu-cell-empty before anything runs ★", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const out = vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never);
    try {
      for (const [address, params] of [["lar:///carriage.draft.pulls", { uri: "lar:///t" }]] as const) {
        h.calls.length = 0;
        h.replyFor = () => ({ has: "<<~ has name=`" + address + "`>>", handler: "host", address, params, mu: { asked: "pentacle", carry: "_0" } });
        const exit = await dispatch([address, ...Object.entries(params).map(([k, v]) => `${k}=${v}`), "mu=pentacle", "json=true"]);
        expect(exit, address).not.toBe(0);
        expect(h.calls, address).toHaveLength(1);   // the vessel's call alone: no where, no draft ever rides
        expect(out.mock.calls.flat().join(" "), address).toContain("mu-cell-empty");
        out.mockClear();
      }
    } finally { h.replyFor = null; err.mockRestore(); out.mockRestore(); }
  });

  test("the draft pull asks the vessel once, and an absent page answers not-found by the act's own word", async () => {
    const out = vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never), log = vi.spyOn(console, "log").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      h.calls.length = 0;
      h.reply = { fromBag: "lar:///ha.ka.ba/bags/b", toBag: "lar:///ha.ka.ba/wikis/daemon/working", status: "drafted" };
      const pull = actHostDoor("lar:///carriage.draft.pulls")!;
      const line = { positional: [], flags: { yes: true, json: true }, options: {} } as never;
      expect(await pull.run(line, { uri: "lar://kitchen/ha.ka.ba/bread", yes: true }, null)).toBe(0);
      expect(h.calls).toEqual([{ verb: "draft", args: { tiddler: "lar://kitchen/ha.ka.ba/bread" } }]);
      h.refuse = "not-found: lar:///t"; h.refuseAs = "not-found";
      expect(await pull.run(line, { uri: "lar:///t", yes: true }, null)).toBe(3);
      expect(out.mock.calls.flat().join(" ") + log.mock.calls.flat().join(" ")).toContain("not-found");
    } finally { h.refuse = ""; h.refuseAs = null; h.reply = {}; out.mockRestore(); log.mockRestore(); err.mockRestore(); }
  });

  test("RED: an address-form call of a host door no terminal door runs says plainly it did not run it, and exits non-zero", async () => {
    const address = "lar:///no.door.stands";
    h.replyFor = () => ({ has: "<<~ has name=`" + address + "`>>", handler: "host", address, params: {} });
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const out = vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never);
    try {
      expect(await dispatch([address, "json=true"])).not.toBe(0);
      expect(out.mock.calls.flat().join(" ")).toContain("host-door-unseated");
      expect(out.mock.calls.flat().join(" ")).toContain("ran nothing");
    } finally { h.replyFor = null; err.mockRestore(); out.mockRestore(); }
  });

  test("RED: lar:///face.pool.commits runs `lares surface commit` with the bound params (face= by pet name, message, realm)", async () => {
    const lines: string[][] = [];
    const door = surfaceCommitHostDoor(async (argv) => { lines.push([...argv]); return 0; });
    expect(await door.run(argv("act", [], {}, {}), { face: "Wren", message: "sitting-close", realm: "notes" }, null)).toBe(0);
    expect(lines).toEqual([["surface", "commit", "face=Wren", "message=sitting-close", "realm=notes", "json=true"]]);
    expect(door.dry).toBe(false);
  });

  test("★ a preview rides the mu carry alone: a bound dry-run param (an entry a layer added) never becomes the runner's flag; CONTROL: a _ carry does ★", () => {
    const line = argv("act", [], {}, {});
    expect(actArgsOf(line, null, { uri: "lar:///t", "dry-run": true }, null).flags["dry-run"]).toBeUndefined();
    expect(actArgsOf(line, "ADD", { title: "T", "dry-run": true }, null).flags["dry-run"]).toBeUndefined();
    expect(actArgsOf(line, "ADD", { title: "T" }, "_0").flags["dry-run"]).toBe(true);
  });

  test("★ a dash flag on a call verb refuses `dash-flag-refused` before anything runs; the `tiddler` word answers unknown command ★", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      for (const tokens of [["get", "title=T", "--skinny"], ["put", "title=T", "--text", "w"], ["delete", "title=T", "--family"], ["put", "title=T", "--create"]] as const) {
        err.mockClear();
        expect(await dispatch([...tokens]), tokens.join(" ")).toBe(2);
        expect(err.mock.calls.flat().join(" "), tokens.join(" ")).toContain(`dash-flag-refused: dash flags refused; params ride as name=value (lares help ${tokens[0]})`);
      }
      err.mockClear();
      expect(await dispatch(["tiddler", "get", "lar:///t/x", "recipe=default"])).toBe(2);
      expect(err.mock.calls.flat().join(" ")).toContain('unknown command "tiddler"');
      expect(h.calls).toEqual([]);
    } finally { err.mockRestore(); }
  });

  test("each call verb's entry reads no param of its own: the call door binds them in the VM, beside the global params", () => {
    for (const name of ["get", "put", "delete", "rename", "watch"]) {
      const entry = COMMANDS.find((c) => c.name === name)!;
      expect(entry.handler, `${name} runs the one call door`).toBe(COMMANDS.find((c) => c.name === "msg")!.handler);
      // A call head keeps its params as written: this side folds none, so none refuses here; the carrier's #/takes binds them.
      const parsed = parseArgs([name, "title=T", "note=1"]);
      expect(parsed.positional, name).toEqual(["title=T", "note=1"]);
      expect(parsed.options, name).toEqual({});
    }
  });
});

describe("the wiki door keeps its engine verbs; a filter pages through `get filter=`", () => {
  test("`wiki filter` left the wiki door whole: it answers as an unknown wiki verb and nothing rides the wire", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    try { expect(await cmdWiki(argv("wiki", ["filter", "[tag[x]]"], { recipe: "default" }, { json: false }))).toBe(2); }
    finally { err.mockRestore(); }
    expect(h.calls).toEqual([]);
  });
  test("wiki render output takes a distinct effectful route", () => {
    const plan = wikiRenderPlan(argv("wiki", ["[tag[export]]"], {
      recipe: "default", output: "workspace", filename: "[addsuffix[.html]]", type: "text/html",
    }));
    expect(plan).toMatchObject({ verb: "wiki-render-out", args: {
      recipe: "default", filter: "[tag[export]]", output: "workspace", filename: "[addsuffix[.html]]", type: "text/html",
    } });
  });
  test("a wiki render naming no container reads the worn face's daemon wiki (recipe default)", () => {
    expect(wikiRenderPlan(argv("wiki", ["T"])).args).toMatchObject({ recipe: "default", title: "T" });
  });
  test("wiki render output carries the node manifest and refuses a form before dispatch", async () => {
    h.reply = { has: "<<~ has name=`wiki-render-out` params=`outcome/written files/1`>>", outcome: "written", files: [{ name: "a.html", bytes: 1, digest: "sha256-x" }], skipped: [] };
    const output = await run(argv("wiki", ["render", "[tag[export]]"], { recipe: "notes", output: "workspace", filename: "[is[tiddler]addsuffix[.html]]", variables: '{"label":"sent"}' }));
    expect(output).toMatchObject({ exit: 0, printed: { data: { outcome: "written", files: [{ name: "a.html" }] } } });
    expect(h.calls).toEqual([{ verb: "wiki-render-out", args: { recipe: "notes", filter: "[tag[export]]", output: "workspace", filename: "[is[tiddler]addsuffix[.html]]", variables: { label: "sent" } } }]);
    h.reply = { has: "<<~ has name=`wiki-render-out` params=`outcome/partial files/1`>>", outcome: "partial", files: [{ name: "a.html", bytes: 1, digest: "sha256-x" }], skipped: [], refusal: "interrupted" };
    const partial = await run(argv("wiki", ["render", "[tag[export]]"], { recipe: "notes", output: "workspace" }));
    expect(partial).toMatchObject({ exit: 4, printed: { ok: false, data: { outcome: "partial", files: [{ name: "a.html" }] }, error: { code: "render-partial" } } });
    h.calls.length = 0;
    expect((await run(argv("wiki", ["render", "[tag[export]]"], { recipe: "notes", output: "workspace", form: "html" }))).exit).toBe(2);
    expect(h.calls).toEqual([]);
  });
  test("RED: a span and a survey name their wiki whole; a workspace filter rides its own word", async () => {
    expect(wikiRenderPlan(argv("wiki", [], { title: "lar://notes/", text: "{{T}}" })).args).toEqual({ title: "lar://notes/", text: "{{T}}" });
    expect(wikiRenderPlan(argv("wiki", [], { title: "lar://notes/#T" })).args).toEqual({ title: "lar://notes/#T" });
    expect(() => wikiRenderPlan(argv("wiki", [], { title: "lar://notes/a.b.c/x", text: "{{T}}" }))).toThrow(/one source/);
    expect(wikiRenderPlan(argv("wiki", [], { title: "lar://notes/", filter: "[tag[x]]", output: "workspace" })))
      .toEqual({ verb: "wiki-render-out", args: { title: "lar://notes/", filter: "[tag[x]]", output: "workspace" } });
  });
  test("a render names one source", () => {
    expect(() => wikiRenderPlan(argv("wiki", ["T"], { recipe: "default", text: "span" }))).toThrow(/one source/);
    expect(() => wikiRenderPlan(argv("wiki", [], { recipe: "default" }))).toThrow(/one source/);
  });
});

describe("a bag names one store and no wiki", () => {
  test("RED: a render refuses bag= before the wire and name the call that reads a bag; CONTROL: get, put and delete bag= ride the call", async () => {
    for (const positional of [["render", "T"]]) {
      const r = await run(argv("wiki", [...positional], { bag: "lararium" }));
      expect(r.exit).toBe(2);
      expect(r.printed).toMatchObject({ ok: false, error: { code: "wiki-not-anchored", message: expect.stringMatching(/runs in a wiki's own engine.*lares get title=<title> bag=<slug>.*aperture=arc.*lares get meme=true bag=<slug>.*recipe=<slug>/s) } });
    }
    expect(h.calls).toEqual([]);
    h.reply = { bag: "lar:///ha.ka.ba/bags/lararium", title: "T", tiddler: { fields: { title: "T", text: "words" }, hash: "sha256-x", textHash: "sha256-y", bag: "lar:///ha.ka.ba/bags/lararium", position: "plain" }, ...by("engine.record.reads") };
    expect(await run(line("get", "title=T", "bag=lararium"))).toMatchObject({ exit: 0, printed: { ok: true } });
    expect(h.calls).toEqual([call("get", { title: "T", bag: "lararium" })]);
    expect((await callPlan(parseArgs(["put", "title=T", "bag=lararium", "text=x"]), NO_SOURCES)).plan).toEqual(call("put", { title: "T", bag: "lararium", text: "x" }));
    expect((await callPlan(parseArgs(["delete", "title=T", "bag=lararium", "family=true"]), NO_SOURCES)).plan).toEqual(call("delete", { title: "T", bag: "lararium", family: "true" }));
  });
});

describe("wiki hold and switch wire", () => {
  test.each(["hold", "release", "switch", "leave"])("wiki %s hands its card the name as typed, and the house reads it", async (sub) => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const said = ["works", "Works", "lar://ben@works/", "lar://works/ha.ka.ba/x"];
    for (const word of said) await cmdWiki(argv("wiki", [sub, word], {}, {}));
    expect(h.calls.map((c) => c.args["words"])).toEqual(said.map((word) => ["wiki", sub, word]));
    vi.restoreAllMocks();
  });
  test("RED: a door that runs its own act asks the house what the name means, takes the wiki it answers, and stops on a name it refuses", async () => {
    const asked: unknown[] = [], answers = (reply: object) => async () => async (verb: string, args: unknown) => { asked.push([verb, args]); return reply as never; };
    const line = (reply: object) => wikiOfLine(["wiki", "retire"], "ben@works", {}, answers(reply));
    expect(await line({ status: "done", results: { [VERB_RESULT_KEY]: { ok: true, output: { bound: true, params: { slug: "works-x1" } } } } })).toEqual({ slug: "works-x1", beside: {} });
    expect(await wikiOfLine(["wiki", "add-bag"], "works", { "bag-uri": "bags/notes" }, async () => async () => ({ status: "done", results: { [VERB_RESULT_KEY]: { ok: true, output: { bound: true, params: { slug: "works-x1", "bag-uri": "bags/id-n" } } } } }) as never), "the act hears the bag the name leads to")
      .toEqual({ slug: "works-x1", beside: { "bag-uri": "bags/id-n" } });
    expect(asked).toEqual([["call", { words: ["wiki", "retire"], params: { slug: "ben@works" }, surface: "cli", bind: true }]]);
    await wikiOfLine(["wiki", "add-bag"], "ben@works", { "bag-uri": "notes" }, answers({ status: "error", errorMessage: "x" }));
    expect(asked[1], "a card that needs a second word hears it, or it refuses the line before it reads the name").toEqual(["call", { words: ["wiki", "add-bag"], params: { slug: "ben@works", "bag-uri": "notes" }, surface: "cli", bind: true }]);
    expect(await line({ status: "error", errorMessage: "address-who-unknown: nobody" })).toEqual({ code: "address-who-unknown", message: "address-who-unknown: nobody" });
    expect(await line({ status: "error", errorMessage: "param-unknown: another matter" }), "the act answers for the rest").toBeNull();
    expect(await wikiOfLine(["wiki", "retire"], "works", {}, async () => null)).toBeNull();
  });
  test("status prints the page its card drew; a place that draws none reads the verb's own answer; any other refusal stands", async () => {
    h.replyFor = () => ({ page: "lar:///engine.layer.reads#/draws", human: "wikis (0):" });
    const seen = async (...line: string[]) => { h.calls.length = 0; await run(argv("wiki", ["status", ...line])); return h.calls.map(({ verb, args }) => (verb === "call" ? ["call", args["verb"], args["words"], args["params"]] : [verb, args])); };
    expect(await seen()).toEqual([["call", "wiki status", ["wiki", "status"], {}]]);
    expect(await seen("lar://notes/")).toHaveLength(1);
    h.refuse = "place-faceless: no"; h.refuseAs = "place-faceless";
    expect((await seen()).slice(1)).toEqual([["wiki-survey", {}]]);
    expect((await seen("lar://notes/")).slice(1)).toEqual([["wiki-status", { title: "lar://notes/" }]]);
    h.refuse = "cap-denied: no"; h.refuseAs = "cap-denied";
    try { expect(await seen()).toHaveLength(1); } finally { h.refuseAs = null; }
  });
});

describe("the answer prints by the carrier that shaped it: a receipt names its exit", () => {
  test("a put's receipt: put 0, conflict and exists 4; a put's has line and its layer print in prose", async () => {
    h.reply = { has: "<<~ has name=`T` params=`decision/put`>>", title: "T", decision: "put", created: true, changed: ["text"], hash: "sha256:2", base: "heads:ab", bag: "lar:///ha.ka.ba/wikis/daemon/working", ...by("engine.record.puts") };
    const landed = await prose(said("put", "title=T", "text=x"));
    expect(landed.exit).toBe(0);
    expect(landed.out).toContain("<<~ has name=`T` params=`decision/put`>>\nput: T\n  created text\n  in lar:///ha.ka.ba/wikis/daemon/working");
    // The daemon wiki saves in its personal layer by law; another wiki's says why the put rested there.
    h.reply = { ...h.reply, layer: "personal" };
    expect((await prose(said("put", "title=T", "text=x"))).out).not.toContain("no writer's seat");
    h.reply = { ...h.reply, bag: "lar:///ha.ka.ba/wikis/notes/personal" };
    expect((await prose(said("put", "title=T", "text=x"))).out).toContain("your personal layer, which reaches nobody but you");
    // The heads the put landed at ride back as the base: a write lands at the heads it read (a-write-never-refuses-a-moved-page).
    expect(landed.out).toContain("  base: heads:ab");
    h.reply = { decision: "conflict", hash: "sha256-live", changed: [], ...by("engine.record.puts") };
    const conflict = await run(line("put", "title=T", "fields={\"a\":\"b\"}", "base=sha256-old"));
    expect(conflict).toMatchObject({ exit: 4, printed: { ok: false, error: { code: "conflict", message: expect.stringContaining("kept moving") }, data: { hash: "sha256-live" } } });
    h.reply = { decision: "exists", hash: "sha256-live", changed: [], ...by("engine.record.puts") };
    const exists = await run(line("put", "title=Room 4", "text=x", "create=true"));
    expect(exists).toMatchObject({ exit: 4, printed: { error: { code: "conflict", message: expect.stringContaining("`lares get title='Room 4' aperture=measure`") } } });
  });

  test("RED: a receipt names the full place that took the write, and no face number stands beside it", async () => {
    h.reply = { title: "lar:///a.b.c/x", address: "lar:///a.b.c/x", stands: "mara:lar:///a.b.c/x", face: 1, decision: "put", created: true, changed: ["text"], bag: "lar:///ha.ka.ba/wikis/daemon/working", ...by("engine.record.puts") };
    const landed = await prose(said("put", "title=lar:///a.b.c/x", "text=x"));
    expect(landed.out).toContain("put: mara:lar:///a.b.c/x\n");
    expect(landed.out).not.toContain("(face h");
    h.reply = { ...h.reply, stands: undefined };
    speakFacesBy((face) => (face === 1 ? "engineer" : null));
    expect((await prose(said("put", "title=lar:///a.b.c/x", "text=x"))).out).toContain("(engineer@daemon)");
    speakFacesBy(() => null);
  });

  test("a delete's receipt: removed 0, absent 3, a family refusal 4 with its name and the consequence it read", async () => {
    h.reply = { title: "lar:///t/x", decision: "removed", tombstoned: ["lar:///t/x", "lar:///t/x#/b"], ...by("engine.record.removes") };
    expect(await run(line("delete", "title=lar:///t/x", "family=true"))).toMatchObject({ exit: 0, printed: { ok: true, data: { tombstoned: ["lar:///t/x", "lar:///t/x#/b"] } } });
    h.reply = { decision: "absent", tombstoned: [], ...by("engine.record.removes") };
    expect((await run(line("delete", "title=T"))).exit).toBe(3);
    h.reply = { title: "lar:///t/x", decision: "refused", refusal: "tiddler-delete-in-a-family", why: "tiddler-delete-in-a-family: \"lar:///t/x\" stands as a meme root of lar:///t/x", tombstoned: [],
      consequence: { position: "root", family: "lar:///t/x", acts: [{ title: "lar:///t/x", act: "tombstone" }, { title: "lar:///t/x#/b", act: "tombstone" }], leaves: [], orphans: [], refusals: [] }, ...by("engine.record.removes") };
    expect(await run(line("delete", "title=lar:///t/x"))).toMatchObject({ exit: 4, printed: { ok: false, error: { code: "verb-error", hint: "refusal: tiddler-delete-in-a-family", message: expect.stringContaining("tiddler-delete-in-a-family:") },
      data: { decision: "refused", consequence: { position: "root", acts: [{ title: "lar:///t/x" }, { title: "lar:///t/x#/b" }] } } } });
  });

  test("a rename's receipt: renamed 0 with its relinks, absent 3, conflict 4, a refusal 4 with its name", async () => {
    h.reply = { title: "Old", to: "New", decision: "renamed", relinked: ["Child"], forwarder: "Old", ...by("engine.record.renames") };
    expect(await run(line("rename", "title=Old", "to=New"))).toMatchObject({ exit: 0, printed: { ok: true, data: { relinked: ["Child"] } } });
    const said_ = await prose(said("rename", "title=Old", "to=New"));
    expect(said_.out).toBe("renamed: Old -> New\n  forwarder stands at Old\n  relinked Child\n");
    h.reply = { decision: "absent", ...by("engine.record.renames") };
    expect((await run(line("rename", "title=Old", "to=New"))).exit).toBe(3);
    h.reply = { decision: "conflict", hash: "sha256-live", ...by("engine.record.renames") };
    expect((await run(line("rename", "title=Old", "to=New"))).exit).toBe(4);
    h.reply = { decision: "refused", refusal: "rename-target-stands", why: "rename-target-stands: \"New\" already stands; run `lares delete title=New` first", ...by("engine.record.renames") };
    expect(await run(line("rename", "title=Old", "to=New"))).toMatchObject({ exit: 4, printed: { ok: false, error: { code: "verb-error", hint: "refusal: rename-target-stands", message: expect.stringContaining("lares delete title=New") } } });
  });

  test("a dry answer prints whole: nothing landed, every key reads", async () => {
    h.reply = { has: "<<~ has name=`T` params=`dry/true`>>", dry: true, title: "T", decision: "put", bag: "lar:///ha.ka.ba/wikis/daemon/working", ...by("engine.record.puts") };
    const r = await prose(said("put", "title=T", "text=x", "mu=pentacle"));
    expect(r.exit).toBe(0);
    expect(r.out.split("\n")[0]).toBe("<<~ has name=`T` params=`dry/true`>>");
    expect(r.out).toContain("dry: true\n");
    expect(r.out).toContain("decision: put\n");
  });

  test("an answer from a carrier with no printer of its own prints its has line, then its data one key per line", async () => {
    h.reply = { has: "<<~ has name=`cast`>>", title: "lar:///ha.ka.ba/x", count: 2, carrier: { carrier: "lar:///oracle.cast.draws" } };
    const r = await prose(said("lar:///oracle.cast.draws", "query=q"));
    expect(r.exit).toBe(0);
    expect(r.out.split("\n").slice(0, 3)).toEqual(["<<~ has name=`cast`>>", "title: lar:///ha.ka.ba/x", "count: 2"]);
  });

  test("a vessel refusal names itself: its code leads the hint, and the exit names its class", async () => {
    h.refuse = "family-carriage-derives: \"lar:///t/x\" stands as a meme root and this put moves `type`";
    expect(await run(line("put", "title=lar:///t/x", "text=x"))).toMatchObject({ exit: 4, printed: { ok: false, error: { code: "verb-error", hint: "refusal: family-carriage-derives" } } });
    h.refuse = "filter-malformed: Missing ] in filter expression (in \"[tag[x\")";
    expect(await run(line("get", "filter=[tag[x"))).toMatchObject({ exit: 4, printed: { error: { hint: "refusal: filter-malformed" } } });
    h.refuse = "cap-denied: read on lar:///ha.ka.ba/wikis/daemon/working required (no-grant)";
    expect(await run(line("get", "title=T"))).toMatchObject({ exit: 5, printed: { error: { code: "cap-denied" } } });
    // The vessel's own field names a refusal whose message leads with plain words.
    h.refuse = 'no journal entry carries the kind "x"'; h.refuseAs = "unknown-kind";
    try { expect(await run(line("get", "title=T"))).toMatchObject({ exit: 2, printed: { error: { code: "unknown-kind" } } }); } finally { h.refuseAs = null; }
  });

  test("a visit names the face it read: the address rides as spoken, and an answer naming no face carries none", async () => {
    h.reply = { title: "T", tiddler: { fields: { title: "T", text: "w" }, hash: "h", textHash: "t", bag: "b", position: "plain" }, face: 0, worn: 1, visit: true, ...by("engine.record.reads") };
    const { printed } = await run(line("get", "title=mara:lar:///#T"));
    expect(printed["data"]).toMatchObject({ face: 0, worn: 1, visit: true });
    expect(h.calls).toEqual([call("get", { title: "mara:lar:///#T" })]);
    h.reply = { recipe: "default", working: "w", layers: [] };
    expect((await run(argv("wiki", ["status"], { recipe: "default" }))).printed["data"]).not.toHaveProperty("face");
  });
});

describe("no silent loss: a write whose save cannot seal answers owed, never a bare ok", () => {
  // The live house (2026-11-25): face 1's put answered ok while its save refused `signer-refused` and evaporated at the
  // next down. A write whose words rest nowhere answers `rested: false`, and every door reads that as owed.
  const owed = { rested: false, restCode: "refused", restWhy: "\"T\": the disk took no word" };
  test("a put the vessel answers owed exits owed, keeps its receipt in data and says why nothing rests", async () => {
    h.reply = { decision: "put", hash: "sha256-new", changed: ["text"], bag: "lar:///ha.ka.ba/wikis/lararium/working", ...by("engine.record.puts") };
    h.rest = owed;
    const put = await run(line("put", `title=${wikiTitle("lararium", "T")}`, "text=x"));
    expect(put).toMatchObject({ exit: 6, printed: { ok: false, error: { code: "owed", message: expect.stringContaining("the disk took no word") }, data: { decision: "put", ...owed } } });
  });
  test("one path for every door: readVerbOutcome reads an owed answer as a refusal by code owed, the receipt kept beside it", async () => {
    const { readVerbOutcome } = await import("../src/verb-result.js");
    const read = readVerbOutcome({ status: "done", requestId: "r", results: { summary: { ok: true, output: { decision: "put", ...owed } } } });
    expect(read).toMatchObject({ ok: false, code: "owed", output: { decision: "put", ...owed }, error: expect.stringMatching(/^owed: .*the disk took no word/) });
    expect(readVerbOutcome({ status: "done", requestId: "r", results: { summary: { ok: true, output: { decision: "noop" } } } })).toMatchObject({ ok: true });
    // Words the disk refused wait sealed in the vessel: the line says so, and never tells a person to send them again.
    const waits = readVerbOutcome({ status: "done", requestId: "r", results: { summary: { ok: true, output: { decision: "put", rested: false, restCode: "waits", restWhy: "\"T\": The disk took no word" } } } });
    expect(waits).toMatchObject({ ok: false, code: "owed", error: "waits: \"T\": The disk took no word. Keep your words until then." });
    // A title no layer keeps owes nothing: the engine holds it by design.
    expect(readVerbOutcome({ status: "done", requestId: "r", results: { summary: { ok: true, output: { decision: "put", rested: false, restCode: "unrouted" } } } })).toMatchObject({ ok: true });
  });
  test("a delete the vessel answers owed exits owed too; a put that rests stays ok", async () => {
    h.reply = { decision: "removed", tombstoned: ["T"], ...by("engine.record.removes") };
    h.rest = owed;
    expect(await run(line("delete", "title=T", "recipe=lararium"))).toMatchObject({ exit: 6, printed: { ok: false, error: { code: "owed" } } });
    h.rest = null;
    h.reply = { decision: "put", hash: "sha256-new", changed: ["text"], ...by("engine.record.puts") };
    expect(await run(line("put", `title=${wikiTitle("lararium", "T")}`, "text=x"))).toMatchObject({ exit: 0, printed: { ok: true } });
  });
});

describe("a get by filter answers in pages", () => {
  test("all=true follows the cursor to the end and joins the pages; a bare call asks one page", async () => {
    const pages: Record<string, Record<string, unknown>> = {
      "": { recipe: "default", filter: "[tag[x]]", titles: ["a", "b"], total: 5, next: "2.aaaaaaaaaaaaaaaa", asOf: "aaaaaaaaaaaaaaaa", ...by("engine.filter.pages") },
      "2.aaaaaaaaaaaaaaaa": { recipe: "default", filter: "[tag[x]]", titles: ["c", "d"], total: 5, next: "4.aaaaaaaaaaaaaaaa", asOf: "aaaaaaaaaaaaaaaa", ...by("engine.filter.pages") },
      "4.aaaaaaaaaaaaaaaa": { recipe: "default", filter: "[tag[x]]", titles: ["e"], total: 5, next: null, asOf: "aaaaaaaaaaaaaaaa", ...by("engine.filter.pages") },
    };
    const after = (args: Record<string, unknown>): unknown => (args["params"] as Record<string, unknown>)["after"];
    h.replyFor = (args) => pages[String(after(args) ?? "")]!;
    const all = await run(line("get", "filter=[tag[x]]", "all=true"));
    expect(h.calls.map((c) => after(c.args))).toEqual([undefined, "2.aaaaaaaaaaaaaaaa", "4.aaaaaaaaaaaaaaaa"]);
    expect(h.calls.every((c) => c.verb === "call" && (c.args["params"] as Record<string, unknown>)["filter"] === "[tag[x]]")).toBe(true);
    expect(all.printed["data"]).toMatchObject({ titles: ["a", "b", "c", "d", "e"], total: 5, next: null, pages: 3 });
    h.calls.length = 0;
    const one = await run(line("get", "filter=[tag[x]]"));
    expect(h.calls).toHaveLength(1);
    expect(one.printed["data"]).toEqual(pages[""]);
  });

  test("the lines lens prints grep-shaped: each matching line under its full title, the page count on stderr", async () => {
    const title = "lar:///ha.ka.ba/memory/state/handoff";
    h.reply = { recipe: "default", filter: "[tag[x]]", entries: [{ title, fields: {}, lines: [{ n: 4, text: "The floor is green." }, { n: 9, text: "x".repeat(8), cut: true }], matches: 2 }], total: 1, next: null, asOf: "0123456789abcdef", ...by("engine.filter.pages") };
    const r = await prose(said("get", "filter=[tag[x]]", "match= is "));
    expect(r.exit).toBe(0);
    expect(h.calls).toEqual([call("get", { filter: "[tag[x]]", match: " is " })]);
    expect(r.out).toBe(`${title}\tmatches=2\n  4:\tThe floor is green.\n  9:\t${"x".repeat(8)}…\n`);
    expect(r.err).toEqual(["1 of 1"]);
  });
});

describe("a get by title answers on a gradient", () => {
  const ROOT_LINE = "<<~ has name=`lar:///t/x` params=`recipe/default type/text/memetic-wikitext+tiddlywiki position/root slots/2 bytes/10 base/sha256:9`>>";
  const slots = [{ slot: "#/a", bytes: 4, first: "a" }, { slot: "#/b", bytes: 6, first: "b" }];
  const paramsOf = (args: Record<string, unknown>): Record<string, unknown> => (args["params"] as Record<string, unknown>) ?? {};
  const answer = (args: Record<string, unknown>): Record<string, unknown> => {
    const params = paramsOf(args);
    const base = { recipe: "default", title: "lar:///t/x", lens: "meme", ...by("engine.record.reads") };
    if (params["aperture"] !== "arc") {
      return { has: `${ROOT_LINE}\n<<~ has name=\`#/a\` params=\`bytes/4 ~ a\`>>\n<<~ has name=\`#/b\` params=\`bytes/6 ~ b\`>>`, ...base,
        meme: { uri: "lar:///t/x", canonicalHash: "sha256:9", bytes: 10, slots }, aperture: { asked: null, applied: "measure", why: "runs past one page" }, next: { aperture: "arc" } };
    }
    const second = params["after"] === "1.0123456789abcdef";
    return { has: ROOT_LINE, ...base, meme: { uri: "lar:///t/x", text: second ? "BBBBBB" : "AAAA", canonicalHash: "sha256:9", bytes: 10, slots, page: { page: second ? 2 : 1, pages: 2 } },
      aperture: { asked: "arc", applied: "arc", why: "the whole carrier, cut on slot boundaries" }, next: second ? null : { aperture: "arc", after: "1.0123456789abcdef" } };
  };

  test("RED: past a page, a get with no aperture writes the has-stack on stdout (never a cut carrier) and stderr names aperture=arc", async () => {
    h.replyFor = answer;
    const r = await prose(said("get", "title=lar:///t/x"));
    expect(r.exit).toBe(0);
    expect(r.out).toBe(`${ROOT_LINE}\n<<~ has name=\`#/a\` params=\`bytes/4 ~ a\`>>\n<<~ has name=\`#/b\` params=\`bytes/6 ~ b\`>>\n`);
    expect(r.err).toEqual(["base: sha256:9", "size: 10 bytes", "aperture: measure (runs past one page)", expect.stringMatching(/aperture=arc reads the whole carrier/)]);
  });

  test("RED: aperture=arc follows the pages and writes the whole carrier on stdout, the root's has line on stderr; json=true carries it joined", async () => {
    h.replyFor = answer;
    const r = await prose(said("get", "title=lar:///t/x", "aperture=arc"));
    expect(r.out).toBe("AAAABBBBBB");
    expect(r.err[0]).toBe(ROOT_LINE);
    expect(h.calls.map((c) => paramsOf(c.args)["after"])).toEqual([undefined, "1.0123456789abcdef"]);
    expect(h.calls.map((c) => c.verb)).toEqual(["call", "call"]);
    h.calls.length = 0;
    const env = await run(line("get", "title=lar:///t/x", "aperture=arc"));
    expect(env.printed["data"]).toMatchObject({ has: ROOT_LINE, lens: "meme", meme: { text: "AAAABBBBBB", canonicalHash: "sha256:9" }, next: null });
    // A joined read echoes the join, never the first page's `page 1 of N`.
    expect((env.printed["data"] as { aperture: { why: string } }).aperture.why).toMatch(/2 pages joined/);
  });

  test("CONTROL: a record prints as a .tid reads, its has line first on stderr", async () => {
    h.reply = { has: "<<~ has name=`Note` params=`recipe/default position/plain bytes/5 base/sha256-aa`>>", recipe: "default", title: "Note", lens: "record",
      tiddler: { fields: { title: "Note", text: "words" }, hash: "sha256-aa", textHash: "sha256-bb", bag: null, position: "plain" }, aperture: { asked: null, applied: "arc", why: "fits one page" }, next: null, ...by("engine.record.reads") };
    const r = await prose(said("get", "title=Note"));
    expect(r.out).toBe("title: Note\n\nwords\n");
    expect(r.err).toEqual(["<<~ has name=`Note` params=`recipe/default position/plain bytes/5 base/sha256-aa`>>", "base: sha256-aa"]);
  });

  test("a miss answers as a miss: ok false, code not-found, and no hit-shaped title field in the data", async () => {
    h.reply = { recipe: "default", title: "T", tiddler: null, ...by("engine.record.reads") };
    const r = await run(line("get", "title=T"));
    expect(r).toMatchObject({ exit: 3, printed: { ok: false, error: { code: "not-found" } } });
    const data = (r.printed as { data?: Record<string, unknown> }).data ?? {};
    expect(data).not.toHaveProperty("title");
    expect(data).not.toHaveProperty("tiddler");
  });

  test("RED: a get, a delete and a rename that miss print the vessel's own words, and the data carries the miss a program reads", async () => {
    const miss = { kind: "beneath-only", beneath: { count: 1, names: ["api"] }, words: "no meme/tiddler at T in this copy; 1 meme/tiddler beneath: api" };
    h.reply = { recipe: "default", title: "T", tiddler: null, miss, ...by("engine.record.reads") };
    expect(await run(line("get", "title=T"))).toMatchObject({ exit: 3, printed: { error: { code: "not-found", message: miss.words }, data: { miss } } });
    h.reply = { recipe: "default", title: "T", decision: "absent", miss, ...by("engine.record.removes") };
    expect(await run(line("delete", "title=T"))).toMatchObject({ exit: 3, printed: { error: { message: miss.words } } });
    h.reply = { recipe: "default", title: "T", to: "U", decision: "absent", miss, ...by("engine.record.renames") };
    expect(await run(line("rename", "title=T", "to=U"))).toMatchObject({ exit: 3, printed: { error: { message: miss.words } } });
  });

  test("an absent record exits not-found, and the family listing (meme=true, no title) answers its roots", async () => {
    h.reply = { recipe: "default", title: "T", tiddler: null, ...by("engine.record.reads") };
    expect(await run(line("get", "title=T"))).toMatchObject({ exit: 3, printed: { ok: false, error: { code: "not-found" } } });
    h.reply = { recipe: "default", roots: [{ uri: "lar:///t/x", canonicalHash: "sha256:9" }], ...by("engine.record.reads") };
    expect(await run(line("get", "meme=true"))).toMatchObject({ exit: 0, printed: { ok: true, data: { roots: [{ uri: "lar:///t/x" }] } } });
    expect(h.calls.at(-1)).toEqual(call("get", { meme: "true" }));
  });
});

/**
 * THE COMPOSITION VERDICT REACHES THE OPERATOR WHO ASKED FOR IT.
 *
 * `readCarrierShape` reads a fault that exists NOWHERE in the records it composes: a guest pastes a whole framed carrier into an
 * `ahu` section, the child's bytes read as a legal carrier, the root's bytes read as a legal carrier, and `expandRefs` joins them
 * into an illegal one carrying TWO text frames where only the first verifies (`child-grade-decision.mem` #/measured entries 11, 13).
 * The door reads a carrier answered in one page (its `shape`, where it faults), and the CLI reads a carrier `aperture=arc` joined
 * from pages. IT REPORTS RATHER THAN REFUSES: the bytes still land, and the fault reaches both channels with a non-zero exit.
 */
describe("a get aperture=arc reads the composition it carries", () => {
  /** A clean carrier at its full floor, minted here and stamped by the house's own normalizer (no canon read). */
  const CLEAN = normalizeMemeSource([
    `<<!DOCTYPE type=\`memetic-wikitext+tiddlywiki\` spec=\`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext\`>>`, ``,
    `<<^ code=\`&#x0001;\` namespace=\`&#x2299;\` from=\`?\` to=\`lar:///t/clean\`>>`, `<<^ code=\`&#x0002;\`>>`, ``,
    "```toml meta", `type     = "text/memetic-wikitext+tiddlywiki"`, `uri-path = "t/clean"`, "```", ``,
    "<<~ ahu slot=`#/a`>>", ``, `! a`, ``, `one clean body`, ``, "<<~/ahu>>", ``,
    `<<^ code=\`&#x0003;\`>>`, ``, `<<^ code=\`&#x0004;\` to=\`?\`>>`, ``,
  ].join("\n")).text;
  const HEAD = [
    `<<!DOCTYPE type=\`memetic-wikitext+tiddlywiki\` spec=\`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext\`>>`,
    ``,
    `<<^ code=\`&#x0001;\` namespace=\`&#x2299;\` from=\`?\` to=\`lar:///t/two-heads\`>>`,
    `<<^ code=\`&#x0002;\`>>`,
    ``,
  ].join("\n");
  const FIRST = HEAD + ["```toml meta", `type     = "text/memetic-wikitext+tiddlywiki"`, `uri-path = "t/two-heads"`, "```", ``, `body one`, ``, ``].join("\n");
  const SECOND = [`<<^ code=\`&#x0002;\`>>`, ``, `body two`, ``, `<<^ code=\`&#x0003;\` bcc=\`ni:///sha-256;AAAA\`>>`, `<<^ code=\`&#x0004;\` to=\`?\`>>`, ``].join("\n");
  const TWO_FRAMES = FIRST + SECOND;
  const TORN = FIRST;
  /** A carrier answered in pages: the door hands back each page and the cursor of the one behind. */
  const paged = (pages: readonly string[], shape?: { check: string; faults: string[] }) => (args: Record<string, unknown>): Record<string, unknown> => {
    const after = (args["params"] as Record<string, unknown>)["after"];
    const at = typeof after === "string" ? Number(after.split(".")[0]) : 0;
    const last = at + 1 >= pages.length;
    return {
      has: "<<~ has name=`lar:///t/two-heads` params=`recipe/default base/sha256:9`>>", recipe: "default", title: "lar:///t/two-heads", lens: "meme",
      meme: { uri: "lar:///t/two-heads", text: pages[at], canonicalHash: "sha256:9", bytes: 9, slots: [], ...(pages.length > 1 ? { page: { page: at + 1, pages: pages.length } } : {}) },
      aperture: { asked: "arc", applied: "arc", why: "the whole carrier" }, next: last ? null : { aperture: "arc", after: `${at + 1}.0123456789abcdef` },
      ...(shape ? { shape } : {}), ...by("engine.record.reads"),
    };
  };
  const read = async (): Promise<{ code: number; out: string; err: string }> => {
    const r = await prose(said("get", "title=lar:///t/two-heads", "aperture=arc"));
    return { code: r.exit, out: r.out, err: r.err.join("\n") };
  };

  test("★ RED — a carrier aperture=arc joins from pages carrying TWO text frames reaches the operator's channel, and the bytes still land ★", async () => {
    h.replyFor = paged([FIRST, SECOND]);
    const r = await read();
    expect(r.err).toMatch(/2 text frames stand where the grammar admits one/);
    expect(r.out).toBe(TWO_FRAMES);
    expect(r.code).not.toBe(0);
  });

  test("the fault rides the json=true channel too: `ok` names the act, the exit names the reading", async () => {
    h.replyFor = paged([FIRST, SECOND]);
    const env = await run(line("get", "title=lar:///t/two-heads", "aperture=arc"));
    const data = env.printed["data"] as { meme: { text: string }; shape?: { faults: string[] } };
    expect(data.shape?.faults.join(" ")).toMatch(/2 text frames stand where the grammar admits one/);
    expect(env.printed["ok"]).toBe(true);
    expect(data.meme.text).toBe(TWO_FRAMES);
    expect(env.exit).not.toBe(0);
  });

  test("whole pages join to the framed carrier's UTF-8 bytes", async () => {
    const cut = Math.floor(CLEAN.length / 2);
    h.replyFor = paged([CLEAN.slice(0, cut), CLEAN.slice(cut)]);
    const result = await read();
    expect(Buffer.from(result.out, "utf8")).toEqual(Buffer.from(CLEAN, "utf8"));
    expect(result.code).toBe(0);
  });

  test("a carrier answered in one page carries the door's own reading; the CLI names it and exits non-zero", async () => {
    h.replyFor = paged([TWO_FRAMES], { check: "unchecked", faults: ["2 text frames stand where the grammar admits one"] });
    const r = await read();
    expect(r.err).toMatch(/2 text frames stand where the grammar admits one/);
    expect(r.out).toBe(TWO_FRAMES);
    expect(r.code).not.toBe(0);
  });

  test("CONTROL: a clean carrier reads silently and BYTE-IDENTICALLY; no ⚠ line rides stderr", async () => {
    h.replyFor = paged([CLEAN]);
    const r = await read();
    expect(r.code).toBe(0);
    expect(r.err).not.toMatch(/⚠/);
    expect(r.out).toBe(CLEAN);
  });

  test("CONTROL: a TORN frame reads DISTINCT from a two-frame smuggle — truncated is never unchecked", async () => {
    h.replyFor = paged([TORN, ""]);
    const torn = await read();
    expect(torn.err).toMatch(/the frame opens and never closes — STX stands without ETX/);
    expect(torn.err).not.toMatch(/2 text frames/);
    h.replyFor = paged([FIRST, SECOND]);
    const two = await read();
    expect(two.err).not.toMatch(/opens and never closes/);
  });
});

describe("a get aperture=arc answers the carrier through a pipe (the carrier-first law)", () => {
  const reply = { has: "<<~ has name=`lar:///t/x` params=`recipe/default base/sha256:9`>>", recipe: "default", title: "lar:///t/x", lens: "meme",
    meme: { uri: "lar:///t/x", text: "<<^ code=`&#x0001;`>> body\n", canonicalHash: "sha256:9", bytes: 27, slots: [] },
    aperture: { asked: null, applied: "arc", why: "fits one page" }, next: null, ...by("engine.record.reads") };

  test("★ through a pipe, a aperture=arc get answers the CARRIER on stdout and the has line and base on stderr ★", async () => {
    h.reply = reply;
    const r = await prose(piped("get", "title=lar:///t/x", "aperture=arc"), true);
    expect(r.exit).toBe(0);
    expect(r.out).toBe("<<^ code=`&#x0001;`>> body\n");
    expect(r.err.slice(0, 2)).toEqual(["<<~ has name=`lar:///t/x` params=`recipe/default base/sha256:9`>>", "base: sha256:9"]);
  });

  test("CONTROL: `json=true` asks for the envelope, the daemon's answer verbatim; a get with no mu answers a pipe in prose, the carrier, too", async () => {
    h.reply = reply;
    expect(JSON.parse((await prose(piped("get", "title=lar:///t/x", "aperture=arc", "json=true"), true)).out)["data"]).toEqual(reply);
    expect(JSON.parse((await prose(piped("get", "title=lar:///t/x", "json=true"), true)).out)["data"]).toEqual(reply);
    expect((await prose(piped("get", "title=lar:///t/x"), true)).out.startsWith("{")).toBe(false);
  });

  test("through a pipe, an absent meme refuses in prose on stderr and leaves stdout empty, so a redirect never saves an error as a meme", async () => {
    h.reply = { recipe: "default", title: "lar:///t/x", lens: "meme", tiddler: null, ...by("engine.record.reads") };
    const r = await prose(piped("get", "title=lar:///t/x", "aperture=arc"), true);
    expect(r.exit).toBe(3);
    expect(r.out).toBe("");
    expect(r.err.join(" ")).toMatch(/no meme\/tiddler at lar:\/\/\/t\/x/);
  });
});

/**
 * TEXT ALONE: `lares get title=<title> form=text` answers the
 * text's own bytes on stdout and nothing else, a terminal or a pipe alike, the has line and base on stderr; `aperture=arc form=text`
 * keeps the carrier contract (the whole carrier, its pages joined), a slot answers its span, and an answer carrying no text
 * refuses by name.
 */
describe("a get form=text answers the text alone", () => {
  const NOTE_LINE = "<<~ has name=`Note` params=`recipe/default position/plain bytes/5 base/sha256-aa`>>";
  const record = { has: NOTE_LINE, recipe: "default", title: "Note", lens: "record",
    tiddler: { fields: { title: "Note", tags: "memory", text: "words" }, hash: "sha256-aa", textHash: "sha256-bb", bag: "lar:///ha.ka.ba/wikis/daemon/working", position: "plain" },
    aperture: { asked: "arc", applied: "arc", why: "asked: the record with its text" }, next: null, ...by("engine.record.reads") };

  test("★ RED: through a pipe, a record's text alone rides stdout, byte for byte with no added newline; the has line and base ride stderr ★", async () => {
    h.reply = record;
    const r = await prose(piped("get", "title=Note", "form=text"), true);
    expect(r.exit).toBe(0);
    expect(r.out).toBe("words");
    expect(r.err.slice(0, 2)).toEqual([NOTE_LINE, "base: sha256-aa"]);
    expect(h.calls.at(-1)).toEqual(call("get", { title: "Note", form: "text" }));
  });

  test("RED: aperture=arc form=text writes the recomposed carrier whole, its pages followed and joined; a slot writes its span", async () => {
    const pages = (args: Record<string, unknown>): Record<string, unknown> => {
      const params = args["params"] as Record<string, unknown>;
      const second = params["after"] === "1.0123456789abcdef";
      if (params["slot"] === "#/a") return { has: "<<~ has name=`lar:///t/x#/a` params=`base/partial:#/a:sha256:9`>>", recipe: "default", title: "lar:///t/x", lens: "meme",
        meme: { uri: "lar:///t/x", slotText: "the a span\n", canonicalHash: "sha256:9", bytes: 10, slots: [], slot: "#/a" }, aperture: { asked: null, applied: "arc", why: "one slot" }, next: null, ...by("engine.record.reads") };
      return { has: "<<~ has name=`lar:///t/x` params=`base/sha256:9`>>", recipe: "default", title: "lar:///t/x", lens: "meme",
        meme: { uri: "lar:///t/x", text: second ? "BBBBBB" : "AAAA", canonicalHash: "sha256:9", bytes: 10, slots: [], page: { page: second ? 2 : 1, pages: 2 } },
        aperture: { asked: "arc", applied: "arc", why: "the whole carrier, cut on slot boundaries" }, next: second ? null : { aperture: "arc", after: "1.0123456789abcdef" }, ...by("engine.record.reads") };
    };
    h.replyFor = pages;
    const whole = await prose(piped("get", "title=lar:///t/x", "aperture=arc", "form=text"), true);
    expect(whole.out).toBe("AAAABBBBBB");
    expect(h.calls.map((c) => (c.args["params"] as Record<string, unknown>)["after"])).toEqual([undefined, "1.0123456789abcdef"]);
    h.calls.length = 0;
    const slot = await prose(piped("get", "title=lar:///t/x", "slot=#/a", "aperture=arc", "form=text"), true);
    expect(slot.out).toBe("the a span\n");
    expect(slot.err[0]).toBe("<<~ has name=`lar:///t/x#/a` params=`base/partial:#/a:sha256:9`>>");
  });

  test("RED: a pointer whose body rode no text refuses text-unread (exit 2) and leaves stdout empty, naming the pointer's cure", async () => {
    h.reply = { has: "<<~ has name=`Pic` params=`recipe/default _canonical_uri/https://x.example/p.txt`>>", recipe: "default", title: "Pic", lens: "record",
      tiddler: { fields: { title: "Pic", _canonical_uri: "https://x.example/p.txt" }, hash: "sha256-cc", textHash: null, bag: null, position: "plain" },
      aperture: { asked: "arc", applied: "measure", why: "a web2 `_canonical_uri` names the body and the door never fetches it (web3 only)" }, next: null,
      pointer: { uri: "https://x.example/p.txt", body: "owed", owes: "a web2 address names the body and the door never fetches it", cure: "fetch the bytes by hand, stage them into the content tier" }, ...by("engine.record.reads") };
    const r = await prose(piped("get", "title=Pic", "form=text"), true);
    expect(r.exit).toBe(2);
    expect(r.out).toBe("");
    expect(r.err.join(" ")).toMatch(/text-unread: Pic answered no text alone: the pointer's body rode no text \(a web2 address names the body.*\); fetch the bytes by hand/);
  });

  test("RED: a carrier that answered its has-stack under form=text refuses text-unread, naming the whole read as a runnable call", async () => {
    h.reply = { has: "<<~ has name=`lar:///t/x` params=`slots/2`>>", recipe: "default", title: "lar:///t/x", lens: "meme",
      meme: { uri: "lar:///t/x", canonicalHash: "sha256:9", bytes: 10, slots: [] }, aperture: { asked: null, applied: "measure", why: "runs past one page" }, next: { aperture: "arc" }, ...by("engine.record.reads") };
    const r = await prose(piped("get", "title=lar://kahu/t/x", "form=text"), true);
    expect(r.exit).toBe(2);
    expect(r.out).toBe("");
    expect(r.err.join(" ")).toContain("`lares get title=lar://kahu/t/x aperture=arc form=text` reads the whole carrier");
  });

  test("CONTROL: `json=true` beside form=text keeps the envelope, the daemon's answer verbatim", async () => {
    h.reply = record;
    const r = await prose(piped("get", "title=Note", "form=text", "json=true"), true);
    expect(JSON.parse(r.out)["data"]).toEqual(record);
  });
});

describe("a put's host crossings fold into its params", () => {
  test("file=<path> reads the host file's words as the text; text= beside file= refuses before the wire", async () => {
    const dir = mkdtempSync(join(tmpdir(), "call-door-"));
    try {
      const file = join(dir, "body.mem");
      writeFileSync(file, "alpha\n\n", "utf8");
      h.reply = { title: "lar:///t/x", decision: "put", hash: "sha256:r", landed: [], kept: [], tombstoned: [], warnings: [], ...by("engine.record.puts") };
      expect((await run(line("put", "title=lar:///t/x", `file=${file}`))).exit).toBe(0);
      expect(h.calls.at(-1)).toEqual(call("put", { title: "lar:///t/x", text: "alpha\n\n" }));
      expect((await run(line("put", "title=lar:///t/x", "slot=#/a", `file=${file}`, "base=partial:#/a:sha256:old", "bag=b"))).exit).toBe(0);
      expect(h.calls.at(-1)).toEqual(call("put", { title: "lar:///t/x", slot: "#/a", text: "alpha\n\n", base: "partial:#/a:sha256:old", bag: "b" }));
      const twoSources = await run(line("put", "title=lar:///t/x", "text=x", `file=${file}`));
      expect(twoSources).toMatchObject({ exit: 2, printed: { error: { code: "usage", message: expect.stringContaining("name one text source") } } });
      expect(h.calls).toHaveLength(2);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test("a field patch carries no text and never waits on stdin; text= carries the words", async () => {
    h.reply = { decision: "put", changed: ["status"], hash: "sha256-x", ...by("engine.record.puts") };
    expect((await callPlan(parseArgs(["put", "title=T", "fields={\"status\":\"done\"}"]), NO_SOURCES)).plan).toEqual(call("put", { title: "T", fields: "{\"status\":\"done\"}" }));
  });
});
