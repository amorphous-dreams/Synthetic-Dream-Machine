/**
 * spirit-seat.test.ts — THE BENCH CARRIES THE SEAT (lar:///ha.ka.ba/memory/forge/seat-by-intent#/the-bench-carries-the-seat).
 *
 * `lares spirit seat work=<slug> body=<codex|claude-cli|agent>` pins the shrine, keys the seat on pet + bearing (never `<pet>#<n>`), the stream, the
 * starter shrine and a seat card written into the bench (`.lares/seat`) with its wiki mirror; the walk from a working directory
 * finds the card; `lares spirit handback` against the card revokes it. The door rides a small in-memory stage, as the summons
 * suite's does; benches stand as temp directories, their git reads seamed, so no test touches a real checkout.
 */
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const h = vi.hoisted(() => ({
  store: new Map<string, { fields: Record<string, string>; rev: number }>(),
  msgs: 0,
  /** THE HOST'S DOOR STANDS SHUT: true while a host-side close runs outside the vessel stand-in, where no house root stands. */
  hostShut: false,
  unanswered: null as unknown as (...a: unknown[]) => string[],
}));
vi.mock("../src/verb-call.js", async () => {
  const { entryOf, headsOf, streamRootOf } = await import("@lararium/tw5/stream-entries");
  h.unanswered = ((await import("@lararium/tw5/filters/stream")) as unknown as Record<string, (...a: unknown[]) => string[]>)["lares.unanswered"]!;
  const { stringifyList } = await import("@lararium/mesh/field-form");
  const answer = (verb: string, args: Record<string, unknown>): Record<string, unknown> => {
    const title = String(args["title"] ?? "");
    if (verb === "tiddler-get") {
      const held = h.store.get(title);
      // THE MEME LENS, IN SMALL: a whole read answers the record's text with its canonical hash.
      if (args["meme"] === true) return held ? { meme: { uri: title, text: held.fields["text"] ?? "", canonicalHash: `sha256:${createHash("sha256").update(held.fields["text"] ?? "").digest("hex")}` }, next: null } : { tiddler: null };
      return { tiddler: held ? { fields: { title, ...held.fields }, hash: `sha256-${title.slice(-6)}-${held.rev}` } : null };
    }
    if (verb === "tiddler-put") {
      if (args["create"] === true && h.store.has(title)) return { decision: "exists" };
      const held = h.store.get(title) ?? { fields: {}, rev: 0 };
      if (args["base"] !== undefined && args["base"] !== `sha256-${title.slice(-6)}-${held.rev}`) return { decision: "conflict" };
      h.store.set(title, { fields: { ...held.fields, ...((args["fields"] ?? {}) as Record<string, string>), ...(typeof args["text"] === "string" ? { text: args["text"] } : {}) }, rev: held.rev + 1 });
      return { decision: "put" };
    }
    if (verb === "msg") {
      const stream = String(args["stream"]);
      const graph = [...h.store].map(([t, r]) => entryOf(t, r.fields)).filter((e): e is NonNullable<typeof e> => e !== null);
      const prev = headsOf(graph.filter((e) => e.stream === stream), graph, stream)[0] ?? null;
      const entry = `${streamRootOf(stream)}-${String(++h.msgs).padStart(8, "0")}-${String(args["slug"] ?? "msg")}`;
      const fields: Record<string, string> = { stream, note: String(args["note"]) };
      if (prev !== null) fields["prev"] = prev;
      const re = (args["re"] ?? []) as string[];
      if (re.length > 0) fields["re"] = stringifyList(re);
      for (const key of ["to", "about", "writer"]) if (typeof args[key] === "string") fields[key] = args[key] as string;
      Object.assign(fields, (args["launch"] ?? {}) as Record<string, string>);
      h.store.set(entry, { fields, rev: 1 });
      return { title: entry, stream, prev, decision: "put" };
    }
    if (verb === "wiki-filter") {
      // THE CLOSE'S READ runs the house operator itself over the stand-in stage (weave#/close).
      const u = /^\[lares\.unanswered\[([^\]]+)\],\[([^\]]+)\](?:,\[([^\]]+)\])?\]$/.exec(String(args["filter"]));
      if (u) {
        const records = new Map([...h.store].map(([t, r]) => [t, { fields: { title: t, ...r.fields } }]));
        const wiki = { each: (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title)), getTiddler: (title: string) => records.get(title) };
        const source = (f: (t: unknown, title: string) => void) => records.forEach((t, title) => f(t, title));
        return { titles: h.unanswered(source as never, { operand: u[1], operands: [u[1], u[2], ...(u[3] ? [u[3]] : [])] } as never, { wiki: wiki as never }) };
      }
      const m = /^\[prefix\[([^\]]+)\]/.exec(String(args["filter"]));
      return { titles: m ? [...h.store.keys()].filter((t) => t.startsWith(m[1]!)) : [] };
    }
    return {};
  };
  const ran = async (verb: string, args: Record<string, unknown>) => {
    if (h.hostShut) throw new Error(`LAR_ROOT names no house root (the host asked ${verb} itself)`);
    return { status: "done", requestId: "r", results: { summary: { ok: true, output: answer(verb, args) } } };
  };
  return { DaemonUnreachable: class extends Error {}, verbFailure: (err: unknown) => ({ code: "error", message: String(err) }), runVerb: ran, runVerbAsFace: ran };
});
vi.mock("../src/env.js", async (orig) => ({
  ...(await orig<typeof import("../src/env.js")>()),
  vesselDid: async () => "0x" + "ab".repeat(32),
}));

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cmdSpirit } from "../src/commands/spirit.js";
import { SEAT_CARD_ENV, agentOf, cardPathOf, cardText, findSeat, seatHere, seatNamed, readCard, seatMirrorOf, seatStamp, streamCardPathOf, wakeBundle, type SeatCard } from "../src/seat-card.js";
import { spiritOf } from "@lararium/mesh/spirit-stack";
import type { ParsedArgs } from "../src/parse-args.js";

const NOW = () => new Date("2026-12-02T12:00:00Z");
const HAND = () => ({ admit: "hand" }) as never;
const argv = (positional: string[], options: Record<string, string> = {}): ParsedArgs =>
  ({ command: "spirit", positional, options, flags: { json: true } } as unknown as ParsedArgs);

const baseCard = (b: string): SeatCard => ({
  pet: "ferry", work: "lar:///ha.ka.ba/memory/forge/ferry", body: "codex", model: "unreported", bench: b, branch: "spirit/ferry",
  stream: "ferry", holder: "ferry:writer", shrine: `${spiritOf("ferry")}@${"0".repeat(64)}`, depth: "1", current: "auto",
  bearing: "ferry.seated.carries", session: `lar://ferry@${b.split("/").pop()}/ferry.seated.carries`, gesture: "writer",
});

let scratch = "";
const bench = (name: string): string => { const dir = join(scratch, name); mkdirSync(dir, { recursive: true }); return dir; };
/** The bench seams: every bench reads clean on `main` unless a test names it dirty. */
const dirty = new Set<string>();
/** The forge launcher's stub: each ask lands here, and its answer reads `launchAnswer` (a pid, unless a test refuses). */
const asked: Array<Record<string, unknown>> = [];
let launchAnswer: { ok: true; pid: number | null } | { ok: false; code: string; message: string } = { ok: true, pid: 4242 };
const launch = async (ask: Record<string, unknown>) => { asked.push(ask); return launchAnswer; };
/** The forge's bench cut: each branch asked lands here; the bench reads as a forge path unless a test refuses. */
const cutAsked: string[] = [];
let cutAnswer: { ok: true } | { ok: false; code: string; message: string } = { ok: true };
const cutBench = async (branch: string) => { cutAsked.push(branch); return cutAnswer.ok ? { ok: true as const, bench: `/forge/benches/bench-${branch.slice(7)}` } : cutAnswer; };
const seatSeams = (extra: Record<string, unknown> = {}) => ({
  benchStatus: async (b: string) => (dirty.has(b) ? " M file\n" : ""),
  benchBranch: async () => "spirit/ferry",
  benches: async () => [bench("bench1"), bench("bench2")],
  provision: async () => {},
  seed: () => "SEED-BYTES",
  ...extra,
});

async function run(args: ParsedArgs, seat: Record<string, unknown> = seatSeams()): Promise<{ exit: number; printed: Record<string, unknown> }> {
  const chunks: string[] = [];
  const out = vi.spyOn(process.stdout, "write").mockImplementation(((c: unknown) => { chunks.push(String(c)); return true; }) as never);
  const log = vi.spyOn(console, "log").mockImplementation((...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); });
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const exit = await cmdSpirit(args, { now: NOW, hand: HAND, summoned: () => null, seat, launch } as never);
    return { exit, printed: JSON.parse(chunks.join("").trim().split("\n").at(-1)!) as Record<string, unknown> };
  } finally { out.mockRestore(); log.mockRestore(); err.mockRestore(); }
}
const data = (r: { printed: Record<string, unknown> }) => r.printed["data"] as Record<string, unknown>;
const error = (r: { printed: Record<string, unknown> }) => r.printed["error"] as { code: string; message: string };

