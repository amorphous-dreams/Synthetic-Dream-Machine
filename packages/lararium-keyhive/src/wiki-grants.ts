/**
 * wiki-grants — WHAT ONE FACE MAY DO IN ONE WIKI, read where the vessel's documents and hives rest, with no engine.
 *
 * `houseVerifier` answers for a bag from the asking face's own books and its own hive. `wikiGrants` reads a wiki's recipe, asks that
 * verifier bag by bag, and hands the grant a wiki's own island serves under. The daemon island stands both over its own Repo, and a
 * vessel over its own, so one face draws one grant wherever its call begins.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/wiki-grants
 */
import { userIdOf } from "@lararium/mesh/user-id";
import {
  groundOfRecipe, makeCapVerify, makeCatalogAccessor, wikiGrantOf, type WikiGrantAsk, type WikiGround,
} from "@lararium/tw5";
import type { CapabilityVerifier } from "@lararium/mesh/capability";
import type { FaceVisits } from "@lararium/mesh/address-fold";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import type { IslandMsg_Manifest, JoinedFaceAuth, WikiGrant } from "@lararium/mesh/island-protocol";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { editsCanon, isHouseCanonBag, type KahuReachSource } from "@lararium/mesh/kahu-canon-reach";
import { realmBookHeld, realmHandOf } from "@lararium/mesh/realm-bag";
import { isVesselGround } from "@lararium/mesh/register-bags";
import { repoReach } from "@lararium/mesh/repo-wear";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { DAEMON_WIKI_SLUG, daemonFaceCanonBag, hatWikiId, isPlaceWiki, recipeFromRecord } from "@lararium/mesh/wiki-recipe";
import { bareId } from "./bare-id.js";
import type { BindingContext, FaceBindings } from "./face-bindings.js";
import { hiveVerifier } from "./hive-verifier.js";
import { withKahuReach } from "./kahu-reach-source.js";
import { PLACE_HELD_BAGS, placeHeldVerifier } from "./place-held-verifier.js";

type DaemonAuth = NonNullable<IslandMsg_Manifest["daemonAuth"]>;

/** The faces a house reads, each beside its light. */
export interface LitHouse {
  readonly ctx: BindingContext;
  readonly auth: DaemonAuth;
  readonly bindings: FaceBindings;
  /** Every face lit beside the worn one, by bare atom key. */
  readonly siblings: () => ReadonlyMap<string, JoinedFaceAuth>;
  /** Whether the face of that bare key stands lit here. */
  readonly stands: (key: string) => boolean;
  /** Wait while a presenter's face still lights. */
  readonly settled?: (presenter: string | undefined) => Promise<void>;
  readonly kahuReach?: KahuReachSource | undefined;
}

export interface HouseVerifierPorts extends LitHouse {
  /** Why a face's light refused, where it did. */
  readonly lightRefused?: (key: string) => string | undefined;
  /** Whether the vessel's books name a bag as that face's own, past what its light brought. */
  readonly owns: (key: string, bag: string) => boolean;
}

/**
 * THE VERIFIER OF A HOUSE WITH NO FACE. Nobody holds a seat to answer from, so the place acts on its own ground: a verb the vessel's own
 * channel took clears on a bag this vessel named (`owns`) and on a working layer the place holds. Every other ask answers `waking-floor`.
 */
export const floorVerifier = (owns: (bag: string) => boolean): CapabilityVerifier => ({
  verify: async ({ bagUrl, channel }) => channel === "local" && (owns(bagUrl) || isVesselGround(bagUrl) || PLACE_HELD_BAGS.has(bagUrl))
    ? { ok: true } : { ok: false, reason: "waking-floor: lightAFace" },
});

/**
 * THE VERIFIER OF A HOUSE WITH A FACE. The herm's working layer rests in the place's own floor document, so no face owns it: a face lit
 * here clears it at the place's grant (`placeHeldVerifier`). Every other bag answers from the presenter's own books and its own hive
 * (`hive-verifier`): a face that stands shut has no door, and no face answers for another.
 */
