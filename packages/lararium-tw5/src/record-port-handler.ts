/** The record port binds one island's store, log, asks, and clockless presence. */
import { wikiHoldsHand, wikiLandsWhole } from "./island-recipe.js";
import {
  readPortVesselMsg, mkPortAnswer, mkPortChanges, mkPortPresence, mkPortReset,
  mkPortBoot, mkPortSnapshot, mkPortWritten, PORT_BOOT_CHUNK_BYTES,
  type PortMsg_Open, type PortMsg_Ask, type PortMsg_Write, type PortMsg_Written, type PortWireRecord,
} from "@lararium/mesh/record-port";
import { isVerbRefusal, VerbRefusal } from "@lararium/mesh/verb-refusal";
import { requireKahuReach, type KahuReachSource } from "@lararium/mesh/kahu-canon-reach";
import { type CapTier } from "@lararium/mesh/cap-tier";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { fieldStringsOf } from "@lararium/mesh/carrier-form";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import type { ChangeOrigin, LarTiddlerChange } from "@lararium/mesh/tiddler-store";
import type { IslandCap } from "./island-caps.js";
import type { IslandContext } from "./island-context.js";
import { draftBaseFields, readDraftBase, withoutDraftBase, type DraftBase } from "./draft-book.js";
import { createPortLog, PORT_LAG_BYTES, portBytes, createTxLedger, transactionDigest, validateTx, type PortEntry } from "./record-port-log.js";
import { localFilter, projectRecord, load, type PortShape } from "./record-port-projection.js";
import { PresenceTracker } from "./record-port-presence.js";
import { gateInvoke, type AuthorityResult, type InvokeRequest } from "./record-port-invoke-gate.js";
import { RecordingDocument, RecordingNode, cameraContainer, cameraDocument, fireRecorded } from "./recording-document.js";
import { toBlocks, toLabelHtml, toText, type Block } from "./recording-serialisers.js";
import { mountCamera } from "./tw5-camera.js";
import { registerActionReactors, makeTw5Deserializer } from "./action-handler.js";
import { VerbTable, makeCallReactor, callHostNow, type VerbContext } from "./verb-dispatcher.js";
import { callReaderOf, evaluatorOf, type EvaluatorWiki, type MacroCallParse } from "./modules/call.js";
import { checkFilter, pageFilterAnswer, type FilterEntry } from "./filter-page.js";
import { filtersText, houseFilterWikiOf } from "./house-filters.js";

export interface RecordPortOptions {
  authority?: (req: InvokeRequest) => AuthorityResult;
  faceOf?: (portId: string) => object | undefined;
  /** The composer lends bag grants tied to the verified face. */
  verbCap?: (face: object, portId: string) => VerbContext["cap"];
  /** The composer binds an actor to the transport; client actor labels carry presence only. */
  actorOf?: (portId: string) => string | undefined;
  /** The port builds its own ACTION table; a caller can substitute a table for a focused witness. */
  verbs?: (ctx: IslandContext) => VerbTable;
  kahuReach?: (portId: string) => KahuReachSource | undefined;
  casTierOf?: (cid: string, portId: string) => CapTier | undefined;
  /** The composer lends a server-held write grant for this port and actor. */
  mayEdit?: (portId: string, actor: string) => boolean;
  lapseRounds?: number;
  lagByteBudget?: number;
  retainEntries?: number;
  /** Maximum actor ledgers retained across port opens. */
  maxActors?: number;
  /** Writes one port may hold admitted and unsettled; the next refuses `write-queue-full` (default 16). */
  maxQueuedWrites?: number;
  /** Live ports one island serves; an open past it gets a `lagged` reset (the island could not serve it) and holds nothing (default 64). */
  maxPorts?: number;
  /** Asks one port may hold started and unanswered; the next refuses `ask-queue-full` (default 32). */
  maxAsks?: number;
  /** The composer lends the bags a port may name in a write: admin on that bag for the bound actor. Absent, every explicit bag refuses `bag-not-granted`. */
  bagGrant?: (portId: string, actor: string, bag: string) => boolean;
  /**
   * The composer's word on the layer a page's write reaches, asked before anything lands: a throw refuses the write by name, and the
   * answer names whose write it is (`ChangeOrigin.face`) and the last look it meets as it enters. Absent, a write names no face.
   */
  mayLand?: (bag: string) => Pick<ChangeOrigin, "face" | "fence">;
  bootNonce?: string;
}

interface ActorState {
  ledger: ReturnType<typeof createTxLedger>;
  written: Map<string, PortMsg_Written>;
  unanswered: Set<string>;
}

interface OpenPort {
  readonly open: PortMsg_Open;
  readonly boundActor: string;
  readonly presenceActor: string;
  readonly shape: PortShape;
  closed: boolean;
  held: boolean;
  opening: boolean;
  baseSeq: number;
  readonly dirty: Set<string>;
  readonly buffered: PortEntry[];
  readonly pending: Array<{ seq: number; bytes: number }>;
  pendingBytes: number;
  ackSeq: number;
  postedSeq: number;
  snapshotId?: string;
  rendered: { cursor: string; stale: boolean; affordances: Map<string, { node: RecordingNode; kind: string }>; stop: () => void } | undefined;
  readonly written: Map<string, PortMsg_Written>;
  readonly ledger: ReturnType<typeof createTxLedger>;
  readonly actorState: ActorState;
  readonly actorTableFull: boolean;
  /** The face id the open proved; every later ask and write must still read the same id. */
  readonly faceId: string | undefined;
  /** Writes admitted and not yet settled; the queue holds each message whole, so the count is bounded at admission. */
  queuedWrites: number;
  /** Tells the holder this port ended here, where no message of its own would hear an answer. */
  readonly ended: (reason: "face-changed") => void;
  /** Asks started and not yet answered; the count is bounded at admission like the write queue. */
  asksInFlight: number;
}

export type RecordPortCap = IslandCap & { transportGone(portId: string): void };

function affordanceNodes(block: Block, root: RecordingNode): Map<string, { node: RecordingNode; kind: string }> {
  const nodes = new Map<number, RecordingNode>();
  const walk = (node: RecordingNode): void => { nodes.set(node.nodeId, node); for (const child of node.childNodes) walk(child); };
  walk(root);
  const offered = new Map<string, { node: RecordingNode; kind: string }>();
  const visit = (part: Block): void => {
    for (const item of part.affordances) {
      const node = nodes.get(item.nodeId);
      if (node && node.listeners.some(listener => listener.type === item.kind)) offered.set(item.id, { node, kind: item.kind });
    }
    for (const child of part.children) visit(child);
  };
  visit(block);
  return offered;
}

/** A record's fields as TW5's own strings (`getFieldStrings`, engine-free): an instant as `YYYYMMDDHHMMSSmmm`, never ISO. */
/** A record's fields as a page reads them: a draft's base stays the island's own knowledge (`draft-book.ts`). */
const fieldsOf = (record: LarTiddlerRecord): Record<string, string> => withoutDraftBase(fieldStringsOf(record.tiddler));

function visible(title: string, port: OpenPort): boolean {
  return !localFilter(title) && !(port.open.localFilter ?? []).some(prefix => title.startsWith(prefix));
}