beforeEach(() => { asked.length = 0; cutAsked.length = 0; cutAnswer = { ok: true }; launchAnswer = { ok: true, pid: 4242 }; h.store.clear(); h.msgs = 0; dirty.clear(); scratch = mkdtempSync(join(tmpdir(), "seat-")); });
afterEach(() => { rmSync(scratch, { recursive: true, force: true }); });

describe("the card", () => {
  const card = (b: string): SeatCard => ({
    pet: "ferry", work: "lar:///ha.ka.ba/memory/forge/ferry", body: "codex", model: "unreported", bench: b, branch: "spirit/ferry",
    stream: "ferry", holder: "ferry:writer", shrine: `${spiritOf("ferry")}@${"0".repeat(64)}`, depth: "1", current: "auto",
    bearing: "ferry.seated.carries", session: "lar://ferry@bench1/ferry.seated.carries", gesture: "writer",
  });
  test("reads back whole off its own bytes", () => {
    expect(readCard(cardText(card("/b")))).toEqual(card("/b"));
    expect(readCard("pet: x\n")).toBeNull();
  });
  test("RED: a card missing its bearing, session, gesture, depth or current reads as no card; nothing derives them on read", () => {
    for (const key of ["bearing", "session", "gesture", "depth", "current"]) {
      const text = cardText(card("/b")).split("\n").filter((line) => !line.startsWith(`${key}:`)).join("\n");
      expect(readCard(text), key).toBeNull();
    }
  });
  test("the walk climbs from a nested directory to the card bound to its bench, and stamps its work, holder and stream", () => {
    const b = bench("bench1");
    mkdirSync(join(b, ".lares")); writeFileSync(cardPathOf(b), cardText(card(b)));
    mkdirSync(join(b, "packages", "x"), { recursive: true });
    const found = findSeat(join(b, "packages", "x"));
    expect(found).toMatchObject({ kind: "seat", bench: b });
    expect(seatStamp(found, b)).toEqual({ work: "ferry", holder: "ferry:writer", stream: "ferry", mirror: seatMirrorOf("ferry", "ferry.seated.carries") });
  });
  test("a card bound to another bench seats nobody and says why; no card stamps as nobody and says so", () => {
    const b = bench("bench1");
    mkdirSync(join(b, ".lares")); writeFileSync(cardPathOf(b), cardText(card("/elsewhere")));
    const stray = seatStamp(findSeat(b), b);
    expect(stray).toMatchObject({ nobody: expect.stringContaining("another bench") });
    const none = seatStamp(findSeat(bench("bare")), "/x");
    expect(none).toMatchObject({ nobody: expect.stringContaining("stamps as nobody") });
  });
  test("THE ENV CARRIES THE SEAT: LARES_SEAT_CARD names the card and decides before the cwd walk, from any directory", () => {
    const b = bench("bench1");
    mkdirSync(join(b, ".lares")); writeFileSync(cardPathOf(b), cardText(card(b)));
    const elsewhere = bench("elsewhere");
    expect(SEAT_CARD_ENV).toBe("LARES_SEAT_CARD");
    const found = seatHere(elsewhere, { [SEAT_CARD_ENV]: cardPathOf(b) });
    expect(found).toMatchObject({ kind: "seat", bench: b });
    expect(seatStamp(found, elsewhere)).toEqual({ work: "ferry", holder: "ferry:writer", stream: "ferry", mirror: seatMirrorOf("ferry", "ferry.seated.carries") });
    // CONTROL: no env, or a blank one, walks the cwd as before.
    expect(seatHere(join(b, "x"), {})).toEqual(findSeat(join(b, "x")));
    expect(seatHere(elsewhere, { [SEAT_CARD_ENV]: "  " })).toBeNull();
  });
  test("the wake a Claude body reads carries the export that seats it: LARES_SEAT_CARD=<its card path>", () => {
    const b = bench("bench1");
    expect(wakeBundle(card(b), "SEED").text).toContain(`export ${SEAT_CARD_ENV}=${cardPathOf(b)}`);
  });
  test("the env wins over a card the cwd walk would find, and a named card that does not exist refuses loudly, never falling back", () => {
    const b = bench("bench1"); const other = bench("bench2");
    mkdirSync(join(b, ".lares")); writeFileSync(cardPathOf(b), cardText(card(b)));
    mkdirSync(join(other, ".lares")); writeFileSync(cardPathOf(other), cardText({ ...card(other), pet: "other", holder: "other:writer", stream: "other" }));
    expect(seatStamp(seatHere(other, { [SEAT_CARD_ENV]: cardPathOf(b) }), other)).toMatchObject({ holder: "ferry:writer" });
    expect(() => seatHere(other, { [SEAT_CARD_ENV]: join(scratch, "nowhere", ".lares", "seat") })).toThrow(/seat-card-absent.*LARES_SEAT_CARD/);
  });
});

describe("one cast seats a lane", () => {
  test("RED: seat pins the shrine and mints the seat, stream, card and mirror on the first clean bench, naming each skipped one", async () => {
    dirty.add(join(scratch, "bench1"));
    const r = await run(argv(["seat"], { work: "ferry", body: "codex" }));
    expect(r.exit).toBe(0);
    const d = data(r);
    const b = join(scratch, "bench2");
    expect(d["bench"]).toBe(b);
    expect(d["skipped"]).toEqual([{ bench: join(scratch, "bench1"), why: "tracked changes" }]);
    const card = readCard(readFileSync(cardPathOf(b), "utf8"))!;
    expect(card).toMatchObject({ pet: "ferry", body: "codex", bench: b, branch: "spirit/ferry", stream: "ferry", holder: "ferry:writer", work: "lar:///ha.ka.ba/memory/forge/ferry" });
    // The card pins the one pet shrine (the durable intent); no mandate record mints; the mirror carries the card.
    expect(card.shrine).toMatch(new RegExp(`^${spiritOf("ferry")}@[0-9a-f]{64}$`));
    expect([...h.store.keys()].some((k) => k.includes("/mandate/"))).toBe(false);
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields).toMatchObject({ session: `lar://ferry@bench2/ferry.seated.carries`, bench: b, status: "seated", shrine: card.shrine });
    expect(h.store.get(spiritOf("ferry"))?.fields["text"]).toContain("#/entry");
    // The stream forked: its first entry carries the pin and the launch (bench, body, depth, branch).
    const entry = [...h.store].find(([t]) => t.startsWith("lar:///ha.ka.ba/memory/stream/ferry-"))![1].fields;
    expect(entry).toMatchObject({ shrine: card.shrine, workdir: b, bench: b, body: "codex", branch: "spirit/ferry", "launch-cap": "codex-cli", depth: card.depth });
  });
  test("a seat keys on pet + bearing: a second seat of the same work takes another Ha on the next bench; the same Ha refuses by the seat that holds it", async () => {
    await run(argv(["seat"], { work: "ferry", body: "codex" }));
    const held = await run(argv(["seat"], { work: "ferry", body: "agent" }));
    expect(error(held).code).toBe("seat-bearing-held");
    expect(error(held).message).toContain("lar://ferry@bench1/ferry.seated.carries");
    expect(error(held).message).toContain("bearing=<ha.ka.ba>");
    const r = await run(argv(["seat"], { work: "ferry", body: "agent", bearing: "wake.second.carries" }));
    expect(r.exit).toBe(0);
    expect(data(r)["session"]).toBe("lar://ferry@bench2/wake.second.carries");
    expect(data(r)["bench"]).toBe(join(scratch, "bench2"));
    expect(data(r)["skipped"]).toEqual([{ bench: join(scratch, "bench1"), why: "holds seat lar://ferry@bench1/ferry.seated.carries" }]);
    expect(h.store.get(seatMirrorOf("ferry", "wake.second.carries"))?.fields).toMatchObject({ status: "seated", bearing: "wake.second.carries" });
    expect(data(r)).not.toHaveProperty("instance");
  });
  test("one bench holds one seat: a named bench already seated refuses by name, and mints nothing", async () => {
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    const before = h.store.size;
    const r = await run(argv(["seat"], { work: "other", body: "codex", bench: b }));
    expect(error(r).code).toBe("seat-standing");
    expect(error(r).message).toContain("lar://ferry@bench1/ferry.seated.carries");
    expect(h.store.size).toBe(before);
  });
  test("a standing shrine stays as it stands; an unknown body or a malformed slug refuses before anything lands", async () => {
    h.store.set(spiritOf("ferry"), { fields: { pet: "ferry", text: "OWN WORDS" }, rev: 1 });
    await run(argv(["seat"], { work: "ferry", body: "codex" }));
    expect(h.store.get(spiritOf("ferry"))?.fields["text"]).toBe("OWN WORDS");
    const size = h.store.size;
    expect((await run(argv(["seat"], { work: "ferry", body: "gpt" }))).exit).not.toBe(0);
    expect((await run(argv(["seat"], { work: "Ferry!", body: "codex" }))).exit).not.toBe(0);
    expect(h.store.size).toBe(size);
    expect(existsSync(cardPathOf(join(scratch, "bench2")))).toBe(false);
  });
});

