/**
 * affordance-derive — the affordance floor, derived from canon through the skin templates at the reader, never baked.
 *
 * A reader that answers before (or without) a vessel (the terminal's argv check and help, the MCP seat's tool words) reads the
 * floor this module derives: an engine kindled from the genesis seed's own fire (the TW5 core and both skins, by CID) holds the
 * canon carriers, and the derivation reads their rows and renders the two wholes a reader prints (`cli`, `mcp`). A vessel, node
 * or browser, reads its own stack and never this floor. `affordance-floor.ts` keys and memoizes it; nothing ships it.
 *
 * WHAT IT HOLDS: per carrier its frame check (`bcc`), `role`, the `cli` and `mcp` wholes, the mcp parameter words, `takes`,
 * `kinds` and `calls` per surface, and the resolved `#/loop` rows; per surface the routes (`routesOf`, the rule the live stack
 * reads by); per CLI door its addresses, brief and help; the `lares help` index; the oracle shelves; a content hash.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { bccOf, headUriOf } from "@lararium/memetic-frame";
import { AFFORDANCE_TAG, AFFORD_SLOTS, addressOfTitle, bareAddressOf, type AffordSurface } from "./affordance-rows.js";
import { routesOf, rowsOf, skinRows, type TextOf } from "./affordance-read.js";
import { KIND_RE, ORACLE_SHELF_PREFIX } from "@lararium/mesh/oracle-cast";
import { kaheaTarget } from "@lararium/mesh/oracle-loop";
import type { TW5Engine } from "./tw5-vm.js";
import { AFFORDANCE_PACK_TITLE, type AffordancePack, type AffordancePackCarrier, type AffordancePackShelf } from "./affordance-pack.js";

const SKIN = (surface: string): string => `lar:///ha.ka.ba/lararium/tw5/afford/skin/${surface}`;
const INDEX = "lar:///ha.ka.ba/lararium/tw5/afford/index";

/** Every `.mem` under a directory, sorted, so one tree bakes one byte string on any filesystem. */
function memFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith(".mem")) out.push(full);
    }
  };
  if (existsSync(dir)) walk(dir);
  return out;
}

/** The text of one record the engine holds, `undefined` where it holds none. */
const textOfEngine = (engine: TW5Engine): TextOf => (title) => {
  const fields = (engine.wiki.getTiddler(title) as { fields?: Record<string, unknown> } | undefined)?.fields;
  return fields === undefined ? undefined : String(fields["text"] ?? "");
};

const lines = (text: string): string[] => {
  const out = text.replace(/\r\n/g, "\n").split("\n");
  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  return out;
};


/** A shelf index's path under a canon source: `.../library/oracles/<kind>/index.mem`. */
const SHELF_INDEX = /\/library\/oracles\/([a-z0-9]+(?:-[a-z0-9]+)*)\/index\.mem$/;

/** A `has` row line, as a law slot writes one. */
const HAS_LINE = /^<<~?\s*has\s/;

/**
 * The act shape a carrier's `#/loop` names, resolved: the `has` rows of the law slot its `kahea` calls (or its own rows, where
 * it carries them inline); empty where the carrier declares no loop or the law slot stands nowhere in the bake.
 */
function resolvedLoop(textOf: TextOf, title: string): string[] {
  const carried = textOf(`${title}#/loop`);
  if (carried === undefined) return [];
  const call = kaheaTarget(carried);
  const text = call ? textOf(`${call.uri}${call.slot ?? "#/loop"}`) ?? "" : carried;
  return lines(text).map((l) => l.trim()).filter((l) => HAS_LINE.test(l));
}

/** Lay carrier texts into an engine through its own deserializer; each root's frame check, by title. */
export function ingestTexts(engine: TW5Engine, texts: readonly string[]): Map<string, string | null> {
  const bccs = new Map<string, string | null>();
  for (const text of texts) {
    const uri = headUriOf(text);
    if (!uri) continue;
    engine.ingestCarrier(uri, text);
    bccs.set(uri, bccOf(text));
  }
  return bccs;
}

/**
 * Derive the floor from an engine that holds canon (laid by `ingestTexts`, or set off a floor doc's records); `bccs` names each
 * root's frame check where the loader read one, and every title the engine holds counts as read.
 */
