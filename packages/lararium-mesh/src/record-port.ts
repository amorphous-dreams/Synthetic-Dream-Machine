/**
 * record-port — the record port's kinds on the wire, in the `port:` namespace.
 *
 * The port carries RECORDS across the engine↔projection waist: a projection opens a port at a width, receives a
 * chunked snapshot at a stable base cursor, then changes after it, writes under a `txId`, asks the engine for
 * filters (each answer one bounded page under a cursor), renders, loads and invokes, and shares presence. The contract stands at
 * lar:///ha.ka.ba/lares/api/pono/dreamdom-port-contract; every reader below keeps its bounds, so a malformed
 * port message vanishes at the door before any handler sees it.
 *
 * Cursors read `<bootNonce>.<shapeId>.<seq>` and stay opaque to a projection; they never reuse the camera's
 * frame `rev` or `mountEpoch`.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/dreamdom-port-contract
 */
import type { CapTier } from "./cap-tier.js";
import { SKINNY_CARRIER_THRESHOLD } from "./content-handle.js";
import type { DeleteMode } from "./family.js";
import type { KahuReachFacts } from "./kahu-canon-reach.js";

// ── Kinds on the wire ────────────────────────────────────────────

export const PORT_OPEN     = "port:open";
export const PORT_WRITE    = "port:write";
export const PORT_ASK      = "port:ask";
export const PORT_PRESENCE = "port:presence";
export const PORT_CLOSE    = "port:close";
export const PORT_ACK      = "port:ack";
export const PORT_WIDEN    = "port:widen";
export const PORT_LEASE    = "port:lease";
export const PORT_GONE     = "port:gone";
export const PORT_BOOT     = "port:boot";
export const PORT_SNAPSHOT = "port:snapshot";
export const PORT_CHANGES  = "port:changes";
export const PORT_RESET    = "port:reset";
export const PORT_WRITTEN  = "port:written";
export const PORT_ANSWER   = "port:answer";

export type PortVesselKind = typeof PORT_OPEN | typeof PORT_WRITE | typeof PORT_ASK | typeof PORT_PRESENCE | typeof PORT_CLOSE | typeof PORT_ACK | typeof PORT_WIDEN | typeof PORT_LEASE | typeof PORT_GONE;
export type PortIslandKind = typeof PORT_BOOT | typeof PORT_SNAPSHOT | typeof PORT_CHANGES | typeof PORT_RESET | typeof PORT_WRITTEN | typeof PORT_ANSWER | typeof PORT_PRESENCE;

export type PortWidthName = "full" | "skinny" | "story" | "none";
export type PortAskKind = "filter" | "render" | "load" | "verb" | "call" | "cas" | "invoke";
export type PortRenderForm = "html" | "text" | "blocks" | "label-html";

export interface PortGrant {
  readonly faceId: string;
  readonly actor: string;
  readonly edits: boolean;
  readonly bags: readonly string[];
  readonly admin: boolean;
  readonly casTier?: Readonly<Record<string, CapTier>>;
  readonly kahu?: KahuReachFacts | null;
}

export interface PortMsg_Lease { type: typeof PORT_LEASE; portId: string; grant: PortGrant }
/**
 * Why an island's port left its holder: `island-remounted` (the wiki stands again on a moved seat, so a fresh open lands),
 * `island-cooled` (the vessel freed it; a reference wakes it), `island-reloading`, `island-failed` (it exited on its own),
 * `island-down` (it left and stands nowhere now), `wiki-retired`, `vessel-closing`.
 */
export type PortGoneReason = "island-remounted" | "island-cooled" | "island-reloading" | "island-failed" | "island-down" | "wiki-retired" | "vessel-closing";
/** A port ended: to the island, its holder left; to the holder, the island left, and `reason` names why. */
export interface PortMsg_Gone { type: typeof PORT_GONE; portId: string; reason?: PortGoneReason }

/** A record as the port carries it: fields at the width, the fields left unprojected named in `omitted`. */
export interface PortWireRecord {
  title: string;
  seq?: number;
  fields: Record<string, string>;
  omitted?: string[];
  deleted?: true;
  /** The layer this copy rests in: a page that deletes it names the layer back (`PortWriteRecord.from`). */
  bag?: string;
}

