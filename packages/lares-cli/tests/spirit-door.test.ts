/**
 * spirit-door.test.ts — `lares spirit om | ah | hum | round | residue | otakiage <pet-name>`: the pet name resolves the record,
 * the doors carry every act, a hum moves no slot line (the fold and the ash ledger burned), and otakiage reads a hand.
 * Wave: lar:///ha.ka.ba/memory/wave/spirit-om-ah-hum
 */
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";

const h = vi.hoisted(() => ({
  calls: [] as Array<{ verb: string; args: Record<string, unknown> }>,
  answer: (_verb: string, _args: Record<string, unknown>): Record<string, unknown> | Promise<Record<string, unknown>> => ({}),
  /** The vessel's owed band for one call (`rest`), as the seat stamps it; null: the call's changes sealed. */
  restFor: (_verb: string, _args: Record<string, unknown>): Record<string, unknown> | null => null,
  faces: [] as Array<{ handleIndex: number; petname: string; relation: string; mounted?: boolean }>,
}));
vi.mock("../src/vessel-faces.js", () => ({ liveFaces: async () => h.faces }));
vi.mock("../src/verb-call.js", () => ({
  DaemonUnreachable: class extends Error {},
  verbFailure: (err: unknown) => ({ code: "error", message: err instanceof Error ? err.message : String(err) }),
  runVerb: async (verb: string, args: Record<string, unknown>) => {
    h.calls.push({ verb, args });
    let output: Record<string, unknown>;
    // A verb that throws (the real reactor's refusal) crosses as the vessel sends it: its code leads the message.
    try { output = await h.answer(verb, args); } catch (e) { return { status: "error", requestId: "r", errorMessage: e instanceof Error ? e.message : String(e) }; }
    // A refusal crosses as the vessel sends one: the verb's own code leads its message.
    if (typeof output["refuse"] === "string") return { status: "error", requestId: "r", errorMessage: output["refuse"] };
    const rest = h.restFor(verb, args);
    return { status: "done", requestId: "r", results: { summary: { ok: true, output } }, ...(rest !== null ? { rest } : {}) };
  },
  // A face session answers as the vessel's own: these suites read what the door asks, never which session carried it.
  runVerbAsFace: async (verb: string, args: Record<string, unknown>) => {
    h.calls.push({ verb, args });
    const output = await h.answer(verb, args);
    if (typeof output["refuse"] === "string") return { status: "error", requestId: "r", errorMessage: output["refuse"] };
    return { status: "done", requestId: "r", results: { summary: { ok: true, output } } };
  },
}));
vi.mock("../src/env.js", async (orig) => ({
  ...(await orig<typeof import("../src/env.js")>()),
  vesselDid: async () => "0x" + "ab".repeat(32),
}));

import { cmdSpirit, shrineCarrier, SHRINE_SLOTS, omText, residueOf, slotBody, OM_CAP_CHARS, RECORD_BUDGET_BYTES, MEMORY_PREFIX, RESIDUE_CAP_CHARS } from "../src/commands/spirit.js";
import { residueFilter } from "@lararium/mesh/spirit-shrine";
import { COMPACTION_DISPLAY, COMPACTION_WORD } from "../src/spirit-words.js";
import { COMMANDS } from "../src/bin/lares.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { MemoryTiddlerStore, makeTiddlerGetReactor, makeTiddlerPutReactor, makeWikiRenderReactor } from "@lararium/tw5";
import { bootTestWiki, houseCanon, skipNote, wikiSkip } from "../../lararium-tw5/tests/test-wiki.js";
import { normalizeMemeSource } from "@lararium/tw5/meme-normalize";
import { stampCarrier } from "@lararium/memetic-frame";
import { WAKING_CARD_URI, WEAVE_URI, wakingCardCall, weaveCall } from "@lararium/mesh/spirit-unfold";
import { parseArgs, type ParsedArgs } from "../src/parse-args.js";

const SHRINES = "lar:///ha.ka.ba/shrine/spirit/";
const URI = "lar:///ha.ka.ba/shrine/spirit/lares-alpha";
/** The burned presence record's address: no act reads or writes under it (the-shrine-carries-the-lifecycle). */
const PRESENCE = `${MEMORY_PREFIX}presence/`;
const presencePuts = () => h.calls.filter((c) => c.verb === "tiddler-put" && String(c.args["title"]).startsWith(PRESENCE));
const ONE = URI;
/** A slot's digest as the door hands it back: the first 16 hex of the sha256 of its body. */
const digest = (body: string): string => createHash("sha256").update(body).digest("hex").slice(0, 16);
const LONG_SLOT = 5000;
const OPEN = "!! Open\n\n* a loop";
const FULL = "sha256:" + "f5".repeat(32);
const NOW = () => new Date("2026-11-24T12:00:00Z");
const HAND = () => ({ admit: "hand" }) as never;
const AI = () => ({ refusal: "hand-act-only" }) as never;

const ID = "abcdef012345";
const slots = (over: Record<string, number> = {}, extra: readonly string[] = []) => [
  { slot: "#/intent", bytes: over["#/intent"] ?? 900, first: "entry" },
  { slot: "#/kulana", bytes: over["#/kulana"] ?? 400, first: "open" },
  { slot: "#/instances", bytes: over["#/instances"] ?? 300, first: "instances" },
  ...extra.map((slot) => ({ slot, bytes: over[slot] ?? 100, first: slot })),
];
const framed = (slot: string, body: string) => `<<~ ahu slot=\`${slot}\`>>\n\n${body}\n\n<<~/ahu>>\n`;

interface StageOpts {
  kind?: "current" | "none"; slotBytes?: Record<string, number>; instances?: string; open?: string; patch?: string; put?: string;
  titles?: string[]; fields?: Record<string, string>; residue?: Record<string, Record<string, string>>;
  backlinks?: Record<string, string[]>; slotTexts?: Record<string, string>; entries?: Array<{ title: string; fields: Record<string, string> }>;
  /** Other familiars whose records stand, by pet name, each with its fields and its #/intent. */
  others?: Record<string, { fields?: Record<string, string>; entry?: string }>;
  /** Records a `[search[...]]` finds naming a title. */
  mentions?: Record<string, string[]>;
  /** The record's field puts answer `conflict` this many times before they land. */
  conflicts?: number;
  /** The carrier the wiki's fold answers the unfold call, by the rank it names; absent, the wiki's skin answers nothing. */
  carrier?: string | ((rank: string) => string);
  /** What the wiki answers for the weave's fold (`[[<weave>]meme-fold[…]]`); absent, the weave answers nothing. */
  weave?: string;
  /** What the waking card's render answers; absent, the wiki holds no template and the wake reads line by line. */
  wakingCard?: string;
  /** The render answers its text cut at the byte ceiling. */
  truncated?: boolean;
  /** Slot patches answer `conflict` this many times, a sibling instance's words landing first (`sibling`, by slot) at each. */
  patchConflicts?: number;
  sibling?: Record<string, string>;
  /** The ONE record (`lares/spirit/lares-alpha`), field-shaped, where one stands; a put on it lands here (patch and unset) and moves its hash. */
  one?: Record<string, string>;
  /** A plain record at the one address that names another pet (or none): no spirit answers there, and no shrine lands over it. */
  stray?: Record<string, string>;
  /** The partner findings `[lares.owed[<stream>],[findings]]` answers for the returning stream; absent, none stands. */
  unanswered?: Array<{ title: string; fields: Record<string, string> }>;
}

