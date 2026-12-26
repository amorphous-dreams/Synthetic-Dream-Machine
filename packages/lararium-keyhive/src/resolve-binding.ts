/**
 * resolve-binding — resolver/minter for the `personal` and `draft` recipe
 * slots, keyed by (PersonaGroup × recipe-fingerprint).
 *
 * Isomorphic + island-side (isomorphic-vessel epic). Lives in @lararium/keyhive
 * — the cap layer both platforms depend on — because the mint sequence needs
 * keyhive (`registerBag` + `delegate`), which lives only in the daemon island
 * after Stage 1. Both platform daemon-island entries call it from their
 * `resolveBinding` callback with the island Repo + daemon composite + booted
 * keyhive. (It also still runs host-inline in `open-node-vessel` until the flip
 * removes the host keyhive.)
 *
 * A binding lands only after its document rests durably in repository storage.
 *
 * Daemon reads/writes go through the daemon-bag CompositeStore (`get` /
 * `put({bag: DAEMON_BAG_ID})`) — host: `daemonVm.composite`; island: `ctx.composite`.
 *
 * Canon: lar:///ha.ka.ba/lararium/api/personal-slot
 */

import { serialLanes, type SerialLanes } from "@lararium/mesh/nalu";
import { type LarDoc, emptyLarDoc, mutableLarRecord, tiddlerText } from "@lararium/mesh/base-doc";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import { type ChangeOrigin } from "@lararium/mesh/tiddler-store";
import { DAEMON_BAG_ID, slotBindingKey } from "@lararium/mesh/lar-uris";
import { canonicalJson } from "@lararium/mesh/crypto";
import { automergeSave } from "@lararium/mesh/automerge";
import type { DocHandle, DocumentId, Repo } from "@lararium/mesh/automerge-repo";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { kahuaStageDocUrl } from "@lararium/mesh/kahua-stage";
import { mintDocumentId } from "@lararium/mesh/layer-address";
import { selvesRecordOf } from "@lararium/mesh/persona-selves";
import { promoteBoardDocUrl } from "@lararium/mesh/promote-board";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { type CapMint, pointMint } from "@lararium/mesh/mint-census";
import type { CapabilityProvider } from "./capability-provider.js";
import type { FaceBagDoor } from "./face-bag-door.js";

/**
 * Minimal Automerge-repo surface the minter needs. Both the
 * node and browser `Repo` satisfy it structurally, so @lararium/keyhive avoids a
 * direct `@automerge/automerge-repo` dependency.
 */
export interface DocMinter {
  create<T = LarDoc>(initialValue: T): Promise<{ readonly url: string; readonly documentId: string }>;
  /** Resolve once the named documents rest durably in this Repo's storage. */
  flush(documents?: string[]): Promise<void>;
}

/** One face's own home, as an act begins documents in it. */
export interface FaceHome extends DocMinter {
  /** Say that a document begins in this home, and wait, before it opens. */
  begins(documentId: string): Promise<void>;
  /** The document at an address chosen beforehand: opened where a home holds it, begun here with `initial` where none does. */
  stand<T>(documentId: string, initial: T): Promise<DocHandle<T>>;
}

/** Light the home of a face a ceremony just made, on the archive that ceremony closed with. The home that answers knows the face's circle. */
export type LightFaceHome = (face: { readonly key: string; readonly group: string; readonly atomSeed: Uint8Array; readonly archive: Uint8Array }) => Promise<FaceHome>;

/** The home behind a face's door: a fresh document's address gets told there before its first word. */
export function faceHomeOver(repo: Pick<Repo, "import" | "find" | "flush">, door: { begins(documentId: string): void | Promise<void>; holds(documentId: string): Promise<boolean> }): FaceHome {
  const begin = async <T>(documentId: string, initial: T): Promise<DocHandle<T>> => {
    await door.begins(documentId);
    return repo.import<T>(automergeSave(pinnedDoc(initial as Record<string, unknown>)), { docId: documentId as DocumentId });
  };
  return {
    begins: async (documentId) => { await door.begins(documentId); },
    stand: async (documentId, initial) => await door.holds(documentId) ? repo.find(documentId as DocumentId) : begin(documentId, initial),
    create: (initial) => begin(mintDocumentId(), initial),
    flush: (documents) => repo.flush(documents as DocumentId[] | undefined),
  };
}

