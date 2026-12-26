/**
 * wire-pass: KILO'S `wire` PASS, THE PAPALOHE LEG (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo #/passes `wire`). A pure
 * pass behind ports: for each changed uri, every papalohe wire whose SOURCE end names that uri lands ONE msg record under its
 * TARGET instance (`<toUri>/msg/<subscribable>/<wire-slug>`), written only where it lacks (a msg already carrying the source's
 * head stands). The pass reads the reaction router's graph through a port (`WireGraph`); the router keeps the graph and its
 * observation event, and the pass alone delivers (ruling lar:///ha.ka.ba/memory/rulings/2026-12-15-papalohe-wire-lands).
 *
 * THE TRIAD STANDS IN EVERY WIKI AS A GRANT (lar:///ha.ka.ba/memory/rulings/addressing-reads-as-one #triad): the vessel lends
 * every island it boots the triad (`triad-grant-cap.ts`, `$tw.lares.triad`), and the pass runs wherever the grant stands, with
 * no pointer naming it. The kilo pointer names a space's sprite passes alone. No wire stands dark.
 *
 * THE CROSSING RIDES THIS PASS: a wire whose target names an island lands its msg HERE carrying `place`, and the same pass fires
 * the one noi verb through its `cross` port and lays `fired`. The far space's own pass hears the arrival and answers home with
 * a receipt (`<msg>/crossed`); this pass hears the receipt and lays `crossed` on its own msg: the receipt reads arrival, never the
 * fire (`papalohe-cross.ts`).
 */
import { arrivalAnswer, crossingAsk, msgOfReceipt, receiptTitleOf, VERSE_EVENT, type CrossingEvent, type SpaceOf } from "./papalohe-cross.js";
import { islandWordOf, qualifiedLarOf, realmOfRecord, titleOfLar } from "@lararium/mesh/realm-prefix";

/** The segment that seats a wire's msgs under its target instance's address. */
export const PAPALOHE_MSG_SEGMENT = "/msg/";

/**
 * One wire as the pass reads it (the mesh's `ReactionBinding`, narrowed to what delivery needs). A ONE-SHOT wire (`msg-wire.ts`, a
 * hand's `lares msg`) names `once`, the drop it carries (its head, so its msg keys by it and lands once, never overwritten by the
 * next drop), and `carry`, fields the msg takes beside the shape (`text` on a one-shot alone).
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
  // A speaker's session form (`alias:grant@host`) rests here; a handle's `<who>@<slug>` crosses to the space who names.
  if (lar === null || lar.root === "" || lar.grant !== null) return null;
  // A REALM ALWAYS HOLDS ITS OWN WIKI (rulings/a-realm-always-holds-its-own-wiki): `forge:lar:///x` crosses to the realm's wiki.
  const word = islandWordOf({ who: lar.who, slug: lar.slug ?? lar.owner });
  if (word === null) return null;
  const place = lar.owner === null || lar.owner === realm ? word : `${lar.owner}:${word}`;
  return { place, local: titleOfLar(lar) };
}

/**
 * THE CROSSING PORT: the island book's read (`spaceOf`, the book this wiki's own label records hold: `@lararium/mesh`
 * `islandBookOfRecords`), this wiki's own space word (`here`, lent with the triad grant, which an arrival answers home to), and
 * the verse event's fire (`fire`, the wiki's `dispatchEvent`). A pass standing without it lands a crossing msg carrying `place`
 * and fires nothing.
 */
export interface WireCross { readonly spaceOf: SpaceOf; readonly here?: () => string | null | undefined; fire(type: typeof VERSE_EVENT, event: CrossingEvent): void }

/**
 * Deliver the wires of one changed uri: one msg under each target, only where it lacks. A target on another island lands its msg
 * HERE, under the target's local address, carrying `place` (the island word), and, where the `cross` port stands, the same pass
 * fires ONE noi verb carrying that msg to the space the island book reads for the word and lays `fired` (the head carried) on
 * it; a word the book binds no space to lays `unreached` aloud and fires nothing. No pass writes past its own wiki: the far space
 * hears the put as its own wave, and its answer home lays `crossed`. Answers the titles it wrote.
 */
