/**
 * face-engine-source — what a lit face's daemon wiki answers a VISIT from on the daemon island, and the boot every engine composed
 * here takes: a fresh one from the very bytes the island's engine booted from (`IslandContext.bootSet`, each re-hashed against its CID).
 *
 * A LIT FACE RECEIVES VISITS (`composeCrossFaceViewSource`): a face's CROSS-FACE VIEW lays its daemon canon, the layer its daemon wiki saves in
 * and the shared libraries and floor (`crossFaceViewSlots`), and asks for no other: never another wiki's personal layer (PRIVATE), never a
 * draft. The worn face's own layers answer from the documents its island mounted; a sibling's from the documents its own wear
 * named, each only where the vessel state names that face as the owner. The view takes no actor door: it reads.
 * `crossFacePrivateDocs` names every document a private slot names on this island, which the view refuses by identity, so a
 * binding's label never carries a private document past it.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { daemonFaceCanonBag, wikiSlotUri, type WikiRecipe } from "@lararium/mesh/wiki-recipe";
import { PRIVATE_SLOT_KINDS, isPrivateBag } from "@lararium/mesh/cross-face-reach";
import type { RecipePlugins } from "@lararium/mesh/capability-record";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type DocHandle } from "@lararium/mesh/automerge";
import { type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { TW5Engine, crossFaceViewSource, preloadsFromCasBlob, type CrossFaceViewSource, type FaceBoot } from "@lararium/tw5";
import type { LitFace, LitFaceDocs, LitFaceTargetDeps } from "./lit-face-target.js";
import type { BindingKind } from "./resolve-binding.js";

interface VisitDeps {
  /** The lit sibling the engine answers for. */
  readonly face: LitFace;
  /** The lit set's own documents off the vessel state. */
  readonly docs: LitFaceDocs;
  /** The island's daemon wiki recipe. */
  readonly recipe: WikiRecipe;
  /** A shared document the island already holds by slot (a library bag, the oracle), or null. */
  readonly shared: (slot: string) => DocHandle<LarDoc> | null;
  /** Open a document by url, for `bag`. */
  readonly open: (url: string, bag: string) => Promise<DocHandle<LarDoc>>;
  /** The boot set the island's engine stood up from, and the CAS that answers it. */
  readonly bootSet: { readonly engineCid: string; readonly pluginCids: readonly string[] } | undefined;
  readonly resolveByCid: ((cid: string) => Promise<Uint8Array | null>) | undefined;
  /** This hearth's short name under the sibling's own atom (`hearthName`). */
  readonly hearth?: string;
}

/** Boot a fresh engine from the island's own boot set, every blob re-hashed against the CID that names it, over wave zero. */
export function bootFromSet(bootSet: VisitDeps["bootSet"], resolveByCid: VisitDeps["resolveByCid"]): FaceBoot {
  return async (seedFor) => {
    if (!bootSet || !resolveByCid) throw new Error("face-engine-unbootable: this island holds no boot set and CAS to boot a face's own engine from");
    const blob = async (cid: string, what: string): Promise<Uint8Array> => {
      const bytes = await resolveByCid(cid);
      if (!bytes) throw new Error(`face-engine-unbootable: the CAS answers no ${what} ${cid.slice(0, 12)}…`);
      if (sha256HexBytesSync(bytes) !== cid) throw new Error(`face-engine-unbootable: the ${what} ${cid.slice(0, 12)}… read other bytes than its CID names`);
      return bytes;
    };
    const core = await blob(bootSet.engineCid, "engine core");
    const preloads: Record<string, unknown>[] = [];
    for (const cid of bootSet.pluginCids) preloads.push(...preloadsFromCasBlob(await blob(cid, "plugin blob")));
    const engine = new TW5Engine();
    // Each blob re-hashed against its CID above: the core boots on that pin and every module the blobs pack on theirs.
    // WAVE ZERO rides the boot store after the boot set and joins no grant (`TW5BootOptions.seedTiddlers`).
    const seedTiddlers = await seedFor(preloads);
    await engine.boot({ bytes: core, sha256: bootSet.engineCid }, preloads, undefined, { grantedDigests: new Set(bootSet.pluginCids), seedTiddlers });
    return engine;
  };
}

/**
 * THE BOOT FOR ONE WIKI'S RECIPE: the island's own core, and the plugin set the vessel's one resolver answers for that recipe, the
 * set a mount of the wiki loads. Where the recipe's plugins refuse, the refusal is said and the wiki boots on the set its name alone
 * earns, so its records still read.
 */
export function bootForRecipe(from: Partial<Pick<VisitDeps, "bootSet" | "resolveByCid">>, plugins: RecipePlugins | undefined, recipe: WikiRecipe): FaceBoot {
  return async (seedFor) => {
    const ask: RecipePlugins = plugins ?? (async () => ({ ok: false, error: "this island asks no vessel for a recipe's plugins" }));
    let set = await ask(recipe);
    if (!set.ok) {
      console.warn(`[wiki-engine] ${recipe.wikiSlug}: its recipe's plugins refuse, and its engine boots without them: ${set.error}`);
      set = await ask({ wikiSlug: recipe.wikiSlug });
    }
    if (!set.ok) throw new Error(`face-engine-unbootable: ${set.error}`);
    return bootFromSet(from.bootSet && { engineCid: from.bootSet.engineCid, pluginCids: set.pluginCids }, from.resolveByCid)(seedFor);
  };
}