/**
 * Name every document a face's planes rest in to that face's home. A device that joined holds none of them yet, so without this word
 * they would open at the place, which no other device of the face answers. The word lives in memory: each lighting says it again.
 */
export function nameFaceDocuments(hives: { begins(documentId: string, key: string): void }, key: string, group: string, planes: readonly (string | null | undefined)[]): void {
  for (const url of [...planes, kahuaStageDocUrl(group), promoteBoardDocUrl(group), selvesRecordOf(group).url]) {
    const id = url ? documentIdOfUrl(url) : null;
    if (id) hives.begins(id, key);
  }
}

/**
 * Stand one fresh document: the vessel hears whose it reads (`tell`) before anyone may write there, it rests, and only then does a
 * name point at it (`name`). A stop part way leaves a document nothing names, never a name whose document never rested.
 */
export async function standFreshDoc(repo: DocMinter, steps: {
  readonly tell?: ((documentId: string) => void) | undefined;
  readonly name: (url: string) => Promise<unknown>;
}): Promise<string> {
  const { url, documentId } = await repo.create<LarDoc>(emptyLarDoc());
  steps.tell?.(documentId);
  await repo.flush([documentId]);
  await steps.name(url);
  pointMint(url);   // a name points at it: the mint census reads no cap mint here
  return url;
}


/** The binding kinds — one tiddler `kind` field per slot. */
export type BindingKind = "personal-binding" | "draft-binding";

export interface ResolveBindingArgs {
  /** Tiddler `kind` field value — distinguishes personal / draft / working bindings. */
  readonly kind: BindingKind;
  /** Daemon tiddler-title prefix (PERSONAL_ | DRAFT_BINDINGS_PREFIX). */
  readonly prefix: string;
  /** SHA-256 hex from computeRecipeFingerprint — the per-recipe binding key. */
  readonly fingerprint: string;
  /** Automerge repo that mints the bound doc on absent (host relay or island Repo). */
  readonly repo: DocMinter;
  /** The home a seated face's own binding begins in; absent, `repo` mints it. */
  readonly faceHome?: DocMinter;
  /**
   * Daemon-bag composite — reads existing bindings + writes new binding tiddlers.
   * Host-side: `daemonVm.composite`; island-side: the worker's `ctx.composite`.
   */
  readonly daemonStore: CompositeStore;
  /** The selected face's provider; absent at the faceless floor, where a binding document carries no Keyhive registration. */
  readonly keyhive?: CapabilityProvider;
  readonly faceDoor?: FaceBagDoor;
  /** Whether the face the vessel pins holds a SEAT the delegating identity can name. Absent → seated. A
   *  joinee admitted by edge alone answers false until a face-join lands its membership events. */
  readonly faceSeated?: () => Promise<boolean>;
  /** Wait for an in-flight seat act before deciding where a fresh mint lands. */
  readonly seatSettled?: () => Promise<void>;
  /**
   * PersonaGroup AGENT Identifier hex (getAgent-resolvable) — the delegation
   * audience. NOT the group's DocumentId (that is the membership-check target).
   *
   * ABSENT AT THE WAKING FLOOR, and that is a posture rather than a fault. A vessel holding no face
   * still holds its own docs: the MINT is what confers authority (`registerBag` generates the
   * document, and its generator is admin by construction), so a faceless binding is not a doc nobody
   * holds — it is a doc the VESSEL holds, the posture the daemon bag itself has always stood in. The
   * face door mints a separate document when a face is seated.
   */
  readonly personaGroupId?: string | undefined;
  /** Vessel Individual hex — the binding tiddler's `minted-by` audit field. */
  readonly mintedByHex: string;
  /** Fingerprint inputs, stored verbatim as the `recipe-trace` audit field (Q5: keep). */
  readonly recipeTrace: { readonly wikiDocId: string; readonly libraryBagDocIds: readonly string[] };
}

export interface ResolveBindingResult {
  /** The bound `personal` / `draft` Automerge doc URL. */
  readonly url: string;
  /** The title of the binding entry that answered: the face's own, or the floor's while the Lift has not moved it. */
  readonly key: string;
  /** Whether the entry names a document the face holds (`face`) or one the vessel alone holds (`vessel-only`). */
  readonly reach: "face" | "vessel-only";
  /** true when this call minted a fresh doc; false on reuse-on-present. */
  readonly minted: boolean;
}

