/**
 * console-door — THE `lares` DOOR ON THE PAGE (lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-console-door).
 *
 * A person at the browser's console calls `lares("vessel", "read")`: the CLI's own argv, one string per word. The door answers
 * a Promise of the CLI's `json=true` shape (`{ok, data}` or `{ok: false, error: {code, message}}`) and never rejects. It holds no
 * list of its own: the lines come from the page's table and from the vessel worker's own `help` over the page's port.
 *
 *   D1 RED   a verb the vessel holds resolves `{ok: true, data}` with the vessel's answer; a refusal the vessel names
 *            resolves `{ok: false, error: {code, message}}` under the refusal's own name. CONTROL: the door never rejects.
 *   D2 RED   `help` lists the lines the live tables hold and nothing else, each with its holder; every listed verb
 *            dispatches. A line the vessel holds and cannot run now reads under `waits` with its reason, so a fresh floor
 *            and a joined face read differently with no second list.
 *   D3 RED   a verb this vessel cannot hold refuses BY NAME with its reason: the host shim's verbs (`up`, `down`, `build`,
 *            `found`, `logs`), a verb that needs an inbound socket, a verb that takes a hand. CONTROL: an unknown word
 *            refuses `verb-not-held` and points at `help`.
 *   D4 RED   NO SECRET RIDES THE CONSOLE: a word past a held verb's path refuses `usage`, never crosses the port, and never
 *            reads back in the refusal's own message.
 *   D5 RED   ONE CALL FORM: argv strings. A single spaced string and a non-string refuse `usage` and name the form.
 *            CONTROL: `json=true` names what the door always answers and changes nothing.
 *   D6       the door seats on its target as `lares`, and a later write does not replace it.
 *   D7       a tab no vessel worker greets still answers: its `help` lists the page's own lines and says why the vessel's
 *            are absent.
 *   D8 RED   `vessel read` answers what the page knows beside the vessel's reading, and still answers it where no vessel
 *            worker greets the tab or the vessel refuses: the ask a page shows reads there either way.
 */
import { expect, test } from "vitest";
import { ConsoleRefused, standConsoleVerbs, type ConsoleHelp } from "../src/console-verbs.js";
import { installConsoleDoor, readVesselBesidePage, standConsoleDoor } from "../src/console-door.js";

/** A vessel worker's side of the door, as the host stands it: its own table behind the port's `verb` call. */
function vesselOf(joined: boolean) {
  const crossed: string[][] = [];
  const table = standConsoleVerbs(() => [
    { path: ["vessel", "read"], summary: "read this vessel's standing", run: async () => ({ standing: joined ? "lit" : "floor" }) },
    { path: ["vault", "status"], summary: "read custody at rest", run: async () => ({ reading: joined ? "sealed" : "clear" }) },
    { path: ["vault", "lock"], summary: "drop the keys this tab's session holds",
      waits: () => joined ? null : ["nothing-to-lock", "no slot binds this browser's custody"] as const,
      run: async () => ({ locked: true }) },
  ]);
  return { crossed, verb: async (argv: readonly string[]): Promise<unknown> => { crossed.push([...argv]); return table.run(argv); } };
}

const doorOver = (vessel: ReturnType<typeof vesselOf> | null, pageLines: Parameters<typeof standConsoleVerbs>[0] = () => []) =>
  standConsoleDoor({ page: standConsoleVerbs(pageLines), vessel: () => vessel ? vessel.verb : null, vesselAbsent: () => "the vessel worker did not stand" });

test("D1 RED a held verb resolves {ok,data}; a named refusal resolves {ok:false,error:{code,message}}; CONTROL: the door never rejects", async () => {
  const lares = doorOver(vesselOf(false));
  expect(await lares("vessel", "read")).toEqual({ ok: true, data: { standing: "floor" } });
  const refused = await lares("vault", "lock");
  expect(refused).toEqual({ ok: false, error: { code: "nothing-to-lock", message: "nothing-to-lock: no slot binds this browser's custody" } });
  // CONTROL: a vessel whose port throws a nameless fault still resolves, under `error`.
  const broken = standConsoleDoor({ page: standConsoleVerbs(() => []), vessel: () => async () => { throw new Error("the port fell"); }, vesselAbsent: () => "" });
  await expect(broken("vessel", "read")).resolves.toMatchObject({ ok: false, error: { code: "verb-not-held" } });
  await expect(broken("help")).resolves.toMatchObject({ ok: true });
});

