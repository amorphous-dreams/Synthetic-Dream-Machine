/**
 * anon-lift — THE ANON-VEIL LIFT (operator ruling 2026-10-22): when an anonymous vessel joins a PersonaGroup, every piece of
 * keyed material its anon veil holds lifts into the face's cap stack. The seat's landing is the gate; no per-item accept stands.
 *
 * ── ONE PATH FROM THE FLOOR TO THE FACE ─────────────────────────────────────────────────────────
 * A floor document (`face-reach = vessel-only`) rides the vessel's own key alone and is delegated to nobody. Re-registering its
 * URL under the face would COPY it: the document's earlier history stays plain at the floor URL for anyone who holds it. So the
 * lift MOVES the content: a NEW document, minted under the face door, takes the floor document's tiddlers; the binding record
 * names the new URL; the floor document leaves the catalog and leaves the vessel's storage (`repo.delete`). Nothing re-registers
 * an old URL under a face, here or at the next reuse.
 *
 * ── THE SET IS DERIVED, NEVER LISTED ────────────────────────────────────────────────────────────
 * Every record this vessel minted at the floor and has not yet moved: daemon-bag binding records reading `vessel-only` (personal
 * and draft kinds alike) the catalog's floor draft records keyed by this vessel's DID, and the floor registry's
 * slots (`floor/slot/<slug>/working`, `…/draft` and `…/personal` in the place's daemon document, the veil floor's own wiki content;
 * the draft and personal entries carry into the face's own binding of that kind, the working entries into its realm working layer). Another vessel's records never match (`minted-by`),
 * and a record that already reads `face` never matches.
 *
 * ── THE WORKING FLOOR GOES TO THE FACE'S REALM WORKING LAYER ────────────────────────────────────────
 * The veil floor stands a wiki's working layer in a document of its own (the-veil-ladder#/the-base-model: "its own local
 * content, no group"). The Lift carries that document's entries into the face's realm working layer for the wiki
 * (cabal-realm#/the-working-layer: the address derives from the face and the slug, so every device of the face reaches it),
 * ADDITIVELY: a title the working layer lacks moves; a title it already holds alike moves nothing; a title it holds otherwise
 * STAYS at the floor and the result names it (`kept`), so no lift overwrites a face's entry. A floor document that carried
 * every entry burns and its floor entry leaves; one that keeps entries stays, holding those entries alone. This leg reads no retired
 * format: the floor and the working layer both stand in the living design, and every vessel that ever joins a face runs it.
 *
 * ── A WIKI'S CANON STAYS WHERE IT STANDS ────────────────────────────────────────────────────────
 * The one exception to the move, by ruling (the-veil-ladder#/the-base-model, in-house Ruling 2): a wiki the veil minted keeps
 * its canon document and its URL, so the recipe fingerprint its draft and personal bindings hang on stays. That document
 * never left this vessel (it rested under the vessel's key and reached no peer), so no copy stands elsewhere. The Lift
 * registers the canon bag's cap under the face, clears the catalog entry's `vessel-only` mark (the entry then classes to the
 * face's half and `liftFaceCatalogEntries` carries it with the same URL), removes the floor entry that filed the document as
 * the vessel's, and only then tells the vessel, which re-files the seal from the floor's key to the face's. A crash before the
 * floor entry leaves replays the whole leg; one after it leaves a document the face's map already names, whose floor values
 * open under the floor's key until the re-file runs.
 *
 * ── IDEMPOTENT IN D ─────────────────────────────────────────────────────────────────────────────
 * The mark rests with the binding, in the daemon bag: `lifted-from` (a digest of the floor key) and, until the burn finishes,
 * `lifted-from-url`. The floor index keeps no mark and no link to the face: once the lift lands the floor record is gone. A pass
 * that finds a binding still holding `lifted-from-url` finishes the burn and moves nothing a second time.
 *
 * DAM: every document write here lands through mesh's `landRecords` door; the daemon bag and the floor registry take theirs through their own stores.
 */
