/**
 * lit-face-target — THE FACE-NAMED WAVE'S TARGET on the daemon island (the lit set, sealed-store#/the-lit-set).
 *
 * One seed lays every open face's memory, each in its own layer. A wave naming face h<N> resolves h<N>'s OWN document for the
 * target bag: its daemon canon by h<N>'s relation (`daemon-canon/<relation>`), and the daemon wiki's own layers: the worn
 * face's mounted layer, or the document at the address a sibling's private name computes. Each lit face
 * keeps a hive of its own, and its saves carry that hive's signature. A SIBLING'S DAEMON LAYER OPENS ONLY WHERE IT RESTS: a
 * layer no wear of that face began resolves nothing, the wave refuses `face-unresolved` there, and the seed names the face as
 * waiting for its own wear. The answer carries the document's OWNER as
 * the vessel state names it, so the action handler lands the wave only where that owner is h<N>, and never on the worn
 * face. A face outside the lit set resolves nothing. The store door's per-face lane (`face-lane`) and each sibling's own
 * engine (`face-engine`, over `makeLitFaceDocs`) reach a lit sibling's daemon canon and layers through this same
 * resolution.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import type { HeldLayer } from "./layer-standing.js";
import { DAEMON_WIKI_SLUG, daemonFaceCanonBag, wikiSlotUri, type HatLayers } from "@lararium/mesh/wiki-recipe";
import { daemonCanonTitle } from "@lararium/mesh/device-daemon-docs";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { tiddlerText } from "@lararium/mesh/base-doc";
import { type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { FaceTargetResolver } from "@lararium/tw5";

/** One face of the lit set as the island holds it. */
export interface LitFace {
  readonly handleIndex: number;
  readonly group: string;
  readonly relation: string | null;
}

/** A layer of the daemon wiki a face holds. */
export type DaemonLayerKind = "working" | "personal";

export interface LitFaceTargetDeps {
  /** The worn (mounted) face, or null at the floor. */
  readonly worn: () => LitFace | null;
  /** Every sibling face lit beside it. */
  readonly siblings: () => Iterable<LitFace>;
  /** The address of a lit face's own layer of its daemon wiki, computed from its private name; null where this island holds none. */
  readonly layer: (face: number, kind: DaemonLayerKind) => string | null;
  /** Whether that face's home on this device already keeps a document. */
  readonly rests: (face: number, url: string) => Promise<boolean>;
  /** The vessel state's reader. */
  readonly state: () => { get(title: string): Promise<unknown> } | null;
  /** The worn face's mounted store for a bag (the composite's layer), or null. */
  readonly wornStore: (bag: string) => LarTiddlerStore | null;
  /** A store over a document url, as `bag`. */
  readonly storeOf: (url: string, bag: string) => Promise<LarTiddlerStore>;
  /**
   * A lit face's working layer of a NAMED wiki, the layer the visit reads (`visitedWikiOf`): the face's own seat opens it, and a face that
   * holds none answers null (its refusal reads at the seat check). Absent, a named wiki's working layer resolves for the worn face alone.
   */
  readonly namedWorking?: (face: number, slug: string, bag: string) => Promise<LarTiddlerStore | null>;
}

const SLOT = /^lar:\/\/\/ha\.ka\.ba\/wikis\/daemon\/(working|personal)$/;
const NAMED = /^lar:\/\/\/ha\.ka\.ba\/wikis\/([^/]+)\/working$/;
const CANON = /^lar:\/\/\/ha\.ka\.ba\/bags\/daemon-([^/]+)$/;
const canonTitle = daemonCanonTitle;

/** The document id a store stands on, or null. */
const docIdOf = (store: unknown): string | null => {
  const id = (store as { documentId?: unknown } | null)?.documentId;
  return typeof id === "string" && id.length > 0 ? id : null;
};

/** A lit face's own document for a daemon bag: its url and the face that owns it. */
export type LitFaceDocs = (face: number | null, bag: string) => Promise<{ readonly url: string; readonly owner: number | null } | null>;

/**
 * THE LIT FACE'S OWN DOCUMENTS, read alone (nothing mints): a face's daemon canon by its own relation, as the vessel state names
 * it, and a SIBLING's daemon layer at the address its private name computes, where that face's home here keeps it. The worn
 * face's layers answer through its mounted store (`makeLitFaceTarget`), never here.
 */
export function makeLitFaceDocs(deps: Pick<LitFaceTargetDeps, "worn" | "siblings" | "state" | "layer" | "rests">): LitFaceDocs & { ownerOf(bag: string, documentId: string | null): Promise<number | null> } {
  const lit = (): LitFace[] => [...(deps.worn() ? [deps.worn()!] : []), ...deps.siblings()];
  const named = async (title: string): Promise<string | null> => {
    const state = deps.state();
    return state ? documentIdOfUrl(tiddlerText((await state.get(title)) as never)) : null;
  };
  /** The face of the lit set that holds `documentId` as its own `bag`, or null. */
  const ownerOf = async (bag: string, documentId: string | null): Promise<number | null> => {
    if (documentId === null) return null;
    const slot = SLOT.exec(bag);
    for (const face of lit()) {
      if (slot && documentIdOfUrl(deps.layer(face.handleIndex, slot[1] as DaemonLayerKind)) === documentId) return face.handleIndex;
      if (!slot && face.relation !== null && (await named(canonTitle(face.relation))) === documentId) return face.handleIndex;
    }
    return null;
  };
  const docs = async (face: number | null, bag: string): Promise<{ url: string; owner: number | null } | null> => {
    const slot = SLOT.exec(bag), canon = CANON.exec(bag);
    if (!slot && !canon) return null;
    const worn = deps.worn();
    const target = face === null ? worn : lit().find((f) => f.handleIndex === face) ?? null;
    if (target === null) return null;
    let id: string | null = null;
    if (canon && target.relation !== null && decodeURIComponent(canon[1]!) === target.relation) id = await named(canonTitle(target.relation));
    // A SIBLING'S DAEMON LAYER stands at the address its private name computes, on every device of that face. A layer its home here
    // keeps no word of stays unresolved: nothing mints.
    if (slot && (worn === null || target.handleIndex !== worn.handleIndex)) {
      const url = deps.layer(target.handleIndex, slot[1] as DaemonLayerKind);
      if (url !== null && await deps.rests(target.handleIndex, url)) id = documentIdOfUrl(url);
    }
    return id ? { url: `automerge:${id}`, owner: await ownerOf(bag, id) } : null;
  };
  return Object.assign(docs, { ownerOf });
}

