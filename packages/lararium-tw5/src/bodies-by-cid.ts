/**
 * bodies-by-cid: A PICTURE DRAWS FROM THE HASH ITS PAGE NAMES. A page names a picture by the CID of its raw bytes, and stays as its writer left it.
 * What one engine can draw (a `blob:` address in a browser, a `data:` one on node) belongs to that engine alone, so it rests in
 * a tiddler of its own at `$:/temp/lares/body/<cid>`. No field enters or leaves the page, and nothing has to strip one on the way out.
 * A type the engine keeps as words (an SVG) stands there as `text`; every other type stands as an address.
 *
 * A widget that meets a picture without words asks `$tw.lares.bodies.ask(cid, type)`; the bytes hash to their CID before anything stands, and
 * the answer reaches the page as any changed tiddler does. Bytes that have not come yet stand as `state: waiting`; bytes that hash to
 * another name stand as `state: broken`. A later ask tries either again, never while one ask still runs.
 *
 * Course: lar:///ha.ka.ba/course/lazy-loading-leaves
 *
 * DAM: at most `BODIES_IN_FLIGHT` reads run at once, the rest wait in the order they came; a count, never a clock.
 */
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { CoalesceSeat } from "@lararium/mesh/nalu";
import { casKeyOfCanonicalUri } from "@lararium/mesh/pointer-address";
import type { LarTiddlerChange } from "@lararium/mesh/tiddler-store";
import type { TW5Engine } from "./tw5-vm.js";

export const BODY_PREFIX = "$:/temp/lares/body/";
export const BODIES_IN_FLIGHT = 16;

type Fields = Readonly<Record<string, unknown>>;
export interface Bodies { ask(cid: string, type: string): void }
interface Seat { bodies?: Bodies; enqueueNalu?(change: LarTiddlerChange): void }

/** The CID a picture page names where it carries no words and no address of its own; null where the page draws as it stands. */
export function pictureCid(fields: Fields): string | null {
  if (typeof fields["text"] === "string" && fields["text"] !== "") return null;
  const said = fields["_canonical_uri"], named = typeof said === "string" && said !== "" ? casKeyOfCanonicalUri(said) : null;
  if (typeof said === "string" && said !== "" && named === null) return null;
  const cid = named ?? fields["textCid"];
  return typeof cid === "string" && cid !== "" ? cid.toLowerCase() : null;
}

/** Seat the door a drawing asks. `address` turns bytes into something this engine draws; it defaults to a `data:` address. */
export function seatBodies(tw5: TW5Engine, bytesOf: (cid: string) => Promise<Uint8Array | null>, address: (bytes: Uint8Array, type: string) => string = objectAddress): () => void {
  const wiki = tw5.$tw.wiki as unknown as { getTiddler(title: string): { readonly fields: Fields } | undefined };
  const lares = ((tw5.$tw as unknown as { lares?: Seat }).lares ??= {});
  const info = (tw5.$tw as unknown as { config?: { contentTypeInfo?: Record<string, { encoding?: string }> } }).config?.contentTypeInfo;
  const types = new Map<string, string>();
  const say = (cid: string, fields: Record<string, string>): void => {
    const stood = wiki.getTiddler(BODY_PREFIX + cid)?.fields;
    // The same answer twice moves nothing, so a drawing that asks again draws no loop.
    if (stood?.["state"] === fields["state"]) return;
    const tiddler = { title: BODY_PREFIX + cid, ...fields };
    // Beside a shore the answer comes in by the arriving queue, whose words no layer's document takes: a picture's bytes stay out of the temp layer too.
    if (lares.enqueueNalu) lares.enqueueNalu({ title: tiddler.title, record: { tiddler }, origin: { kind: "crdt-remote", edgeIsland: "bodies-by-cid" } } as LarTiddlerChange);
    else tw5.setTiddler(tiddler);
  };
  const seat = new CoalesceSeat<string>({
    lanes: BODIES_IN_FLIGHT,
    run: async (cid) => {
      if (wiki.getTiddler(BODY_PREFIX + cid)?.fields["state"] === "here") return;
      const bytes = await bytesOf(cid);
      if (!bytes) return say(cid, { state: "waiting" });
      if (sha256HexBytesSync(bytes) !== cid) return say(cid, { state: "broken" });
      const type = types.get(cid) ?? "application/octet-stream";
      say(cid, { state: "here", type, ...(info?.[type]?.encoding === "utf8" ? { text: new TextDecoder().decode(bytes) } : { _canonical_uri: address(bytes, type) }) });
    },
    yieldPort: () => Promise.resolve(),
    report: (error, cid) => { console.error(`[bodies-by-cid] ${String(cid)}: ${error instanceof Error ? error.message : String(error)}`); },
  });
  const door: Bodies = { ask: (cid, type) => { types.set(cid, type); seat.mark(cid); } };
  lares.bodies = door;
  return () => { if (lares.bodies === door) delete lares.bodies; void seat.settle(); };
}

function objectAddress(bytes: Uint8Array, type: string): string {
  const scope = globalThis as { document?: unknown; importScripts?: unknown };
  if (scope.document !== undefined || typeof scope.importScripts === "function") return URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  let binary = "";
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return `data:${type};base64,${btoa(binary)}`;
}