import { FloorUnavailable, type FloorRegistry } from "@lararium/mesh/floor-registry";
import { floorDaemonSlotTitle, FLOOR_SLOT_ROOT, floorSlotOf } from "@lararium/mesh/device-daemon-docs";
import { DAEMON_BAG_ID, DRAFT_BINDINGS_PREFIX, PERSONAL_BINDINGS_PREFIX, slotBindingKey } from "@lararium/mesh/lar-uris";
import { canonicalJson, sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { wikiBagUri, wikiDraftDocKey } from "@lararium/mesh/wiki-recipe";
import { requireLarDid } from "@lararium/mesh/lar-did";
import { plainEntries, ownEntry } from "@lararium/mesh/stored-value";
import { landRecords, storedRecord } from "@lararium/mesh/stored-record";
import { type ChangeOrigin } from "@lararium/mesh/tiddler-store";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import type { CatalogAccessor } from "@lararium/tw5";
import type { FaceBagDoor } from "./face-bag-door.js";
import { bindingFlight } from "./resolve-binding.js";
import { documentIdOfUrl } from "@lararium/mesh/document-id";

/** The repo surface the lift needs: mint, read, flush and delete a document. */
export interface LiftRepo {
  create<T = LarDoc>(initialValue: T): { readonly url: string; readonly documentId: string; whenReady?(): Promise<unknown>; change(fn: (doc: LarDoc) => void): void };
  find(url: string): Promise<{ readonly documentId: string; whenReady?(): Promise<unknown>; doc(): LarDoc | undefined; change(fn: (doc: LarDoc) => void): void }>;
  flush(documents?: string[]): Promise<void>;
  delete(url: string): unknown;
}

export interface LiftArgs {
  readonly repo: LiftRepo;
  readonly daemonStore: CompositeStore;
  readonly catalog: CatalogAccessor | null;
  readonly faceDoor: FaceBagDoor;
  /** The face the lift moves the floor under: its binding entries ride under this group (`slotBindingKey`). */
  readonly personaGroupId: string;
  readonly mintedByHex: string;
  readonly vesselDid: string;
  /** The labels a faceless floor gave its documents (the public place key and its DID): a lit face lifts those too. */
  readonly floor?: { readonly mintedByHex: string; readonly vesselDid: string };
  /**
   * THE WORKING FLOOR: the floor registry that names the floor's working slots, and the face's realm working layer for a wiki
   * (stood on ask). Absent, no working floor lifts. A registry whose floor key does not stand holds no floor to lift.
   */
  readonly working?: {
    readonly floor: FloorRegistry;
    readonly workingLayer: (slug: string) => Promise<string>;
    /** The wikis whose floor working layer the place keeps (the herm's, `placeScoped`): no seat's lift carries it off. */
    readonly keeps?: (slug: string) => boolean;
  };
  /**
   * THE FLOOR'S DRAFT AND PERSONAL LAYER (`floor/slot/<slug>/draft`, `…/personal`): the floor registry that names them, and
   * the face's own binding document of that kind for the wiki (stood on ask; null where the wiki registers no canon).
   */
  readonly faceLayers?: {
    readonly floor: FloorRegistry;
    readonly faceSlot: (slug: string, kind: "draft" | "personal") => Promise<string | null>;
  };
  /** THE DAEMON WIKI'S FLOOR SLOTS: the floor registry that names them, and the face's own device slot of a kind (stood on ask). */
  readonly daemon?: {
    readonly floor: FloorRegistry;
    readonly faceSlot: (kind: "working" | "personal" | "draft") => Promise<string>;
  };
  /**
   * THE CANON OF A WIKI THE VEIL MINTED (in-house Ruling 2): the floor registry that names it (`floor/slot/<slug>/canon`) and
   * the word the vessel hears once a canon stands under the face (`announceLiftedDoc`: its seal re-files from the floor's
   * key to the face's). The document never moves.
   */
  readonly canon?: {
    readonly floor: FloorRegistry;
    readonly lifted: (slug: string, documentId: string) => void;
  };
  /** The binding slot a wiki's draft floor belongs to: its fingerprint and trace, or null where the wiki is unregistered. */
  readonly traceOf: (slug: string) => Promise<{ readonly fingerprint: string; readonly recipeTrace: { readonly wikiDocId: string; readonly libraryBagDocIds: readonly string[] } } | null>;
}

/**
 * The document a skipped record waits on, and WHAT it waits for: `arrival` (a read of a document peers have not delivered yet: its
 * `whenReady` wakes the next pass) or `rest` (a flush of a document the lift holds that storage has not confirmed: its flush wakes the
 * next pass). A waker that mapped every skip to a READY document's arrival would resolve at once and re-run the lift every bound.
 */
export interface SkippedDoc { readonly url: string; readonly waits: "arrival" | "rest" }
/** `skipped`: the records a silent floor document held back this pass; `skippedDocs` names, per skip, the document whose arrival or rest wakes the next pass. */
export interface LiftResult {
  readonly moved: readonly string[]; readonly finished: readonly string[]; readonly skipped: readonly string[]; readonly skippedDocs: readonly SkippedDoc[];
  /** Per wiki, the floor working titles the face's working layer already held otherwise: they stay at the floor, named, never overwritten. */
  readonly kept?: readonly { readonly slug: string; readonly titles: readonly string[] }[];
}

const PREFIXES = [
  { prefix: PERSONAL_BINDINGS_PREFIX, kind: "personal-binding" },
  { prefix: DRAFT_BINDINGS_PREFIX, kind: "draft-binding" },
] as const;

/** Whether this vessel minted the record: under the lit face's label, or under the floor's public place label. */
const mintedHere = (args: LiftArgs, by: unknown): boolean => by === args.mintedByHex || (args.floor !== undefined && by === args.floor.mintedByHex);

const digestOf = (text: string): string => sha256HexBytesSync(utf8Bytes(text));
const originFor = (tag: string): ChangeOrigin => ({ kind: "lares-verb", requestId: `anon-lift-${tag}`.slice(0, 32) });
/** Carry `source`'s entries into `into` where `into` holds none of that title, through mesh's `landRecords`; answers how many moved. */
async function carryTiddlers(source: ReturnType<typeof plainEntries>, into: { change(fn: (doc: LarDoc) => void): void; doc?(): LarDoc | undefined }): Promise<number> {
  const standing = into.doc?.()?.tiddlers;
  const carry = source.filter(([title]) => ownEntry(standing, title) === undefined);
  if (carry.length > 0) await landRecords(into, Object.fromEntries(carry.map(([title, record]) => [title, storedRecord(record)])));
  return carry.length;
}

/** A document the library answered unavailable, or whose flush refused: the lift names it and what it waited for, leaves the floor where it stands and moves on. */
export class FloorDocumentUnavailable extends Error {
  constructor(readonly url: string, readonly waits: SkippedDoc["waits"], readonly why: string) {
    super(`[anon-lift] document ${url} ${waits === "arrival" ? "did not arrive" : "did not rest (its flush refused)"} (${why}); the lift skips the floor record it holds and leaves it unburned, to lift on a later pass`);
    this.name = "FloorDocumentUnavailable";
  }
}

/**
 * One read of a document the lift does not own. NO CLOCK DECIDES ABSENCE (causal-island law): the read ends on the
 * library's answer, the document or its refusal (unavailable, a flush that faults); a refusal names the document and skips
 * the floor record for a later pass, and a document still syncing keeps the lift waiting.
 */
async function libraryRead<T>(_args: LiftArgs, url: string, waits: SkippedDoc["waits"], read: () => Promise<T>): Promise<T> {
  try { return await read(); }
  catch (error) { throw new FloorDocumentUnavailable(url, waits, error instanceof Error ? error.message : String(error)); }
}

async function readDoc(args: LiftArgs, url: string): Promise<LarDoc | undefined> {
  return libraryRead(args, url, "arrival", async () => {
    const handle = await args.repo.find(url);
    await handle.whenReady?.();
    return handle.doc();
  });
}

/** Mint a fresh document under the face and carry the floor document's tiddlers into it. */
async function rehome(args: LiftArgs, oldUrl: string): Promise<{ url: string; keyhiveDocId: string }> {
  // The floor document is read FIRST: a silent one leaves nothing minted behind it.
  const old = await readDoc(args, oldUrl);
  const fresh = args.repo.create<LarDoc>(emptyLarDoc());
  await fresh.whenReady?.();
  const { docId } = await args.faceDoor.mint(fresh.url, "admin");
  await carryTiddlers(plainEntries(old?.tiddlers), fresh);
  await libraryRead(args, fresh.url, "rest", () => args.repo.flush([fresh.documentId]));
  return { url: fresh.url, keyhiveDocId: docId };
}

async function burn(args: LiftArgs, oldUrl: string): Promise<void> {
  await args.repo.delete(oldUrl);
}

/** Every string-bearing field of a record as a plain string: an Automerge string reads as an object, never as a primitive. */
const textFieldsOf = (fields: Record<string, unknown>): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) {
    const plain = typeof v === "string" || typeof v === "number" || typeof v === "boolean";
    const stringLike = typeof v === "object" && v !== null && !Array.isArray(v) && ![Object.prototype, null].includes(Object.getPrototypeOf(v));
    if (plain || stringLike) out[k] = String(v);
  }
  return out;
};
const fieldsOf = (record: { tiddler?: unknown } | undefined | null): Record<string, string> | undefined =>
  record?.tiddler ? textFieldsOf(record.tiddler as Record<string, unknown>) : undefined;