function projected(entry: PortEntry, port: OpenPort): PortWireRecord & { seq: number; causedBy: string[] } {
  const value = projectRecord(entry, port.shape);
  return { title: entry.title, seq: entry.seq, fields: value.fields as Record<string, string>,
    omitted: [...value.omitted], ...(entry.deleted ? { deleted: true as const } : entry.bag === undefined ? {} : { bag: entry.bag }), causedBy: [...entry.causedBy] };
}

/** Wider ports carry more of each record; a widen only moves up this order. */
const WIDTH_RANK: Record<string, number> = { none: 0, skinny: 1, story: 2, full: 3 };

/** Whether one record outweighs a batch by itself. A character takes six bytes at most on the wire, so only a long record gets weighed. */
const pastBatch = (record: { readonly title: string; readonly fields: Readonly<Record<string, unknown>> }, max: number): boolean =>
  Object.values(record.fields).reduce((sum: number, value) => sum + String(value).length, record.title.length) * 6 > max - 4096
  && portBytes({ title: record.title, fields: record.fields }) > max - 4096;

export function hasRecordPort(opts: RecordPortOptions = {}): RecordPortCap {
  const maxActors = opts.maxActors ?? 256;
  if (!Number.isSafeInteger(maxActors) || maxActors < 1) throw new RangeError("maxActors");
  const maxAsks = opts.maxAsks ?? 32;
  if (!Number.isSafeInteger(maxAsks) || maxAsks < 1) throw new RangeError("maxAsks");
  const maxPorts = opts.maxPorts ?? 64;
  if (!Number.isSafeInteger(maxPorts) || maxPorts < 1) throw new RangeError("maxPorts");
  const maxQueuedWrites = opts.maxQueuedWrites ?? 16;
  if (!Number.isSafeInteger(maxQueuedWrites) || maxQueuedWrites < 1) throw new RangeError("maxQueuedWrites");
  const nonce = (opts.bootNonce ?? crypto.randomUUID()).replaceAll(".", "");
  const log = createPortLog({ bootNonce: nonce, lagByteBudget: opts.lagByteBudget ?? PORT_LAG_BYTES,
    ...(opts.retainEntries === undefined ? {} : { retainEntries: opts.retainEntries }) });
  const presence = new PresenceTracker(opts.lapseRounds);
  const ports = new Map<string, OpenPort>();
  /** Ports a newer open of the same actor replaced. */
  const superseded = new Set<string>();
  let islandFace: string | undefined;
  /** The face's scope key: the verifier's stable `id`. A lent lookup that throws or names no string id yields null. */
  const readFace = (portId: string): string | null | undefined => {
    if (!opts.faceOf) return undefined;
    try {
      const face = opts.faceOf(portId) as { id?: unknown } | undefined;
      return face !== undefined && face !== null && typeof face.id === "string" && face.id !== "" ? face.id : null;
    } catch { return null; }
  };

  const actors = new Map<string, ActorState>();
  const tokens = new Map<string, { portId: string; txId: string }>();
  let tokenCounter = 0;
  const queued: Array<{ change: LarTiddlerChange; causedBy: string[]; by: string | undefined }> = [];
  let flushQueued = false;
  const lastSeq = new Map<string, number>();
  /** The newest entry of each title and the port whose write moved it, beside the newest one some other hand moved: enough to answer
   *  "what did another hand last move here" for every port. */
  const lastMoved = new Map<string, { seq: number; by: string | undefined; other: number }>();
  const foreignSeq = (title: string, portId: string): number => { const moved = lastMoved.get(title); return !moved ? 0 : moved.by === portId ? moved.other : moved.seq; };
  let writes: Promise<void> = Promise.resolve();
  let presenceSource: string | undefined;
  /** WHERE EACH OPEN DRAFT BEGAN, by the draft's title: its page, and the bag and heads that page rested at. The save merges from there. */
  const draftsOpen = new Map<string, { of: string; base: DraftBase }>();
  const noteDraft = async (ctx: IslandContext, title: string, of: string): Promise<DraftBase | undefined> => {
    const known = draftsOpen.get(title);
    if (known?.of === of) return known.base;
    const held = await ctx.composite.get(title);
    let base = held && !held.meta?.deleted ? readDraftBase(held.tiddler as Record<string, unknown>) : undefined;
    if (!base) {
      const page = await ctx.composite.resolveLayered(of);
      if (!page?.heads?.length) return undefined;
      base = { baseBag: page.bagId, baseHeads: page.heads, absent: Boolean(page.record.meta?.deleted) };
    }
    draftsOpen.set(title, { of, base });
    return base;
  };
  /** The heads a save of `title` into `bag` builds on: its open draft's, where that bag still holds them. None read as no base. */
  const baseOf = (ctx: IslandContext, title: string, bag: string): readonly string[] | undefined => {
    for (const { of, base } of draftsOpen.values()) if (of === title && base.baseBag === bag && !base.absent)
      return ctx.composite.layerHolding(base.baseHeads)?.bagId === bag ? base.baseHeads : undefined;
    return undefined;
  };
  const verbs = new Map<string, VerbTable>();
  const verbTable = (ctx: IslandContext, portId: string): VerbTable => {
    const prior = verbs.get(portId);
    if (prior) return prior;
    if (opts.verbs) {
      const table = opts.verbs(ctx);
      verbs.set(portId, table);
      return table;
    }
    const table = new VerbTable();
    registerActionReactors(table, { composite: ctx.composite, diskMirrors: ctx.diskMirrors ?? [], tw5: makeTw5Deserializer(ctx.tw5),
      ...(ctx.floorCanon ? { floorCanon: ctx.floorCanon } : {}),
      ...(ctx.resolveByCid ? { resolveByCid: ctx.resolveByCid } : {}),
      ...(opts.kahuReach ? { kahuReach: () => opts.kahuReach?.(portId)?.() ?? null } : {}) });
    verbs.set(portId, table);
    return table;
  };

  const finish = (port: OpenPort): void => {
    if (port.snapshotId) log.finishSnapshot(port.snapshotId);
    delete port.snapshotId;
  };
  const drop = (portId: string): void => {
    const port = ports.get(portId);
    if (!port) return;
    port.closed = true;
    port.rendered?.stop();
    finish(port);
    presence.close(portId);
    ports.delete(portId);
    verbs.delete(portId);
  };
  /** A port serves only while the face its open proved still stands; a changed face retires the port. */
  const faceChanged = (port: OpenPort): boolean =>
    port.faceId !== undefined && opts.faceOf !== undefined && readFace(port.open.portId) !== port.faceId;
  /** THE FACE LEFT, AND THE PORT WITH IT: its holder hears so by a reset, and a fresh open proves the face that stands now, or refuses. */
  const retire = (port: OpenPort): void => { drop(port.open.portId); port.ended("face-changed"); };
  const faceHolds = (port: OpenPort): boolean => {
    if (port.closed) return false;
    if (!faceChanged(port)) return true;
    retire(port);
    return false;
  };
  const postEntries = (ctx: IslandContext, port: OpenPort, entries: readonly PortEntry[]): void => {
    if (!faceHolds(port) || port.held) return;
    if (port.opening) { port.buffered.push(...entries); return; }
    const kept = entries.filter(entry => visible(entry.title, port));
    if (!kept.length) return;
    if (kept.length > 4096) {
      port.held = true;
      ctx.post(mkPortReset({ portId: port.open.portId, reason: "lagged", floorSeq: log.floorSeq, headSeq: log.headSeq }));
      return;
    }
    const wire = mkPortChanges({ portId: port.open.portId, entries: kept.map(entry => projected(entry, port)),
      cursor: log.cursorOf(port.shape, kept.at(-1)!.seq) });
    const size = new TextEncoder().encode(JSON.stringify(wire)).length;
    port.pending.push({ seq: kept.at(-1)!.seq, bytes: size });
    port.pendingBytes += size;
    if (port.pendingBytes > (opts.lagByteBudget ?? PORT_LAG_BYTES)) {
      port.held = true;
      port.pending.length = 0;
      port.pendingBytes = 0;
      ctx.post(mkPortReset({ portId: port.open.portId, reason: "lagged", floorSeq: log.floorSeq, headSeq: log.headSeq }));
      return;
    }
    ctx.post(wire);
    port.postedSeq = Math.max(port.postedSeq, kept.at(-1)!.seq);
  };
  const flush = (ctx: IslandContext): void => {
    flushQueued = false;
    if (!queued.length) return;
    const batch = queued.splice(0);
    const records = batch.map(({ change }) => ({ title: change.title,
      fields: change.record ? fieldsOf(change.record) : {},
      deleted: change.record === null || change.record.meta?.deleted === true }));
    const { seq } = log.append(records, batch.map(item => item.causedBy));
    const logged: PortEntry[] = records.map((record, index) => {
      const entrySeq = seq - records.length + index + 1;
      lastSeq.set(record.title, entrySeq);
      const { by } = batch[index]!, last = lastMoved.get(record.title);
      lastMoved.set(record.title, { seq: entrySeq, by, other: !last ? 0 : last.by === by ? last.other : last.seq });
      const { bag } = batch[index]!.change;
      return { ...record, seq: entrySeq, causedBy: batch[index]!.causedBy, ...(bag === undefined ? {} : { bag }) };
    });
    for (const port of ports.values()) postEntries(ctx, port, logged);
  };
  /**
   * Hand the port this island's boot set: the engine blob, then each plugin blob, verbatim from the island's own CAS, each re-hashed
   * against its CID before a byte leaves. A member the CAS cannot answer true ends the handoff with nothing more sent, and the
   * projection names the member it never received. Returns false when the port closed or its face moved while the bytes resolved.
   */
  const postBoot = async (msg: PortMsg_Open, ctx: IslandContext, port: OpenPort): Promise<boolean> => {
    const set = ctx.bootSet;
    if (!set || !ctx.resolveByCid) return true;
    const cids = [set.engineCid, ...set.pluginCids];
    for (let member = 1; member <= cids.length; member++) {
      const cid = cids[member - 1]!.toLowerCase();
      const bytes = await ctx.resolveByCid(cid);
      if (!faceHolds(port) || ports.get(msg.portId) !== port) return false;
      if (!bytes) return true;
      const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
      if (!faceHolds(port) || ports.get(msg.portId) !== port) return false;
      if (Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("") !== cid) return true;
      const n = Math.max(1, Math.ceil(bytes.byteLength / PORT_BOOT_CHUNK_BYTES));
      for (let i = 1; i <= n; i++) {
        const part = bytes.subarray((i - 1) * PORT_BOOT_CHUNK_BYTES, i * PORT_BOOT_CHUNK_BYTES);
        let binary = "";
        for (let offset = 0; offset < part.length; offset += 32768) binary += String.fromCharCode(...part.subarray(offset, offset + 32768));
        ctx.post(mkPortBoot({ portId: msg.portId, cid, role: member === 1 ? "engine" : "plugin", member, members: cids.length, i, n, bytesBase64: btoa(binary) }));
      }
    }
    return true;
  };
  const open = async (msg: PortMsg_Open, ctx: IslandContext, port: OpenPort): Promise<void> => {
    if (msg.since) {
      const answer = log.changesSince(msg.since, port.shape);
      if ("reset" in answer) ctx.post(mkPortReset({ portId: msg.portId, ...answer.reset }));
      else postEntries(ctx, port, answer.entries);
    } else {
      const reservation = log.openSnapshot(port.shape, [], msg.maxBatchBytes, port.baseSeq);
      port.snapshotId = reservation.snapshotId;
      try {
        // THE BOOT HANDOFF rides ahead of the snapshot: a projection that boots its own engine receives this island's boot set whole
        // before any record, so its engine unpacks the same plugins this one did (`port:boot`).
        if (msg.boot && !(await postBoot(msg, ctx, port))) return;
        const entries = await ctx.composite.entries();
        if (!faceHolds(port) || ports.get(msg.portId) !== port) return;
        // WHAT MOVED WHILE THE ISLAND READ crosses after the snapshot as a change, and the snapshot names it: a page that read the gap as
        // an absence once swept the tiddler, or sent its own words over a peer's. Past the wire's count the page opens afresh.
        const held = [...port.dirty].filter(title => visible(title, port));
        if (held.length > 4096) throw new RangeError("snapshot-held-too-many");
        const records = entries.filter(entry => visible(entry.title, port) && !port.dirty.has(entry.title)).map(entry => {
          // A draft that stood before this island woke carries its own base.
          const of = entry.record.tiddler["draft.of"], base = of && !draftsOpen.has(entry.title) ? readDraftBase(entry.record.tiddler as Record<string, unknown>) : undefined;
          if (base) draftsOpen.set(entry.title, { of: String(of), base });
          const whole = { title: entry.title, seq: lastSeq.get(entry.title) ?? 0, fields: fieldsOf(entry.record) };
          const shaped = projectRecord(whole, port.shape);
          // A RECORD PAST THE PORT'S OWN BATCH CROSSES SKINNY, its heavy fields named as omitted: the page loads them as it opens the
          // tiddler, and one large picture never keeps a wiki shut.
          const value = pastBatch(shaped, msg.maxBatchBytes) ? projectRecord(whole, { ...port.shape, width: "skinny" }) : shaped;
          return { title: value.title, seq: value.seq ?? 0, fields: value.fields as Record<string, string>, omitted: [...value.omitted] };
        });
        const omitted = new Map(records.map(record => [record.title, record.omitted])), rests = new Map(entries.map(entry => [entry.title, entry.bagId]));
        const snapshot = log.openSnapshot(port.shape, records, msg.maxBatchBytes, port.baseSeq);
        log.finishSnapshot(reservation.snapshotId);
        port.snapshotId = snapshot.snapshotId;
        for (const chunk of snapshot.chunks) {
          if (!faceHolds(port) || ports.get(msg.portId) !== port || port.snapshotId !== snapshot.snapshotId) break;
          ctx.post(mkPortSnapshot({ portId: msg.portId, snapshotId: snapshot.snapshotId,
            baseCursor: log.cursorOf(port.shape, snapshot.baseSeq), i: chunk.i, n: chunk.n,
            records: chunk.records.map(record => ({ title: record.title, seq: record.seq ?? 0,
              fields: { ...record.fields },
              omitted: omitted.get(record.title) ?? [],
              ...(record.deleted ? { deleted: true as const } : { bag: rests.get(record.title)! }) })),
            ...(chunk.i === 1 && held.length ? { held } : {}) }));
        }
        finish(port);
        port.opening = false;
        if (port.buffered.length) {
          const buffered = port.buffered.splice(0);
          postEntries(ctx, port, buffered);
        }
        const tail = log.changesSince(log.cursorOf(port.shape, snapshot.baseSeq), port.shape);
        if ("entries" in tail) postEntries(ctx, port, tail.entries.filter(entry => !port.dirty.has(entry.title)));
      } catch {
        port.opening = false;
        finish(port);
        port.buffered.length = 0;
        port.dirty.clear();
        // A failed store read leaves this port unable to serve its snapshot; lagged asks the client to reopen.
        port.held = true;
        if (faceHolds(port) && ports.get(msg.portId) === port)
          ctx.post(mkPortReset({ portId: msg.portId, reason: "lagged", floorSeq: log.floorSeq, headSeq: log.headSeq }));
        return;
      }
    }
    if (faceHolds(port) && msg.presence) for (const value of presence.snapshotFor(msg.portId))
      ctx.post(mkPortPresence({ portId: msg.portId, ...value }));
  };
  /**
   * A REVEAL TAKES THE TOPMOST RECORD OR NOTHING (`reveal-top-unwritable`, the tiddler door's own refusal): where the title's topmost
   * record rests outside the layer this leave lands in, or the engine alone holds the title, there stands nothing here to retract. A
   * title nobody holds leaves quietly. The read opens each copy beneath, so the one that surfaces reaches the ports whole.
   *
   * A KĀPAE NEVER FALLS TO A STOCK DELETE (`reveal-over-kapae`): lowering one stands as its own act (`kapae`#/law), and the page that
   * sent this read a copy, never the hide another hand raised over it meanwhile. ONE COPY FALLS TO ONE DELETE (`stale-basis`): `from`
   * names the layer of the copy the page read, so a second delete of that copy never takes the next one down.
   *
   * NO DELETE TAKES WORDS ITS PAGE NEVER READ (`stale-basis`): `read` holds the port's own acknowledgement as the write arrived, so an
   * entry of this title another hand moved past it still travelled to the page when the person deleted. And where two writable layers
   * hold the title, a leave that names no `from` could take either copy, so it refuses (`reveal-layer-unnamed`).
   *
   * AN UNREAD LAYER BENEATH HOLDS UP NO REVEAL (`unknownBeneath`). That guard serves a delete that named no mode, where the house must
   * choose between hiding and revealing; a record here always names one, and `reveal` means whatever stands beneath surfaces, a copy
   * the island reads later too. The tiddler door answers a named reveal the same way.
   */
  const requireRevealable = async ({ title, from }: PortMsg_Write["records"][number], bag: string, read: number, portId: string, ctx: IslandContext): Promise<void> => {
    const top = await ctx.composite.resolveLayered(title);
    if (top?.record.meta?.deleted) throw new VerbRefusal("reveal-over-kapae", `a kapae in ${top.bagId} hides "${title}", and a reveal lowers none`);
    if (top && from !== undefined && top.bagId !== from) throw new VerbRefusal("stale-basis", `the copy of "${title}" this page read in ${from} left; the one that stands now rests in ${top.bagId}`);
    if (top && foreignSeq(title, portId) > read) throw new VerbRefusal("stale-basis", `another hand moved "${title}" and this page had not read it yet`);
    const engineAlone = !top && (ctx.tw5.$tw?.wiki as { tiddlerExists?(title: string): boolean } | undefined)?.tiddlerExists?.(title) === true && !wikiHoldsHand(ctx.tw5, title);
    if (top ? top.bagId !== bag : engineAlone)
      throw new VerbRefusal("reveal-top-unwritable", `the topmost record of "${title}" rests in ${top?.bagId ?? "no mounted layer"}, and this leave lands in ${bag}; a kapae hides it instead`);
    const copies = await ctx.composite.resolveAll(title);
    if (from === undefined && copies.filter((copy) => ctx.composite.hasWritableBag(copy.bagId)).length > 1)
      throw new VerbRefusal("reveal-layer-unnamed", `${copies.map((copy) => copy.bagId).join(" and ")} each hold "${title}", and this leave names none of them in from`);
  };
  /** `read` holds what the port had acknowledged as this write arrived: later acknowledgements say nothing of what the person saw. */
  const write = async (msg: PortMsg_Write, ctx: IslandContext, port: OpenPort, read: number): Promise<void> => {
    const answer = (status: "applied" | "partial" | "refused", applied: string[], failed: string[], reason?: string) => {
      const wire = mkPortWritten({ portId: msg.portId, txId: msg.txId, status, applied, failed,
        ...(reason ? { reason } : {}), cursor: log.cursorOf(port.shape, log.headSeq) });
      if (status !== "refused") {
        port.written.set(msg.txId, wire);
        if (port.written.size > 1024) port.written.delete(port.written.keys().next().value!);
      }
      if (faceHolds(port)) ctx.post(wire);
    };
    if (port.closed) return;
    if (port.faceId !== undefined && readFace(msg.portId) !== port.faceId) {
      if (!port.closed) ctx.post(mkPortWritten({ portId: msg.portId, txId: msg.txId, status: "refused", applied: [], failed: [], reason: "face-changed" }));
      if (!port.closed) retire(port);
      return;
    }
    if (port.actorTableFull) { answer("refused", [], [], "actor-table-full"); return; }
    const digest = transactionDigest(msg.records);
    if (!port.ledger.matches(msg.txId, digest)) { answer("refused", [], [], "txid-payload-mismatch"); return; }
    const prior = port.ledger.has(msg.txId) ? port.written.get(msg.txId) : undefined;
    if (prior?.status === "applied") { if (faceHolds(port)) ctx.post({ ...prior, portId: msg.portId }); return; }
    let granted = false;
    try { granted = port.open.edits === true && opts.mayEdit?.(msg.portId, port.boundActor) === true; }
    catch { /* A failed lookup grants nothing. */ }
    if (!granted) { answer("refused", [], [], "edits-not-granted"); return; }
    // An explicit bag is no edit of the wiki: the composer must lend the bag, and a house canon bag also meets
    // the Kahu predicate the verbs meet.
    for (const bag of new Set(msg.records.flatMap(record => record.bag ? [record.bag] : []))) {
      let lent = false;
      try { lent = opts.bagGrant?.(msg.portId, port.boundActor, bag) === true; } catch { /* A failed lookup grants nothing. */ }
      if (!lent) { answer("refused", [], [], "bag-not-granted"); return; }
      try { await requireKahuReach(bag, opts.kahuReach?.(msg.portId), "port write"); }
      catch { answer("refused", [], [], "kahu-reach"); return; }
    }
    if (!prior && msg.basis && msg.basis !== log.cursorOf(port.shape, log.headSeq)) {
      answer("refused", [], [], "stale-basis"); return;
    }
    const records = msg.records.map(record => ({ title: record.title, fields: record.fields,
      ...(record.tombstone ? { deleted: true } : {}) }));
    const verdict = validateTx(records, { maxRecordBytes: port.open.maxRecordBytes,
      maxBatchBytes: port.open.maxBatchBytes, validateRecord: record => localFilter(record.title) ? "local-title" : undefined });
    if ("refused" in verdict) { answer("refused", [], [], verdict.refused); return; }
    // A FIELD THE PAGE NEVER HELD STAYS AS IT RESTS: a page edits a long tiddler's tags before its body arrived, and the body stands.
    if (msg.records.some(record => record.unseen?.length && !record.tombstone)) {
      const whole: PortMsg_Write["records"] = [];
      for (const record of msg.records) {
        const held = record.unseen?.length && !record.tombstone ? await ctx.composite.get(record.title) : undefined;
        const resting = held && !held.meta?.deleted ? fieldsOf(held) as Record<string, string> : {};
        const fields = { ...record.fields };
        for (const key of record.unseen ?? []) if (!Object.hasOwn(fields, key) && Object.hasOwn(resting, key)) fields[key] = resting[key]!;
        whole.push({ ...record, fields });
      }
      msg = { ...msg, records: whole };
      if (!faceHolds(port)) return;
    }
    // A SAVE LANDS WHERE THE WIKI'S OWN CASCADE SENDS IT (`saveBagOf`), as a save on the island does: a draft rests in the draft
    // layer, never in the working layer its page will be saved to. A delete lands in the layer its record rests in (`deleteBagOf`).
    const working = ctx.composite.defaultWritableBagId();
    const landsIn = new Map<PortMsg_Write["records"][number], string>(), origins = new Map<string, Pick<ChangeOrigin, "face" | "fence">>();
    try {
      for (const record of msg.records) {
        const bag = record.bag ?? (!ctx.saveBagOf ? working : record.tombstone && ctx.deleteBagOf ? ctx.deleteBagOf(record.title)
          : ctx.saveBagOf(record.title, record.tombstone ? undefined : { ...record.fields, title: record.title }));
        if (bag === null && ctx.saveBagOf) { answer("refused", [], [], "unrouted-save"); return; }
        landsIn.set(record, bag === null || (bag === working && !record.bag) ? "(default)" : bag);
        if (opts.mayLand && bag !== null && !origins.has(landsIn.get(record)!)) origins.set(landsIn.get(record)!, opts.mayLand(bag));
      }
    } catch (error) { answer("refused", [], [], isVerbRefusal(error) ? error.reason : "write-failed"); return; }
    const families = [...new Set(landsIn.values())];
    let familyStarted = false;
    // THE WRITE'S ANSWER WAITS FOR ITS REST, as a save act's result does: the hold begins in the turn of the dispatch and the
    // vessel's own word releases it, so a page that holds its leave until `port:written` never leaves ahead of storage.
    const hold = ctx.receipt?.begin();
    let rested: Promise<boolean> | undefined;
    // The write's titles ride its hold: a refused or closed receipt names them unsaved at teardown.
    const titles = msg.records.map(record => record.title);
    const release = (slots: readonly string[] | null): Promise<boolean> | undefined => (rested ??= hold?.done(slots, { titles }));
    try {
      const begun = port.ledger.begin(msg.txId, families, digest);
      if (begun.answer) {
        if (faceHolds(port)) ctx.post(prior ? { ...prior, portId: msg.portId } : mkPortWritten({ portId: msg.portId, txId: msg.txId,
          status: begun.answer.status, applied: [...begun.answer.applied], failed: [...begun.answer.failed],
          cursor: log.cursorOf(port.shape, log.headSeq) }));
        return;
      }
      port.actorState.unanswered.add(msg.txId);
      if (begun.pending.some(family => family !== "(default)" && !ctx.composite.hasBag(family))) {
        if (port.ledger.discard(msg.txId)) port.actorState.unanswered.delete(msg.txId);
        answer("refused", [], [], "bag-unavailable"); return;
      }
      for (const family of begun.pending) {
        const members = msg.records.filter(record => landsIn.get(record) === family);
        const puts = members.filter(record => !record.tombstone).map(record => ({ tiddler: { ...record.fields, title: record.title } }));
        const tombstones = members.filter(record => record.tombstone).map(record => record.title);
        await ctx.composite.precheckFamily(puts, tombstones, family === "(default)" ? undefined : { bag: family });
        for (const record of members) if (record.mode === "reveal") await requireRevealable(record, family === "(default)" ? working! : family, read, msg.portId, ctx);
        if (!faceHolds(port)) { if (port.ledger.discard(msg.txId)) port.actorState.unanswered.delete(msg.txId); return; }
      }
      const failed: string[] = [];
      // THE REFUSAL A FAMILY ENDED ON TRAVELS WITH ITS ANSWER: a VerbRefusal names itself (`sealed-document-unopened` and kin),
      // any other fault names `write-failed`, so a TW5 caller reads why its write did not land.
      let failedReason: string | undefined;
      for (const family of begun.pending) {
        if (!faceHolds(port)) { failed.push(...begun.pending.slice(begun.pending.indexOf(family))); break; }
        const members = msg.records.filter(record => landsIn.get(record) === family);
        const puts = members.filter(record => !record.tombstone).map(record => ({ tiddler: { ...record.fields, title: record.title } }));
        const leaves = members.filter(record => record.tombstone).map(record => record.title);
        const retracts = members.filter(record => record.mode === "reveal").map(record => record.title);
        // A DRAFT REMEMBERS WHERE IT BEGAN, and its page's save merges from there: words another hand saved meanwhile stay.
        for (const put of puts) {
          const of = (put.tiddler as Record<string, string>)["draft.of"];
          const opened = of ? await noteDraft(ctx, put.tiddler.title, of) : undefined;
          if (opened) Object.assign(put.tiddler, draftBaseFields(opened));
        }
        const base = puts.length === 1 && !leaves.length ? baseOf(ctx, puts[0]!.tiddler.title, family === "(default)" ? working! : family) : undefined;
        const token = `port:${++tokenCounter}:${crypto.randomUUID()}`;
        tokens.set(token, { portId: msg.portId, txId: msg.txId });
        try {
          familyStarted = true;
          // THE WRITE ENTERS THE WIKI, AS A HAND'S EDIT DOES, and the shore lands it as one change of its layer under this act's name
          // (lar:///ha.ka.ba/course/every-edit-enters-at-the-shore). A refusal leaves the wiki as it stood.
          await wikiLandsWhole(ctx.tw5, { act: token, ...origins.get(family), bag: family === "(default)" ? working! : family,
            puts: puts.map((put) => put.tiddler as Readonly<Record<string, string>>), leaves, retracts, ...(base ? { base } : {}), ...(members.length === 1 ? { own: true as const } : {}) });
          for (const title of leaves) draftsOpen.delete(title);
          port.ledger.recordApplied(msg.txId, family);
        } catch (error) {
          failedReason = isVerbRefusal(error) ? error.reason : "write-failed";
          failed.push(...begun.pending.slice(begun.pending.indexOf(family)));
          break;
        }
        finally {
          tokens.delete(token);
          flush(ctx);
        }
      }
      const verdict = release(familyStarted && ctx.receipt ? [...ctx.handles.keys()] : null);
      if (familyStarted && ctx.receipt && (await verdict) === false) {
        // The vessel kept none of it: the write answers refused by name and leaves the ledger, so a retry writes and asks afresh.
        if (port.ledger.unkept(msg.txId)) port.actorState.unanswered.delete(msg.txId);
        flush(ctx);
        answer("refused", [], [...families], "receipt-refused");
        return;
      }
      const result = port.ledger.answer(msg.txId, failed);
      if (result.status === "applied") port.actorState.unanswered.delete(msg.txId);
      flush(ctx);
      answer(result.status, [...result.applied], [...result.failed], result.failed.length > 0 ? failedReason : undefined);
    } catch (error) {
      release(null);
      if (!familyStarted && port.ledger.discard(msg.txId)) port.actorState.unanswered.delete(msg.txId);
      const reason = error instanceof Error && "reason" in error && typeof error.reason === "string"
        ? error.reason : error instanceof Error ? error.message : "write-failed";
      answer("refused", [], [], reason);
    } finally { release(null); }
  };
  const ask = async (msg: PortMsg_Ask, ctx: IslandContext, port: OpenPort): Promise<void> => {
    const answered = (result: unknown) => { if (faceHolds(port)) ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "answered", result })); };
    const refused = (reason: string) => { if (faceHolds(port)) ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason })); };
    if (port.faceId !== undefined && readFace(msg.portId) !== port.faceId) {
      if (!port.closed) ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason: "face-changed" }));
      if (!port.closed) retire(port);
      return;
    }
    if (msg.kind === "filter") {
      // ONE BOUNDED PAGE, never the whole array: the page law the daemon's `wiki-filter` verb answers (`filter-page.ts`) caps entries
      // and bytes and names a cursor to continue; a filter the engine cannot parse refuses by name before it runs.
      try {
        const $tw = ctx.tw5.$tw;
        const wiki = $tw.wiki;
        const filter = msg.subject ?? "";
        checkFilter(wiki, filter);
        // The port's filter ask runs under the house widget too: a house function reads from the carrier as the stack seats it, never the wiki's globals.
        const house = houseFilterWikiOf(wiki as never as Parameters<typeof houseFilterWikiOf>[0], ($tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }).fakeDocument, await filtersText(ctx.composite, wiki as never, async () => true)) as unknown as typeof wiki;
        const titles = house.filterTiddlers(filter).filter(title => visible(title, port));
        const names = msg.fields;
        const entryOf = names === undefined ? undefined : (title: string): FilterEntry => {
          const held = (wiki.getTiddler(title) as { getFieldStrings?: () => Record<string, string> } | undefined)?.getFieldStrings?.() ?? {};
          const fields: Record<string, string> = {};
          for (const name of names) if (typeof held[name] === "string") fields[name] = held[name]!;
          return { title, fields };
        };
        const page = pageFilterAnswer(titles, { ...(msg.after === undefined ? {} : { after: msg.after }),
          ...(msg.limit === undefined ? {} : { limit: msg.limit }), ...(msg.maxBytes === undefined ? {} : { maxBytes: msg.maxBytes }),
          ...(entryOf ? { entryOf } : {}) });
        answered({ ...(page.entries ? { entries: page.entries } : { titles: page.titles }), total: page.total, next: page.next, asOf: page.asOf });
      } catch (error) { refused(isVerbRefusal(error) ? error.reason : "filter-unavailable"); }
    } else if (msg.kind === "load") {
      const titles = msg.titles ?? (msg.subject ? [msg.subject] : []);
      const results = [];
      for (const title of titles) {
        if (!visible(title, port)) continue;
        let raced = true;
        for (let attempt = 0; attempt < 3; attempt++) {
          const before = lastSeq.get(title) ?? 0;
          const record = await ctx.composite.get(title);
          const bag = record ? (await ctx.composite.resolveLayered(title))?.bagId : undefined;
          const after = lastSeq.get(title) ?? 0;
          if (before !== after) continue;
          raced = false;
          if (record && !record.meta?.deleted) results.push({ ...load({ title, seq: before,
            fields: fieldsOf(record) }, msg.fields ?? []), ...(bag === undefined ? {} : { bag }) });
          break;
        }
        if (raced) { refused("load-raced"); return; }
      }
      answered(results);
    } else if (msg.kind === "render") {
      const title = msg.subject ?? "";
      if (!title || !visible(title, port) || !port.open.renders?.includes(msg.form ?? "html")) {
        refused("render-unavailable"); return;
      }
      try {
        port.rendered?.stop();
        port.rendered = undefined;
        const document = new RecordingDocument();
        const container = document.createElement("div");
        const unmount = mountCamera(ctx.tw5, { rootTiddler: title, document: cameraDocument(document), container: cameraContainer(container) });
        const form = msg.form ?? "html";
        const value = form === "html" ? container.innerHTML : form === "text" ? toText(container) :
          form === "label-html" ? toLabelHtml(container) : toBlocks(container);
        const blocks = toBlocks(container);
        if (typeof value === "object" && value !== null && "missing" in value || "missing" in blocks) {
          unmount(); refused("render-unavailable"); return;
        }
        flush(ctx);
        const renderCursor = log.cursorOf(port.shape, log.headSeq);
        const rendered = { cursor: renderCursor, stale: false, affordances: affordanceNodes(blocks, container), stop: () => {
          ctx.tw5.$tw.wiki.removeEventListener("change", changed);
          unmount();
        } };
        const changed = () => { rendered.stale = true; };
        ctx.tw5.$tw.wiki.addEventListener("change", changed);
        port.rendered = rendered;
        answered({ form, value, renderCursor });
      } catch { port.rendered?.stop(); port.rendered = undefined; refused("render-unavailable"); }
    } else if (msg.kind === "invoke") {
      flush(ctx);
      const face = opts.faceOf?.(msg.portId);
      const req: InvokeRequest = { ...(face ? { provenFace: face } : {}),
        renderCursor: msg.renderCursor ?? "", affordanceId: msg.affordanceId ?? "" };
      try {
        const result = gateInvoke(req, { ...(opts.authority ? { authority: opts.authority } : {}),
          currentRenderCursor: () => port.rendered?.cursor === req.renderCursor && !port.rendered.stale && log.cursorOf(port.shape, log.headSeq) === req.renderCursor ? req.renderCursor : "",
          invokeActions: request => {
            const offered = port.rendered?.affordances.get(request.affordanceId);
            if (!offered) return "unknown-affordance";
            return fireRecorded(offered.node, offered.kind);
          } });
        if (!result.invoked) refused(result.reason);
        else if (result.value === "unknown-affordance") refused("unknown-affordance");
        else answered({ invoked: result.value });
      } catch { refused("invoke-unavailable"); }
    } else if (msg.kind === "verb") {
      // The mesh source carries args; this intersection also tolerates a stale built mesh declaration.
      const args = (msg as PortMsg_Ask & { args?: Record<string, string> }).args ?? {};
      const face = opts.faceOf?.(msg.portId);
      const req: InvokeRequest = { ...(face ? { provenFace: face } : {}), renderCursor: "", affordanceId: "" };
      try {
        const gated = gateInvoke(req, { ...(opts.authority ? { authority: opts.authority } : {}),
          currentRenderCursor: () => "", invokeActions: () => true });
        if (!gated.invoked) { refused(gated.reason); return; }
        const action = msg.subject ?? "";
        const handler = verbTable(ctx, msg.portId).get(action);
        if (!handler) { refused("no-such-verb"); return; }
        const requestedBy = face && "id" in face && typeof face.id === "string" ? face.id : `port:${msg.portId}`;
        const invocation: Verb = { requestId: msg.askId, title: `lar:///ha.ka.ba/bags/wiki/verbs/${msg.askId}`,
          action, args, targets: msg.titles ?? [], batchMode: "best-effort",
          status: "pending", requestedBy, requestedAt: "" };
        const lent = opts.verbCap?.(face!, msg.portId) ?? (async () => ({ ok: false, reason: "no-verb-cap" }));
        // Each bag-grant check the reactor makes re-reads the face, so a face that moves mid-verb is refused at the next check.
        const cap: VerbContext["cap"] = async (...args) => {
          if (!faceHolds(port)) return { ok: false, reason: "face-changed" };
          const proof = await lent(...args);
          return faceHolds(port) ? proof : { ok: false, reason: "face-changed" };   // a proof that settles after the face moved grants nothing
        };
        answered(await handler(args, { daemon: ctx.composite, invocation, cap }));
      } catch (error) {
        if (isVerbRefusal(error)) {
          refused(error.reason);
        } else refused("verb-unavailable");
      }
    } else if (msg.kind === "call") {
      // THE ONE CALL ON THE PORT (comms-ux-enacts landing 9): `subject` names the verb word, a skin spelling, an address or a whole
      // call sigil and `args` its named params, so the glass speaks the same door as the CLI and the seat. The call resolves and
      // binds over this island's own wiki (its live stack) and dispatches through the port's verb table under the same face
      // gate, lent cap and invocation the `verb` ask rides; a refusal answers its code.
      const params = (msg as PortMsg_Ask & { args?: Record<string, string> }).args ?? {};
      const face = opts.faceOf?.(msg.portId);
      const req: InvokeRequest = { ...(face ? { provenFace: face } : {}), renderCursor: "", affordanceId: "" };
      try {
        const gated = gateInvoke(req, { ...(opts.authority ? { authority: opts.authority } : {}),
          currentRenderCursor: () => "", invokeActions: () => true });
        if (!gated.invoked) { refused(gated.reason); return; }
        const subject = msg.subject ?? "";
        if (subject.trim() === "") { refused("call-unnamed"); return; }
        const requestedBy = face && "id" in face && typeof face.id === "string" ? face.id : `port:${msg.portId}`;
        const invocation: Verb = { requestId: msg.askId, title: `lar:///ha.ka.ba/bags/wiki/verbs/${msg.askId}`,
          action: "call", args: { verb: subject, params }, targets: msg.titles ?? [], batchMode: "best-effort",
          status: "pending", requestedBy, requestedAt: "" };
        const lent = opts.verbCap?.(face!, msg.portId) ?? (async () => ({ ok: false, reason: "no-verb-cap" }));
        const cap: VerbContext["cap"] = async (...args) => {
          if (!faceHolds(port)) return { ok: false, reason: "face-changed" };
          const proof = await lent(...args);
          return faceHolds(port) ? proof : { ok: false, reason: "face-changed" };
        };
        const $tw = ctx.tw5.$tw as unknown as { wiki: Parameters<typeof callReaderOf>[0]; utils?: { parseMacroInvocationAsTransclusion?: MacroCallParse } };
        const reactor = makeCallReactor(verbTable(ctx, msg.portId), {
          readerOf: () => callReaderOf($tw.wiki),
          parse: $tw.utils?.parseMacroInvocationAsTransclusion?.bind($tw.utils),
          // Evaluates in this port's own engine wiki (`ctx.tw5.$tw.wiki`): its tiddlers and global macros, a root widget, no actions.
          evaluator: evaluatorOf($tw.wiki as unknown as EvaluatorWiki, ($tw as unknown as { fakeDocument?: { createElement(tag: string): unknown } }).fakeDocument),
          now: callHostNow,
        });
        const sigil = subject.trimStart().startsWith("<<");
        answered(await reactor({ ...(sigil ? { sigil: subject } : { verb: subject }), params, surface: "tw5" }, { daemon: ctx.composite, invocation, cap }));
      } catch (error) {
        // A REFUSAL CARRIES ITS CURE ACROSS: the glass offers it as the card's next press (comms-ux 12).
        const cure = (error as { cure?: unknown })?.cure;
        const detail = (error as { detail?: unknown })?.detail;
        if (!isVerbRefusal(error)) { refused("call-unavailable"); return; }
        if (faceHolds(port)) ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason: error.reason,
          ...(typeof detail === "string" ? { detail } : {}), ...(typeof cure === "string" && cure !== "" ? { cure } : {}) }));
      }
    } else if (msg.kind === "cas") {
      const cid = msg.subject ?? "";
      if (!/^[a-fA-F0-9]{64}$/.test(cid)) { refused("bad-cid"); return; }
      let tier: CapTier | undefined;
      try { tier = opts.casTierOf?.(cid, msg.portId); } catch { /* A failed tier lookup grants nothing. */ }
      if (tier === undefined) { refused("cas-tier-unknown"); return; }
      if (tier === "contract") { refused("cas-contract"); return; }
      if (tier !== "public") { refused("cas-private"); return; }
      if (!ctx.resolveByCid) { refused("cas-unavailable"); return; }
      try {
        const bytes = await ctx.resolveByCid(cid);
        if (!bytes) { refused("cas-missing"); return; }
        if (bytes.byteLength > 786_432) { refused("cas-too-large"); return; }
        const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
        const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
        if (actual !== cid.toLowerCase()) { refused("cas-corrupt"); return; }
        let binary = "";
        for (let offset = 0; offset < bytes.length; offset += 32768)
          binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
        const result = { cid, bytesBase64: btoa(binary) };
        if (new TextEncoder().encode(JSON.stringify(result)).length > 1_048_576) {
          refused("cas-too-large"); return;
        }
        answered(result);
      } catch { refused("cas-unavailable"); }
    } else refused("ask-kind-not-wired");
  };

  return {
    name: "record-port",
    transportGone(portId) { drop(portId); },
    onEa(ctx) {
      const unsubscribe = ctx.composite.subscribe(change => {
        // A redelivery re-reads a write whose own envelope already reached this queue (a port write's, named by its tx, or
        // any other writer's): every later change of the title fires its own envelope, so the page never misses state.
        if (change.redelivery) return;
        const tokenId = change.origin.kind === "tw-local" ? change.origin.act : undefined;
        const token = tokenId ? tokens.get(tokenId) : undefined;
        // A PORT CARRIES WHAT THE WIKI READS, never one layer's own news: a retract over a lower copy shows that copy, and a write
        // beneath a higher record or a raised kāpae moves nothing a page may see.
        const at = change.bag === undefined ? -1 : ctx.composite.layerIndexOf(change.bag), top = at < 0 ? undefined : ctx.composite.standsNow(change.title);
        if (top && top.bagId !== change.bag) {
          if (!token && ctx.composite.layerIndexOf(top.bagId) > at) return;
          change = { ...change, bag: top.bagId, record: top.record.meta?.deleted ? null : top.record };
        }
        for (const port of ports.values()) if (port.opening) port.dirty.add(change.title);
        // Every change joins one queue in the order the store fired it, a port write's echo naming its txId.
        const causedBy: string[] = token ? [token.txId] : [];
        queued.push({ change, causedBy, by: token?.portId });
        if (token) return;
        if (!flushQueued) { flushQueued = true; queueMicrotask(() => flush(ctx)); }
      });
      const unsubscribePresence = presence.subscribe(value => {
        for (const port of [...ports.values()]) if (port.open.presence && port.open.portId !== presenceSource && faceHolds(port))
          ctx.post(mkPortPresence({ portId: port.open.portId, ...value }));
      });
      return () => { unsubscribe(); unsubscribePresence(); for (const id of [...ports.keys()]) drop(id); };
    },
    onSignal(type, raw, ctx) {
      if (!type.startsWith("port:")) return false;
      const msg = readPortVesselMsg(raw);
      if (!msg || msg.type !== type) return false;
      if (msg.type === "port:widen") {
        // A widen reopens the same port at the wider shape: same portId, same lease, same actor ledger, a fresh snapshot.
        const held = ports.get(msg.portId);
        if (!held) return true;
        if ((WIDTH_RANK[msg.width] ?? 0) <= (WIDTH_RANK[held.open.width] ?? 0)) return true;
        const { since: _since, ...rest } = held.open;
        return this.onSignal!("port:open", { ...rest, width: msg.width }, ctx);
      }
      if (msg.type === "port:open") {
        if (msg.wikiUri !== ctx.wikiUri) return false;
        flush(ctx);
        if (!ports.has(msg.portId) && ports.size >= maxPorts) {
          ctx.post(mkPortReset({ portId: msg.portId, reason: "lagged", floorSeq: log.floorSeq, headSeq: log.headSeq }));
          return true;
        }
        const openFace = readFace(msg.portId);
        if (openFace === null || (openFace !== undefined && islandFace !== undefined && openFace !== islandFace)) {
          ctx.post(mkPortReset({ portId: msg.portId, reason: "face-changed", floorSeq: log.floorSeq, headSeq: log.headSeq }));
          return true;
        }
        if (openFace !== undefined) islandFace ??= openFace;
        const lentActor = opts.actorOf?.(msg.portId);
        const boundActor = lentActor ?? msg.portId;
        const presenceActor = lentActor ?? msg.actor;
        for (const [id, prior] of ports) if (prior.boundActor === boundActor || id === msg.portId) {
          if (id === msg.portId) presence.close(id);
          else { presence.supersede(prior.presenceActor, msg.portId); superseded.add(id); }
          drop(id);
        }
        presence.open(msg.portId);
        superseded.delete(msg.portId);
        const shape: PortShape = { width: msg.width,
          ...(msg.localFilter ? { localFilter: msg.localFilter } : {}),
          ...(msg.fields ? { fields: msg.fields } : {}) };
        let actor = actors.get(boundActor);
        let actorTableFull = false;
        if (actor) {
          actors.delete(boundActor);
          actors.set(boundActor, actor);
        } else {
          if (actors.size >= maxActors) {
            for (const [key, candidate] of actors) {
              if (candidate.unanswered.size || [...ports.values()].some(value => value.boundActor === key)) continue;
              actors.delete(key);
              break;
            }
          }
          actor = { ledger: createTxLedger(), written: new Map(), unanswered: new Set() };
          if (actors.size < maxActors) actors.set(boundActor, actor);
          else actorTableFull = true;
        }
        const since = msg.since ? log.parseCursor(msg.since) : undefined;
        const ackSeq = since && since.bootNonce === nonce && since.shapeId === log.shapeId(shape) ? since.seq : log.headSeq;
        const port: OpenPort = { open: msg, boundActor, presenceActor, shape, closed: false, held: false, opening: !msg.since,
          baseSeq: log.headSeq, dirty: new Set(), buffered: [], pending: [], pendingBytes: 0,
          ackSeq, postedSeq: ackSeq, rendered: undefined, written: actor.written, ledger: actor.ledger,
          actorState: actor, actorTableFull, faceId: openFace ?? undefined, queuedWrites: 0,
          ended: reason => { ctx.post(mkPortReset({ portId: msg.portId, reason, floorSeq: log.floorSeq, headSeq: log.headSeq })); }, asksInFlight: 0 };
        ports.set(msg.portId, port);
        void open(msg, ctx, port);
        return true;
      }
      const port = ports.get(msg.portId);
      if (!port) {
        // A write or an ask on a port this island never opened, or let go, gets no answer of its own: its holder hears to open again. A
        // port another open of the same actor replaced stays silent, or two pages would take the seat from each other for ever.
        if ((msg.type === "port:write" || msg.type === "port:ask") && !superseded.has(msg.portId))
          ctx.post(mkPortReset({ portId: msg.portId, reason: "island-restarted", floorSeq: log.floorSeq, headSeq: log.headSeq }));
        return true;
      }
      if (msg.type !== "port:close" && faceChanged(port)) {
        // The face moved under the open: say so where the message expects an answer, then retire the port.
        if (msg.type === "port:ask") ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason: "face-changed" }));
        else if (msg.type === "port:write") ctx.post(mkPortWritten({ portId: msg.portId, txId: msg.txId, status: "refused", applied: [], failed: [], reason: "face-changed" }));
        retire(port);
        return true;
      }
      if (msg.type === "port:close") drop(msg.portId);
      else if (msg.type === "port:presence") {
        if (msg.actorKey !== port.presenceActor) return true;
        presenceSource = msg.portId;
        try {
          if (msg.gone) presence.close(msg.portId);
          else presence.update(msg.portId, { actorKey: msg.actorKey, beat: msg.beat!, state: msg.state });
        } finally { presenceSource = undefined; }
      } else if (msg.type === "port:write") {
        if (port.queuedWrites >= maxQueuedWrites) {
          ctx.post(mkPortWritten({ portId: msg.portId, txId: msg.txId, status: "refused", applied: [], failed: [], reason: "write-queue-full" }));
          return true;
        }
        port.queuedWrites++;
        flush(ctx);
        const read = port.ackSeq;
        writes = writes.then(() => write(msg, ctx, port, read)).finally(() => { port.queuedWrites--; });
      } else if ((msg as { type: string }).type === "port:ack") {
        const cursor = log.parseCursor((msg as unknown as { cursor: string }).cursor);
        if (cursor && cursor.bootNonce === nonce && cursor.shapeId === log.shapeId(port.shape) && cursor.seq >= port.ackSeq && cursor.seq <= port.postedSeq) {
          port.ackSeq = cursor.seq;
          while (port.pending.length && port.pending[0]!.seq <= cursor.seq) port.pendingBytes -= port.pending.shift()!.bytes;
        }
      } else if (msg.type === "port:ask") {
        if (port.asksInFlight >= maxAsks) {
          ctx.post(mkPortAnswer({ portId: msg.portId, askId: msg.askId, status: "refused", reason: "ask-queue-full" }));
          return true;
        }
        port.asksInFlight++;
        void ask(msg, ctx, port).finally(() => { port.asksInFlight--; });
      }
      return true;
    },
  };
}