describe("wake is one bundle", () => {
  const card = (body: SeatCard["body"]): SeatCard => ({
    pet: "ferry", work: "lar:///ha.ka.ba/memory/forge/ferry", body, model: "unreported", bench: "/b", branch: "spirit/ferry",
    stream: "ferry", holder: "ferry:writer", shrine: `${spiritOf("ferry")}@${"0".repeat(64)}`, depth: "1", current: "auto",
    bearing: "ferry.seated.carries", session: "lar://ferry@bench1/ferry.seated.carries", gesture: "writer",
  });
  test("RED: the wake text opens on the aim and the seat's own om, and closes on the exit's ah and hand-back", () => {
    const w = wakeBundle(card("agent"), "SEED");
    expect(w.text.split("\n")[0]).toMatch(/^<<~ set lares=`aim` from=`lar:\/\/ferry:writer@b\/ferry\.seated\.carries` to=`lar:\/\/\/ha\.ka\.ba\/memory\/forge\/ferry`/);
    expect(w.text).toContain(`lares spirit om ferry shrine=${spiritOf("ferry")}@${"0".repeat(64)} bearing=ferry.seated.carries`);
    expect(w.text).toContain("lares get title=lar:///ha.ka.ba/memory/forge/ferry form=text");
    expect(w.text).toContain("lares spirit ah ferry slot='#/entry' add=");
    expect(w.text).toContain("lares spirit handback file=-");
  });
  test("RED: the wake hears its stream by its comms via TiddlyWiki from its own cursor, never a fixed tail (weave#/hearing)", () => {
    const w = wakeBundle(card("agent"), "SEED");
    expect(w.text).toContain("comms via TiddlyWiki: hear your stream from your own cursor");
    // The stream names the Spirit (its pet); the seat's own cursor rides as the operand.
    expect(w.text).toContain("lares get filter='[lares.heard[ferry],[lar:///ha.ka.ba/memory/seat/ferry/ferry]]'");
    expect(w.text).toContain("lares get filter='[lares.unanswered[ferry],[lar:///ha.ka.ba/memory/seat/ferry/ferry]]'");
    expect(w.text).not.toMatch(/ferry#\d/);
    expect(w.text).not.toMatch(/limit\[\d+\]/);
  });
  test("each body carries the seed whole its own way: Codex instructions, claude -p's appended system prompt, the Agent prompt verbatim", () => {
    const codex = wakeBundle(card("codex"), "SEED");
    expect(codex.argv).toEqual(["exec", "-c", `instructions=${JSON.stringify("SEED")}`, "-c", 'approval_policy="never"', "--skip-git-repo-check", "-s", "danger-full-access", "-C", "/b", codex.text]);
    const claude = wakeBundle(card("claude-cli"), "SEED");
    expect(claude.argv).toEqual(["--append-system-prompt", "SEED", "-p", claude.text]);
    const agent = wakeBundle(card("agent"), "SEED");
    expect(agent.argv).toBeNull();
    expect(agent.prompt).toBe(`SEED\n\n${agent.text}`);
    expect(codex.prompt).toBe(codex.text);
  });
  test("the seat cast answers the bundle for its body, the seed read whole", async () => {
    const r = await run(argv(["seat"], { work: "ferry", body: "claude-cli", bench: bench("bench1") }));
    const wake = data(r)["wake"] as { argv: string[]; text: string };
    expect(wake.argv.slice(0, 2)).toEqual(["--append-system-prompt", "SEED-BYTES"]);
    expect(wake.text).toContain("bearing=ferry.seated.carries");
  });
});

describe("the exit files the hand-back", () => {
  /** A shrine standing as a card (its fields its slots), so the hand-back's ah lands on its `instances` field. */
  const shrine = () => h.store.set(spiritOf("ferry"), { fields: { pet: "ferry", instances: "" }, rev: 1 });
  test("RED: a hand-back from inside the bench lands the report, speaks ah on the shrine strand-marked as the exit, and revokes the card", async () => {
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    const r = await run(argv(["handback"], { text: "Landed the seat card; lesson: the place carries the stamp." }), seatSeams({ cwd: () => join(b, "packages") }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(data(r)).toMatchObject({ pet: "ferry", bearing: "ferry.seated.carries", seat: { revoked: true, strand: "exit", hum: "owed" } });
    expect(existsSync(cardPathOf(b))).toBe(false);
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields).toMatchObject({ status: "revoked", hum: "owed" });
    const line = h.store.get(spiritOf("ferry"))!.fields["instances"]!;
    expect(line).toContain("lar://ferry@bench1/ferry.seated.carries");
    expect(line).not.toMatch(/ferry#\d/);
    expect(line).toContain("strand/exit");
    expect(line).toContain("body/codex");
  });
  test("a relayed hand-back (the summoner names bench=) marks its strand as the pipe", async () => {
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "agent", bench: b }));
    const r = await run(argv(["handback"], { text: "the arm's last report", bench: b }), seatSeams({ cwd: () => scratch }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(h.store.get(spiritOf("ferry"))!.fields["instances"]).toContain("strand/pipe");
    expect(existsSync(cardPathOf(b))).toBe(false);
  });
  test("a hand-back naming no one, outside any bench, refuses and says no seat stands", async () => {
    const r = await run(argv(["handback"], { text: "x" }), seatSeams({ cwd: () => scratch }));
    expect(r.exit).not.toBe(0);
    expect(error(r).message).toContain("no seat card");
  });
});

describe("ah close=true closes the reach (the weave: nothing hands back)", () => {
  const shrine = () => h.store.set(spiritOf("ferry"), { fields: { pet: "ferry", instances: "" }, rev: 1 });
  test("RED: the last ah speaks its closing beat on the shrine, strand-marked, and revokes the card; no hand-back record lands", async () => {
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    const before = [...h.store.keys()].filter((t) => t.includes("handback") || t.includes("residue")).length;
    const r = await run({ ...argv(["ah"], { text: "Landed move 3; lesson: the close rides the weave." }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => join(b, "packages") }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(data(r)).toMatchObject({ session: "lar://ferry@bench1/ferry.seated.carries", closed: true, seat: { revoked: true, strand: "exit" } });
    expect(existsSync(cardPathOf(b))).toBe(false);
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields).toMatchObject({ status: "revoked" });
    const line = h.store.get(spiritOf("ferry"))!.fields["instances"]!;
    expect(line).toContain("lar://ferry@bench1/ferry.seated.carries");
    expect(line).toContain("the close rides the weave");
    expect([...h.store.keys()].filter((t) => t.includes("handback") || t.includes("residue")).length).toBe(before);
  });
  test("RED: a close refuses while a partner's finding since the closer's cursor stands unanswered, naming the finding and the cure; an answer frees it", async () => {
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    const finding = "lar:///ha.ka.ba/memory/stream/ferry-0f0f0f0f-finding-the-test-never-runs";
    const entries = [...h.store.keys()].filter((t) => t.startsWith("lar:///ha.ka.ba/memory/stream/ferry-"));
    h.store.set(finding, { fields: { stream: "ferry",writer: "ferry:reader", note: "finding: the test never runs", ...(entries.length ? { prev: entries.at(-1)! } : {}) }, rev: 1 });
    const refused = await run({ ...argv(["ah"], { text: "Landed; closing." }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b }));
    expect(refused.exit).not.toBe(0);
    expect(error(refused).code).toBe("close-unanswered");
    expect(error(refused).message).toContain(finding);
    expect(error(refused).message).toContain("the test never runs");
    expect(error(refused).message).toContain(`lares msg stream=ferry re='${finding}'`);
    expect(existsSync(cardPathOf(b))).toBe(true);
    // The closer's answer names it in re; the close then lands.
    const answer = "lar:///ha.ka.ba/memory/stream/ferry-1a1a1a1a-answer";
    h.store.set(answer, { fields: { stream: "ferry",writer: "ferry:writer", note: "answer: the test runs now", re: finding, prev: finding }, rev: 1 });
    const closed = await run({ ...argv(["ah"], { text: "Landed; closing." }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b }));
    expect(closed.exit, JSON.stringify(closed.printed)).toBe(0);
    expect(existsSync(cardPathOf(b))).toBe(false);
  });
  test("RED: two streams on one card: the first close ends its own stream, keeps the card and names the stream still open; the last close revokes", async () => {
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    await run(argv(["seat"], { work: "ferry", current: "codex/gpt-6.1-luna", gesture: "reader", bench: b }));
    const first = await run({ ...argv(["ah", "ferry:reader"], { text: "Read the diff; two findings landed." }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b }));
    expect(first.exit, JSON.stringify(first.printed)).toBe(0);
    expect(data(first)).toMatchObject({ session: "lar://ferry@bench1/ferry.seated.carries", holder: "ferry:reader", closed: true, seat: { revoked: false, open: ["ferry:writer"] } });
    expect(existsSync(cardPathOf(b))).toBe(true);
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields).toMatchObject({ status: "seated" });
    expect(String(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))!.fields["closed"])).toMatch(/ ferry:reader closed$/);
    expect(h.store.get(spiritOf("ferry"))!.fields["instances"]).toContain("ferry:reader");
    const last = await run({ ...argv(["ah"], { text: "Landed; closing the seat." }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b }));
    expect(last.exit, JSON.stringify(last.printed)).toBe(0);
    expect(data(last)).toMatchObject({ holder: "ferry:writer", closed: true, seat: { revoked: true, strand: "exit" } });
    expect(existsSync(cardPathOf(b))).toBe(false);
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields).toMatchObject({ status: "revoked" });
  });
  test("RED: a reader's own finding never binds its close; the writer owes it, even past a beat that moved the shared cursor", async () => {
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    await run(argv(["seat"], { work: "ferry", current: "codex/gpt-6.1-luna", gesture: "reader", bench: b }));
    const finding = "lar:///ha.ka.ba/memory/stream/ferry-0e0e0e0e-finding-the-revoke-runs-bare";
    const beat = "lar:///ha.ka.ba/memory/stream/ferry-0d0d0d0d-beat-unrelated";
    h.store.set(finding, { fields: { stream: "ferry",writer: "ferry:reader", note: "finding: the revoke runs bare" }, rev: 1 });
    h.store.set(beat, { fields: { stream: "ferry",writer: "ferry:writer", note: "beat: unrelated", prev: finding }, rev: 1 });
    h.store.set(seatMirrorOf("ferry", "ferry.seated.carries"), { fields: { ...h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))!.fields, heard: beat }, rev: 9 });
    const reader = await run({ ...argv(["ah", "ferry:reader"], { text: "read whole" }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b }));
    expect(reader.exit, JSON.stringify(reader.printed)).toBe(0);
    const writer = await run({ ...argv(["ah"], { text: "landed" }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b }));
    expect(error(writer).code).toBe("close-unanswered");
    expect(error(writer).message).toContain(finding);
    expect(existsSync(cardPathOf(b))).toBe(true);
  });
  test("RED: a joined reader's launch writes its stream card beside the seat card, its grant slot naming the reader, and LARES_SEAT_CARD names it", async () => {
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    const joined = await run(argv(["seat"], { work: "ferry", current: "codex/gpt-6.1-luna", gesture: "reader", bench: b }));
    expect(joined.exit, JSON.stringify(joined.printed)).toBe(0);
    const at = join(b, ".lares", "seat.reader");
    expect(streamCardPathOf(readCard(readFileSync(cardPathOf(b), "utf8"))!, "reader")).toBe(at);
    const stream = readCard(readFileSync(at, "utf8"))!;
    expect(stream).toMatchObject({ gesture: "reader", holder: "ferry:reader", stream: "ferry", bench: b });
    expect(agentOf(stream)).toBe(`lar://ferry:reader@bench1/ferry.seated.carries`);
    expect(asked.at(-1)).toMatchObject({ seatCard: at });
    expect((data(joined)["wake"] as { text: string }).text).toContain(`export ${SEAT_CARD_ENV}=${at}`);
    expect(seatStamp(seatHere(scratch, { [SEAT_CARD_ENV]: at }), scratch)).toMatchObject({ holder: "ferry:reader" });
    // The seat card itself keeps the writer's stream.
    expect(readCard(readFileSync(cardPathOf(b), "utf8"))).toMatchObject({ gesture: "writer", holder: "ferry:writer" });
  });
  test("RED: the writer closing first leaves the reader's stream open; the reader's body, seated by its stream card, closes last and both cards leave", async () => {
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    await run(argv(["seat"], { work: "ferry", current: "codex/gpt-6.1-luna", gesture: "reader", bench: b }));
    const first = await run({ ...argv(["ah"], { text: "Landed; the reader still reads." }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b, env: {} }));
    expect(data(first)).toMatchObject({ holder: "ferry:writer", seat: { revoked: false, open: ["ferry:reader"] } });
    expect(existsSync(cardPathOf(b))).toBe(true);
    // A second close of the same stream finds it closed already and refuses, the card standing.
    const again = await run({ ...argv(["ah"], { text: "again" }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b, env: {} }));
    expect(error(again).code).toBe("close-closed");
    expect(existsSync(cardPathOf(b))).toBe(true);
    const at = join(b, ".lares", "seat.reader");
    const last = await run({ ...argv(["ah"], { text: "Read it whole." }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => scratch, env: { [SEAT_CARD_ENV]: at } }));
    expect(last.exit, JSON.stringify(last.printed)).toBe(0);
    expect(data(last)).toMatchObject({ holder: "ferry:reader", seat: { revoked: true } });
    expect(existsSync(cardPathOf(b))).toBe(false);
    expect(existsSync(at)).toBe(false);
  });
  test("RED: no env names a gesture: LARES_SEAT_GESTURE reads as nothing, and the seat card's own stream closes", async () => {
    expect(Object.keys(await import("../src/seat-card.js"))).not.toContain("SEAT_GESTURE_ENV");
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    await run(argv(["seat"], { work: "ferry", current: "codex/gpt-6.1-luna", gesture: "reader", bench: b }));
    const r = await run({ ...argv(["ah"], { text: "Landed." }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b, env: { LARES_SEAT_GESTURE: "reader" } }));
    expect(data(r)).toMatchObject({ holder: "ferry:writer", seat: { revoked: false, open: ["ferry:reader"] } });
  });
  test("RED: a reader started by hand (current=hand) launches nothing, writes its current line and its stream card, so it holds the seat open", async () => {
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    const before = asked.length;
    const hand = await run(argv(["seat"], { work: "ferry", current: "hand", gesture: "reader", bench: b }));
    expect(hand.exit, JSON.stringify(hand.printed)).toBe(0);
    expect(asked.length).toBe(before);
    expect(String(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))!.fields["currents"])).toMatch(/ reader hand started\b/);
    const at = join(b, ".lares", "seat.reader");
    expect(readCard(readFileSync(at, "utf8"))).toMatchObject({ gesture: "reader", holder: "ferry:reader" });
    expect((data(hand)["wake"] as { text: string }).text).toContain(`export ${SEAT_CARD_ENV}=${at}`);
    const writer = await run({ ...argv(["ah"], { text: "Landed." }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b, env: {} }));
    expect(data(writer)).toMatchObject({ holder: "ferry:writer", seat: { revoked: false, open: ["ferry:reader"] } });
  });
  test("a close outside any bench refuses and says no seat stands; a close with no beat refuses before the card leaves", async () => {
    const out = await run({ ...argv(["ah"], { text: "x" }), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => scratch }));
    expect(out.exit).not.toBe(0);
    expect(error(out).message).toContain("no seat card");
    shrine();
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    const bare = await run({ ...argv(["ah"]), flags: { json: true, close: true } } as never, seatSeams({ cwd: () => b }));
    expect(bare.exit).not.toBe(0);
    expect(existsSync(cardPathOf(b))).toBe(true);
  });
});