export function deriveAffordanceFloor(engine: TW5Engine, bccs: ReadonlyMap<string, string | null> = new Map()): AffordancePack {
  const textOf = textOfEngine(engine);
  const tagged = engine.wiki.filterTiddlers(`[all[tiddlers]tag[${AFFORDANCE_TAG}]sort[]]`).filter((t) => addressOfTitle(t) !== null);
  const render = (surface: string, title: string, variables: Record<string, string>): string[] =>
    lines(engine.wiki.renderTiddler("text/plain", SKIN(surface), { variables: { currentTiddler: title, ...variables } }));

  const carriers: Record<string, AffordancePackCarrier> = {};
  // THE ROUTES READ BY THE ONE RULE THE LIVE STACK READS BY (`routesOf`): the bake runs it over canon's carriers, so the floor a
  // sleeping vessel answers from and a standing vessel's own stack derive spelling to address alike.
  const derived = routesOf(textOf, tagged, { has: (t) => textOf(t) !== undefined });
  // ONE DOOR, ONE ADDRESS: two carriers claiming one spelling refuse the bake by name (witness W1's red, at the source).
  const twice = derived.twice[0];
  if (twice !== undefined) {
    throw new Error(`affordance-door-claimed-twice: ${twice.surface} \`${twice.spelling}\` skins both ${twice.addresses[0]} and ${twice.addresses[1]}; one door names one address`);
  }
  const routes: Record<string, Record<string, string>> = derived.routes;
  /** Each address's own cli spelling (its skin row's `spells/`), apart from the `also/` spellings routed beside it. */
  const ownCli = new Map<string, string>(Object.entries(derived.own));
  /** The cli spellings whose skin row reads `door/part`: one verb of a door whose other verbs keep the door's own table. */
  const partCli = new Set<string>(derived.part);
  for (const title of tagged) {
    const address = addressOfTitle(title)!;
    // THE CARRIER THAT ANSWERS: the one `carrierOf` seats bakes.
    if (derived.carriers[address] !== title) continue;
    // ONE CLOSED SLOT SET: a carrier slot the set never names would bake silently unrendered, so it refuses the bake by name.
    const children = engine.wiki.filterTiddlers(`[prefix[${title}#/]]`);
    for (const child of children) {
      const slot = `#/${child.slice(title.length + 2).split("/")[0]}`;
      if (!(AFFORD_SLOTS as readonly string[]).includes(slot)) {
        throw new Error(`affordance-slot-unknown: ${title} holds ${slot}, outside the closed slot set (${AFFORD_SLOTS.join(" · ")}); rename the slot or name it in lar:///ha.ka.ba/lares/api/pono/affordance and AFFORD_SLOTS together`);
      }
    }
    // ONE KEYSPACE: an arg named for a key the one act sigil spends (`act`, `emote`, get, put, delete, rename) rides the nested
    // form, its home inside act= (`renderCall`, course/sigil-calls-nest), so it bakes as any other arg.
    const role = String((engine.wiki.getTiddler(title) as { fields?: Record<string, unknown> } | undefined)?.fields?.["role"] ?? "");
    const renders: Record<string, Record<string, readonly string[]>> = {};
    // THE TWO WHOLES A READER PRINTS: `lares help` reads the cli whole, the seat's tool words the mcp whole; a face renders live.
    for (const surface of ["cli", "mcp"] as const) renders[surface] = { whole: render(surface, title, { depth: "whole" }) };
    const params: Record<string, string> = {};
    for (const row of rowsOf(textOf, title, "#/takes", "mcp")) {
      if (row["entity"] !== "arg") continue;
      params[String(row["spell"])] = render("mcp", title, { depth: "param", arg: String(row["name"]) }).join(" ");
    }
    const takes: Record<string, string[]> = {};
    const kinds: Record<string, Record<string, string>> = {};
    const calls: Record<string, string[]> = {};
    for (const row of skinRows(textOf, title)) {
      const surface = row.name as AffordSurface;
      if (!(surface in routes)) continue;
      // A positional arg (`seat/N`) rides no flag: the door row's `accepts` names flags alone, so W2 reads these apart.
      const flagged = rowsOf(textOf, title, "#/takes", surface).filter((r) => r["entity"] === "arg" && r["positional"] !== true);
      takes[surface] = flagged.map((r) => String(r["spell"]));
      // THE KIND RIDES THE PACK AS THE ROW STATES IT: the terminal reads it here and infers none from a missing `takes/`.
      kinds[surface] = Object.fromEntries(flagged.map((r) => [String(r["spell"]), r["kind"] === "switch" ? "switch" : typeof r["value"] === "string" ? r["value"] : "value"]));
      calls[surface] = [
        ...rowsOf(textOf, title, "#/shows", surface).flatMap((r) => (typeof r["call"] === "string" && r["foreign"] !== true ? [r["call"]] : [])),
        ...rowsOf(textOf, title, "#/refuses", surface).flatMap((r) => (typeof r["cure"] === "string" && r["foreign"] !== true ? [r["cure"]] : [])),
      ];
    }
    const loop = resolvedLoop(textOf, title);
    carriers[address] = { title, bcc: bccs.get(title) ?? null, role, renders, params, takes, kinds, calls, ...(loop.length > 0 ? { loop } : {}) };
  }

  // A CLI door gathers every address whose cli skin spells beneath it: one address renders its whole, several an index. A
  // spelling whose skin row reads `door/part` routes to its carrier (its own help reads the carrier's whole) and gathers no
  // door entry: the door's other verbs keep the door's own table, and the door flips whole once every verb holds a carrier. An
  // address spelling (`lares lar:///carriage.bag.moves`) names its own call and gathers no door: `lares help <address>` reads
  // the carrier whole through its route.
  const doors: Record<string, { addresses: string[]; brief: string; help: string[] }> = {};
  for (const [spelling, address] of Object.entries(routes["cli"]!).sort(([a], [b]) => a.localeCompare(b))) {
    if (partCli.has(spelling) || spelling.startsWith("lar:///")) continue;
    const door = spelling.split(/\s+/)[0]!;
    const entry = (doors[door] ??= { addresses: [], brief: "", help: [] });
    if (!entry.addresses.includes(address)) entry.addresses.push(address);
  }
  for (const [door, entry] of Object.entries(doors)) {
    if (entry.addresses.length === 1) {
      const c = carriers[entry.addresses[0]!]!;
      entry.brief = c.role;
      entry.help = [...c.renders["cli"]!["whole"]!];
    } else {
      entry.brief = briefOf(door, entry.addresses.map((a) => carriers[a]!.role), spellingsOf(routes["cli"]!, entry.addresses));
      // AN `also` SPELLING STANDS IN THE DOOR'S ACCOUNT: the index lists each address by its own spelling, so a second word for
      // one act (an `also/` alias beside its twin) names itself here, or the door answers a verb its help never says.
      const also = Object.entries(routes["cli"]!)
        .filter(([s, a]) => entry.addresses.includes(a) && ownCli.get(a) !== s)
        .sort(([x], [y]) => x.localeCompare(y))
        .map(([s, a]) => `  lares ${s}  (${ownCli.get(a) ?? bareAddressOf(a)!})`);
      entry.help = [
        ...lines(engine.wiki.renderTiddler("text/plain", INDEX, { variables: { surface: "cli", pattern: sharedPattern(entry.addresses) } })),
        ...(also.length > 0 ? ["", "Also spelled:", ...also] : []),
        "",
        `Read one: lares help ${door} <verb>`,
      ];
    }
  }
  // A WORD SEVERAL CARRIERS SHARE BY A `by/` CHOICE (`get`: `by/title`, `by/filter`) claims no route, yet it stands one door whose
  // every affordance holds a carrier: the door gathers each choice, its help leading with the spine each choice reads (the
  // default's first), then each carrier's whole, so `lares help get` reads its carriers and holds no registry entry.
  for (const [spelling, choices] of Object.entries(derived.chosen.cli).sort(([a], [b]) => a.localeCompare(b))) {
    const door = spelling.split(/\s+/)[0]!;
    if (spelling !== door || doors[door] !== undefined) continue;
    const present = [...choices]
      .filter((c) => carriers[c.address] !== undefined)
      .sort((a, b) => Number(b.default === true) - Number(a.default === true) || a.address.localeCompare(b.address));
    if (present.length === 0) continue;
    const spines = present.map((c) => `${door} ${c.by}=<${c.by}>`);
    doors[door] = {
      addresses: present.map((c) => c.address),
      brief: briefOf(door, present.map((c) => carriers[c.address]!.role), spines),
      help: [`usage: ${spines.map((s) => `lares ${s} [name=value…]`).join("  ·  ")}`, ...present.flatMap((c) => ["", ...carriers[c.address]!.renders["cli"]!["whole"]!])],
    };
  }
  const index = { cli: lines(engine.wiki.renderTiddler("text/plain", INDEX, { variables: { surface: "cli", pattern: "" } })) };

  // THE LIBRARY SHELVES: each shelf index the bake read, keyed by its kind, with the method its record declares.
  const shelves: Record<string, AffordancePackShelf> = {};
  for (const title of engine.wiki.filterTiddlers(`[all[tiddlers]prefix[${ORACLE_SHELF_PREFIX}]suffix[/index]]`)) {
    const kind = title.startsWith(ORACLE_SHELF_PREFIX) && title.endsWith("/index") ? title.slice(ORACLE_SHELF_PREFIX.length, -"/index".length) : "";
    if (!KIND_RE.test(kind)) continue;
    const method = String((engine.wiki.getTiddler(title) as { fields?: Record<string, unknown> } | undefined)?.fields?.["method"] ?? "").trim();
    if (method !== "") shelves[kind] = { title, method };
  }


  const body = { title: AFFORDANCE_PACK_TITLE, carriers, routes, doors, index, shelves };
  const hash = `sha256-${createHash("sha256").update(canonicalJson(body)).digest("hex")}`;
  return { title: AFFORDANCE_PACK_TITLE, hash, carriers, routes, doors, index, shelves };
}

