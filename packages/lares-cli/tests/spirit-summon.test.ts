/**
 * spirit-summon.test.ts — a wake crossing as msg (`lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba>`), the edge a stream's hum closes,
 * and `om shrine=`: the house reads the offering Spirit's shrine whole, holds its canonical hash to the pin, lands the edge and
 * the instance's first stream entry carrying the launch, and starts the instance through the launch cap with the one wake line.
 * The launch cap rides a stub in every case: no test starts a model. No mandate record and no lane ledger stand anywhere.
 */
import { readFileSync } from "node:fs";
import { returnCard } from "./return-card.js";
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
  /** What the waking card renders to (the template's own text in a live vessel); blank: no card renders. */
  card: "",
  /** How the waking card's render fails, where a case asks: a thrown word, or an answer cut at its ceiling. */
  cardFails: null as string | "truncated" | null,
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
      // One shelf holds every wiki here, so a summoned stream answers from the summons wiki its own `msg-to` names and no other.
      const shelved = h.store.get(title), island = /^lar:\/\/(herm|forge)\//.exec(shelved?.fields["msg-to"] ?? "")?.[1];
      const held = island !== undefined && ["herm", "forge"].includes(String(args["recipe"])) && args["recipe"] !== island ? undefined : shelved;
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
    if (verb === "call" && args["verb"] === "lar:///face.spirit.returns") {
      const rests = (at: string, island: string | null): Record<string, string> | undefined => {
        const held = h.store.get(at)?.fields;
        return held !== undefined && (/^lar:\/\/(herm|forge)\//.exec(held["msg-to"] ?? "")?.[1] ?? null) === (["herm", "forge"].includes(island ?? "") ? island : null) ? held : at.includes("/ah/") ? held : undefined;
      };
      return { ...faced, ...returnCard(args, { read: rests, write: (at, fields) => { h.store.set(at, { fields, rev: (h.store.get(at)?.rev ?? 0) + 1 }); } }) };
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
    if (verb === "wiki-render" && h.cardFails !== null && String(args["text"] ?? "").includes("templates/waking-card")) {
      if (h.cardFails === "truncated") return { ...faced, text: "half a card", truncated: true };
      throw new Error(h.cardFails);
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
import { msgWakeOf } from "../src/commands/call.js";
import type { LaunchAnswer, LaunchAsk } from "../src/commands/spirit-summon.js";
import { briefLinesOf, spaceOrRefuse } from "../src/commands/spirit-summon.js";
import { islandBookOfRecords, islandLabelTitle } from "@lararium/mesh/spirit-summons";
// @ts-expect-error the hum core ships as plain ESM beside the plugin's hooks, untyped.
import { wakeWords } from "../.claude-plugin/hooks/lares-hum-core.mjs";
import { seatLabelRead } from "../src/island-book-door.js";
// The worn face's daemon wiki holds the plugin's shipped labels; the door reads them so (island-book-door.ts).
seatLabelRead(async () => [{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }]);
import { COMMANDS } from "../src/bin/lares.js";
import { shrinePinOf, streamInstanceOf, streamTagOf } from "@lararium/mesh/spirit-summons";
import type { ParsedArgs } from "../src/parse-args.js";

const M = "lar:///ha.ka.ba/memory/";
const NOW = () => new Date("2026-11-26T12:00:00Z");
const HAND = () => ({ admit: "hand" }) as never;
const SEAT = () => ({ refusal: "hand-act-only" }) as never;

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/lares-alpha";
/** The intent the founding om seeds: its heading, then the work each bearing a summons here takes. */
const BEARINGS = ["reader.cold.n2", "reader.cold.n3", "reader.cold.n4", "reader.cold.n5", "reader.cold.n7", "reader.cold.n9", "reader.cold.n13", "reader.cold.n14"];
const ORDERS = `<<~ ahu slot=\`#/intent\`>>\n\nRead PR 412 cold and hand back three findings.\n\nEach stream reads one file of the diff: ${BEARINGS.join(", ")}.\n\n<<~/ahu>>`;
/** An intent that names no bearing's work. */
const BARE_ORDERS = "<<~ ahu slot=`#/intent`>>\n\nRead PR 412 cold and hand back three findings.\n\n<<~/ahu>>";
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
const streamText = (bearing: string): string => String(fieldsOf(streamOf(bearing))?.["text"] ?? "");
/** A stream's entries (`<stream>/ah/<h8>`, ah.lands.as-its-own-entry), each its fields, by title. */
const entriesOf = (bearing: string): Array<Record<string, unknown>> =>
  [...h.store.keys()].filter((t) => t.startsWith(`${streamOf(bearing)}/ah/`)).sort().map((t) => ({ title: t, ...(fieldsOf(t) ?? {}) }));
/** The pet's own shrine standing whole, so a wake on its stream reads it live. */
const ownShrine = (): void => { h.carriers.set(OWN_SHRINE, `${ORDERS}\n<<~ ahu slot=\`#/kulana\`>>\n<<~/ahu>>`); };
/** The stream a summons on this bearing lands, as its address crosses into the forge island (wake.burns.into-the-stream). */
const addressOf = (bearing: string): string => `lar://forge/ha.ka.ba/shrine/spirit/${PET}/${bearing}`;
/** A wake crosses as msg: `lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba> …`, as the call door hands it on. */
const wakeMsg = (options: Record<string, string>): ParsedArgs => ({ command: "msg", positional: ["msg"], options, flags: { json: true } } as unknown as ParsedArgs);
const summon = (bearing: string, pin: string, options: Record<string, string> = {}) => wakeMsg({ to: PET, shrine: pin, bearing, place: "forge-node", ...options });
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


/** The place records as they ship, read from the lararium plugin's own pages. */
const PLACES = ["herm-lanai", "forge-node"].map((slug) => {
  const head = readFileSync(new URL(`../../lararium-tw5/tiddlers-lararium/place-${slug}.tid`, import.meta.url), "utf8").split("\n\n")[0]!;
  const fields = Object.fromEntries(head.split("\n").map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim()]));
  return { title: fields["title"]!, fields };
});

beforeEach(() => {
  h.store.clear(); h.carriers.clear(); h.face = null; h.msgs = 0; h.msgRefuse = null; h.card = ""; h.cardFails = null;
  h.store.set("$:/config/lares/forge/node", { fields: { kind: "forge", capabilities: "node", "launch-caps": "claude-cli codex-cli", terms: "[prefix[lar:///ha.ka.ba/shrine/spirit/]]" }, rev: 1 });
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

/** ONE CARD: the waking card's render call the last om sent (the vessel's template composes every line from its fields). */
const cardCall = (): string => String([...h.calls].reverse().find((c) => c.verb === "wiki-render" && String(c.args["text"] ?? "").includes("lar:///ha.ka.ba/lares/templates/waking-card"))?.args["text"] ?? "");

describe("the wake speaks the nouns (wake.speaks.the-nouns): om on a stream reads its shrine live", () => {
  const OWN = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
  const STREAM = `${OWN}/reader.cold.n2`;
  afterEach(() => { vi.unstubAllEnvs(); });
  test("om stream=<address> leads with the stream, no pin held; the stream's own fields hand its card, read where it rests", async () => {
    h.carriers.set(OWN, `${ORDERS}\n<<~ ahu slot=\`#/kulana\`>>\n<<~/ahu>>`);
    h.store.set(STREAM, { fields: { "msg-to": addressOf("reader.cold.n2"), subscribable: "om", place: "forge-node", act: "read-the-far-bank", breath: "om" }, rev: 1 });
    const om = await run(argv(["om", PET], { stream: addressOf("reader.cold.n2") }));
    expect(om.exit).toBe(0);
    const text = String(data(om)["text"]);
    // The card carries the stream's address as it rests, and no act: the title names the work; where no card renders, the wake still names the stream.
    expect(cardCall()).toContain(`at="""${addressOf("reader.cold.n2")}"""`);
    expect(cardCall()).not.toContain(`act=`);
    expect(text).toContain(`your stream: ${addressOf("reader.cold.n2")} (no waking card rendered: the template rendered nothing in this wiki; read it whole: lares get title='${addressOf("reader.cold.n2")}')`);
    expect(h.calls.some((c) => c.verb === "tiddler-get" && c.args["title"] === STREAM && c.args["recipe"] === "forge")).toBe(true);
  });
  test("ONE CARD: a summoned wake leads with its rendered card, once, and names no fallback", async () => {
    h.carriers.set(OWN, `${ORDERS}\n<<~ ahu slot=\`#/kulana\`>>\n<<~/ahu>>`);
    h.store.set(STREAM, { fields: { "msg-to": addressOf("reader.cold.n2"), subscribable: "om", place: "forge-node", breath: "om", text: "carry it" }, rev: 1 });
    h.card = `! Waking card ~ ${PET} at measure\n\nYour stream: ${addressOf("reader.cold.n2")}\nyour orders: lares get title='${addressOf("reader.cold.n2")}'\nyour stream's words, read whole:\ncarry it`;
    const om = await run(argv(["om", PET], { stream: addressOf("reader.cold.n2") }));
    const text = String(data(om)["text"]);
    expect(cardCall()).toContain(`words="""carry it`);
    expect(text.split("Your stream: ").length - 1).toBe(1);
    // The shrine stands holding its intent, so the wake reads it seated: the card leads, and no starter rides.
    expect(text.startsWith(`! Waking card ~ ${PET}`)).toBe(true);
    expect(text).not.toContain("starter");
    expect(text).not.toContain("no waking card rendered");
  });
  test.each([
    ["a render that fails", "wiki-render: the island answered nothing", "the render call failed: wiki-render: the island answered nothing"],
    ["a card cut at its ceiling", "truncated", "the card ran past the render's 262144-byte ceiling"],
  ])("A MISSING CARD NAMES WHY: %s reaches the woken stream in words, and the wake still stands", async (_name, fails, why) => {
    h.carriers.set(OWN, `${ORDERS}\n<<~ ahu slot=\`#/kulana\`>>\n<<~/ahu>>`);
    h.store.set(STREAM, { fields: { "msg-to": addressOf("reader.cold.n2"), subscribable: "om", place: "forge-node", breath: "om", text: "carry it" }, rev: 1 });
    h.card = "! Waking card"; h.cardFails = fails;
    const om = await run(argv(["om", PET], { stream: addressOf("reader.cold.n2") }));
    expect(om.exit).toBe(0);
    expect(String(data(om)["text"])).toContain(`(no waking card rendered: ${why}; read it whole:`);
  });
  test("a stream of another pet's shrine refuses as usage, and a shrine no carrier answers refuses shrine-unknown", async () => {
    expect(error(await run(argv(["om", PET], { stream: `${SHRINE}/reader.cold.n2` }))).code).toBe("usage");
    expect(error(await run(argv(["om", PET], { stream: STREAM }))).code).toBe("shrine-unknown");
  });
});

describe("the summons door trues (founding night)", () => {
  const HEX = "ab".repeat(32);
  test("the summons IS the stream tiddler: its words and the msg fields land on it, never a wake record or a summoned sidecar", async () => {
    const pin = shrine(ORDERS, null);
    expect((await run(summon("reader.cold.n2", pin, { note: "first word" }))).exit).toBe(0);
    expect(fieldsOf(streamOf("reader.cold.n2"))).toMatchObject({ "msg-to": addressOf("reader.cold.n2"), "msg-from": "hand", listenable: "summons", subscribable: "om", place: "forge-node" });
    expect(fieldsOf(streamOf("reader.cold.n2"))!["caused-by"]).toMatch(/^hand@[0-9a-f]{16}$/);
    expect(streamText("reader.cold.n2")).toContain("first word\nsummoned by hand · claude-cli\n");
    // A body that hummed re-arms on the same stream: the second summons's words join the first's.
    h.store.get(streamOf("reader.cold.n2"))!.fields["breath"] = "hum";
    expect((await run(summon("reader.cold.n2", pin, { note: "second word" }))).exit).toBe(0);
    expect(streamText("reader.cold.n2")).toContain("first word");
    expect(streamText("reader.cold.n2")).toContain("second word");
    expect([...h.store.keys()].filter((t) => t.endsWith("-summoned") || t.startsWith(`${M}wake/`))).toEqual([]);
    // A MSG TO A RESTING STREAM LANDS ITS RECORD BESIDE THE WAKE (msg-carries-whole-words); no errand field rides the stream.
    const sent = h.calls.filter((c) => c.verb === "msg");
    expect(sent.map((c) => c.args["note"])).toEqual(["first word", "second word"]);
    expect(sent[0]!.args).toMatchObject({ to: PET, about: addressOf("reader.cold.n2") });
    expect(Object.keys(fieldsOf(streamOf("reader.cold.n2"))!).filter((k) => /errand/.test(k))).toEqual([]);
    expect(streamText("reader.cold.n2")).not.toContain("errand");
  });
  test("RED (2026-12-19, pueo): a shrine the founding om seeds, its #/intent naming the bearing's work, wakes a summons carrying no note=", async () => {
    const pueo = "lar:///ha.ka.ba/shrine/spirit/pueo";
    const intent = "pueo ~ the watching owl: what the house cured stays cured. pueo/the-patch.keeps-its.witness (Luna) gains a witness reading.";
    expect((await run(argv(["om", "pueo"], { intent }))).exit).toBe(0);
    // The founding names the pet once: words that already lead with it take no second `pueo ~`.
    expect(h.carriers.get(pueo)).toContain(`! ${intent}`);
    expect(h.carriers.get(pueo)).not.toContain("pueo ~ pueo ~");
    const cap = stub();
    const r = await run(wakeMsg({ to: "pueo", shrine: pueo, bearing: "the-patch.keeps-its.witness", cap: "codex-cli" }), { launch: cap.launch });
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(cap.asks).toHaveLength(1);
    // A bearing the intent names nowhere, its stream holding no words of its own, still wakes no body; the cure names the founding om.
    const bare = error(await run(wakeMsg({ to: "pueo", shrine: pueo, bearing: "suites-name.their-own.root" }), { launch: cap.launch }));
    expect(bare.code).toBe("summons-no-task");
    expect(bare.message).toContain("lares spirit om pueo intent=");
    expect(bare.message).not.toMatch(/spirit found|lead=|errand|note=/);
    expect(cap.asks).toHaveLength(1);
  });
  test("a shrine pin reads the hash forms the get door hands: bare hex, sha256:<hex>, card:sha256:<hex>", () => {
    for (const hash of [HEX, `sha256:${HEX}`, `card:sha256:${HEX}`]) expect(shrinePinOf(`${SHRINE}@${hash}`), hash).toEqual({ uri: SHRINE, hash: HEX, pet: "lares-alpha" });
    for (const bad of [`sha256:${HEX.slice(1)}`, `card:${HEX}x`, `md5:${HEX}`]) expect(shrinePinOf(`${SHRINE}@${bad}`), bad).toBeNull();
  });
  test("a msg summons pinned by the prefixed hash wakes the same stream as the bare hex", async () => {
    const pin = shrine();
    const hex = pin.split("@")[1]!;
    const cap = stub();
    expect((await run(summon("reader.cold.n2", `${SHRINE}@sha256:${hex}`), { launch: cap.launch })).exit).toBe(0);
    expect(cap.asks[0]).toMatchObject({ on: streamOf("reader.cold.n2"), prompt: `lares spirit om ${PET} stream=${addressOf("reader.cold.n2")}` });
  });
  test("note= rides as a msg, never as the task: a bearing the intent names nowhere, its stream holding no words, refuses summons-no-task naming the founding om, and starts nothing", async () => {
    const pin = shrine(BARE_ORDERS, "# Read PR 412 cold.");
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin, { note: "read PR 412 cold", about: `${M}state/course` }), { launch: cap.launch });
    expect(error(r).code).toBe("summons-no-task");
    expect(error(r).message).toContain(`lares spirit om ${PET} intent=`);
    expect(error(r).message).toContain(`lares spirit ah ${PET} slot='#/intent' add='reader.cold.n2: <its work>'`);
    expect(error(r).message).not.toMatch(/spirit found|lead=|errand|open act/);
    expect(cap.asks).toHaveLength(0);
    expect(fieldsOf(streamOf("reader.cold.n2"))).toBeNull();
    expect(h.calls.filter((c) => c.verb === "msg")).toHaveLength(0);
    // The course stream's words name no bearing's work: a summons reads the intent and its own stream alone.
    expect(error(await run(summon("reader.cold.n3", pin), { launch: cap.launch })).code).toBe("summons-no-task");
  });
  test("a stream holding a brief of its own wakes under an intent that names it nowhere; its title head, aspect line and summons headers hold none", async () => {
    const pin = shrine(BARE_ORDERS, null);
    const bare = "papalohe.flows.live";
    h.store.set(streamOf(bare), { fields: { text: `''Aspect.'' ${bare} clarifies the intent.\nsummoned by hand · claude-cli\n`, breath: "hum" }, rev: 1 });
    const cap = stub();
    expect(error(await run(summon(bare, pin), { launch: cap.launch })).code).toBe("summons-no-task");
    expect(cap.asks).toHaveLength(0);
    // Once the brief lands, the same line wakes the body.
    h.store.set(streamOf(bare), { fields: { text: `[${bare}] wire the first live papalohe\nsummoned by hand · claude-cli\n`, breath: "hum" }, rev: 2 });
    expect((await run(summon(bare, pin), { launch: cap.launch })).exit).toBe(0);
    expect(cap.asks).toHaveLength(1);
  });
  test("a stream's brief reads past its title head, its aspect line and the summons headers", () => {
    expect(briefLinesOf("[a.b.c]\n''Aspect.'' a.b.c clarifies x.\nsummoned by hand · claude-cli\n\n", "a.b.c")).toEqual([]);
    expect(briefLinesOf("[a.b.c] orders\nsummoned by hand\n", "a.b.c")).toEqual(["[a.b.c] orders"]);
  });

});

describe("a msg carries whole words (msg-carries-whole-words)", () => {
  /** A 2,000-character, three-line msg: the live QA's own shape. */
  const WHOLE = ["first line of the msg: carry the ewer's road whole", "second line ".repeat(80).trim(), "third line ".repeat(80).trim()].join("\n").padEnd(2000, ".");
  const sentMsg = () => h.calls.filter((c) => c.verb === "msg").at(-1)!;
  test("a wake to a resting stream lands the whole words as one msg record beside the wake, and they follow the summons line whole", async () => {
    const pin = shrine();
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin, { note: WHOLE }), { launch: cap.launch });
    expect(r.exit).toBe(0);
    expect(cap.asks).toHaveLength(1);
    expect(sentMsg().args).toMatchObject({ to: PET, note: WHOLE, about: addressOf("reader.cold.n2") });
    const entry = String(data(r)["msg"] ?? "");
    expect(entry).toMatch(new RegExp(`^${OWN_SHRINE}/msg/hear/[0-9a-f]+$`));
    const record = fieldsOf(entry)!;
    expect(record).toMatchObject({ "msg-to": OWN_SHRINE, listenable: "msg", subscribable: "hear" });
    expect(fieldsOf(record["caused-by"]!)!["text"]).toBe(WHOLE);
    // No errand field rides the stream; the whole words land above the summons line there.
    expect(Object.keys(fieldsOf(streamOf("reader.cold.n2"))!).filter((k) => /errand/.test(k))).toEqual([]);
    expect(streamText("reader.cold.n2")).toContain(`${WHOLE}\nsummoned by hand · claude-cli\n`);
    // THE WAKE'S OWN WORDS START BELOW THE SUMMONS (the-fold.reads-its-own.commits): the summons's whole words land above its line,
    // so a body that lands nothing reads silent (forge-launch.mjs `bodySilent`) and never hums a return it never made.
    expect(wakeWords(streamText("reader.cold.n2"))).toEqual([]);
  });
  test("a msg to a breathing stream lands a msg record and answers heard-pending naming it; no second body starts", async () => {
    const pin = shrine();
    h.store.set(streamOf("reader.cold.n2"), { fields: { text: "[reader.cold.n2]\n", breath: "om" }, rev: 1 });
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin, { note: WHOLE }), { launch: cap.launch });
    expect(r.exit).toBe(0);
    expect(cap.asks).toHaveLength(0);
    expect(data(r)).toMatchObject({ decision: "heard-pending", breath: "om" });
    const title = String(data(r)["title"]);
    expect(title).toMatch(new RegExp(`^${OWN_SHRINE}/msg/hear/[0-9a-f]+$`));
    expect(fieldsOf(title)).toMatchObject({ "msg-to": OWN_SHRINE, "caused-by": data(r)["entry"] });
    expect(fieldsOf(String(data(r)["entry"]))!["text"]).toBe(WHOLE);
    // The stream's own words stay as they stood: the msg rides its own record, never the stream.
    expect(streamText("reader.cold.n2")).toBe("[reader.cold.n2]\n");
  });
  test("a breathing stream with no words to carry still answers standing and starts nothing", async () => {
    const pin = shrine();
    h.store.set(streamOf("reader.cold.n2"), { fields: { text: "[reader.cold.n2]\nread the orders\n", breath: "ask" }, rev: 1 });
    const r = await run(summon("reader.cold.n2", pin));
    expect(data(r)).toMatchObject({ decision: "standing" });
    expect(h.calls.filter((c) => c.verb === "msg")).toHaveLength(0);
  });
  test("spirit to spirit: a msg to a shrine's root (no bearing) lands at the root's msg, and nothing wakes", async () => {
    shrine();
    const cap = stub();
    const r = await run(wakeMsg({ to: PET, shrine: SHRINE, note: WHOLE }), { launch: cap.launch, summoned: () => "lares-alpha" });
    expect(r.exit).toBe(0);
    expect(cap.asks).toHaveLength(0);
    expect(data(r)).toMatchObject({ decision: "landed", pet: PET });
    const title = String(data(r)["title"]);
    expect(title).toMatch(new RegExp(`^${OWN_SHRINE}/msg/hear/[0-9a-f]+$`));
    expect(sentMsg().args).toMatchObject({ stream: "lares-alpha", to: PET, note: WHOLE });
    expect(sentMsg().args).not.toHaveProperty("about");
    // A root msg names words, and a wake a bearing: neither refuses as usage.
    expect(error(await run(wakeMsg({ to: PET, shrine: SHRINE }))).code).toBe("usage");
  });
});