/** A stage holding one familiar record (or two, or none); its slots hold these words, its fields these, every write answers by its verb. */
function stage(opts: StageOpts = {}) {
  const kind = opts.kind ?? "current";
  const own = (title: unknown): boolean => kind === "none" ? false : title === URI;
  const other = (title: unknown): string | null => {
    const t = String(title);
    const pet = t.startsWith(SHRINES) ? t.slice(SHRINES.length) : null;
    return pet !== null && opts.others?.[pet] ? pet : null;
  };
  const founded = new Set<string>();
  const standing = (title: unknown): boolean => own(title) || other(title) !== null || founded.has(String(title));
  let conflicts = opts.conflicts ?? 0;
  const fields = { "spirit-id": ID, ...(opts.fields ?? {}) };
  let patchConflicts = opts.patchConflicts ?? 0;
  // The card's live canonical hash: its fields render into the carrier's meta, so a field put on the card moves it, as a slot patch does.
  let rev = 0;
  let plainRev = 0;
  const live = (): string => (rev === 0 ? FULL : "sha256:" + rev.toString(16).padStart(2, "0").repeat(32));
  const texts: Record<string, string> = { "#/instances": opts.instances ?? "!! Instances\n\n* one", "#/kulana": opts.open ?? "!! Open\n\n* a loop", ...(opts.slotTexts ?? {}) };
  const extra = Object.keys(opts.slotTexts ?? {}).filter((slot) => !["#/intent", "#/kulana", "#/instances"].includes(slot));
  h.answer = (verb, args) => {
    if (verb === "tiddler-get" && args["meme"] === true) {
      if (!standing(args["title"])) return { title: args["title"], tiddler: null };
      if (typeof args["slot"] === "string") {
        const o = other(args["title"]);
        const text = o !== null ? (args["slot"] === "#/intent" ? opts.others![o]!.entry ?? "! entry" : "x") : texts[String(args["slot"])] ?? "x";
        return { has: "has", meme: { uri: args["title"], slotText: framed(String(args["slot"]), text), canonicalHash: `partial:${String(args["slot"])}:${o !== null ? FULL : live()}`, bytes: 1600, slots: slots(opts.slotBytes, extra) } };
      }
      return { has: "<<~ has name=`rec`>>\n<<~ has name=`#/kulana`>>", meme: { uri: args["title"], canonicalHash: `card:${other(args["title"]) !== null ? FULL : live()}`, bytes: 1600, slots: slots(opts.slotBytes, extra) } };
    }
    if (verb === "wiki-render" && String(args["text"]).includes(WAKING_CARD_URI)) {
      return { recipe: args["recipe"], form: args["form"], text: opts.wakingCard ?? "", truncated: false, next: null };
    }
    if (verb === "wiki-render" && String(args["text"]).includes(WEAVE_URI)) {
      return { recipe: args["recipe"], form: args["form"], text: opts.weave ?? "", truncated: false, next: null };
    }
    if (verb === "wiki-render") {
      const rank = /aperture:"([a-z]+)"/.exec(String(args["text"]))?.[1] ?? "";
      return { recipe: args["recipe"], form: args["form"], text: typeof opts.carrier === "function" ? opts.carrier(rank) : opts.carrier ?? "", truncated: opts.truncated === true, next: null };
    }
    for (const [at, held, name] of [[ONE, opts.one, "one"]] as const) {
      if (args["title"] !== at || !held) continue;
      if (verb === "tiddler-get" && args["meme"] !== true) return { has: `<<~ has name=\`${name}\`>>`, tiddler: { fields: { title: at, ...held }, hash: `sha256-${name}-${plainRev}` } };
      if (verb === "tiddler-put") {
        if (args["base"] !== undefined && args["base"] !== `sha256-${name}-${plainRev}`) return { decision: "conflict" };
        Object.assign(held, (args["fields"] ?? {}) as Record<string, string>);
        for (const gone of (args["unset"] ?? []) as string[]) delete held[gone];
        plainRev++;
        return { decision: "put", hash: `sha256-${name}-${plainRev}` };
      }
    }
    if (verb === "tiddler-get") {
      const o = other(args["title"]);
      if (o !== null) return { tiddler: { fields: { title: args["title"], type: CARRIER_TYPE, "spirit-id": "fedcba987654", ...(opts.others![o]!.fields ?? {}) }, hash: "sha256-other" } };
      if (standing(args["title"])) return { tiddler: { fields: { title: args["title"], ...fields, ...(args["title"] === URI || founded.has(String(args["title"])) ? { type: CARRIER_TYPE } : {}) }, hash: "sha256-rec" } };
      if (String(args["title"]).startsWith("lar:///ha.ka.ba/shrine/spirit/")) return { tiddler: opts.stray ? { fields: { title: args["title"], ...opts.stray }, hash: "sha256-stray" } : null };
      return { tiddler: { fields: { title: args["title"], text: "first words\nmore", ...(opts.residue?.[String(args["title"])] ?? {}) }, textHash: "sha256-ab" } };
    }
    if (isSlotPut(verb, args)) {
      if (patchConflicts > 0) { patchConflicts--; rev++; Object.assign(texts, opts.sibling ?? {}); return { decision: "conflict", canonicalHash: live() }; }
      // A slot's put checks its partial base against the family's live hash: a field put on the record since the read moves it.
      if (opts.patch === undefined && String(args["base"] ?? "").replace(/^(partial:#\/[^:]+|skinny):/, "") !== live()) return { decision: "conflict", canonicalHash: live() };
      if ((opts.patch ?? "put") === "put") rev++;
      return { decision: opts.patch ?? "put", hash: `sha256-slot-${rev}`, canonicalHash: live() };
    }
    // A whole shrine rides as its root's text put; the family founds there and the answer names its carrier hash.
    if (isShrinePut(verb, args)) founded.add(String(args["title"]));
    if (isShrinePut(verb, args)) return { decision: "put", created: true, hash: "sha256-shrine", canonicalHash: "sha256:" + "22".repeat(32) };
    if (verb === "tiddler-put") {
      // The tiddler door's own laws (tiddler-verbs.ts): an append carries no text, base, field patch or unset; an append to a
      // title no record holds refuses unless `create` names it. The real reactor's own test rides below.
      const crossed = ["text", "base", "fields", "unset"].filter((n) => args[n] !== undefined && args[n] !== null);
      if (typeof args["append"] === "string" && crossed.length > 0) return { refuse: `append-alone: an append carries no ${crossed.join(", ")}; send those as their own put. Nothing moved.` };
      if (standing(args["title"]) && args["fields"] !== undefined && conflicts > 0) { conflicts--; return { decision: "conflict" }; }
      if (args["title"] === URI && (args["fields"] !== undefined || args["unset"] !== undefined)) {
        Object.assign(fields, (args["fields"] ?? {}) as Record<string, string>);
        for (const gone of (args["unset"] ?? []) as string[]) delete (fields as Record<string, string>)[gone];
        rev++;
      }
      return { decision: opts.put ?? "put" };
    }
    // THE STREAMS VIEW: the stream tiddlers under a shrine (`[prefix[<shrine>/]sort[title]]`) answer from the staged residue.
    const view = /^\[prefix\[(lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/[^\]]+\/)\]sort\[title\]\]$/.exec(String(args["filter"] ?? ""));
    if (verb === "wiki-filter" && view) {
      const under = Object.keys(opts.residue ?? {}).filter((t) => t.startsWith(view[1]!)).sort();
      return { titles: under, entries: under.map((t) => ({ title: t, fields: { title: t, ...opts.residue![t] } })) };
    }
    if (verb === "wiki-filter") {
      const filter = String(args["filter"]);
      if (/^\[prefix\[[^\]]+#\]\]$/.test(filter)) return { titles: [] };
      const linked = /^\[\[(.+)\]backlinks\[\]\]$/.exec(filter);
      if (linked) return { titles: opts.backlinks?.[linked[1]!] ?? [] };
      const searched = /^\[search\[(.+)\]\] -\[\[/.exec(filter);
      if (searched) return { titles: opts.mentions?.[searched[1]!] ?? [] };
      if (Array.isArray(args["fields"]) && (args["fields"] as string[]).includes("parent")) {
        const titles = opts.titles ?? [];
        return { titles, entries: titles.map((t) => ({ title: t, fields: { title: t, ...(opts.residue?.[t] ?? {}) } })) };
      }
      if (filter.includes("lares.owed") && filter.includes("[findings]")) return { entries: opts.unanswered ?? [], titles: (opts.unanswered ?? []).map((r) => r.title) };
      if (args["fields"]) return { entries: opts.entries ?? [] };
      return { titles: opts.titles ?? [] };
    }
    if (verb === "tiddler-delete") return { decision: "removed" };
    return {};
  };
}
const puts = (title: string) => h.calls.filter((c) => c.verb === "tiddler-put" && c.args["title"] === title);
/** A shrine slot's write: the plain put of the slot's own title (`<uri>#/x`) carrying its text. */
const isSlotPut = (verb: string, args: Record<string, unknown>): boolean => verb === "tiddler-put" && String(args["title"]).includes("#/") && typeof args["text"] === "string";
/** A whole shrine's landing: the plain put of the one address's root carrying the carrier as its text. */
const isShrinePut = (verb: string, args: Record<string, unknown>): boolean => verb === "tiddler-put" && String(args["title"]).startsWith("lar:///ha.ka.ba/shrine/spirit/") && !String(args["title"]).includes("#") && typeof args["text"] === "string";
const slotPuts = () => h.calls.filter((c) => isSlotPut(c.verb, c.args));
const shrinePuts = () => h.calls.filter((c) => isShrinePut(c.verb, c.args));
const LEDGER = `${MEMORY_PREFIX}state/ashes-2026-11`;

const argv = (positional: string[], options: Record<string, string> = {}): ParsedArgs =>
  ({ command: "spirit", positional, options, flags: { json: true } } as unknown as ParsedArgs);

async function run(args: ParsedArgs, seams = {}): Promise<{ exit: number; printed: Record<string, unknown> }> {
  const chunks: string[] = [];
  const out = vi.spyOn(process.stdout, "write").mockImplementation(((c: unknown) => { chunks.push(String(c)); return true; }) as never);
  const log = vi.spyOn(console, "log").mockImplementation((...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); });
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const exit = await cmdSpirit(args, { now: NOW, hand: HAND, ...seams });
    return { exit, printed: JSON.parse(chunks.join("").trim().split("\n").at(-1)!) as Record<string, unknown> };
  } finally { out.mockRestore(); log.mockRestore(); err.mockRestore(); }
}
const data = (r: { printed: Record<string, unknown> }) => r.printed["data"] as Record<string, unknown>;
const error = (r: { printed: Record<string, unknown> }) => r.printed["error"] as { code: string; message: string };

afterEach(() => { h.calls.length = 0; });

describe("a breath returns to its named home face", () => {
  test("om refuses to hand out unbound breath commands when the answering face has no pet name", async () => {
    stage();
    const base = h.answer;
    h.faces = [];
    h.answer = async (verb, args) => ({ ...(await base(verb, args)), face: 7 });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(error(r).code).toBe("spirit-home-unresolved");
    expect(error(r).message).toContain("h7");
  });
  test("a home matching the worn face keeps the ordinary ah path", async () => {
    vi.stubEnv("LARES_SUMMONED", "");
    h.faces = [{ handleIndex: 1, petname: "home-face", relation: "relation", mounted: true }];
    stage();
    const base = h.answer;
    h.answer = (verb, args) => (verb === "call" ? { wrote: ["x"], human: "" } : base(verb, args));
    try {
      const r = await run(argv(["ah", "lares-alpha"], { home: "home-face" }), { stdin: async () => "same home" });
      expect(r.exit).toBe(0);
      expect(h.calls.map((c) => c.verb)).toEqual(["call"]);
    } finally { h.faces = []; vi.unstubAllEnvs(); }
  });
  test("a locked home reports the house's owed id instead of a lost write", async () => {
    vi.stubEnv("LARES_SUMMONED", "");
    stage();
    const base = h.answer;
    h.answer = (verb, args) => {
      if (verb === "tiddler-put" && String(args["title"]).startsWith("home-face:lar:///")) return { status: "owed", owed: true, id: "votum-123" };
      return base(verb, { ...args, ...(typeof args["title"] === "string" ? { title: args["title"].replace(/^home-face:/, "") } : {}) });
    };
    try {
      const r = await run(argv(["ah", "lares-alpha"], { home: "home-face" }), { stdin: async () => "the report" });
      expect(error(r).code).toBe("owed");
      expect(error(r).message).toContain("votum-123");
      expect(error(r).message).not.toContain("nothing landed");
    } finally { vi.unstubAllEnvs(); }
  });
  test("a bare ah can queue at a locked home without reading that face first", async () => {
    vi.stubEnv("LARES_SUMMONED", "");
    stage();
    const base = h.answer;
    h.answer = (verb, args) => {
      if (String(args["title"]).startsWith("home-face:lar:///")) return verb === "tiddler-put" ? { status: "owed", id: "votum-locked" } : { refuse: "face-not-open: home locked" };
      return base(verb, args);
    };
    try {
      const r = await run(argv(["ah", "lares-alpha"], { home: "home-face" }), { stdin: async () => "a report" });
      expect(error(r).code).toBe("owed");
      expect(error(r).message).toContain("votum-locked");
    } finally { vi.unstubAllEnvs(); }
  });
  test("a hum queues at a locked home through the real return door", async () => {
    vi.stubEnv("LARES_SUMMONED", "");
    stage();
    const base = h.answer;
    h.answer = (verb, args) => {
      if (verb === "wiki-filter") return { entries: [] };
      if (verb === "tiddler-get" && args["recipe"] === "forge") return { tiddler: null };
      if (String(args["title"]).startsWith("home-face:lar:///")) return verb === "tiddler-put" ? { status: "owed", id: "votum-hum" } : { refuse: "face-not-open: home locked" };
      return base(verb, args);
    };
    try {
      const r = await run(argv(["hum", "lares-alpha"], { bearing: "breath.home.finds", home: "home-face" }), { stdin: async () => "a report" });
      expect(error(r).code).toBe("owed");
      expect(error(r).message).toContain("votum-hum");
    } finally { vi.unstubAllEnvs(); }
  });
  test("a hum to a locked home queues the words and the end mark, naming both ids", async () => {
    vi.stubEnv("LARES_SUMMONED", "");
    stage();
    const base = h.answer;
    let queued = 0;
    h.answer = (verb, args) => {
      if (verb === "wiki-filter") return { entries: [] };
      if (verb === "tiddler-get" && args["recipe"] === "forge") return { tiddler: null };
      if (String(args["title"]).startsWith("home-face:lar:///")) return verb === "tiddler-put" ? { status: "owed", id: `votum-${++queued}` } : { refuse: "face-not-open: home locked" };
      return base(verb, args);
    };
    try {
      const r = await run(argv(["hum", "lares-alpha"], { bearing: "breath.home.finds", home: "home-face" }), { stdin: async () => "a report" });
      expect(error(r).code).toBe("owed");
      expect(error(r).message).toContain("votum-1");
      expect(error(r).message).toContain("votum-2");
      expect(error(r).message).not.toMatch(/lost/);
      const puts = h.calls.filter((c) => c.verb === "tiddler-put" && String(c.args["title"]).startsWith("home-face:lar:///"));
      expect(puts).toHaveLength(2);
      const mark = puts[1]!.args;
      expect(mark["base"]).toBeUndefined();
      expect((mark["fields"] as Record<string, string>)["breath"]).toBe("hum");
      expect(typeof (mark["fields"] as Record<string, string>)["returned"]).toBe("string");
    } finally { vi.unstubAllEnvs(); }
  });
  test("a compaction lands when the home carry list refuses and names the unread lineage", async () => {
    stage();
    const base = h.answer;
    h.answer = (verb, args) => {
      if (verb === "wiki-filter" && String(args["filter"]).includes("hooili/")) return { refuse: "wiki-unreached: carry list offline" };
      return base(verb, { ...args, ...(typeof args["title"] === "string" ? { title: args["title"].replace(/^home-face:/, "") } : {}) });
    };
    const r = await run(argv(["hum", "lares-alpha"], { home: "home-face", end: "compaction" }), { stdin: async () => "a carry" });
    expect(r.exit).toBe(0);
    expect(String(data(r)["unread"])).toContain("carry");
    expect(h.calls.some((c) => c.verb === "tiddler-put" && String(c.args["title"]).startsWith("home-face:lar:///"))).toBe(true);
    expect(h.calls.find((c) => c.verb === "tiddler-put" && String(c.args["title"]).includes("hooili/"))?.args["fields"]).toMatchObject({ "lineage-unread": "true" });
  });
  test("the waking card names the answering face in its breath commands", async () => {
    stage({ wakingCard: "lares spirit ah lares-alpha home=home-face <<'EOF'\nlares spirit hum lares-alpha home=home-face bearing=breath.home.finds <<'EOF'\nrecord: lares spirit ah lares-alpha remains verbatim" });
    const local = h.answer;
    h.faces = [{ handleIndex: 7, petname: "home-face", relation: "face-relation" }];
    h.answer = async (verb, args) => ({ ...(await local(verb, args)), face: 7 });
    try {
      const r = await run(argv(["om", "lares-alpha"]));
      expect(r.exit).toBe(0);
      expect(String(data(r)["text"])).toContain("lares spirit ah lares-alpha home=home-face");
      expect(String(data(r)["text"])).toContain("lares spirit hum lares-alpha home=home-face");
      expect(String(data(r)["text"])).toContain("record: lares spirit ah lares-alpha remains verbatim");
      expect(h.calls.some((c) => c.verb === "wiki-render" && String(c.args["text"]).includes('home="""home-face"""'))).toBe(true);
    } finally { h.faces = []; }
  });
  test("a wake's rename instruction also names its home", async () => {
    stage();
    const base = h.answer;
    h.faces = [{ handleIndex: 7, petname: "home-face", relation: "face-relation" }];
    h.answer = async (verb, args) => ({ ...(await base(verb, args)), face: 7 });
    try {
      const r = await run(argv(["om", "lares-alpha"], { title: "An unrelated name" }));
      expect(String(data(r)["text"])).toContain("lares spirit ah lares-alpha home=home-face slot='#/intent'");
    } finally { h.faces = []; }
  });
  test("a slot addition reads and writes the named face with a whole put", async () => {
    stage();
    const local = h.answer;
    h.answer = (verb, args) => local(verb, {
      ...args,
      ...(typeof args["title"] === "string" ? { title: args["title"].replace(/^home-face:/, "") } : {}),
    });
    const r = await run(argv(["ah", "lares-alpha"], { home: "home-face", slot: "#/kulana", add: "the breath came home" }));
    expect(r.exit).toBe(0);
    const reads = h.calls.filter((c) => c.verb === "tiddler-get");
    const writes = h.calls.filter((c) => c.verb === "tiddler-put");
    expect(reads.some((c) => String(c.args["title"]).startsWith("home-face:lar:///"))).toBe(true);
    expect(writes.some((c) => String(c.args["title"]).startsWith("home-face:lar:///"))).toBe(true);
    expect(writes.every((c) => c.args["append"] === undefined)).toBe(true);
  });
});

describe("the spirit door stands in the command table", () => {
  test("its entry names every verb and every option its handler reads", () => {
    const entry = COMMANDS.find((c) => c.name === "spirit")!;
    expect(entry.verbs).toEqual(["help", "om", "ah", "hum", "otakiage"]);
  });
  test("hum hears every end: the folded verbs refuse as any unknown verb, and an end no end holds refuses usage", async () => {
    stage();
    for (const gone of ["handback", "residue", COMPACTION_WORD]) {
      const r = await run(argv([gone, "om-wright"], { text: "report" }));
      expect(r.exit).toBe(2);
      expect(error(r).message).toContain(`unknown verb "${gone}"`);
    }
    const r = await run(argv(["hum", "om-wright"], { end: "rest" }), { stdin: async () => "report" });
    expect(r.exit).toBe(2);
    expect(error(r).message).toContain("end= names how the stream ends: exit or compaction");
    expect(h.calls).toEqual([]);
  });
});

describe("om founds with intent: a course item becomes a spirit's work by the same om (rulings/om-founds-with-intent)", () => {
  const ITEM = "# ''Ferry read.'' Carry the ferry across.\n## child line\n";
  /** The stage's doors, the course-leave verb answering as the engine would: absent, preview, left, or a refusal. */
  const withCourse = (answer: (args: Record<string, unknown>) => Record<string, unknown>) => {
    const staged = h.answer;
    h.answer = (verb, args) => (verb === "course-leave" ? answer(args) : staged(verb, args));
  };
  const leaves = () => h.calls.filter((c) => c.verb === "course-leave").map((c) => c.args);
  test("RED: no found verb stands: `spirit found` refuses as an unknown verb and moves nothing", async () => {
    stage();
    const r = await run(argv(["found"], { work: "ferry", lead: "Ferry" }));
    expect(r.exit).toBe(2);
    expect(error(r).message).toContain('unknown verb "found"');
    expect(error(r).message).not.toMatch(/spirit found|work=|lead=/);
    expect(h.calls).toEqual([]);
  });
  test("RED: no carrier spells `lares spirit found`, `found work=` or `lead=`: the help and the canon name the om road alone", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const path = await import("node:path");
    const root = path.resolve(import.meta.dirname, "../../../bags");
    const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? walk(path.join(dir, d.name)) : d.name.endsWith(".mem") ? [path.join(dir, d.name)] : []);
    const naming = walk(root).filter((f) => /lares spirit found|spirit found work=|found work=<pet>/.test(readFileSync(f, "utf8")));
    expect(naming).toEqual([]);
  });
  test("an intent leading with a course item's title founds the shrine, then the item leaves the course, keyed on its title", async () => {
    stage({ kind: "none" });
    withCourse((args) => ({ verb: "course-leave", decision: args["dry"] === true ? "preview" : "left", title: args["title"], entry: ITEM, course: "lar:///ha.ka.ba/memory/state/course" }));
    const r = await run(argv(["om", "ferry-read"], { intent: ITEM }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(leaves()).toEqual([{ title: "Ferry read.", dry: true }, { title: "Ferry read." }]);
    const order = h.calls.map((c) => c.verb === "course-leave" ? `leave${c.args["dry"] === true ? "?" : ""}` : isShrinePut(c.verb, c.args) ? "shrine" : null).filter((v) => v !== null);
    expect(order).toEqual(["leave?", "shrine", "leave"]);
    expect(String(shrinePuts()[0]!.args["text"])).toContain("''Ferry read.'' Carry the ferry across.");
  });
  test("an intent naming no course title founds alone; no course-leave rides", async () => {
    stage({ kind: "none" });
    withCourse(() => { throw new Error("course-leave must not ride"); });
    const r = await run(argv(["om", "fresh-pet"], { intent: "carry the ferry across" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(leaves()).toEqual([]);
  });
  test("a course title answering two items refuses before the shrine founds, and nothing moves", async () => {
    stage({ kind: "none" });
    withCourse(() => ({ refuse: "entry-ambiguous: the title \"Ferry read.\" answers 2 top-level course items. Nothing moved." }));
    const r = await run(argv(["om", "ferry-read"], { intent: ITEM }));
    expect(r.exit).not.toBe(0);
    expect(JSON.stringify(r.printed)).toContain("entry-ambiguous");
    expect(shrinePuts()).toEqual([]);
  });
  test("an om onto a standing shrine never touches the course", async () => {
    stage();
    withCourse(() => { throw new Error("course-leave must not ride"); });
    await run(argv(["om", "lares-alpha"]));
    expect(leaves()).toEqual([]);
  });
  test("RED: no migrate verb stands: the one root holds every shrine, so `spirit migrate` refuses as an unknown verb and moves nothing", async () => {
    const r = await run(parseArgs(["spirit", "migrate", "dry=true", "json=true"]));
    expect(r.exit).not.toBe(0);
    expect(h.calls.some((c) => c.verb === "tiddler-put" || c.verb === "tiddler-delete" || c.verb === "tiddler-rename")).toBe(false);
  });
});

describe("the compaction's word stands in one place", () => {
  test("the door's word and the hooks' twin read one word, and no verb names it: a compaction hums", async () => {
    // The hooks ship as plain .mjs a harness runs unbuilt; the weld loads the module itself.
    const twin = (await import(new URL("../.claude-plugin/hooks/lares-spirit-core.mjs", import.meta.url).href)) as { COMPACTION_WORD: string; COMPACTION_DISPLAY: string };
    expect([twin.COMPACTION_WORD, twin.COMPACTION_DISPLAY]).toEqual([COMPACTION_WORD, COMPACTION_DISPLAY]);
    expect(COMPACTION_WORD).toMatch(/^[a-z]+$/);
    expect(COMMANDS.find((c) => c.name === "spirit")!.verbs).not.toContain(COMPACTION_WORD);
  });
});

describe("the pet name resolves the record", () => {
  test("a name no record answers refuses spirit-unknown on a read and names the listing", async () => {
    stage();
    const r = await run(argv(["hum", "nobody"]));
    expect(r.exit).toBe(3);
    expect(error(r).code).toBe("spirit-unknown");
    expect(error(r).message).toContain("lares get filter=");
  });

  test("RED (mantle.holds.intent): hum on a lane whose writers only beat through lares msg founds nothing without an intent", async () => {
    stage({ kind: "none", entries: [{ title: `${MEMORY_PREFIX}stream/lane-sheds-2-aaa`, fields: { title: `${MEMORY_PREFIX}stream/lane-sheds-2-aaa`, stream: "lane-sheds-2", note: "beat" } }] });
    const r = await run(argv(["hum", "lane-sheds-2"]));
    expect(error(r).code).toBe("spirit-intent-unseeded");
    expect(error(r).message).toContain("lares spirit om lane-sheds-2 intent=");
    expect(shrinePuts()).toEqual([]);
  });

  test("RED (mantle.holds.intent): om on a pet no record answers refuses, naming #/intent and the om that seeds it; intent= founds it", async () => {
    stage({ kind: "none" });
    const bare = await run(argv(["om", "fresh-pet"]));
    expect(bare.exit).toBe(4);
    expect(error(bare).code).toBe("spirit-intent-unseeded");
    expect(error(bare).message).toContain("#/intent");
    expect(error(bare).message).toContain("lares spirit om fresh-pet intent='<what this spirit wants>'");
    expect(shrinePuts()).toEqual([]);
    const seeded = await run(argv(["om", "fresh-pet"], { intent: "carry the ferry across" }));
    expect(seeded.exit, JSON.stringify(seeded.printed)).toBe(0);
    expect(shrinePuts().map((c) => c.args["title"])).toEqual([`lar:///ha.ka.ba/shrine/spirit/fresh-pet`]);
    expect(String(shrinePuts()[0]!.args["text"])).toContain("! fresh-pet ~ carry the ferry across");
    expect(data(seeded)).toMatchObject({ pet: "fresh-pet" });
    expect(data(seeded)["starter"]).toBeUndefined();
  });

  test("RED (mantle.holds.intent): intent= onto a shrine holding its #/intent refuses, naming the intent; a blank #/intent takes the words", async () => {
    stage({ slotTexts: { "#/intent": "! lares-alpha ~ read PR 412 cold" } });
    const stands = await run(argv(["om", "lares-alpha"], { intent: "something else" }));
    expect(error(stands).code).toBe("spirit-intent-stands");
    expect(error(stands).message).toContain('"lares-alpha ~ read PR 412 cold"');
    expect(slotPuts()).toEqual([]);
    stage({ slotTexts: { "#/intent": "" } });
    expect(error(await run(argv(["om", "lares-alpha"]))).code).toBe("spirit-intent-unseeded");
    const seeded = await run(argv(["om", "lares-alpha"], { intent: "! lares-alpha ~ hold the gate" }));
    expect(seeded.exit, JSON.stringify(seeded.printed)).toBe(0);
    expect(slotPuts().map((c) => [c.args["title"], c.args["text"]])).toEqual([[`${URI}#/intent`, "! lares-alpha ~ hold the gate"]]);
  });

  test("om never founds a record under a title's offer, nor at a precompact read", async () => {
    stage({ kind: "none" });
    await run(argv(["om", "lares-alpha"], { instance: "s-1", title: "Brand New Title" }));
    await run(argv(["om", "lares-alpha"], { source: "precompact" }));
    expect(shrinePuts()).toEqual([]);
  });

  test("hum on a name with no record and no stream family still refuses spirit-unknown, and a fold= read never founds", async () => {
    stage({ kind: "none", entries: [{ title: `${MEMORY_PREFIX}stream/lane-sheds-2-aaa`, fields: { title: "x", note: "beat" } }] });
    expect(error(await run(argv(["hum", "lane-sheds-2"], { fold: "#/kulana" }))).code).toBe("spirit-unknown");
    stage({ kind: "none" });
    expect(error(await run(argv(["hum", "lane-sheds-2"]))).code).toBe("spirit-unknown");
    expect(shrinePuts()).toEqual([]);
  });

  test("RED (mantle.holds.intent): ah on a pet with no shrine founds nothing, naming the om that seeds its intent", async () => {
    stage({ kind: "none" });
    const r = await run(argv(["ah", "nobody"], { slot: "#/kulana", text: "y" }));
    expect(error(r).code).toBe("spirit-intent-unseeded");
    expect(error(r).message).toContain("lares spirit om nobody intent=");
    expect(shrinePuts()).toEqual([]);
  });

  test("RED (one road): a bare ah's words ride stdin alone: add=, text= and file= refuse by name, an empty stdin refuses, and no door opens", async () => {
    stage();
    for (const opts of [{ add: "x" }, { text: "x" }, { file: "/tmp/ah.txt" }] as const) {
      const message = error(await run(argv(["ah", "lares-alpha"], opts), { stdin: async () => "words" })).message;
      expect(message, JSON.stringify(opts)).toContain(`${Object.keys(opts)[0]}= burned`);
      expect(message).toContain("lares spirit ah lares-alpha <<'EOF'");
      expect(message).not.toMatch(/\bbeat\b/);
    }
    expect(error(await run(argv(["ah", "lares-alpha"], {}), { stdin: async () => " \n" })).message).toContain("the words on stdin hold nothing");
    expect(h.calls.filter((c) => c.verb === "msg" || c.verb === "tiddler-put")).toEqual([]);
  });

  test("RED (words, not a path): a slot's text= or add= naming a file here refuses, naming file=, and nothing lands", async () => {
    stage();
    const path = join(mkdtempSync(join(tmpdir(), "words-")), "ah.txt");
    writeFileSync(path, "the words the path stands for");
    for (const opts of [{ text: path }, { add: path }] as const) {
      const message = error(await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", ...opts }))).message;
      expect(message, JSON.stringify(opts)).toContain(`file=${path}`);
    }
    expect(slotPuts()).toEqual([]);
    // A line that only mentions a path, or a path naming no file, still lands as words.
    for (const line of [`read ${path} next`, `${path}.absent`]) {
      expect((await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", add: line }))).exit, line).toBe(0);
    }
  });

  test("a malformed pet name refuses before any door opens", async () => {
    stage();
    const r = await run(argv(["om", "Bad Name"]));
    expect(error(r).code).toBe("spirit-pet-malformed");
    expect(h.calls).toEqual([]);
  });
});

describe("om wakes under the cap", () => {
  test("the wake text carries the skinny and #/kulana, and names the doors that true it", async () => {
    stage({ open: "!! Open\n\n* #516 awaits CI" });
    const r = await run(argv(["om", "lares-alpha"]));
    const text = String(data(r)["text"]);
    expect(text).toContain("<<~ has name=`rec`>>");
    expect(text).toContain("#516 awaits CI");
    expect(text).toContain("lares spirit ah lares-alpha");
    expect(text.length).toBeLessThanOrEqual(OM_CAP_CHARS);
    expect(text).toContain(`Latest ${COMPACTION_DISPLAY}: none stands yet; this wake reads the card alone.`);
  });

  test("the wake names the latest landing by title and hash, so the instance checks what it inherited", async () => {
    const landing = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-0123456789ab`;
    stage({ titles: [landing, `${MEMORY_PREFIX}${COMPACTION_WORD}/lares-alpha-two-ba9876543210`], residue: { [landing]: { depth: "2", instance: "s-1" } } });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(h.calls.find((c) => c.verb === "wiki-filter")!.args["filter"]).toBe(`[prefix[${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-]] [prefix[${MEMORY_PREFIX}${COMPACTION_WORD}/lares-alpha-]] +[!sort[landed]]`);
    expect(data(r)["latest"]).toBe(landing);
    expect(String(data(r)["text"])).toContain(`Latest ${COMPACTION_DISPLAY} (testimony, never mandate): ${landing} (hash 0123456789ab, depth 2, instance s-1)`);
  });

  test("an #/kulana past the cap cuts with a pointer to the whole slot", () => {
    const text = omText({ pet: "p", uri: URI, has: "has" }, { open: "x".repeat(20_000) });
    expect(text.length).toBeLessThanOrEqual(OM_CAP_CHARS);
    expect(text).toContain("#/kulana cut at the 9000-char wake cap");
  });
});

describe("ah trues one slot through the tiddler door's put on the slot's own title", () => {
  test("--text replaces the body under the slot's partial base", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "!! Open\n\n* trued" }));
    expect(r.exit).toBe(0);
    expect(slotPuts().at(-1)).toEqual({ verb: "tiddler-put", args: { recipe: "default", title: `${URI}#/kulana`, text: "!! Open\n\n* trued", base: `partial:#/kulana:${FULL}` } });
    // No writer field lands anywhere: git and the store's CRDT keep who wrote the slot.
    expect(presencePuts()).toEqual([]);
    expect(puts(URI).some((c) => Object.keys((c.args["fields"] as Record<string, string> | undefined) ?? {}).some((k) => k.startsWith("writer-")))).toBe(false);
  });

  test("span= rides the answer (the utterance's scale) and lands no field; aperture= never stands in for it", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "!! Open\n\n* trued", span: "beat", aperture: "theme" }));
    expect(r.exit).toBe(0);
    expect(presencePuts()).toEqual([]);
    expect(data(r)["span"]).toBe("beat");
    stage();
    const plain = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "!! Open\n\n* trued", aperture: "theme" }));
    expect(plain.exit).toBe(0);
    expect(presencePuts()).toEqual([]);
    expect(data(plain)["span"]).toBeUndefined();
  });

  test("RED: a span off the ladder refuses before any door opens", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", add: "* x", span: "wide" }));
    expect(r.exit).not.toBe(0);
    expect(slotPuts()).toEqual([]);
  });

  test("--add lands one line at the slot's end", async () => {
    stage({ instances: "!! Instances\n\n* one" });
    await run(argv(["ah", "lares-alpha"], { slot: "#/instances", add: "* two" }));
    expect(slotPuts().at(-1)!.args["text"]).toBe("!! Instances\n\n* one\n* two");
  });

  test("a stale --base never refuses: both versions land in a conflict stanza for hum to settle", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "y", base: "0000000000000000" }));
    expect(r.exit).toBe(0);
    expect(data(r)["conflict"]).toBe(true);
    expect(String(slotPuts()[0]!.args["text"])).toContain("!! conflict · #/kulana");
  });

  test("a --base naming the slot's own digest writes plain", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "y", base: digest(OPEN) }));
    expect(r.exit).toBe(0);
    expect(data(r)["conflict"]).toBeUndefined();
    expect(data(r)["digest"]).toBe(digest("y"));
  });

  test("an AI seat's whole-slot write names the slot digest it read, or refuses spirit-base-needed by name", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "y" }), { hand: AI });
    expect(error(r).code).toBe("spirit-base-needed");
    expect(error(r).message).toContain("base=<slot digest>");
    expect(slotPuts().length > 0).toBe(false);
  });

  test("RED: a whole-slot write from a branch nothing attests names its base too; the gate reads the chain, never a mark alone", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "y" }), { hand: () => ({ refusal: "hand-unattested" }) as never });
    expect(error(r).code).toBe("spirit-base-needed");
    expect(slotPuts().length > 0).toBe(false);
  });

  test("a record that keeps moving past every round refuses spirit-write-refused and names the retry", async () => {
    stage({ patch: "conflict" });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "y" }));
    expect(error(r).code).toBe("spirit-write-refused");
    expect(error(r).message).toContain("kept moving");
  });

  test("large waking slot writes land", async () => {
    stage({ slotTexts: { "#/attention": "!! Where" } });
    for (const slot of ["#/kulana", "#/attention"]) {
      const r = await run(argv(["ah", "lares-alpha"], { slot, text: "z".repeat(LONG_SLOT) }));
      expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    }
  });

  test("a #/grant write past 1024 bytes lands: only the waking slots refuse", async () => {
    stage({ slotTexts: { "#/grant": "!! The grant" } });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/grant", text: "v".repeat(3000) }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(slotPuts().length > 0).toBe(true);
  });

  test("a record past its advisory weight lands the write, and hum and om name the total and the heaviest slot", async () => {
    stage({ slotBytes: { "#/intent": 5900 } });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "z".repeat(600) }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const hum = await run(argv(["hum", "lares-alpha"]));
    expect(String(data(hum)["advisory"])).toMatch(/^advisory: the record holds 6600 bytes, past 6144; heaviest #\/intent 5900/);
    expect(data(hum)["oversize"]).toEqual([]);
    const om = await run(argv(["om", "lares-alpha"]));
    expect(String(data(om)["text"])).toContain("advisory: the record holds 6600 bytes");
    expect(RECORD_BUDGET_BYTES).toBe(6144);
  });

  test("a shrink lands even where the slot stands over its budget", async () => {
    stage({ open: "w".repeat(2000), slotBytes: { "#/kulana": 2000 } });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "short" }));
    expect(r.exit).toBe(0);
  });

  test("secret-shaped words refuse under the strict reading, bare minted hex included", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: `a ward ticket ${"ab".repeat(32)}` }));
    expect(error(r).code).toBe("spirit-secret-shaped");
    expect(slotPuts().length > 0).toBe(false);
  });

  test("the guard reads only the lines a write brings: a standing hex run never blocks a clean line, and a new one names itself", async () => {
    const hex = "ab".repeat(32);
    stage({ open: `!! Open\n\n* a ward ticket ${hex}` });
    expect((await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", add: "* a clean loop" }))).exit).toBe(0);
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", add: `* another ${"cd".repeat(32)}` }));
    expect(error(r).code).toBe("spirit-secret-shaped");
    expect(error(r).message).toContain("line 4");
    expect(error(r).message).not.toContain("cd".repeat(32));
  });

  test("a slot the record lacks refuses spirit-slot-missing and lists the slots", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/nope", text: "y" }));
    expect(error(r).code).toBe("spirit-slot-missing");
    expect(error(r).message).toContain("#/intent #/kulana #/instances");
  });

  test("two sources refuse as usage", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "y", add: "z" }));
    expect(r.exit).toBe(2);
  });
});

