/**
 * spirit-summon.test.ts — a wake crossing as msg (`lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba>`), the edge a stream's hum closes,
 * and `om shrine=`: the house reads the offering Spirit's shrine whole, holds its canonical hash to the pin, lands the edge and
 * the instance's first stream entry carrying the launch, and starts the instance through the launch cap with the one wake line.
 * The launch cap rides a stub in every case: no test starts a model. No mandate record and no lane ledger stand anywhere.
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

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
  /** What the waking card renders to (the template's own text in a live vessel); blank: no card renders. */
  card: "",
}));
vi.mock("../src/verb-call.js", async () => {
  // THE PUT LAW, IN SMALL (the real door's proof stands in `@lararium/tw5` `tests/door-put.test.ts`): a text carrying a
  // carrier's head mark founds a family whose root reads its fields off the carrier's own meta, a field beside it refuses, the
  // same carrier put twice answers `noop`, and the meme lens answers the carrier with its canonical hash.
  const { rootMetaFields } = await import("@lararium/tw5/root-meta");
  const { entryOf, headsOf, streamRootOf, noteLineOf } = await import("@lararium/tw5/msg-log");
  const { readStream } = await import("@lararium/tw5/breath-grammar");
  const { shrineMsgTitle, shrineOf } = await import("@lararium/tw5/msg-wire");
  const { stringifyList } = await import("@lararium/mesh/field-form");
  const { createHash } = await import("node:crypto");
  const slotsOfCarrier = (carrier: string): Array<{ slot: string; bytes: number; first: null }> =>
    [...carrier.matchAll(/<<~ ahu slot=`([^`]+)`>>/g)].map((m) => ({ slot: m[1]!, bytes: 10, first: null }));
  const slotOfCarrier = (carrier: string | undefined, slot: string): string | null => {
    if (carrier === undefined) return null;
    const at = carrier.indexOf(`<<~ ahu slot=\`${slot}\`>>`);
    if (at < 0) return null;
    const end = carrier.indexOf("<<~/ahu>>", at);
    return end < 0 ? null : carrier.slice(at, end + "<<~/ahu>>".length);
  };
  const canonical = (text: string): string => `sha256:${createHash("sha256").update(text).digest("hex")}`;
  const answer = (verb: string, args: Record<string, unknown>): Record<string, unknown> => {
    const faced = h.face === null ? {} : { face: h.face };
    const title = String(args["title"] ?? "");
    if (verb === "tiddler-get") {
      if (args["meme"] === true && typeof args["slot"] === "string") {
        // A SLOT'S MEME READ: the slot's own record text, under the hash a put at its title names as its base.
        const held = h.store.get(`${title}${args["slot"]}`);
        // A family's slot reads off its carrier where no slot record stands apart (the real lens recomposes the family).
        const framed = held === undefined ? slotOfCarrier(h.carriers.get(title), String(args["slot"])) : null;
        if (framed !== null) return { ...faced, title, lens: "meme", meme: { slotText: framed, canonicalHash: canonical(h.carriers.get(title)!) } };
        return held === undefined ? { ...faced, title, meme: null } : { ...faced, title, lens: "meme", meme: { slotText: held.fields["text"], canonicalHash: `sha256-${`${title}${args["slot"]}`.slice(-6)}-${held.rev}` } };
      }
      if (args["meme"] === true) {
        const carrier = h.carriers.get(title);
        return carrier === undefined ? { ...faced, title, tiddler: null } : { ...faced, title, lens: "meme", meme: { uri: title, text: carrier, canonicalHash: canonical(carrier), bytes: carrier.length, slots: slotsOfCarrier(carrier) }, next: null };
      }
      const held = h.store.get(title);
      // A family's root reads its carrier type, as the real door answers it, so a shrine standing whole resolves as a record.
      const typed = h.carriers.has(title) ? { type: "text/memetic-wikitext+tiddlywiki" } : null;
      if (held === undefined && typed !== null) return { ...faced, tiddler: { fields: { title, ...typed }, hash: `sha256-${title.slice(-6)}-0` } };
      return { ...faced, tiddler: held ? { fields: { title, ...held.fields, ...(typed ?? {}) }, hash: `sha256-${title.slice(-6)}-${held.rev}` } : null };
    }
    if (verb === "tiddler-put") {
      // A stream append (the summons's words, a body's ah): the words join the tiddler's text, which it makes where none stands.
      if (typeof args["append"] === "string") {
        // The real door's append-alone law: an append carries no fields.
        if (args["fields"] !== undefined) throw new Error("append-alone: an append carries no `fields`");
        const was = h.store.get(title) ?? { fields: {}, rev: 0 };
        h.store.set(title, { fields: { ...was.fields, ...((args["fields"] ?? {}) as Record<string, string>), text: `${was.fields["text"] ?? ""}${args["append"]}` }, rev: was.rev + 1 });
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
      // THE MSG DOOR, IN SMALL (its proof stands in `@lararium/tw5` `tests/door-msg.test.ts`): the entry lands under its
      // stream's root, `prev` the stream's one head, a refusal named in `h.msgRefuse` answering as the door's own words.
      if (h.msgRefuse !== null) return { refused: h.msgRefuse };
      const stream = String(args["stream"]);
      const graph = [...h.store].map(([t, r]) => entryOf(t, r.fields)).filter((e): e is NonNullable<typeof e> => e !== null);
      const prev = headsOf(graph.filter((e) => e.stream === stream), graph, stream)[0] ?? null;
      const re = (args["re"] ?? []) as string[];
      const entry = `${streamRootOf(stream)}-${String(++h.msgs).padStart(8, "0")}-${String(args["slug"] ?? "msg")}`;
      // A MSG CARRIES WHOLE WORDS: an entry `to=` lands its words whole in its text, its note the one line a log reads.
      const said = String(args["note"]);
      const whole = typeof args["to"] === "string" && (said.includes("\n") || [...said].length > 300);
      const fields: Record<string, string> = { stream, note: whole ? noteLineOf(said) : said, ...(whole ? { text: said } : {}) };
      if (prev !== null) fields["prev"] = prev;
      if (re.length > 0) fields["re"] = stringifyList(re);
      for (const key of ["to", "about", "bearing", "breath"]) if (typeof args[key] === "string") fields[key] = args[key] as string;
      Object.assign(fields, (args["launch"] ?? {}) as Record<string, string>);
      h.store.set(entry, { fields, rev: 1 });
      // THE ONE ROAD, IN SMALL: the wire pass lands the one msg shape at the addressee's shrine off the entry, and the door names it.
      const to = typeof args["to"] === "string" && readStream(args["to"]) !== null ? args["to"] : null;
      if (to === null) return { ...faced, title: entry, stream, prev, decision: "put" };
      const from = typeof args["from"] === "string" ? args["from"] : shrineOf(stream);
      const delivers = shrineMsgTitle(to, from, entry);
      h.store.set(delivers, { fields: { "msg-from": from, "msg-to": shrineOf(to), "caused-by": entry, listenable: "msg", subscribable: "hear", note: fields["note"]!, ...(fields["about"] ? { about: fields["about"] } : {}) }, rev: 1 });
      return { ...faced, title: entry, stream, prev, decision: "put", delivers };
    }
    if (verb === "wiki-filter" && String(args["filter"]).includes("ha.ka.ba/lararium/place/")) return { ...faced, titles: PLACES.map((p) => p.title), entries: PLACES };
    if (verb === "wiki-filter" && /^\[lares\.heads\[/.test(String(args["filter"]))) {
      const stream = /^\[lares\.heads\[([^\]]+)\]\]$/.exec(String(args["filter"]))![1]!;
      const graph = [...h.store].map(([t, r]) => entryOf(t, r.fields)).filter((e): e is NonNullable<typeof e> => e !== null);
      return { ...faced, titles: headsOf(graph, graph, stream) };
    }
    if (verb === "wiki-filter" && args["filter"] === "[all[shadows+tiddlers]prefix[$:/config/lares/forge/]field:kind[forge]]") {
      return { ...faced, titles: [...h.store].filter(([t, r]) => t.startsWith("$:/config/lares/forge/") && r.fields["kind"] === "forge").map(([t]) => t) };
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
    if (verb === "wiki-render") return { ...faced, text: String(args["text"] ?? "").includes("templates/waking-card") ? h.card : "", truncated: false };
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
import type { LaunchAnswer, LaunchAsk } from "../src/commands/spirit-summon.js";
import { islandLabelTitle } from "@lararium/mesh/spirit-summons";
import { seatLabelRead } from "../src/island-book-door.js";
// The worn face's daemon wiki holds the plugin's shipped labels; the door reads them so (island-book-door.ts).
seatLabelRead(async () => [{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }]);
import type { ParsedArgs } from "../src/parse-args.js";

const NOW = () => new Date("2026-11-26T12:00:00Z");
const HAND = () => ({ admit: "hand" }) as never;

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/lares-alpha";
/** The intent the founding om seeds: its heading, then the work each bearing a summons here takes. */
const BEARINGS = ["reader.cold.n2", "reader.cold.n3", "reader.cold.n4", "reader.cold.n5", "reader.cold.n7", "reader.cold.n9", "reader.cold.n13", "reader.cold.n14"];
const ORDERS = `<<~ ahu slot=\`#/intent\`>>\n\nRead PR 412 cold and hand back three findings.\n\nEach stream reads one file of the diff: ${BEARINGS.join(", ")}.\n\n<<~/ahu>>`;
/** An intent that names no bearing's work. */
/** A course stream holding open acts: a stream tiddler the `#/streams` view shows. */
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
/** A stream's entries (`<stream>/ah/<h8>`, ah.lands.as-its-own-entry), each its fields, by title. */
/** The pet's own shrine standing whole, so a wake on its stream reads it live. */
const ownShrine = (): void => { h.carriers.set(OWN_SHRINE, `${ORDERS}\n<<~ ahu slot=\`#/kulana\`>>\n<<~/ahu>>`); };
/** The stream a summons on this bearing lands, as its address crosses into the forge island (wake.burns.into-the-stream). */
const addressOf = (bearing: string): string => `lar://forge/ha.ka.ba/shrine/spirit/${PET}/${bearing}`;
/** A wake crosses as msg: `lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba> …`, as the call door hands it on. */
const wakeMsg = (options: Record<string, string>): ParsedArgs => ({ command: "msg", positional: ["msg"], options, flags: { json: true } } as unknown as ParsedArgs);
const summon = (bearing: string, pin: string, options: Record<string, string> = {}) => wakeMsg({ to: PET, shrine: pin, bearing, ...options });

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
/** What the one return door answers of the summons edge it closed (`data.edge`; null where no edge names the instance). */


/** The place records as they ship, read from the lararium plugin's own pages. */
const PLACES = ["herm-lanai", "forge-node"].map((slug) => {
  const head = readFileSync(new URL(`../../lararium-tw5/tiddlers-lararium/place-${slug}.tid`, import.meta.url), "utf8").split("\n\n")[0]!;
  const fields = Object.fromEntries(head.split("\n").map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim()]));
  return { title: fields["title"]!, fields };
});

beforeEach(() => {
  h.store.clear(); h.carriers.clear(); h.face = null; h.msgs = 0; h.msgRefuse = null; h.card = "";
  h.store.set("$:/config/lares/forge/node", { fields: { kind: "forge", capabilities: "node", "launch-caps": "claude-cli codex-cli", terms: "[prefix[lar:///ha.ka.ba/shrine/spirit/]]" }, rev: 1 });
});
afterEach(() => { h.calls.length = 0; });

test("a summoned om uses at most seventeen calls and rereads only the shrine for its write base", async () => {
  const pin = shrine();
  ownShrine();
  await run(summon("reader.cold.n2", pin));
  h.calls.length = 0;
  const result = await run(argv(["om", PET], { stream: addressOf("reader.cold.n2") }));
  expect(result.exit).toBe(0);
  const calls = [...h.calls];
  const seen = new Set<string>();
  const repeats: string[] = [];
  let allowedBaseRead = false;
  for (const call of calls) {
    const title = call.args["title"];
    if (typeof title !== "string") continue;
    if (call.verb === "tiddler-put") seen.delete(title);
    if (call.verb === "tiddler-get") {
      // The shrine's ordinary record read supplies the conditional key write's base.
      const baseRead = title === OWN_SHRINE && call.args["meme"] !== true && !allowedBaseRead;
      if (seen.has(title) && baseRead) allowedBaseRead = true;
      if (seen.has(title) && !baseRead) repeats.push(title);
      seen.add(title);
    }
  }
  expect.soft(calls.length, JSON.stringify(calls)).toBeLessThanOrEqual(17);
  expect.soft(repeats).toEqual([]);
});

test("a summoned wake carries the rendered card text unchanged", async () => {
  const pin = shrine();
  ownShrine();
  await run(summon("reader.cold.n2", pin));
  h.card = "Wake card: the stream holds its words.\n\nThe next breath follows.";
  const result = await run(argv(["om", PET], { stream: addressOf("reader.cold.n2") }));
  expect(result.exit).toBe(0);
  expect(String(data(result)["text"]).startsWith(h.card)).toBe(true);
});

test("the shared stream listing preserves the order of ah words", async () => {
  const pin = shrine();
  ownShrine();
  await run(summon("reader.cold.n2", pin));
  const stream = streamOf("reader.cold.n2");
  h.store.set(`${stream}/ah/aaaa`, { fields: { bearing: "reader.cold.n2", breath: "ah", created: "20261126000002000", text: "second breath" }, rev: 1 });
  h.store.set(`${stream}/ah/zzzz`, { fields: { bearing: "reader.cold.n2", breath: "ah", created: "20261126000001000", text: "first breath" }, rev: 1 });
  h.card = "waking card";
  h.calls.length = 0;
  const result = await run(argv(["om", PET], { stream: addressOf("reader.cold.n2") }));
  expect(result.exit).toBe(0);
  const card = String(h.calls.find((c) => c.verb === "wiki-render" && String(c.args["text"]).includes("templates/waking-card"))?.args["text"]);
  expect(card).toContain("first breath");
  expect(card.indexOf("first breath")).toBeLessThan(card.indexOf("second breath"));
});