export function houseVerifier(ports: HouseVerifierPorts): CapabilityVerifier {
  const { ctx, auth, bindings, siblings, stands, settled } = ports;
  /** The seated face's key, or null where nobody sits: every lit face then answers as a face beside the seat does. */
  const wornKey = auth.atom ? bareId(auth.atom.key) : null;
  // The public place key holds no face's seat: an atom equal to it marks a torn mount.
  if (wornKey === bareId(auth.placeVerifyingKey)) throw new Error("[face-owner] face atom equals the public place key");
  const lit = (presenter: string): boolean => stands(bareId(presenter)), mounted = (presenter: string): boolean => bareId(presenter) === wornKey;
  const held = withKahuReach(
    placeHeldVerifier(hiveVerifier({ face: async (presenter) => {
      const key = bareId(presenter), sibling = siblings().get(key);
      if (key !== wornKey && !sibling) {
        // A face whose light refused answers that refusal by name; a face this house never lit has no door.
        const refused = ports.lightRefused?.(key);
        return { refused: refused !== undefined ? `face-light-refused: face ${key} refused its light (${refused})` : `hive-unreached: face ${key} stands shut on this island, so no hive answers for it` };
      }
      const index = key === wornKey ? auth.handleIndex : sibling!.handleIndex;
      const face = typeof index === "number" ? bindings.litFaceOf(ctx, index) : null;
      const brought = new Set((key === wornKey ? auth : sibling!).registerBags);
      // A WIKI'S WORKING LAYER the device or the place holds (the daemon wiki's, the herm's) follows no face's standing.
      const standsIn = (slug: string): boolean => slug !== DAEMON_WIKI_SLUG && !isPlaceWiki(slug);
      return {
        door: () => bindings.doorOf(key),
        catalog: async () => face ? (await bindings.catalogOfFace(ctx, face))?.doc() : null,
        owns: (bag) => brought.has(bag) || ports.owns(key, bag),
        // A SIBLING ANSWERS FOR THE LAYER IT STANDS IN: its writes run on its own lane, so none reaches the worn face's.
        ...(face ? { working: async (slug: string) => standsIn(slug) ? bindings.layerOfFace(ctx, face)(slug) : null } : {}),
        ...(key === wornKey ? { laid: (slug: string) => !standsIn(slug) || bindings.laid(slug) } : {}),
        // The realms this vessel folds stand under the worn face's name there, so their lists speak for no face beside it.
        realm: async (bag: string) => {
          const books = ctx.catalogUrl ? (await makeCatalogAccessor(ctx.repo, ctx.catalogUrl, null).handle()).doc() : null;
          return key === wornKey || typeof index === "number" && index === realmHandOf(books) ? realmBookHeld(books, bag) : null;
        },
      };
    } }), { lit }),
    ports.kahuReach,
    // THE HOUSEHOLD REALM (operator ruling 2026-12-03, work/edit-not-publish): every face this vessel lit from its own hearth,
    // the mounted one and each sibling, edits house canon; shape and the publish cut stay the Kahu's.
    { householdFace: lit },
  );
  return {
    ...held,
    // Fail closed, as the content fence does: a call that names no presenter takes no hand. A sibling edits as the household
    // realm and never borrows the mounted face's Kahu chair for a shape act.
    // EVERY ASK WAITS ON ITS PRESENTER'S LIGHT FIRST: a face still lighting reads lit or refused once its own queue ends.
    kahuReach: async (bagUrl, act, presenter) => {
      await settled?.(presenter);
      if (presenter === undefined) throw new VerbRefusal("kahu-reach", `kahu-reach: ${act} names no presenter, so it takes no face's hand into house canon`);
      if (!mounted(presenter) && !(editsCanon(act) && lit(presenter))) throw new VerbRefusal("kahu-reach", `kahu-reach: ${act} shapes house canon, which takes the mounted face's Kahu chair; a sibling face edits and holds none here`);
      return held.kahuReach!(bagUrl, act, presenter);
    },
    verify: async (args) => {
      await settled?.(args.presenter);
      if (args.access === "edit" && isHouseCanonBag(args.bagUrl) && !mounted(args.presenter) && !lit(args.presenter)) {
        return { ok: false, reason: "kahu-reach: house canon takes a face this vessel lit; a presenter it never lit holds none here" };
      }
      return held.verify(args);
    },
  };
}

type Asker = { readonly presenter?: string };
/** One lit face as its names are read. */
interface NamedFace { readonly handleIndex: number; readonly relation: string | null }
/** The pet names a house answers a caller with: the caller's own realm, and the faces beside it. */
export type FaceRealms = (faces: { readonly caller: NamedFace | null; readonly others: readonly NamedFace[] }) => FaceVisits & { readonly own: Readonly<Record<string, string>> };
/** The names one asker folds an address over. */
export interface FaceNames {
  /** Whether a word names a face of this house, lit or shut, off the label shelf as it reads now. No record and no answer carries the list. With no face worn nobody can tell, so any word may. */
  readonly ownFace: (word: string) => boolean;
  readonly faceRealms: (at: Asker) => Readonly<Record<string, string>>; readonly visits: (at: Asker) => FaceVisits;
}