export function deliverWires(wiki: WireWiki, graph: Pick<WireGraph, "bindingsFrom">, uri: string, cross?: WireCross): string[] {
  // Most pages wire nothing: the bindings answer first, and the source's words hash only where a wire asks for its head.
  const bindings = graph.bindingsFrom(uri);
  if (bindings.length === 0) return [];
  const source = wiki.fields(uri);
  if (!source) return [];
  let hashed: string | undefined;
  const head = (): string => hashed ??= sourceHead(source);
  const realm = realmOfRecord(source);
  const written: string[] = [];
  for (const b of bindings) {
    if (b.toUri === uri) continue;
    const crossing = crossingOf(b.toUri, realm);
    const to = crossing?.local ?? b.toUri;
    const title = papaloheMsgTitle({ ...b, toUri: to });
    if (title === uri) continue;
    // A one-shot drop's head is the drop itself: one msg per (msg-from, caused-by, msg-to), and a msg standing there stands.
    const cause = b.once ?? head();
    const was = wiki.fields(title);
    if (was?.["caused-by"] === cause || (b.once !== undefined && was !== undefined)) continue;
    const msg: Record<string, unknown> = { ...(b.carry ?? {}), title, "msg-from": b.fromUri, "msg-to": to, listenable: b.listenable, subscribable: b.subscribable, "caused-by": cause,
      ...(crossing ? { place: crossing.place } : {}) };
    // A STANDING WIRE CARRIES NO TEXT (a router scans a record's text for wires); a hand's one-shot msg carries its whole words.
    if (b.once === undefined) delete msg["text"];
    const ask = crossing && cross ? crossingAsk(title, msg, cross.spaceOf, cross.here?.()) : null;
    if (ask && "unreached" in ask) msg["unreached"] = ask.unreached;
    else if (ask) { cross!.fire(VERSE_EVENT, ask); msg["fired"] = cause; }
    wiki.put(msg);
    written.push(title);
  }
  return written;
}

/**
 * Answer each ARRIVED msg among the changed uris home, once per head: the far space's half of the receipt (`arrivalAnswer`). It
 * fires the answer through the `cross` port and lays `answered` (the head it answered) on the arrived record, or `unanswered`
 * aloud where the book binds no space to the origin's word. Answers the titles it wrote.
 */
export function answerArrivals(wiki: WireWiki, uris: readonly string[], cross?: WireCross): string[] {
  if (!cross) return [];
  const written: string[] = [];
  for (const uri of uris) {
    const fields = wiki.fields(uri);
    const answer = arrivalAnswer(uri, fields, cross.spaceOf);
    if (answer === null) continue;
    if ("unanswered" in answer) wiki.put({ ...fields, unanswered: answer.unanswered });
    else { cross.fire(VERSE_EVENT, answer); wiki.put({ ...fields, answered: String(fields!["caused-by"]) }); }
    written.push(uri);
  }
  return written;
}

/**
 * Lay each receipt on its msg, in this wiki's own engine: a changed receipt (`<msg>/crossed`) or a changed msg whose receipt
 * stands, where the receipt's `crossed` names the head the msg `fired` and the msg does not yet read it. The receipt crossed as its
 * own record, so no far write ever touches the msg (`papalohe-cross.ts` "why the receipt crosses as its own record"). Answers the
 * titles it wrote.
 */
export function landReceipts(wiki: WireWiki, uris: readonly string[]): string[] {
  const written: string[] = [];
  for (const msgTitle of new Set(uris.map((u) => msgOfReceipt(u) ?? u))) {
    if (!msgTitle.includes(PAPALOHE_MSG_SEGMENT)) continue;
    const crossed = wiki.fields(receiptTitleOf(msgTitle))?.["crossed"];
    const msg = wiki.fields(msgTitle);
    if (typeof crossed !== "string" || crossed === "" || !msg || msg["fired"] !== crossed || msg["crossed"] === crossed) continue;
    wiki.put({ ...msg, crossed });
    written.push(msgTitle);
  }
  return written;
}

/** The pass: deliver the wires of each changed `lar:` uri, answer each arrived msg home, and lay each receipt on its msg. The msg
 *  carries no `verb` and no text, so it declares no wire and delivers nothing of its own. Answers the titles it wrote. */
export function wirePass(wiki: WireWiki, graph: Pick<WireGraph, "bindingsFrom">, uris: readonly string[], cross?: WireCross): string[] {
  const written: string[] = [];
  for (const uri of uris) if (uri.startsWith("lar:")) written.push(...deliverWires(wiki, graph, uri, cross));
  const lar = uris.filter((u) => u.startsWith("lar:"));
  written.push(...answerArrivals(wiki, lar, cross));
  written.push(...landReceipts(wiki, lar));
  return written;
}