export interface PortMsg_Open {
  type: typeof PORT_OPEN;
  portId: string;
  wikiUri: string;
  width: PortWidthName;
  /** The cursor a reconnecting projection holds; absent asks for a snapshot. */
  since?: string;
  actor: string;
  /** Extra title prefixes the projection keeps local, beside the tier list. */
  localFilter?: string[];
  /** The fields a `story` port wants beyond the skinny set. */
  fields?: string[];
  renders?: PortRenderForm[];
  edits?: boolean;
  presence?: boolean;
  /**
   * The projection boots an engine of its own from this open: the island hands its boot set (the engine blob and each plugin blob
   * it booted from, verbatim, by CID) as `port:boot` chunks ahead of the snapshot, the way a server hands a browser its store.
   */
  boot?: boolean;
  maxRecordBytes: number;
  maxBatchBytes: number;
}

/**
 * HOW A RECORD LEAVES, and the sender always says which (lar:///ha.ka.ba/lares/api/pono/recipe-layer-model#/delete-reveals-or-shadows):
 * `reveal` retracts the topmost record to absent and whatever lies beneath surfaces, as TiddlyWiki's own delete does; `kapae` raises
 * a shadow-tombstone that hides every lower copy. No island picks a mode for a sender that named none.
 *
 * A reveal names in `from` the layer of the copy its sender read. Where another layer now holds the topmost copy, that first copy
 * already left (another page's delete, or this one's own before an island restart), so the island refuses `stale-basis`.
 */
export type PortLeaveMode = DeleteMode;
export type PortWriteRecord = { title: string; fields: Record<string, string>; bag?: string; unseen?: string[] }
  & ({ tombstone: true; mode: PortLeaveMode; from?: string } | { tombstone?: never; mode?: never; from?: never });

export interface PortMsg_Write {
  type: typeof PORT_WRITE;
  portId: string;
  txId: string;
  basis?: string;
  /** `unseen` names fields the port left out and the page never fetched: the write says nothing of them, so the island keeps its own. */
  records: PortWriteRecord[];
}

export interface PortMsg_Ask {
  type: typeof PORT_ASK;
  portId: string;
  askId: string;
  kind: PortAskKind;
  /** filter: the filter string. render/load: the title. verb: the verb name. call: the verb word, skin spelling, address or whole call sigil. cas: the CID. */
  subject?: string;
  titles?: string[];
  /** String arguments for a verb, or a call's named params; at most 64 keys and 65536 UTF-8 bytes per value. */
  args?: Record<string, string>;
  fields?: string[];
  form?: PortRenderForm;
  renderCursor?: string;
  affordanceId?: string;
  /** filter: the cursor a prior page answered as `next`; absent asks for the first page. */
  after?: string;
  /** filter: the entries one page carries at most; the island holds its own cap above it. */
  limit?: number;
  /** filter: the bytes one page carries at most; the island holds its own cap above it. */
  maxBytes?: number;
}

export interface PortMsg_Ack { type: typeof PORT_ACK; portId: string; cursor: string }

export interface PortMsg_Presence {
  type: typeof PORT_PRESENCE;
  portId: string;
  actorKey: string;
  beat?: number;
  state?: unknown;
  gone?: true;
}

/** A holder widens its open port in place: the island answers with a fresh snapshot at the wider width on the same port and lease. A width that is not wider changes nothing. */
export interface PortMsg_Widen { type: typeof PORT_WIDEN; portId: string; width: PortWidthName }

export interface PortMsg_Close {
  type: typeof PORT_CLOSE;
  portId: string;
}

/**
 * One chunk of one boot-set member, verbatim bytes as the island's CAS holds them. `member` of `members` orders the set (the engine
 * first, then each plugin blob in the island's own boot order); `i` of `n` orders the member's chunks. A receiver hashes the joined
 * bytes against `cid` and against the names its vessel gave it; the island re-hashed them before it sent.
 */