/**
 * ONE FLIGHT FOR EACH SLOT, shared by every caller over one daemon document: a mint, a rebind and the lift each read a slot's
 * entries and write them back, and two at once would bind one document while the records rest in another. The floor's key
 * names the flight, since a face's entry and the floor's answer for one slot. The daemon document belongs to one vessel, and one
 * daemon island writes it, so no caller stands outside this map.
 */
const flights = new WeakMap<CompositeStore, SerialLanes<string>>();

/** Run `act` once every earlier act on this slot has ended. `act` never enters the same slot again. */
export async function bindingFlight<T>(daemonStore: CompositeStore, prefix: string, fingerprint: string, act: () => Promise<T>): Promise<T> {
  let slots = flights.get(daemonStore);
  if (!slots) flights.set(daemonStore, slots = serialLanes());
  return slots.run(slotBindingKey(prefix, fingerprint), act);
}

export class BindingRegistrationRefusal extends Error {
  constructor(bindingKey: string, bagUrl: string) {
    super(`BindingRegistrationRefusal: binding ${bindingKey} cannot restore Keyhive registration for ${bagUrl}; perform a fresh start by hand because no compatibility reader can guess its document identity.`);
    this.name = "BindingRegistrationRefusal";
  }
}

/**
 * Resolve the bound doc URL for a (PersonaGroup × recipe-fingerprint) slot, or
 * mint + delegate + record it when absent.
 *
 * ONE ENTRY FOR EACH FACE (`slotBindingKey`): a seated face reads and writes the entry under its own group, so a second face
 * of the vessel that reads the same canon never mounts the first face's sealed document. A seated face that holds no entry
 * yet reads the floor's (a vessel-only document the Lift has not moved) before it mints; a vessel with no seat reads and
 * writes the floor's entry alone.
 *
 * Reuse-on-present returns the stored URL without minting. A vessel-only record
 * moves under the face at the seat's landing, by the lift pass (`anon-lift`), and this resolver never re-registers it. A face record's recorded Keyhive document ID restores
 * the process-local mapping on the provider that holds it. Reuse MUST NOT block boot on
 * a doc not yet decryptable on this device (the two-phase Keyhive window): the
 * caller mounts the URL and the island surfaces it when sync delivers the BeeKEM
 * key. See personal-slot#lifecycle "authorized-but-undecryptable window".
 */
export function resolveOrMintBinding(args: ResolveBindingArgs): Promise<ResolveBindingResult> {
  return bindingFlight(args.daemonStore, args.prefix, args.fingerprint, () => resolveInFlight(args));
}

