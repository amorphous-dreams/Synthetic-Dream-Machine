/**
 * spirit-summon.test.ts — the stream half of a wake and a return at the terminal: om on a stream's address, the waking card's one
 * render, the hum asking the breath card, the island book, and a bearing opening its own stream.
 */
import { readFileSync } from "node:fs";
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
      const shelved = h.store.get(title), island = /^lar:\/\/(herm|forge)\//.exec(shelved?.fields["msg-to"] ?? (shelved?.fields["cap"] === undefined ? "" : "lar://forge/"))?.[1];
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
    if (verb === "call" && args["verb"] === "lar:///face.spirit.breathes" && (args["params"] as Record<string, unknown>)["breath"] === "hum") {
      // THE RETURN CARD'S ANSWER, STUBBED (the card's own proof stands in `@lararium/tw5` `tests/spirit-return-card.test.ts`): it
      // answers where the stream rests in the wiki the address names, and stays empty anywhere else. It moves nothing here.
      const address = String((args["params"] as Record<string, unknown>)["title"]), [, island = "", rest] = /^lar:\/\/([^/]*)\/(.*)$/.exec(address)!;
      const held = h.store.get(`lar:///${rest}`)?.fields;
      const rests = held !== undefined && (held["cap"] === undefined ? "" : "forge") === island;
      return rests ? { ...faced, wrote: [`lar:///${rest}`], human: `returned: ${address}` } : { ...faced, wrote: [], human: "" };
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

import { cmdSpirit } from "../src/commands/spirit.js";
import { spaceOrRefuse } from "../src/commands/spirit-summon.js";
import { islandBookOfRecords, islandLabelTitle } from "@lararium/mesh/spirit-summons";
import { seatLabelRead } from "../src/island-book-door.js";
// The worn face's daemon wiki holds the plugin's shipped labels; the door reads them so (island-book-door.ts).
seatLabelRead(async () => [{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }]);
import { COMMANDS } from "../src/bin/lares.js";
import { streamInstanceOf } from "@lararium/mesh/spirit-summons";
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
/** The pet's own shrine standing whole, so a wake on its stream reads it live. */
const ownShrine = (): void => { h.carriers.set(OWN_SHRINE, `${ORDERS}\n<<~ ahu slot=\`#/kulana\`>>\n<<~/ahu>>`); };
/** The stream a summons on this bearing lands, as its address crosses into the forge island (wake.burns.into-the-stream). */
const addressOf = (bearing: string): string => `lar://forge/ha.ka.ba/shrine/spirit/${PET}/${bearing}`;
/** A stream standing as a wake leaves it (lar:///engine.msg.wakes): its orders on the page, breathing owed. */
const lay = (bearing: string, fields: Record<string, string> = {}): void => {
  h.store.set(streamOf(bearing), { fields: { text: "Read PR 412 cold.", breath: "owed", cap: "claude-cli", "msg-from": "hand", ...fields }, rev: 1 });
};
const returning = (bearing: string | null, options: Record<string, string>) => argv(["hum", PET], { ...(bearing === null ? {} : { bearing }), ...options });

const argv = (positional: string[], options: Record<string, string> = {}): ParsedArgs =>
  ({ command: "spirit", positional, options, flags: { json: true } } as unknown as ParsedArgs);

async function run(args: ParsedArgs, seams: Record<string, unknown> = {}): Promise<{ exit: number; printed: Record<string, unknown> }> {
  const chunks: string[] = [];
  const out = vi.spyOn(process.stdout, "write").mockImplementation(((c: unknown) => { chunks.push(String(c)); return true; }) as never);
  const log = vi.spyOn(console, "log").mockImplementation((...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); });
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const exit = await cmdSpirit(args, { now: NOW, hand: HAND, summoned: () => null, ...seams });
    return { exit, printed: JSON.parse(chunks.join("").trim().split("\n").at(-1)!) as Record<string, unknown> };
  } finally { out.mockRestore(); log.mockRestore(); err.mockRestore(); }
}
const data = (r: { printed: Record<string, unknown> }) => r.printed["data"] as Record<string, unknown>;
const error = (r: { printed: Record<string, unknown> }) => r.printed["error"] as { code: string; message: string };
/** What the one return door answers of the summons edge it closed (`data.edge`; null where no edge names the instance). */
/** Each ask the terminal made of the return card: the address, the words and the head it named. */
const returns = () => h.calls.filter((c) => c.verb === "call" && c.args["verb"] === "lar:///face.spirit.breathes").map((c) => c.args["params"]);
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