export interface PortMsg_Boot {
  type: typeof PORT_BOOT;
  portId: string;
  cid: string;
  role: "engine" | "plugin";
  member: number;
  members: number;
  i: number;
  n: number;
  bytesBase64: string;
}
export interface PortMsg_Snapshot {
  type: typeof PORT_SNAPSHOT;
  portId: string;
  snapshotId: string;
  baseCursor: string;
  i: number;
  n: number;
  records: PortWireRecord[];
  /** Titles that moved while the island read this snapshot: their copies follow as changes, so their absence here says nothing. */
  held?: string[];
}

export interface PortMsg_Changes {
  type: typeof PORT_CHANGES;
  portId: string;
  cursor: string;
  entries: Array<PortWireRecord & { seq: number; causedBy: string[] }>;
}

export interface PortMsg_Reset {
  type: typeof PORT_RESET;
  portId: string;
  reason: "island-restarted" | "compacted" | "shape-changed" | "lagged" | "face-changed";
  floorSeq: number;
  headSeq: number;
}

export interface PortMsg_Written {
  type: typeof PORT_WRITTEN;
  portId: string;
  txId: string;
  status: "applied" | "partial" | "refused";
  applied: string[];
  failed: string[];
  reason?: string;
  cursor?: string;
}

export interface PortMsg_Answer {
  type: typeof PORT_ANSWER;
  portId: string;
  askId: string;
  status: "answered" | "refused";
  reason?: string;
  /** A refused call's own words and its cure, a runnable call sigil (comms-ux 12: the glass offers the cure as the next press). */
  detail?: string;
  cure?: string;
  result?: unknown;
}

export type PortVesselToIslandMsg = PortMsg_Open | PortMsg_Write | PortMsg_Ask | PortMsg_Presence | PortMsg_Close | PortMsg_Ack | PortMsg_Widen | PortMsg_Lease | PortMsg_Gone;
/** What a port's holder hears: its island's own answers, and the vessel's word that the island left. */
export type PortHolderMsg = PortIslandToVesselMsg | PortMsg_Gone;
export type PortIslandToVesselMsg = PortMsg_Boot | PortMsg_Snapshot | PortMsg_Changes | PortMsg_Reset | PortMsg_Written | PortMsg_Answer | PortMsg_Presence;

// ── Readers ─────────────────────────────────────────────────────

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const isName = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 1024;
const isNames = (v: unknown, max = 4096): v is string[] => Array.isArray(v) && v.length <= max && v.every(isName);
const boundedBytes = (v: unknown, max: number): boolean => {
  try { return new TextEncoder().encode(JSON.stringify(v)).length <= max; }
  catch { return false; }
};
const isFields = (v: unknown): v is Record<string, string> => isRecord(v) && Object.keys(v).length <= 256
  && Object.values(v).every((x) => typeof x === "string" && new TextEncoder().encode(x).length <= SKINNY_CARRIER_THRESHOLD);
const isArgs = (v: unknown): v is Record<string, string> => isRecord(v) && Object.keys(v).length <= 64
  && Object.values(v).every((x) => typeof x === "string" && new TextEncoder().encode(x).length <= 65_536);
const PORT_BYTES_MAX = 16 * 1024 * 1024;
/** The raw bytes one `port:boot` chunk carries, and the base64 length that bound reads as on the wire. */
export const PORT_BOOT_CHUNK_BYTES = 196_608;
const PORT_BOOT_CHUNK_BASE64_MAX = Math.ceil(PORT_BOOT_CHUNK_BYTES / 3) * 4;
const WIDTHS: ReadonlySet<string> = new Set<PortWidthName>(["full", "skinny", "story", "none"]);
const ASKS: ReadonlySet<string> = new Set<PortAskKind>(["filter", "render", "load", "verb", "call", "cas", "invoke"]);
const FORMS: ReadonlySet<string> = new Set<PortRenderForm>(["html", "text", "blocks", "label-html"]);
const RESETS: ReadonlySet<string> = new Set(["island-restarted", "compacted", "shape-changed", "lagged", "face-changed"]);
const TIERS: ReadonlySet<string> = new Set(["veil", "personagroup", "contract", "public"]);
const isKahu = (v: unknown): v is KahuReachFacts => {
  if (!isRecord(v) || !isName(v["group"]) || !isName(v["nexus"]) || typeof v["sentinelMember"] !== "boolean"
    || !isRecord(v["roster"]) || !Array.isArray(v["acts"])) return false;
  const roster = v["roster"];
  return isNames(roster["keys"], 64) && isCount(roster["threshold"]) && isName(roster["sealEpochCid"]);
};