/** Each wiki one lit face gathered into another, with the one it goes on as, off that face's own book. */
export type JoinedWikis = (handleIndex: number) => ReadonlyMap<string, string>;

/** The faces lit now, read at each call, since a face may light, shut or rename while the house stands. Null where the house reads no names. */
export function faceNamesOf(ports: Pick<LitHouse, "auth" | "siblings"> & { readonly callingFace: FaceBindings["callingFace"]; readonly faceRealms?: FaceRealms | undefined; readonly joined?: JoinedWikis | undefined }): FaceNames | null {
  const { auth, siblings, callingFace, faceRealms, joined } = ports;
  if (faceRealms === undefined) return null;
  /** Each lit face beside its private name, which stays in here: what a face signs by grows from it, one wiki at a time. */
  const litNow = (): { readonly face: NamedFace; readonly secret: string | undefined }[] =>
    [{ handleIndex: auth.handleIndex, faceRelation: auth.faceRelation, faceAddressSecret: auth.faceAddressSecret }, ...siblings().values()].flatMap(({ handleIndex, faceRelation, faceAddressSecret }) =>
      typeof handleIndex === "number" ? [{ face: { handleIndex, relation: faceRelation ?? null }, secret: faceAddressSecret }] : []);
  const read = (at: Asker) => {
    const lit = litNow().map(({ face }) => face), caller = callingFace(at)?.handleIndex ?? null;
    const me = caller === null ? null : lit.find((f) => f.handleIndex === caller) ?? null;
    return faceRealms({ caller: me, others: me === null ? [] : lit.filter((f) => f !== me) });
  };
  /**
   * AN ID READS BESIDE ITS OWN WIKI ALONE. One person may stand in two shared wikis as two faces; an id of the one that answered from
   * the other would tell whoever planted it there that both faces belong to one person.
   *
   * A GATHERED WIKI CARRIES PAGES SIGNED IN THE ONES IT CAME FROM. The face that asks knows its own there, through its own book's joins. An
   * id of any other face stays unread: that book says nothing of where another face signed.
   */
  const whoOf = (at: Asker) => (id: string, wiki: string): string | null => {
    const faces = litNow(), { own, self, lit } = read(at), mine = faces.find(({ face }) => face.handleIndex === self)?.secret;
    const signer = faces.find(({ secret }) => secret !== undefined && wiki !== "" && userIdOf(secret, wiki) === id)?.face.handleIndex
      ?? (mine !== undefined && typeof self === "number" && [...joined?.(self) ?? []].some(([from, on]) => on === wiki && userIdOf(mine, from) === id) ? self : undefined);
    if (signer === undefined) return null;
    return self === signer ? Object.keys(own)[0] ?? null : Object.entries(lit).find(([, ordinal]) => ordinal === signer)?.[0] ?? null;
  };
  const ownFace = (word: string): boolean => {
    const { own, self, lit, dark } = read({});
    return self === null || [...Object.keys(own), ...Object.keys(lit), ...dark].includes(word.trim());
  };
  return { ownFace, faceRealms: (at) => read(at).own, visits: (at) => { const { own: _own, ...visits } = read(at); return { ...visits, whoOf: whoOf(at) }; } };
}

export interface WikiGrantsPorts extends LitHouse {
  /** The verifier, read at each grant: the house may stand its grants ahead of it. */
  readonly verifier: () => CapabilityVerifier | null;
  /** A wiki's recipe record as the worn face reads it. */
  readonly recipeOf: (slug: string) => Promise<LarTiddlerRecord | null>;
  readonly names?: FaceNames | null;
  readonly realmLabels?: (() => NonNullable<WikiGrant["realmLabels"]>) | undefined;
}

export interface WikiGrants {
  /** The grant for one asker in one wiki; `hat` names the unseated face whose own wiki it opens. */
  readonly grantOf: (slug: string, ask: WikiGrantAsk, hat?: string) => Promise<WikiGrant>;
  /** The same over a ground already read. */
  readonly grantOn: (ground: WikiGround, ask: WikiGrantAsk, hat?: string) => Promise<WikiGrant>;
}

