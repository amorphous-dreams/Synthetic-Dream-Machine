/**
 * floor-porch — the Nexus's floor at the porch: the release chain it answers a stranger with, and the floor blobs it
 * names, each by a name the stranger brings.
 *
 *   GET /floor/<Nexus AID>   → the porch answer (`floor-answer`): the release entries this vessel's publication board carries,
 *                              each with the charter's epoch lineage riding its record. Public by construction: the
 *                              answer holds signatures and public keys, and a reader verifies every step itself.
 *   GET /cas/<cid>           → a floor blob the chain's HEAD release names (its manifest and each snapshot it names), or a member or
 *                              page the vessel's own shipped seed names (`seeded`), and nothing else, re-hashed on the way out (a
 *                              hearth mounts this route; a herm already carries `/cas` in its bulb face and lends it the released
 *                              lane through `publicCasShore`).
 *
 *   POST /cas/pack           → every such blob the ask names and this vessel holds, in one stream (`cas-pack`): a page on a short
 *                              seed asks once for thousands. A CID the door would shut on stays out of the pack, and nothing says why.
 *
 * THE SILENT RUNG (pronaos#/the-rung-ladder). Every other path, an AID this vessel does not answer for, a wrong method and a
 * cid neither the head release nor the shipped seed names draw the one CLOSED DOOR, byte-identical to the dispatcher's terminal refusal. A herm
 * carries and presents the answer and signs nothing: the porch holds no key.
 *
 * A BOARD ENTRY NAMES NO BLOB UNTIL IT VERIFIES. The set of servable cids derives, once per board state, from the verified chain (lineage,
 * seal, approval), never from a bare entry, so an entry any peer wrote onto the board cannot make the porch serve a private blob.
 *
 * A NAMED PAGE NOBODY HOLDS DRAWS THAT SAME DOOR, and the house's own log says once which page and why (`canon`). A page starting on
 * a short seed asks thousands of times; one line per cause tells the person who keeps the house, and the asker learns nothing.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-slices
 */