test("D2 RED help lists the live tables' lines alone, and a fresh floor and a joined face read differently with no second list", async () => {
  const pageLines = () => [{ path: ["vessel", "reset"], summary: "return this browser to its anon floor", run: async () => ({ asked: "reset" }) }];
  const floor = doorOver(vesselOf(false), pageLines), joined = doorOver(vesselOf(true), pageLines);
  type Held = { readonly entries: readonly { verb: string; holder: string }[]; readonly waits: ConsoleHelp["waits"] };
  const at = async (door: typeof floor): Promise<Held> => {
    const answer = await door("help");
    expect(answer.ok).toBe(true);
    return (answer as unknown as { data: Held }).data;
  };
  const fresh = await at(floor), face = await at(joined);
  expect(fresh.entries.map((e) => `${e.holder}:${e.verb}`)).toEqual(["page:help", "vessel:vault status", "vessel:vessel read", "page:vessel reset"]);
  expect(fresh.waits.map((w) => `${w.verb} (${w.code})`)).toEqual(["vault lock (nothing-to-lock)"]);
  expect(face.entries.map((e) => e.verb)).toEqual(["help", "vault lock", "vault status", "vessel read", "vessel reset"]);
  expect(face.waits).toEqual([]);
  // Every verb help lists dispatches: none answers `verb-not-held`.
  for (const entry of face.entries) {
    const answer = await joined(...entry.verb.split(" "));
    expect(answer.ok, `${entry.verb} dispatches`).toBe(true);
  }
  // A bare call reads as help.
  expect(await joined()).toEqual(await joined("help"));
});

test("D3 RED a verb this vessel cannot hold refuses by name with its reason; CONTROL: an unknown word refuses verb-not-held", async () => {
  const vessel = vesselOf(true);
  const lares = doorOver(vessel);
  for (const verb of ["up", "down", "build", "found", "logs"]) {
    const answer = await lares(verb);
    expect(answer, verb).toMatchObject({ ok: false, error: { code: "host-shim-verb" } });
    expect((answer as { error: { message: string } }).error.message, verb).toContain(`\`${verb}\``);
  }
  expect(await lares("vessel", "stand")).toMatchObject({ ok: false, error: { code: "needs-inbound-socket" } });
  expect(await lares("herm")).toMatchObject({ ok: false, error: { code: "needs-inbound-socket" } });
  expect(await lares("vault", "bind")).toMatchObject({ ok: false, error: { code: "hand-needed" } });
  expect(await lares("export")).toMatchObject({ ok: false, error: { code: "syncs-by-join" } });
  expect(await doorOver(null)("vault", "lock"), "a browser vessel holds no lock line: it locks as its last tab leaves").toMatchObject({ ok: false, error: { code: "locks-by-leaving" } });
  // CONTROL: a word no table and no reason names refuses under the one generic name, and points at help.
  const unknown = await lares("frobnicate");
  expect(unknown).toMatchObject({ ok: false, error: { code: "verb-not-held" } });
  expect((unknown as { error: { message: string } }).error.message).toContain("lares(\"help\")");
  // None of them crossed the port as a verb: the vessel heard its own `help` alone.
  expect(vessel.crossed.every((argv) => argv.join(" ") === "help")).toBe(true);
});

test("D4 RED no secret rides the console: a word past a held verb's path refuses usage, never crosses the port, never reads back", async () => {
  const vessel = vesselOf(true);
  const lares = doorOver(vessel);
  const SECRET = "correct horse battery staple";
  for (const argv of [["vault", "status", SECRET], ["vault", "bind", SECRET], ["vault", "lock", "--passphrase", SECRET], [SECRET]]) {
    const answer = await lares(...argv);
    expect(answer.ok, argv.join(" ")).toBe(false);
    expect(JSON.stringify(answer), "the refusal reads back no word past the verb").not.toContain("horse");
  }
  expect(await lares("vault", "status", "extra")).toMatchObject({ ok: false, error: { code: "usage" } });
  expect(JSON.stringify(vessel.crossed), "no word past a path crossed the port").not.toContain("horse");
  expect(vessel.crossed.some((argv) => argv.length > 2)).toBe(false);
});