describe("hum measures and folds", () => {
  test("a large waking slot carries its measured size without a cap", async () => {
    stage({ slotBytes: { "#/kulana": 2100 } });
    const r = await run(argv(["hum", "lares-alpha"]));
    expect(data(r)["oversize"]).toEqual([]);
    expect(data(r)["total"]).toBe(3300);
  });

  test("--fold alone numbers the slot's lines", async () => {
    stage({ instances: "!! Instances\n\n* one\n* two" });
    const r = await run(argv(["hum", "lares-alpha"], { fold: "#/instances" }));
    expect(data(r)["lines"]).toEqual(["!! Instances", "", "* one", "* two"].map((text, i) => ({ n: i + 1, text, digest: digest(text) })));
  });

  test("--fold names the slot's digest beside its lines: the base a hand's whole write names", async () => {
    stage({ instances: "!! Instances\n\n* one\n* two" });
    const r = await run(argv(["hum", "lares-alpha"], { fold: "#/instances" }));
    expect(data(r)["digest"]).toBe(digest("!! Instances\n\n* one\n* two"));
    expect(h.calls.some((c) => c.verb === "tiddler-put")).toBe(false);
  });

  test("the fold burned (shrine-streams-as-tiddlers): line= refuses usage naming the listing and the whole write, and no ledger nor slot takes a put", async () => {
    stage({ instances: "!! Instances\n\n* one\n* two" });
    for (const opts of [{ fold: "#/instances", line: "3", expect: digest("* one") }, { fold: "#/instances", line: "2" }, { line: "3" }]) {
      const r = await run(argv(["hum", "lares-alpha"], opts));
      expect(r.exit).toBe(2);
      expect(JSON.stringify(r.printed)).toContain("base=<digest>");
    }
    expect(h.calls.some((c) => c.verb === "tiddler-put")).toBe(false);
    expect(h.calls.some((c) => String(c.args["title"] ?? "").includes("state/ashes-"))).toBe(false);
  });

  test("a hand trims a slot by writing it whole under the listed digest; git holds what left, no ash ledger", async () => {
    stage({ instances: "!! Instances\n\n* one\n* two" });
    const listed = String(data(await run(argv(["hum", "lares-alpha"], { fold: "#/instances" })))["digest"]);
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/instances", text: "!! Instances\n\n* two", base: listed }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(slotPuts().at(-1)!.args["text"]).toBe("!! Instances\n\n* two");
    expect(h.calls.some((c) => String(c.args["title"] ?? "").includes("state/ashes-"))).toBe(false);
  });
});

describe("the compaction verb and residue land after the strict secret-shape guard", () => {
  test("a carry lands at <word>/<spirit-id>-<hash12> with its lineage, writes nothing to the card, and hands back no lineage line (era A sunset)", async () => {
    stage();
    const r = await run(argv(["hum", "lares-alpha"], { end: "compaction" }), { stdin: async () => "the summary\nclosing\n* a loop" });
    expect(r.exit).toBe(0);
    const title = String(data(r)["title"]);
    expect(title).toMatch(new RegExp(`^${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-[0-9a-f]{12}$`));
    expect(puts(title)[0]!.args).toMatchObject({ create: true, text: "the summary\nclosing\n* a loop", fields: { landed: "2026-11-24T12:00:00.000Z", "spirit-id": ID, parent: "", depth: "1", "record-base": FULL } });
    expect(slotPuts().length > 0).toBe(false);
    expect(puts(URI)).toHaveLength(0);
    for (const burned of ["filed", "instancesLine", "unfiled"]) expect(data(r)).not.toHaveProperty(burned);
  });

  test("a secret-shaped summary lands nothing", async () => {
    stage();
    const r = await run(argv(["hum", "lares-alpha"], { end: "compaction" }), { stdin: async () => "token ghp_" + "A".repeat(36) });
    expect(error(r).code).toBe("spirit-secret-shaped");
    expect(h.calls.some((c) => c.verb === "tiddler-put")).toBe(false);
  });

  test("the guard reads the uncut text: a secret past the cap still refuses", async () => {
    stage();
    const r = await run(argv(["hum", "om-wright"], {}), { stdin: async () => `${"x".repeat(RESIDUE_CAP_CHARS + 10)} ghp_${"A".repeat(36)}`, summoned: () => "om-wright" });
    expect(error(r).code).toBe("spirit-secret-shaped");
    expect(h.calls).toEqual([]);
  });

  test("a return writes no record of its own: with no stream to land in it refuses return-streamless and lands nothing", async () => {
    stage();
    const r = await run(argv(["hum", "om-wright"], {}), { stdin: async () => "Om-Wright (Lares Spirit) — PR #600", edge: async () => null, summoned: () => "om-wright" });
    expect(error(r).code).toBe("return-streamless");
    expect(h.calls.some((c) => c.verb === "tiddler-put")).toBe(false);
  });

});

describe("hum: a stream's return, the one door every fire runs", () => {
  const BACK = `${MEMORY_PREFIX}residue/om-wright-report`;
  const STREAM = "lar://forge/ha.ka.ba/shrine/spirit/om-wright/om.wright.second";
  const edgeSeam = () => {
    const asks: Array<Record<string, unknown>> = [];
    const edge = async (ask: Record<string, unknown>) => {
      asks.push(ask);
      return { edge: STREAM, offerer: "hand", decision: "put" as const };
    };
    return { asks, edge };
  };

  test("a report lands as words in the stream (the-shrine-carries-the-lifecycle): the edge hears the pet, the bearing and the words, and hum writes no record", async () => {
    stage();
    const seam = edgeSeam();
    const back = await run(argv(["hum", "om-wright"], {}), { stdin: async () => "Om-Wright (Lares Spirit)\nreport", edge: seam.edge, summoned: () => "om-wright" });
    expect(back.exit).toBe(0);
    expect(seam.asks).toEqual([{ pet: "om-wright", bearing: null, stream: null, words: "Om-Wright (Lares Spirit)\nreport" }]);
    expect(data(back)).toMatchObject({ pet: "om-wright", bearing: null, stream: STREAM, edge: { offerer: "hand", decision: "put" } });
    expect(h.calls.some((c) => c.verb === "tiddler-put")).toBe(false);
    expect(h.calls.some((c) => c.args["title"] === URI)).toBe(false);
  });

  test("the line's bearing and stream= ride to the edge as named", async () => {
    stage();
    const seam = edgeSeam();
    expect((await run(argv(["hum", "om-wright"], { bearing: "om.wright.second", stream: STREAM }), { stdin: async () => "report", edge: seam.edge })).exit).toBe(0);
    expect(seam.asks).toEqual([{ pet: "om-wright", bearing: "om.wright.second", stream: STREAM, words: "report" }]);
  });

  test("RED (one road): record=, file= and text= burned: each refuses by name, its cure naming stdin, and nothing lands", async () => {
    stage();
    const seam = edgeSeam();
    for (const opts of [{ record: `${BACK}@sha256-back` }, { file: "/tmp/hum.txt" }, { text: "report" }]) {
      const r = await run(argv(["hum", "om-wright"], { ...opts, bearing: "om.wright.second" }), { stdin: async () => "report", edge: seam.edge });
      expect(r.exit, JSON.stringify(opts)).toBe(2);
      expect(error(r).message).toContain(`${Object.keys(opts)[0]}= burned`);
      expect(error(r).message).toContain("lares spirit hum om-wright bearing=om.wright.second <<'EOF'");
    }
    expect(seam.asks).toEqual([]);
    expect(h.calls.some((c) => c.verb === "tiddler-put")).toBe(false);
  });

  test("RED (one road): a hum with nothing on stdin refuses and lands nothing; the answer echoes the head and length of what landed", async () => {
    stage();
    const seam = edgeSeam();
    const empty = await run(argv(["hum", "om-wright"], { bearing: "om.wright.second" }), { stdin: async () => "  \n", edge: seam.edge });
    expect(error(empty).message).toContain("the words on stdin hold nothing");
    expect(seam.asks).toEqual([]);
    const r = await run(argv(["hum", "om-wright"], { bearing: "om.wright.second" }), { stdin: async () => "head line landed\nsecond line", edge: seam.edge });
    expect(r.exit).toBe(0);
    expect(data(r)["words"]).toEqual({ head: "head line landed", chars: 28, lines: 2 });
  });

  test("a return refuses while a partner's finding stands unanswered, naming it, and lands nothing: the card holds a stream at home, the terminal asks first for one away (weave#/close)", async () => {
    const FINDING = "lar:///ha.ka.ba/shrine/spirit/om-wright/msg/hear/crest-drops-writer", SECOND = "om-wright/om.wright.second";
    const LUNA = "lar://forge/ha.ka.ba/shrine/spirit/om-wright/luna.reads.crest", NOTE = "finding: the crest line drops the writer";
    for (const at of [`lar:///ha.ka.ba/shrine/spirit/${SECOND}`, `lar://forge/ha.ka.ba/shrine/spirit/${SECOND}`]) {
      const home = at.startsWith("lar:///");
      stage({ unanswered: [{ title: FINDING, fields: { title: FINDING, "msg-from": LUNA, note: NOTE } }] });
      const base = h.answer;
      h.answer = (verb, args) => (verb === "call" ? { wrote: [], human: `${FINDING} (${LUNA}: ${NOTE})` } : base(verb, args));
      h.calls.length = 0;
      const held = await run(argv(["hum", "om-wright"], { stream: at }), { stdin: async () => "report" });
      expect(error(held).code).toBe("return-unanswered");
      expect(error(held).message).toContain(`${FINDING} (${LUNA}: ${NOTE})`);
      expect(error(held).message).toContain(`lares msg stream=om-wright caused-by=${FINDING} note=`);
      expect(h.calls.filter((c) => c.verb === "call").map((c) => [c.args["verb"], (c.args["params"] as Record<string, unknown>)["words"]])).toEqual(home ? [["lar:///face.spirit.returns", "report"]] : []);
      expect(h.calls.filter((c) => c.verb === "wiki-filter" && String(c.args["filter"]).includes("lares.owed")).map((c) => c.args["filter"])).toEqual(home ? [] : [`[lares.owed[lar:///ha.ka.ba/shrine/spirit/${SECOND}],[findings]]`]);
      expect(h.calls.some((c) => c.verb === "tiddler-put" || c.verb === "msg")).toBe(false);
    }
  });

  test("CONTROL: a return with every finding answered lands as before", async () => {
    stage({ unanswered: [] });
    const seam = edgeSeam();
    const r = await run(argv(["hum", "om-wright"], { bearing: "om.wright.second" }), { stdin: async () => "report", edge: seam.edge });
    expect(r.exit).toBe(0);
    expect(seam.asks).toHaveLength(1);
  });

  test("a return lands when its home findings list cannot be read, and says which list stayed unread", async () => {
    stage();
    const base = h.answer;
    h.answer = (verb, args) => verb === "wiki-filter" && String(args["filter"]).includes("lares.owed")
      ? { refuse: "wiki-unreached: home list offline" } : base(verb, args);
    const seam = edgeSeam();
    const r = await run(argv(["hum", "om-wright"], { bearing: "om.wright.second", home: "home-face" }), { stdin: async () => "report", edge: seam.edge });
    expect(r.exit).toBe(0);
    expect(seam.asks).toHaveLength(1);
    expect(data(r)["unread"]).toContain("findings");
    expect(h.calls.some((c) => c.verb === "wiki-filter" && c.args["title"] === "home-face:lar:///")).toBe(true);
  });


  test("the strict guard reads a return as it reads residue: a secret-shaped report lands nothing and closes no edge", async () => {
    stage();
    const seam = edgeSeam();
    const r = await run(argv(["hum", "om-wright"], { bearing: "om.wright.second" }), { stdin: async () => "token ghp_" + "A".repeat(36), edge: seam.edge });
    expect(error(r).code).toBe("spirit-secret-shaped");
    expect(h.calls).toEqual([]);
    expect(seam.asks).toEqual([]);
  });

  test("a return names a well-formed returner: a pet by its grammar and a three-term bearing", async () => {
    stage();
    expect((await run(argv(["hum", "om-wright#bad instance"], {}), { stdin: async () => "report" })).exit).toBe(2);
    const hashed = await run(argv(["hum", "om-wright#2"], {}), { stdin: async () => "report" });
    expect(hashed.exit).toBe(2);
    expect(error(hashed).code).toBe("spirit-pet-malformed");
    expect((await run(argv(["hum", "om-wright"], { bearing: "om.wright" }), { stdin: async () => "report" })).exit).toBe(2);
    expect(error(await run(argv(["hum", "Om Wright"], {}), { stdin: async () => "report" })).code).toBe("spirit-pet-malformed");
    expect(h.calls).toEqual([]);
  });
});

