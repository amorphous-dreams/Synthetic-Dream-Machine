/**
 * spirit-summon.test.ts — a wake crossing as msg (`lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba>`), the edge a stream's hum closes,
 * and `om shrine=`: the house reads the offering Spirit's shrine whole, holds its canonical hash to the pin, lands the edge and
 * the instance's first stream entry carrying the launch, and starts the instance through the launch cap with the one wake line.
 * The launch cap rides a stub in every case: no test starts a model. No mandate record and no lane ledger stand anywhere.
 */
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const h = vi.hoisted(() => ({
  calls: [] as Array<{ verb: string; args: Record<string, unknown> }>,
  /** The stage: each record's fields (text among them) and how many writes it took. */
  store: new Map<string, { fields: Record<string, string>; rev: number }>(),
  /** The face the island names on every answer; null: it names none. */
  face: null as number | null,
  /** The carrier each family recomposes to, by its root: what the meme lens answers and hashes. */
  carriers: new Map<string, string>(),
  /** The msg door's entries so far (each title's sequence), and the refusal it answers (null: it lands). */
  msgs: 0,
  msgRefuse: null as string | null,
}));
vi.mock("../src/verb-call.js", async () => {
  // THE PUT LAW, IN SMALL (the real door's proof stands in `@lararium/tw5` `tests/tiddler-verbs.test.ts`): a text carrying a
  // carrier's head mark founds a family whose root reads its fields off the carrier's own meta, a field beside it refuses, the
  // same carrier put twice answers `noop`, and the meme lens answers the carrier with its canonical hash.
  const { rootMetaFields } = await import("@lararium/tw5/root-meta");
  const { entryOf, headsOf, streamRootOf } = await import("@lararium/tw5/stream-entries");
  const { stringifyList } = await import("@lararium/mesh/field-form");
  const { createHash } = await import("node:crypto");
  const canonical = (text: string): string => `sha256:${createHash("sha256").update(text).digest("hex")}`;
  const answer = (verb: string, args: Record<string, unknown>): Record<string, unknown> => {
    const faced = h.face === null ? {} : { face: h.face };
    const title = String(args["title"] ?? "");
    if (verb === "tiddler-get") {
      if (args["meme"] === true && typeof args["slot"] === "string") {
        // A SLOT'S MEME READ: the slot's own record text, under the hash a put at its title names as its base.
        const held = h.store.get(`${title}${args["slot"]}`);
        return held === undefined ? { ...faced, title, meme: null } : { ...faced, title, lens: "meme", meme: { slotText: held.fields["text"], canonicalHash: `sha256-${`${title}${args["slot"]}`.slice(-6)}-${held.rev}` } };
      }
      if (args["meme"] === true) {
        const carrier = h.carriers.get(title);
        return carrier === undefined ? { ...faced, title, tiddler: null } : { ...faced, title, lens: "meme", meme: { uri: title, text: carrier, canonicalHash: canonical(carrier), bytes: carrier.length, slots: [] }, next: null };
      }
      const held = h.store.get(title);
      return { ...faced, tiddler: held ? { fields: { title, ...held.fields }, hash: `sha256-${title.slice(-6)}-${held.rev}` } : null };
    }
    if (verb === "tiddler-put") {
      // A stream append (the summons's words, a body's ah): the words join the tiddler's text, which it makes where none stands.
      if (typeof args["append"] === "string") {
        const was = h.store.get(title) ?? { fields: {}, rev: 0 };
        h.store.set(title, { fields: { ...was.fields, text: `${was.fields["text"] ?? ""}${args["append"]}` }, rev: was.rev + 1 });
        return { ...faced, decision: "put" };
      }
      if (args["create"] === true && h.store.has(title)) return { ...faced, decision: "exists" };
      const held = h.store.get(title) ?? { fields: {}, rev: 0 };
      if (args["base"] !== undefined && args["base"] !== `sha256-${title.slice(-6)}-${held.rev}`) return { ...faced, decision: "conflict" };
      if (typeof args["text"] === "string" && args["text"].includes("<<^ code=`&#x0001;`")) {
        // The real door throws `carrier-speaks-whole`; here the refusal rides the decision, and nothing lands.
        if (Object.keys((args["fields"] ?? {}) as object).length > 0) return { ...faced, decision: "carrier-speaks-whole" };
        if (h.carriers.get(title) === args["text"]) return { ...faced, decision: "noop", canonicalHash: canonical(args["text"]) };
        const meta = Object.fromEntries(Object.entries(rootMetaFields(args["text"])).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : String(v)]));
        h.carriers.set(title, args["text"]);
        h.store.set(title, { fields: { ...meta, text: "the root's own text, its slots called by reference" }, rev: held.rev + 1 });
        return { ...faced, decision: "put", created: held.rev === 0, canonicalHash: canonical(args["text"]) };
      }
      h.store.set(title, { fields: { ...held.fields, ...((args["fields"] ?? {}) as Record<string, string>), ...(typeof args["text"] === "string" ? { text: args["text"] } : {}) }, rev: held.rev + 1 });
      return { ...faced, decision: "put" };
    }
    if (verb === "msg") {
      // THE MSG DOOR, IN SMALL (its proof stands in `@lararium/tw5` `tests/tiddler-verbs.test.ts`): the entry lands under its
      // stream's root, `prev` the stream's one head, a refusal named in `h.msgRefuse` answering as the door's own words.
      if (h.msgRefuse !== null) return { refused: h.msgRefuse };
      const stream = String(args["stream"]);
      const graph = [...h.store].map(([t, r]) => entryOf(t, r.fields)).filter((e): e is NonNullable<typeof e> => e !== null);
      const prev = headsOf(graph.filter((e) => e.stream === stream), graph, stream)[0] ?? null;
      const re = (args["re"] ?? []) as string[];
      const entry = `${streamRootOf(stream)}-${String(++h.msgs).padStart(8, "0")}-${String(args["slug"] ?? "msg")}`;
      const fields: Record<string, string> = { stream, note: String(args["note"]) };
      if (prev !== null) fields["prev"] = prev;
      if (re.length > 0) fields["re"] = stringifyList(re);
      for (const key of ["to", "about", "bearing", "breath"]) if (typeof args[key] === "string") fields[key] = args[key] as string;
      Object.assign(fields, (args["launch"] ?? {}) as Record<string, string>);
      h.store.set(entry, { fields, rev: 1 });
      return { ...faced, title: entry, stream, prev, decision: "put" };
    }
    if (verb === "wiki-filter" && /^\[lares\.heads\[/.test(String(args["filter"]))) {
      const stream = /^\[lares\.heads\[([^\]]+)\]\]$/.exec(String(args["filter"]))![1]!;
      const graph = [...h.store].map(([t, r]) => entryOf(t, r.fields)).filter((e): e is NonNullable<typeof e> => e !== null);
      return { ...faced, titles: headsOf(graph, graph, stream) };
    }
    if (verb === "wiki-filter" && args["filter"] === "[all[shadows+tiddlers]prefix[$:/config/lares/forge/]]") {
      return { ...faced, titles: [...h.store.keys()].filter((t) => t.startsWith("$:/config/lares/forge/")) };
    }
    const streams = /^\[prefix\[(lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/[^\]]+\/)\]sort\[title\]\]$/.exec(String(args["filter"] ?? ""));
    if (verb === "wiki-filter" && streams) {
      // THE STREAMS VIEW: every stream tiddler under the shrine, each with its words.
      const under = [...h.store].filter(([t]) => t.startsWith(streams[1]!)).sort(([a], [b]) => (a < b ? -1 : 1));
      return { ...faced, titles: under.map(([t]) => t), entries: under.map(([t, r]) => ({ title: t, fields: { title: t, ...r.fields } })) };
    }
    if (verb === "wiki-filter" && args["filter"] === "[prefix[lar:///ha.ka.ba/shrine/spirit/]]") {
      return { ...faced, titles: [...h.carriers.keys()].filter((t) => t.startsWith("lar:///ha.ka.ba/shrine/spirit/")) };
    }
    const own = /^\[field:stream\[([^\]]+)\]field:bearing\[([^\]]+)\]field:shrine\[([^\]]+)\]\]$/.exec(String(args["filter"] ?? ""));
    if (verb === "wiki-filter" && own) return { ...faced, titles: [...h.store].filter(([, r]) => r.fields["stream"] === own[1] && r.fields["bearing"] === own[2] && r.fields["shrine"] === own[3]).map(([t]) => t) };
    if (verb === "wiki-filter" && args["filter"] === "[tag[refused]]") return { ...faced, titles: [] };
    if (verb === "wiki-filter") {
      // The two filters the edge door sends: a tag, each field's value (the pet, the bearing where one rides), and (for open edges) no return.
      const m = /^\[tag\[([^\]]+)\]((?:field:[a-z-]+\[[^\]]+\])+)(!field:breath\[refused\])?(!has\[superseded\])?(!has\[returned\])?\]$/.exec(String(args["filter"]));
      if (!m) return { ...faced, titles: [], entries: [] };
      const wants = [...m[2]!.matchAll(/field:([a-z-]+)\[([^\]]+)\]/g)].map((w) => [w[1]!, w[2]!] as const);
      const titles = [...h.store].filter(([, r]) => r.fields["tags"] === m[1] && wants.every(([k, v]) => r.fields[k] === v) && (m[3] === undefined || r.fields["breath"] !== "refused") && (m[4] === undefined || !r.fields["superseded"]) && (m[5] === undefined || !r.fields["returned"])).map(([t]) => t);
      return { ...faced, titles };
    }
    if (verb === "wiki-render") return { ...faced, text: "", truncated: false };
    return { ...faced };
  };
  const ran = async (verb: string, args: Record<string, unknown>) => {
    h.calls.push({ verb, args });
    const output = answer(verb, args);
    if (typeof output["refused"] === "string") return { status: "error", requestId: "r", errorMessage: output["refused"] };
    return { status: "done", requestId: "r", results: { summary: { ok: true, output } } };
  };
  return { DaemonUnreachable: class extends Error {}, verbFailure: (err: unknown) => ({ code: "error", message: err instanceof Error ? err.message : String(err) }), runVerb: ran, runVerbAsFace: ran };
});
vi.mock("../src/env.js", async (orig) => ({
  ...(await orig<typeof import("../src/env.js")>()),
  vesselDid: async () => "0x" + "ab".repeat(32),
}));

