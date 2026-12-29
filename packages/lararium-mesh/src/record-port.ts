/**
 * record-port — the record port's kinds on the wire, in the `port:` namespace.
 *
 * The port carries RECORDS across the engine↔projection waist: a projection opens a port at a width, receives a
 * chunked snapshot, then changes after it, writes whole tiddlers and hears each title back whole, asks the engine for
 * filters (each answer one bounded page under a cursor), renders, loads and invokes, and shares presence. The contract stands at
 * lar:///ha.ka.ba/lares/api/pono/dreamdom-port-contract; every reader below keeps its bounds, so a malformed
 * port message vanishes at the door before any handler sees it.
 *
 * PAGE AND ISLAND STAND IN ONE BROWSER, a thread apart: a message arrives, in its order, or its thread died. So the port numbers
 * nothing, acknowledges nothing and resumes nothing; a page whose island left opens again and reads the wiki whole.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/dreamdom-port-contract
 */
import type { CapTier } from "./cap-tier.js";
import type { DeleteMode } from "./family.js";
import type { KahuReachFacts } from "./kahu-canon-reach.js";

// ── Kinds on the wire ────────────────────────────────────────────

export const PORT_OPEN     = "port:open";
export const PORT_WRITE    = "port:write";
export const PORT_ASK      = "port:ask";
export const PORT_PRESENCE = "port:presence";
export const PORT_CLOSE    = "port:close";
export const PORT_LEASE    = "port:lease";
export const PORT_GONE     = "port:gone";
export const PORT_BOOT     = "port:boot";
export const PORT_SNAPSHOT = "port:snapshot";
export const PORT_CHANGES  = "port:changes";
export const PORT_RESET    = "port:reset";
export const PORT_WRITTEN  = "port:written";
export const PORT_ANSWER   = "port:answer";

export type PortVesselKind = typeof PORT_OPEN | typeof PORT_WRITE | typeof PORT_ASK | typeof PORT_PRESENCE | typeof PORT_CLOSE | typeof PORT_LEASE | typeof PORT_GONE;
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

/**
 * THE TITLE THAT NAMES A BAG NOT HERE YET (lar:///ha.ka.ba/course/canon-arrives-whole): one device-local tiddler a bag, titled by the
 * bag's address, its `list` naming the pages that lack. The island speaks it over the port and a page lands it, never sends it.
 * LATER SINGLE SOURCE: `ARRIVING_PREFIX`, exported from `@lararium/mesh/floor-bag` once the missing-page stream lands; this constant then reads from it.
 */
export const PORT_ARRIVING_PREFIX = "$:/temp/lares/arriving/";
/** Where one layer's document stood: its bag, and the heads it read at. */
export interface PortHeads { readonly bag: string; readonly heads: readonly string[] }
/** A record as the port carries it: every field at the port's width, whole. A record the wire cannot carry whole stays out, named. */
export interface PortWireRecord {
  title: string;
  fields: Record<string, string>;
  deleted?: true;
  /** The layer this copy rests in: a page that deletes it names the layer back (`PortWriteRecord.from`). */
  bag?: string;
  /** What the herm's answer holds of canon: `held` for canon's own page, `edited` for an edit resting over one. It rides beside the fields, so no save carries it back. */
  canon?: "held" | "edited";
  /** Where the layer a save of this title lands in stood when this copy was read. */
  at?: PortHeads;
}

export interface PortMsg_Open {
  type: typeof PORT_OPEN;
  portId: string;
  wikiUri: string;
  width: PortWidthName;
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
  /** What one chunk of the snapshot weighs before the next begins. A record heavier than this rides a chunk alone, and no size refuses one. */
  maxBatchBytes: number;
}

/**
 * HOW A RECORD LEAVES, and the sender always says which (lar:///ha.ka.ba/lares/api/pono/recipe-layer-model#/delete-reveals-or-shadows):
 * `reveal` retracts the topmost record to absent and whatever lies beneath surfaces, as TiddlyWiki's own delete does; `kapae` raises
 * a shadow-tombstone that hides every lower copy. No island picks a mode for a sender that named none.
 *
 * A reveal names in `from` the layer of the copy it takes, and no other layer loses one: where that copy already left (another page's
 * delete, or this one's own before an island restart), the leave moves nothing.
 *
 * A WRITE CARRIES WHAT ONE TICK CHANGED. Each title stands or falls for itself, save one: where the island turns down any save, every leave of
 * the same write stands back (`save-refused`), so a rename loses no words.
 */
export type PortLeaveMode = DeleteMode;
/**
 * `at` SAYS WHERE A PAGE'S EDIT BEGAN: the heads of the copy the page last showed, as the island named them. The island lands the write
 * there, so Automerge merges it with whatever the page had yet to hear. A draft also carries `of`, the reading its page showed: its save begins there.
 */