/**
 * What a door's index lists: the wildcard its addresses share (their common leading terms, then `*`: `engine.law.*`,
 * `oracle.*`) where they share both t1 and t2; otherwise the addresses themselves, named one by one, so a door whose verbs
 * reach several facets (`carriage.record.*`, `carriage.bag.*`) never lists a carrier another door will own.
 */
function sharedPattern(addresses: readonly string[]): string {
  const terms = addresses.map((a) => bareAddressOf(a)!.split("."));
  const shared: string[] = [];
  for (let i = 0; i < 2; i++) {
    const t = terms[0]![i]!;
    if (!terms.every((x) => x[i] === t)) break;
    shared.push(t);
  }
  return shared.length === 2 ? `${shared.join(".")}.*` : addresses.map((a) => bareAddressOf(a)!).join(" ");
}

/** Every cli spelling that routes to one of the addresses, sorted. */
function spellingsOf(cli: Readonly<Record<string, string>>, addresses: readonly string[]): string[] {
  return Object.entries(cli).filter(([, a]) => addresses.includes(a)).map(([s]) => s).sort();
}

/** The carrier's width law (api/pono/affordance#/residency): a role holds 72 characters or fewer, so its line reads whole. */
const ROLE_WIDTH = 72;

/**
 * A door's brief, the list's one line for the door (progressive display: one line per door, depth per unfold, no screen
 * budget): its carriers' roles joined where the join holds the role's width law, else every verb the door answers (the
 * spellings' tails, sorted), named whole; `lares help <door>` unfolds the rest.
 */