import { cmdMsgWake, cmdSpirit } from "../src/commands/spirit.js";
import { msgWakeOf } from "../src/commands/call.js";
import type { LaunchAnswer, LaunchAsk } from "../src/commands/spirit-summon.js";
import { COMMANDS } from "../src/bin/lares.js";
import { wakeWrite, launchOf, shrinePinOf, streamTagOf } from "@lararium/mesh/spirit-summons";
import type { ParsedArgs } from "../src/parse-args.js";

const M = "lar:///ha.ka.ba/memory/";
const NOW = () => new Date("2026-11-26T12:00:00Z");
const HAND = () => ({ admit: "hand" }) as never;
const SEAT = () => ({ refusal: "hand-act-only" }) as never;

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/lares-alpha";
const ORDERS = "<<~ ahu slot=`#/intent`>>\n\nRead PR 412 cold and hand back three findings.\n\n<<~/ahu>>";
/** The course stream a founding writes: the stream tiddler the `#/streams` view shows. */
const COURSE_STREAM = `${SHRINE}/course`;
/** The offering Spirit's shrine standing whole, its pin the canonical hash the meme lens answers. */
function shrine(orders = ORDERS, drives: string | null = "# Read PR 412 cold."): string {
  if (drives !== null) h.store.set(COURSE_STREAM, { fields: { text: drives }, rev: 1 });
  h.carriers.set(SHRINE, `${orders}\n<<~ ahu slot=\`#/kulana\`>>\n<<~/ahu>>\n<<~ ahu slot=\`#/streams\`>>\n<<~/ahu>>`);
  return `${SHRINE}@${createHash("sha256").update(h.carriers.get(SHRINE)!).digest("hex")}`;
}
/** The pet every summons here names; each stream of it takes its own bearing (never `#<n>`). */
const PET = "cold-reader";
/** The pet's own shrine, where each of its streams lives as a tiddler (wake.speaks.the-nouns), and one stream's title. */
const OWN_SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const streamOf = (bearing: string): string => `${OWN_SHRINE}/${bearing}`;
const streamText = (bearing: string): string => String(fieldsOf(streamOf(bearing))?.["text"] ?? "");
/** The pet's own shrine standing whole, so a wake on its stream reads it live. */
const ownShrine = (): void => { h.carriers.set(OWN_SHRINE, `${ORDERS}\n<<~ ahu slot=\`#/kulana\`>>\n<<~/ahu>>`); };
/** The wake record a msg to the pet's stream on this bearing, under this pin and these params, lands at. */
const wakeOf = (bearing: string, pin: string, words: Record<string, string> = {}, offerer = "hand", face: number | null = null): string =>
  wakeWrite(launchOf(streamTagOf(PET, bearing)!, shrinePinOf(pin)!, words, offerer, face)).uri;
/** A wake crosses as msg: `lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba> …`, as the call door hands it on. */
const wakeMsg = (options: Record<string, string>): ParsedArgs => ({ command: "msg", positional: ["msg"], options, flags: { json: true } } as unknown as ParsedArgs);
const summon = (bearing: string, pin: string, options: Record<string, string> = {}) => wakeMsg({ to: PET, shrine: pin, bearing, ...options });
const returning = (bearing: string | null, options: Record<string, string>) => argv(["hum", PET], { ...(bearing === null ? {} : { bearing }), ...options });