describe("forge selection", () => {
  test("the launch rides the summons edge itself, in the forge wiki, and names no forge address", async () => {
    const pin = shrine();
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin), { launch: cap.launch });
    expect(r.exit).toBe(0);
    expect(cap.asks[0]).toMatchObject({ on: streamOf("reader.cold.n2"), cwd: "/home/forge", branch: "bench/cold-reader/reader.cold.n2" });
    expect(cap.asks[0]).not.toHaveProperty("place");
    const edgePuts = h.calls.filter((c) => c.verb === "tiddler-put" && c.args["title"] === streamOf("reader.cold.n2"));
    expect(edgePuts.length).toBeGreaterThan(0);
    // THE CARRIAGE ACT SEEN FROM HOME: one field-only put on the shrine's own island names the crossing by its absolute address.
    const home = edgePuts.filter((c) => c.args["recipe"] !== "forge");
    expect(home).toHaveLength(1);
    expect(home[0]!.args).toMatchObject({ recipe: "default", fields: { "msg-to": addressOf("reader.cold.n2") } });
    expect(home[0]!.args).not.toHaveProperty("text");
    expect(edgePuts.filter((c) => c.args["recipe"] === "forge").length).toBe(edgePuts.length - 1);
  });
  test("kind= reads by its grammar alone: a stray craft= names nothing a summons keys on", async () => {
    const pin = shrine();
    const cap = stub();
    expect((await run(summon("reader.cold.n2", pin, { craft: "qt" }), { launch: cap.launch })).exit).toBe(0);
    expect(fieldsOf(streamOf("reader.cold.n2"))).not.toBeNull();
    expect(fieldsOf(streamOf("reader.cold.n2"))).not.toHaveProperty("craft");
  });
  test("a forge that offers no node craft refuses before the edge or launch", async () => {
    h.store.get("$:/config/lares/forge/node")!.fields.capabilities = "qt";
    const pin = shrine();
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin), { launch: cap.launch });
    expect(error(r).code).toBe("forge-craft-unmatched");
    expect(cap.asks).toHaveLength(0);
    expect(fieldsOf(streamOf("reader.cold.n2"))).toBeNull();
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
  test("the selector reads forge registry entries by their kind: a repo entry, however it reads, never stands as a forge", async () => {
    h.store.get("$:/config/lares/forge/node")!.fields.kind = "forge-repo";
    h.store.set("$:/config/lares/forge/node/repo/a-b", { fields: { kind: "forge-repo", forge: "node", repo: "a-b", trunk: "develop", capabilities: "node", "launch-caps": "claude-cli codex-cli", terms: "[prefix[lar:///ha.ka.ba/shrine/spirit/]]" }, rev: 1 });
    const cap = stub();
    const r = error(await run(summon("reader.cold.n2", shrine()), { launch: cap.launch }));
    expect(r.code).toBe("forge-craft-unmatched");
    expect(r.message).toContain("standing forges: none");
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
    expect(cap.asks[0]).toMatchObject({ cap: "claude-cli", model: "claude-fable-5-2", branch: "bench/example/reader.cold.n2", prompt: `lares spirit om cold-reader stream=${addressOf("reader.cold.n2")}` });
    expect(data(r)).toMatchObject({ decision: "launched", pet: PET, bearing: "reader.cold.n2", address: "cold-reader:writer/reader.cold.n2", shrine: SHRINE, pid: 4242, offerer: "hand" });
    expect(cap.asks[0]).not.toHaveProperty("allowedTools");
    expect(data(r)).not.toHaveProperty("reach");
  });
  test("doors-only=true seats a body on the lanai; a place that lacks what the summons needs, or that no record names, starts nothing and says so", async () => {
    const pin = shrine();
    const cap = stub();
    const r = await run(wakeMsg({ to: PET, shrine: pin, bearing: "reader.cold.n2", "doors-only": "true" }), { launch: cap.launch });
    expect(r.exit).toBe(0);
    expect(cap.asks[0]).toMatchObject({ doorsOnly: true, wiki: "herm" });
    const plain = stub();
    await run(summon("reader.cold.n3", pin), { launch: plain.launch });
    expect(plain.asks[0]).not.toHaveProperty("doorsOnly");
    const bad = stub();
    expect(error(await run(summon("reader.cold.n4", pin, { "doors-only": "yes" }), { launch: bad.launch })).code).toBe("launch-doors-only-malformed");
    for (const [asks, says] of [
      [{ cap: "copilot-cli", "doors-only": "true", place: "herm-lanai" }, "cap copilot-cli"],
      [{ place: "herm-lanai", branch: "bench/a/b" }, "edit yes"], [{ place: "forge-nod" }, "place forge-nod: no place record stands"],
    ] as const) {
      const refused = error(await run(summon("reader.cold.n4", pin, asks), { launch: bad.launch }));
      expect([refused.code, refused.message.includes(says), refused.message.includes("forge-node, herm-lanai")], refused.message).toEqual(["place-unmatched", true, true]);
    }
    expect(error(await run(summon("reader.cold.n4", pin, { cap: "copilot-cli" }), { launch: bad.launch })).code).toBe("launch-copilot-doors-only");
    expect(fieldsOf(streamOf("reader.cold.n4")), "a refusal lands no word").toBeNull();
    // A COPILOT BODY FINDS ITS SEAT: the porch's page names no Copilot cap, the forge's does, and the body holds the doors alone there.
    h.store.set("$:/config/lares/forge/node", { fields: { ...h.store.get("$:/config/lares/forge/node")!.fields, "launch-caps": "claude-cli codex-cli copilot-cli" }, rev: 2 });
    const copilot = stub();
    expect((await run(wakeMsg({ to: PET, shrine: pin, bearing: "reader.cold.n5", cap: "copilot-cli", "doors-only": "true" }), { launch: copilot.launch })).exit).toBe(0);
    expect(copilot.asks[0]).toMatchObject({ cap: "copilot-cli", doorsOnly: true, branch: null, wiki: "forge" });
    expect(bad.asks).toHaveLength(0);
  });
  test("a summons that names no place seats on the lanai: its stream lands in the herm, asks no forge and takes no bench", async () => {
    const pin = shrine(), cap = stub(), plain = { to: PET, shrine: pin, bearing: "reader.cold.n2" };
    h.store.delete("$:/config/lares/forge/node");
    const r = await run(wakeMsg(plain), { launch: cap.launch });
    expect(r.exit).toBe(0);
    const at = "lar://herm/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.n2";
    expect(cap.asks[0]).toMatchObject({ doorsOnly: true, branch: null, wiki: "herm", prompt: `lares spirit om cold-reader stream=${at}` });
    expect(data(r)).toMatchObject({ decision: "launched", at });
    expect(fieldsOf(streamOf("reader.cold.n2"))).toMatchObject({ "msg-to": at, place: "herm-lanai", "doors-only": "true" });
    expect(h.calls.filter((c) => c.verb === "tiddler-put" && c.args["recipe"] === "forge")).toHaveLength(0);
    expect(error(await run(wakeMsg({ ...plain, bearing: "reader.cold.n3", branch: "bench/a/b" }), { launch: cap.launch })).code, "a bench asks a forge").toBe("forge-craft-unmatched");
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
    shrine("<<~ ahu slot=`#/intent`>>\n\nother orders for reader.cold.n2\n\n<<~/ahu>>");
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
    expect(fieldsOf(streamOf("reader.cold.n2"))).toMatchObject({ breath: "om", bench: "/forge/benches/bench-a", branch: "bench/cold-reader/reader.cold.n2", log: "/srv/logs/a.log" });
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
    expect(fieldsOf(streamOf("reader.cold.n13"))).toMatchObject({ breath: "om", bench: "/home/forge", kind: "thought" });
    expect(fieldsOf(streamOf("reader.cold.n13"))).not.toHaveProperty("branch");
    // The kind alone carries the grant, on the stream: the line speaks the stream alone.
    expect(asks[0]!.prompt).toBe(`lares spirit om cold-reader stream=${addressOf("reader.cold.n13")}`);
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
    expect(fieldsOf(streamOf("reader.cold.n2"))).toMatchObject({ bench: "/forge/benches/bench-b", branch: "bench/cold-reader/reader.cold.n2" });
  });
});