export type PortWriteRecord = { title: string; fields: Record<string, string>; bag?: string; at?: readonly PortHeads[]; of?: readonly PortHeads[] }
  & ({ tombstone: true; mode: PortLeaveMode; from?: string } | { tombstone?: never; mode?: never; from?: never });

export interface PortMsg_Write {
  type: typeof PORT_WRITE;
  portId: string;
  /** Each record speaks its tiddler whole: a page holds every field of every record it shows. */
  records: PortWriteRecord[];
}

export interface PortMsg_Ask {
  type: typeof PORT_ASK;
  portId: string;
  askId: string;
  kind: PortAskKind;
  /** filter: the filter string. render/load: the title. verb: the verb name. call: the verb word, skin spelling, address or whole call sigil. cas: the CID, `titles` naming the picture whose record names it. */
  subject?: string;
  titles?: string[];
  /** String arguments for a verb, or a call's named params; at most 64 keys and 65536 UTF-8 bytes per value. */
  args?: Record<string, string>;
  fields?: string[];
  form?: PortRenderForm;
  renderCursor?: string;
  affordanceId?: string;
  /** filter, cas: the cursor a prior answer named as `next`; absent asks for the first page, or the first part of the bytes. */
  after?: string;
  /** filter: the entries one page carries at most; the island holds its own cap above it. */
  limit?: number;
  /** filter: the bytes one page carries at most; the island holds its own cap above it. */
  maxBytes?: number;
}

export interface PortMsg_Presence {
  type: typeof PORT_PRESENCE;
  portId: string;
  actorKey: string;
  beat?: number;
  state?: unknown;
  gone?: true;
}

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
  i: number;
  n: number;
  records: PortWireRecord[];
  /** Where each layer this wiki writes stood when the snapshot was read: every title it names, or names nothing of, stood so there. */
  at?: readonly PortHeads[];
}

export interface PortMsg_Changes {
  type: typeof PORT_CHANGES;
  portId: string;
  entries: PortWireRecord[];
}

/**
 * `island-restarted`: this port stands on no island now, so its holder opens again. Every other reason answers an open the island turned
 * down (`PORT_OPEN_REFUSALS`).
 */
export type PortResetReason = "island-restarted" | "open-failed" | "too-many-ports" | "face-changed";
export const PORT_OPEN_REFUSALS: ReadonlySet<string> = new Set<PortResetReason>(["open-failed", "too-many-ports", "face-changed"]);
export interface PortMsg_Reset { type: typeof PORT_RESET; portId: string; reason: PortResetReason }

/** One written title as the wiki holds it once the write settled, merged with whatever else landed; `refused` names why the write moved nothing. */
export type PortWrittenRecord = PortWireRecord & { refused?: string };
/** The answer to a write names each of its titles once, over as many messages as their weight asks. */
export interface PortMsg_Written { type: typeof PORT_WRITTEN; portId: string; records: PortWrittenRecord[] }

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

export type PortVesselToIslandMsg = PortMsg_Open | PortMsg_Write | PortMsg_Ask | PortMsg_Presence | PortMsg_Close | PortMsg_Lease | PortMsg_Gone;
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
/** Whether a record's fields cross the wire as they stand: at most 256, each a string of any length. TiddlyWiki bounds no tiddler, so neither does the port. */
export const isPortFields = (v: unknown): v is Record<string, string> => isRecord(v) && Object.keys(v).length <= 256
  && Object.values(v).every((x) => typeof x === "string");
const isHeads = (v: unknown): v is PortHeads => isRecord(v) && isName(v["bag"]) && isNames(v["heads"]);
const isHeadsList = (v: unknown): v is PortHeads[] => Array.isArray(v) && v.length <= 256 && v.every(isHeads);
const isArgs = (v: unknown): v is Record<string, string> => isRecord(v) && Object.keys(v).length <= 64
  && Object.values(v).every((x) => typeof x === "string" && new TextEncoder().encode(x).length <= 65_536);
const PORT_BYTES_MAX = 16 * 1024 * 1024;
/** The raw bytes one `port:boot` chunk carries, and the base64 length that bound reads as on the wire. */
export const PORT_BOOT_CHUNK_BYTES = 196_608;
const PORT_BOOT_CHUNK_BASE64_MAX = Math.ceil(PORT_BOOT_CHUNK_BYTES / 3) * 4;
const WIDTHS: ReadonlySet<string> = new Set<PortWidthName>(["full", "skinny", "story", "none"]);
const ASKS: ReadonlySet<string> = new Set<PortAskKind>(["filter", "render", "load", "verb", "call", "cas", "invoke"]);
const FORMS: ReadonlySet<string> = new Set<PortRenderForm>(["html", "text", "blocks", "label-html"]);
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
  isRecord(r) && isName(r["title"]) && isPortFields(r["fields"])
  && (r["deleted"] === undefined || r["deleted"] === true)
  && (r["bag"] === undefined || isName(r["bag"]))
  && (r["canon"] === undefined || r["canon"] === "held" || r["canon"] === "edited")
  && (r["at"] === undefined || isHeads(r["at"]));