/** The launch cap, stubbed: it records what it got asked and starts nothing. */
function stub(answer: LaunchAnswer = { ok: true, pid: 4242 }) {
  const asks: LaunchAsk[] = [];
  return { asks, launch: async (ask: LaunchAsk) => { asks.push(ask); return answer; } };
}

const argv = (positional: string[], options: Record<string, string> = {}): ParsedArgs =>
  ({ command: "spirit", positional, options, flags: { json: true } } as unknown as ParsedArgs);

async function run(args: ParsedArgs, seams: Record<string, unknown> = {}): Promise<{ exit: number; printed: Record<string, unknown> }> {
  const chunks: string[] = [];
  const out = vi.spyOn(process.stdout, "write").mockImplementation(((c: unknown) => { chunks.push(String(c)); return true; }) as never);
  const log = vi.spyOn(console, "log").mockImplementation((...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); });
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const exit = await (args.command === "msg" ? cmdMsgWake : cmdSpirit)(args, { now: NOW, hand: HAND, launch: stub().launch, summoned: () => null, ...seams });
    return { exit, printed: JSON.parse(chunks.join("").trim().split("\n").at(-1)!) as Record<string, unknown> };
  } finally { out.mockRestore(); log.mockRestore(); err.mockRestore(); }
}
const data = (r: { printed: Record<string, unknown> }) => r.printed["data"] as Record<string, unknown>;
const error = (r: { printed: Record<string, unknown> }) => r.printed["error"] as { code: string; message: string };
/** What the one return door answers of the summons edge it closed (`data.edge`; null where no edge names the instance). */
const closed = (r: { printed: Record<string, unknown> }) => data(r)["edge"] as Record<string, unknown>;
const fieldsOf = (title: string) => h.store.get(title)?.fields ?? null;


beforeEach(() => {
  h.store.clear(); h.carriers.clear(); h.face = null; h.msgs = 0; h.msgRefuse = null;
  h.store.set("$:/config/lares/forge/node", { fields: { capabilities: "node", "launch-caps": "claude-cli codex-cli", terms: "[prefix[lar:///ha.ka.ba/shrine/spirit/]]" }, rev: 1 });
});
afterEach(() => { h.calls.length = 0; });

describe("a wake crosses as msg", () => {
  test("summon leaves the spirit door's verbs: the grammar refuses it as any unknown verb", async () => {
    const entry = COMMANDS.find((c) => c.name === "spirit")!;
    expect(entry.verbs).not.toContain("summon");
    expect(entry.verbs).not.toContain("handback");
    expect(entry.verbs).toContain("hum");
    expect(error(await run(argv(["summon", PET], { shrine: shrine(), bearing: "reader.cold.n2" }))).code).toBe("usage");
  });
  test("the call door hands a msg naming shrine= to the wake, and every other msg to the engine", () => {
    const line = (positional: string[]): ParsedArgs => ({ command: "msg", positional, options: {}, flags: {} } as unknown as ParsedArgs);
    expect(msgWakeOf(line([`to=${PET}`, `shrine=${SHRINE}@${"a".repeat(64)}`, "bearing=reader.cold.n2", "cap=claude-cli"]))?.options)
      .toEqual({ to: PET, shrine: `${SHRINE}@${"a".repeat(64)}`, bearing: "reader.cold.n2", cap: "claude-cli" });
    expect(msgWakeOf(line([`to=${PET}`, "note=hello"]))).toBeNull();
    expect(msgWakeOf({ ...line([`shrine=${SHRINE}`]), command: "put" })).toBeNull();
  });
});

describe("the wake speaks the nouns (wake.speaks.the-nouns): om on a stream reads its shrine live", () => {
  const OWN = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
  const STREAM = `${OWN}/reader.cold.n2`;
  const KILO_WAKE = `${M}wake/owed-0123456789abcdef`;
  afterEach(() => { vi.unstubAllEnvs(); });
  test("om stream=<shrine>/<stream> leads with the stream, no pin held; the wake this process woke under hands its act", async () => {
    h.carriers.set(OWN, `${ORDERS}\n<<~ ahu slot=\`#/kulana\`>>\n<<~/ahu>>`);
    h.store.set(KILO_WAKE, { fields: { tags: "wake", to: PET, stream: STREAM, place: "forge-node", act: "read-the-far-bank", breath: "om" }, rev: 1 });
    vi.stubEnv("LARES_SUMMONED", `${PET}@${KILO_WAKE}`);
    const om = await run(argv(["om", PET], { stream: STREAM }));
    expect(om.exit).toBe(0);
    const text = String(data(om)["text"]);
    expect(text).toContain(`stream: ${STREAM} · you wake as ${PET}, serving the stream your wake names; its shrine reads live, never pinned`);
    expect(text).toContain("your act: read-the-far-bank");
    expect(text).toContain(`(it lands in ${STREAM}, never in the view)`);
  });
  test("a stream of another pet's shrine refuses as usage, and a shrine no carrier answers refuses shrine-unknown", async () => {
    expect(error(await run(argv(["om", PET], { stream: `${SHRINE}/reader.cold.n2` }))).code).toBe("usage");
    expect(error(await run(argv(["om", PET], { stream: STREAM }))).code).toBe("shrine-unknown");
  });
});