/**
 * WHAT ONE ASK MAY DO IN ONE WIKI (`wiki-grant`): what the house's own verifier answers the same asker, bag by bag, and nothing wider.
 * A named wiki's island lays the worn face's layers, so a sibling draws a grant in the herm alone. Its OWN wikis stand in islands of its
 * own (`hat`), and that hat alone draws the grant that opens one.
 */
export function wikiGrants(ports: WikiGrantsPorts): WikiGrants {
  const { ctx, auth, bindings, siblings, stands, settled } = ports;
  /** A face's daemon wiki lays that face's own canon, by its relation. */
  const daemonGround = (relation: string | null | undefined): WikiGround =>
    groundOfRecipe({ wikiSlug: DAEMON_WIKI_SLUG, ...(relation ? { canonBag: daemonFaceCanonBag(relation) } : {}) });
  const unreached = (ask: WikiGrantAsk, why: string): VerbRefusal => new VerbRefusal("wiki-unreached", `wiki-unreached: ${ask.invocation.action}: ${why}, so no grant opens it`);
  const grantOf: WikiGrants["grantOf"] = async (slug, ask, hat) => {
    if (hat !== undefined && slug !== DAEMON_WIKI_SLUG) {
      const lit = bindings.litByKeyId(hat), held = typeof lit?.handleIndex === "number" ? await bindings.recipeAtFace(ctx, lit.handleIndex, slug) : null;
      if (held === null) throw unreached(ask, `that face reads no wiki named "${slug}"`);
      return grantOn(groundOfRecipe(recipeFromRecord(held, slug)), ask, hat);
    }
    // EVERY FACE'S DAEMON WIKI STANDS BY ITS OWN GROUND, the worn face's among them, and no catalog names one.
    if (slug === DAEMON_WIKI_SLUG) return grantOn(daemonGround(hat === undefined ? auth.faceRelation : bindings.litByKeyId(hat)?.faceRelation), ask, hat);
    const record = await ports.recipeOf(slug);
    if (record === null) throw unreached(ask, `no recipe names the wiki "${slug}"`);
    return grantOn(groundOfRecipe(recipeFromRecord(record, slug)), ask);
  };
  const grantOn: WikiGrants["grantOn"] = async (ground, ask, hat) => {
    const slug = ground.wiki;
    const asks = bareId(ask.presenter ?? ""), mounted = auth.atom ? bareId(auth.atom.key) : null;
    await settled?.(ask.presenter);
    const sibling = siblings().get(asks);
    if (hat !== undefined && (sibling === undefined || hearthName(asks) !== hat)) throw new VerbRefusal("face-not-open", `face-not-open: ${ask.invocation.action}: ${hatWikiId(hat, slug)} opens to that face alone, lit on this island; nothing ran`);
    // THE HERM STANDS UNDER EVERY FACE: any lit face reads and writes there by its own keys, as the worn one does. Every other wiki lays the
    // worn face's layers, so another face draws no grant there.
    const shared = sibling !== undefined && hat === undefined && isPlaceWiki(slug);
    if (sibling && hat === undefined && !shared) throw new VerbRefusal("face-lane-holds-its-own", `face-lane-holds-its-own: ${ask.invocation.action}: the wiki "${slug}" stands under the worn face, and another face asks; wear that face first`);
    const key = `0x${auth.placeVerifyingKey}`;
    const worn = hat !== undefined || shared ? sibling!.personaGroupId : mounted !== null && asks === mounted && auth.personaGroupId;
    const own = ports.names?.faceRealms(ask as Asker), labels = ports.realmLabels?.();
    return wikiGrantOf({
      ground, ...(hat === undefined ? {} : { hat }),
      // Beneath a worn face the place answers by its own key; with none the asker's own answers stand alone.
      place: { key, cap: worn ? makeCapVerify(ports.verifier() ?? undefined, key, ask.local === true) : ask.cap },
      ...(worn ? { face: {
        group: worn, under: ctx.repo ? repoReach(ctx.repo, asks) : null, locked: !stands(asks), presenter: ask.presenter!, cap: ask.cap,
        ...(ports.kahuReach ? { kahuReach: ports.kahuReach } : {}), ...(ask.worn ? { worn: ask.worn } : {}),
      } } : {}),
      ...(ask.asker ? { asker: ask.asker } : {}), ...(own ? { faceRealms: own } : {}), ...(labels ? { realmLabels: labels } : {}),
    });
  };
  return { grantOf, grantOn };
}