/** The vessel stand-in the host-bridge suites share: the forwarded argv runs through the same door in this process, as the vessel's CLI runs it; the line binds at the vessel, which this stand-in seats none of. */
const vesselBridge = async (argvLine: readonly string[]): Promise<{ code: number; out: string }> => {
  const chunks: string[] = [];
  const write = process.stdout.write, log = console.log, err = console.error;
  process.stdout.write = ((c: unknown) => { chunks.push(String(c)); return true; }) as never;
  console.log = (...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); };
  console.error = () => {};
  try {
    const { parseArgs } = await import("../src/parse-args.js");
    const code = await cmdSpirit(parseArgs(argvLine), { now: NOW, hand: HAND, summoned: () => null, seat: {}, launch } as never);
    return { code, out: chunks.join("") };
  } finally { process.stdout.write = write; console.log = log; console.error = err; }
};

describe("the seat stands on the host, the house in the vessel (host bridge)", () => {
  /**
   * THE VESSEL STAND-IN: the bridge seam runs the forwarded argv through the same door in this process, as the vessel's CLI would,
   * with no bridge seam of its own (the vessel never reads a host path). Output is taken by hand-swapped writers so the outer capture stays.
   */
  const forwarded: string[][] = [];
  const vessel = async (argvLine: readonly string[]): Promise<{ code: number; out: string }> => {
    forwarded.push([...argvLine]);
    const shut = h.hostShut;
    h.hostShut = false;
    try { return await vesselSpan(argvLine); } finally { h.hostShut = shut; }
  };
  const vesselSpan = async (argvLine: readonly string[]): Promise<{ code: number; out: string }> => {
    const chunks: string[] = [];
    const write = process.stdout.write, log = console.log, err = console.error;
    process.stdout.write = ((c: unknown) => { chunks.push(String(c)); return true; }) as never;
    console.log = (...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); };
    console.error = () => {};
    try {
      const { parseArgs } = await import("../src/parse-args.js");
      const code = await cmdSpirit(parseArgs(argvLine), { now: NOW, hand: HAND, summoned: () => null, seat: { cutBench }, launch } as never);
      return { code, out: chunks.join("") };
    } finally { process.stdout.write = write; console.log = log; console.error = err; }
  };
  const hostSeams = (extra: Record<string, unknown> = {}) => seatSeams({ bridge: vessel, ...extra });
  beforeEach(() => { forwarded.length = 0; });

  test("RED: a cast naming a host bench path lands the card in that bench, and the vessel half never wrote it", async () => {
    const b = bench("bench17");
    const r = await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }), hostSeams());
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(existsSync(cardPathOf(b))).toBe(true);
    expect(readCard(readFileSync(cardPathOf(b), "utf8"))).toMatchObject({ pet: "ferry", bench: b, branch: "spirit/ferry", body: "codex" });
    expect(data(r)).toMatchObject({ pet: "ferry", bench: b });
    expect((data(r)["wake"] as { argv: string[] }).argv).toContain(`instructions=${JSON.stringify("SEED-BYTES")}`);
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields).toMatchObject({ bench: b, status: "seated" });
    expect(forwarded).toHaveLength(2);
    expect(forwarded[0]!.some((t) => t.startsWith("bridged="))).toBe(true);
  });
  test("a host bench that stands dirty or seated refuses by name on the host, before anything forwards", async () => {
    const b = bench("bench17");
    dirty.add(b);
    expect(error(await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }), hostSeams())).code).toBe("seat-bench-dirty");
    dirty.clear();
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }), hostSeams());
    forwarded.length = 0;
    expect(error(await run(argv(["seat"], { work: "other", body: "codex", bench: b }), hostSeams())).code).toBe("seat-standing");
    expect(forwarded).toHaveLength(0);
  });
  test("no bench named: the host selection seam picks, naming each skipped bench", async () => {
    dirty.add(join(scratch, "bench1"));
    const r = await run(argv(["seat"], { work: "ferry", body: "agent" }), hostSeams());
    expect(data(r)["bench"]).toBe(join(scratch, "bench2"));
    expect(data(r)["skipped"]).toEqual([{ bench: join(scratch, "bench1"), why: "tracked changes" }]);
    expect(existsSync(cardPathOf(join(scratch, "bench2")))).toBe(true);
  });
  test("RED: the hand-back reads the card on the host, forwards the seat, and the host revokes the card after the vessel answers", async () => {
    h.store.set(spiritOf("ferry"), { fields: { pet: "ferry", instances: "" }, rev: 1 });
    const b = bench("bench17");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }), hostSeams());
    forwarded.length = 0;
    const r = await run(argv(["handback"], { text: "host report" }), hostSeams({ cwd: () => join(b, "pkg") }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(existsSync(cardPathOf(b))).toBe(false);
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields).toMatchObject({ status: "revoked", strand: "exit" });
    expect(h.store.get(spiritOf("ferry"))!.fields["instances"]).toContain("strand/exit");
  });
  test("RED: ah close=true on the host reads the bench's card, forwards it with the beat as words, and the host revokes the card after the vessel answers", async () => {
    h.store.set(spiritOf("ferry"), { fields: { pet: "ferry", instances: "" }, rev: 1 });
    const b = bench("bench17");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }), hostSeams());
    forwarded.length = 0;
    const beatFile = join(scratch, "beat.txt");
    writeFileSync(beatFile, "closed from the host bench\n");
    const r = await run({ ...argv(["ah"], { file: beatFile }), flags: { json: true, close: true } } as never, hostSeams({ cwd: () => join(b, "pkg") }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(forwarded).toHaveLength(1);
    expect(forwarded[0]!.some((t) => t.startsWith("bridged="))).toBe(true);
    expect(forwarded[0]!.some((t) => t.startsWith("file="))).toBe(false);
    expect(existsSync(cardPathOf(b))).toBe(false);
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields).toMatchObject({ status: "revoked", strand: "exit" });
    expect(h.store.get(spiritOf("ferry"))!.fields["instances"]).toContain("closed from the host bench");
  });
  test("RED: across the bridge, the first of two streams closes and the host keeps the card; the last close revokes it", async () => {
    h.store.set(spiritOf("ferry"), { fields: { pet: "ferry", instances: "" }, rev: 1 });
    const b = bench("bench17");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }), hostSeams());
    await run(argv(["seat"], { work: "ferry", current: "codex/gpt-6.1-luna", gesture: "reader", bench: b }), hostSeams());
    const first = await run({ ...argv(["ah", "ferry:reader"], { text: "read whole" }), flags: { json: true, close: true } } as never, hostSeams({ cwd: () => b }));
    expect(first.exit, JSON.stringify(first.printed)).toBe(0);
    expect(data(first)).toMatchObject({ holder: "ferry:reader", seat: { revoked: false, open: ["ferry:writer"] } });
    expect(existsSync(cardPathOf(b))).toBe(true);
    const last = await run({ ...argv(["ah"], { text: "landed" }), flags: { json: true, close: true } } as never, hostSeams({ cwd: () => b }));
    expect(last.exit, JSON.stringify(last.printed)).toBe(0);
    expect(data(last)).toMatchObject({ holder: "ferry:writer", seat: { revoked: true } });
    expect(existsSync(cardPathOf(b))).toBe(false);
  });
  test("RED: a host close asks no door itself (no house root stands there): the vessel answers through the bridge, an unanswered finding refuses there and the card stays", async () => {
    h.store.set(spiritOf("ferry"), { fields: { pet: "ferry", instances: "" }, rev: 1 });
    const b = bench("bench17");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }), hostSeams());
    const finding = "lar:///ha.ka.ba/memory/stream/ferry-0f0f0f0f-finding-host-side";
    h.store.set(finding, { fields: { stream: "ferry",writer: "ferry:reader", note: "finding: the host asks the door" }, rev: 1 });
    forwarded.length = 0;
    h.hostShut = true;
    try {
      const refused = await run({ ...argv(["ah"], { text: "landed" }), flags: { json: true, close: true } } as never, hostSeams({ cwd: () => b }));
      expect(refused.exit).not.toBe(0);
      expect(error(refused).code).toBe("close-unanswered");
      expect(forwarded).toHaveLength(1);
      expect(existsSync(cardPathOf(b))).toBe(true);
      h.store.set("lar:///ha.ka.ba/memory/stream/ferry-1a1a1a1a-answer", { fields: { stream: "ferry",writer: "ferry:writer", note: "answer: it rides the bridge", re: finding, prev: finding }, rev: 1 });
      const closed = await run({ ...argv(["ah"], { text: "landed" }), flags: { json: true, close: true } } as never, hostSeams({ cwd: () => b }));
      expect(closed.exit, JSON.stringify(closed.printed)).toBe(0);
      expect(data(closed)).toMatchObject({ holder: "ferry:writer", seat: { revoked: true } });
      expect(existsSync(cardPathOf(b))).toBe(false);
    } finally { h.hostShut = false; }
  });
  test("a close the vessel refuses leaves the card standing; a host bench with no card refuses before anything forwards", async () => {
    const b = bench("bench17");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }), hostSeams());
    forwarded.length = 0;
    const refusing = async () => ({ code: 4, out: `${JSON.stringify({ ok: false, error: { code: "close-refused", message: "refused" } })}\n` });
    const r = await run({ ...argv(["ah"], { text: "x" }), flags: { json: true, close: true } } as never, hostSeams({ cwd: () => b, bridge: refusing }));
    expect(r.exit).not.toBe(0);
    expect(existsSync(cardPathOf(b))).toBe(true);
    const bare = await run({ ...argv(["ah"], { text: "x" }), flags: { json: true, close: true } } as never, hostSeams({ cwd: () => scratch }));
    expect(bare.exit).not.toBe(0);
    expect(forwarded).toHaveLength(0);
  });
  test("a hand-back the vessel refuses leaves the card standing", async () => {
    const b = bench("bench17");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }), hostSeams());
    const refusing = async () => ({ code: 4, out: `${JSON.stringify({ ok: false, error: { code: "handback-unknown", message: "refused" } })}\n` });
    const r = await run(argv(["handback"], { text: "x" }), hostSeams({ cwd: () => b, bridge: refusing }));
    expect(r.exit).not.toBe(0);
    expect(existsSync(cardPathOf(b))).toBe(true);
  });
});