describe("the summons door trues (founding night)", () => {
  const HEX = "ab".repeat(32);
  test("two wakes on one bearing land their own words in the stream they serve, never a summoned sidecar", async () => {
    const pin = shrine(ORDERS, null);
    for (const note of ["first task", "second task"]) {
      expect((await run(summon("reader.cold.n2", pin, { note }))).exit).toBe(0);
      const wake = wakeOf("reader.cold.n2", pin, { note });
      expect(fieldsOf(wake)?.["entry"]).toBe(streamOf("reader.cold.n2"));
      expect(streamText("reader.cold.n2")).toContain(`wake ${wake}`);
      expect(streamText("reader.cold.n2")).toContain(`errand: ${note}`);
    }
    expect([...h.store.keys()].filter((t) => t.endsWith("-summoned"))).toEqual([]);
    expect(h.calls.filter((c) => c.verb === "msg")).toHaveLength(0);
  });
  test("a shrine pin reads the hash forms the get door hands: bare hex, sha256:<hex>, card:sha256:<hex>", () => {
    for (const hash of [HEX, `sha256:${HEX}`, `card:sha256:${HEX}`]) expect(shrinePinOf(`${SHRINE}@${hash}`), hash).toEqual({ uri: SHRINE, hash: HEX, pet: "lares-alpha" });
    for (const bad of [`sha256:${HEX.slice(1)}`, `card:${HEX}x`, `md5:${HEX}`]) expect(shrinePinOf(`${SHRINE}@${bad}`), bad).toBeNull();
  });
  test("a msg summons pinned by the prefixed hash wakes the same wake as the bare hex", async () => {
    const pin = shrine();
    const hex = pin.split("@")[1]!;
    const cap = stub();
    expect((await run(summon("reader.cold.n2", `${SHRINE}@sha256:${hex}`), { launch: cap.launch })).exit).toBe(0);
    expect(cap.asks[0]).toMatchObject({ on: wakeOf("reader.cold.n2", pin), prompt: `lares spirit om ${PET} stream=lar:///ha.ka.ba/shrine/spirit/${PET}/reader.cold.n2` });
  });
  test("a note and an about ride the stream's words and the wake, under errand fields on the wake", async () => {
    const pin = shrine(ORDERS, null);
    const r = await run(summon("reader.cold.n2", pin, { note: "read PR 412 cold", about: `${M}state/course` }));
    expect(r.exit).toBe(0);
    expect(streamText("reader.cold.n2")).toContain(`errand: read PR 412 cold · about ${M}state/course`);
    expect(fieldsOf(wakeOf("reader.cold.n2", pin, { note: "read PR 412 cold", about: `${M}state/course` }))).toMatchObject({ "errand-note": "read PR 412 cold" });
  });
  test("the om hands the body its errand: the note and the about stand in its lead", async () => {
    const pin = shrine(ORDERS, null);
    await run(summon("reader.cold.n2", pin, { note: "read PR 412 cold", about: `${M}state/course` }));
    ownShrine();
    vi.stubEnv("LARES_SUMMONED", `${PET}@${wakeOf("reader.cold.n2", pin, { note: "read PR 412 cold", about: `${M}state/course` })}`);
    const om = await run(argv(["om", PET], { stream: streamOf("reader.cold.n2") }));
    vi.unstubAllEnvs();
    expect(JSON.stringify(om.printed)).toContain("read PR 412 cold");
    expect(JSON.stringify(om.printed)).toContain(`${M}state/course`);
  });
  test("a shrine holding no open act and a summons carrying no errand refuse summons-no-task, naming the cure, and start nothing", async () => {
    const pin = shrine(ORDERS, null);
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin), { launch: cap.launch });
    expect(error(r).code).toBe("summons-no-task");
    expect(error(r).message).toContain("lares spirit found work=cold-reader");
    expect(cap.asks).toHaveLength(0);
    expect(fieldsOf(wakeOf("reader.cold.n2", pin))).toBeNull();
    // A heading alone holds no act.
    expect(error(await run(summon("reader.cold.n3", shrine(ORDERS, "!! The course entries this Spirit carries\n"))) ).code).toBe("summons-no-task");
  });
  test("a malformed note or about refuses before anything lands", async () => {
    const pin = shrine();
    expect(error(await run(summon("reader.cold.n2", pin, { note: "x".repeat(301) }))).code).toBe("launch-note-malformed");
    expect(error(await run(summon("reader.cold.n2", pin, { about: "not-a-record" }))).code).toBe("launch-about-malformed");
  });
});

describe("forge selection", () => {
  test("the launch rides the summons edge itself, in the forge wiki, and names no forge address", async () => {
    const pin = shrine();
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin), { launch: cap.launch });
    expect(r.exit).toBe(0);
    expect(cap.asks[0]).toMatchObject({ on: wakeOf("reader.cold.n2", pin), cwd: "/home/forge", branch: "bench/cold-reader/reader.cold.n2" });
    expect(cap.asks[0]).not.toHaveProperty("place");
    const edgePuts = h.calls.filter((c) => c.verb === "tiddler-put" && c.args["title"] === wakeOf("reader.cold.n2", pin));
    expect(edgePuts.length).toBeGreaterThan(0);
    expect(edgePuts.every((c) => c.args["recipe"] === "forge")).toBe(true);
  });
  test("kind= reads by its grammar alone: a stray craft= names nothing a summons keys on", async () => {
    const pin = shrine();
    const cap = stub();
    expect((await run(summon("reader.cold.n2", pin, { craft: "qt" }), { launch: cap.launch })).exit).toBe(0);
    expect(fieldsOf(wakeOf("reader.cold.n2", pin))).not.toBeNull();
    expect(fieldsOf(wakeOf("reader.cold.n2", pin))).not.toHaveProperty("craft");
  });
  test("a forge that offers no node craft refuses before the edge or launch", async () => {
    h.store.get("$:/config/lares/forge/node")!.fields.capabilities = "qt";
    const pin = shrine();
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin), { launch: cap.launch });
    expect(error(r).code).toBe("forge-craft-unmatched");
    expect(cap.asks).toHaveLength(0);
    expect(fieldsOf(wakeOf("reader.cold.n2", pin))).toBeNull();
  });
  test("a summons names a pet by its grammar and a three-term bearing: a name holding `#`, a missing bearing or a two-term one refuses by usage", async () => {
    const pin = shrine();
    const cap = stub();
    const hashed = error(await run(wakeMsg({ to: "cold-reader#00002", shrine: pin, bearing: "reader.cold.n2" }), { launch: cap.launch }));
    expect(hashed.code).toBe("usage");
    // The grammar refuses it as any malformed name, never by remembering an old shape: no strip, no special cure.
    expect(hashed.message).toContain("a pet name holds lowercase letters, digits and hyphens (no `#`: `#` carries the slot)");
    expect(hashed.message).not.toContain("#<n>");
    expect(hashed.message).not.toContain("summon cold-reader shrine");
    expect(error(await run(wakeMsg({ to: PET, shrine: pin }), { launch: cap.launch })).code).toBe("usage");
    expect(error(await run(summon("reader.cold", pin), { launch: cap.launch })).code).toBe("usage");
    expect(cap.asks).toHaveLength(0);
  });
  test("a forge must welcome the shrine as well as carry the craft", async () => {
    h.store.get("$:/config/lares/forge/node")!.fields.terms = "[tag[refused]]";
    const cap = stub();
    expect(error(await run(summon("reader.cold.n2", shrine()), { launch: cap.launch })).code).toBe("forge-craft-unmatched");
    expect(cap.asks).toHaveLength(0);
  });
});