describe("the spirit door keeps no summon", () => {
  test("summon leaves the spirit door's verbs: the grammar refuses it as any unknown verb", async () => {
    const entry = COMMANDS.find((c) => c.name === "spirit")!;
    expect(entry.verbs).not.toContain("summon");
    expect(entry.verbs).not.toContain("handback");
    expect(entry.verbs).toContain("hum");
    expect(error(await run(argv(["summon", PET], { shrine: shrine(), bearing: "reader.cold.n2" }))).code).toBe("usage");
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
    expect(text).toContain(`No waking card stands: the template rendered nothing in this wiki. Read it whole: lares get title='${addressOf("reader.cold.n2")}' aperture=arc`);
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
    expect(text).not.toContain("No waking card stands");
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
    expect(String(data(om)["text"])).toContain(`No waking card stands: ${why}. Read it whole: lares get title='${addressOf("reader.cold.n2")}' aperture=arc`);
  });
  test("a stream of another pet's shrine refuses as usage, and a shrine no carrier answers refuses shrine-unknown", async () => {
    expect(error(await run(argv(["om", PET], { stream: `${SHRINE}/reader.cold.n2` }))).code).toBe("usage");
    expect(error(await run(argv(["om", PET], { stream: STREAM }))).code).toBe("shrine-unknown");
  });
});

describe("the wake reads its own stream live, no pin held", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  test("om on a stream another wiki holds reads its page there and hands the card its model", async () => {
    ownShrine();
    lay("reader.cold.n2", { model: "claude-fable-5-2" });
    const r = await run(argv(["om", PET], { stream: addressOf("reader.cold.n2") }));
    expect(r.exit).toBe(0);
    const text = String(data(r)["text"]);
    expect(text).toContain(`Read it whole: lares get title='${addressOf("reader.cold.n2")}' aperture=arc`);
    expect(cardCall()).toContain(`at="""${addressOf("reader.cold.n2")}"""`);
    expect(cardCall()).toContain(`model="""claude-fable-5-2"""`);
    expect(text).not.toMatch(/cold-reader#[0-9]/);
  });
});

describe("the return appends to the stream and joins the summoner's stream", () => {
  const S = "lar:///ha.ka.ba/memory/stream/";
  const msgs = () => h.calls.filter((c) => c.verb === "msg");
  afterEach(() => { vi.unstubAllEnvs(); });

  test("a return asks the card once, at home first and then where the stream rests, and prints its answer; the terminal writes no record and sends no msg", async () => {
    shrine();
    lay("reader.cold.n2", { "msg-from": "lares-alpha" });
    const before = new Set(h.store.keys());
    h.calls.length = 0;
    const back = await run(returning("reader.cold.n2", {}), { hand: SEAT, stdin: async () => "three findings" });
    expect(back.exit).toBe(0);
    expect(returns()).toEqual([{ title: streamOf("reader.cold.n2"), words: "three findings", breath: "hum" }, { title: addressOf("reader.cold.n2"), words: "three findings", breath: "hum" }]);
    expect(data(back)).toMatchObject({ stream: addressOf("reader.cold.n2"), said: `returned: ${addressOf("reader.cold.n2")}` });
    expect([msgs(), h.calls.filter((c) => c.verb === "tiddler-put"), [...h.store.keys()].filter((t) => !before.has(t))]).toEqual([[], [], []]);
  });
  test("the body's own summons address names the stream, so the card hears one ask", async () => {
    shrine();
    lay("reader.cold.n5", { "msg-from": "lares-alpha" });
    vi.stubEnv("LARES_SUMMONED", `${PET}@${addressOf("reader.cold.n5")}`);
    h.calls.length = 0;
    const back = await run(returning(null, {}), { summoned: () => PET, stdin: async () => "done" });
    expect(data(back)).toMatchObject({ stream: addressOf("reader.cold.n5") });
    expect(returns()).toEqual([{ title: addressOf("reader.cold.n5"), words: "done", breath: "hum" }]);
  });
  test("a return no stream answers refuses return-streamless", async () => {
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
  test("a returning hum hands landed=<sha> to the card, and none where the line names none; a malformed head refuses before any ask", async () => {
    shrine(ORDERS, DRIVES);
    lay("reader.cold.n2", { "msg-from": "lares-alpha" });
    h.calls.length = 0;
    expect((await run(returning("reader.cold.n2", { landed: "2061ada51" }), { stdin: async () => "done" })).exit).toBe(0);
    expect((await run(returning("reader.cold.n2", {}), { stdin: async () => "done" })).exit).toBe(0);
    expect(returns().filter((p) => String((p as Record<string, unknown>)["title"]).startsWith("lar://forge/"))).toEqual([{ title: addressOf("reader.cold.n2"), words: "done", breath: "hum", landed: "2061ada51" }, { title: addressOf("reader.cold.n2"), words: "done", breath: "hum" }]);
    h.calls.length = 0;
    expect(error(await run(returning("reader.cold.n2", { landed: "not-a-sha" }), { stdin: async () => "done" })).code).toBe("usage");
    expect([returns(), h.store.get(COURSE_STREAM)!.fields["text"]]).toEqual([[], DRIVES]);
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

});
