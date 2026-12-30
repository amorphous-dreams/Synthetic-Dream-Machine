/**
 * resolve-binding — the unkeyed floor's `personal` documents, one for each recipe fingerprint.
 *
 * A vessel that wears no seated face, on a floor whose rest key does not stand, still holds its own personal
 * documents: the daemon document names each by the recipe's fingerprint. A seated face asks nothing here: its layers stand
 * at addresses its private name computes (`@lararium/mesh/layer-address`), and the Lift carries the floor's words there.
 *
 * A binding lands only after its document rests durably in repository storage.
 *
 * Canon: lar:///ha.ka.ba/lararium/api/personal-slot
 */

import { serialLanes, type SerialLanes } from "@lararium/mesh/nalu";
import { type LarDoc, emptyLarDoc, mutableLarRecord, tiddlerText } from "@lararium/mesh/base-doc";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import { type ChangeOrigin } from "@lararium/mesh/tiddler-store";
import { DAEMON_BAG_ID, slotBindingKey } from "@lararium/mesh/lar-uris";
import { canonicalJson } from "@lararium/mesh/crypto";
import { restsOrWaits } from "@lararium/mesh/document-backend";
import { type CapMint, pointMint } from "@lararium/mesh/mint-census";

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

/**
 * Stand one fresh document: the vessel hears whose it reads (`tell`) before anyone may write there, it rests, and only then does a
 * name point at it (`name`). A stop part way leaves a document nothing names, never a name whose document never rested. Where the
 * disk takes no word and the place's hive holds, both wait in that one hive, and the document lands ahead of its name.
 */
export async function standFreshDoc(repo: DocMinter, steps: {
  readonly tell?: ((documentId: string) => void) | undefined;
  readonly name: (url: string) => Promise<unknown>;
}): Promise<string> {
  const { url, documentId } = await repo.create<LarDoc>(emptyLarDoc());
  steps.tell?.(documentId);
  await restsOrWaits(repo.flush([documentId]));
  await steps.name(url);
  pointMint(url);   // a name points at it: the mint census reads no cap mint here
  return url;
}


/** The binding kind a binding tiddler's `kind` field carries. */
export type BindingKind = "personal-binding";

export interface ResolveBindingArgs {
  /** Tiddler `kind` field value — the binding kind. */
  readonly kind: BindingKind;
  /** Daemon tiddler-title prefix (PERSONAL_BINDINGS_PREFIX). */
  readonly prefix: string;
  /** SHA-256 hex from computeRecipeFingerprint — the per-recipe binding key. */
  readonly fingerprint: string;
  /** Automerge repo that mints the bound doc on absent (host relay or island Repo). */
  readonly repo: DocMinter;
  /** The daemon-bag composite: it reads existing bindings and takes the new binding tiddlers. */
  readonly daemonStore: CompositeStore;
  /** Vessel Individual hex — the binding tiddler's `minted-by` audit field. */
  readonly mintedByHex: string;
  /** Fingerprint inputs, stored verbatim as the `recipe-trace` audit field (Q5: keep). */
  readonly recipeTrace: { readonly wikiDocId: string; readonly libraryBagDocIds: readonly string[] };
}

export interface ResolveBindingResult {
  /** The bound `personal` Automerge doc URL. */
  readonly url: string;
  /** The title of the floor's binding entry that answered. */
  readonly key: string;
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

/**
 * Answer the floor's document for one slot and fingerprint, or mint and record it where none stands. An entry the Lift
 * already carried under a face (`face-reach: face`) names no floor document, so a fresh one mints beside it.
 */
export function resolveOrMintBinding(args: ResolveBindingArgs): Promise<ResolveBindingResult> {
  return bindingFlight(args.daemonStore, args.prefix, args.fingerprint, () => resolveInFlight(args));
}

async function resolveInFlight(args: ResolveBindingArgs): Promise<ResolveBindingResult> {
  const key = slotBindingKey(args.prefix, args.fingerprint);
  const record = await args.daemonStore.get(key);
  const existing = record?.tiddler["face-reach"] === "face" ? undefined : tiddlerText(record);
  if (existing) return { url: existing, key, minted: false };

  // A binding never names a document before it rests; where the disk takes no word both wait in the one hive, the document ahead of its name.
  const handle = await args.repo.create<LarDoc>(emptyLarDoc());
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
  await restsOrWaits(args.repo.flush([handle.documentId]));

  // The daemon document belongs to this vessel alone (`DAEMON_BAG_ID`): its next boot finds the binding by reuse-on-present.
  await args.daemonStore.put(mutableLarRecord(key, {
    text:          handle.url,
    kind:          args.kind,
    fingerprint:   args.fingerprint,
    "recipe-trace": canonicalJson(args.recipeTrace),
    "minted-by":   args.mintedByHex,
    "face-reach":  "vessel-only",
  }, "personal-bindings"), originFor(`binding-${args.fingerprint}`), { bag: DAEMON_BAG_ID });

  return { url: handle.url, key, minted: true };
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
    if (kind === "personal-binding" && typeof fingerprint === "string" && typeof url === "string") {
      if (!bound.has(`${kind}\n${fingerprint}\n${url}`)) unbound.push({ kind, fingerprint, url });
    }
  }
  for (const { cap, url } of capMints) unbound.push({ kind: "cap-mint", fingerprint: cap, url });
  return unbound;
}