describe("summon reads the pinned shrine whole and starts", () => {
  test("the launch cap gets exactly the one wake line and the params the line names", async () => {
    const pin = shrine();
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin, { model: "claude-fable-5-2", branch: "bench/example/reader.cold.n2" }), { launch: cap.launch });
    expect(r.exit).toBe(0);
    expect(cap.asks).toHaveLength(1);
    expect(cap.asks[0]).toMatchObject({ cap: "claude-cli", model: "claude-fable-5-2", branch: "bench/example/reader.cold.n2", prompt: "lares spirit om cold-reader stream=lar:///ha.ka.ba/shrine/spirit/cold-reader/reader.cold.n2" });
    expect(data(r)).toMatchObject({ decision: "launched", pet: PET, bearing: "reader.cold.n2", address: "cold-reader:writer/reader.cold.n2", shrine: SHRINE, pid: 4242, offerer: "hand" });
    expect(cap.asks[0]).not.toHaveProperty("allowedTools");
    expect(data(r)).not.toHaveProperty("reach");
  });
  test("doors-only=true rides the summons to the launch cap as the lanai launch; a word not true or false starts nothing", async () => {
    const pin = shrine();
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin, { "doors-only": "true" }), { launch: cap.launch });
    expect(r.exit).toBe(0);
    expect(cap.asks[0]).toMatchObject({ doorsOnly: true });
    const plain = stub();
    await run(summon("reader.cold.n3", pin), { launch: plain.launch });
    expect(plain.asks[0]).not.toHaveProperty("doorsOnly");
    const bad = stub();
    expect(error(await run(summon("reader.cold.n4", pin, { "doors-only": "yes" }), { launch: bad.launch })).code).toBe("launch-doors-only-malformed");
    expect(error(await run(summon("reader.cold.n4", pin, { cap: "copilot-cli" }), { launch: bad.launch })).code).toBe("launch-copilot-doors-only");
    expect(bad.asks).toHaveLength(0);
  });
  test("the shrine reads whole through the meme door before anything lands", async () => {
    const pin = shrine();
    await run(summon("reader.cold.n2", pin));
    expect(h.calls[0]).toEqual({ verb: "tiddler-get", args: { recipe: "default", title: SHRINE, meme: true, aperture: "arc" } });
  });
  test("a missing or malformed shrine refuses before any word or launch; a moved one stops nothing, since the shrine reads live", async () => {
    const cap = stub();
    expect(error(await run(summon("reader.cold.n2", `${SHRINE}@${"0".repeat(64)}`), { launch: cap.launch })).code).toBe("shrine-unknown");
    expect(error(await run(summon("reader.cold.n2", `lar:///ha.ka.ba/memory/forge/x@${"0".repeat(64)}`), { launch: cap.launch })).code).toBe("usage");
    expect(cap.asks).toHaveLength(0);
    expect(h.calls.filter((c) => c.verb === "msg" || c.verb === "tiddler-put")).toHaveLength(0);
    const pin = shrine();
    shrine("<<~ ahu slot=`#/intent`>>\n\nother orders\n\n<<~/ahu>>");
    // The pin burned (wake.speaks.the-nouns): an old hash on the line rides ignored, and a bare address names the same wake.
    expect((await run(summon("reader.cold.n2", pin), { launch: cap.launch })).exit).toBe(0);
    expect(data(await run(summon("reader.cold.n2", SHRINE), { launch: cap.launch }))).toMatchObject({ decision: "standing" });
    expect(cap.asks).toHaveLength(1);
  });
  test("a malformed param refuses before anything lands", async () => {
    for (const [key, value, code] of [["model", "--yolo", "launch-model-malformed"], ["workdir", "rel/dir", "launch-path-malformed"], ["cap", "gemini", "launch-cap-unknown"]] as const) {
      expect(error(await run(summon("reader.cold.n2", shrine(), { [key]: value }))).code).toBe(code);
    }
  });
  test("a summons asks for the pet's own bench and the edge records where the body stands; a workdir refuses", async () => {
    const pin = shrine();
    const cap = stub({ ok: true, pid: 4242, bench: "/forge/benches/bench-a" });
    const words = { log: "/srv/logs/a.log" };
    await run(summon("reader.cold.n2", pin, words), { launch: cap.launch });
    expect(cap.asks[0]).toMatchObject({ branch: "bench/cold-reader/reader.cold.n2", log: "/srv/logs/a.log" });
    expect(fieldsOf(wakeOf("reader.cold.n2", pin, words))).toMatchObject({ breath: "om", bench: "/forge/benches/bench-a", branch: "bench/cold-reader/reader.cold.n2", log: "/srv/logs/a.log" });
    expect(error(await run(summon("reader.cold.n3", pin, { workdir: "/workspace" }), { launch: cap.launch })).code).toBe("launch-workdir-refused");
    expect(cap.asks).toHaveLength(1);
  });
});

describe("one bench binds worker bodies only", () => {
  test("a stream of thought wakes while a worker body holds the pet bench", async () => {
    const pin = shrine();
    const asks: LaunchAsk[] = [];
    // The forge as it stands: the pet branch already holds a working body.
    const launch = async (ask: LaunchAsk): Promise<LaunchAnswer> => {
      asks.push(ask);
      return ask.branch === "bench/cold-reader/reader.cold.n13" ? { ok: false, code: "launch-bench-refused", message: "launch-bench-refused: bench-branch-held" } : { ok: true, pid: 4243 };
    };
    const r = await run(summon("reader.cold.n13", pin, { kind: "thought" }), { launch });
    expect(r.exit).toBe(0);
    expect(asks[0]).toMatchObject({ branch: null, cwd: "/home/forge" });
    expect(fieldsOf(wakeOf("reader.cold.n13", pin, { kind: "thought" }))).toMatchObject({ breath: "om", bench: "/home/forge" });
    expect(fieldsOf(wakeOf("reader.cold.n13", pin, { kind: "thought" }))).not.toHaveProperty("branch");
    // The kind alone carries the grant, on the record's address: a thought reads; the line speaks the stream alone.
    expect(asks[0]!.prompt).toBe("lares spirit om cold-reader stream=lar:///ha.ka.ba/shrine/spirit/cold-reader/reader.cold.n13");
    expect(fieldsOf(wakeOf("reader.cold.n13", pin, { kind: "thought" }))).toMatchObject({ address: "cold-reader:reader/reader.cold.n13" });
  });
  test("the stream's kind names worker or thought alone", async () => {
    const pin = shrine();
    const cap = stub();
    const r = await run(summon("reader.cold.n14", pin, { kind: "read" }), { launch: cap.launch });
    expect(error(r).code).toBe("launch-kind-unknown");
    expect(cap.asks).toHaveLength(0);
  });
  test("the edge records the branch the forge actually cut", async () => {
    const pin = shrine();
    const cap = stub({ ok: true, pid: 4242, bench: "/forge/benches/bench-b", branch: "bench/cold-reader/reader.cold.n2" });
    await run(summon("reader.cold.n2", pin), { launch: cap.launch });
    expect(fieldsOf(wakeOf("reader.cold.n2", pin))).toMatchObject({ bench: "/forge/benches/bench-b", branch: "bench/cold-reader/reader.cold.n2" });
  });
});