import { openFloorEnvelope } from "@lararium/mesh/floor-envelope";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { Repo } from "@automerge/automerge-repo";
import { NEXUS_AID_PATTERN } from "@lararium/mesh/wax-stamp";
import { publicationDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { floorAnswerOf } from "@lararium/mesh/floor-answer";
import { floorReleaseEntriesFromBoard, foldFloorReleases } from "@lararium/mesh/floor-release";
import { readFloorManifest, readFloorIndex, floorBlobCids, type FloorIndex } from "@lararium/mesh/floor-manifest";
import { readFloorOffering } from "@lararium/mesh/floor-offering";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { CAS_PACK_ROUTE, casPackHeader, readCasPackAsk } from "@lararium/mesh/cas-pack";
import { CAS_BLOB_RE, answerClosedDoor } from "./bulb-routes.js";
import type { HttpFaceDispatcher } from "./http-face-dispatcher.js";
import type { CanonGit } from "./canon-git-reader.js";

/** The porch route a Nexus's answer rides, as the SERVER matches it: one AID, captured. */
export const FLOOR_ROUTE_RE = /^\/floor\/(nexus-[0-9a-f]{64})$/;

/** Bytes by CID from wherever this vessel rests them (its clear folder, its git), checked against the CID; null where it holds none. */
export type VerifiedRead = (cid: string) => Uint8Array | null;

/** The head's manifest, indexes, envelopes and code members, plus prior manifests needed to verify the chain. Empty while no release counts. */
export async function releasedFloorCids(opts: {
  readonly board:  LarDoc | undefined | null;
  readonly nexus:  string;
  readonly read:   VerifiedRead;
}): Promise<ReadonlySet<string>> {
  const standing = await foldFloorReleases({
    entries: floorReleaseEntriesFromBoard(opts.board), nexus: opts.nexus,
    manifestBytesOf: opts.read,
  });
  if (standing.standing !== "released") return new Set();
  // A newcomer verifies prior approvals too: each counted release's manifest must remain reachable.
  const cids = new Set<string>(standing.counted.map((release) => release.body.manifest));
  const bytes = opts.read(standing.head.body.manifest);
  const manifest = bytes ? readFloorManifest(bytes) : null;
  if (manifest && "manifest" in manifest) {
    // The plugins offering the release names, where this vessel holds it, widens the set to each blob it carries.
    const offeringBytes = opts.read(manifest.manifest.plugins);
    const offering = offeringBytes ? readFloorOffering(offeringBytes, manifest.manifest.plugins) : null;
    const offered = offering && "offering" in offering ? offering.offering : undefined;
    // Each record index this vessel holds widens the set to every envelope it names, so a taker stages the floor whole.
    const indexes: Record<string, FloorIndex> = {};
    for (const [slug, indexCid] of Object.entries(manifest.manifest.records ?? {})) {
      const indexBytes = opts.read(indexCid);
      const index = indexBytes ? readFloorIndex(indexBytes, indexCid) : null;
      if (index && "index" in index) indexes[slug] = index.index;
    }
    for (const cid of floorBlobCids(standing.head.body.manifest, manifest.manifest, offered, indexes)) cids.add(cid);
  }
  return cids;
}

/** How many bodies one pack reads before the house's other work gets its turn. */
const PACK_READS_A_TURN = 64;

/** Whether bytes open as the canon envelope of one page. */
function opensAsPage(bytes: Uint8Array, cid: string, page: string): boolean {
  try { return openFloorEnvelope(bytes, cid).tiddler.title === page; } catch { return false; }
}

/** Mount the porch's floor routes on a vessel's one request listener. */
export function mountFloorPorch(args: {
  /** The server a bare listener rides when no dispatcher claims routes; a hearth main hands a dispatcher alone. */
  readonly httpServer?: Server;
  readonly dispatcher?: HttpFaceDispatcher;
  readonly repo:        Repo;
  /** The Nexus this vessel's boards key on; the porch answers for this AID alone, and only when it reads as an AID. */
  readonly nexusPubkey: string;
  readonly read:        VerifiedRead;
  /** True on a hearth, which carries no bulb face. A herm lends the same lane to its bulb face's `/cas` instead. */
  readonly serveCas:    boolean;
  /**
   * The canon versions the place's live edits name (`editBases`: CID to page), read at the ask: a device holding such an edit opens its
   * base here. A name on an edit proves nothing, so only bytes that open as that page's own canon envelope serve.
   */
  readonly bases?:      () => Promise<ReadonlyMap<string, string>>;
  /**
   * What the seed this vessel ships names: public already, since the seed itself serves and names each by CID. A seed may ship its record
   * indexes without every page, so a browser that opens such a page asks here. NEVER the floor a checkout cuts: that may hold canon
   * nobody released.
   */
  readonly seeded?:     () => ReadonlySet<string>;
  /** Names a page the door lacks, and says where it got looked for. */
  readonly canon?:      Pick<CanonGit, "titleOf" | "looked"> | undefined;
  readonly onLog?:      (line: string) => void;
}): { readonly dispose: () => void } {
  const { httpServer, dispatcher, repo, nexusPubkey, read, serveCas } = args;
  const answers = NEXUS_AID_PATTERN.test(nexusPubkey);
  let seedNames: ReadonlySet<string> | null = null;   // a seed stands for the vessel's whole run, so its names fold once
  const inSeed = (cid: string): boolean => (seedNames ??= args.seeded?.() ?? new Set()).has(cid);
  const told = new Set<string>();
  const tellLack = (cid: string): void => {
    const why = args.canon?.looked() ?? "no home of this house holds it";
    if (told.has(why)) return;
    told.add(why);
    args.onLog?.(`/cas lacks a page this house names: ${args.canon?.titleOf(cid) ?? "untitled"} (${cid}); ${why}. Other pages lacking for the same cause go unsaid here`);
  };
  let board: Promise<{ doc(): LarDoc | undefined }> | null = null;
  const boardOf = () => (board ??= materializeSharedLarDoc(repo, publicationDocUrl(nexusPubkey), "board:publication"));
  // THE SERVABLE SET FOLDS ONCE PER BOARD STATE: a reader resolving a floor fetches every envelope its indexes name (thousands), and a
  // fold per blob re-verified the chain and re-read every index each time, so one read cost the square of the floor. The set keys on
  // the board's release entries as they stand at the ask (key and record: a key names no bytes), so any moved entry folds again.
  let servable: { readonly key: string; readonly cids: Promise<ReadonlySet<string>> } | null = null;
  const servableOf = (doc: LarDoc | undefined): Promise<ReadonlySet<string>> => {
    const key = JSON.stringify(floorReleaseEntriesFromBoard(doc));
    if (servable?.key !== key) servable = { key, cids: releasedFloorCids({ board: doc, nexus: nexusPubkey, read }) };
    return servable.cids;
  };

  const pathOf = (req: IncomingMessage): string => { try { return new URL(req.url ?? "/", "http://localhost").pathname; } catch { return ""; } };
  const owns = (req: IncomingMessage): boolean => {
    const path = pathOf(req);
    return FLOOR_ROUTE_RE.test(path) || (serveCas && (CAS_BLOB_RE.test(path) || path === CAS_PACK_ROUTE));
  };
  /** One reading of what the door serves, for however many CIDs an ask names. */
  const door = async (): Promise<(cid: string) => Promise<Uint8Array | null>> => {
    const named = await servableOf((await boardOf()).doc());
    let bases: Promise<ReadonlyMap<string, string> | undefined> | null = null;
    return async (cid) => {
      const page = named.has(cid) || inSeed(cid) ? null : (await (bases ??= Promise.resolve(args.bases?.())))?.get(cid);
      if (page === undefined) return null;
      const held = read(cid);
      if (held === null) tellLack(cid);
      return held !== null && (page === null || opensAsPage(held, cid, page)) ? held : null;
    };
  };
  const answerPack = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const ask: Buffer[] = [];
    for await (const part of req) ask.push(part as Buffer);
    const serve = await door(), members: [string, Uint8Array][] = [];
    for (const [at, cid] of readCasPackAsk(Buffer.concat(ask).toString("latin1")).entries()) {
      if (at % PACK_READS_A_TURN === 0) await new Promise<void>((turn) => { setImmediate(turn); });
      if (res.destroyed) return;
      const bytes = await serve(cid);
      if (bytes) members.push([cid, bytes]);
    }
    const header = casPackHeader(members);
    res.writeHead(200, { "access-control-allow-origin": "*", "content-type": "application/octet-stream", "cache-control": "no-store",
      "content-length": members.reduce((sum, [, bytes]) => sum + bytes.byteLength, header.byteLength) });
    res.write(header);
    for (const [, bytes] of members) res.write(bytes);
    res.end();
  };
  const handle = (req: IncomingMessage, res: ServerResponse): void => {
    const path = pathOf(req);
    if (req.method === "POST" && path === CAS_PACK_ROUTE && serveCas && answers) { void answerPack(req, res).catch(() => answerClosedDoor(res)); return; }
    if (req.method !== "GET" && req.method !== "HEAD") { answerClosedDoor(res); return; }
    const floor = FLOOR_ROUTE_RE.exec(path);
    if (floor) {
      if (!answers || floor[1] !== nexusPubkey) { answerClosedDoor(res); return; }
      void boardOf().then((b) => {
        const body = Buffer.from(JSON.stringify(floorAnswerOf(nexusPubkey, floorReleaseEntriesFromBoard(b.doc()))));
        if (res.headersSent || res.writableEnded) return;
        res.writeHead(200, { "access-control-allow-origin": "*", "content-type": "application/json", "cache-control": "no-store" });
        if (req.method === "HEAD") res.end(); else res.end(body);
      }).catch(() => answerClosedDoor(res));
      return;
    }
    const cas = CAS_BLOB_RE.exec(path);
    if (!cas || !serveCas || !answers) { answerClosedDoor(res); return; }
    const cid = cas[1]!;
    void door().then((serve) => serve(cid)).then((bytes) => {
      if (!bytes) { answerClosedDoor(res); return; }
      res.writeHead(200, { "access-control-allow-origin": "*", "content-type": "application/octet-stream", "cache-control": "public, immutable, max-age=31536000" });
      if (req.method === "HEAD") res.end(); else res.end(Buffer.from(bytes));
    }).catch(() => answerClosedDoor(res));
  };
  const onRequest = (req: IncomingMessage, res: ServerResponse): void => { if (owns(req)) handle(req, res); };
  const unregister = dispatcher?.register({
    name: "floor-porch", routeKeys: [`floor:/floor/`, ...(serveCas ? [`cas:/cas/`] : [])], owns, handle,
  });
  if (!unregister) httpServer?.on("request", onRequest);
  args.onLog?.(`floor porch: ${answers ? `answers /floor/${nexusPubkey.slice(0, 18)}…` : "answers no Nexus (no charter stands: the island is no AID)"}${serveCas ? " · /cas for the head's floor" : ""}`);
  return { dispose: () => { if (unregister) unregister(); else httpServer?.off("request", onRequest); } };
}
