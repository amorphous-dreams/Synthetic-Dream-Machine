/**
 * bodies-by-cid: A PAGE DRAWS FROM THE HASH IT NAMES. A page names a picture, a sound, a video, a font, a document or a long text by the CID of
 * its raw bytes, and stays as its writer left it.
 * What one engine can draw (a `blob:` address in a browser, a `data:` one on node) belongs to that engine alone, so it rests in
 * a tiddler of its own at `$:/temp/lares/body/<cid>`. No field enters or leaves the page, and nothing has to strip one on the way out.
 * A body the engine reads as words (a text, an SVG) stands there as `text`; every other body stands as an address.
 *
 * A widget that meets such a page asks its own wiki's door, `askBody(wiki, cid, type, title)`; the bytes hash to their CID before
 * anything stands, and the answer reaches the page as any changed tiddler does. Bytes that have not come yet stand as `state: waiting`,
 * bytes this vessel holds and may not show as `private`, and bytes that hash to another name as `broken`. A later ask tries each again, never while one ask still runs, and
 * `again` asks once more for each one that waits: the vessel's word that bytes came calls it.
 *
 * THE DOOR RESTS ON THE WIKI, not on the engine: one page runs several wikis beside each other, each with a road of its own to its
 * bytes. A page may draw before its road stands, so an early ask waits on the wiki until a door seats.
 *
 * Course: lar:///ha.ka.ba/course/lazy-loading-leaves
 *
 * DAM: at most `BODIES_IN_FLIGHT` reads run at once, the rest wait in the order they came; a count, never a clock.
 */
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { CoalesceSeat } from "@lararium/mesh/nalu";
import { ridesAsPointer } from "@lararium/mesh/content-handle";
import { casKeyOfCanonicalUri } from "@lararium/mesh/pointer-address";
import type { LarTiddlerChange } from "@lararium/mesh/tiddler-store";
import type { TW5Engine } from "./tw5-vm.js";

export const BODY_PREFIX = "$:/temp/lares/body/";
export const BODIES_IN_FLIGHT = 16;

type Fields = Readonly<Record<string, unknown>>;
/** Where one body stands in this engine; a page draws each as a line of its own (`bodyLine`). */
export type BodyState = "here" | "waiting" | "private" | "broken";
interface Asked { readonly type: string; readonly title: string }
/** The part of a wiki a body's door rests on. */
export interface BodyWiki {
  getTiddler(title: string): { readonly fields: Fields } | undefined;
  askBody?: (cid: string, type: string, title: string) => void;
  bodiesAsked?: Map<string, Asked>;
}
export interface BodyDoor {
  /** Ask once more for every body this engine was refused. */
  again(): void;
  /** True while the body `title` asked for has not come. */
  waits(title: string): boolean;
  stop(): void;
}
export interface BodyRoad {
  /** The bytes a hash names, asked for by the page that names it; null where this vessel lacks them now, else the state it names. */
  readonly bytesOf: (cid: string, title: string) => Promise<Uint8Array | null | Exclude<BodyState, "here">>;
  /** Lands the body's own tiddler in this engine. */
  readonly land: (tiddler: { title: string } & Record<string, string>) => void;
  readonly lanes?: number;
  /** Turns bytes into something this engine draws; `blob:` in a browser and `data:` elsewhere where absent. */
  readonly address?: (bytes: Uint8Array, type: string) => string;
}

/** Ask a wiki's door for a body, or leave the ask waiting where no door stands yet. A wiki beside may inherit the face's: its own alone counts. */
export function askBody(wiki: BodyWiki, cid: string, type: string, title: string): void {
  if (Object.hasOwn(wiki, "askBody")) { wiki.askBody!(cid, type, title); return; }
  if (!Object.hasOwn(wiki, "bodiesAsked")) wiki.bodiesAsked = new Map();
  wiki.bodiesAsked!.set(cid, { type, title });
}

/** The CID a page names for its body where it carries no words and no address of its own; null where the page draws as it stands. */
export function bodyCid(fields: Fields): string | null {
  if (typeof fields["text"] === "string" && fields["text"] !== "") return null;
  const said = fields["_canonical_uri"], named = typeof said === "string" && said !== "" ? casKeyOfCanonicalUri(said) : null;
  if (typeof said === "string" && said !== "" && named === null) return null;
  const cid = named ?? fields["textCid"];
  return typeof cid === "string" && cid !== "" ? cid.toLowerCase() : null;
}

/** Does the engine hold a body of this type as words? A type nobody names reads as wikitext. */
export const readsAsWords = (type: string): boolean => type === "image/svg+xml" || !ridesAsPointer(type);

/** What a person calls a body of each type. */
function kindOf(type: string): string {
  const family = type.slice(0, type.indexOf("/"));
  if (family === "image") return "picture";
  if (family === "audio") return "sound";
  if (family === "video" || family === "font") return family;
  return readsAsWords(type) ? "text" : type === "application/pdf" ? "document" : "file";
}