test("D5 RED one call form: argv strings; a spaced string and a non-string refuse usage; CONTROL: json=true changes nothing", async () => {
  const lares = doorOver(vesselOf(true));
  const spaced = await lares("vessel read");
  expect(spaced).toMatchObject({ ok: false, error: { code: "usage" } });
  expect((spaced as { error: { message: string } }).error.message).toContain("lares(\"vessel\", \"read\")");
  expect(await lares(["vessel", "read"] as never)).toMatchObject({ ok: false, error: { code: "usage" } });
  expect(await lares("vessel", 7 as never)).toMatchObject({ ok: false, error: { code: "usage" } });
  // CONTROL
  expect(await lares("vessel", "read", "json=true")).toEqual(await lares("vessel", "read"));
});

test("D6 the door seats on its target as `lares`, and a later write does not replace it", () => {
  const target: { lares?: unknown } = {};
  const door = doorOver(null);
  installConsoleDoor(target, door);
  expect(target.lares).toBe(door);
  try { target.lares = () => "another hand"; } catch { /* a strict-mode write to a read-only seat throws; either way the seat holds */ }
  expect(target.lares).toBe(door);
});

test("D7 a tab no vessel worker greets still answers: help lists the page's own lines and says why the vessel's are absent", async () => {
  const lares = doorOver(null, () => [{ path: ["vessel", "reset"], summary: "return this browser to its anon floor", run: async () => ({ asked: "reset" }) }]);
  const help = await lares("help");
  expect(help).toMatchObject({ ok: true, data: { vessel: "the vessel worker did not stand" } });
  expect((help as { data: { entries: readonly { verb: string }[] } }).data.entries.map((e) => e.verb)).toEqual(["help", "vessel reset"]);
  expect(await lares("vessel", "reset")).toEqual({ ok: true, data: { asked: "reset" } });
  // A page line that refuses by name reads under its own code.
  const refusing = doorOver(null, () => [{ path: ["vessel", "reset"], summary: "", run: async () => { throw new ConsoleRefused("reset-already-asked", "one reset ask stands"); } }]);
  expect(await refusing("vessel", "reset")).toEqual({ ok: false, error: { code: "reset-already-asked", message: "reset-already-asked: one reset ask stands" } });
});

test("D8 RED vessel read answers the page's own reading beside the vessel's, and still answers it where the vessel reads absent", async () => {
  const page = () => ({ tab: "owner", asks: [{ askId: "a-1", kind: "bind-first", ceremony: "button-waits", refusal: null }] });
  const vessel = vesselOf(true);
  const line = (v: ReturnType<typeof vesselOf> | null, why = "this tab's vessel worker has sent no greeting yet") =>
    doorOver(v, () => [{ path: ["vessel", "read"], summary: "read this vessel", run: () => readVesselBesidePage(page, { vessel: () => v ? v.verb : null, vesselAbsent: () => why }) }]);
  expect(await line(vessel)("vessel", "read")).toEqual({ ok: true, data: { page: page(), vessel: { standing: "lit" } } });
  // No vessel worker greets the tab: the page's half still answers, and the pending ask reads there.
  const alone = await line(null)("vessel", "read");
  expect(alone).toEqual({ ok: true, data: { page: page(), vessel: { absent: "this tab's vessel worker has sent no greeting yet" } } });
  // The vessel refuses its reading by name: the page's half still answers beside the name.
  const refusing = { crossed: [], verb: async (argv: readonly string[]) => { if (argv[0] === "help") return { entries: [], waits: [] }; throw new ConsoleRefused("vessel-unstood", "another worker owns the store"); } };
  expect(await line(refusing as never)("vessel", "read")).toEqual({ ok: true, data: { page: page(), vessel: { absent: "vessel-unstood: another worker owns the store" } } });
  // help lists the composed line once, held by the page.
  const help = await line(vessel)("help") as { data: { entries: readonly { verb: string; holder: string }[] } };
  expect(help.data.entries.filter((e) => e.verb === "vessel read")).toEqual([{ verb: "vessel read", summary: "read this vessel", holder: "page" }]);
});

