/**
 * wire-pass: KILO'S `wire` PASS, THE PAPALOHE LEG (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo #/passes `wire`). A pure
 * pass behind ports: for each changed uri, every papalohe wire whose SOURCE end names that uri lands ONE msg record under its
 * TARGET instance (`<toUri>/msg/<subscribable>/<wire-slug>`), written only where it lacks (a msg already carrying the source's
 * head stands). The pass reads the reaction router's graph through a port (`WireGraph`); the router keeps the graph and its
 * observation event, and the pass alone delivers (ruling lar:///ha.ka.ba/memory/rulings/2026-12-15-papalohe-wire-lands; the seat
 * decided by ahi-nalu 2026-12-16 under "everywhere loaded, locally awake").
 *
 * THE POINTER STATES THE INTENT. The pass wakes only where the wiki's kilo pointer names `wire`, so a wiki that holds wires and a
 * pointer naming no `wire` would deliver nothing, silently. The router (which loads and keeps the graph in every wiki) stands the
 * witness: `wireWitness` lays `WIRE_DARK` aloud while the graph holds a wire and the pointer omits `wire`, and clears it when
 * either moves. It imports only the leaf `papalohe-cross.ts` (the crossing's pure shapes), so the router and kilo both bundle it
 * without dragging the other along.
 *
 * THE CROSSING RIDES THIS PASS (no crossing hand; lar:///ha.ka.ba/memory/rulings/addressing-reads-as-one #triad): a wire whose target
 * names an island lands its msg HERE carrying `place`, and the same pass fires the one Path M verb through its `cross` port and lays
 * the receipt (`crossed` or `unreached`) in the same write.
 */
import { crossingAsk, VERSE_EVENT, type CrossingEvent, type SpaceOf } from "./papalohe-cross.js";
import { qualifiedLarOf, realmOfRecord } from "@lararium/mesh/realm-prefix";

/** The pass's name in a kilo pointer's `passes`. */
export const WIRE_PASS = "wire";
/** The kilo pointer's title (kilo-place.ts `KILO_POINTER`, repeated so this leaf imports nothing). */
export const KILO_POINTER = "lar:///ha.ka.ba/lararium/kau/kilo";
/** The segment that seats a wire's msgs under its target instance's address. */
export const PAPALOHE_MSG_SEGMENT = "/msg/";
/** Stands aloud while this wiki holds a papalohe wire and its pointer names no `wire` pass: delivery would go dark. */
export const WIRE_DARK = "lar:///ha.ka.ba/lararium/kilo/wire-dark";

/**
 * One wire as the pass reads it (the mesh's `ReactionBinding`, narrowed to what delivery needs). A ONE-SHOT wire (`msg-wire.ts`, a
 * hand's `lares msg`) names `once`, the drop it carries (its head, so its msg keys by it and lands once, never overwritten by the
 * next drop), and `carry`, fields the msg takes beside the shape (never `text`).
 */
export interface WireBinding {
  readonly fromUri: string; readonly toUri: string; readonly listenable: string; readonly subscribable: string;
  readonly once?: string; readonly carry?: Readonly<Record<string, string>>;
}

/** The router's graph, as the pass reads it: the source index and the whole wire list. */
export interface WireGraph {
  bindingsFrom(uri: string): readonly WireBinding[];
  readonly bindings: readonly WireBinding[];
}

/** The reads and writes the pass takes: raw fields (a TW5 tiddler's own), so a head reads the same on every peer. */
export interface WireWiki {
  fields(title: string): Readonly<Record<string, unknown>> | undefined;
  put(fields: Record<string, unknown>): void;
  remove?(title: string): void;
}