async function resolveInFlight(args: ResolveBindingArgs): Promise<ResolveBindingResult> {
  const floorKey = slotBindingKey(args.prefix, args.fingerprint);
  const faceKey = args.personaGroupId ? slotBindingKey(args.prefix, args.fingerprint, args.personaGroupId) : null;

  // Reuse-on-present — this vessel's daemon document already holds the binding tiddler. The read asks no seat: the face's own entry
  // answers first, then the floor's (an entry at the floor's title names a vessel-only document, never a face's).
  let key = faceKey ?? floorKey;
  let record = await args.daemonStore.get(key);
  if (!tiddlerText(record) && faceKey) {
    const floorEntry = await args.daemonStore.get(floorKey);
    if (tiddlerText(floorEntry) && floorEntry?.tiddler["face-reach"] !== "face") { record = floorEntry; key = floorKey; }
  }
  const existing = tiddlerText(record);
  if (existing) {
    const fields = record?.tiddler as Record<string, unknown> | undefined;
    // A face binding adopts on the face that created it. A fleet sibling standing no face door reaches the
    // document through its seat in the group, so it adopts nothing.
    if (fields?.["face-reach"] === "face" && args.faceDoor) {
      const docId = fields["keyhive-doc-id"];
      if (typeof docId !== "string" || !docId) throw new BindingRegistrationRefusal(key, existing);
      args.faceDoor.adopt(existing, docId);
    }
    return { url: existing, key, minted: false, reach: fields?.["face-reach"] === "face" ? "face" : "vessel-only" };
  }

  // Mint-on-absent waits for a running seat act before choosing its owner.
  await args.seatSettled?.();
  // A seated face writes its own entry; a face pinned and not yet seated, and a vessel with no face, write the floor's.
  const owner = args.personaGroupId && await (args.faceSeated?.() ?? Promise.resolve(true)) ? args.personaGroupId : null;
  // A binding never names a document before it rests durably.
  const repo = owner ? args.faceHome ?? args.repo : args.repo;
  const handle = await repo.create<LarDoc>(emptyLarDoc());

  // The provider mapping is process-local, so the binding carries its document ID for reuse.
  key = slotBindingKey(args.prefix, args.fingerprint, owner);
  const seated = !!(owner && args.faceDoor);
  const keyhiveDocId = seated
    ? (await args.faceDoor!.mint(handle.url, "admin")).docId
    : args.keyhive ? (await args.keyhive.registerBag(handle.url)).docId : undefined;

  // A seat makes the face the creator. At the floor the vessel creates the document alone.
  // Keyhive's admin grant carries the writable slot until an edit grade is available.

  const mintKey = `${args.prefix}-minted/${args.fingerprint}/${handle.documentId}`;
  await args.daemonStore.put(mutableLarRecord(mintKey, {
    text: handle.url,
    kind: "binding-mint",
    "binding-kind": args.kind,
    fingerprint: args.fingerprint,
    "minted-by": args.mintedByHex,
  }, "binding-mints"), originFor(`binding-mint-${args.fingerprint}`), { bag: DAEMON_BAG_ID });
  // The mint entry above answers for this document, so the mint census reads no cap mint for it.
  pointMint(handle.url);
  await args.repo.flush([handle.documentId]);

  // Record the binding in the daemon document, which belongs to this vessel alone (`DAEMON_BAG_ID`): its next boot finds it by
  // reuse-on-present, and another device of the face mints and binds its own document.
  await args.daemonStore.put(mutableLarRecord(key, {
    text:          handle.url,
    kind:          args.kind,
    fingerprint:   args.fingerprint,
    "recipe-trace": canonicalJson(args.recipeTrace),
    "minted-by":   args.mintedByHex,
    "face-reach":  seated ? "face" : "vessel-only",
    ...(keyhiveDocId !== undefined ? { "keyhive-doc-id": keyhiveDocId } : {}),
  }, "personal-bindings"), originFor(`binding-${args.fingerprint}`), { bag: DAEMON_BAG_ID });

  return { url: handle.url, key, minted: true, reach: seated ? "face" : "vessel-only" };
}

function originFor(fingerprint: string): ChangeOrigin {
  return { kind: "lares-verb", requestId: fingerprint.slice(0, 32) };
}

/**
 * Mints without a matching binding remain visible for operator inspection: the binding mints the daemon document
 * records, then each document a cap created while it built and named under no pointer (`capMints`, the mint census of
 * the Repo that composition stood, `capMintsUnpointed`). A cap mint reads `cap-mint`, its cap's id in `fingerprint`.
 * Where no census reaches (the daemon island answers over its own Repo), `capMints` stands empty.
 */
export async function unboundMints(
  daemonStore: CompositeStore,
  capMints: readonly CapMint[] = [],
): Promise<Array<{ kind: BindingKind | "cap-mint"; fingerprint: string; url: string }>> {
  const entries = await daemonStore.entries();
  // A document reads bound where ANY entry of its kind and fingerprint names it: the floor's, or any face's own.
  const bound = new Set<string>();
  for (const { title, bagId, record } of entries) {
    if (bagId === DAEMON_BAG_ID && !title.includes("-minted/")) {
      const fields = record.tiddler as Record<string, unknown>;
      if (typeof fields.fingerprint === "string" && typeof fields.kind === "string" && fields.kind !== "binding-mint" && typeof fields.text === "string") {
        bound.add(`${fields.kind}\n${fields.fingerprint}\n${fields.text}`);
      }
    }
  }
  const unbound: Array<{ kind: BindingKind | "cap-mint"; fingerprint: string; url: string }> = [];
  for (const { title, bagId, record } of entries) {
    if (bagId !== DAEMON_BAG_ID || !title.includes("-minted/")) continue;
    const fields = record.tiddler as Record<string, unknown>;
    const kind = fields["binding-kind"];
    const fingerprint = fields.fingerprint;
    const url = fields.text;
    if ((kind === "personal-binding" || kind === "draft-binding") && typeof fingerprint === "string" && typeof url === "string") {
      if (!bound.has(`${kind}\n${fingerprint}\n${url}`)) unbound.push({ kind, fingerprint, url });
    }
  }
  for (const { cap, url } of capMints) unbound.push({ kind: "cap-mint", fingerprint: cap, url });
  return unbound;
}