const isGrant = (v: unknown): v is PortGrant => isRecord(v) && isName(v["faceId"]) && isName(v["actor"])
  && typeof v["edits"] === "boolean" && isNames(v["bags"], 256) && typeof v["admin"] === "boolean"
  && (v["casTier"] === undefined || (isRecord(v["casTier"]) && Object.keys(v["casTier"]).length <= 4096
    && Object.values(v["casTier"]).every(tier => typeof tier === "string" && TIERS.has(tier))))
  && (v["kahu"] === undefined || v["kahu"] === null || isKahu(v["kahu"]));

/** True for a kind the port owns, in either direction. */
export function isPortKind(type: string): boolean {
  return type.startsWith("port:");
}

const wireRecord = (r: unknown): boolean =>
  isRecord(r) && isName(r["title"]) && isFields(r["fields"]) && (r["seq"] === undefined || isCount(r["seq"]))
  && (r["omitted"] === undefined || isNames(r["omitted"])) && (r["deleted"] === undefined || r["deleted"] === true)
  && (r["bag"] === undefined || isName(r["bag"]));

/** Read a vessel-to-island port message whole, or null. */
export function readPortVesselMsg(v: unknown): PortVesselToIslandMsg | null {
  if (!isRecord(v) || typeof v["type"] !== "string" || !isName(v["portId"])) return null;
  if (!boundedBytes(v, 17 * 1024 * 1024)) return null;
  switch (v["type"]) {
    case PORT_LEASE:
      return isGrant(v["grant"]) ? v as unknown as PortMsg_Lease : null;
    case PORT_GONE:
      return v as unknown as PortMsg_Gone;
    case PORT_OPEN:
      if (!isName(v["wikiUri"]) || !isName(v["actor"]) || typeof v["width"] !== "string" || !WIDTHS.has(v["width"])) return null;
      if (v["since"] !== undefined && !isName(v["since"])) return null;
      if (v["localFilter"] !== undefined && !isNames(v["localFilter"], 256)) return null;
      if (v["fields"] !== undefined && !isNames(v["fields"], 256)) return null;
      if (v["renders"] !== undefined && !(Array.isArray(v["renders"]) && v["renders"].length <= 4 && v["renders"].every((f) => typeof f === "string" && FORMS.has(f)))) return null;
      if (v["edits"] !== undefined && typeof v["edits"] !== "boolean") return null;
      if (v["presence"] !== undefined && typeof v["presence"] !== "boolean") return null;
      if (v["boot"] !== undefined && typeof v["boot"] !== "boolean") return null;
      if (!isCount(v["maxRecordBytes"]) || v["maxRecordBytes"] < 1 || v["maxRecordBytes"] > PORT_BYTES_MAX) return null;
      if (!isCount(v["maxBatchBytes"]) || v["maxBatchBytes"] < 1 || v["maxBatchBytes"] > PORT_BYTES_MAX) return null;
      return v as unknown as PortMsg_Open;
    case PORT_WRITE:
      if (!isName(v["txId"]) || (v["basis"] !== undefined && !isName(v["basis"]))) return null;
      if (!Array.isArray(v["records"]) || v["records"].length < 1 || v["records"].length > 4096) return null;
      if (!v["records"].every((r) => isRecord(r) && isName(r["title"]) && isFields(r["fields"])
        && (r["tombstone"] === undefined ? r["mode"] === undefined : r["tombstone"] === true && (r["mode"] === "reveal" || r["mode"] === "kapae"))
        && (r["from"] === undefined || (r["mode"] === "reveal" && isName(r["from"]))) && (r["unseen"] === undefined || isNames(r["unseen"])) && (r["bag"] === undefined || isName(r["bag"])))) return null;
      return v as unknown as PortMsg_Write;
    case PORT_ASK:
      if (!isName(v["askId"]) || typeof v["kind"] !== "string" || !ASKS.has(v["kind"])) return null;
      if (v["subject"] !== undefined && typeof v["subject"] !== "string") return null;
      if ((v["subject"] as string | undefined)?.length! > 65536) return null;
      if (v["titles"] !== undefined && !isNames(v["titles"])) return null;
      if (v["args"] !== undefined && !isArgs(v["args"])) return null;
      if (v["fields"] !== undefined && !isNames(v["fields"], 256)) return null;
      if (v["form"] !== undefined && !(typeof v["form"] === "string" && FORMS.has(v["form"]))) return null;
      if (v["renderCursor"] !== undefined && !isName(v["renderCursor"])) return null;
      if (v["affordanceId"] !== undefined && !isName(v["affordanceId"])) return null;
      if (v["kind"] === "invoke" && (v["subject"] !== undefined || !isName(v["affordanceId"]) || !isName(v["renderCursor"]))) return null;
      if (v["after"] !== undefined && !isName(v["after"])) return null;
      if (v["limit"] !== undefined && !(isCount(v["limit"]) && v["limit"] >= 1)) return null;
      if (v["maxBytes"] !== undefined && !(isCount(v["maxBytes"]) && v["maxBytes"] >= 1 && v["maxBytes"] <= PORT_BYTES_MAX)) return null;
      return { type: PORT_ASK, portId: v["portId"], askId: v["askId"], kind: v["kind"],
        ...(v["subject"] === undefined ? {} : { subject: v["subject"] }),
        ...(v["titles"] === undefined ? {} : { titles: v["titles"] }),
        ...(v["args"] === undefined ? {} : { args: v["args"] }),
        ...(v["fields"] === undefined ? {} : { fields: v["fields"] }),
        ...(v["form"] === undefined ? {} : { form: v["form"] }),
        ...(v["renderCursor"] === undefined ? {} : { renderCursor: v["renderCursor"] }),
        ...(v["affordanceId"] === undefined ? {} : { affordanceId: v["affordanceId"] }),
        ...(v["after"] === undefined ? {} : { after: v["after"] }),
        ...(v["limit"] === undefined ? {} : { limit: v["limit"] }),
        ...(v["maxBytes"] === undefined ? {} : { maxBytes: v["maxBytes"] }) } as PortMsg_Ask;
    case PORT_PRESENCE:
      if (!isName(v["actorKey"]) || (v["beat"] !== undefined && !isCount(v["beat"])) || (v["gone"] !== undefined && v["gone"] !== true)) return null;
      if (v["gone"] === undefined && v["beat"] === undefined) return null;   // a presence round carries its beat
      if (v["state"] !== undefined && !boundedBytes(v["state"], 4096)) return null;
      return v as unknown as PortMsg_Presence;
    case PORT_ACK:
      return isName(v["cursor"]) ? v as unknown as PortMsg_Ack : null;
    case PORT_WIDEN:
      return typeof v["width"] === "string" && WIDTHS.has(v["width"]) ? v as unknown as PortMsg_Widen : null;
    case PORT_CLOSE:
      return v as unknown as PortMsg_Close;
    default:
      return null;
  }
}