describe("the edge keys on the launch, the entry carries it", () => {
  test("the edge names offerer, pet, bearing, address, shrine pin, face and launch", async () => {
    h.face = 1;
    const pin = shrine();
    await run(summon("reader.cold.n2", pin, { model: "claude-fable-5-2" }));
    expect(fieldsOf(wakeOf("reader.cold.n2", pin, { model: "claude-fable-5-2" }, "hand", 1))).toMatchObject({
      tags: "wake", offerer: "hand", to: PET, stream: "lar:///ha.ka.ba/shrine/spirit/cold-reader/reader.cold.n2", bearing: "reader.cold.n2", address: "cold-reader:writer/reader.cold.n2", shrine: SHRINE, face: "1", cap: "claude-cli", model: "claude-fable-5-2", breath: "om", pid: "4242", "offered-as": "hand",
    });
    // THE SUMMONS RECORD'S YANG RESIDUE BURNS: the wake msg carries no number, launch hash, entry pointer under the old name, or launched-* receipt.
    const wake = fieldsOf(wakeOf("reader.cold.n2", pin, { model: "claude-fable-5-2" }, "hand", 1))!;
    expect(Object.keys(wake).filter((k) => /^(instance|pet|launch-hash|launch-cap|forked|prompt|summoner-stream|launched.*|ask-.*|answered-round|refused-round)$/.test(k))).toEqual([]);
  });
  test("twice with differing params: each wake carries its own flags, each stream its own words, and the shrine hash stays fixed", async () => {
    const pin = shrine();
    const cap = stub();
    await run(summon("reader.cold.n2", pin, { model: "claude-fable-5-2", depth: "2" }), { launch: cap.launch });
    await run(summon("reader.cold.n3", pin, { model: "claude-sonnet-5", bench: "/srv/b" }), { launch: cap.launch });
    expect([...h.store.keys()].filter((t) => t.endsWith("-summoned"))).toEqual([]);
    expect(fieldsOf(wakeOf("reader.cold.n2", pin, { model: "claude-fable-5-2", depth: "2" }))).toMatchObject({ shrine: SHRINE, offerer: "hand", cap: "claude-cli", model: "claude-fable-5-2", depth: "2" });
    expect(fieldsOf(wakeOf("reader.cold.n3", pin, { model: "claude-sonnet-5", bench: "/srv/b" }))).toMatchObject({ shrine: SHRINE, model: "claude-sonnet-5" });
    expect(streamText("reader.cold.n2")).toContain("claude-cli claude-fable-5-2");
    expect(streamText("reader.cold.n3")).toContain("claude-cli claude-sonnet-5");
    expect(shrine()).toBe(pin);
    expect(cap.asks.map((a) => a.model)).toEqual(["claude-fable-5-2", "claude-sonnet-5"]);
  });
  test("the stream's words and the edge land ahead of the launch", async () => {
    const pin = shrine();
    const seen: { edge: Record<string, string> | null; entries: number } = { edge: null, entries: 0 };
    await run(summon("reader.cold.n2", pin), { launch: async () => { seen.edge = { ...fieldsOf(wakeOf("reader.cold.n2", pin))! }; seen.entries = streamText("reader.cold.n2").split("summoned by").length - 1; return { ok: true, pid: 1 }; } });
    expect(seen.edge).toMatchObject({ to: PET, stream: streamOf("reader.cold.n2"), bearing: "reader.cold.n2", shrine: SHRINE });
    expect(seen.edge!["breath"]).toBeUndefined();
    expect(seen.edge!["pid"]).toBeUndefined();
    expect(seen.entries).toBe(1);
  });
  test("a retry finds the summons standing and starts no second stream; a failed launch retries with no second fork", async () => {
    const pin = shrine();
    const failed = await run(summon("reader.cold.n2", pin), { launch: stub({ ok: false, code: "launch-cap-absent", message: "launch-cap-absent: nothing started" }).launch });
    expect(error(failed).code).toBe("launch-cap-absent");
    expect(error(failed).message).toContain(`lares msg to=cold-reader shrine=${SHRINE} bearing=reader.cold.n2`);
    const cap = stub();
    expect(data(await run(summon("reader.cold.n2", pin), { launch: cap.launch }))).toMatchObject({ decision: "launched", fork: { decision: "standing" } });
    expect(data(await run(summon("reader.cold.n2", pin), { launch: cap.launch }))).toMatchObject({ decision: "standing" });
    expect(cap.asks).toHaveLength(1);
    // The words landed once: the retry found them standing on the wake (its entry) and wrote none again.
    expect(streamText("reader.cold.n2").split("summoned by").length - 1).toBe(1);
  });
  test("RED: a refused launch closes its wake as refused, naming why: a hum meets no open edge from it, and the same line re-arms it", async () => {
    const pin = shrine();
    const failed = await run(summon("reader.cold.n2", pin), { launch: stub({ ok: false, code: "launch-cap-absent", message: "launch-cap-absent: nothing started" }).launch });
    expect(error(failed).code).toBe("launch-cap-absent");
    expect(fieldsOf(wakeOf("reader.cold.n2", pin))).toMatchObject({ breath: "refused", refused: "launch-cap-absent", why: "launch-cap-absent: nothing started" });
    await run(summon("reader.cold.n3", pin));
    h.store.set(`${M}residue/back-r`, { fields: { text: "done" }, rev: 1 });
    expect(closed(await run(returning(null, { record: `${M}residue/back-r` })))).toMatchObject({ edge: wakeOf("reader.cold.n3", pin), decision: "put" });
    expect(fieldsOf(wakeOf("reader.cold.n2", pin))!["returned"]).toBeUndefined();
    expect(data(await run(summon("reader.cold.n2", pin)))).toMatchObject({ decision: "launched", fork: { decision: "standing" } });
    expect(fieldsOf(wakeOf("reader.cold.n2", pin))!["breath"]).toBe("om");
  });
  test("a summons lands no msg: a refusing msg door stops nothing, and the words land in the stream", async () => {
    h.msgRefuse = "stream-forked: stream cold-reader shows 2 heads";
    const r = await run(summon("reader.cold.n3", shrine()));
    expect(data(r)).toMatchObject({ decision: "launched", fork: { decision: "landed", title: streamOf("reader.cold.n3") } });
    expect(h.calls.filter((c) => c.verb === "msg")).toHaveLength(0);
  });
});

describe("the wake reads its own stream live, no pin and no mandate record", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  test("om shrine=… bearing=… (the older line) wakes on the pet's own stream on that bearing, the shrine read live, the wake's launch beside it", async () => {
    const pin = shrine();
    ownShrine();
    await run(summon("reader.cold.n2", pin, { model: "claude-fable-5-2", branch: "bench/example/reader.cold.n2" }));
    vi.stubEnv("LARES_SUMMONED", `${PET}@${wakeOf("reader.cold.n2", pin, { model: "claude-fable-5-2", branch: "bench/example/reader.cold.n2" })}`);
    const r = await run(argv(["om", "cold-reader"], { shrine: pin, bearing: "reader.cold.n2" }));
    expect(r.exit).toBe(0);
    const text = String(data(r)["text"]);
    expect(text).toContain(`stream: ${streamOf("reader.cold.n2")} · you wake as cold-reader, serving the stream your wake names; its shrine reads live, never pinned`);
    expect(text).toContain("model claude-fable-5-2");
    expect(text).toContain("lares spirit hum cold-reader bearing=reader.cold.n2 file=-");
    expect(text).not.toContain("cold-reader#");
    expect(text).toContain(`slot='#/intent' aperture=arc`);
    expect(text).toContain(`streams: lares get filter='[prefix[${OWN_SHRINE}/]sort[title]]' recipe=default`);
  });
  test("a changed shrine stops nothing: the wake and another summons read it live", async () => {
    const pin = shrine();
    ownShrine();
    shrine("<<~ ahu slot=`#/intent`>>\n\nnew orders\n\n<<~/ahu>>");
    expect((await run(argv(["om", "cold-reader"], { shrine: pin, bearing: "reader.cold.n2" }))).exit).toBe(0);
    expect((await run(summon("reader.cold.n2", pin))).exit).toBe(0);
  });
});