describe("otakiage burns the residue and keeps the card", () => {
  const round = `${MEMORY_PREFIX}${COMPACTION_WORD}/lares-alpha-0123456789ab`;
  const hand = `${MEMORY_PREFIX}spirit/${ID}-return-ba9876543210`;
  const other = `${MEMORY_PREFIX}${COMPACTION_WORD}/lares-alpha-two-0123456789ab`;
  const fresh = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-aaaaaaaaaaaa`;
  const old = { landed: "2026-11-01T00:00:00.000Z" };

  test("an AI seat refuses hand-act-only and names the command", async () => {
    stage({ titles: [round] });
    const r = await run(argv(["otakiage", "lares-alpha"]), { hand: AI });
    expect(error(r).code).toBe("hand-act-only");
    expect(error(r).message).toContain("lares spirit otakiage lares-alpha");
    expect(h.calls).toEqual([]);
  });

  test("a branch nothing attests refuses hand-unattested, names the command, and calls no door", async () => {
    stage({ titles: [round] });
    const r = await run(argv(["otakiage", "lares-alpha"]), { hand: () => ({ refusal: "hand-unattested" }) as never });
    expect(error(r).code).toBe("hand-unattested");
    expect(error(r).message).toContain("lares spirit otakiage lares-alpha");
    expect(error(r).message).toContain("whose processes the host can read");
    expect(h.calls).toEqual([]);
  });

  test("RED: the hand burns the residue through the delete door, the card stays, and the receipt names the lane's landed git head; no ash pin", async () => {
    const head = `bench/lares-alpha/the.lane.lands@${"c".repeat(40)}`;
    stage({ titles: [round, hand, other], fields: { distilled: "2026-11-20T00:00:00.000Z" }, residue: { [round]: old, [hand]: { ...old, tags: "ash-ready" }, [`${MEMORY_PREFIX}lane-head/lares-alpha`]: { about: head, ancestry: "in-develop" } } });
    const r = await run(argv(["otakiage", "lares-alpha"]));
    expect(data(r)["burned"]).toEqual([round, hand]);
    expect(h.calls.filter((c) => c.verb === "tiddler-delete").map((c) => c.args["title"])).toEqual([round, hand]);
    expect(h.calls.some((c) => c.verb === "tiddler-delete" && c.args["title"] === URI)).toBe(false);
    expect(data(r)["receipt"]).toBe(head);
    expect(data(r)).not.toHaveProperty("ledger");
    expect(puts(LEDGER)).toHaveLength(0);
  });

  test("the distill mark stands on the shrine itself", async () => {
    stage({ titles: [round], fields: { distilled: "2026-11-20T00:00:00.000Z" }, residue: { [round]: old } });
    const r = await run(argv(["otakiage", "lares-alpha"]));
    expect(data(r)["burned"]).toEqual([round]);
  });

  test("residue the last distill mark leaves uncovered, or that a link still reaches, stays and names why", async () => {
    stage({ titles: [round, fresh, hand], fields: { distilled: "2026-11-20T00:00:00.000Z" }, residue: { [round]: old, [fresh]: { landed: "2026-11-23T00:00:00.000Z" }, [hand]: { ...old, tags: "ash-ready" } }, backlinks: { [hand]: [`${MEMORY_PREFIX}state/handoff`] } });
    const r = await run(argv(["otakiage", "lares-alpha"]));
    expect(data(r)["burned"]).toEqual([round]);
    const held = data(r)["held"] as Array<{ title: string; why: string }>;
    expect(held.map((x) => x.title)).toEqual([fresh, hand]);
    expect(held[0]!.why).toContain("after the last distill mark");
    expect(held[1]!.why).toContain("1 link(s) still reach it");
  });

  test("with no distill mark standing, nothing burns", async () => {
    stage({ titles: [round], residue: { [round]: old } });
    const r = await run(argv(["otakiage", "lares-alpha"]));
    expect(data(r)["burned"]).toEqual([]);
    expect(h.calls.some((c) => c.verb === "tiddler-delete")).toBe(false);
  });

  test("the residue filter also reaches the spirit's own stream entries and lane stubs, and nothing else under the stage", () => {
    const M = MEMORY_PREFIX;
    const stream = `${M}stream/lares-alpha-00001-0a1b2c`, streamId = `${M}stream/${ID}-00002-ffee`;
    const lane = `${M}lanes/lares-alpha/head`;
    const keep = [URI, `${M}presence/lares-alpha`, `${M}state/ash-lares-alpha-2026-12-01`, `${M}claude/lares-alpha-notes`, `${M}research/lares-alpha-study`,
      `${M}stream/lares-alpha-two-00001-0a`, `${M}stream/other-00001-0a`, `${M}lanes/lares-alpha-two/head`, `${M}stream/lares-alpha-notes`];
    expect(residueOf(["lares-alpha", ID], [stream, streamId, lane, ...keep])).toEqual([stream, streamId, lane]);
    const filter = residueFilter(["lares-alpha"]);
    for (const part of [`[prefix[${M}stream/lares-alpha-]]`, `[prefix[${M}lanes/lares-alpha/]]`]) expect(filter).toContain(part);
  });

  test("a stream entry stamped in the wiki's own time burns once the distill mark covers it, and holds past it", async () => {
    const M = MEMORY_PREFIX;
    const before = `${M}stream/lares-alpha-00001-0a1b2c`, after = `${M}stream/lares-alpha-00002-0a1b2c`;
    stage({ titles: [before, after], fields: { distilled: "2026-11-20T00:00:00.000Z" }, residue: { [before]: { created: "20261101120000000" }, [after]: { created: "20261123120000000" } } });
    const r = await run(argv(["otakiage", "lares-alpha"]));
    expect(data(r)["burned"]).toEqual([before]);
    expect((data(r)["held"] as Array<{ title: string }>).map((x) => x.title)).toEqual([after]);
  });

  test("ah distill=true sets the distill mark by itself, writing no slot, and the otakiage cure names that call", async () => {
    stage({ titles: [], slotTexts: { "#/kulana": "!! Open" } });
    const r = await run(argv(["ah", "lares-alpha"], { distill: "true" }));
    expect(r.exit).toBe(0);
    expect(puts(URI).some((c) => Boolean((c.args["fields"] as Record<string, string> | undefined)?.["distilled"]))).toBe(true);
    expect(h.calls.some((c) => c.verb === "tiddler-put" && String(c.args["title"]).includes("#/"))).toBe(false);
    stage({ titles: [] });
    const out = await run(argv(["otakiage", "lares-alpha"]));
    expect(out.exit).toBe(0);
    expect(data(out)["distill"]).toBe("lares spirit ah lares-alpha distill=true");
  });

  test("the residue filter reaches no sibling key's residue", () => {
    expect(residueOf(["lares-alpha", ID], [round, hand, other, URI])).toEqual([round, hand]);
  });
});

describe("the record resolves once, and a stable id keys its residue", () => {
  test("a record with no spirit-id mints one once, from its address and base", async () => {
    stage({ fields: { "spirit-id": "" } });
    await run(argv(["om", "lares-alpha"]));
    const minted = puts(URI).find((c) => (c.args["fields"] as Record<string, string> | undefined)?.["spirit-id"]);
    expect(String((minted!.args["fields"] as Record<string, string>)["spirit-id"])).toMatch(/^[0-9a-f]{12}$/);
  });

  test("RED mu=pentacle previews the wake: the card reads whole, the spirit-id is never minted, and no door write lands (the launcher's read)", async () => {
    stage({ fields: { "spirit-id": "" } });
    const r = await run(argv(["om", "lares-alpha"], { mu: "pentacle" }));
    expect(r.exit).toBe(0);
    expect(String(data(r)["text"])).toContain("lares spirit ah lares-alpha");
    expect(h.calls.filter((c) => c.verb === "tiddler-put"), "a preview lands nothing").toEqual([]);
    const live = await run(argv(["om", "lares-alpha"]));
    expect(live.exit).toBe(0);
    expect(puts(URI).some((c) => (c.args["fields"] as Record<string, string> | undefined)?.["spirit-id"]), "the same om without the preview mints, so the preview held it back").toBe(true);
  });

  test("a preview that would found a shrine or seed an intent refuses and lands nothing; a bearing names its stream's seed, so it never previews", async () => {
    stage({ kind: "none" });
    const founding = await run(argv(["om", "lares-alpha"], { mu: "pentacle", intent: "tends the cold reader" }));
    expect(founding.exit).not.toBe(0);
    expect(error(founding).code).toBe("spirit-preview-writes");
    const bearing = await run(argv(["om", "lares-alpha"], { mu: "pentacle", bearing: "reader.cold.reads" }));
    expect(bearing.exit).not.toBe(0);
    expect(h.calls.filter((c) => c.verb === "tiddler-put")).toEqual([]);
  });

  test("budgets and the cadence read from the record's own fields", async () => {
    stage({ fields: { "slot-budget": "2000", "true-up-every": "10" } });
    const grown = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "z".repeat(1500) }));
    expect(grown.exit).toBe(0);
    const woke = await run(argv(["om", "lares-alpha"]));
    expect(data(woke)["every"]).toBe(10);
  });
});

describe("fork the instance, fence the card", () => {
  test("no epoch orders instances and none refuses: an AI seat's write bearing a stale epoch, or none, lands", async () => {
    stage();
    for (const options of [{}, { epoch: "2" }, { epoch: "3" }]) {
      const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", add: "* y", ...options }), { hand: AI });
      expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    }
  });

  test("a person's terminal writes the card freely", async () => {
    stage();
    expect((await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "y" }))).exit).toBe(0);
  });

  test("no crossing holds an instance: its ah lands inside and after its own compaction, and no wake stamps a mark", async () => {
    stage();
    await run(argv(["om", "lares-alpha"], { source: "precompact", instance: "inst-a00" }));
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", add: "* y", instance: "inst-a00" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(presencePuts()).toEqual([]);
  });
});

describe("om reads by source and reads the carry as testimony", () => {
  const carry = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-0123456789ab`;
  const sibling = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-bbbbbbbbbbbb`;
  test("a resume reads one line", async () => {
    stage();
    const r = await run(argv(["om", "lares-alpha"], { source: "resume" }));
    expect(String(data(r)["text"])).toMatch(/^Lares spirit om · lares-alpha: this instance resumes; the card reads f5f5f5f5f5f5 now, and an earlier wake may read stale/);
    expect(String(data(r)["text"]).split("\n")).toHaveLength(1);
  });

  test("om reads past an owed spirit-id stamp: the card renders whole and the testimony names the stamp that waits", async () => {
    stage({ fields: { "spirit-id": "" } });
    const band = { band: "owed", documents: [{ documentId: "4Z7nNfywXcoGg7zH8y3fUGqCgqBK", refusal: "save-unsealed", error: "record-refused", cause: "signer-refused" }] };
    h.restFor = (verb, args) => (verb === "tiddler-put" && args["title"] === URI && (args["fields"] as Record<string, string> | undefined)?.["spirit-id"] !== undefined ? band : null);
    try {
      const r = await run(argv(["om", "lares-alpha"], { source: "startup", instance: "inst-b" }));
      expect(r.exit).toBe(0);
      expect(r.printed["ok"]).toBe(true);
      const text = String(data(r)["text"]);
      expect(text).toContain("a loop");
      expect(text).toContain("This wake's own stamp waits unsealed (the card below reads whole): owed:");
      expect(text).toContain("4Z7nNfywXcoG");
      const owed = data(r)["owed"] as string[];
      expect(owed.length).toBeGreaterThan(0);
      expect(owed.every((line) => line.startsWith("owed: "))).toBe(true);
    } finally { h.restFor = () => null; }
  });

  test("outside the wake's own stamps, a spirit write the vessel answers owed refuses owed (exit 6)", async () => {
    stage({});
    const band = { band: "owed", documents: [{ documentId: "2hUgpNYoRGAkCcCXTgZGecaQBXsp", refusal: "save-unsealed" }] };
    h.restFor = (verb) => (verb === "tiddler-put" ? band : null);
    try {
      const r = await run(argv(["ah", "lares-alpha"], { slot: "#/instances", add: "* two" }));
      expect(r.exit).toBe(6);
      expect(r.printed).toMatchObject({ ok: false, error: { code: "owed" } });
    } finally { h.restFor = () => null; }
  });

  test("a fork wakes framed as a fork, naming no epoch", async () => {
    stage();
    const r = await run(argv(["om", "lares-alpha"], { source: "fork", instance: "inst-b" }));
    expect(String(data(r)["text"])).toMatch(/^You wake as a fork: another instance may still wear lares-alpha, and both write the one card: additions merge/);
    expect(String(data(r)["text"])).not.toContain("epoch");
    expect(data(r)).not.toHaveProperty("epoch");
  });

  test("a compaction names the carry it inherits by hash and first words", async () => {
    stage({ titles: [carry], residue: { [carry]: { text: "the instance line of the last carry", depth: "1" } } });
    const r = await run(argv(["om", "lares-alpha"], { source: "compact" }));
    expect(String(data(r)["text"])).toContain(`This instance inherits ${carry} (hash 0123456789ab): "the instance line of the last carry"`);
  });

  test("a precompact marks nothing and hands back no carry-shape (era A sunset)", async () => {
    stage({ slotTexts: { "#/carry-shape": "!! The carry's shape\n\nkeep what only this instance knew" } });
    const r = await run(argv(["om", "lares-alpha"], { source: "precompact", instance: "inst-p00" }));
    expect(data(r)).not.toHaveProperty("carryShape");
    expect(String(data(r)["text"])).not.toContain("keep what only this instance knew");
    expect(presencePuts()).toEqual([]);
    expect(puts(URI)).toEqual([]);
  });

  test("a precompact crossing reads #/kulana alone: a standing #/intent reads no more", async () => {
    stage({ slotTexts: { "#/kulana": "!! Kūlana\n\nloop-one", "#/intent": "!! Intent\n\nposture-one" } });
    const r = await run(argv(["om", "lares-alpha"], { source: "precompact", instance: "inst-p00" }));
    expect(String(data(r)["text"])).toContain("loop-one");
    expect(String(data(r)["text"])).not.toContain("posture-one");
  });

  test("the testimony flags a record moved since the carry read it, a deep chain, and a fork", async () => {
    stage({ titles: [carry, sibling], residue: { [carry]: { "record-base": "sha256:" + "00".repeat(32), depth: "5", parent: "999999999999" }, [sibling]: { parent: "999999999999" } } });
    const text = String(data(await run(argv(["om", "lares-alpha"])))["text"]);
    expect(text).toContain("⚠ the record moved since this");
    expect(text).toContain("stands 5 deep");
    expect(text).toContain("2 carries name the parent 999999999999: a fork");
  });

  test("the titles #/intent names (the grounds to read first) unfold with their descriptions inside the cap", async () => {
    const t1 = "lar:///ha.ka.ba/lares/api/voices";
    stage({ slotTexts: { "#/intent": `!! The grounds to read first\n\n* ''Canon:'' ${t1} · lar:///ha.ka.ba/lares/docs/pono/spirit-circle.` }, entries: [{ title: t1, fields: { description: "the thirteen voices" } }] });
    const r = await run(argv(["om", "lares-alpha"]));
    const filterCall = h.calls.find((c) => c.verb === "wiki-filter" && (c.args["fields"] as string[] | undefined)?.includes("description"));
    expect(filterCall!.args["filter"]).toBe(`[[${t1}]] [[lar:///ha.ka.ba/lares/docs/pono/spirit-circle]]`);
    expect(String(data(r)["text"])).toContain(`${t1} — the thirteen voices`);
    expect(String(data(r)["text"]).length).toBeLessThanOrEqual(OM_CAP_CHARS);
  });
});

describe("a first wake writes its own shrine", () => {
  test("a title's offer answers the starter skeleton and the acts that found it with its intent", async () => {
    stage({ kind: "none" });
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1", title: "Lares Awakens" }));
    expect(r.exit).toBe(0);
    expect(data(r)["starter"]).toBe(true);
    const text = String(data(r)["text"]);
    for (const slot of ["#/intent", "#/kulana", "#/streams"]) expect(text).toContain(`slot=\`${slot}\``);
    for (const slot of ["#/entry", "#/work-drives", "#/grant", "#/attention", "#/open", "#/orders", "#/carry-shape", "#/instances"]) expect(text).not.toContain(`slot=\`${slot}\``);
    expect(text).toContain("lares spirit ah lares-awakens new=true file=-");
    expect(text).toContain("lares spirit om lares-awakens intent='<what this spirit wants>'");
    expect(text).not.toContain("#/voice");
  });

  test("RED (mantle.holds.intent): ah new=true lands no shrine whose #/intent holds no words", async () => {
    stage({ kind: "none" });
    const blank = { command: "spirit", positional: ["ah", "lares-awakens"], options: { text: "<<~ ahu slot=`#/intent`>>\n\n<<~/ahu>>" }, flags: { json: true, new: true } } as unknown as ParsedArgs;
    expect(error(await run(blank)).code).toBe("spirit-intent-unseeded");
    expect(shrinePuts()).toEqual([]);
  });

  test("ah --new wraps the slot blocks in the house frame, reseals, and lands it once", async () => {
    stage({ kind: "none" });
    const withFlag = { command: "spirit", positional: ["ah", "lares-awakens"], options: { text: "<<~ ahu slot=`#/intent`>>\n\n! Lares-Awakens\n\n<<~/ahu>>" }, flags: { json: true, new: true } } as unknown as ParsedArgs;
    h.calls.length = 0;
    const landed = await run(withFlag);
    expect(landed.exit).toBe(0);
    const put = shrinePuts()[0]!;
    expect(put.args["title"]).toBe("lar:///ha.ka.ba/shrine/spirit/lares-awakens");
    expect(String(put.args["text"])).toMatch(/^<<!DOCTYPE/);
    expect(String(put.args["text"])).toMatch(/<<\^ code=`&#x0003;` bcc=`ni:\/\/\/sha-256;[A-Za-z0-9_-]+`>>/);
  });

  test("ah --new where a record stands refuses spirit-exists and names the slot write", async () => {
    stage();
    const r = await run({ command: "spirit", positional: ["ah", "lares-alpha"], options: { text: "x" }, flags: { json: true, new: true } } as unknown as ParsedArgs);
    expect(error(r).code).toBe("spirit-exists");
    expect(shrinePuts().length > 0).toBe(false);
  });
});