describe("the card seats at a place: the forge cuts the bench, the rest seat with no worktree", () => {
  const forged: string[] = [];
  const vessel = async (argvLine: readonly string[]): Promise<{ code: number; out: string }> => {
    const chunks: string[] = [];
    const write = process.stdout.write, log = console.log, err = console.error;
    process.stdout.write = ((c: unknown) => { chunks.push(String(c)); return true; }) as never;
    console.log = (...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); };
    console.error = () => {};
    try {
      const { parseArgs } = await import("../src/parse-args.js");
      forged.push(argvLine.join(" "));
      const code = await cmdSpirit(parseArgs(argvLine), { now: NOW, hand: HAND, summoned: () => null, seat: { cutBench }, launch } as never);
      return { code, out: chunks.join("") };
    } finally { process.stdout.write = write; console.log = log; console.error = err; }
  };
  /** The forge's `/forge/benches/<x>` stands under this scratch dir on the host, as the compose bind makes `$LARES_HOUSE/forge/benches/<x>`. */
  const hostPath = (p: string): string => { const dir = join(scratch, "house-forge", p.slice("/forge/benches/".length)); mkdirSync(dir, { recursive: true }); return dir; };
  const seams = (extra: Record<string, unknown> = {}) => seatSeams({ bridge: vessel, benches: async () => [], hostPath, ...extra });
  beforeEach(() => { forged.length = 0; });

  test("RED: a summon with no host bench asks the forge to cut spirit/<work>, seats the card there, launches the current in the forge's bench and records the receipt on the mirror", async () => {
    const r = await run(argv(["seat"], { work: "ferry", current: "claude/sonnet", gesture: "writer" }), seams());
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(cutAsked).toEqual(["spirit/ferry"]);
    const at = hostPath("/forge/benches/bench-ferry");
    expect(readCard(readFileSync(cardPathOf(at), "utf8"))).toMatchObject({ pet: "ferry", bench: "/forge/benches/bench-ferry", branch: "spirit/ferry", current: "claude/sonnet" });
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ cap: "claude-cli", model: "sonnet", cwd: "/forge/benches/bench-ferry" });
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields).toMatchObject({ status: "seated", bench: "/forge/benches/bench-ferry", launch: "started" });
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields["currents"]).toContain("claude/sonnet started pid=4242");
  });
  test("place=bench:<name> asks the forge even where a host bench stands, and cuts spirit/<name>", async () => {
    const r = await run(argv(["seat"], { work: "ferry", current: "codex/gpt-6.1-terra", place: "bench:wake-two" }), seams({ benches: async () => [bench("bench1")] }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(cutAsked).toEqual(["spirit/wake-two"]);
    expect(existsSync(cardPathOf(bench("bench1")))).toBe(false);
    expect(asked[0]).toMatchObject({ cap: "codex-cli", cwd: "/forge/benches/bench-wake-two" });
  });
  test("a bench the forge refuses to cut seats nothing and names the forge's own words", async () => {
    cutAnswer = { ok: false, code: "launch-bench-refused", message: "launch-bench-refused: bench-branch-held; no bench was cut." };
    const r = await run(argv(["seat"], { work: "ferry", current: "claude/sonnet" }), seams());
    expect(r.exit).not.toBe(0);
    expect(error(r).message).toContain("bench-branch-held");
    expect(asked).toHaveLength(0);
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))).toBeUndefined();
  });
  test("RED: herm, hearth, lanai and shrine:<pet> seat with no worktree: no forge cut, no card file, the current launches in the forge's home", async () => {
    for (const [work, place] of [["m1", "herm"], ["m2", "hearth"], ["m3", "lanai"], ["m4", "shrine:ferry"]] as const) {
      const r = await run(argv(["seat"], { work, current: "claude/sonnet", place }), seams());
      expect(r.exit, JSON.stringify(r.printed)).toBe(0);
      expect(asked.at(-1)).toMatchObject({ cwd: "/home/forge" });
      const fields = h.store.get(seatMirrorOf(work, `${work}.seated.carries`))!.fields;
      expect(fields["bench"]).toBe(place === "shrine:ferry" ? "/place/shrine-ferry" : `/place/${place}`);
      expect(fields["launch"]).toBe("started");
    }
    expect(cutAsked).toHaveLength(0);
    expect(existsSync(join(scratch, "house-forge"))).toBe(false);
  });
  test("RED: a reader or surveyor at place=lanai launches doors-only with its card text and card path; a writer, or another place, launches as before", async () => {
    for (const gesture of ["reader", "surveyor"]) {
      const work = `l-${gesture}`;
      const r = await run(argv(["seat"], { work, current: "claude/haiku", place: "lanai", gesture }), seams());
      expect(r.exit, JSON.stringify(r.printed)).toBe(0);
      const ask = asked.at(-1)!;
      // One dir per pet and Ha term (the default bearing's Ha reads the pet), never a counter.
      const at = `/home/forge/.lares-places/${work}-${work}/.lares/seat`;
      expect(ask).toMatchObject({ doorsOnly: true, seatCard: at, cwd: "/home/forge" });
      const card = readCard(Buffer.from(String(ask["seatCardText"]), "base64url").toString("utf8"))!;
      expect(card.pet).toBe(work);
      expect(card.bench).toBe(`/home/forge/.lares-places/${work}-${work}`);
      // The lanai card names its own stream, and the mirror's current line holds that stream open.
      expect(card).toMatchObject({ gesture, holder: `${work}:${gesture}` });
      expect(String(h.store.get(seatMirrorOf(work, `${work}.seated.carries`))!.fields["currents"])).toMatch(new RegExp(` ${gesture} claude/haiku started\\b`));
      expect(findSeat(card.bench, { read: (p) => (p === at ? Buffer.from(String(ask["seatCardText"]), "base64url").toString("utf8") : null) })).toMatchObject({ kind: "seat" });
    }
    await run(argv(["seat"], { work: "w1", current: "claude/haiku", place: "lanai", gesture: "writer" }), seams());
    expect(asked.at(-1)).not.toHaveProperty("doorsOnly");
    await run(argv(["seat"], { work: "h1", current: "claude/haiku", place: "hearth", gesture: "reader" }), seams());
    expect(asked.at(-1)).not.toHaveProperty("doorsOnly");
  });
  test("a place outside the ruling, or place= beside bench=, refuses before anything mints", async () => {
    for (const place of ["attic", "bench:", "bench:Up", "shrine:", "shrine:UP"]) expect((await run(argv(["seat"], { work: "ferry", current: "claude/sonnet", place }), seams())).exit).not.toBe(0);
    expect((await run(argv(["seat"], { work: "ferry", current: "claude/sonnet", place: "herm", bench: bench("b") }), seams())).exit).not.toBe(0);
    expect(h.store.size).toBe(0);
  });
  test("the host path of a forge bench follows LARES_HOUSE; none named refuses with its cure", async () => {
    const { hostBenchOf } = await import("../src/commands/spirit-seat.js");
    expect(hostBenchOf("/forge/benches/b1", { LARES_HOUSE: "/home/x/house" })).toBe("/home/x/house/forge/benches/b1");
    expect(() => hostBenchOf("/forge/benches/b1", {})).toThrow(/LARES_HOUSE/);
    expect(hostBenchOf("/somewhere/else", {})).toBe("/somewhere/else");
  });
  test("RED: the host path of a forge bench reads LARES_HOUSE from the surface env file the shim reads, where the shell names none", async () => {
    const { hostBenchOf } = await import("../src/commands/spirit-seat.js");
    expect(hostBenchOf("/forge/benches/b1", {}, "# the house\nLARES_HOUSE=/home/y/house\n")).toBe("/home/y/house/forge/benches/b1");
    expect(hostBenchOf("/forge/benches/b1", { LARES_HOUSE: "/home/x/house" }, "LARES_HOUSE=/home/y/house\n")).toBe("/home/x/house/forge/benches/b1");
  });
  test("RED: a forge cast with no house named refuses before the forge cuts or anything mints", async () => {
    const home = process.env["HOME"], house = process.env["LARES_HOUSE"];
    process.env["HOME"] = join(scratch, "no-home"); delete process.env["LARES_HOUSE"];
    try {
      const r = await run(argv(["seat"], { work: "ferry", current: "codex/gpt-6.1-terra", place: "bench:wake-two" }), seatSeams({ bridge: vessel, benches: async () => [] }));
      expect(r.exit).not.toBe(0);
      expect(error(r).message).toContain("LARES_HOUSE");
      expect(cutAsked).toEqual([]);
      expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))).toBeUndefined();
    } finally {
      if (home === undefined) delete process.env["HOME"]; else process.env["HOME"] = home;
      if (house !== undefined) process.env["LARES_HOUSE"] = house;
    }
  });
});