describe("the return closes the open edge and joins the summoner's stream", () => {
  const S = "lar:///ha.ka.ba/memory/stream/";
  const HEAD = `${S}lares-alpha-00000001-coordinating`;
  const msgs = () => h.calls.filter((c) => c.verb === "msg");

  test("the first entry names the summoner's head; stream= outranks the session's own; a malformed one refuses", async () => {
    h.store.set(HEAD, { fields: { stream: "lares-alpha", note: "coordinating" }, rev: 1 });
    h.store.set(`${S}tern-00000002-y`, { fields: { stream: "tern", note: "y" }, rev: 1 });
    const pin = shrine();
    const r = await run(summon("reader.cold.n2", pin), { summoned: () => "lares-alpha" });
    // The summons lands words, never a msg: the stream names who offered it.
    expect(streamText("reader.cold.n2")).toContain("summoned by lares-alpha");
    expect(data(r)).toMatchObject({ summoner: "lares-alpha", offerer: "lares-alpha" });
    await run(summon("reader.cold.n3", pin, { stream: "tern" }), { summoned: () => "lares-alpha" });
    expect(streamText("reader.cold.n3")).toContain("summoned by tern");
    expect((await run(summon("reader.cold.n4", pin, { stream: "Tern" }))).exit).not.toBe(0);
    // A stream names the Spirit's pet by its grammar: a `#` breaks it and refuses, never strips (one meaning per symbol).
    expect((await run(summon("reader.cold.n4", pin, { stream: "tern#2" }))).exit).not.toBe(0);
    expect(msgs()).toHaveLength(0);
  });
  test("a return names the record on the edge, lands one msg on the summoner's stream, and lands it once", async () => {
    h.store.set(HEAD, { fields: { stream: "lares-alpha", note: "coordinating" }, rev: 1 });
    const pin = shrine();
    await run(summon("reader.cold.n2", pin), { summoned: () => "lares-alpha" });
    const edge = wakeOf("reader.cold.n2", pin, {}, "lares-alpha");
    const record = `${M}residue/back-1`;
    h.store.set(record, { fields: { text: "three findings" }, rev: 1 });
    const back = await run(returning("reader.cold.n2", { record }), { hand: SEAT });
    expect(back.exit).toBe(0);
    expect(fieldsOf(edge)!["returned"]).toBe(`${record}@sha256-back-1-1`);
    expect(closed(back)).toMatchObject({ edge, offerer: "lares-alpha", decision: "put" });
    expect(msgs()[0]!.args).toMatchObject({ stream: "lares-alpha", to: "lares-alpha", breath: edge, about: `${record}@sha256-back-1-1` });
    expect((msgs()[0]!.args["re"] as string[])[0]).toBe(SHRINE);
    const twice = await run(returning("reader.cold.n2", { record }), { hand: SEAT });
    expect(closed(twice)["join"]).toMatchObject({ decision: "standing" });
    expect(msgs()).toHaveLength(1);
  });
  test("a return naming no standing record refuses; one no summons names stands on its own; a hand's summons joins none", async () => {
    const pin = shrine();
    await run(summon("reader.cold.n5", pin));
    expect(error(await run(returning("reader.cold.n5", { record: `${M}residue/none` }))).code).toBe("return-unknown");
    h.store.set(`${M}residue/back-5`, { fields: { text: "done" }, rev: 1 });
    expect(closed(await run(returning("reader.cold.n7", { record: `${M}residue/back-5` })))).toBeNull();
    const back = await run(returning("reader.cold.n5", { record: `${M}residue/back-5` }));
    expect(closed(back)["join"]).toMatchObject({ decision: "skipped", title: null });
  });
  test("a re-summons on one bearing supersedes the earlier open edge, so the hum names one edge (the-wake.names.its-act)", async () => {
    const pin = shrine();
    await run(summon("reader.cold.n2", pin, { model: "a1" }));
    const second = await run(summon("reader.cold.n2", pin, { model: "a2" }));
    expect(data(second)["superseded"]).toEqual([wakeOf("reader.cold.n2", pin, { model: "a1" })]);
    expect(fieldsOf(wakeOf("reader.cold.n2", pin, { model: "a1" }))).toMatchObject({ superseded: wakeOf("reader.cold.n2", pin, { model: "a2" }) });
    expect(fieldsOf(wakeOf("reader.cold.n2", pin, { model: "a2" }))!["superseded"]).toBeUndefined();
    h.store.set(`${M}residue/back-2`, { fields: { text: "done" }, rev: 1 });
    expect(closed(await run(returning("reader.cold.n2", { record: `${M}residue/back-2` })))).toMatchObject({ edge: wakeOf("reader.cold.n2", pin, { model: "a2" }), decision: "put" });
  });
  test("a re-summons on another bearing leaves the first bearing's edge open", async () => {
    const pin = shrine();
    await run(summon("reader.cold.n2", pin));
    expect(data(await run(summon("reader.cold.n3", pin)))["superseded"]).toEqual([]);
    expect(fieldsOf(wakeOf("reader.cold.n2", pin))!["superseded"]).toBeUndefined();
  });
  test("a refused launch supersedes nothing", async () => {
    const pin = shrine();
    await run(summon("reader.cold.n2", pin, { model: "a1" }));
    const bad = await run(summon("reader.cold.n2", pin, { model: "a2" }), { launch: stub({ ok: false, code: "launch-cap-failed", message: "launch-cap-failed: no" }).launch });
    expect(error(bad).code).toBe("launch-cap-failed");
    expect(fieldsOf(wakeOf("reader.cold.n2", pin, { model: "a1" }))!["superseded"]).toBeUndefined();
  });
  test("a bare pet closes its one open edge; two streams' open edges refuse summons-ambiguous naming their bearings, and a bearing picks one", async () => {
    const pin = shrine();
    await run(summon("reader.cold.n2", pin));
    h.store.set(`${M}residue/back-a`, { fields: { text: "done" }, rev: 1 });
    expect(closed(await run(returning(null, { record: `${M}residue/back-a` })))).toMatchObject({ edge: wakeOf("reader.cold.n2", pin), decision: "put" });
    await run(summon("reader.cold.n3", pin));
    await run(summon("reader.cold.n4", pin));
    h.store.set(`${M}residue/back-b`, { fields: { text: "done" }, rev: 1 });
    const ambiguous = error(await run(returning(null, { record: `${M}residue/back-b` })));
    expect(ambiguous.code).toBe("summons-ambiguous");
    expect(ambiguous.message).toContain("reader.cold.n3");
    expect(ambiguous.message).toContain("reader.cold.n4");
    expect(closed(await run(returning("reader.cold.n4", { record: `${M}residue/back-b` })))).toMatchObject({ edge: wakeOf("reader.cold.n4", pin) });
    expect(fieldsOf(wakeOf("reader.cold.n3", pin))!["returned"]).toBeUndefined();
  });
  test("a return whose name holds `#` refuses by the pet-name grammar, as any malformed pet does", async () => {
    const r = error(await run(argv(["hum", "cold-reader#00002"], { text: "done" })));
    expect(r.code).toBe("spirit-pet-malformed");
    expect(r.message).toContain("no `#`: `#` carries the slot");
    expect(r.message).not.toContain("handback cold-reader bearing");
  });
});