export function briefOf(door: string, roles: readonly string[], spellings: readonly string[]): string {
  const joined = roles.join(" · ");
  if (joined.length <= ROLE_WIDTH) return joined;
  return [...new Set(spellings.map((s) => s.slice(door.length).trim()).filter(Boolean))].join(" · ");
}

/** JSON with every object's keys sorted, two-space indent, one trailing newline: the pack's canonical bytes. */
export function canonicalJson(value: unknown): string {
  const sort = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(sort)
      : v !== null && typeof v === "object" ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, sort((v as Record<string, unknown>)[k])]))
        : v;
  return `${JSON.stringify(sort(value), null, 2)}\n`;
}

/** The affordance law meme: it owns the shared `#/takes/*` slots every carrier calls by `kahea`, so it rides the bake. */
const AFFORDANCE_LAW = "lar:///ha.ka.ba/lares/api/pono/affordance";
const API_TAG_LINE = new RegExp(`^tags\\s*=.*"${AFFORDANCE_TAG.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}"`, "m");

/** A text the bake reads as an act: its meta tags wear the API root, or it holds the affordance law itself. */
const readsAsAct = (text: string): boolean => API_TAG_LINE.test(text) || headUriOf(text) === AFFORDANCE_LAW;

/**
 * The texts a bake reads: every `.mem` under the canon source naming the type tag, then the named extra files, then every
 * library shelf's index (whose `method` the consult reads).
 */
export function canonTexts(bags: string, extra: readonly string[] = []): string[] {
  const files = memFiles(bags);
  const all = [...files, ...extra].map((f) => readFileSync(f, "utf8"));
  const carriers = all.filter(readsAsAct);
  // A LAW A CARRIER CALLS JOINS THE DERIVATION: a slot's `kahea` names a meme (the oracle loop's rows) that wears no API tag of
  // its own, so each called meme joins, and the memes it calls in turn, until no new one stands.
  const called = new Set<string>();
  const callsOf = (text: string): string[] => [...text.matchAll(/<<~\s*kahea\s+uri=`([^`#]+)(?:#[^`]*)?`\s*>>/g)].map((m) => m[1]!);
  for (let grew = true; grew;) {
    grew = false;
    for (const text of carriers) for (const uri of callsOf(text)) called.add(uri);
    for (const text of all) if (!carriers.includes(text) && called.has(headUriOf(text) ?? "")) { carriers.push(text); grew = true; }
  }
  const shelves = files.filter((f) => SHELF_INDEX.test(f.split(path.sep).join("/"))).map((f) => readFileSync(f, "utf8")).filter((t) => !readsAsAct(t));
  return [...carriers, ...shelves];
}