/** The console's lines over one wait board (lar:///waits.stand-on-one-board), the vessel's roads seated as the host seats them. */
async function boardLines(seat: (board: import("@lararium/mesh/nalu").WaitBoard) => void, lit: () => never | null = () => null) {
  const { vesselConsoleLines } = await import("../src/workers/console-lines.js");
  const { waitBoard } = await import("@lararium/mesh/nalu");
  const board = waitBoard();
  seat(board);
  const ctx = {
    idbName: () => null, house: async () => null, session: () => null, lit, wearsLit: () => false, asks: () => [],
    relayUrl: () => null, seedRest: async () => ({ seedRest: "open" }), readFace: "", waits: board,
  };
  return { board, table: standConsoleVerbs(() => vesselConsoleLines(ctx)) };
}

test("RED: a teardown that waits stands on the wait board, and `vessel end teardown` ends that step by the person's word (lar:///waits.end-by-a-hand/teardown)", async () => {
  const { teardownRoad } = await import("../src/workers/vessel-waits.js");
  let ended = 0;
  let wait: { what: string; waitsOn: string | null; end: () => void } | null = { what: "repo", waitsOn: "the IndexedDB open of \"s:replica\" stands blocked", end: () => { ended++; } };
  const { board, table } = await boardLines((b) => b.stand(teardownRoad(() => wait)));
  expect(board.standing().map((w) => w.wait)).toEqual(["teardown"]);
  const help = await table.help();
  expect(help.entries.find((e) => e.verb === "vessel end teardown")?.summary).toContain("stands blocked");
  expect(await table.run(["vessel", "end", "teardown"])).toMatchObject({ ended: "teardown", blocker: "the IndexedDB open of \"s:replica\" stands blocked", outcome: { step: "repo" } });
  expect(ended).toBe(1);
  // CONTROL: once the step settled the board clears, the line leaves, and the verb refuses as one the table does not hold.
  wait = null;
  expect(board.standing()).toEqual([]);
  const refused = await table.run(["vessel", "end", "teardown"]).catch((e: unknown) => e);
  expect((refused as ConsoleRefused).refusal).toBe("verb-not-held");
}, 60_000);   // the lines' module loads the browser vessel's whole graph on its first import

test("RED: a daemon island that waits stands on the wait board, and `vessel end island` disposes it by the person's word (lar:///waits.end-by-a-hand/island)", async () => {
  const { daemonIslandRoad } = await import("../src/workers/vessel-waits.js");
  const disposed: Array<string | undefined> = [];
  let waits: string | null = "the island's wake (its ea)";
  const island = { waits: () => waits, dispose: (why?: string) => { disposed.push(why); waits = null; } };
  const { board, table } = await boardLines((b) => b.stand(daemonIslandRoad(() => island)));
  expect((await table.help()).entries.find((e) => e.verb === "vessel end island")?.summary).toContain("the island's wake");
  expect(await table.run(["vessel", "end", "island"])).toMatchObject({ ended: "island", waitsOn: "the island's wake (its ea)", outcome: { disposed: "daemon island" } });
  expect(disposed).toEqual(["a person ended island at the console door"]);
  expect(board.standing()).toEqual([]);
  // CONTROL: an island that waits on nothing stands no line.
  const refused = await table.run(["vessel", "end", "island"]).catch((e: unknown) => e);
  expect((refused as ConsoleRefused).refusal).toBe("verb-not-held");
}, 60_000);

test("RED: a dial that hangs stands on the wait board, and `vessel end dial` cancels it and dials once; a crossing that stands leaves no wait (lar:///board.holds-every-wait/dial)", async () => {
  const { dialRoad } = await import("../src/workers/vessel-waits.js");
  let connecting = true;
  let redialed = 0;
  const { board, table } = await boardLines((b) => b.stand(dialRoad(() => ({ connecting, redial: () => { redialed++; connecting = false; } }))));
  expect((await table.help()).entries.find((e) => e.verb === "vessel end dial")?.summary).toContain("relay dial");
  expect(await table.run(["vessel", "end", "dial"])).toMatchObject({ ended: "dial", outcome: { redialed: true } });
  expect(redialed).toBe(1);
  expect(board.standing()).toEqual([]);
  // CONTROL: a crossing that settled stands no dial.
  const refused = await table.run(["vessel", "end", "dial"]).catch((e: unknown) => e);
  expect((refused as ConsoleRefused).refusal).toBe("verb-not-held");
}, 60_000);