describe("the wake names its act (the-wake.names.its-act)", () => {
  const DRIVES = "!! The course entries this Spirit carries\n\n# ''Founding night frictions.'' The first car of the founded house. · forge-boot\n\n# ''The wake names its act.'' The narrow first cut of S7. · forge-boot\n\n# landed 0123abc · ''Shims quote by gate.'' Three cars landed. · forge-boot";
  const ACT = "the-wake-names-its-act";
  test("a summons names the act it serves: the wake line, the wake record and the entry carry its slug, and om leads with it", async () => {
    const pin = shrine(ORDERS, DRIVES);
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin, { act: "The wake names its act" }), { launch: cap.launch });
    expect(r.exit).toBe(0);
    // The act rides the wake record, never the line (wake.speaks.the-nouns).
    expect(cap.asks[0]!.prompt).toBe(`lares spirit om ${PET} stream=lar:///ha.ka.ba/shrine/spirit/${PET}/reader.cold.n2`);
    expect(fieldsOf(wakeOf("reader.cold.n2", pin, { act: ACT }))).toMatchObject({ act: ACT });
    expect(streamText("reader.cold.n2")).toContain(`act ${ACT}`);
    ownShrine();
    vi.stubEnv("LARES_SUMMONED", `${PET}@${wakeOf("reader.cold.n2", pin, { act: ACT })}`);
    const om = await run(argv(["om", PET], { stream: streamOf("reader.cold.n2") }));
    vi.unstubAllEnvs();
    const text = String(data(om)["text"]);
    expect(text).toContain(`your act: ${ACT} · the act your wake names in ${streamOf("reader.cold.n2")}`);
    expect(text.indexOf("stream: ")).toBeLessThan(text.indexOf("your act:"));
  });
  test("the act's slug or its heading names the same wake", async () => {
    const pin = shrine(ORDERS, DRIVES);
    const cap = stub();
    await run(summon("reader.cold.n2", pin, { act: "The wake names its act." }), { launch: cap.launch });
    const again = await run(summon("reader.cold.n2", pin, { act: ACT }), { launch: cap.launch });
    // One wake: the slug and the heading hash to the same launch, so the second line finds the wake breathing.
    expect(cap.asks.map((a) => a.on)).toEqual([wakeOf("reader.cold.n2", pin, { act: ACT })]);
    expect(data(again)["decision"]).toBe("standing");
  });
  test("an act the slot does not name refuses summons-act-unknown, listing the open acts, and starts nothing", async () => {
    const pin = shrine(ORDERS, DRIVES);
    const cap = stub();
    const r = error(await run(summon("reader.cold.n2", pin, { act: "no such act" }), { launch: cap.launch }));
    expect(r.code).toBe("summons-act-unknown");
    expect(r.message).toContain("founding-night-frictions");
    expect(r.message).toContain(ACT);
    expect(cap.asks).toHaveLength(0);
  });
  test("an act the slot reads landed refuses summons-act-landed", async () => {
    const pin = shrine(ORDERS, DRIVES);
    const cap = stub();
    expect(error(await run(summon("reader.cold.n2", pin, { act: "shims-quote-by-gate" }), { launch: cap.launch })).code).toBe("summons-act-landed");
    expect(cap.asks).toHaveLength(0);
  });
  test("a malformed act refuses before anything lands", async () => {
    const pin = shrine(ORDERS, DRIVES);
    expect(error(await run(summon("reader.cold.n2", pin, { act: "!!!" }))).code).toBe("launch-act-malformed");
    expect(fieldsOf(wakeOf("reader.cold.n2", pin, { act: "!!!" }))).toBeNull();
  });
  test("a returning hum naming landed=<sha> marks the summons's act landed in the stream tiddler that holds it", async () => {
    const pin = shrine(ORDERS, DRIVES);
    await run(summon("reader.cold.n2", pin, { act: ACT }));
    h.store.set(`${M}residue/back-act`, { fields: { text: "done" }, rev: 1 });
    const back = await run(returning("reader.cold.n2", { record: `${M}residue/back-act`, landed: "2061ada51" }));
    expect(back.exit).toBe(0);
    expect(data(back)["actLanded"]).toMatchObject({ marked: true, act: ACT, head: "2061ada51" });
    expect(data(back)["actLanded"]).toMatchObject({ slot: COURSE_STREAM });
    const slot = h.store.get(COURSE_STREAM)!.fields["text"]!;
    expect(slot).toContain("# landed 2061ada51 · ''The wake names its act.''");
    expect(slot).toContain("# ''Founding night frictions.''");
    // A second hum finds it landed and marks nothing more.
    const again = await run(returning("reader.cold.n2", { record: `${M}residue/back-act`, landed: "2061ada51" }));
    expect(data(again)["actLanded"]).toMatchObject({ marked: false });
  });
  test("a hum naming no act marks nothing and says why; a malformed head refuses before the return lands", async () => {
    const pin = shrine(ORDERS, DRIVES);
    await run(summon("reader.cold.n2", pin, { note: "an errand" }));
    h.store.set(`${M}residue/back-act`, { fields: { text: "done" }, rev: 1 });
    const back = await run(returning("reader.cold.n2", { record: `${M}residue/back-act`, landed: "2061ada51" }));
    expect(data(back)["actLanded"]).toMatchObject({ marked: false, why: expect.stringContaining("act=<heading-slug>") });
    expect(h.store.get(COURSE_STREAM)!.fields["text"]).toBe(DRIVES);
    expect(error(await run(returning("reader.cold.n2", { record: `${M}residue/back-act`, landed: "not-a-sha" }))).code).toBe("usage");
  });
});