/** Read an island-to-vessel port message whole, or null. */
export function readPortIslandMsg(v: unknown): PortIslandToVesselMsg | null {
  if (!isRecord(v) || typeof v["type"] !== "string" || !isName(v["portId"])) return null;
  if (!boundedBytes(v, 17 * 1024 * 1024)) return null;
  switch (v["type"]) {
    case PORT_BOOT:
      if (typeof v["cid"] !== "string" || !/^[a-f0-9]{64}$/.test(v["cid"]) || (v["role"] !== "engine" && v["role"] !== "plugin")) return null;
      if (!isCount(v["member"]) || !isCount(v["members"]) || v["member"] < 1 || v["member"] > v["members"] || v["members"] > 4096) return null;
      if (!isCount(v["i"]) || !isCount(v["n"]) || v["i"] < 1 || v["i"] > v["n"]) return null;
      if (typeof v["bytesBase64"] !== "string" || v["bytesBase64"].length > PORT_BOOT_CHUNK_BASE64_MAX) return null;
      return v as unknown as PortMsg_Boot;
    case PORT_SNAPSHOT:
      if (!isName(v["snapshotId"]) || !isName(v["baseCursor"]) || !isCount(v["i"]) || !isCount(v["n"]) || v["i"] < 1 || v["i"] > v["n"]) return null;
      if (!Array.isArray(v["records"]) || v["records"].length > 4096 || !v["records"].every(wireRecord)) return null;
      if (v["held"] !== undefined && !isNames(v["held"])) return null;
      return v as unknown as PortMsg_Snapshot;
    case PORT_CHANGES:
      if (!isName(v["cursor"]) || !Array.isArray(v["entries"]) || v["entries"].length > 4096) return null;
      // causedBy may stand empty: a foreign origin names no txId
      if (!v["entries"].every((e) => wireRecord(e) && isCount((e as Record<string, unknown>)["seq"]) && Array.isArray((e as Record<string, unknown>)["causedBy"]) && ((e as Record<string, unknown>)["causedBy"] as unknown[]).every(isName))) return null;
      return v as unknown as PortMsg_Changes;
    case PORT_RESET:
      if (typeof v["reason"] !== "string" || !RESETS.has(v["reason"]) || !isCount(v["floorSeq"]) || !isCount(v["headSeq"])) return null;
      return v as unknown as PortMsg_Reset;
    case PORT_WRITTEN:
      if (!isName(v["txId"]) || (v["status"] !== "applied" && v["status"] !== "partial" && v["status"] !== "refused")) return null;
      if (!isNames(v["applied"]) || !isNames(v["failed"])) return null;
      if (v["status"] === "refused" && !isName(v["reason"])) return null;
      return v as unknown as PortMsg_Written;
    case PORT_ANSWER:
      if (!isName(v["askId"]) || (v["status"] !== "answered" && v["status"] !== "refused")) return null;
      if (v["status"] === "refused" && !isName(v["reason"])) return null;
      if (v["result"] !== undefined && !boundedBytes(v["result"], 4 * SKINNY_CARRIER_THRESHOLD)) return null;   // a load answers a whole book, escaped
      return v as unknown as PortMsg_Answer;
    case PORT_PRESENCE:
      return readPortVesselMsg(v) as PortMsg_Presence | null;
    default:
      return null;
  }
}