/** cyrb53: a small synchronous 53-bit string hash, the same on every island, so peers name the same head the same way. */
export function hash53(text: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

/**
 * A record's head: a hash over its fields as they stand (sorted, `modified` and `created` left out, since a clock stamp names no
 * new content). The same content gives the same head on every peer; a rewrite of identical content gives no new head.
 */
export function sourceHead(fields: Readonly<Record<string, unknown>>): string {
  const keys = Object.keys(fields).filter((k) => k !== "modified" && k !== "created").sort();
  const flat = keys.map((k) => {
    const v = fields[k];
    return `${k}\0${Array.isArray(v) ? v.join("\u0001") : v instanceof Date ? v.toISOString() : String(v)}`;
  });
  return hash53(flat.join("\0\0"));
}

/**
 * The msg title one wire writes: under the target instance, keyed by the target's INPUT pin and a slug of the source end, so
 * two sources wired into one pin keep two msgs and one wire keeps exactly one (its next head overwrites the read one).
 */
export function papaloheMsgTitle(b: Pick<WireBinding, "fromUri" | "toUri" | "listenable" | "subscribable" | "once">): string {
  return `${b.toUri}${PAPALOHE_MSG_SEGMENT}${b.subscribable}/${hash53(`${b.fromUri}\0${b.once ?? b.listenable}`)}`;
}

/**
 * THE CROSSING: a wire end naming another space (`lar://<slug>/<path>`, lar:///ha.ka.ba/memory/rulings/addressing-reads-as-one)
 * reads as its local address (`lar:///<path>`) at `place` `<slug>`. A realm prefix rides beside the authority
 * (`<realm>:lar://<slug>/<path>`, lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing), read through the one parser
 * (`@lararium/mesh` `readQualifiedLar`): a prefix naming the wiki's own realm (`realm`, the source record's `namespace`) strips; a
 * prefix naming any other owner keeps it in `place` (`<owner>:<slug>`), for the island book to reach or leave unreached aloud. A
 * hostless end, a speaker's session form and a word reading as no lar URI answer null: it rests in this wiki, and its msg lands
 * here. Pure.
 */
export function crossingOf(uri: string, realm: string | null = null): { readonly place: string; readonly local: string } | null {
  const lar = qualifiedLarOf(uri);
  if (lar === null || lar.slug === null || lar.who !== null) return null;
  const place = lar.owner === null || lar.owner === realm ? lar.slug : `${lar.owner}:${lar.slug}`;
  return { place, local: `lar:///${lar.path}${lar.fragment === null ? "" : `#${lar.fragment}`}` };
}

/**
 * THE CROSSING PORT: the island book's read (`spaceOf`, the one book: `@lararium/mesh` `spaceOfIsland`) and the verse event's fire
 * (`fire`, the wiki's `dispatchEvent`). A pass standing without it lands a crossing msg carrying `place` and fires nothing.
 */
export interface WireCross { readonly spaceOf: SpaceOf; fire(type: typeof VERSE_EVENT, event: CrossingEvent): void }

/**
 * Deliver the wires of one changed uri: one msg under each target, only where it lacks. A target on another island lands its msg
 * HERE, under the target's local address, carrying `place` (the island word), and, where the `cross` port stands, the same pass
 * fires ONE Path M verb carrying that msg to the space the island book reads for the word and lays `crossed` (the head carried) on
 * it; a word the book binds no space to lays `unreached` aloud and fires nothing. No pass writes past its own wiki: the far space
 * hears the put as its own wave. Answers the titles it wrote.
 */
export function deliverWires(wiki: WireWiki, graph: Pick<WireGraph, "bindingsFrom">, uri: string, cross?: WireCross): string[] {
  const source = wiki.fields(uri);
  if (!source) return [];
  const head = sourceHead(source);
  const realm = realmOfRecord(source);
  const written: string[] = [];
  for (const b of graph.bindingsFrom(uri)) {
    if (b.toUri === uri) continue;
    const crossing = crossingOf(b.toUri, realm);
    const to = crossing?.local ?? b.toUri;
    const title = papaloheMsgTitle({ ...b, toUri: to });
    if (title === uri) continue;
    // A one-shot drop's head is the drop itself: one msg per (msg-from, caused-by, msg-to), and a msg standing there stands.
    const cause = b.once ?? head;
    const was = wiki.fields(title);
    if (was?.["caused-by"] === cause || (b.once !== undefined && was !== undefined)) continue;
    const msg: Record<string, unknown> = { ...(b.carry ?? {}), title, "msg-from": b.fromUri, "msg-to": to, listenable: b.listenable, subscribable: b.subscribable, "caused-by": cause,
      ...(crossing ? { place: crossing.place } : {}) };
    delete msg["text"];
    const ask = crossing && cross ? crossingAsk(title, msg, cross.spaceOf) : null;
    if (ask && "unreached" in ask) msg["unreached"] = ask.unreached;
    else if (ask) { cross!.fire(VERSE_EVENT, ask); msg["crossed"] = head; }
    wiki.put(msg);
    written.push(title);
  }
  return written;
}

/** The pass: deliver the wires of each changed `lar:` uri. The msg carries no `verb` and no text, so it declares no wire and
 *  delivers nothing of its own. Answers the titles it wrote. */
export function wirePass(wiki: WireWiki, graph: Pick<WireGraph, "bindingsFrom">, uris: readonly string[], cross?: WireCross): string[] {
  const written: string[] = [];
  for (const uri of uris) if (uri.startsWith("lar:")) written.push(...deliverWires(wiki, graph, uri, cross));
  return written;
}

/** Does this pointer name the wire pass? A pointer naming no passes runs the defaults (placement, proposals), never `wire`. */
export function wireNamed(pointer: Readonly<Record<string, unknown>> | undefined): boolean {
  return String(pointer?.["passes"] ?? "").split(/[\s,]+/).includes(WIRE_PASS);
}

/**
 * THE WITNESS: no wiki holds a wire whose pointer omits `wire`. Lays `WIRE_DARK` (naming the count and one wire) while the graph
 * holds a wire and the pointer names no `wire` pass; clears it otherwise. Writes only what lacks. Answers whether delivery stands dark.
 */
export function wireWitness(wiki: WireWiki, graph: Pick<WireGraph, "bindings">): boolean {
  const wires = graph.bindings;
  const dark = wires.length > 0 && !wireNamed(wiki.fields(KILO_POINTER));
  const was = wiki.fields(WIRE_DARK);
  if (!dark) {
    if (was) wiki.remove?.(WIRE_DARK);
    return false;
  }
  const first = wires[0]!;
  const want = {
    title: WIRE_DARK,
    wires: String(wires.length),
    first: `${first.fromUri} -> ${first.toUri}`,
    text: `This wiki holds ${wires.length} papalohe wire(s) and its kilo pointer (${KILO_POINTER}) names no \`wire\` pass: ` +
      `no msg lands at any target. Name \`wire\` in the pointer's \`passes\` (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo#/passes).`,
  };
  if (!was || was["wires"] !== want.wires || was["first"] !== want.first) wiki.put(want);
  return true;
}