/** The one line a page shows in its body's place: the page's name, and where the bytes stand. */
export function bodyLine(title: string, type: string, state: unknown): string {
  const kind = kindOf(type);
  if (state === "private") return `${title}: this ${kind} rests private; this page may not show it.`;
  if (state === "broken") return `${title}: the bytes that came do not match this ${kind}'s name.`;
  return `${title}: this ${kind} waits for its bytes.`;
}

/** The title whose record the vessel already gave this page beside the hash: a draft asks through the page it began from, while that page names the same body. */
function askedThrough(wiki: BodyWiki, title: string, cid: string): string {
  const of = wiki.getTiddler(title)?.fields["draft.of"], page = typeof of === "string" ? wiki.getTiddler(of)?.fields : undefined;
  return page && bodyCid(page) === cid ? of as string : title;
}

/** The fields of the body `page` names in this engine: its own tiddler's where the bytes stand, else null, and the wiki asks for them. */
export function standingBody(wiki: BodyWiki, title: string, cid: string, type: string): Fields | null {
  const fields = wiki.getTiddler(BODY_PREFIX + cid)?.fields;
  if (fields?.["state"] === "here") return fields;
  askBody(wiki, cid, type, askedThrough(wiki, title, cid));
  return null;
}

/** Seat one wiki's door to its bodies. */
export function standBodies(wiki: BodyWiki, road: BodyRoad): BodyDoor {
  const addressOf = road.address ?? engineAddress;
  const asked = new Map<string, Asked>(), waiting = new Set<string>(), drawn: string[] = [];
  let stopped = false;
  const stateOf = (cid: string): unknown => wiki.getTiddler(BODY_PREFIX + cid)?.fields["state"];
  // The same answer twice moves nothing, so a drawing that asks again draws no loop.
  const say = (cid: string, fields: Record<string, string>): void => { if (stateOf(cid) !== fields["state"]) road.land({ title: BODY_PREFIX + cid, ...fields }); };
  const lanes = new CoalesceSeat<string>({
    lanes: road.lanes ?? BODIES_IN_FLIGHT,
    run: async (cid) => {
      if (stopped || stateOf(cid) === "here") return;
      const { type, title } = asked.get(cid)!, came = await road.bytesOf(cid, title) ?? "waiting";
      if (stopped) return;
      if (typeof came === "string") { waiting.add(cid); return say(cid, { state: came }); }
      if (sha256HexBytesSync(came) !== cid) { waiting.add(cid); return say(cid, { state: "broken" }); }
      waiting.delete(cid);
      if (readsAsWords(type)) return say(cid, { state: "here", type, text: new TextDecoder().decode(came) });
      const address = addressOf(came, type || "application/octet-stream");
      drawn.push(address);
      say(cid, { state: "here", type, _canonical_uri: address });
    },
    yieldPort: () => Promise.resolve(),
    report: (error, cid) => { console.error(`[bodies-by-cid] ${String(cid)}: ${error instanceof Error ? error.message : String(error)}`); },
  });
  const ask = (cid: string, type: string, title: string): void => { asked.set(cid, { type, title }); lanes.mark(cid); };
  const early = Object.hasOwn(wiki, "bodiesAsked") ? wiki.bodiesAsked! : new Map<string, Asked>();
  delete wiki.bodiesAsked;
  wiki.askBody = ask;
  for (const [cid, { type, title }] of early) ask(cid, type, title);
  return {
    again() { for (const cid of [...waiting]) lanes.mark(cid); },
    waits: (title) => [...waiting].some((cid) => asked.get(cid)?.title === title),
    stop() {
      stopped = true;
      if (wiki.askBody === ask) delete wiki.askBody;
      void lanes.settle();
      for (const address of drawn) if (address.startsWith("blob:")) URL.revokeObjectURL(address);
    },
  };
}

/** Seat an island's own door: its bytes come off the vessel's shore by hash alone. */
export function seatBodies(tw5: TW5Engine, bytesOf: (cid: string) => Promise<Uint8Array | null>): BodyDoor {
  return standBodies(tw5.$tw.wiki as unknown as BodyWiki, { bytesOf, land: (tiddler) => {
    const { lares } = tw5.$tw as unknown as { lares?: { enqueueNalu?(change: LarTiddlerChange): void } };
    // Beside a shore the answer comes in by the arriving queue, whose words no layer's document takes: a body stays out of the temp layer too.
    if (lares?.enqueueNalu) lares.enqueueNalu({ title: tiddler.title, record: { tiddler }, origin: { kind: "crdt-remote", edgeIsland: "bodies-by-cid" } } as LarTiddlerChange);
    else tw5.setTiddler(tiddler);
  } });
}

/** Base64 of raw bytes. */
export function base64Of(bytes: Uint8Array): string {
  let binary = "";
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(binary);
}

function engineAddress(bytes: Uint8Array, type: string): string {
  const scope = globalThis as { document?: unknown; importScripts?: unknown };
  if (scope.document !== undefined || typeof scope.importScripts === "function") return URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  return `data:${type};base64,${base64Of(bytes)}`;
}