test("RED: a wiki island that waits stands on the wait board through the pool's road, and `vessel end wiki <wiki>` ends its wait (lar:///waits.end-by-a-hand/pool-island)", async () => {
  const ended: string[] = [];
  let waits = [{ wait: "wiki/notes", waitsOn: "its wake (ready, then ea)", blocker: null, ends: "its wait ends by name", end: (why: string) => { ended.push(`notes: ${why}`); waits = []; return { stood: true }; } }];
  const pool = { waitRoad: () => waits };
  const { table } = await boardLines((b) => b.stand(() => pool.waitRoad()));
  expect((await table.help()).entries.find((e) => e.verb === "vessel end wiki notes")?.summary).toContain("its wake");
  expect(await table.run(["vessel", "end", "wiki", "notes"])).toMatchObject({ ended: "wiki/notes", waitsOn: "its wake (ready, then ea)", outcome: { stood: true } });
  expect(ended).toEqual(["notes: a person ended wiki/notes at the console door"]);
  const refused = await table.run(["vessel", "end", "wiki", "notes"]).catch((e: unknown) => e);
  expect((refused as ConsoleRefused).refusal).toBe("verb-not-held");
}, 60_000);

test("RED: a seat grant that waits on the intent door stands on the wait board, and `vessel end seat <n>` abandons it (lar:///waits.stand-on-one-board)", async () => {
  const { seatGrantRoad } = await import("../src/workers/vessel-waits.js");
  const grants = new Map<string, AbortController>([["1", new AbortController()]]);
  const signal = grants.get("1")!.signal;
  const { board, table } = await boardLines((b) => b.stand(seatGrantRoad(() => grants)));
  expect(board.standing()).toEqual([{ wait: "seat/1", waitsOn: "the seat grant's wait on the face's intent door", blocker: null, ends: "the grant answers seat-grant-abandoned by name" }]);
  expect(await table.run(["vessel", "end", "seat", "1"])).toMatchObject({ ended: "seat/1", outcome: { answered: "seat-grant-abandoned" } });
  expect(signal.aborted).toBe(true);
  grants.delete("1");   // the host's call settles and leaves the board
  expect(board.standing()).toEqual([]);
}, 60_000);

test("the glass lists each standing wait with the console call that ends it (lar:///waits.stand-on-one-board)", async () => {
  const { waitGlassLines } = await import("../src/wait-glass.js");
  expect(waitGlassLines([{ wait: "wiki/notes", waitsOn: "its teardown ack", blocker: null, ends: "it answers unacked" }])).toEqual([
    { wait: "wiki/notes", text: "wiki/notes waits on its teardown ack; its end: it answers unacked", endCall: 'lares("vessel", "end", "wiki", "notes")' },
  ]);
  expect(waitGlassLines([])).toEqual([]);
});

test("RED (glass-hands): `floor accept` stands as a hand line — no keeper seated names hand-needs-keeper; a keeper with no lit vessel names floor-vessel-unlit; a lit worn vessel runs the glass's hand act", async () => {
  const { vesselConsoleLines } = await import("../src/workers/console-lines.js");
  const base = { idbName: () => null, house: async () => null, session: () => null, asks: () => [], relayUrl: () => null, seedRest: async () => ({ seedRest: "open" }), readFace: "" };
  const unseated = standConsoleVerbs(() => vesselConsoleLines({ ...base, lit: () => null, wearsLit: () => false }));
  expect((await unseated.help()).waits.find((w) => w.verb === "floor accept")?.code).toBe("hand-needs-keeper");
  let ran = 0;
  const floorAccept = async () => { ran++; return { ok: true, admitted: { reading: "admitted" } }; };
  const unlit = standConsoleVerbs(() => vesselConsoleLines({ ...base, lit: () => null, wearsLit: () => false, floorAccept }));
  expect(((await unlit.run(["floor", "accept"]).catch((e: unknown) => e)) as ConsoleRefused).refusal).toBe("floor-vessel-unlit");
  expect(ran, "an unlit vessel raises no hand ask").toBe(0);
  const lit = standConsoleVerbs(() => vesselConsoleLines({ ...base, lit: () => ({}) as never, wearsLit: () => true, floorAccept }));
  expect(await lit.run(["floor", "accept"])).toMatchObject({ admitted: { reading: "admitted" } });
  expect(ran).toBe(1);
  expect(((await lit.run(["floor", "accept", "r1"]).catch((e: unknown) => e)) as ConsoleRefused).refusal, "it takes no argument").toBe("usage");
}, 60_000);