// ── Factories ───────────────────────────────────────────────────

export const mkPortBoot = (m: Omit<PortMsg_Boot, "type">): PortMsg_Boot => ({ type: PORT_BOOT, ...m });
export const mkPortSnapshot = (m: Omit<PortMsg_Snapshot, "type">): PortMsg_Snapshot => ({ type: PORT_SNAPSHOT, ...m });
export const mkPortChanges = (m: Omit<PortMsg_Changes, "type">): PortMsg_Changes => ({ type: PORT_CHANGES, ...m });
export const mkPortReset = (m: Omit<PortMsg_Reset, "type">): PortMsg_Reset => ({ type: PORT_RESET, ...m });
export const mkPortWritten = (m: Omit<PortMsg_Written, "type">): PortMsg_Written => ({ type: PORT_WRITTEN, ...m });
export const mkPortAnswer = (m: Omit<PortMsg_Answer, "type">): PortMsg_Answer => ({ type: PORT_ANSWER, ...m });
export const mkPortPresence = (m: Omit<PortMsg_Presence, "type">): PortMsg_Presence => ({ type: PORT_PRESENCE, ...m });
export const mkPortLease = (m: Omit<PortMsg_Lease, "type">): PortMsg_Lease => ({ type: PORT_LEASE, ...m });
export const mkPortGone = (m: Omit<PortMsg_Gone, "type">): PortMsg_Gone => ({ type: PORT_GONE, ...m });