describe("an arm admits several agents: depth and current", () => {
  test("RED: depth= and current= ride the cast onto the card and its mirror; body= alone stays a working call with depth 1 and current auto", async () => {
    const plain = await run(argv(["seat"], { work: "ferry", body: "codex", bench: bench("bench1") }));
    expect(plain.exit).toBe(0);
    expect(readCard(readFileSync(cardPathOf(bench("bench1")), "utf8"))).toMatchObject({ body: "codex", depth: "1", current: "auto" });
    const deep = await run(argv(["seat"], { work: "weir", body: "agent", depth: "3", current: "claude/opus", bench: bench("bench2") }));
    expect(deep.exit).toBe(0);
    expect(readCard(readFileSync(cardPathOf(bench("bench2")), "utf8"))).toMatchObject({ body: "agent", depth: "3", current: "claude/opus" });
    expect(h.store.get(seatMirrorOf("weir", "weir.seated.carries"))?.fields).toMatchObject({ depth: "3", current: "claude/opus" });
  });
  test("RED: the card and its mirror name the body's model: model= for an agent body, current= for a forge body, unreported where none stands", async () => {
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: bench("bench1") }));
    expect(readCard(readFileSync(cardPathOf(bench("bench1")), "utf8"))).toMatchObject({ model: "unreported" });
    await run(argv(["seat"], { work: "weir", body: "agent", model: "claude/opus-4", bench: bench("bench2") }));
    expect(readCard(readFileSync(cardPathOf(bench("bench2")), "utf8"))).toMatchObject({ model: "claude/opus-4" });
    expect(h.store.get(seatMirrorOf("weir", "weir.seated.carries"))?.fields).toMatchObject({ model: "claude/opus-4" });
    await run(argv(["seat"], { work: "reed", current: "codex/gpt-5", bench: bench("bench3") }));
    expect(h.store.get(seatMirrorOf("reed", "reed.seated.carries"))?.fields).toMatchObject({ model: "codex/gpt-5" });
  });
  test("RED: current= alone names the body by its family; a lone body-less cast refuses", async () => {
    const r = await run(argv(["seat"], { work: "ferry", current: "codex/gpt-5", bench: bench("bench1") }));
    expect(r.exit).toBe(0);
    expect(data(r)).toMatchObject({ body: "codex", current: "codex/gpt-5" });
    expect((await run(argv(["seat"], { work: "ferry", bench: bench("bench2") }))).exit).not.toBe(0);
  });
  test("RED: depth= must be a whole number from 1 to 16", async () => {
    for (const depth of ["0", "17", "two", "1.5"]) expect((await run(argv(["seat"], { work: "ferry", body: "codex", depth, bench: bench("bench1") }))).exit).not.toBe(0);
  });
  test("RED: the wake names the depth and says each agent's floor runs carry the arm's holder", () => {
    const w = wakeBundle({ ...baseCard("/b"), depth: "3", current: "codex/gpt-5", holder: "ferry:surveyor" }, "SEED");
    expect(w.text).toContain("depth 3");
    expect(w.text).toContain("holder=ferry:surveyor");
  });
  test("RED: a cast naming no depth= reads the depth dial's row; depth= wins over the row; a blank row reads depth 1", async () => {
    h.store.set("$:/config/lares/flowstate/dials/depth", { fields: { value: "4" }, rev: 1 });
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: bench("bench1") }));
    expect(readCard(readFileSync(cardPathOf(bench("bench1")), "utf8"))).toMatchObject({ depth: "4" });
    await run(argv(["seat"], { work: "weir", body: "codex", depth: "2", bench: bench("bench2") }));
    expect(readCard(readFileSync(cardPathOf(bench("bench2")), "utf8"))).toMatchObject({ depth: "2" });
  });
  test("RED: the wake names the agent by its session address and bearing; an agent past the first reads under the reader grant, and the agent trues its own bearing at om", () => {
    const c = { ...baseCard("/b"), depth: "2", bearing: "river.crossing.holds", session: "lar://ferry@b/river.crossing.holds" } as SeatCard;
    const first = wakeBundle(c, "SEED");
    expect(first.text.split("\n")[0]).toContain("from=`lar://ferry:writer@b/river.crossing.holds`");
    expect(first.text).toContain("bearing river.crossing.holds");
    expect(first.text).toContain("lares spirit om ferry bearing=");
    expect(wakeBundle(c, "SEED", 2).text.split("\n")[0]).toContain("from=`lar://ferry:reader@b/river.crossing.holds`");
  });
  test("RED: each agent wakes as agent k of the arm, never a counter on the pet; every agent past the first reads the bench and writes nothing (an open tension, owed on the operator's ruling)", () => {
    const c = { ...baseCard("/b"), depth: "3" } as SeatCard;
    const first = wakeBundle(c, "SEED");
    expect(first.text).toContain("agent 1 of 3");
    expect(first.text).not.toContain("READ-ONLY");
    expect(first.text).not.toMatch(/ferry#\d/);
    const third = wakeBundle(c, "SEED", 3);
    expect(third.text).toContain("agent 3 of 3");
    expect(third.text).toContain("READ-ONLY");
    expect(() => wakeBundle(c, "SEED", 4)).toThrow(/depth/);
  });
});