/** Read a vessel-to-island port message whole, or null. */
export function readPortVesselMsg(v: unknown): PortVesselToIslandMsg | null {
  if (!isRecord(v) || typeof v["type"] !== "string" || !isName(v["portId"])) return null;
  switch (v["type"]) {
    case PORT_LEASE:
      return isGrant(v["grant"]) ? v as unknown as PortMsg_Lease : null;
    case PORT_GONE:
      return v as unknown as PortMsg_Gone;
    case PORT_OPEN:
      if (!isName(v["wikiUri"]) || !isName(v["actor"]) || typeof v["width"] !== "string" || !WIDTHS.has(v["width"])) return null;
      if (v["localFilter"] !== undefined && !isNames(v["localFilter"], 256)) return null;
      if (v["fields"] !== undefined && !isNames(v["fields"], 256)) return null;
      if (v["renders"] !== undefined && !(Array.isArray(v["renders"]) && v["renders"].length <= 4 && v["renders"].every((f) => typeof f === "string" && FORMS.has(f)))) return null;
      if (v["edits"] !== undefined && typeof v["edits"] !== "boolean") return null;
      if (v["presence"] !== undefined && typeof v["presence"] !== "boolean") return null;
      if (v["boot"] !== undefined && typeof v["boot"] !== "boolean") return null;
      if (!isCount(v["maxBatchBytes"]) || v["maxBatchBytes"] < 1 || v["maxBatchBytes"] > PORT_BYTES_MAX) return null;
      return v as unknown as PortMsg_Open;
    case PORT_WRITE:
      if (!Array.isArray(v["records"]) || v["records"].length < 1 || v["records"].length > 4096) return null;
      if (!v["records"].every((r) => isRecord(r) && isName(r["title"]) && isPortFields(r["fields"])
        && (r["tombstone"] === undefined ? r["mode"] === undefined : r["tombstone"] === true && (r["mode"] === "reveal" || r["mode"] === "kapae"))
        && (r["from"] === undefined || (r["mode"] === "reveal" && isName(r["from"]))) && (r["bag"] === undefined || isName(r["bag"])) && (r["at"] === undefined || isHeadsList(r["at"])) && (r["of"] === undefined || isHeadsList(r["of"])))) return null;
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
    case PORT_CLOSE:
      return v as unknown as PortMsg_Close;
    default:
      return null;
  }
}

/** Read an island-to-vessel port message whole, or null. */
export function readPortIslandMsg(v: unknown): PortIslandToVesselMsg | null {
  if (!isRecord(v) || typeof v["type"] !== "string" || !isName(v["portId"])) return null;
  switch (v["type"]) {
    case PORT_BOOT:
      if (typeof v["cid"] !== "string" || !/^[a-f0-9]{64}$/.test(v["cid"]) || (v["role"] !== "engine" && v["role"] !== "plugin")) return null;
      if (!isCount(v["member"]) || !isCount(v["members"]) || v["member"] < 1 || v["member"] > v["members"] || v["members"] > 4096) return null;
      if (!isCount(v["i"]) || !isCount(v["n"]) || v["i"] < 1 || v["i"] > v["n"]) return null;
      if (typeof v["bytesBase64"] !== "string" || v["bytesBase64"].length > PORT_BOOT_CHUNK_BASE64_MAX) return null;
      return v as unknown as PortMsg_Boot;
    case PORT_SNAPSHOT:
      if (!isCount(v["i"]) || !isCount(v["n"]) || v["i"] < 1 || v["i"] > v["n"]) return null;
      if (!Array.isArray(v["records"]) || v["records"].length > 4096 || !v["records"].every(wireRecord) || (v["at"] !== undefined && !isHeadsList(v["at"]))) return null;
      return v as unknown as PortMsg_Snapshot;
    case PORT_CHANGES:
      if (!Array.isArray(v["entries"]) || v["entries"].length > 4096 || !v["entries"].every(wireRecord)) return null;
      return v as unknown as PortMsg_Changes;
    case PORT_RESET:
      if (v["reason"] !== "island-restarted" && !PORT_OPEN_REFUSALS.has(String(v["reason"]))) return null;
      return v as unknown as PortMsg_Reset;
    case PORT_WRITTEN:
      if (!Array.isArray(v["records"]) || v["records"].length > 4096
        || !v["records"].every((r) => wireRecord(r) && ((r as PortWrittenRecord).refused === undefined || isName((r as PortWrittenRecord).refused)))) return null;
      return v as unknown as PortMsg_Written;
    case PORT_ANSWER:
      if (!isName(v["askId"]) || (v["status"] !== "answered" && v["status"] !== "refused")) return null;
      if (v["status"] === "refused" && !isName(v["reason"])) return null;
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