describe("the stream keys on the launch and carries it", () => {
  test("the stream names msg-from, caused-by, shrine, face and launch beside its words", async () => {
    h.face = 1;
    const pin = shrine();
    await run(summon("reader.cold.n2", pin, { model: "claude-fable-5-2" }));
    expect(fieldsOf(streamOf("reader.cold.n2"))).toMatchObject({
      "msg-to": addressOf("reader.cold.n2"), "msg-from": "hand", listenable: "summons", subscribable: "om", place: "forge-node", offerer: "hand", shrine: SHRINE, face: "1", model: "claude-fable-5-2", breath: "om", pid: "4242", "offered-as": "hand",
    });
    // THE WAKE RECORD'S RESIDUE BURNS: no tag, no `to`/`stream` pointer, number, launch hash or launched-* receipt rides the stream.
    const stream = fieldsOf(streamOf("reader.cold.n2"))!;
    expect(Object.keys(stream).filter((k) => /^(tags|to|stream|entry|instance|pet|launch-hash|launch-cap|forked|prompt|summoner-stream|launched.*|ask-.*|answered-round|refused-round|superseded)$/.test(k))).toEqual([]);
  });
  test("twice with differing params on two bearings: each stream carries its own flags and its own words, and the shrine hash stays fixed", async () => {
    const pin = shrine();
    const cap = stub();
    await run(summon("reader.cold.n2", pin, { model: "claude-fable-5-2", depth: "2" }), { launch: cap.launch });
    await run(summon("reader.cold.n3", pin, { model: "claude-sonnet-5", bench: "/srv/b" }), { launch: cap.launch });
    expect([...h.store.keys()].filter((t) => t.endsWith("-summoned"))).toEqual([]);
    expect(fieldsOf(streamOf("reader.cold.n2"))).toMatchObject({ shrine: SHRINE, offerer: "hand", model: "claude-fable-5-2", depth: "2" });
    expect(fieldsOf(streamOf("reader.cold.n3"))).toMatchObject({ shrine: SHRINE, model: "claude-sonnet-5" });
    expect(streamText("reader.cold.n2")).toContain("claude-cli claude-fable-5-2");
    expect(streamText("reader.cold.n3")).toContain("claude-cli claude-sonnet-5");
    expect(shrine()).toBe(pin);
    expect(cap.asks.map((a) => a.model)).toEqual(["claude-fable-5-2", "claude-sonnet-5"]);
  });
  test("the stream's words and msg fields land ahead of the launch", async () => {
    const pin = shrine();
    const seen: { stream: Record<string, string> | null; entries: number } = { stream: null, entries: 0 };
    await run(summon("reader.cold.n2", pin), { launch: async () => { seen.stream = { ...fieldsOf(streamOf("reader.cold.n2"))! }; seen.entries = streamText("reader.cold.n2").split("summoned by").length - 1; return { ok: true, pid: 1 }; } });
    expect(seen.stream).toMatchObject({ "msg-to": addressOf("reader.cold.n2"), subscribable: "om", shrine: SHRINE });
    expect(seen.stream!["breath"]).toBeUndefined();
    expect(seen.stream!["pid"]).toBeUndefined();
    expect(seen.entries).toBe(1);
  });
  test("a retry finds the stream breathing and starts no second body; a failed launch reads refused and the same line re-arms it", async () => {
    const pin = shrine();
    const failed = await run(summon("reader.cold.n2", pin), { launch: stub({ ok: false, code: "launch-cap-absent", message: "launch-cap-absent: nothing started" }).launch });
    expect(error(failed).code).toBe("launch-cap-absent");
    expect(error(failed).message).toContain(`lares msg to=cold-reader shrine=${SHRINE} bearing=reader.cold.n2`);
    expect(fieldsOf(streamOf("reader.cold.n2"))).toMatchObject({ breath: "refused", refused: "launch-cap-absent", why: "launch-cap-absent: nothing started" });
    const cap = stub();
    expect(data(await run(summon("reader.cold.n2", pin), { launch: cap.launch }))).toMatchObject({ decision: "launched", fork: { decision: "landed" } });
    expect(fieldsOf(streamOf("reader.cold.n2"))!["breath"]).toBe("om");
    expect(data(await run(summon("reader.cold.n2", pin), { launch: cap.launch }))).toMatchObject({ decision: "standing", breath: "om" });
    expect(cap.asks).toHaveLength(1);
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
  test("om shrine=… bearing=… (the older line) wakes on the pet's own stream on that bearing, read where the summons landed it", async () => {
    const pin = shrine();
    ownShrine();
    await run(summon("reader.cold.n2", pin, { model: "claude-fable-5-2", branch: "bench/example/reader.cold.n2" }));
    vi.stubEnv("LARES_SUMMONED", `${PET}@${addressOf("reader.cold.n2")}`);
    const r = await run(argv(["om", "cold-reader"], { shrine: pin, bearing: "reader.cold.n2" }));
    expect(r.exit).toBe(0);
    const text = String(data(r)["text"]);
    expect(text).toContain(`your stream: ${addressOf("reader.cold.n2")}`);
    expect(cardCall()).toContain(`at="""${addressOf("reader.cold.n2")}"""`);
    expect(cardCall()).toContain(`model="""claude-fable-5-2"""`);
    expect(text).not.toMatch(/cold-reader#[0-9]/);
  });
  test("a changed shrine stops nothing: the wake and another summons read it live", async () => {
    const pin = shrine();
    ownShrine();
    shrine("<<~ ahu slot=`#/intent`>>\n\nnew orders\n\n<<~/ahu>>");
    expect((await run(argv(["om", "cold-reader"], { shrine: pin, bearing: "reader.cold.n2" }))).exit).toBe(0);
    expect((await run(summon("reader.cold.n2", pin))).exit).toBe(0);
  });
});

describe("the return appends to the stream and joins the summoner's stream", () => {
  const S = "lar:///ha.ka.ba/memory/stream/";
  const HEAD = `${S}lares-alpha-00000001-coordinating`;
  const msgs = () => h.calls.filter((c) => c.verb === "msg");
  afterEach(() => { vi.unstubAllEnvs(); });

  test("the summons names its summoner as msg-from; stream= outranks the session's own; a malformed one refuses", async () => {
    h.store.set(HEAD, { fields: { stream: "lares-alpha", note: "coordinating" }, rev: 1 });
    h.store.set(`${S}tern-00000002-y`, { fields: { stream: "tern", note: "y" }, rev: 1 });
    const pin = shrine();
    const r = await run(summon("reader.cold.n2", pin), { summoned: () => "lares-alpha" });
    expect(streamText("reader.cold.n2")).toContain("summoned by lares-alpha");
    expect(fieldsOf(streamOf("reader.cold.n2"))).toMatchObject({ "msg-from": "lares-alpha" });
    expect(data(r)).toMatchObject({ summoner: "lares-alpha", offerer: "lares-alpha" });
    await run(summon("reader.cold.n3", pin, { stream: "tern" }), { summoned: () => "lares-alpha" });
    expect(streamText("reader.cold.n3")).toContain("summoned by tern");
    expect((await run(summon("reader.cold.n4", pin, { stream: "Tern" }))).exit).not.toBe(0);
    // A stream names the Spirit's pet by its grammar: a `#` breaks it and refuses, never strips (one meaning per symbol).
    expect((await run(summon("reader.cold.n4", pin, { stream: "tern#2" }))).exit).not.toBe(0);
    expect(msgs()).toHaveLength(0);
  });
  test("a return lands its words as the stream's last entry with returned, never a return record, and lands one msg on the summoner's stream", async () => {
    h.store.set(HEAD, { fields: { stream: "lares-alpha", note: "coordinating" }, rev: 1 });
    const pin = shrine();
    await run(summon("reader.cold.n2", pin), { summoned: () => "lares-alpha" });
    const record = `${M}residue/back-1`;
    h.store.set(record, { fields: { text: "three findings" }, rev: 1 });
    const before = new Set(h.store.keys());
    const back = await run(returning("reader.cold.n2", {}), { hand: SEAT, stdin: async () => "three findings" });
    expect(back.exit).toBe(0);
    expect(fieldsOf(streamOf("reader.cold.n2"))!["returned"]).toBe(NOW().toISOString());
    // The head keeps its brief; the return lands once as the stream's hum entry (ah.lands.as-its-own-entry).
    expect(streamText("reader.cold.n2")).not.toContain("return:");
    const entries = entriesOf("reader.cold.n2");
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ breath: "hum", bearing: "reader.cold.n2" });
    expect(entries[0]).not.toHaveProperty("writer");
    expect(String(entries[0]!["text"])).toBe("three findings");
    expect(closed(back)).toMatchObject({ edge: addressOf("reader.cold.n2"), offerer: "lares-alpha", decision: "put" });
    expect(msgs()[0]!.args).toMatchObject({ stream: "lares-alpha", to: "lares-alpha", about: addressOf("reader.cold.n2") });
    expect([...h.store.keys()].filter((t) => !before.has(t) && !t.startsWith(`${S}lares-alpha-`) && !t.startsWith(`${streamOf("reader.cold.n2")}/ah/`) && !t.includes("/msg/hear/"))).toEqual([]);
  });
  test("the body's own summons address names the stream; a hand's summons joins none", async () => {
    const pin = shrine();
    await run(summon("reader.cold.n5", pin));
    h.store.set(`${M}residue/back-5`, { fields: { text: "done" }, rev: 1 });
    vi.stubEnv("LARES_SUMMONED", `${PET}@${addressOf("reader.cold.n5")}`);
    const back = await run(returning(null, {}), { summoned: () => PET, stdin: async () => "done" });
    expect(closed(back)).toMatchObject({ edge: addressOf("reader.cold.n5") });
    expect(closed(back)["join"]).toMatchObject({ decision: "skipped", title: null });
  });
  test("a return no stream answers refuses return-streamless", async () => {
    h.store.set(`${M}residue/back-a`, { fields: { text: "done" }, rev: 1 });
    expect(error(await run(returning(null, {}), { summoned: () => PET, stdin: async () => "done" })).code).toBe("return-streamless");
  });
  test("a return whose name holds `#` refuses by the pet-name grammar, as any malformed pet does", async () => {
    const r = error(await run(argv(["hum", "cold-reader#00002"], { text: "done" })));
    expect(r.code).toBe("spirit-pet-malformed");
    expect(r.message).toContain("no `#`: `#` carries the slot");
    expect(r.message).not.toContain("handback cold-reader bearing");
  });
});

describe("an owed act is a stream tiddler (an-owed-act-is-a-stream-tiddler)", () => {
  const DRIVES = "!! The course entries this Spirit carries\n\n# ''The wake names its act.'' The narrow first cut of S7. · forge-boot";
  test("a summons wakes the stream its title names: act= rides nowhere, neither the stream's fields, its words, nor the line", async () => {
    const pin = shrine(ORDERS, DRIVES);
    const cap = stub();
    const r = await run(summon("reader.cold.n2", pin, { act: "The wake names its act" }), { launch: cap.launch });
    expect(r.exit).toBe(0);
    expect(cap.asks[0]!.prompt).toBe(`lares spirit om ${PET} stream=${addressOf("reader.cold.n2")}`);
    expect(fieldsOf(streamOf("reader.cold.n2"))!["act"]).toBeUndefined();
    expect(streamText("reader.cold.n2")).not.toContain("act ");
  });
  test("a returning hum naming landed=<sha> lays landed on the stream's own tiddler; its words stay prose", async () => {
    const pin = shrine(ORDERS, DRIVES);
    await run(summon("reader.cold.n2", pin));
    h.store.set(`${M}residue/back-act`, { fields: { text: "done" }, rev: 1 });
    const back = await run(returning("reader.cold.n2", { landed: "2061ada51" }), { stdin: async () => "done" });
    expect(back.exit).toBe(0);
    expect(data(back)["landed"]).toBe("2061ada51");
    expect(fieldsOf(streamOf("reader.cold.n2"))).toMatchObject({ landed: "2061ada51" });
    expect(h.store.get(COURSE_STREAM)!.fields["text"]).toBe(DRIVES);
  });
  test("a hum naming no head lays no landed; a malformed head refuses before the return lands", async () => {
    const pin = shrine(ORDERS, DRIVES);
    await run(summon("reader.cold.n2", pin, { note: "a word" }));
    h.store.set(`${M}residue/back-act`, { fields: { text: "done" }, rev: 1 });
    const back = await run(returning("reader.cold.n2", {}), { stdin: async () => "done" });
    expect(back.exit).toBe(0);
    expect(fieldsOf(streamOf("reader.cold.n2"))!["landed"]).toBeUndefined();
    expect(error(await run(returning("reader.cold.n2", { landed: "not-a-sha" }), { stdin: async () => "done" })).code).toBe("usage");
  });
});

describe("the island book alone reads a stream's authority, its labels as records", () => {
  const at = "lar://forge/ha.ka.ba/shrine/spirit/cold-reader/a.b.c";
  const book = islandBookOfRecords([{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }]);
  test("the word names a space by its recipe name; hostless reads here", () => {
    expect(spaceOrRefuse("forge", at, book)).toBe("forge");
    expect(spaceOrRefuse("default", at, book)).toBe("default");
    expect(spaceOrRefuse(null, at, book)).toBe("default");
  });
  test("a word naming a realm reads no wiki of it; a word the book binds none to refuses island-out-of-reach", () => {
    expect(() => spaceOrRefuse("elyncia", at, book)).toThrow(/island-out-of-reach: .*reaches \(default, forge\)/);
  });
});

describe("mantle.holds.intent: the shrine holds the intent, each stream's bearing clarifies an aspect of it", () => {
  const OWN = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
  const BEARING = "reader.cold.n7";
  const CHILD = `${OWN}/${BEARING}`;
  const ASPECT = `''Aspect.'' ${BEARING} clarifies ${PET}'s intent (Read PR 412 cold and hand back three findings.): it faces reader, meets it as cold, and carries n7.`;
  afterEach(() => { vi.unstubAllEnvs(); });
  /** The puts that write the child's words (a wake also lays its ewer wires there, a field alone). */
  const childPuts = () => h.calls.filter((c) => c.verb === "tiddler-put" && c.args["title"] === CHILD && typeof c.args["text"] === "string");

  test("RED: om bearing= makes the stream child, opening on the aspect its bearing clarifies, and wakes on it", async () => {
    ownShrine();
    const r = await run(argv(["om", PET], { bearing: BEARING }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(fieldsOf(CHILD)).toMatchObject({ text: ASPECT, breath: "om" });
    expect(cardCall()).toContain(`at="""${CHILD}"""`);
    expect(cardCall()).toContain(`words="""${ASPECT}`);
    expect(data(r)["summons"]).toMatchObject({ shrine: OWN, bearing: BEARING, stream: CHILD, instance: streamInstanceOf(PET, BEARING) });
    expect(cardCall()).not.toContain('seat="familiar"');
    // A familiar's session speaks its turn beside the bearing: the same stream breathes, and the card stays the familiar's.
    await run(argv(["om", PET], { bearing: BEARING, source: "startup" }));
    expect(cardCall()).toContain('seat="familiar"');
  });

  test("RED: a relaunch of the same pet and bearing on any model reads the same child and the same key, and rewrites nothing", async () => {
    ownShrine();
    const claude = await run(argv(["om", PET], { bearing: BEARING }));
    // The child now holds its body's words beside the aspect; a Codex relaunch (any model: om reads none) reads it as it stands.
    h.store.get(CHILD)!.fields["text"] = `${ASPECT}\nlanded the first act`;
    const codex = await run(argv(["om", PET], { bearing: BEARING }));
    expect(childPuts()).toHaveLength(1);
    expect(fieldsOf(CHILD)!["text"]).toBe(`${ASPECT}\nlanded the first act`);
    const keyOf = (r: { printed: Record<string, unknown> }) => (data(r)["summons"] as Record<string, unknown>)["instance"];
    expect(keyOf(codex)).toBe(keyOf(claude));
    // A summoned body on that stream (any launch cap: claude-cli, codex-cli) wakes on the same key the summons tag names.
    const body = await run(argv(["om", PET], { stream: CHILD }));
    expect(keyOf(body)).toBe(keyOf(claude));
    expect(streamTagOf(PET, BEARING)!.instance).toBe(keyOf(claude));
  });

  test("RED: no stream child stands under a shrine holding no intent, and a malformed bearing refuses as usage", async () => {
    h.carriers.set(OWN, "<<~ ahu slot=`#/intent`>>\n\n<<~/ahu>>\n<<~ ahu slot=`#/kulana`>>\n<<~/ahu>>");
    const r = await run(argv(["om", PET], { bearing: BEARING }));
    expect(error(r).code).toBe("spirit-intent-unseeded");
    expect(error(r).message).toContain(`lares spirit om ${PET} intent=`);
    expect(fieldsOf(CHILD)).toBeNull();
    ownShrine();
    expect(error(await run(argv(["om", PET], { bearing: "two.terms" }))).code).toBe("usage");
  });

  test("RED: a summons onto a shrine holding no intent refuses before anything lands; one onto a fresh stream opens it on its aspect", async () => {
    const blank = shrine("<<~ ahu slot=`#/intent`>>\n\n<<~/ahu>>");
    const cap = stub();
    const refused = await run(summon(BEARING, blank, { note: "first task" }), { launch: cap.launch });
    expect(error(refused).code).toBe("spirit-intent-unseeded");
    expect(cap.asks).toHaveLength(0);
    expect(fieldsOf(CHILD)).toBeNull();
    const pin = shrine();
    expect((await run(summon(BEARING, pin, { note: "first task" }), { launch: cap.launch })).exit).toBe(0);
    expect(streamText(BEARING).split("\n")[0]).toBe(`''Aspect.'' ${BEARING} clarifies lares-alpha's intent (Read PR 412 cold and hand back three findings.): it faces reader, meets it as cold, and carries n7.`);
    expect(streamText(BEARING)).toContain("first task");
    expect(streamText(BEARING)).not.toContain("errand");
  });
});