describe("names speak the seed's session form", () => {
  test("RED: a cast with bearing= names the summoning lar://<pet>@<bench-name>/<bearing> and the agent lar://<pet>:<gesture>@<bench-name>/<bearing>; the floor holder reads <pet>:<gesture>", async () => {
    const b = bench("bench1");
    const r = await run(argv(["seat"], { work: "ferry", body: "codex", bench: b, bearing: "river.crossing.holds" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    const card = readCard(readFileSync(cardPathOf(b), "utf8"))!;
    expect(card).toMatchObject({ bearing: "river.crossing.holds", session: "lar://ferry@bench1/river.crossing.holds", gesture: "writer", holder: "ferry:writer" });
    expect(agentOf(card)).toBe("lar://ferry:writer@bench1/river.crossing.holds");
    expect(data(r)).toMatchObject({ session: "lar://ferry@bench1/river.crossing.holds" });
    expect(seatStamp(findSeat(b), b)).toMatchObject({ holder: "ferry:writer" });
    expect(h.store.get(seatMirrorOf("ferry", "river.crossing.holds"))?.fields).toMatchObject({ session: "lar://ferry@bench1/river.crossing.holds" });
    expect(seatMirrorOf("ferry", "river.crossing.holds")).toBe("lar:///ha.ka.ba/memory/seat/ferry/river");
  });
  test("RED: a bearing of two or four terms, or a bad word, refuses before anything lands; no bearing= seats the default three-term root", async () => {
    for (const bearing of ["river.crossing", "a.b.c.d", "River.Crossing.Holds", "a..b"]) {
      const size = h.store.size;
      expect((await run(argv(["seat"], { work: "ferry", body: "codex", bench: bench("bench1"), bearing }))).exit, bearing).not.toBe(0);
      expect(h.store.size).toBe(size);
    }
    const b = bench("bench2");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    expect(readCard(readFileSync(cardPathOf(b), "utf8"))!.bearing).toMatch(/^[a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+$/);
  });
  test("RED: one read path maps the pet, pet:gesture and the addresses onto the seat's session; a #<n> names no seat", () => {
    const card = readCard(cardText({ ...baseCard("/b"), session: "lar://ferry@b/river.crossing.holds", bearing: "river.crossing.holds", gesture: "writer", holder: "ferry:writer" }))!;
    for (const word of ["ferry", "ferry:writer", "lar://ferry@b/river.crossing.holds", "lar://ferry:writer@b/river.crossing.holds"]) expect(seatNamed(card, word), word).toBe(true);
    for (const word of ["ferry#1", "ferry#1.2", "ferry#2", "tern:writer", "lar://ferry@c/river.crossing.holds"]) expect(seatNamed(card, word), word).toBe(false);
  });
  test("RED: a body that names its bare pet inside its bench hands back as the bench's seat (a forge-started Terra named `house-hands-plan` and the card stayed)", () => {
    const card = readCard(cardText({ ...baseCard("/b"), session: "lar://ferry@b/river.crossing.holds", bearing: "river.crossing.holds", gesture: "writer", holder: "ferry:writer" }))!;
    expect(seatNamed(card, "ferry")).toBe(true);
    expect(seatNamed(card, "tern")).toBe(false);
  });
  test("RED: a hand-back naming the bare pet reaches the same seat as its session; the old pet#n refuses by usage and closes nothing", async () => {
    h.store.set(spiritOf("ferry"), { fields: { pet: "ferry", instances: "" }, rev: 1 });
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    const old = await run(argv(["handback", "ferry#1"], { text: "old caller", bench: b }), seatSeams({ cwd: () => scratch }));
    expect(old.exit).toBe(2);
    expect(existsSync(cardPathOf(b))).toBe(true);
    const r = await run(argv(["handback", "ferry"], { text: "a caller by its pet", bench: b }), seatSeams({ cwd: () => scratch }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(existsSync(cardPathOf(b))).toBe(false);
  });
});

describe("a steer turns the bearing; a new heading re-summons", () => {
  test("a steer with the same Ha turns the bearing in place on the card and the mirror, and logs the steer as trace", async () => {
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b, bearing: "river.crossing.holds" }));
    const r = await run(argv(["steer"], { to: "river.ford.reads" }), seatSeams({ cwd: () => join(b, "pkg") }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(data(r)).toMatchObject({ steer: "turned", session: "lar://ferry@bench1/river.ford.reads" });
    expect(readCard(readFileSync(cardPathOf(b), "utf8"))).toMatchObject({ bearing: "river.ford.reads", session: "lar://ferry@bench1/river.ford.reads", pet: "ferry" });
    // The same Ha keeps the mirror where it stood: a seat keys on pet + the bearing's Ha term.
    const mirror = h.store.get(seatMirrorOf("ferry", "river.ford.reads"))!.fields;
    expect(mirror).toMatchObject({ bearing: "river.ford.reads" });
    expect(mirror["steers"]).toContain("river.crossing.holds -> river.ford.reads");
  });
  test("a steer naming a new Ha refuses steer-resummon with the new address and leaves the card as it stood", async () => {
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b, bearing: "river.crossing.holds" }));
    const r = await run(argv(["steer"], { to: "bridge.crossing.holds" }), seatSeams({ cwd: () => b }));
    expect(error(r).code).toBe("steer-resummon");
    expect(error(r).message).toContain("lar://ferry@bench1/bridge.crossing.holds");
    expect(readCard(readFileSync(cardPathOf(b), "utf8"))!.bearing).toBe("river.crossing.holds");
  });
  test("a steer to a malformed bearing, or from outside any seat, refuses", async () => {
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b }));
    expect((await run(argv(["steer"], { to: "two.terms" }), seatSeams({ cwd: () => b }))).exit).not.toBe(0);
    expect((await run(argv(["steer"], { to: "a.b.c" }), seatSeams({ cwd: () => scratch }))).exit).not.toBe(0);
  });
  test("a steer given as a session address reads its bearing", async () => {
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b, bearing: "river.crossing.holds" }));
    const r = await run(argv(["steer"], { to: "lar://ferry@bench1/river.ford.reads" }), seatSeams({ cwd: () => b }));
    expect(data(r)).toMatchObject({ steer: "turned" });
  });
});