/**
 * WHAT AN UNWORN HAT'S ISLAND MOUNTS: the hat's own daemon layers, its canon, the folders its light named and its hearth's name.
 * Each document answers only where this hat owns it. A layer its wear never made answers null, and nothing mints: only the hat's own
 * page begins them (`face-bindings`, `seatBinding`).
 */
export async function hatLayersOf(deps: {
  readonly face: LitFace;
  readonly docs: LitFaceDocs;
  readonly diskMirrors?: HatLayers["diskMirrors"];
  readonly hearth: string | null;
  readonly catalogUrl?: string | null;
}): Promise<{ personalUrl: string | null; workingUrl: string | null; hat: HatLayers }> {
  const { face } = deps;
  const own = async (bag: string): Promise<string | null> => {
    const doc = await deps.docs(face.handleIndex, bag);
    return doc !== null && doc.owner === face.handleIndex ? doc.url : null;
  };
  const slot = (kind: DaemonLayerKind) => own(wikiSlotUri(DAEMON_WIKI_SLUG, kind));
  const canonBag = face.relation !== null ? daemonFaceCanonBag(face.relation) : null;
  const canonUrl = canonBag !== null ? await own(canonBag) : null;
  return {
    personalUrl: await slot("personal"), workingUrl: await slot("working"),
    hat: { hearth: deps.hearth, ...(deps.diskMirrors ? { diskMirrors: deps.diskMirrors } : {}), ...(canonBag !== null ? { canonBag } : {}), ...(canonUrl !== null ? { canonUrl } : {}), ...(deps.catalogUrl ? { catalogUrl: deps.catalogUrl } : {}) },
  };
}

export function makeLitFaceTarget(deps: LitFaceTargetDeps): FaceTargetResolver {
  const docs = makeLitFaceDocs(deps);
  return async (face, bag) => {
    const named = NAMED.exec(bag);
    if (!SLOT.test(bag) && !CANON.test(bag) && !(named && named[1] !== "daemon")) return null;
    const worn = deps.worn();
    const target = face === null ? worn : [...(worn ? [worn] : []), ...deps.siblings()].find((f) => f.handleIndex === face) ?? null;
    if (target === null) return null;
    // A NAMED WIKI'S WORKING LAYER under a lit face that stands unmounted: the face's own seat opens it, the layer's owner reads as that face
    // (the seat check stands in the opener), and the personal layer of a named wiki resolves nothing here.
    if (named && named[1] !== "daemon" && !(worn !== null && target.handleIndex === worn.handleIndex)) {
      const store = deps.namedWorking ? await deps.namedWorking(target.handleIndex, decodeURIComponent(named[1]!), bag) : null;
      return store === null ? null : { store, owner: target.handleIndex, worn: worn?.handleIndex ?? null };
    }
    let store: LarTiddlerStore | null = worn !== null && target.handleIndex === worn.handleIndex ? deps.wornStore(bag) : null;
    if (store === null) {
      const doc = await docs(target.handleIndex, bag);
      if (doc) store = await deps.storeOf(doc.url, bag);
    }
    if (store === null) return null;
    return { store, owner: await docs.ownerOf(bag, docIdOf(store)), worn: worn?.handleIndex ?? null };
  };
}

/**
 * A LIT FACE'S NAMED WORKING LAYER, OPENED FOR A LEAVE: three questions in order, each refusing in its own words. The SEAT (`seat`: the face
 * stands open, its catalog reads, the wiki's layer belongs to faces and not to the place) refuses `face-not-open`, `cross-face-wiki-unseated` or `cross-face-wiki-unreached`;
 * the WRITER (`writes`: a writer's seat, never a reader's) refuses `leave-seat-reads-only`, since an ordinary put by a reader falls to its
 * personal layer and a leave never reaches personal; then the layer opens. A refusal passes through whole, so the sender reads why.
 */
export function namedWorkingOver(ports: {
  /** The layer the face stands in, and the slug its own house runs that wiki under, since the sender spoke the face's word for it. */
  readonly seat: (face: number, said: string) => Promise<{ readonly layer: HeldLayer; readonly slug: string }>;
  readonly open: (face: number, slug: string, bag: string, url: string) => Promise<LarTiddlerStore>;
}): NonNullable<LitFaceTargetDeps["namedWorking"]> {
  return async (face, said, bag) => {
    const { layer, slug } = await ports.seat(face, said);
    if (!layer.writes) {
      throw new VerbRefusal("leave-seat-reads-only", `leave-seat-reads-only: face h${face} holds no writer's seat in the wiki ${said}, so its working layer takes no write from it, and a leave never lands in its personal layer; nothing left. The wiki's owner seats the face as a writer (\`lares wiki share ${said} write=<face>\`)`);
    }
    return ports.open(face, slug, bag, layer.url);
  };
}