const carried = (fields: Record<string, string>): Record<string, string> => {
  const { title: _title, ...rest } = fields;
  return rest;
};

async function putBinding(args: LiftArgs, title: string, fields: Record<string, string>, tag: string): Promise<void> {
  await args.daemonStore.put(mutableLarRecord(title, fields, "personal-bindings"), originFor(tag), { bag: DAEMON_BAG_ID });
}

/** Run the lift once. Safe to run again: it moves nothing it already moved and finishes any burn a crash left. */
export async function liftVesselOnlyIntoFace(args: LiftArgs): Promise<LiftResult> {
  const moved: string[] = [];
  const finished: string[] = [];
  const skipped: string[] = [];
  const skippedDocs: SkippedDoc[] = [];
  const held = (error: FloorDocumentUnavailable, key: string): void => { console.warn(`${error.message} (the record it held: ${key})`); skipped.push(key); skippedDocs.push({ url: error.url, waits: error.waits }); };
  const entries = await args.daemonStore.entries();

  // 1 — a burn a crash left: a binding still holding its floor URL finishes the burn, moving nothing.
  for (const { title, bagId, record } of entries) {
    if (bagId !== DAEMON_BAG_ID || !PREFIXES.some((p) => title.startsWith(`${p.prefix}/`))) continue;
    const fields = fieldsOf(record);
    const pending = fields?.["lifted-from-url"];
    if (!fields || typeof pending !== "string") continue;
    await burn(args, pending);
    await dropFloorRecord(args, String(fields["lifted-from"] ?? ""));
    await dropFloorBinding(args, fields["lifted-from-title"]);
    const { ["lifted-from-url"]: _gone, ["lifted-from-title"]: _entry, ...rest } = carried(fields);
    await putBinding(args, title, rest, `finish-${title.slice(-8)}`);
    finished.push(title);
  }

  // 2 — daemon-bag bindings minted at the floor by this vessel: the FLOOR's entries alone (no group in the title). Each moves
  // under this face's own entry, and the floor's entry leaves; another face's entry never moves.
  for (const { title, bagId, record } of entries) {
    const slot = PREFIXES.find((p) => title.startsWith(`${p.prefix}/`));
    if (bagId !== DAEMON_BAG_ID || !slot) continue;
    const fields = fieldsOf(record);
    const oldUrl = tiddlerText(record);
    if (!fields || !oldUrl || fields["face-reach"] !== "vessel-only" || !mintedHere(args, fields["minted-by"])) continue;
    const fingerprint = title.slice(slot.prefix.length + 1);
    if (fingerprint.includes("/")) continue;   // a face's entry: its own face lifts nothing from it
    const faceTitle = slotBindingKey(slot.prefix, fingerprint, args.personaGroupId);
    if (tiddlerText(await args.daemonStore.get(faceTitle))) continue;
    try {
      // The floor document arrives BEFORE the slot's flight opens, so a silent one never holds a mount that reads this slot.
      await readDoc(args, oldUrl);
      await bindingFlight(args.daemonStore, slot.prefix, fingerprint, async () => {
        // The face already holds its own entry for this slot: the floor's stays where it stands, named, and nothing overwrites.
        if (tiddlerText(await args.daemonStore.get(faceTitle))) return;
        const next = await rehome(args, oldUrl);
        await putBinding(args, faceTitle, {
          ...carried(fields), text: next.url, "face-reach": "face", "keyhive-doc-id": next.keyhiveDocId,
          "lifted-from": digestOf(title), "lifted-from-url": oldUrl, "lifted-from-title": title,
        }, `bind-${title.slice(-8)}`);
        await burn(args, oldUrl);
        await dropFloorBinding(args, title);
        // The burn landed: the pending marks leave with it, so a replay finds nothing to finish.
        const { ["lifted-from-url"]: _burned, ["lifted-from-title"]: _entry, ...settled } = carried(fieldsOf(await args.daemonStore.get(faceTitle)) ?? {});
        await putBinding(args, faceTitle, {
          ...settled, text: next.url, "face-reach": "face", "keyhive-doc-id": next.keyhiveDocId,
          "lifted-from": digestOf(title),
        }, `done-${title.slice(-8)}`);
        moved.push(title);
      });
    } catch (error) { if (error instanceof FloorDocumentUnavailable) { held(error, title); continue; } throw error; }
  }

  // 3 — the catalog's floor drafts, keyed by this vessel's DID.
  const catalog = args.catalog;
  if (catalog) {
    const handle = await catalog.handle();
    const marks = [args.vesselDid, ...(args.floor ? [args.floor.vesselDid] : [])]
      .map((did) => `/drafts/${encodeURIComponent(requireLarDid(did, "anon-lift"))}`);
    for (const [floorKey, rec] of plainEntries(handle.doc()?.tiddlers)) {
      const mark = marks.find((m) => floorKey.endsWith(m));
      if (!mark) continue;
      const fields = textFieldsOf(rec.tiddler as Record<string, unknown>);
      const oldUrl = fields["text"] ?? null;
      if (!oldUrl || fields["face-reach"] !== "vessel-only" || !mintedHere(args, fields["minted-by"])) continue;
      const slug = floorKey.slice(0, -mark.length).replace(/^.*\/wikis\//, "");
      const trace = await args.traceOf(slug);
      if (!trace) continue;
      const bindingKey = slotBindingKey(DRAFT_BINDINGS_PREFIX, trace.fingerprint, args.personaGroupId);
      try {
        // Both documents arrive before the slot's flight opens, as in leg 2.
        await readDoc(args, oldUrl);
        const awaited = tiddlerText(await args.daemonStore.get(bindingKey));
        if (awaited) await readDoc(args, awaited);
        await bindingFlight(args.daemonStore, DRAFT_BINDINGS_PREFIX, trace.fingerprint, async () => {
          const standing = await args.daemonStore.get(bindingKey);
          const standingUrl = tiddlerText(standing);
          let url: string; let keyhiveDocId: string;
          if (standingUrl && fieldsOf(standing)?.["face-reach"] === "face") {
            // The face already holds a draft for this wiki: the floor draft joins it, additively.
            const into = await libraryRead(args, standingUrl, "arrival", async () => { const h = await args.repo.find(standingUrl); await h.whenReady?.(); return h; });
            await carryTiddlers(plainEntries((await readDoc(args, oldUrl))?.tiddlers), into);
            url = standingUrl; keyhiveDocId = String(fieldsOf(standing)?.["keyhive-doc-id"] ?? "");
          } else {
            const next = await rehome(args, oldUrl);
            url = next.url; keyhiveDocId = next.keyhiveDocId;
          }
          await putBinding(args, bindingKey, {
            text: url, kind: "draft-binding", fingerprint: trace.fingerprint, "recipe-trace": canonicalJson(trace.recipeTrace),
            "minted-by": args.mintedByHex, "face-reach": "face", "keyhive-doc-id": keyhiveDocId,
            "lifted-from": digestOf(floorKey), "lifted-from-url": oldUrl,
          }, `floor-${slug.slice(0, 12)}`);
          await burn(args, oldUrl);
          await landRecords(handle, {}, [floorKey]);
          await putBinding(args, bindingKey, {
            text: url, kind: "draft-binding", fingerprint: trace.fingerprint, "recipe-trace": canonicalJson(trace.recipeTrace),
            "minted-by": args.mintedByHex, "face-reach": "face", "keyhive-doc-id": keyhiveDocId,
            "lifted-from": digestOf(floorKey),
          }, `floor-done-${slug.slice(0, 12)}`);
          moved.push(floorKey);
        });
      } catch (error) { if (error instanceof FloorDocumentUnavailable) { held(error, floorKey); continue; } throw error; }
    }
  }

  // 4 — the veil floor's own documents the floor registry names: each wiki's working entries go to the face's realm
  // working layer, and the daemon wiki's floor memory goes to the face's own daemon device slot (face-private, never a working layer).
  const kept: { slug: string; titles: string[] }[] = [];
  const working = args.working;
  /** Carry one floor document's entries into `intoUrl` additively; burn it and drop its floor entry where every entry rests there. */
  const carryFloor = async (registry: FloorRegistry, title: string, floorUrl: string, intoUrl: string, slug: string): Promise<void> => {
    const floor = await libraryRead(args, floorUrl, "arrival", async () => { const h = await args.repo.find(floorUrl); await h.whenReady?.(); return h; });
    const source = plainEntries(floor.doc()?.tiddlers);
    const bench = await libraryRead(args, intoUrl, "arrival", async () => { const h = await args.repo.find(intoUrl); await h.whenReady?.(); return h; });
    const same = (a: unknown, b: unknown): boolean => canonicalJson(textFieldsOf(a as Record<string, unknown>)) === canonicalJson(textFieldsOf(b as Record<string, unknown>));
    const standing = bench.doc()?.tiddlers;
    const stays = source.filter(([entryTitle, entry]) => {
      const there = ownEntry(standing, entryTitle);
      return there !== undefined && !same((there as { tiddler?: unknown }).tiddler ?? {}, (entry as { tiddler?: unknown }).tiddler ?? {});
    }).map(([entryTitle]) => entryTitle);
    const lifted = await carryTiddlers(source, bench);
    await libraryRead(args, intoUrl, "rest", () => args.repo.flush([bench.documentId]));
    if (stays.length === 0) {
      // Every entry rests above: the floor document burns, then its floor entry leaves.
      await burn(args, floorUrl);
      await registry.remove(title, `anon-lift-work-${slug.slice(0, 12)}`);
    } else {
      // The entries held otherwise above stay, alone, so a replay reads the same floor and moves nothing.
      const stay = new Set(stays);
      await landRecords(floor, {}, Object.keys(floor.doc()?.tiddlers ?? {}).filter((entryTitle) => !stay.has(entryTitle)));
      await libraryRead(args, floorUrl, "rest", () => args.repo.flush([floor.documentId]));
      kept.push({ slug, titles: stays.sort() });
      console.warn(`[anon-lift] ${slug}: ${stays.length} floor entries stay at the floor; the face holds each title otherwise (${stays.slice(0, 5).join(", ")}${stays.length > 5 ? ", …" : ""})`);
    }
    if (lifted > 0 || stays.length === 0) moved.push(title);
  };
  // A floor whose rest key does not stand (a locked hearth, a place that derives none) holds no floor to lift: the legs skip.
  const floorEntries = async (registry: FloorRegistry) => { try { return await registry.entries(); } catch (error) { if (error instanceof FloorUnavailable) return []; throw error; } };
  const floorText = async (registry: FloorRegistry, title: string) => { try { return await registry.get(title); } catch (error) { if (error instanceof FloorUnavailable) return null; throw error; } };
  if (working) {
    for (const { title, record } of await floorEntries(working.floor)) {
      const named = title.startsWith(FLOOR_SLOT_ROOT) ? floorSlotOf(title) : null;
      const fields = fieldsOf(record);
      const floorUrl = tiddlerText(record);
      if (!named || named.kind !== "working" || !fields || !floorUrl || fields["face-reach"] !== "vessel-only" || !mintedHere(args, fields["minted-by"])) continue;
      if (working.keeps?.(named.slug) === true) continue;
      try { await carryFloor(working.floor, title, floorUrl, await working.workingLayer(named.slug), named.slug); }
      catch (error) { if (error instanceof FloorDocumentUnavailable) { held(error, title); continue; } throw error; }
    }
  }
  // THE FLOOR'S DRAFT AND PERSONAL LAYER: each entry this vessel minted carries into the face's own binding document of that
  // kind, additively, as the working entries carry into the working layer. An entry another face's pinned label minted stays.
  const faceLayers = args.faceLayers;
  if (faceLayers) {
    for (const { title, record } of await floorEntries(faceLayers.floor)) {
      const named = title.startsWith(FLOOR_SLOT_ROOT) ? floorSlotOf(title) : null;
      const fields = fieldsOf(record);
      const floorUrl = tiddlerText(record);
      if (!named || (named.kind !== "draft" && named.kind !== "personal") || !fields || !floorUrl || fields["face-reach"] !== "vessel-only" || !mintedHere(args, fields["minted-by"])) continue;
      try {
        const into = await faceLayers.faceSlot(named.slug, named.kind);
        if (into === null || into === floorUrl) continue;
        await carryFloor(faceLayers.floor, title, floorUrl, into, `${named.slug}/${named.kind}`);
      } catch (error) { if (error instanceof FloorDocumentUnavailable) { held(error, title); continue; } throw error; }
    }
  }
  // THE DAEMON WIKI'S FLOOR MEMORY (operator ruling 2026-10-22, "all its keyed material"; the AI-memory ruling keeps it
  // face-private): each floor device slot (`floor/daemon-slot/<kind>`) carries into the face's own slot of that kind.
  const daemon = args.daemon;
  if (daemon) {
    for (const kind of ["working", "personal", "draft"] as const) {
      const title = floorDaemonSlotTitle(kind);
      const floorUrl = await floorText(daemon.floor, title);
      if (!floorUrl) continue;
      try { await carryFloor(daemon.floor, title, floorUrl, await daemon.faceSlot(kind), `daemon/${kind}`); }
      catch (error) { if (error instanceof FloorDocumentUnavailable) { held(error, title); continue; } throw error; }
    }
  }
  // 5 — THE CANON OF EACH WIKI THE VEIL MINTED stays where it stands: the cap, the entry's mark, the floor entry, then the word.
  const canon = args.canon;
  if (canon) {
    for (const { title, record } of await floorEntries(canon.floor)) {
      const named = title.startsWith(FLOOR_SLOT_ROOT) ? floorSlotOf(title) : null;
      const fields = fieldsOf(record);
      const url = tiddlerText(record);
      if (!named || named.kind !== "canon" || !fields || !url || documentIdOfUrl(url) === null || fields["face-reach"] !== "vessel-only" || !mintedHere(args, fields["minted-by"])) continue;
      const key = wikiBagUri(named.slug);
      const { docId } = await args.faceDoor.mint(key, "admin");
      const handle = await args.catalog?.handle();
      const entry = handle ? ownEntry(handle.doc()?.tiddlers, key) : undefined;
      const entryFields = fieldsOf(entry as { tiddler?: unknown } | undefined);
      // Only the entry this canon stands under lifts: an entry naming another document stays as it reads.
      if (handle && entryFields && entryFields["text"] === url && entryFields["face-reach"] === "vessel-only") {
        const { ["minted-by"]: _by, ...rest } = entryFields;
        await landRecords(handle, { [key]: storedRecord(mutableLarRecord(key, { ...carried(rest), "face-reach": "face", "keyhive-doc-id": docId, "lifted-from": digestOf(title) }, "anon-lift")) });
      }
      await canon.floor.remove(title, `anon-lift-canon-${named.slug.slice(0, 12)}`);
      canon.lifted(named.slug, documentIdOfUrl(url)!);
      moved.push(title);
    }
  }
  return { moved, finished, skipped, skippedDocs, ...(kept.length > 0 ? { kept } : {}) };
}

/** Remove the catalog floor record whose key digests to `digest`, if one still stands. */
/** The floor's own binding entry leaves once its document moved under a face (an entry already gone answers nothing). */
async function dropFloorBinding(args: LiftArgs, title: string | undefined): Promise<void> {
  if (!title || !(await args.daemonStore.get(title))) return;
  await args.daemonStore.removeInBag(DAEMON_BAG_ID, title, originFor(`drop-${title.slice(-8)}`));
}

async function dropFloorRecord(args: LiftArgs, digest: string): Promise<void> {
  if (!args.catalog || !digest) return;
  const handle = await args.catalog.handle();
  const keys = Object.keys(handle.doc()?.tiddlers ?? {}).filter((k) => digestOf(k) === digest);
  if (keys.length > 0) await landRecords(handle, {}, keys);
}

export { wikiDraftDocKey };