describe("om trues the agent's own bearing", () => {
  test("RED: om with bearing= inside a seat turns the card's bearing (same Ha); a new Ha refuses steer-resummon before om reads", async () => {
    h.store.set(spiritOf("ferry"), { fields: { pet: "ferry", entry: "x" }, rev: 1 });
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", body: "codex", bench: b, bearing: "river.crossing.holds" }));
    const ok = await run(argv(["om", "ferry"], { bearing: "river.ford.reads" }), seatSeams({ cwd: () => b }));
    expect(readCard(readFileSync(cardPathOf(b), "utf8"))!.bearing, JSON.stringify(ok.printed)).toBe("river.ford.reads");
    const bad = await run(argv(["om", "ferry"], { bearing: "bridge.ford.reads" }), seatSeams({ cwd: () => b }));
    expect(error(bad).code).toBe("steer-resummon");
  });
});

describe("the card summons the body", () => {
  const wakeLine = /^wake as ferry \(ferry:writer\/ferry\.seated\.carries\): lares spirit om ferry shrine=lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/ferry@[0-9a-f]{64} bearing=ferry\.seated\.carries$/;
  test("RED: a cast asks the forge to start its current in the bench under the one wake line, and the mirror records the receipt", async () => {
    const b = bench("bench1");
    const r = await run(argv(["seat"], { work: "ferry", current: "claude/sonnet", gesture: "writer", bench: b }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ cap: "claude-cli", model: "sonnet", cwd: b, allowedTools: null });
    expect(String(asked[0]!["prompt"])).toMatch(wakeLine);
    expect(data(r)["launch"]).toMatchObject({ ok: true, pid: 4242, gesture: "writer", current: "claude/sonnet", cap: "claude-cli" });
    const mirror = h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))!.fields;
    expect(mirror["currents"]).toMatch(/ writer claude\/sonnet started pid=4242$/);
    expect(mirror["launch"]).toBe("started");
  });
  test("a bare model slug names its family, and a codex current rides the codex cap", async () => {
    await run(argv(["seat"], { work: "ferry", current: "gpt-6.1-terra", bench: bench("bench1") }));
    expect(asked[0]).toMatchObject({ cap: "codex-cli", model: "gpt-6.1-terra" });
  });
  test("a refused launch leaves the seat standing, says so on the answer and the mirror, and starts nothing else", async () => {
    launchAnswer = { ok: false, code: "forge-relation-broken", message: "the forge did not answer" };
    const b = bench("bench1");
    const r = await run(argv(["seat"], { work: "ferry", current: "claude/sonnet", bench: b }));
    expect(r.exit).toBe(0);
    expect(existsSync(cardPathOf(b))).toBe(true);
    expect(data(r)["launch"]).toMatchObject({ ok: false, code: "forge-relation-broken" });
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields).toMatchObject({ launch: "refused", status: "seated" });
    expect(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))?.fields["currents"]).toMatch(/ refused forge-relation-broken$/);
  });
  test("RED: a second cast, gesture=reader, on the same Spirit adds a second current to the same seat and stream; nothing new mints", async () => {
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", current: "claude/sonnet", gesture: "writer", bench: b }));
    const before = [...h.store.keys()].filter((k) => k.includes("/stream/ferry-1-") || k.includes("/seat/")).length;
    const r = await run(argv(["seat"], { work: "ferry", current: "codex/gpt-6.1-luna", gesture: "reader", bench: b }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(data(r)).toMatchObject({ session: "lar://ferry@bench1/ferry.seated.carries", stream: "ferry" });
    expect([...h.store.keys()].filter((k) => k.includes("/stream/ferry-1-") || k.includes("/seat/")).length).toBe(before);
    expect(asked).toHaveLength(2);
    expect(asked[1]).toMatchObject({ cap: "codex-cli", model: "gpt-6.1-luna", cwd: b });
    const lines = String(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))!.fields["currents"]).split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/ reader codex\/gpt-6.1-luna started pid=4242$/);
  });
  test("a writer's cast onto a seated bench still refuses seat-standing; a reader for another work does too", async () => {
    const b = bench("bench1");
    await run(argv(["seat"], { work: "ferry", current: "claude/sonnet", bench: b }));
    expect(error(await run(argv(["seat"], { work: "ferry", current: "claude/sonnet", gesture: "writer", bench: b }))).code).toBe("seat-standing");
    expect(error(await run(argv(["seat"], { work: "other", current: "claude/sonnet", gesture: "reader", bench: b }))).code).toBe("seat-standing");
    expect(asked).toHaveLength(1);
  });
  test("RED: the host half places the card, then asks the vessel to launch, and a reader joins across the same bridge", async () => {
    const b = bench("bench17");
    const first = await run(argv(["seat"], { work: "ferry", current: "claude/sonnet", bench: b }), seatSeams({ bridge: vesselBridge }));
    expect(first.exit, JSON.stringify(first.printed)).toBe(0);
    expect(existsSync(cardPathOf(b))).toBe(true);
    expect(data(first)["launch"]).toMatchObject({ ok: true, current: "claude/sonnet" });
    const second = await run(argv(["seat"], { work: "ferry", current: "codex/gpt-6.1-luna", gesture: "reader", bench: b }), seatSeams({ bridge: vesselBridge }));
    expect(second.exit, JSON.stringify(second.printed)).toBe(0);
    expect(data(second)["launch"]).toMatchObject({ ok: true, gesture: "reader" });
    expect(asked.map((a) => a["cap"])).toEqual(["claude-cli", "codex-cli"]);
    expect(String(h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))!.fields["currents"]).split("\n")).toHaveLength(2);
  });
});

describe("claims name their files: a work record's touches gate the seat (ClaimsNameTheirFiles act 1)", () => {
  const WORK = (slug: string) => `lar:///ha.ka.ba/memory/forge/${slug}`;
  const claim = (slug: string, touches: string) => h.store.set(WORK(slug), { fields: { text: `! ${slug}`, touches }, rev: 1 });

  test("RED: a seat refuses, naming the other seat and the shared path, where another seated stream's work touches an overlapping path", async () => {
    claim("ferry", "packages/lares-cli/src/commands/**");
    claim("barge", "packages/lares-cli/src/commands/spirit.ts tools/barge.mjs");
    expect((await run(argv(["seat"], { work: "ferry", body: "codex" }))).exit).toBe(0);
    const before = h.store.size;
    const r = await run(argv(["seat"], { work: "barge", body: "codex" }));
    expect(error(r).code).toBe("seat-overlap");
    expect(error(r).message).toContain("lar://ferry@bench1/ferry.seated.carries");
    expect(error(r).message).toContain("packages/lares-cli/src/commands/spirit.ts");
    expect(error(r).message).toContain("overlap=accept");
    expect(h.store.size).toBe(before);
  });

  const many = () => seatSeams({ benches: async () => ["b1", "b2", "b3", "b4", "b5"].map(bench) });
  test("RED: overlap=accept seats past the overlap and the answer names it; disjoint claims, a revoked seat and an unclaimed work seat freely", async () => {
    claim("ferry", "a/**");
    claim("barge", "a/x.ts");
    claim("skiff", "b/**");
    claim("raft", "");
    await run(argv(["seat"], { work: "ferry", body: "codex" }), many());
    expect((await run(argv(["seat"], { work: "skiff", body: "codex" }), many())).exit).toBe(0);
    expect((await run(argv(["seat"], { work: "raft", body: "codex" }), many())).exit).toBe(0);
    const accepted = await run(argv(["seat"], { work: "barge", body: "codex", overlap: "accept" }), many());
    expect(accepted.exit).toBe(0);
    expect(data(accepted)["overlaps"]).toEqual([{ session: "lar://ferry@b1/ferry.seated.carries", mine: "a/x.ts", theirs: "a/**" }]);
    // a revoked seat holds no claim
    h.store.get(seatMirrorOf("ferry", "ferry.seated.carries"))!.fields["status"] = "revoked";
    h.store.get(seatMirrorOf("barge", "barge.seated.carries"))!.fields["status"] = "revoked";
    claim("cove", "a/y.ts");
    expect((await run(argv(["seat"], { work: "cove", body: "codex" }), many())).exit).toBe(0);
  });

  test("RED: the seat card shows each seat's touches: the mirror carries them and the answer lists the seats standing with theirs", async () => {
    claim("ferry", "a/**, c.ts");
    claim("skiff", "b/**");
    await run(argv(["seat"], { work: "ferry", body: "codex" }));
    const r = await run(argv(["seat"], { work: "skiff", body: "codex" }));
    expect(h.store.get(seatMirrorOf("skiff", "skiff.seated.carries"))!.fields["touches"]).toBe("b/**");
    expect(data(r)["touches"]).toEqual(["b/**"]);
    expect(data(r)["seats"]).toEqual([{ session: "lar://ferry@bench1/ferry.seated.carries", touches: ["a/**", "c.ts"] }]);
  });
});

describe("a host hand-back with no card refuses, never re-bridges (the 2026-12-06 recursion)", () => {
  test("no card in the bench: the bridge never runs", async () => {
    const { handbackOnHost } = await import("../src/commands/spirit-seat.js");
    let bridged = 0;
    const scratch = mkdtempSync(join(tmpdir(), "handback-unseated-"));
    const args = { command: "spirit", positional: ["handback", "vulcan-ceiling#1"], options: { text: "x" }, flags: {} } as unknown as Parameters<typeof handbackOnHost>[0];
    await expect(handbackOnHost(args, { cwd: () => scratch, bridge: async () => { bridged++; return { code: 0, out: "" }; } } as never)).rejects.toThrow(/spirit-handback-unseated/);
    expect(bridged).toBe(0);
  });
});