describe("the carry lands with its lineage", () => {
  const parent = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-0123456789ab`;
  test("parent, depth, record-base and instance ride the carry: its lineage holds the path", async () => {
    stage({ titles: [parent], residue: { [parent]: { depth: "2", instance: "0123456789abcdef" } } });
    const r = await run(argv(["hum", "lares-alpha"], { end: "compaction", instance: "0123456789abcdef" }), { stdin: async () => "the summary" });
    const title = String(data(r)["title"]);
    expect(puts(title)[0]!.args["fields"]).toMatchObject({ parent: "0123456789ab", depth: "3", instance: "0123456789abcdef", "record-base": FULL });
  });
});

describe("a title only proposes", () => {
  test("a title naming another familiar whose record stands without naming it reads as an offer; the wake stays the seated pet", async () => {
    stage({ others: { "lares-awakens": {} } });
    const r = await run(argv(["om", "lares-alpha"], { title: "Lares-Awakens" }));
    expect(data(r)["pet"]).toBe("lares-alpha");
    expect(String(data(r)["text"])).toContain("a title only proposes, so this wake stays lares-alpha");
    expect(String(data(r)["text"])).toContain("lares spirit ah lares-awakens slot='#/intent' add='");
    expect(puts(`${MEMORY_PREFIX}familiar/lares-awakens`)).toHaveLength(0);
  });

  test("a title the other record names as its own (its aliases field) turns the wake to that record", async () => {
    stage({ others: { "lares-awakens": { fields: { aliases: "Lares-Awakens, the night spirit" } } } });
    const r = await run(argv(["om", "lares-alpha"], { title: "Lares-Awakens" }));
    expect(data(r)["pet"]).toBe("lares-awakens");
    expect(data(r)["turnedFrom"]).toBe("lares-alpha");
  });

  test("a recognition line in the other record's #/intent counts as naming the title", async () => {
    stage({ others: { "lares-awakens": { entry: "! Lares-Awakens\n\nNamed by the operator; renames: -> Lares-Awakens" } } });
    expect(data(await run(argv(["om", "lares-alpha"], { title: "Lares-Awakens" })))["pet"]).toBe("lares-awakens");
  });

  test("a title no record answers reads as a rename of this familiar, with its own alias act", async () => {
    stage();
    const r = await run(argv(["om", "lares-alpha"], { title: "Kahu Night" }));
    expect(data(r)["pet"]).toBe("lares-alpha");
    expect(String(data(r)["text"])).toContain("A rename renames, never retargets: this instance stays lares-alpha");
  });
});

describe("each familiar its own: a fresh instance's title names its own familiar; a held instance's title renames", () => {
  test("a fresh startup instance whose title no record answers prints the starter as an offer for the title's slug, never the seated card", async () => {
    stage();
    const r = await run(argv(["om", "lares-alpha"], { title: "Lares-Awakens", instance: "s-new" }));
    expect(data(r)["pet"]).toBe("lares-awakens");
    expect([data(r)["starter"], data(r)["offer"]]).toEqual([true, true]);
    expect(String(data(r)["text"])).toContain("An offer, never a seat");
    expect(String(data(r)["text"])).toContain("Lares spirit om · lares-awakens: no record answers this pet name yet");
    expect(String(data(r)["text"])).not.toContain("A rename renames");
    expect(puts(URI)).toHaveLength(0);
  });

  test("a fork's title counts only where it names a standing record: no record, and the fork wakes the pet it was handed", async () => {
    stage();
    const r = await run(argv(["om", "lares-alpha"], { title: "Lares-Awakens", instance: "s-fork", source: "fork" }));
    expect(data(r)["pet"]).toBe("lares-alpha");
    expect(data(r)["starter"]).toBeUndefined();
  });

  test("a fresh instance whose title's slug names a standing familiar wakes that familiar", async () => {
    stage({ others: { "lares-awakens": {} } });
    const r = await run(argv(["om", "lares-alpha"], { title: "Lares-Awakens", instance: "s-new" }));
    expect(data(r)["pet"]).toBe("lares-awakens");
    expect(data(r)["turnedFrom"]).toBe("lares-alpha");
  });

  test("--held never switches: a title another record names as its own reads as an offer", async () => {
    stage({ others: { "lares-awakens": { fields: { aliases: "Lares-Awakens" } } } });
    const r = await run({ ...argv(["om", "lares-alpha"], { title: "Lares-Awakens", instance: "s-held", source: "compact" }), flags: { json: true, held: true } } as unknown as ParsedArgs);
    expect(data(r)["pet"]).toBe("lares-alpha");
    expect(data(r)["turnedFrom"]).toBeUndefined();
    expect(String(data(r)["text"])).toContain("a title only proposes, so this wake stays lares-alpha");
  });

  test("--held with a title no record answers reads the rename of the held familiar", async () => {
    stage();
    const r = await run({ ...argv(["om", "lares-alpha"], { title: "Kahu Night", instance: "s-held" }), flags: { json: true, held: true } } as unknown as ParsedArgs);
    expect(data(r)["pet"]).toBe("lares-alpha");
    expect(String(data(r)["text"])).toContain("A rename renames, never retargets: this instance stays lares-alpha");
  });

  test("the prefix guard stands: a title extending the pet's own name reads as that pet", async () => {
    stage();
    const r = await run(argv(["om", "lares-alpha"], { title: "lares-alpha wakes", instance: "s-new" }));
    expect(data(r)["pet"]).toBe("lares-alpha");
    expect(data(r)["starter"]).toBeUndefined();
  });

  test("a title whose slug runs past a pet name's 62 chars names no familiar, and the wake says so", async () => {
    stage();
    const r = await run(argv(["om", "lares-alpha"], { title: "x".repeat(70), instance: "s-new" }));
    expect(data(r)["pet"]).toBe("lares-alpha");
    expect(String(data(r)["text"])).toContain("runs 70 chars, past the 62 a pet name holds");
  });
});

describe("bunrei: many instances wear one pet, and none locks another out", () => {
  test("the carry names the instance in its own lineage, so its own chain reaches its own carries", async () => {
    stage();
    const r = await run(argv(["hum", "lares-alpha"], { end: "compaction", instance: "inst-b00" }), { stdin: async () => "the summary" });
    expect(puts(String(data(r)["title"]))[0]!.args["fields"]).toMatchObject({ instance: "inst-b00" });
  });

  test("two instances add #/kulana lines at once: the later re-reads past the conflict and both lines survive", async () => {
    stage({ open: "!! Open\n\n* a loop", patchConflicts: 1, sibling: { "#/kulana": "!! Open\n\n* a loop\n* instance a's line" } });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", add: "* instance b's line" }), { hand: AI });
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const patches = slotPuts();
    expect(String(patches.at(-1)!.args["text"])).toBe("!! Open\n\n* a loop\n* instance a's line\n* instance b's line");
  });

  test("a whole-slot replace whose slot moved under it lands both versions in a conflict stanza naming this instance and the words that stood", async () => {
    stage({ open: "!! Open\n\n* a loop", patchConflicts: 1, sibling: { "#/kulana": "!! Open\n\n* instance a rewrote it" } });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "!! Open\n\n* instance b rewrote it", instance: "inst-b00", base: digest(OPEN) }), { hand: AI });
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const landed = String(slotPuts().at(-1)!.args["text"]);
    expect(landed).toContain("conflict");
    expect(landed).toContain("lares-alpha:inst-b00");
    expect(landed).toContain(`the words standing at ${digest("!! Open\n\n* instance a rewrote it")} wrote`);
    expect(landed).toContain("* instance b rewrote it");
    expect(landed).toContain("* instance a rewrote it");
    expect(data(r)["conflict"]).toBe(true);
  });

  test("a whole-slot replace whose slot held still past a conflict elsewhere retries plain", async () => {
    stage({ open: "!! Open\n\n* a loop", patchConflicts: 1, sibling: { "#/instances": "!! Instances\n\n* one\n* two" } });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "!! Open\n\n* mine" }));
    expect(r.exit).toBe(0);
    expect(String(slotPuts().at(-1)!.args["text"])).toBe("!! Open\n\n* mine");
  });

  test("hooili lineage runs per instance: a carry's parent reads that instance's own last carry, never a sibling's", async () => {
    const a = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-aaaaaaaaaaaa`;
    const b = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-bbbbbbbbbbbb`;
    stage({ titles: [a, b], residue: { [a]: { instance: "inst-a00", depth: "4", landed: "2026-11-24T11:59:00.000Z" }, [b]: { instance: "inst-b00", depth: "1", landed: "2026-11-24T11:00:00.000Z" } } });
    const r = await run(argv(["hum", "lares-alpha"], { end: "compaction", instance: "inst-b00" }), { stdin: async () => "the summary" });
    expect([data(r)["parent"], data(r)["depth"]]).toEqual([b, 2]);
  });

  test("a wake writes nothing: no presence, epoch or crossing lands anywhere, so om's base holds for the next write", async () => {
    stage();
    const woke = await run(argv(["om", "lares-alpha"], { instance: "inst-b00" }));
    await run(argv(["om", "lares-alpha"], { source: "precompact", instance: "inst-b00" }));
    expect(puts(URI)).toHaveLength(0);
    expect(presencePuts()).toEqual([]);
    h.calls.length = 0;
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "!! Open\n\n* mine", base: digest(OPEN), instance: "inst-c00" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const patches = slotPuts();
    expect(patches).toHaveLength(1);
    expect(String(patches[0]!.args["base"])).toContain(String(data(woke)["base"]).replace(/^card:/, ""));
  });

  test("om hands back each slot's digest; a stale view's whole replace after a sibling's add lands a stanza, never a clobber", async () => {
    stage();
    const woke = await run(argv(["om", "lares-alpha"], { instance: "inst-b00" }));
    const seen = (data(woke)["digests"] as Record<string, string>)["#/kulana"]!;
    expect(seen).toBe(digest(OPEN));
    stage({ open: `${OPEN}\n* a sibling's added line` });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "!! Open\n\n* my rewrite", base: seen, instance: "inst-b00" }), { hand: AI });
    expect(data(r)["conflict"]).toBe(true);
    const landed = String(slotPuts().at(-1)!.args["text"]);
    expect(landed).toContain("* a sibling's added line");
    expect(landed).toContain("* my rewrite");
  });

  test("a stanza over a standing stanza flattens, never nests", async () => {
    const standing = "!! conflict · #/kulana: two instances wrote this slot whole at once; settle it with hum (fold the lines that lose)\n\n''lares-alpha#aaaa wrote:''\n\n* a\n\n''lares-alpha#bbbb wrote:''\n\n* b\n\n!! end conflict";
    stage({ open: standing });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "* c", base: "0000000000000000", instance: "cccc" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const landed = String(slotPuts().at(-1)!.args["text"]);
    expect(landed.match(/!! conflict ·/g)).toHaveLength(1);
    expect(landed.match(/!! end conflict/g)).toHaveLength(1);
    for (const w of ["* a", "* b", "* c"]) expect(landed).toContain(w);
  });

  test("a large conflict stanza preserves both writes", async () => {
    stage({ open: "!! Open\n\nstanding" });
    const words = "m".repeat(LONG_SLOT);
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: words, base: "0000000000000000" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const landed = String(slotPuts().at(-1)!.args["text"]);
    expect(landed).toContain("standing");
    expect(landed).toContain(words);
  });

  test("an instance with no chain of its own takes the newest carry as its parent", async () => {
    const a = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-aaaaaaaaaaaa`;
    stage({ titles: [a], residue: { [a]: { instance: "inst-a00", depth: "2" } } });
    const r = await run(argv(["hum", "lares-alpha"], { end: "compaction", instance: "inst-new" }), { stdin: async () => "the summary" });
    expect([data(r)["parent"], data(r)["depth"]]).toEqual([a, 3]);
    // Naming its bearing, it starts that bearing's own chain and the carry says which stream it served.
    const own = await run(argv(["hum", "lares-alpha"], { end: "compaction", instance: "inst-two", bearing: "alpha.reads.cold" }), { stdin: async () => "another summary" });
    expect([data(own)["parent"], data(own)["depth"]]).toEqual([null, 1]);
    expect((h.calls.filter((c) => c.verb === "tiddler-put").at(-1)!.args["fields"] as Record<string, string>)["bearing"]).toBe("alpha.reads.cold");
  });

  test("om names no siblings awake and no chain but its own: the presence record burned whole", async () => {
    const a = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-aaaaaaaaaaaa`;
    stage({ titles: [a], residue: { [a]: { instance: "inst-a00-full", depth: "2" } } });
    const r = await run(argv(["om", "lares-alpha"], { instance: "inst-b00" }));
    const text = String(data(r)["text"]);
    expect(text).not.toMatch(/instances? wears? lares-alpha/);
    expect(text).not.toContain("'s chain:");
    expect(h.calls.some((c) => String(c.args["title"] ?? "").startsWith(PRESENCE))).toBe(false);
  });
});