/** What a face's cross-face view composes from: the sibling engine's doors, and the worn face's own mounted documents. */
export interface CrossFaceViewDeps extends Omit<VisitDeps, "wear"> {
  /** The worn face's own document for a slot its island mounted (its working layer, its daemon canon), or null. Asked only
   *  where the face visited is the worn face. */
  readonly worn: ((slot: string) => DocHandle<LarDoc> | null) | null;
}

/** A face's cross-face view source over its daemon wiki: its canon by its own relation, its working layer, and the shared slots. */
export async function composeCrossFaceViewSource(deps: CrossFaceViewDeps): Promise<CrossFaceViewSource> {
  const { face } = deps;
  const { canonBag: _mounted, ...base } = deps.recipe;
  const canon = face.relation !== null ? daemonFaceCanonBag(face.relation) : null;
  const recipe: WikiRecipe = canon !== null ? { ...base, canonBag: canon } : base;
  const own = new Set<string>([wikiSlotUri(recipe.wikiSlug, "working"), wikiSlotUri(recipe.wikiSlug, "personal"), ...(canon !== null ? [canon] : [])]);
  return crossFaceViewSource({
    boot: bootFromSet(deps.bootSet, deps.resolveByCid),
    recipe,
    bind: async (slot) => {
      if (!own.has(slot)) { const handle = deps.shared(slot); return handle ? { slot, handle } : null; }
      const mounted = deps.worn?.(slot) ?? null;
      if (mounted) return { slot, handle: mounted };
      const doc = await deps.docs(face.handleIndex, slot);
      return doc !== null && doc.owner === face.handleIndex ? { slot, handle: await deps.open(doc.url, slot) } : null;
    },
  });
}

/** The binding kinds the resolver writes for a PRIVATE slot kind (`resolve-binding` `BindingKind`: `<kind>-binding`). */
const PRIVATE_BINDING_KINDS: ReadonlySet<string> = new Set([...PRIVATE_SLOT_KINDS].map((kind): BindingKind => `${kind as "personal" | "draft"}-binding`));

/** Where the documents a private slot names rest on this island. */
export interface CrossFacePrivateDocsDeps {
  /** Every lit face: the worn one and each sibling. */
  readonly faces: readonly LitFace[];
  /** The worn face's own document for a daemon slot its island mounted, or null. */
  readonly mounted: (slot: string) => Pick<DocHandle<LarDoc>, "documentId"> | null;
  /** The address of a lit face's own daemon layer of a kind (`LitFaceTargetDeps.layer`), or null where this island computes none. */
  readonly layer: LitFaceTargetDeps["layer"];
  /** The daemon document's store (each wiki's slot bindings), or null. */
  readonly daemon: Pick<LarTiddlerStore, "listVisible" | "get"> | null;
}

/** What a view refuses by identity, and why its deny set cannot stand whole, where it cannot. */
export interface CrossFacePrivateDocs {
  /** Every document a private slot names here. */
  readonly docs: Set<string>;
  /** Each record or source the deny set could not read (empty where it stands whole): a view refuses while any stands. */
  readonly unread: readonly string[];
}

/**
 * THE DOCUMENTS A VISIT NEVER COMPOSES: every document a PRIVATE slot names here. Each lit face's daemon draft
 * document (the worn face's as its island mounted it, every face's at the address its private name computes), and each personal or
 * draft binding the daemon document records for any wiki: a binding entry's `kind`, or a mint entry's `binding-kind`, read as the
 * resolver writes them (`BindingKind`: `personal-binding`, `draft-binding`).
 * IT FAILS CLOSED (`unread`): a deny set that cannot read a source (no daemon store), or
 * that meets a private record naming no document it can read (a face whose private name this island lacks, or a binding whose url names none), cannot vouch that a
 * binding stands outside every private layer, so the view refuses (`composeCrossFaceView`, `cross-face-private-unread`).
 */
export async function crossFacePrivateDocs(deps: CrossFacePrivateDocsDeps): Promise<CrossFacePrivateDocs> {
  const docs = new Set<string>();
  const unread: string[] = [];
  const add = (id: string | null | undefined): void => { if (typeof id === "string" && id.length > 0) docs.add(id); };
  /** A private record: its url names a document, or the record stands unread by name. */
  const named = (where: string, url: string | null): void => {
    const id = documentIdOfUrl(url);
    if (typeof id === "string" && id.length > 0) docs.add(id);
    else unread.push(`${where} names no document`);
  };
  const kinds = [...PRIVATE_SLOT_KINDS].filter((kind) => isPrivateBag(wikiSlotUri("daemon", kind)));
  for (const kind of kinds) add(deps.mounted(wikiSlotUri("daemon", kind))?.documentId);
  for (const face of deps.faces) for (const kind of kinds) named(`face h${face.handleIndex}'s daemon ${kind} layer`, deps.layer(face.handleIndex, kind as "personal" | "draft"));
  if (deps.daemon === null) unread.push("the daemon document (each wiki's slot bindings)");
  else {
    for (const title of await deps.daemon.listVisible()) {
      const fields = (await deps.daemon.get(title))?.tiddler as Record<string, unknown> | undefined;
      const kind = fields?.["kind"] === "binding-mint" ? fields["binding-kind"] : fields?.["kind"];
      if (typeof kind === "string" && PRIVATE_BINDING_KINDS.has(kind)) named(title, typeof fields?.["text"] === "string" ? fields["text"] : null);
    }
  }
  return { docs, unread };
}