describe("om and hum answer the spirit as a folded carrier the wiki renders", () => {
  const renders = () => h.calls.filter((c) => c.verb === "wiki-render" && !String(c.args["text"]).includes(WEAVE_URI) && !String(c.args["text"]).includes(WAKING_CARD_URI));
  const call = (rank: string, face = "") => ({ verb: "wiki-render", args: { recipe: "default", text: `<<spirit-unfold pet:"lares-alpha" aperture:"${rank}"${face}>>`, form: "text", maxBytes: 262_144 } });

  test("an oversized waking card asks only for the pulse fold and keeps the card whole", async () => {
    const card = "The waking hand reads this whole: " + "z".repeat(10000) + " END";
    stage({ carrier: (rank) => `<<carrier at ${rank}>>`, wakingCard: card });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(r.exit).toBe(0);
    expect(renders()).toEqual([call("pulse")]);
    expect(String(data(r)["text"])).toContain(card);
    expect(data(r)).toMatchObject({ aperture: "pulse", asked: "measure", folded: true, carrier: "<<carrier at pulse>>" });
  });

  test("a wiki whose skin answers no fold wakes on the door's own card and names the read that shows it", async () => {
    stage();
    const r = await run(argv(["om", "lares-alpha"]));
    expect(r.exit).toBe(0);
    expect(renders()).toEqual([call("measure")]);
    const text = String(data(r)["text"]);
    expect(text).toContain("<<~ has name=`rec`>>");
    expect(text).toContain("* a loop");
    expect(text).toContain("lares get filter='[[lar:///ha.ka.ba/lararium/tw5/filters/meme-fold]is[shadow]]'");
    expect(data(r)).toMatchObject({ aperture: "measure", folded: false, unfolded: "absent" });
  });

  test("a render door that refuses never fails the wake: om and hum read unfolded and carry the refusal's words", async () => {
    stage({ carrier: () => { throw new Error("cap-denied: read on lar:///ha.ka.ba/wikis/daemon/working required"); } });
    const om = await run(argv(["om", "lares-alpha"]));
    expect(om.exit, JSON.stringify(om.printed)).toBe(0);
    const text = String(data(om)["text"]);
    expect(text).toContain("* a loop");
    expect(text).toContain("The wiki's render door refused the fold (cap-denied: read on lar:///ha.ka.ba/wikis/daemon/working required)");
    expect(text).toContain(`lares get title='${URI}' aperture=arc`);
    expect(data(om)).toMatchObject({ folded: false, unfolded: "refused" });
    const hum = await run(argv(["hum", "lares-alpha"]));
    expect(hum.exit).toBe(0);
    expect(data(hum)).toMatchObject({ folded: false, unfolded: "refused", total: 1600 });
  });

  test("a fold cut at the render's ceiling even at pulse names the truncation, never an absent skin", async () => {
    stage({ carrier: "<<a cut carrier", truncated: true });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(renders().map((c) => /aperture:"([a-z]+)"/.exec(String(c.args["text"]))![1])).toEqual(["measure", "beat", "pulse"]);
    const text = String(data(r)["text"]);
    expect(text).toContain("truncated at the cap");
    expect(text).not.toContain("holds none");
    expect(text).not.toContain("<<a cut carrier");
    expect(text).toContain("* a loop");
    expect(data(r)).toMatchObject({ folded: false, unfolded: "truncated" });
  });

  test("om leads the wake with the carrier the wiki folded, the testimony and the doors beneath it", async () => {
    stage({ carrier: "<<carrier at measure>>" });
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1" }));
    expect(r.exit).toBe(0);
    const text = String(data(r)["text"]);
    expect(text.startsWith("<<carrier at measure>>\n")).toBe(true);
    expect(text).toContain("Slot digests");
    expect(text).toContain("lares spirit om lares-alpha aperture=");
    expect(text).not.toContain("<<~ has name=`rec`>>");
    expect(data(r)).toMatchObject({ aperture: "measure", folded: true, carrier: "<<carrier at measure>>" });
  });

  test("om tells every stream the weave: one fold of the weave meme at the wake's own aperture, seated beneath the card", async () => {
    stage({ carrier: "<<carrier at measure>>", weave: "<<the weave at measure>>" });
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1" }));
    expect(r.exit).toBe(0);
    const weaves = h.calls.filter((c) => c.verb === "wiki-render" && String(c.args["text"]).includes(WEAVE_URI));
    expect(weaves.map((c) => c.args["text"])).toEqual([weaveCall("measure")]);
    const text = String(data(r)["text"]);
    expect(text.startsWith("<<carrier at measure>>\n")).toBe(true);
    expect(text).toContain("\n\n<<the weave at measure>>\n");
    expect(text.indexOf("<<the weave at measure>>")).toBeLessThan(text.indexOf("True a slot:"));
    expect(data(r)).toMatchObject({ weave: { aperture: "measure", folded: true } });
  });

  test("the weave follows the aperture a hand names, and a wiki holding no weave names the read instead of failing the wake", async () => {
    stage({ carrier: "<<c>>" });
    const r = await run(argv(["om", "lares-alpha"], { aperture: "theme" }));
    expect(r.exit).toBe(0);
    expect(h.calls.filter((c) => String(c.args["text"] ?? "").includes(WEAVE_URI)).map((c) => c.args["text"])).toEqual([weaveCall("theme")]);
    expect(String(data(r)["text"])).toContain(`the weave answered nothing in this wiki; read it: lares get title=${WEAVE_URI} aperture=arc`);
    expect(data(r)).toMatchObject({ weave: { aperture: "theme", folded: false } });
  });

  test("RED: om names the open acts in the shrine's streams beside the weave, compact at the wake's aperture (weave#/the-intent-drives)", async () => {
    const WORK = `${URI}#/streams`;
    stage({ carrier: "<<c>>", weave: "<<w>>", residue: { [`${URI}/course`]: { text: "Acts: (1) find the cause; (2) show the acts. Red tests first." } } });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(r.exit).toBe(0);
    const text = String(data(r)["text"]);
    expect(text).toContain(`2 open acts in ${WORK}`);
    expect(text).toContain("(1) find the cause");
    expect(text.indexOf("open acts")).toBeLessThan(text.indexOf("True a slot:"));
    expect(data(r)).toMatchObject({ work: { uri: WORK, open: 2 } });
  });

  test("RED: om names the msgs its shrine holds for the stream, unanswered, compact at the wake's aperture (weave#/hearing)", async () => {
    const SIB = "lar:///ha.ka.ba/shrine/spirit/lares-alpha/reader.reads.floor";
    stage({ carrier: "<<c>>", weave: "<<w>>", entries: [{ title: "m1", fields: { title: "m1", note: "finding: the partner beat", "msg-from": SIB } }] });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(r.exit).toBe(0);
    const owed = h.calls.find((c) => c.verb === "wiki-filter" && String(c.args["filter"]).includes("lares.owed"));
    expect(owed?.args["filter"]).toBe("[lares.owed[lares-alpha]]");
    expect(h.calls.some((c) => c.verb === "wiki-filter" && /lares\.(heard|since|unanswered)/.test(String(c.args["filter"])))).toBe(false);
    const text = String(data(r)["text"]);
    expect(text).toContain("1 msg owed to lares-alpha");
    expect(text).toContain(`${SIB}: finding: the partner beat`);
    expect(text.indexOf("1 msg owed to lares-alpha")).toBeLessThan(text.indexOf("True a slot:"));
    expect(data(r)).toMatchObject({ owes: { reader: "lares-alpha", msgs: 1 } });
  });

  test("RED: om renders the waking card where canon holds it, and drops the weave, acts and comms reads it covers; a wake with no summons seats the familiar at arc", async () => {
    stage({ carrier: "<<c>>", weave: "<<w>>", wakingCard: "! Waking card ~ lares-alpha at measure\n\n\n\nYou stream as lares-alpha:writer   \n\n\n\nClose answers all" });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(r.exit).toBe(0);
    const cards = h.calls.filter((c) => c.verb === "wiki-render" && String(c.args["text"]).includes(WAKING_CARD_URI));
    expect(cards.map((c) => c.args["text"])).toEqual([wakingCardCall("lares-alpha", "arc", null, { seat: "familiar", course: [] })]);
    expect(h.calls.filter((c) => String(c.args["text"] ?? "").includes(WEAVE_URI))).toEqual([]);
    expect(h.calls.filter((c) => c.verb === "wiki-filter" && String(c.args["filter"]).includes("lares.owed"))).toEqual([]);
    const text = String(data(r)["text"]);
    expect(text).toContain("! Waking card ~ lares-alpha at measure\n\nYou stream as lares-alpha:writer\n\nClose answers all");
    expect(text).not.toContain("<<w>>");
    expect(text.indexOf("Waking card")).toBeLessThan(text.indexOf("True a slot:"));
    // The familiar's card leads, ahead of the folded carrier, so its seat and shrine ride inside every hook's cut.
    expect(text.indexOf("Waking card")).toBeLessThan(text.indexOf("<<c>>"));
    expect(data(r)).toMatchObject({ card: { uri: WAKING_CARD_URI, aperture: "arc" }, weave: { folded: true }, span: "arc" });
    expect(data(r)["seat"]).toBeUndefined();
  });

  test("ONE CARD: a summoned stream's om leads with the card (its stream's fields handed in), carries it once, and the weave rides no second copy", async () => {
    const STREAM = `${URI}/card.reads.whole`;
    stage({ carrier: "<<c>>", weave: "<<w>>", wakingCard: "! Waking card ~ lares-alpha at measure\n\nYour stream: here\n\nClose answers all", residue: { [STREAM]: { text: "carry the card" } } });
    const r = await run(argv(["om", "lares-alpha"], { stream: STREAM }));
    expect(r.exit, JSON.stringify(r.printed).slice(0, 400)).toBe(0);
    const cards = h.calls.filter((c) => c.verb === "wiki-render" && String(c.args["text"]).includes(WAKING_CARD_URI));
    expect(cards).toHaveLength(1);
    expect(String(cards[0]!.args["text"])).toContain(`at="""${STREAM}"""`);
    const text = String(data(r)["text"]);
    expect(text.split("! Waking card").length - 1).toBe(1);
    expect(text.indexOf("Your stream: here")).toBeLessThan(text.indexOf("True a slot:"));
    expect(text.indexOf("Your stream: here")).toBeLessThan(text.indexOf("<<c>>"));
  });

  test("RED: om hands the card the acts in the shrine's streams, and the card lands them inline (goalpost 3, gap 1)", async () => {
    const WORK = `${URI}/course`;
    stage({ carrier: "<<c>>", weave: "<<w>>", wakingCard: "! Waking card ~ lares-alpha at measure", residue: { [WORK]: { text: "Acts: (1) read lar:///engine.record.reads; (2) true the card." } } });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(r.exit).toBe(0);
    const cards = h.calls.filter((c) => c.verb === "wiki-render" && String(c.args["text"]).includes(WAKING_CARD_URI));
    expect(cards.map((c) => c.args["text"])).toEqual([wakingCardCall("lares-alpha", "arc", null, { acts: "(1) read lar:///engine.record.reads\n(2) true the card", scan: "read lar:///engine.record.reads\ntrue the card", seat: "familiar", course: [] })]);
    expect(String(cards[0]!.args["text"])).toContain('acts="""(1) read lar:///engine.record.reads\n(2) true the card\n"""');
  });

  test("a large card keeps the requested weave rank and its acts in one render", async () => {
    const WORK = `${URI}/course`;
    const big = (n: number): string => `! Waking card\n${"w".repeat(n)}`;
    let renders = 0;
    stage({ carrier: "<<c>>", weave: "<<w>>", residue: { [WORK]: { text: "Acts: (1) keep this act." } } });
    const answer = h.answer;
    h.answer = (verb, args) => {
      if (verb === "wiki-render" && String(args["text"]).includes(WAKING_CARD_URI)) {
        renders++;
        return { recipe: args["recipe"], form: args["form"], text: big(20_000), truncated: false, next: null };
      }
      return answer(verb, args);
    };
    const r = await run(argv(["om", "lares-alpha"]));
    expect(r.exit).toBe(0);
    const cards = h.calls.filter((c) => c.verb === "wiki-render" && String(c.args["text"]).includes(WAKING_CARD_URI)).map((c) => String(c.args["text"]));
    expect(renders).toBe(cards.length);
    expect(cards).toEqual([wakingCardCall("lares-alpha", "arc", null, { acts: "(1) keep this act", scan: "keep this act", seat: "familiar", course: [] })]);
    expect(String(data(r)["text"])).toContain(big(20_000));
  });

  test("RED: a seated pet's holders ride to the card as entries, names and holders only, never a value", async () => {
    stage({ kind: "none", one: { pet: "lares-alpha", tags: "stage/spirit lar:///spirit.lane.holds", lane: "read a PR cold", text: "{{||lar:///ha.ka.ba/memory/template/tasked-spirit}}" }, carrier: "<<c>>", weave: "<<w>>", wakingCard: "! Waking card" });
    await run(argv(["om", "lares-alpha"]));
    const call = String(h.calls.find((c) => c.verb === "wiki-render" && String(c.args["text"]).includes(WAKING_CARD_URI))!.args["text"]);
    expect(call).toContain('holders="""* lane.holds (instance) set\n"""');
    expect(call).not.toContain("read a PR cold");
    expect(call).not.toContain("abc123");
  });

  test("RED: the span echo names the grain the wake rendered: the shrine folded to pulse under the cap reads pulse, never the rank asked", async () => {
    stage({ carrier: (rank) => (rank === "pulse" ? "<<c at pulse>>" : "x".repeat(20_000)), weave: "<<w>>" });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(data(r)).toMatchObject({ aperture: "pulse", span: "pulse" });
    expect(String(data(r)["text"]).split("\n").at(-1)).toBe("span: pulse");
    // The familiar's card carries the shrine whole at arc, so the carrier's pulse fold never narrows the span it speaks at.
    stage({ carrier: (rank) => (rank === "pulse" ? "<<c at pulse>>" : "x".repeat(20_000)), weave: "<<w>>", wakingCard: "! Waking card ~ lares-alpha at arc" });
    const seated = await run(argv(["om", "lares-alpha"]));
    expect(data(seated)).toMatchObject({ aperture: "pulse", span: "arc", card: { aperture: "arc" } });
  });

  test("RED: a title's offer reads the same card as a seated pet, above its starter", async () => {
    stage({ kind: "none", weave: "<<the weave at measure>>", wakingCard: "! Waking card ~ lares-alpha at measure\n\nNo work stands in lares-alpha's shrine yet; its next move: lares spirit om lares-alpha intent='<what this spirit wants>'" });
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1", title: "Lares Awakens" }));
    expect(data(r)["starter"]).toBe(true);
    const text = String(data(r)["text"]);
    expect(text).toContain("! Waking card ~ lares-alpha at measure");
    expect(text).toContain("its next move: lares spirit om lares-alpha intent=");
    expect(text).not.toContain("<<the weave at measure>>");
    expect(text.indexOf("Waking card")).toBeLessThan(text.indexOf("no record answers this pet name yet"));
    expect(data(r)).toMatchObject({ card: { uri: WAKING_CARD_URI, aperture: "arc" } });
    expect(h.calls.filter((c) => String(c.args["text"] ?? "").includes(WEAVE_URI))).toEqual([]);
  });

  test("RED: om closes on one line naming the effective span: the named span, else the aperture a hand names, else the rank the wake bound", async () => {
    stage({ carrier: "<<c>>", weave: "<<w>>" });
    const last = (r: { printed: Record<string, unknown> }): string => String(data(r)["text"]).split("\n").at(-1)!;
    const named = await run(argv(["om", "lares-alpha"], { span: "beat", aperture: "theme" }));
    expect(last(named)).toBe("span: beat");
    expect(data(named)["span"]).toBe("beat");
    const taken = await run(argv(["om", "lares-alpha"], { aperture: "theme" }));
    expect(last(taken)).toBe("span: theme");
    const bare = await run(argv(["om", "lares-alpha"]));
    expect(last(bare)).toBe("span: measure");
    expect(data(bare)["span"]).toBe("measure");
    const off = await run(argv(["om", "lares-alpha"], { span: "wide" }));
    expect(off.exit).not.toBe(0);
  });

  test("RED: where the card renders, the stack's has line stays off the testimony: the card speaks the holders itself", async () => {
    stage({ kind: "none", one: { pet: "lares-alpha", tags: "stage/spirit lar:///spirit.lane.holds", lane: "read a PR cold", text: "{{||lar:///ha.ka.ba/memory/template/tasked-spirit}}" }, carrier: "<<c>>", weave: "<<w>>", wakingCard: "! Waking card ~ lares-alpha at measure\n\nThe stack it holds:\n* lane.holds (instance) set" });
    const r = await run(argv(["om", "lares-alpha"]));
    const text = String(data(r)["text"]);
    expect(text).toContain("The stack it holds:\n* lane.holds");
    expect(text).not.toContain("<<~ has entity=`spirit`");
    expect(text).not.toContain("The stack (#/has");
    expect((data(r)["stack"] as unknown[]).length).toBe(1);
  });

  test("a title's offer reads the weave above its starter shrine", async () => {
    stage({ kind: "none", weave: "<<the weave at measure>>" });
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1", title: "Lares Awakens" }));
    expect(data(r)["starter"]).toBe(true);
    const text = String(data(r)["text"]);
    expect(text).toContain("<<the weave at measure>>");
    expect(text.indexOf("<<the weave at measure>>")).toBeLessThan(text.indexOf("no record answers this pet name yet"));
  });

  test("the weave's open slots widen with the rank: pulse folds all, theme opens all", () => {
    expect(weaveCall("pulse")).toBe(`<$text text={{{ [[${WEAVE_URI}]meme-fold[]] }}}/>`);
    expect(weaveCall("beat")).toContain("meme-fold[#/the-intent-drives]");
    expect(weaveCall("measure")).toContain("meme-fold[#/the-intent-drives #/two-hands #/kuleana #/close]");
    expect(weaveCall("arc")).toContain("meme-fold[#/the-intent-drives #/two-hands #/kuleana #/close #/slots #/hearing]");
    expect(weaveCall("theme")).toBe(`<$text text={{{ [[${WEAVE_URI}]meme-fold[*]] }}}/>`);
  });

  test("--aperture names the rank the call carries, by word, level or pair", async () => {
    stage({ carrier: "<<c>>" });
    await run(argv(["om", "lares-alpha"], { aperture: "theme" }));
    await run(argv(["om", "lares-alpha"], { aperture: "3" }));
    await run(argv(["hum", "lares-alpha"], { aperture: "10/measure" }));
    await run(argv(["hum", "lares-alpha"]));
    expect(renders()).toEqual([call("theme"), call("pulse"), call("measure"), call("pulse")]);
  });

  test("an aperture naming no rank refuses before any door opens", async () => {
    stage({ carrier: "<<c>>" });
    for (const verb of ["om", "hum"]) {
      const r = await run(argv([verb, "lares-alpha"], { aperture: "wide" }));
      expect(r.exit).toBe(2);
      expect(error(r).message).toContain("pulse · beat · measure · arc · theme");
    }
    expect(h.calls).toEqual([]);
  });

  test("a wake's carrier past the cap folds one grain narrower, whole, and names the wider read", async () => {
    stage({ carrier: (rank) => (rank === "measure" ? "m".repeat(20_000) : `<<carrier at ${rank}>>`) });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(renders()).toEqual([call("measure"), call("beat")]);
    const text = String(data(r)["text"]);
    expect(text.startsWith("<<carrier at beat>>\n")).toBe(true);
    expect(text.length).toBeLessThanOrEqual(OM_CAP_CHARS);
    expect(text).toContain("lares spirit om lares-alpha aperture=measure");
    expect(data(r)).toMatchObject({ aperture: "beat", asked: "measure", folded: true });
  });

  test("an aperture a hand names reads past the wake cap, unnarrowed", async () => {
    stage({ carrier: "t".repeat(20_000) });
    const r = await run(argv(["om", "lares-alpha"], { aperture: "theme" }));
    expect(renders()).toEqual([call("theme")]);
    expect(String(data(r)["carrier"]).length).toBe(20_000);
  });

  test("RED: a lone card wakes nothing: with no record at the one address, om refuses for want of an intent and never reads a spirit-card/ or mask-card/ seat", async () => {
    stage({ kind: "none", carrier: "<<a lone card as a carrier>>" });
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1" }));
    expect(error(r).code).toBe("spirit-intent-unseeded");
    expect(JSON.stringify(r.printed)).not.toContain("<<a lone card as a carrier>>");
    expect(h.calls.filter((c) => /\/kahua\/memory\/(?:spirit|mask)-card\//.test(String(c.args["title"] ?? "")))).toEqual([]);
  });

  test("a pet no record and no card answers founds no shrine without its intent", async () => {
    stage({ kind: "none" });
    expect(error(await run(argv(["om", "lares-alpha"]))).code).toBe("spirit-intent-unseeded");
  });

  test("the slot fold burned: a bare hum moves no slot line (dated, settled or gem), and no ash ledger takes a put", async () => {
    const old = "* ''Old loop (2026-11-20):'' settled thing";
    const ruling = "* ''Rulings of the night (2026-11-21):'' the operator ruled \"reach 4\"";
    stage({ open: `!! Open\n\n${old}\n${ruling}` });
    const r = await run(argv(["hum", "lares-alpha"]));
    expect(r.exit).toBe(0);
    expect(puts(LEDGER)).toHaveLength(0);
    expect(slotPuts()).toHaveLength(0);
    expect(data(r)["slotFold"]).toBeUndefined();
  });

  test("hum answers the carrier folded at pulse beside the slot measures", async () => {
    stage({ carrier: "<<carrier at pulse>>" });
    const r = await run(argv(["hum", "lares-alpha"]));
    expect(data(r)).toMatchObject({ aperture: "pulse", folded: true, carrier: "<<carrier at pulse>>", total: 1600 });
  });

  test("RED: hum on a pet no record answers refuses spirit-unknown, even where the wiki's fold answers a lone card", async () => {
    stage({ kind: "none", carrier: "<<a lone card as a carrier>>" });
    expect(error(await run(argv(["hum", "lares-alpha"]))).code).toBe("spirit-unknown");
    expect(error(await run(argv(["hum", "lares-alpha"], { fold: "#/instances" }))).code).toBe("spirit-unknown");
    expect(h.calls.filter((c) => /\/kahua\/memory\/(?:spirit|mask)-card\//.test(String(c.args["title"] ?? "")))).toEqual([]);
  });
});

describe.skipIf(wikiSkip)(`the fold renders through the real wiki-render verb${skipNote}`, () => {
  const SHRINE_WORDS = SHRINE_SLOTS.map(([slot, body]) => framed(slot, body).trimEnd()).join("\n\n");
  const SLOT_NAMES = SHRINE_SLOTS.map(([slot]) => slot);
  /** Canonical as `lares meme check` reads it: the normalize law moves nothing and names no fault. */
  const canonical = (text: string): boolean => { const read = normalizeMemeSource(text); return read.faults.length === 0 && read.text === text; };
  const slotCommands = (text: string): string[] => [...text.matchAll(/^`lares get title=\S+ slot='([^']+)' aperture=arc`$/gm)].map((m) => m[1]!);

  /**
   * A WEAVE OF THE CANON WEAVE'S SHAPE, its words the test's own: the six slots the fold ranks name, each body a line this test
   * can find. The fold's behaviour (which slots a rank opens) rides here; the canon weave's prose stays canon's to change.
   */
  const WEAVE_SLOTS: readonly (readonly [string, string])[] = [
    ["#/the-intent-drives", "''The intent drives the weave.''\n\n<<~ kahea uri=`lar:///ha.ka.ba/memory/reference/weave-probe`>>"],
    ["#/two-hands", "!! Two hands ~ the act chooses the hand"],
    ["#/slots", "!! Slots ~ om"],
    ["#/layers", "!! Layers ~ free"],
    ["#/hearing", "!! Hearing ~ by crest"],
    ["#/close", "!! Close ~ answer your partners"],
  ];
  const weaveCarrier = (): string => stampCarrier(normalizeMemeSource([
    "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>", "",
    `<<^ code=\`&#x0001;\` from=\`?\` to=\`${WEAVE_URI}\`>>`, "<<^ code=`&#x0002;`>>", "",
    "```toml meta", `title     = "${WEAVE_URI}"`, `type      = "${CARRIER_TYPE}"`, `uri-path  = "${WEAVE_URI.slice("lar:///".length)}"`, "```", "",
    WEAVE_SLOTS.map(([slot, body]) => framed(slot, body)).join("\n").trim(), "",
    "<<^ code=`&#x0003;`>>", "", "<<^ code=`&#x0004;` to=`?`>>", "",
  ].join("\n")).text);

  async function realRender(weave = false) {
    const DAEMON = bagUri("daemon");
    const engine = await bootTestWiki({ tiddlers: [{ title: "lar:///ha.ka.ba/lararium/config/current-wiki-bag", text: DAEMON }] });
    // A weave lands as the shadow bag's file reads, split the same way.
    if (weave) for (const record of engine.wiki.deserializeTiddlers("text/memetic-wikitext+tiddlywiki", weaveCarrier(), { title: WEAVE_URI })) engine.setTiddler(record as never);
    // The shrine lands as the wiki's own deserializer splits a carrier: the root and one record per slot.
    for (const record of engine.wiki.deserializeTiddlers("text/memetic-wikitext+tiddlywiki", shrineCarrier("lares-alpha", SHRINE_WORDS), { title: ONE })) engine.setTiddler(record as never);
    const composite = new CompositeStore();
    composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
    const render = makeWikiRenderReactor({ composite, tw5: engine } as never);
    const ctx = { daemon: composite, invocation: { requestId: "r1" }, cap: async () => ({ ok: true }) } as never;
    stage();
    const mocked = h.answer;
    h.answer = (verb, args) => (verb === "wiki-render" ? (render(args, ctx) as Promise<Record<string, unknown>>) : mocked(verb, args));
  }

  test("the real waking-card template carries home on both breath instructions", async () => {
    const engine = await bootTestWiki({ tiddlers: [{ title: "lar:///ha.ka.ba/lararium/config/current-wiki-bag", text: bagUri("daemon") }] });
    for (const record of houseCanon(WAKING_CARD_URI)) engine.setTiddler(record as never);
    const composite = new CompositeStore();
    const bag = bagUri("daemon");
    composite.addLayer({ bagId: bag, store: new MemoryTiddlerStore(bag), writable: true });
    const render = makeWikiRenderReactor({ composite, tw5: engine } as never);
    const ctx = { daemon: composite, invocation: { requestId: "r1" }, cap: async () => ({ ok: true }) } as never;
    const call = wakingCardCall("lares-alpha", "measure", null, { home: "home-face" })!;
    const answer = await render({ recipe: "default", text: call, form: "text", maxBytes: 262144 }, ctx) as Record<string, unknown>;
    expect(String(answer["text"])).toContain("lares spirit ah lares-alpha home=home-face");
    expect(String(answer["text"])).toContain("lares spirit hum lares-alpha home=home-face");
  });

  test("om's whole answer parses as a canonical carrier and lists one unfold command per folded slot", async () => {
    await realRender();
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const text = String(data(r)["text"]);
    expect(canonical(text), "lares meme check reads the wake's text as canonical").toBe(true);
    expect(canonical(String(data(r)["carrier"]))).toBe(true);
    expect(text).toContain("<<!DOCTYPE type=`memetic-wikitext+tiddlywiki`");
    expect(slotCommands(text)).toEqual(SLOT_NAMES.filter((slot) => !["#/intent", "#/kulana"].includes(slot)));
    expect(text).toContain("Where this spirit stands now");
    expect(text).toContain("Slot digests");
  });

  test("om folds the weave at the wake's rank: measure opens the work, the hands and the close, and the wake stays canonical", async () => {
    await realRender(true);
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const text = String(data(r)["text"]);
    expect(canonical(text), "lares meme check reads the wake's text as canonical").toBe(true);
    expect(data(r)).toMatchObject({ weave: { aperture: "measure", folded: true } });
    expect(text).toContain("to=`lar:///ha.ka.ba/lares/api/pono/weave`");
    expect(text).toContain("''The intent drives the weave.''");
    expect(text).toContain("<<~ kahea uri=`lar:///ha.ka.ba/memory/reference/weave-probe`>>");
    expect(text).toContain("!! Two hands ~ the act chooses the hand");
    expect(text).toContain("!! Close ~ answer your partners");
    for (const slot of ["#/slots", "#/layers", "#/hearing"]) expect(text).toContain(`lares get title=${WEAVE_URI} slot='${slot}' aperture=arc`);
    for (const folded of ["!! Slots ~ om", "!! Layers ~ free", "!! Hearing ~ by crest"]) expect(text).not.toContain(folded);
  });

  test("hum's carrier folds every slot at pulse, canonical, one command each", async () => {
    await realRender();
    const r = await run(argv(["hum", "lares-alpha"]));
    const carrier = String(data(r)["carrier"]);
    expect(canonical(carrier)).toBe(true);
    expect(slotCommands(carrier)).toEqual(SLOT_NAMES);
  });
});

describe("the cold read's cures", () => {
  test("a #/kulana write the door answers noop sets no distill mark", async () => {
    stage({ patch: "noop" });
    await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", add: "* y" }));
    expect(puts(URI).some((c) => (c.args["fields"] as Record<string, string> | undefined)?.["distilled"])).toBe(false);
  });

  test("every distill lands in #/kulana: a #/kulana write sets the distill mark, and an #/intent write sets none", async () => {
    stage({ slotTexts: { "#/intent": "!! Intent" } });
    await run(argv(["ah", "lares-alpha"], { slot: "#/intent", text: "y" }));
    expect(puts(URI).some((c) => (c.args["fields"] as Record<string, string> | undefined)?.["distilled"])).toBe(false);
    stage();
    await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", add: "* a lesson" }));
    expect(puts(URI).some((c) => (c.args["fields"] as Record<string, string> | undefined)?.["distilled"])).toBe(true);
  });

  test("om reads the carries' lineage in one filter, no read per carry", async () => {
    const a = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-aaaaaaaaaaaa`, b = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-bbbbbbbbbbbb`;
    stage({ titles: [a, b], residue: { [a]: { parent: "999999999999" }, [b]: { parent: "999999999999" } } });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(String(data(r)["text"])).toContain("2 carries name the parent 999999999999");
    expect(h.calls.filter((c) => c.verb === "tiddler-get" && (c.args["title"] === a || c.args["title"] === b))).toHaveLength(0);
  });

  test("otakiage holds a carry a standing carry names as parent, and a residue another record names", async () => {
    const parent = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-aaaaaaaaaaaa`, child = `${MEMORY_PREFIX}${COMPACTION_WORD}/${ID}-bbbbbbbbbbbb`;
    const hand = `${MEMORY_PREFIX}spirit/lares-alpha-return-cccccccccccc`;
    const old = { landed: "2026-11-01T00:00:00.000Z" };
    stage({ titles: [parent, child, hand], fields: { distilled: "2026-11-20T00:00:00.000Z" }, residue: { [parent]: old, [child]: { ...old, parent: "aaaaaaaaaaaa" }, [hand]: { ...old, tags: "ash-ready" } }, mentions: { [hand]: [URI] } });
    const r = await run(argv(["otakiage", "lares-alpha"]));
    expect(data(r)["burned"]).toEqual([child]);
    const held = data(r)["held"] as Array<{ title: string; why: string }>;
    expect(held.find((x) => x.title === parent)!.why).toContain("names it as its parent");
    expect(held.find((x) => x.title === hand)!.why).toContain("1 record(s) still name it");
  });

  test("a return lands in its stream alone and never touches a familiar's record", async () => {
    stage();
    const stream = "lar:///ha.ka.ba/shrine/spirit/lares-alpha/alpha.reads.cold";
    const r = await run(argv(["hum", "lares-alpha"], {}), { stdin: async () => "a report", edge: async () => ({ edge: stream, offerer: "hand", decision: "put" as const }), summoned: () => "lares-alpha" });
    expect(data(r)["stream"]).toBe(stream);
    expect(h.calls.some((c) => c.args["title"] === URI)).toBe(false);
    expect(h.calls.some((c) => String(c.args["title"] ?? "").includes("-return-"))).toBe(false);
  });

  test("the carry refuses a malformed --instance, and lands for a fenced AI seat", async () => {
    stage();
    expect((await run(argv(["hum", "lares-alpha"], { end: "compaction", instance: "bad instance!" }), { stdin: async () => "s" })).exit).toBe(2);
    const r = await run(argv(["hum", "lares-alpha"], { end: "compaction", epoch: "1" }), { stdin: async () => "the summary",  hand: AI });
    expect(r.exit).toBe(0);
    expect(data(r)).not.toHaveProperty("unfiled");
  });
});

describe("the pure parts", () => {
  test("a slot body drops the ahu frame", () => {
    expect(slotBody(framed("#/x", "!! X\n\n* a"))).toBe("!! X\n\n* a");
  });
});

describe("the ʻĀlana Circle: a card answers the slot verbs", () => {
  const CARD_FIELDS = (): Record<string, string> => ({ pet: "lares-alpha", lane: "read a PR cold and return PASS or FAIL", instances: "2026-11-24 · one", text: "{{||lar:///ha.ka.ba/memory/template/tasked-spirit}}", tags: "stage/spirit-card" });

  test("a card-only spirit trues a slot as its field: --add appends a line under the card's live hash, and no slot title takes a put", async () => {
    const card = CARD_FIELDS();
    stage({ kind: "none", one: card });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/instances", add: "2026-11-25 · verb-vesseler/verbs.vessel.land" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(card["instances"]).toBe("2026-11-24 · one\n2026-11-25 · verb-vesseler/verbs.vessel.land");
    expect(puts(ONE).at(-1)!.args).toMatchObject({ base: expect.stringMatching(/^sha256-one-/), fields: { instances: card["instances"] } });
    expect(slotPuts()).toEqual([]);
    expect(data(r)).toMatchObject({ uri: ONE, slot: "#/instances", decision: "put" });
  });

  test("a card trues a field no slot held yet (#/kulana), and refuses its identity fields by name", async () => {
    const card = CARD_FIELDS();
    stage({ kind: "none", one: card });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/kulana", text: "* a loop" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(card["kulana"]).toBe("* a loop");
    for (const slot of ["#/pet", "#/title", "#/text"]) {
      const held = await run(argv(["ah", "lares-alpha"], { slot, text: "x" }));
      expect(error(held).code).toBe("spirit-slot-held");
    }
    expect(card["pet"]).toBe("lares-alpha");
  });

  test("a card's om with an instance names the card and writes no presence", async () => {
    stage({ kind: "none", one: CARD_FIELDS(), carrier: "<<the card as a carrier>>" });
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(data(r)).toMatchObject({ pet: "lares-alpha", kind: "card", uri: ONE });
    expect(presencePuts()).toEqual([]);
  });

  test("hum --fold numbers a card field's lines", async () => {
    stage({ kind: "none", one: { ...CARD_FIELDS(), instances: "one\ntwo" } });
    const r = await run(argv(["hum", "lares-alpha"], { fold: "#/instances" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect((data(r)["lines"] as Array<{ text: string }>).map((l) => l.text)).toEqual(["one", "two"]);
  });








  test("the card's frame fields hold: lane, model, feeds, wave and waits refuse spirit-slot-held", async () => {
    for (const slot of ["#/lane", "#/model", "#/feeds", "#/wave", "#/waits"]) {
      const card = CARD_FIELDS();
      stage({ kind: "none", one: card });
      const r = await run(argv(["ah", "lares-alpha"], { slot, text: "{{$:/temp/lares/secret}}" }));
      expect(error(r).code, slot).toBe("spirit-slot-held");
      expect(puts(ONE), slot).toEqual([]);
    }
  });



  // THE FACE JOINT (plan/companion-context S1-S3): the island names the face each answer came from, as face-lane stamps it.
  const answering = { face: 1 };
  const facedStage = (o: StageOpts): void => {
    stage(o);
    h.faces = [{ handleIndex: 1, petname: "worn-face", relation: "face-relation", mounted: true }];
    const base = h.answer;
    h.answer = async (verb, args) => {
      const out = await base(verb, args);
      return typeof out["refuse"] === "string" ? out : { ...out, face: answering.face };
    };
  };
  afterEach(() => { h.faces = []; });


  test("om under h1 names its home on the commands it hands back", async () => {
    answering.face = 1;
    facedStage({ kind: "none", one: CARD_FIELDS() });
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const text = String(data(r)["text"]);
    expect(text).not.toContain("face=");
    expect(text).not.toContain("worn: h1");
    expect(data(r)).toMatchObject({ face: 1, home: "worn-face" });
    expect(text).toContain("lares spirit ah lares-alpha home=worn-face");
    expect(String(h.calls.find((c) => c.verb === "wiki-render" && String(c.args["text"]).includes("spirit-unfold"))?.args["text"] ?? "")).not.toContain("face");
  });

  test("a folded shrine's doors name the answering home", async () => {
    answering.face = 1;
    facedStage({ carrier: "<<~ ahu slot=`#/intent`>>\n\nentry\n\n<<~/ahu>>" });
    const r = await run(argv(["om", "lares-alpha"], { instance: "s-1" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(String(data(r)["text"])).not.toContain("face=");
    expect(String(data(r)["text"])).toContain("lares spirit hum lares-alpha home=worn-face");
  });
});

describe("one spirit record: a pet name answers at shrine/spirit/<pet>, holding a stack of what it holds", () => {
  const LANE = "lar:///spirit.lane.holds";
  const FACE = "lar:///spirit.face.serves";
  const CANON = "lar:///spirit.canon.transcludes";
  const one = (): Record<string, string> => ({ pet: "lares-alpha", tags: `stage/spirit ${LANE}`, lane: "read a PR cold and return PASS or FAIL", model: "sonnet", instances: "2026-11-24 · one", text: "{{||lar:///ha.ka.ba/memory/template/tasked-spirit}}" });
  const mask = (): Record<string, string> => ({ pet: "lares-alpha", canon: "lar:///ha.ka.ba/elyncia/lindwyrm", keepers: "the table", stage: "10", instances: "", text: "{{||lar:///ha.ka.ba/memory/template/mask-spirit}}" });
  const stackOf = (r: { printed: Record<string, unknown> }) => (data(r)["stack"] as Array<{ cap: string; value: string }>).map((h) => `${h.cap} ${h.value}`.trim());

  test("om wakes the one record: its address, its profiles, its stack, and the stack as one has line ahead of the wake", async () => {
    stage({ kind: "none", one: one() });
    const r = await run(argv(["om", "lares-alpha"]));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(data(r)).toMatchObject({ pet: "lares-alpha", uri: ONE, profiles: ["tasked"] });
    expect(stackOf(r)).toEqual([`${LANE} read a PR cold and return PASS or FAIL`]);
    expect(String(data(r)["text"])).toContain("<<~ has entity=`spirit` name=`lares-alpha` params=`kind/tasked lane.holds/[[read a PR cold and return PASS or FAIL]]");
    expect((data(r)["digests"] as Record<string, string>)["#/has"]).toBe(digest(`${LANE} read a PR cold and return PASS or FAIL`));
  });

  test("the three kinds read through the one stack at the one address: a shrine reads familiar, a lane tasked, a canon masked", async () => {
    stage();
    const shrine = await run(argv(["om", "lares-alpha"]));
    expect(data(shrine)).toMatchObject({ uri: ONE });
    stage({ kind: "none", one: { pet: "lares-alpha", lane: "read cold" } });
    const tasked = await run(argv(["om", "lares-alpha"]));
    expect(data(tasked)).toMatchObject({ uri: ONE, profiles: ["tasked"] });
    stage({ kind: "none", one: mask() });
    const masked = await run(argv(["om", "lares-alpha"]));
    expect(masked.exit, JSON.stringify(masked.printed)).toBe(0);
    expect(data(masked)).toMatchObject({ uri: ONE, kind: "card", profiles: ["masked"] });
    expect(stackOf(masked)).toEqual([`${CANON} lar:///ha.ka.ba/elyncia/lindwyrm`]);
    expect(h.calls.filter((c) => c.verb === "tiddler-put" && c.args["title"] === ONE && (c.args["fields"] as Record<string, string> | undefined)?.["tags"] !== undefined)).toEqual([]);
  });

  test("a mask's frame stays its keepers': no slot verb writes canon, keepers, stage, look or voice", async () => {
    stage({ kind: "none", one: mask() });
    for (const slot of ["#/canon", "#/keepers", "#/stage", "#/look", "#/voice", "#/handle", "#/goals"]) {
      expect(error(await run(argv(["ah", "lares-alpha"], { slot, text: "x" }))).code).toBe("spirit-slot-held");
    }
    const instances = await run(argv(["ah", "lares-alpha"], { slot: "#/instances", add: "2026-11-25 · a wearer" }));
    expect(instances.exit, JSON.stringify(instances.printed)).toBe(0);
  });

  test("ah --add strings a cap by a hand: the tag and the field land in one write under the record's live hash", async () => {
    const rec = one();
    stage({ kind: "none", one: rec });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/has", add: "spirit.face.serves 1" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(rec["face"]).toBe("1");
    expect(rec["tags"]).toBe(`stage/spirit ${LANE} ${FACE}`);
    expect(puts(ONE).at(-1)!.args).toMatchObject({ base: "sha256-one-0", fields: { face: "1", tags: `stage/spirit ${LANE} ${FACE}` } });
    expect(data(r)).toMatchObject({ uri: ONE, slot: "#/has", decision: "put" });
    expect(slotPuts()).toEqual([]);
  });

  test("any instance strings a profile's cap, the familiar's included (a cap asks for attention and grants nothing)", async () => {
    const rec = one();
    stage({ kind: "none", one: rec });
    const face = await run(argv(["ah", "lares-alpha"], { slot: "#/has", add: "spirit.face.serves 1", instance: "s-1" }), { hand: AI, seat: () => true });
    expect(face.exit, JSON.stringify(face.printed)).toBe(0);
    expect(rec["face"]).toBe("1");
    const feed = await run(argv(["ah", "lares-alpha"], { slot: "#/has", add: "lar:///custody.hand.admits", instance: "s-1" }), { hand: AI, seat: () => true });
    expect(feed.exit, JSON.stringify(feed.printed)).toBe(0);
    expect(rec["tags"]).toBe(`stage/spirit ${LANE} ${FACE} lar:///custody.hand.admits`);
  });

  test("the stack takes one cap per --add: a whole-slot write, a malformed line and a secret-shaped value each refuse", async () => {
    stage({ kind: "none", one: one() });
    const whole = await run(argv(["ah", "lares-alpha"], { slot: "#/has", text: `${LANE} x` }));
    expect(whole.exit).not.toBe(0);
    expect(JSON.stringify(whole.printed)).toContain("add=");
    expect(error(await run(argv(["ah", "lares-alpha"], { slot: "#/has", add: "not a cap" }))).code).toBe("spirit-cap-malformed");
    expect(error(await run(argv(["ah", "lares-alpha"], { slot: "#/has", add: "spirit.grant.attenuates ghp_abcdefghijklmnopqrstuvwxyz0123456789" }))).code).toBe("spirit-secret-shaped");
    expect(puts(ONE)).toEqual([]);
  });

  test("hum measures the stack and numbers #/has cap by cap; an instance unstrings one by a whole write under the listed digest, no ash ledger", async () => {
    const rec = { ...one(), tags: `stage/spirit ${LANE} ${FACE}`, face: "1" };
    stage({ kind: "none", one: rec });
    const measured = await run(argv(["hum", "lares-alpha"]));
    expect(data(measured)).toMatchObject({ uri: ONE, profiles: ["familiar", "tasked"] });
    const listed = await run(argv(["hum", "lares-alpha"], { fold: "#/has" }));
    expect((data(listed)["lines"] as Array<{ text: string }>).map((l) => l.text)).toEqual([`${FACE} 1`, `${LANE} read a PR cold and return PASS or FAIL`]);
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/has", text: `${LANE} read a PR cold and return PASS or FAIL`, base: String(data(listed)["digest"]), instance: "s-1" }), { hand: AI, seat: () => true });
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(rec["face"]).toBeUndefined();
    expect(rec["tags"]).toBe(`stage/spirit ${LANE}`);
    expect(puts(LEDGER)).toHaveLength(0);
    const unbased = await run(argv(["ah", "lares-alpha"], { slot: "#/has", text: `${LANE} x` }));
    expect(unbased.exit).toBe(2);
  });

  test("a current shrine takes and unstrings a cap on its own root", async () => {
    stage();
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/has", add: "spirit.face.serves 1" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(puts(URI).at(-1)!.args).toMatchObject({ fields: { face: "1", tags: FACE } });
    const folded = await run(argv(["ah", "lares-alpha"], { slot: "#/has", text: "", base: digest(`${FACE} 1`) }));
    expect(folded.exit, JSON.stringify(folded.printed)).toBe(0);
    expect(puts(URI).at(-1)!.args).toMatchObject({ unset: ["face", "tags"] });
  });

  test("ah --new never lands over a plain record at the one address that names another pet", async () => {
    stage({ kind: "none", stray: { pet: "someone-else", text: "a note that stood here first" } });
    const text = SHRINE_SLOTS.map(([slot, prompt]) => framed(slot, prompt)).join("\n");
    const r = await run({ ...argv(["ah", "lares-alpha"], { text }), flags: { json: true, new: true } } as unknown as ParsedArgs);
    expect(error(r).code).toBe("spirit-exists");
    expect(error(r).message).toContain("lares get title=");
    expect(shrinePuts().length > 0).toBe(false);
  });

  test("a sealed hold names itself and nothing more: om, hum and the #/has listing never carry its value, and a stack write leaves it home", async () => {
    const rec = { ...one(), tags: `stage/spirit ${LANE} lar:///spirit.grant.attenuates`, grant: "the hoard's true name", sealed: "grant" };
    stage({ kind: "none", one: rec });
    const woke = await run(argv(["om", "lares-alpha"]));
    const measured = await run(argv(["hum", "lares-alpha"]));
    const listed = await run(argv(["hum", "lares-alpha"], { fold: "#/has" }));
    for (const r of [woke, measured, listed]) expect(JSON.stringify(r.printed)).not.toContain("the hoard's true name");
    expect((data(listed)["lines"] as Array<{ text: string }>).map((l) => l.text)).toContain("lar:///spirit.grant.attenuates");
    const add = await run(argv(["ah", "lares-alpha"], { slot: "#/has", add: "lar:///custody.hand.admits" }));
    expect(add.exit, JSON.stringify(add.printed)).toBe(0);
    expect(rec["grant"]).toBe("the hoard's true name");
  });

  test("ah --new lands a fresh shrine at the one address, and refuses over a record standing there", async () => {
    stage({ kind: "none" });
    const text = SHRINE_SLOTS.map(([slot, prompt]) => framed(slot, prompt)).join("\n");
    const r = await run({ ...argv(["ah", "lares-alpha"], { text }), flags: { json: true, new: true } } as unknown as ParsedArgs);
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(data(r)).toMatchObject({ uri: ONE, created: true });
    const put = shrinePuts()[0]!;
    expect(put.args["title"]).toBe(ONE);
    expect(put.args["create"]).toBe(true);
    expect(put.args).not.toHaveProperty("meme");
    expect(String(put.args["text"])).toContain(`title     = "${ONE}"`);
    stage({ kind: "none", one: one() });
    const again = await run({ ...argv(["ah", "lares-alpha"], { text }), flags: { json: true, new: true } } as unknown as ParsedArgs);
    expect(error(again).code).toBe("spirit-exists");
  });
});

describe.skipIf(wikiSkip)(`the one record lands and holds its stack through the real tiddler and meme verbs${skipNote}`, () => {
  const LANE = "lar:///spirit.lane.holds";
  const DAEMON = bagUri("daemon");
  /** Every verb over the one address rides the real reactors in one wiki; the sibling record and the rest stay staged. */
  async function realOne() {
    const engine = await bootTestWiki({ tiddlers: [{ title: "lar:///ha.ka.ba/lararium/config/current-wiki-bag", text: DAEMON }] });
    const composite = new CompositeStore();
    composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
    const deps = { composite, tw5: engine } as never;
    const real: Record<string, (args: Record<string, unknown>, ctx: never) => unknown> = {
      "tiddler-get": makeTiddlerGetReactor(deps) as never, "tiddler-put": makeTiddlerPutReactor(deps) as never,
    };
    const ctx = { daemon: composite, invocation: { requestId: "r1" }, cap: async () => ({ ok: true }) } as never;
    stage({ kind: "none" });
    const mocked = h.answer;
    h.answer = (verb, args) => (real[verb] && String(args["title"] ?? args["uri"] ?? "").startsWith(ONE) ? (real[verb]!(args, ctx) as Promise<Record<string, unknown>>) : mocked(verb, args));
    return engine;
  }

  test("ah --new lands the shrine at the one address, a hand strings a cap on its root, and om reads the stack back", async () => {
    const engine = await realOne();
    const text = SHRINE_SLOTS.map(([slot, prompt]) => framed(slot, prompt)).join("\n");
    const landed = await run({ ...argv(["ah", "lares-alpha"], { text }), flags: { json: true, new: true } } as unknown as ParsedArgs);
    expect(landed.exit, JSON.stringify(landed.printed)).toBe(0);
    expect(engine.wiki.getTiddler(ONE)).toBeDefined();
    const strung = await run(argv(["ah", "lares-alpha"], { slot: "#/has", add: "spirit.lane.holds read a PR cold" }));
    expect(strung.exit, JSON.stringify(strung.printed)).toBe(0);
    const root = engine.wiki.getTiddler(ONE)!.fields as Record<string, unknown>;
    expect(root["lane"]).toBe("read a PR cold");
    expect(engine.wiki.filterTiddlers(`[tag[${LANE}]]`)).toEqual([ONE]);
    const woke = await run(argv(["om", "lares-alpha"]));
    expect(woke.exit, JSON.stringify(woke.printed)).toBe(0);
    expect(data(woke)).toMatchObject({ uri: ONE, kind: "shrine", profiles: ["tasked"] });
    expect(String(data(woke)["text"])).toContain("<<~ has entity=`spirit` name=`lares-alpha` params=`kind/tasked lane.holds/[[read a PR cold]]");
  });
});

describe("the instance names a spirit's model stream (ruling 2026-11-25-body-becomes-instance)", () => {
  const card = (): Record<string, string> => ({ pet: "lares-alpha", lane: "read a PR cold", text: "{{||lar:///ha.ka.ba/memory/template/tasked-spirit}}", tags: "stage/spirit-card" });

  test("the spirit entry accepts --instance; body= names only a seat's body kind (seat-by-intent, 2026-12-02), never an instance", () => {
    // THE INSTANCE RIDES instance= ALONE: body= reads one of the seat's three body kinds, so an instance id never fits it.
  });

  test("a card's #/instances reads and writes its `instances` field alone: a `bodies` field stays an ordinary field", async () => {
    const held: Record<string, string> = { ...card(), bodies: "2026-11-24 · one" };
    stage({ kind: "none", one: held });
    const r = await run(argv(["ah", "lares-alpha"], { slot: "#/instances", add: "2026-11-25 · circle-keeper/circle.keeps.cards" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(held["instances"]).toBe("2026-11-25 · circle-keeper/circle.keeps.cards");
    expect(held["bodies"]).toBe("2026-11-24 · one");
  });

});

describe("a bare hum folds settled entries into the shrine (comms-ux-enacts landing 17; hum-bare)", () => {
  const S = "lar:///ha.ka.ba/memory/stream/";
  const entry = (title: string, fields: Record<string, string>) => ({ title, fields: { title, ...fields } });
  const fd = (r: Parameters<typeof data>[0]) => data(r)["fold"] as Record<string, unknown>;
  const humStreams = (options: Record<string, string> = {}): ParsedArgs =>
    ({ command: "spirit", positional: ["hum", "lares-alpha"], options, flags: { json: true } } as unknown as ParsedArgs);
  // lares-alpha: a (folded before), b, c (asks tern), d (the head); tern keeps its own entry.
  const graph = (more: Array<{ title: string; fields: Record<string, string> }> = []) => [
    entry(`${S}lares-alpha-aaaaaaaa-a`, { stream: "lares-alpha", note: "summoned by hand", tags: "ash-ready" }),
    entry(`${S}lares-alpha-bbbbbbbb-b`, { stream: "lares-alpha", prev: `${S}lares-alpha-aaaaaaaa-a`, note: "built the leaf" }),
    entry(`${S}lares-alpha-cccccccc-c`, { stream: "lares-alpha", prev: `${S}lares-alpha-bbbbbbbb-b`, to: "tern", note: "asked tern" }),
    entry(`${S}lares-alpha-dddddddd-d`, { stream: "lares-alpha", prev: `${S}lares-alpha-cccccccc-c`, note: "the head" }),
    entry(`${S}tern-t`, { stream: "tern", note: "tern's own" }),
    ...more,
  ];
  const marks = () => h.calls.filter((c) => c.verb === "tiddler-put" && String(c.args["title"]).startsWith(S));

  test("RED: the settled entries fold as one line per stream into #/kulana, then each takes ash-ready and a folded field; none leaves", async () => {
    stage({ entries: graph() });
    const r = await run(humStreams());
    expect(r.exit).toBe(0);
    // b settles; a stands marked already, c waits on tern, d leads its stream, and tern's entry belongs to another entity.
    expect(fd(r)["folded"]).toEqual([`${S}lares-alpha-bbbbbbbb-b`]);
    expect(slotPuts()).toHaveLength(1);
    expect(slotPuts()[0]!.args["title"]).toBe(`${URI}#/kulana`);
    expect(String(slotPuts()[0]!.args["text"])).toContain(`* lares-alpha · 1 folded through [[${S}lares-alpha-bbbbbbbb-b]] · built the leaf`);
    expect(marks().map((c) => c.args)).toEqual([{ recipe: "default", title: `${S}lares-alpha-bbbbbbbb-b`, fields: { folded: `${URI}#/kulana` }, tagsAdd: ["ash-ready"] }]);
    expect(h.calls.filter((c) => c.verb === "tiddler-delete")).toEqual([]);
    // The fold lands ahead of the marks: a mark never names a line the slot does not hold.
    const mark = new Set(marks());
    expect(h.calls.map((c) => (isSlotPut(c.verb, c.args) ? "slot" : mark.has(c) ? "mark" : null)).filter(Boolean)).toEqual(["slot", "mark"]);
  });

  test("RED: a reply that names the asked entry settles it; --slot names another slot", async () => {
    stage({ entries: graph([entry(`${S}tern-r`, { stream: "tern", prev: `${S}tern-t`, "caused-by": `${S}lares-alpha-cccccccc-c`, note: "answered" })]), slotTexts: { "#/intent": "!! Intent" } });
    const r = await run(humStreams({ slot: "#/intent" }));
    expect(fd(r)["folded"]).toEqual([`${S}lares-alpha-bbbbbbbb-b`, `${S}lares-alpha-cccccccc-c`]);
    expect(String(slotPuts()[0]!.args["title"])).toBe(`${URI}#/intent`);
    expect(String(slotPuts()[0]!.args["text"])).toContain(`* lares-alpha · 2 folded through [[${S}lares-alpha-cccccccc-c]] · asked tern`);
    expect(marks()).toHaveLength(2);
  });

  test("RED: nothing settled folds nothing and marks nothing", async () => {
    stage({ entries: graph().slice(2, 4) });
    const r = await run(humStreams());
    expect(r.exit).toBe(0);
    expect(fd(r)["folded"]).toEqual([]);
    expect(slotPuts()).toEqual([]);
    expect(marks()).toEqual([]);
  });
});

describe("a bare hum folds the lane by class (lar:///ha.ka.ba/memory/forge/close-folds)", () => {
  const S = "lar:///ha.ka.ba/memory/stream/";
  const M = "lar:///ha.ka.ba/memory/";
  const entry = (title: string, fields: Record<string, string>) => ({ title, fields: { title, ...fields } });
  const fd = (r: Parameters<typeof data>[0]) => data(r)["fold"] as Record<string, unknown>;
  const humLane = (): ParsedArgs => ({ command: "spirit", positional: ["hum", "lares-alpha"], options: {}, flags: { json: true } } as unknown as ParsedArgs);
  const e = (h8: string, slug: string) => `${S}lares-alpha-${h8}-${slug}`;
  const lane = () => [
    entry(`${M}lane-head/lares-alpha`, { about: `spirit/lares-alpha@${"a".repeat(40)}`, ancestry: "in-develop" }),
    entry(`${M}seat/lares-alpha/3`, { status: "revoked" }),
    entry(e("11111111", "claim"), { stream: "lares-alpha", from: "lar:///ha.ka.ba/shrine/spirit/lares-alpha/writer.lands.leaf", note: "claim: built the leaf" }),
    entry(e("22222222", "finding"), { stream: "lares-alpha", from: "lar:///ha.ka.ba/shrine/spirit/lares-alpha/reader.reads.leaf", prev: e("11111111", "claim"), note: "finding: the test never runs" }),
    entry(e("33333333", "answer"), { stream: "lares-alpha", from: "lar:///ha.ka.ba/shrine/spirit/lares-alpha/writer.lands.leaf", prev: e("22222222", "finding"), "caused-by": e("22222222", "finding"), note: "answer: it runs now" }),
    entry(e("44444444", "ruling"), { stream: "lares-alpha", from: "lar:///ha.ka.ba/shrine/spirit/lares-alpha/writer.lands.leaf", prev: e("33333333", "answer"), note: "ruling: the fold rides hum" }),
    entry(e("55555555", "close"), { stream: "lares-alpha", from: "lar:///ha.ka.ba/shrine/spirit/lares-alpha/writer.lands.leaf", prev: e("44444444", "ruling"), note: "closed: the head" }),
    entry(`${M}aftermath/lares-alpha/note`, { text: "a note", "memory-protection": "human" }),
    entry(`${M}aftermath-invitation/lares-alpha`, { "aftermath-status": "landed" }),
  ];
  const marks = () => h.calls.filter((c) => c.verb === "tiddler-put" && Array.isArray(c.args["tagsAdd"]));
  const floorLastGone = { verb: "tiddler-delete", args: { recipe: "herm", title: "lar:///ha.ka.ba/herm/floor/last/lares-alpha" } };

  test("RED: plain traces fold to lines and take ash-ready after the lines land; the answered finding lands in #/findings; a marked entry joins the day's ask; the ruling and the head stay; bytes ride the answer", async () => {
    stage({ entries: lane(), patch: "put" });
    const r = await run(humLane());
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const d = fd(r);
    expect(d["folded"]).toEqual(expect.arrayContaining([e("11111111", "claim"), e("22222222", "finding"), e("33333333", "answer"), `${M}seat/lares-alpha/3`, `${M}aftermath-invitation/lares-alpha`]));
    for (const kept of [e("44444444", "ruling"), e("55555555", "close"), `${M}aftermath/lares-alpha/note`]) expect(d["folded"]).not.toContain(kept);
    expect(d["asked"]).toEqual([`${M}aftermath/lares-alpha/note`]);
    expect(d["ask"]).toBe(`${MEMORY_PREFIX}aftermath-ask/2026-11-24`);
    const findings = h.calls.find((c) => c.verb === "tiddler-put" && c.args["title"] === `${MEMORY_PREFIX}finding/lares-alpha#/findings`);
    expect(String(findings!.args["text"])).toContain("* 22222222 · finding: the test never runs -> answer: it runs now");
    const bytes = d["bytes"] as { before: number; after: number };
    expect(bytes.before).toBeGreaterThan(bytes.after);
    // The lane's final hum deletes one record alone: the herm's floor verdict its run held (house-sheds-what-it-made).
    expect(h.calls.filter((c) => c.verb === "tiddler-delete")).toEqual([floorLastGone]);
    const mark = new Set(marks());
    const order = h.calls.map((c) => (c.verb === "tiddler-put" && c.args["title"] === `${URI}#/kulana` ? "slot" : mark.has(c) ? "mark" : null)).filter(Boolean);
    expect(order[0]).toBe("slot");
    expect(order.filter((o) => o === "slot")).toHaveLength(1);
  });

  test("RED: a passed streams= or lane= answers a one-line note naming the bare form, then runs bare", async () => {
    stage({ entries: lane(), patch: "put" });
    const bare = await run(humLane());
    stage({ entries: lane(), patch: "put" });
    const r = await run({ command: "spirit", positional: ["hum", "lares-alpha"], options: { lane: "true" }, flags: { json: true, streams: true } } as unknown as ParsedArgs);
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(String(data(r)["note"])).toMatch(/streams= lane= retired.*bare `lares spirit hum lares-alpha`/);
    expect(fd(r)["folded"]).toEqual(fd(bare)["folded"]);
    expect(data(bare)["note"]).toBeUndefined();
  });

  const humWith = (options: Record<string, string>): ParsedArgs => ({ command: "spirit", positional: ["hum", "lares-alpha"], options, flags: { json: true } } as unknown as ParsedArgs);
  const openLine = () => String(h.calls.find((c) => c.verb === "tiddler-put" && c.args["title"] === `${URI}#/kulana`)!.args["text"]);

  test("RED: span sets the scale of the folded lines and aperture the lane it reads: a pulse span writes the count alone while the whole lane folds", async () => {
    stage({ entries: lane(), patch: "put" });
    const r = await run(humWith({ span: "pulse" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(fd(r)).toMatchObject({ span: "pulse" });
    const read = h.calls.find((c) => c.verb === "wiki-filter" && String(c.args["filter"]).includes("lane-head/lares-alpha"));
    expect(read?.args["fields"]).toContain("ancestry");
    expect(fd(r)["folded"]).toContain(`${M}seat/lares-alpha/3`);
    expect(openLine()).toContain(`* lares-alpha · 3 folded through [[${e("33333333", "answer")}]]\n`);
    expect(openLine()).not.toContain("it runs now");
  });

  test("RED: an unnamed span follows the aperture a hand names; a landed lane still folds its traces", async () => {
    stage({ entries: lane(), patch: "put" });
    const r = await run(humWith({ aperture: "beat" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(fd(r)).toMatchObject({ span: "beat" });
    expect(fd(r)["folded"]).toEqual(expect.arrayContaining([e("11111111", "claim"), e("33333333", "answer")]));
    expect(fd(r)["folded"]).toContain(`${M}seat/lares-alpha/3`);
  });

  test("RED: a named span wins over the aperture; neither named folds the whole lane at measure", async () => {
    stage({ entries: lane(), patch: "put" });
    const r = await run(humWith({ aperture: "beat", span: "theme" }));
    expect(fd(r)).toMatchObject({ span: "theme" });
    expect(fd(r)["folded"]).toContain(`${M}seat/lares-alpha/3`);
    stage({ entries: lane(), patch: "put" });
    const bare = await run(humLane());
    expect(fd(bare)).toMatchObject({ span: "measure" });
  });

  test("RED (otakiage-lands act 4): the final hum (crest landed, seats revoked) lifts the ruling into #/findings, marks it, and burns under the landed head; a narrow aperture still runs the final", async () => {
    stage({ entries: lane(), patch: "put" });
    const r = await run(humLane());
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const final = data(r)["final"] as { lifts: Array<{ id: string; home: string }>; list: string; refused: { code: string } | null };
    expect(final.lifts.map((l) => l.id)).toEqual(["44444444"]);
    expect(final.lifts[0]!.home).toBe(`${MEMORY_PREFIX}finding/lares-alpha#/findings`);
    expect(final.list).toBeUndefined();
    const lifted = h.calls.find((c) => c.verb === "tiddler-put" && c.args["title"] === e("44444444", "ruling"));
    expect(lifted!.args).toMatchObject({ fields: { folded: `${MEMORY_PREFIX}finding/lares-alpha#/findings` }, tagsAdd: ["ash-ready"] });
    // The burn rides the lane-head's landed head: this stage's retain law answers no verdict, so every entry holds; the one delete
    // takes the herm's floor verdict the lane's run held, its holder ending with the lane.
    expect(final.refused).toBeNull();
    expect(final).not.toHaveProperty("otakiage");
    expect(final).toMatchObject({ burn: { receipt: `spirit/lares-alpha@${"a".repeat(40)}`, burned: [] } });
    expect(h.calls.filter((c) => c.verb === "tiddler-delete")).toEqual([floorLastGone]);
    expect(data(r)["final"]).toMatchObject({ floor: "removed" });
    stage({ entries: lane(), patch: "put" });
    const narrow = await run(humWith({ aperture: "beat" }));
    expect(data(narrow)["final"]).toBeDefined();
    expect(fd(narrow)["folded"]).toContain(`${M}seat/lares-alpha/3`);
  });

  test("RED (hum.heads-arrive-as.data): the lane's branch heads ride heads= as data; a head the lane-head fact never named reads a continuing round, unlanded", async () => {
    stage({ entries: lane(), patch: "put" });
    const past = await run(humWith({ heads: "b".repeat(40) }));
    expect(past.exit, JSON.stringify(past.printed)).toBe(0);
    expect(fd(past)).toMatchObject({ landed: false, heads: ["b".repeat(40)] });
    expect(fd(past)["folded"]).not.toContain(`${M}seat/lares-alpha/3`);
    expect(data(past)["final"]).toBeUndefined();
    stage({ entries: lane(), patch: "put" });
    const named = await run(humWith({ heads: `${"a".repeat(40)}` }));
    expect(fd(named)).toMatchObject({ landed: true, heads: ["a".repeat(40)] });
    expect(fd(named)["folded"]).toContain(`${M}seat/lares-alpha/3`);
  });

  test("RED (hum.heads-arrive-as.data): no heads= named, the lane-head fact's own heads stand and the vessel reads no git; a malformed head refuses usage before any door", async () => {
    stage({ entries: lane(), patch: "put" });
    const bare = await run(humLane());
    expect(fd(bare)).toMatchObject({ landed: true, heads: null });
    stage({ entries: lane(), patch: "put" });
    h.calls.length = 0;
    const bad = await run(humWith({ heads: "not-a-sha" }));
    expect(bad.exit).toBe(2);
    expect(error(bad).message).toContain("heads= names");
    expect(h.calls).toEqual([]);
  });

  test("RED: a span naming no rank refuses before any door opens", async () => {
    stage({ entries: lane(), patch: "put" });
    const r = await run(humWith({ span: "wide" }));
    expect(r.exit).not.toBe(0);
    expect(h.calls).toEqual([]);
  });
});

describe("ah lands everywhere: every bare ah lands as its own tiddler under the shrine, and the weave shows the sibling ahs and the pending msgs, holding no cursor", () => {
  const OWN = `${URI}/alpha.reads.cold`;
  const OTHER = `${URI}/alpha.writes.warm`;
  const A = (stream: string, n: number) => `${stream}/ah/0000000${n}`;
  const ahs = (): Array<{ title: string; fields: Record<string, string> }> => [
    { title: A(OTHER, 1), fields: { breath: "ah", created: "20261217010000000", text: "warm: the filter lives in stream.ts" } },
    { title: A(OWN, 2), fields: { breath: "ah", created: "20261217020000000", text: "cold: red test up" } },
    { title: A(URI, 3), fields: { breath: "ah", created: "20261217030000000", text: "the familiar: the tail carries the news\nmore words" } },
  ];
  const WEAVE = `[prefix[${URI}/]search:title:literal[/ah/]has[breath]sort[created]]`;
  function weaveStage(opts: { inbox?: Array<{ title: string; from: string; note: string }>; many?: number } = {}) {
    stage();
    const base = h.answer;
    h.answer = (verb, args) => {
      if (verb === "wiki-filter" && args["filter"] === WEAVE) {
        const many = Array.from({ length: opts.many ?? 0 }, (_, n) => ({ title: A(OTHER, n + 4), fields: { breath: "ah", created: `2026121704${String(n).padStart(2, "0")}00000`, text: `warm ah ${n + 4}` } }));
        return { entries: [...ahs(), ...many] };
      }
      if (verb === "msg" && args["read"] === "inbox") return { inbox: opts.inbox ?? [], total: (opts.inbox ?? []).length };
      return base(verb, args);
    };
  }
  afterEach(() => { vi.unstubAllEnvs(); });

  test("a home-face ah lists sibling breaths on that face after the write", async () => {
    vi.stubEnv("LARES_SUMMONED", "");
    weaveStage();
    const base = h.answer;
    h.answer = (verb, args) => base(verb, { ...args, ...(typeof args["title"] === "string" && args["title"].startsWith("home-face:lar:///") && verb !== "wiki-filter" ? { title: args["title"].slice("home-face:".length) } : {}) });
    const r = await run(argv(["ah", "lares-alpha"], { home: "home-face" }), { stdin: async () => "homeward" });
    expect(r.exit).toBe(0);
    expect(h.calls.some((c) => c.verb === "wiki-filter" && c.args["filter"] === WEAVE && c.args["title"] === "home-face:lar:///" )).toBe(true);
    expect(String(data(r)["text"])).toContain("Weave lares-alpha: 3 sibling ahs:");
  });

  test("a home-face ah reads its inbox from home and names a refused list", async () => {
    vi.stubEnv("LARES_SUMMONED", "");
    weaveStage();
    const base = h.answer;
    h.answer = (verb, args) => {
      if (verb === "wiki-filter" && args["filter"] === "[lares.inbox[lares-alpha]]") return { refuse: "wiki-unreached: inbox offline" };
      return base(verb, { ...args, ...(typeof args["title"] === "string" && args["title"].startsWith("home-face:lar:///") && verb !== "wiki-filter" ? { title: args["title"].slice("home-face:".length) } : {}) });
    };
    const r = await run(argv(["ah", "lares-alpha"], { home: "home-face" }), { stdin: async () => "homeward" });
    expect(r.exit).toBe(0);
    expect(h.calls.some((c) => c.verb === "wiki-filter" && c.args["filter"] === "[lares.inbox[lares-alpha]]" && c.args["title"] === "home-face:lar:///")).toBe(true);
    expect(String(data(r)["text"])).toContain("inbox unread");
    expect(String(data(r)["text"])).not.toContain("No msg pending.");
  });

  /** The breath card as a wiki answers it: `rests` names the page addresses whose stream stands there. */
  const card = (rests: (title: string) => boolean): void => {
    stage();
    const base = h.answer;
    h.answer = (verb, args) => {
      if (verb !== "call") return verb === "tiddler-get" && args["recipe"] === "forge" ? { tiddler: { fields: { title: args["title"], breath: "om" }, hash: "sha256-far" } } : verb === "wiki-filter" && args["recipe"] === "herm" ? { entries: [{ title: "lar:///ha.ka.ba/shrine/place/forge", fields: { realm: "forge" } }] } : base(verb, args);
      const { title: at, hear } = args["params"] as { title: string; hear?: string };
      if (hear === "home") return { wrote: [], human: "Weave lares-alpha: 1 sibling ah:" };
      return rests(at) ? { wrote: [at], human: "Weave lares-alpha: no sibling ah stands." } : { wrote: [], human: "" };
    };
  };
  const heardHome = (c: { args: Record<string, unknown> }): boolean => (c.args["params"] as Record<string, unknown> | undefined)?.["hear"] === "home";
  const breaths = (): string[] => h.calls.filter((c) => c.verb === "call" && !heardHome(c)).map((c) => String((c.args["params"] as Record<string, unknown>)["title"]));
  const digest = (stream: string, words: string): string => createHash("sha256").update(JSON.stringify([stream, "ah", words])).digest("hex").slice(0, 8);
  const FORGE_OWN = `lar://forge/${OWN.slice("lar:///".length)}`;

  test("a breath lands in one ask, whole and clear of secrets, at the stream its line or its summons names, and one that rests away hears its siblings at home beside it", async () => {
    const words = "landed abc\nsecond line";
    for (const [summoned, opts, stream, at] of [["", {}, URI, URI], ["", { bearing: "alpha.reads.cold" }, OWN, OWN], [`lares-alpha@${FORGE_OWN}`, {}, OWN, FORGE_OWN], ["", { stream: FORGE_OWN }, OWN, FORGE_OWN]] as const) {
      vi.stubEnv("LARES_SUMMONED", summoned);
      card(() => true);
      h.calls.length = 0;
      const r = await run(argv(["ah", "lares-alpha"], { ...opts, petnam: "x" }), { stdin: async () => `${words}\n` });
      expect(r.exit, JSON.stringify(r.printed)).toBe(0);
      // A word this terminal never reads rides to the card, which refuses it by name.
      expect(h.calls.filter(heardHome).map((c) => (c.args["params"] as Record<string, unknown>)["title"])).toEqual(at === stream ? [] : [`${stream}/ah/hears`]);
      expect(h.calls.filter((c) => !heardHome(c))).toEqual([expect.objectContaining({ verb: "call", args: { verb: "lar:///face.spirit.breathes", surface: "cli", params: { petnam: "x", title: `${at}/ah/${digest(stream, words)}`, words, created: expect.stringMatching(/^\d{17}$/) } } })]);
      expect(data(r)["text"]).toBe(`put: ${stream}/ah/${digest(stream, words)} (in ${at})\n  words landed: 22 chars, 2 lines · "landed abc"\nWeave lares-alpha: no sibling ah stands.${at === stream ? "" : "\nAt the pet's home: Weave lares-alpha: 1 sibling ah:"}`);
    }
    await run(argv(["ah", "lares-alpha"], {}), { stdin: async () => `key ${"ab".repeat(32)}` });
    expect(JSON.stringify(h.calls)).not.toContain("ab".repeat(32));
  });

  test("a bearing whose stream rests in another wiki asks there next, and a stream nobody opened refuses", async () => {
    vi.stubEnv("LARES_SUMMONED", "");
    card((at) => at.startsWith("lar://forge/"));
    expect((await run(argv(["ah", "lares-alpha"], { bearing: "alpha.reads.cold" }), { stdin: async () => "step" })).exit).toBe(0);
    expect(breaths()).toEqual([OWN, FORGE_OWN].map((at) => `${at}/ah/${digest(OWN, "step")}`));
    card(() => false);
    expect(error(await run(argv(["ah", "lares-alpha"], { bearing: "alpha.reads.cold" }), { stdin: async () => "step" })).code).toBe("spirit-stream-unopened");
    expect(error(await run(argv(["ah", "nobody"], {}), { stdin: async () => "step" })).code).toBe("spirit-intent-unseeded");
  });

  test("a wake lays no cursor", async () => {
    weaveStage();
    await run(argv(["om", "lares-alpha"], { instance: "s-writer" }));
    expect(presencePuts()).toEqual([]);
    expect(h.calls.filter((c) => c.verb === "tiddler-put")).toEqual([]);
  });

  test("om renders, beside the wake, the pending msgs and every sibling ah", async () => {
    weaveStage({ inbox: [{ title: `${MEMORY_PREFIX}stream/lares-alpha-0000000a-ask`, from: "other", note: "who holds the tail?" }] });
    const r = await run(argv(["om", "lares-alpha"], {}));
    expect(r.exit).toBe(0);
    const text = String(data(r)["text"]);
    expect(text).toContain("cold: red test up");
    expect(text).toContain("the familiar: the tail carries the news");
    expect(text).toContain("who holds the tail?");
  });

  test("past five sibling ahs the answer shows the newest five and names how many older stand", async () => {
    weaveStage({ many: 5 });
    const text = String(data(await run(argv(["om", "lares-alpha"], {})))["text"]);
    expect(text).toContain("warm ah 8");
    expect(text).toContain("warm ah 4");
    expect(text).not.toContain("the familiar: the tail carries the news");
    expect(text).toContain("3 older stand under the shrine");
  });
});
