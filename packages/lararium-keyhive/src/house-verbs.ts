/**
 * house-verbs — THE VERBS THAT WRITE A FACE'S CATALOG, ITS SHARES AND ITS CIRCLES, stood where the vessel's documents rest.
 *
 * One stand of this module serves a vessel: a face founds, lists and retires its wikis, composes their recipes, shares them and
 * keeps its circles here. It reads documents, catalogs and hives through `face-bindings`, and holds no engine.
 *
 * ONE STAND PER VESSEL. On a node the daemon island stands it on its own table. In a browser the vessel worker stands it.
 *
 * WHOEVER STANDS IT ADMITS EVERY ASK FIRST: this table checks nothing, so the fence, the hand codes and the verifier stand in front
 * (a node's daemon island, a browser's call road), and `callingFace` reads the face that asks off the presenter they settled.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/house-verbs
 */
import { idOfWord, sharesById, type MakerWords } from "./share-words.js";
import {
  VERB_SURFACE, joinCanonChains, makeAddBagReactor, makeBagCensusReactor, makeCabalRealmReactors, makeCatalogAccessor,
  makeInitWikiReactor, makePlace, turnPlace, type Place, makeListWikisReactor, makeRemoveBagReactor, makeRestampBagTierReactor, makeRetireWikiReactor, makeRotateRecipeReactor,
  makeShareListReactor, makeShareSetReactor, findOrThrow, readShareEntries, vesselStateOf,
  type IslandContext, type VerbContext, type VerbReactor, type VerbSpec, type VerbTable,
} from "@lararium/tw5";
import { DAEMON_WIKI_SLUG, hatWikiId, wikiBagUri, wikiSlotKindOf } from "@lararium/mesh/wiki-recipe";
import { WorkingLayerRefusal, requireWorkingLayerShareable } from "@lararium/mesh/working-layer";
import { handedWikiOf } from "@lararium/mesh/handed-wiki";
import { bagUri as meshBagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { householdShareEntries, opensToHouse, shareEntryKey, unseatedHousehold } from "@lararium/mesh/share-config";
import { spellsId } from "@lararium/mesh/place-book";
import { twinsSaid, type ListedWiki } from "@lararium/mesh/book-reader";
import { mutableLarRecord, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import type { FaceBook } from "./face-book.js";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { ownEntry } from "@lararium/mesh/stored-value";
import { faceWho } from "@lararium/mesh/face-who";
import { floorSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { holdsKahuReach, isHouseCanonBag, type KahuReachSource } from "@lararium/mesh/kahu-canon-reach";
import { mkDaemonWikiSeatsMoved, type IslandMsg_Manifest, type JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import { nameSlotDoc } from "@lararium/mesh/slot-notice";
import { realmStandingDocUrl } from "@lararium/mesh/realm-bag";
import type { CapTier } from "@lararium/mesh/cap-tier";
import type { AutomergeUrl, DocHandle } from "@lararium/mesh/automerge";
import { personaKelBoardDocUrl, whoBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { crossroadsNexus } from "@lararium/mesh/who-face";
import { bareId as bareKey } from "./bare-id.js";
import type { BindingContext, FaceBindings } from "./face-bindings.js";
import { LEAVE_WIKI_SPEC, endHandedWiki, guestHalfOf, makeLeaveWikiReactor, watchLeftWikis, type GuestWikiPorts } from "./guest-wiki.js";
import { makePeopleVerbs } from "./people-verbs.js";
import { landsUnderAHand } from "./layer-seats.js";
import { watchLateWords } from "./late-words.js";
import { stateLayerOf } from "./lease-frontier.js";
import { faceHand } from "./face-hand.js";
import { hearsGuests, openGuestBook } from "./guest-book.js";
import { applyShares, madeItsOwn, mintedWiki, wasHanded, type GuestBook } from "./share-apply.js";
import { landSharedLayer, type SharedLayerGuest } from "./share-layer.js";
import { bareId } from "./bare-id.js";
import { readLandedShares, restLandedShare, sharesToEnd } from "./landed-shares.js";
import { seatGrantee, unseatGrantee, type SharedSeat } from "./share-seat.js";
import type { SlotNoticeDoor } from "./slot-announcer.js";
import { wikiShellPorts, type ShellLayerKind } from "./wiki-shell-ports.js";

// A FACELESS FLOOR NAMES THE LIFT — the one refusal every face-scoped verb hands back.
//
// The floor is a state a vessel LIFTS out of, so a refusal there carries the act that lifts it
// (the law `holdings-witness` keeps for its own corrections: a refusal says what would change the
// answer). The closure reaches for no face, so standing it costs the boot nothing.
// The refusal is the house's named `VerbRefusal` (reason `waking-floor`), so a caller routes on the
// reason and never on the prose.
export const lightAFace = (verb: string): VerbReactor => async () => {
  throw new VerbRefusal("waking-floor",
    `[daemon] ${verb}: this vessel stands at the WAKING FLOOR and holds no face — ` +
    "stop the vessel and lift the place with `lares found hearth=true name='<label>'`, then stand the vessel again.",
  );
};

/** Each verb this module answers, with what it tells the surfaces; one that declares nothing projects nowhere. */
const SPECS = {
  "init-wiki": undefined,
  "place-make": undefined,
  "place-turn": undefined,
  "retire-wiki": { summary: "Retire a wiki shell the worn face minted (its catalog entries) so the slug mints again under another face; the canon bag and its files stay. A person's hand alone; refuses a face that does not own it, a shell another face reaches, and a shell that holds records unless forced with the count.", surfaces: [VERB_SURFACE.cli] },
  "leave-wiki": LEAVE_WIKI_SPEC,
  "list-wikis": undefined,
  "wiki-survey": { summary: "Read the wiki catalog, the live wikis under the hold budget and the grains the vessel holds, as one answer. Read-only.", surfaces: [VERB_SURFACE.cli] },
  "add-bag": undefined,
  "remove-bag": undefined,
  "bag-census": { summary: "Rank the records whose history one bag's document holds, by the load bytes a boot pays for them: per title the changes, ops, body versions, history characters and last writer. Read-only.", surfaces: [VERB_SURFACE.cli] },
  "rotate-recipe": undefined,
  "restamp-bag-tier": undefined,
  "share-set": { summary: "Write or remove one share entry ($:/config/lares/share/<owner>/<slug>): who reads and writes a bag, by face key.", surfaces: [VERB_SURFACE.cli] },
  "share-list": { summary: "List the share entries the vessel's fixed-title state holds; a slug asks whether the worn face made it.", surfaces: [VERB_SURFACE.cli] },
  "share-apply": { summary: "Land the share config: lift each shared bag's entry into each lit grantee's catalog half and seat that face on the bag at its owner's hive; a shut face's grant waits behind an opaque flag.", surfaces: [VERB_SURFACE.cli] },
  "circle-add": undefined,
  "circle-remove": undefined,
  "circle-list": undefined,
  "realm-feed": undefined,
  "realm-clock": undefined,
} satisfies Record<string, VerbSpec | undefined>;
export type HouseVerb = keyof typeof SPECS;
export const HOUSE_VERBS: Readonly<Record<HouseVerb, VerbSpec | undefined>> = SPECS;

type DaemonAuth = NonNullable<IslandMsg_Manifest["daemonAuth"]>;

/** The id a wiki of that face stands under on this vessel: the seated face's reads its slug, a face's beside it its own hat. */
export const wikiIdAt = (auth: DaemonAuth, asker: DaemonAuth | JoinedFaceAuth | null, slug: string): string =>
  asker?.atom && asker !== auth ? hatWikiId(hearthName(asker.atom.key), slug) : slug;

/** What the island that holds the engines does once a verb of the house answered. */
export type AnsweredHouse = (verb: HouseVerb, answer: Readonly<Record<string, unknown>>, context: VerbContext) => Promise<void>;

/** Did this answer move a seat a named wiki's engine stands on? A listing, and an ask that met its wish already standing, moved none. */
export const movesASeat = (verb: string, answer: Readonly<Record<string, unknown>>): boolean => verb === "share-apply"
  || (verb === "leave-wiki" && (answer["status"] === "left" || answer["status"] === "back")) || (verb === "retire-wiki" && answer["status"] === "retired");

/** What the verbs ask of the place that stands them. */
export interface HouseVerbPorts {
  readonly ctx: BindingContext;
  readonly auth: DaemonAuth;
  readonly bindings: FaceBindings;
  /** Every face lit beside the worn one, by bare atom key. */
  readonly siblings: () => ReadonlyMap<string, JoinedFaceAuth>;
  /** Whether the face of that bare key stands lit here. */
  readonly stands: (key: string) => boolean;
  /** Settles once every composed face's light ended here. */
  readonly facesSettled: () => Promise<void>;
  /** The Kahu predicate's facts, or none where this place reads no cabal board. */
  readonly kahuReach?: KahuReachSource | undefined;
  readonly slotNotices?: SlotNoticeDoor | undefined;
  readonly bagTier?: ((bagUrl: string) => CapTier | null) | undefined;
  /** Say what moved: a wiki founded, a recipe a live wiki must hear of, a bag gone cold. */
  readonly post: IslandContext["post"];
  /** A wiki's shell left its face. */
  readonly left: (wikiId: string) => void;
  /** Ask another verb of the house for the same caller. */
  readonly asks: (context: VerbContext) => (verb: string, args?: Record<string, unknown>) => Promise<Record<string, unknown>>;
  /** Hear each verb that answered, where an engine stands beside this module. */
  readonly answered?: AnsweredHouse;
  /** What ends with this stand. */
  readonly onStop: (stop: () => void) => void;
}

/** What the place tells of each face as it lights and as it leaves. */
export interface HouseFaces { readonly faceLit: (who: JoinedFaceAuth) => void; readonly faceLeft: (key: string) => void }

/** Register every verb of `HOUSE_VERBS`, and stand the watches that keep a face's catalog true. */
export function standHouseVerbs(registry: VerbTable, ports: HouseVerbPorts): HouseFaces {
  const { ctx, auth, bindings, slotNotices } = ports;
  const { callingFace, canonHomeAt, wornCanonHome, meetingOf, litFaceOf, doorOf, ownLayerUrl, restsWith, catalogOfFace, floorOf, slotDocsOf, ownSlotsOf, seatWatchOf } = bindings;
  const register = (verb: HouseVerb, run: VerbReactor): void => {
    registry.register(verb, async (args, vctx) => {
      const answer = await run(args, vctx);
      await ports.answered?.(verb, answer, vctx);
      return answer;
    }, HOUSE_VERBS[verb]);
  };
  /** THE FACE THAT ASKS, never the worn one in its place: a key that names no face lit here refuses. A label of the vessel's own reads as the seat. */
  const askerOf = (vctx: VerbContext): DaemonAuth | JoinedFaceAuth => {
    const lit = callingFace(vctx), key = bareKey(vctx.presenter ?? "");
    if (lit === null && /^[0-9a-f]{64}$/.test(key) && key !== bareKey(auth.placeVerifyingKey)) throw shut(vctx);
    return lit ?? auth;
  };
  const shut = (vctx: VerbContext): VerbRefusal => new VerbRefusal("face-not-open", `face-not-open: ${vctx.invocation.action}: the face that asks stands shut here; nothing ran.`);
  /** An act that needs a face runs for the one that asks; an ask that names none meets `atFloor`. */
  const forAFace = (verb: HouseVerb, run: VerbReactor, atFloor: VerbReactor = lightAFace(verb)): VerbReactor =>
    async (args, vctx) => (askerOf(vctx).atom ? run : atFloor)(args, vctx);
  /** What keeps one lit face's catalog true, from its light until it leaves. */
  const tended = new Map<string, Array<() => void>>();
  ports.onStop(() => { for (const key of [...tended.keys()]) faceLeft(key); });
  const faceLeft = (key: string): void => { const stops = tended.get(key) ?? []; tended.delete(key); for (const stop of stops) stop(); };
  let tendsFace: (who: DaemonAuth | JoinedFaceAuth, keeps: (stop: () => void) => void) => void = () => {};

  if (ctx.floorUrl) {
    // The registry a face's planes answer to: the persona, circles, identities, sessions and intents planes share one tag and one home.
    // A FACE'S OWN NAMES ANSWER NO VERB. The private pet-name and the declared Handle ride the persona plane, and
    // the vessel's main thread writes them there from its custody door, only onto a plane whose rest seals (the
    // node package's `sealed-acts`, entries `selves.read` and `selves.carry`). A verb's outcome rests in the daemon's document in the clear and the
    // digest of its arguments rests in a receipt, so no table registers a verb that takes or answers a
    // pet-name or a declared Handle.
    // WHO I FOLLOW rests in the names book of the face that asks (`people-verbs`): the seated one, or one lit beside it.
    const standing = (url: AutomergeUrl): LarDoc | null => { const query = ctx.repo.findWithProgress<LarDoc>(url).peek(); return query.state === "ready" ? query.handle.doc() ?? null : null; };
    const people = makePeopleVerbs({
      bookOf: (vctx) => {
        const asker = askerOf(vctx);
        return asker === auth ? wornCanonHome(ctx).book ?? null : canonHomeAt(ctx, (asker as JoinedFaceAuth).atom.key, () => (asker as JoinedFaceAuth).faceAddressSecret).book;
      },
      boards: async () => {
        const catalog = ctx.catalogUrl ? standing(ctx.catalogUrl as AutomergeUrl) : null, nexus = ctx.nexus ?? (catalog && crossroadsNexus(catalog));
        return nexus ? [standing(whoBoardDocUrl(nexus)), standing(personaKelBoardDocUrl(nexus))] : [];
      },
    });
    register("circle-add", forAFace("circle-add", people["circle-add"]));
    register("circle-remove", forAFace("circle-remove", people["circle-remove"]));
    register("circle-list", forAFace("circle-list", people["circle-list"]));
    // The CABAL-REALM verbs over the vessel's fixed-title state, where the per-writer lease slots rest. `realm-feed` rolls the
    // presenter's own leaf slot, its writer bound through the face→leaf bond — the offering a realm lives by; `realm-clock` reads every slot back and reports
    // who feeds and how deep, VERDICT-FREE (what spread counts as capture stays the operator's
    // calibration, and mechanizing it here would recreate the root a realm exists without).
    // The slots rest in the vessel's fixed-title state — the state store of whoever stands this module holds it.
    const resolveDaemonStore = async () => {
      const store = stateLayerOf(ctx.vesselState);
      if (!store) throw new Error("cabal-realm-verb: secret-home-unavailable — the vessel opened no secret home, so this place holds no lease slots");
      return store;
    };
    const realmReactors = makeCabalRealmReactors({ resolveStore: resolveDaemonStore });
    register("realm-feed",  realmReactors.feed);
    register("realm-clock", realmReactors.clock);
  }

  // THE SURVEY `lar:///engine.layer.reads` draws where a call names no wiki: the catalog, the live wikis and the grains.
  register("wiki-survey", async (_args, vctx) => {
    const ask = ports.asks(vctx); // one after the other: the house answers one ask of a call at a time
    return { catalog: await ask("list-wikis"), activation: await ask("wiki-active"), residency: { scope: "vessel", ...await ask("residency") } };
  });

  const litAt = (face: number): DaemonAuth | JoinedFaceAuth | undefined =>
    auth.handleIndex === face ? auth : [...ports.siblings().values()].find((lit) => lit.handleIndex === face);
  /** One lit face as a guest of the wikis others shared with it (`guest-wiki`): its own catalog half, its own layers, its own canon home. */
  const guestAt = (who: DaemonAuth | JoinedFaceAuth, half: GuestWikiPorts["half"]): GuestWikiPorts => {
    const secret = who.faceAddressSecret, key = who.atom!.key;
    return {
      half, ...canonHomeAt(ctx, key, () => secret), moved: (slug) => { ports.left(wikiIdAt(auth, who, slug)); },
      layer: async (slug, kind) => {
        if (!secret) throw new WorkingLayerRefusal("face-name-absent", `this island holds no private name for that face, so its layer of "${slug}" has no address`);
        const url = ownLayerUrl(secret, slug, kind);
        return await restsWith(key)(url) ? await findOrThrow(ctx.repo, url, "a guest's own layer of a shared wiki") as DocHandle<LarDoc> : null;
      },
    };
  };

  // Every other daemon verb reaches USER registry data in the catalog plane (wiki oracles,
  // recipes) via the accessor over ctx.repo/ctx.catalogUrl — access≠load. The daemon
  // recipe NEVER loads the catalog registry as tiddlers. All ride the verify-then-delegate gate.
  const catalogUrl = ctx.catalogUrl;
  if (catalogUrl) {
    const catalog = makeCatalogAccessor(ctx.repo, catalogUrl, ctx.faceCatalogUrl);
    // The oracle accessor supplies default system recipes; the catalog supplies their document pointers.
    const sysPlane = ctx.floorUrl ? makeCatalogAccessor(ctx.repo, ctx.floorUrl) : undefined;
    // A system wiki's LIVE canon doc rests in the Kahu realm: named only to a hand the cabal's predicate admits.
    const systemCanonUrl = async (bagUri: string): Promise<string | null> =>
      (await holdsKahuReach(ports.kahuReach)) ? realmStandingDocUrl((await catalog.handle()).doc(), bagUri) : null;
    const wikiMintOpts = {
      composite:   ctx.composite,
      systemCanonUrl,
      repo:        ctx.repo,
      catalog,
      ...(sysPlane ? { floor: sysPlane } : {}),
      rootDir:     "",
    };
    // The wiki-minting and composing verbs write under the face's reach, so a floor refuses them by
    // naming the lift, as it does the ACTION verbs.
    // THE GATE NAMES THE FLOOR KEY (the-veil-ladder#/the-base-model): a face seated passes; with no face, the vessel whose
    // floor's rest key stands mints and composes as the VEIL, and its writes seal under that key. A locked floor
    // (`vessel-locked`) and a herm (`floor-unkeyed`) cannot seal, so each still refuses by naming the lift. The gate
    // fails closed: a grant that names no floor key refuses.
    const veilStands = async (): Promise<boolean> => floorOf(ctx).refusal() === null;
    const underFace = (verb: HouseVerb, reactor: VerbReactor, atFloor: VerbReactor = reactor): VerbReactor =>
      forAFace(verb, reactor, async (args, vctx) => ((await veilStands()) ? atFloor : lightAFace(verb))(args, vctx));
    // The veil's own mint: the place asks, the entry carries the veil's mark and the canon document
    // files as the vessel's own in the same act (announced `floor`, then named by the floor registry).
    const veilMintOpts = {
      ...wikiMintOpts,
      veilFloor: {
        mintedBy: auth.placeVerifyingKey,
        nameCanon: async (slug: string, documentId: string, url: string) => {
          if (slotNotices) nameSlotDoc(slotNotices, wikiBagUri(slug), documentId, { floor: true });
          await floorOf(ctx).put(floorSlotTitle(slug, "canon"), { text: url, "minted-by": auth.placeVerifyingKey }, "wiki-init:floor");
        },
      },
    };
    /** The face lit beside the seat that asks, with its own catalog; null where the seated face asks. */
    const besideTheSeat = (vctx: VerbContext): { readonly lit: JoinedFaceAuth; readonly catalog: ReturnType<typeof makeCatalogAccessor> } | null => {
      const asker = askerOf(vctx);
      if (asker === auth) return null;
      const lit = asker as JoinedFaceAuth;
      // A face that stands shut here refuses, so none of its words fall to the seat's catalog.
      if (typeof lit.handleIndex !== "number" || !ports.stands(bareKey(lit.atom.key))) throw shut(vctx);
      return { lit, catalog: makeCatalogAccessor(ctx.repo, catalogUrl, litFaceOf(ctx, lit.handleIndex).catalogUrl) };
    };
    // A FACE BESIDE THE SEAT FOUNDS IN ITS OWN CATALOG, over its own layers and its own home, and the seat stays. A face's canon document
    // begins in the face's own home, as its layers do: the place's home crosses to no other device of the face.
    const mintOptsOf = (beside: ReturnType<typeof besideTheSeat>) => ({ ...wikiMintOpts, ...(beside === null ? wornCanonHome(ctx) : { catalog: beside.catalog, ...canonHomeAt(ctx, beside.lit.atom.key, () => beside.lit.faceAddressSecret) }) });
    const beginWiki: VerbReactor = async (args, vctx) => {
      const beside = besideTheSeat(vctx);
      const made = await makeInitWikiReactor(mintOptsOf(beside))(args, vctx) as { slug?: unknown; status?: unknown; houseCanon?: unknown; standsIn?: readonly string[] };
      // A wiki takes one founder, so the vessel hears which face founded it; the house's canon wikis belong to every face alike.
      if (typeof made.slug === "string" && made.houseCanon !== true && (made.status === "minted" || made.status === "completed")) {
        const id = wikiIdAt(auth, beside?.lit ?? auth, made.slug), word = typeof args["slug"] === "string" && args["slug"] !== made.slug ? { [id]: args["slug"] } : {};
        ports.post(mkDaemonWikiSeatsMoved([], [], [id], word, made.standsIn?.length === 1 ? { [id]: made.standsIn[0]! } : {}));
      }
      return made;
    };
    register("init-wiki", underFace("init-wiki", beginWiki, makeInitWikiReactor(veilMintOpts)));
    // A WHOLE PLACE GETS MADE, MOVED AND RENAMED BY ITS ADDRESS (`place-acts`), in the asking face's own book of names.
    const placeBook = (vctx: VerbContext): FaceBook => {
      const { book } = mintOptsOf(besideTheSeat(vctx));
      if (!book) throw new VerbRefusal("names-unopened", "names-unopened: this face's book of names has not opened here, so no place gets made or moved.");
      return book as FaceBook;
    };
    const placeIn = (args: Record<string, unknown>, name: string): Place => {
      const at = args[name] as Partial<Place> | undefined;
      if (typeof at?.realm !== "string" || typeof at.wiki !== "string") throw new VerbRefusal("place-unsaid", "place-unsaid: name the place by its address, as in put title=garden:lar:/// create=true.");
      return { realm: at.realm, wiki: at.wiki, id: typeof at.id === "string" ? at.id : null, ...(Array.isArray(at.beside) ? { beside: at.beside.map(String) } : {}) };
    };
    /** The same book, which takes a first word for a wiki the asking face's own catalog says somebody handed it. */
    const namesHanded = (vctx: VerbContext): FaceBook => {
      const book = placeBook(vctx), { catalog: asked } = mintOptsOf(besideTheSeat(vctx));
      const handed = async (id: string): Promise<boolean> => { for (const title of [recipeUri("catalog", id), meshBagUri(id)]) if (handedWikiOf(id, await asked.recordOf(title)) !== null) return true; return false; };
      return { ...book, turn: async (id, to) => book.turn(id, to, await handed(id) ? "wiki" : undefined) };
    };
    register("place-make", underFace("place-make", async (args, vctx) => makePlace(placeBook(vctx), placeIn(args, "place"), async (ask) => await beginWiki(ask, vctx) as Record<string, unknown>), lightAFace("place-make")));
    register("place-turn", underFace("place-turn", async (args, vctx) => turnPlace(namesHanded(vctx), placeIn(args, "place"), placeIn(args, "onto")), lightAFace("place-turn")));
    /** The face that asks, with its own catalog: the seated one, or one lit beside it. */
    const askingFace = (vctx: VerbContext) => {
      const beside = besideTheSeat(vctx);
      return { catalog: beside?.catalog ?? catalog, group: (beside?.lit ?? auth).personaGroupId!, key: (beside?.lit ?? auth).atom!.key,
        relation: beside ? beside.lit.faceRelation : auth.faceRelation, secret: beside ? beside.lit.faceAddressSecret : auth.faceAddressSecret,
        islandOf: (slug: string) => wikiIdAt(auth, beside?.lit ?? auth, slug) };
    };
    // A FACE'S OWN LAYER, never one another face shared: its computed address, only where its home here keeps it.
    const ownLayerAt = async (secret: string | undefined, key: string, slug: string, kind: ShellLayerKind): Promise<string | null> => {
      if (!secret) throw new WorkingLayerRefusal("face-name-absent", `this island holds no private name for that face, so its layer of "${slug}" has no address`);
      const url = ownLayerUrl(secret, slug, kind);
      return await restsWith(key)(url) ? url : null;
    };
    const openShellLayer = async (url: string) => await findOrThrow(ctx.repo, url, "a layer of a wiki its face retires") as DocHandle<LarDoc>;
    // THE OWNER'S UNMINT (`lares wiki retire`): a hand act on the asking face's own shell, never the AI seat. It needs a face, since the
    // veil floor mints no shell a face could own.
    register("retire-wiki", forAFace("retire-wiki", async (args, vctx) => {
      const face = askingFace(vctx);
      return makeRetireWikiReactor({
        catalog: face.catalog,
        shell: wikiShellPorts({
          face: face.group,
          hive: () => doorOf(face.key),
          ownLayer: (slug, kind) => ownLayerAt(face.secret, face.key, slug, kind),
          open: openShellLayer,
          shares: async (slug) => (await readShareEntries(vesselStateOf(ctx))).filter((r) => r.slug === slug && (!r.owner || !face.relation || r.owner === face.relation)).map((r) => `${r.kind}:${r.slug}`),
          released: async (slug) => { ports.left(face.islandOf(slug)); },
        }),
      })(args, vctx);
    }));
    // A GUEST LEAVES A SHARED WIKI (`guest-wiki`), and a word that came late to an ended share stands its wiki again.
    register("leave-wiki", forAFace("leave-wiki", async (args, vctx) => makeLeaveWikiReactor(guestAt(besideTheSeat(vctx)?.lit ?? auth, guestHalfOf(askingFace(vctx).catalog)))(args, vctx)));
    // EACH LIT FACE'S CATALOG STAYS TRUE: a page another device wrote beside a retire stands its wiki again (`late-words`), a word that
    // came late to an ended share stands that wiki, and a meeting with the face's other device joins what both made (`wiki-meeting`).
    tendsFace = (who, keeps) => {
      const own = who === auth ? catalog : makeCatalogAccessor(ctx.repo, catalogUrl, litFaceOf(ctx, who.handleIndex!).catalogUrl), key = who.atom!.key;
      void own.handle().then(async (handle) => {
        const late = watchLateWords({
          catalog: handle,
          layer: async (slug) => { const url = await ownLayerAt(who.faceAddressSecret, key, slug, "working"); return url ? openShellLayer(url) : null; },
          fault: (slug, error) => { console.warn(`[late-words] the retired wiki "${slug}" waits: ${String(error)}`); },
        });
        keeps(late.stop);
        const left = watchLeftWikis(guestAt(who, guestHalfOf(own)), handle, (slug, error) => { console.warn(`[guest-wiki] "${slug}" waits: ${String(error)}`); });
        keeps(left.stop);
        const meeting = await meetingOf(ctx, who, handle, meetingWaits).catch((error: unknown) => { meetingWaits(error); return null; });
        if (meeting) keeps(meeting);
        await Promise.all([late.read(), left.read()]);
      }).catch((error: unknown) => { console.warn(`[catalog] ${faceWho(who.handleIndex ?? 0)}'s catalog opened for no watch: ${String(error)}`); });
    };
    const meetingWaits = (error: unknown): void => { console.warn(`[wikis] a wiki two devices made waits to go on as one: ${String(error)}`); };
    const listsWikis = makeListWikisReactor(catalog, sysPlane, systemCanonUrl);
    register("list-wikis", async (args, vctx) => {
      const beside = besideTheSeat(vctx);
      const listed = await (beside === null ? listsWikis : makeListWikisReactor(beside.catalog, sysPlane, systemCanonUrl))(args, vctx) as { wikis: ReadonlyArray<ListedWiki & { readonly handed?: boolean }> };
      // `called`: what the face's own book of names calls a wiki that runs under an id. `realms`: every realm it knows, and `standsIn` the ones a wiki stands in.
      const book = (beside === null ? wornCanonHome(ctx) : canonHomeAt(ctx, beside.lit.atom.key, () => beside.lit.faceAddressSecret)).book;
      const words = await book?.words().catch(() => null) ?? new Map<string, string>();
      const realms = await book?.realms().catch(() => null) ?? new Map<string, string>(), standing = await book?.standing().catch(() => null) ?? new Map<string, readonly string[]>();
      const standsIn = (slug: string): readonly string[] => (realms.has(slug) ? [slug] : standing.get(slug) ?? []).map((id) => realms.get(id) ?? id);
      // `open`: a wiki of this face's own, standing in a realm, that the household default still opens to every face here.
      const lines = await readShareEntries(vesselStateOf(ctx)).catch(() => null), maker = (beside?.lit ?? auth).faceRelation;
      const open = (slug: string): { readonly open?: true } => lines !== null && standsIn(slug).length > 0 && opensToHouse(lines, { slug, called: words.get(slug)! }, maker) ? { open: true } : {};
      return { ...listed, ...(book ? { realms: [...realms].map(([id, word]) => ({ id, word })) } : {}), wikis: twinsSaid(listed.wikis.map((wiki) => words.has(wiki.slug) ? { ...wiki, called: words.get(wiki.slug)!, standsIn: standsIn(wiki.slug), ...(wiki.handed === true ? {} : open(wiki.slug)) } : wiki)) };
    });
    // Recipe composition — write the catalog recipe. NO
    // live-layer mount/unmount: the recipe syncs, islands reconcile their own stacks.
    const catalogFor = (vctx: VerbContext) => besideTheSeat(vctx)?.catalog ?? catalog;
    register("add-bag",       underFace("add-bag", async (args, vctx) => makeAddBagReactor({ catalog: catalogFor(vctx), ...(sysPlane ? { floor: sysPlane } : {}), post: ports.post })(args, vctx)));
    register("remove-bag",    underFace("remove-bag", async (args, vctx) => makeRemoveBagReactor({ catalog: catalogFor(vctx), ...(sysPlane ? { floor: sysPlane } : {}), post: ports.post })(args, vctx)));
    // Catalog-writing residency verbs — mint/oracle via accessor + repo, command
    // residency via post. No live-layer swap (oracle/recipe sync; islands reconcile).
    // A daemon layer stands at the address the asking face's private name computes.
    const slotUrlOf = (vctx: VerbContext) => async (bagUrl: string): Promise<string | null> => {
      const kind = wikiSlotKindOf(DAEMON_WIKI_SLUG, bagUrl);
      const beside = besideTheSeat(vctx)?.lit;
      return kind === null || kind === "temp" ? null : (await (beside ? ownSlotsOf(ctx, beside.atom.key) : slotDocsOf(ctx)).slotDoc(DAEMON_WIKI_SLUG, kind, { mint: false }))?.url ?? null;
    };
    // THE CENSUS: which records hold the bag's history, ranked by the load they cost. Read-only; it
    // resolves a daemon layer at its face's computed address and every other bag through the catalog.
    register("bag-census", async (args, vctx) => makeBagCensusReactor({ repo: ctx.repo, catalog: catalogFor(vctx), slotUrl: slotUrlOf(vctx) })(args, vctx));
    // Where no home of a face stands, a wiki's canon chains join by themselves (`joinCanonChains`), now and at every catalog change.
    if (!auth.atom) void catalog.handle().then((handle) => {
      const join = (): void => { void joinCanonChains(handle).catch((error: unknown) => { console.warn(`[canon] a wiki's canon chain waits: ${String(error)}`); }); };
      handle.on("change", join);
      ports.onStop(() => { handle.off("change", join); });
      join();
    }).catch((error: unknown) => { console.warn(`[canon] the catalog opened for no canon chain: ${String(error)}`); });
    register("rotate-recipe", async (args, vctx) => { const { catalog: own, canonHome, book } = mintOptsOf(besideTheSeat(vctx)) as ReturnType<typeof mintOptsOf> & ReturnType<typeof wornCanonHome>; return makeRotateRecipeReactor({ repo: ctx.repo, catalog: own, post: ports.post, ...(canonHome ? { canonHome } : {}), ...(book ? { book } : {}) })(args, vctx); });
    // The declare act (`lares bag declare tier=`) writes meta.mem alone; this verb re-stamps the standing catalog entry at once,
    // so a bag re-declared public -> private leaves the floor catalog without waiting for the next registration.
    // No tier reader standing reads every bag as undeclared, so a re-stamp fails toward the face, never toward F.
    register("restamp-bag-tier", async (args, vctx) => makeRestampBagTierReactor({ catalog: catalogFor(vctx), bagTier: ports.bagTier ?? (() => null) })(args, vctx));
  }
  // THE SHARE CONFIG (sealed-store#/the-share-config): its entries rest in the vessel's fixed-title state, which no face reads;
  // the operator's CLI door writes them (and the file beside them), and no agent surface reaches them.
  register("share-set", makeShareSetReactor({ state: () => vesselStateOf(ctx) }));
  const listShares = makeShareListReactor({ state: () => vesselStateOf(ctx) });
  register("share-list", async (args, context) => {
    // `slug` asks one more thing: whether the asking face made a bag or wiki of that word itself, so a share line names the right owner.
    const slug = typeof args["slug"] === "string" ? args["slug"].trim() : "", asker = askerOf(context), key = asker.faceRelation;
    const half = slug !== "" && key && typeof asker.handleIndex === "number" && !isHouseCanonBag(meshBagUri(slug)) ? (await catalogOfFace(ctx, litFaceOf(ctx, asker.handleIndex)))?.doc() ?? null : null;
    // The word means what the asking face's own book says; a bag, and a word that book gives to no wiki or to two, reads as typed.
    const own = half && typeof asker.handleIndex === "number" ? litFaceOf(ctx, asker.handleIndex) : null;
    const runs = own?.secret ? idOfWord(await canonHomeAt(ctx, own.key, () => own.secret).book.words(), slug) ?? slug : slug;
    return { ...await listShares(args, context) as object, ...(half && (madeItsOwn(half, runs) || mintedWiki(half, runs)) ? { maker: key } : {}) };
  });
  // SHARING BY A SEAT, NEVER A COPY: the owner face's hive seats the grantee face's circle on the bag's document, both lit in
  // this island, and the grantee's hive hears of it. An owner or grantee that stands shut refuses by name, and the vessel keeps
  // the grant owed behind an opaque flag until both stand lit.
  const seatOf = async (g: { readonly bag: string; readonly owner: number; readonly grantee: number }): Promise<SharedSeat> => {
    await ports.facesSettled();
    let own: ReturnType<typeof litFaceOf>, to: ReturnType<typeof litFaceOf>;
    try { own = litFaceOf(ctx, g.owner); to = litFaceOf(ctx, g.grantee); }
    catch { throw new VerbRefusal("share-face-shut", "share-face-shut: a face of this grant stands shut here"); }
    const named = ownEntry((await catalogOfFace(ctx, own))?.doc()?.tiddlers, g.bag);
    // ONLY THE OWNER GIVES OR ENDS A SEAT: its own catalog names the bag as its own, and its hive holds the pen on every lock.
    if (named && wasHanded(named as never)) throw new VerbRefusal("not-the-owner", `not-the-owner: ${faceWho(g.owner)} holds ${g.bag} by a share, and only the bag's owner gives or ends a seat on it; nothing moved`);
    const url = tiddlerText(named);
    if (!url) throw new VerbRefusal("share-bag-unnamed", `share-bag-unnamed: the catalog of ${faceWho(g.owner)} names no document for ${g.bag}, so no seat could land on it; nothing moved`);
    return { url, owner: { circle: own.group, door: await doorOf(own.key) }, grantee: { circle: to.group, door: await doorOf(to.key) } };
  };
  // The worn face's home learns its handed-over locks as its catalog opens (`catalogOfFace`), whoever asks for it next.
  if (auth.atom && typeof auth.handleIndex === "number" && ctx.faceCatalogUrl) void catalogOfFace(ctx, litFaceOf(ctx, auth.handleIndex)).catch((e: unknown) => console.warn(`[handed-bags] the worn face's catalog stays shut: ${e instanceof Error ? e.message : String(e)}`));
  // The operator's hand names each face's handle index, key and pet-name; the island adds what it holds lit, and a lit face's
  // own proved log names its key: each lit face's group and its own catalog half (the worn face's, and each sibling's by its own secret).
  // WHAT A FACE SAID OF ITS GUESTS, for each lit face (`guest-book`).
  const guestsOf = async (handleIndex: number): Promise<GuestBook | null> => {
    const own = litFaceOf(ctx, handleIndex), lit = auth.handleIndex === handleIndex ? auth : ports.siblings().get(bareKey(own.key)), fleetRoot = lit?.signerDid;
    if (!fleetRoot) return null;
    const door = await doorOf(own.key);
    return openGuestBook({ repo: ctx.repo, group: own.group, device: own.key, fleetRoot, door, sign: faceHand(own.key, () => doorOf(own.key)).sign, state: vesselStateOf(ctx) });
  };
  // A WORD FROM ANOTHER DEVICE LANDS AS IT ARRIVES: the last landing runs once more, with no hand behind it and no line of its own.
  let lastLanding: (() => Promise<unknown>) | null = null, hearing: Promise<unknown> = Promise.resolve(), stopped = false;
  const hearers = new Map<string, Promise<() => void>>();
  ports.onStop(() => { stopped = true; lastLanding = null; for (const leaving of hearers.values()) void leaving.then((leave) => leave(), () => {}); });
  const landsAgain = (): void => {
    hearing = hearing.then(async () => { if (!stopped) await lastLanding?.(); }).catch((error: unknown) => { console.warn(`[share-apply] a word about a guest waits for the next landing: ${error instanceof Error ? error.message : String(error)}`); });
  };
  const landShares: VerbReactor = async (args, context) => {
    // THE LANDING COUNTS ITS LIT FACES ONCE EVERY LIGHT ENDS: a wear replays it while the siblings still wake, and a face
    // counted before its light takes no seat.
    await ports.facesSettled();
    const named = Array.isArray(args["faces"]) ? (args["faces"] as Array<Record<string, unknown>>) : [];
    // EVERY LIT FACE'S OWN CATALOG OPENS HERE, whichever face sits.
    const litByIndex = new Map<number, { group: string; key: string | null }>();
    if (typeof auth.handleIndex === "number" && auth.personaGroupId) litByIndex.set(auth.handleIndex, { group: auth.personaGroupId, key: auth.faceRelation ?? null });
    for (const entry of ports.siblings().values()) if (typeof entry.handleIndex === "number") litByIndex.set(entry.handleIndex, { group: entry.personaGroupId, key: entry.faceRelation ?? null });
    const faces = named.filter((f) => typeof f["handleIndex"] === "number").map((f) => {
      const handleIndex = f["handleIndex"] as number;
      const lit = litByIndex.get(handleIndex) ?? null;
      return {
        handleIndex, key: lit?.key ?? (typeof f["key"] === "string" ? f["key"] : null), petname: typeof f["petname"] === "string" ? f["petname"] : null, group: lit?.group ?? null,
        catalog: async () => lit === null ? null : catalogOfFace(ctx, litFaceOf(ctx, handleIndex)) as never,
      };
    });
    const state = vesselStateOf(ctx);
    const unshare = Array.isArray(args["unshare"]) ? (args["unshare"] as unknown[]).filter((s): s is string => typeof s === "string") : [];
    // THE NAMES A SHARE LINE TOOK OUT (`--read-remove`, `--write-remove`): each pair's landed grant revokes.
    const retract = Array.isArray(args["retract"])
      ? (args["retract"] as unknown[]).flatMap((r) => {
        const o = r as { slug?: unknown; grantee?: unknown } | null;
        return o && typeof o.slug === "string" && typeof o.grantee === "number" && Number.isSafeInteger(o.grantee) ? [{ slug: o.slug, grantee: o.grantee }] : [];
      })
      : [];
    // BEFORE A LOST DEVICE LOSES ITS SEAT, this one vouches for each guest its own file names, so they stay (`circle-founding` ends the rest).
    const vouch = args["vouch"] === true;
    // THE NAMES A PERSON TYPED ON THIS LINE: each takes its seat afresh, whichever device ended it.
    const afresh = Array.isArray(args["afresh"])
      ? (args["afresh"] as unknown[]).flatMap((a) => { const o = a as { slug?: unknown; grantee?: unknown } | null; return o && typeof o.slug === "string" && typeof o.grantee === "number" ? [{ slug: o.slug, grantee: o.grantee }] : []; })
      : [];
    const ORIGIN = { kind: "lares-verb", requestId: "share-apply" } as const;
    // HOUSEHOLD SCOPE BY DEFAULT: the realm wikis the hand names (`household`, off the house's realm labels) each land a
    // default entry seating every face, unless an entry of the share config narrows that wiki. The entry names its owner, the lit
    // face whose own realm the ledger binds the slug to; with that face shut the wiki waits for a landing under its light.
    const household = Array.isArray(args["household"]) ? (args["household"] as unknown[]).filter((s): s is string => typeof s === "string") : [];
    // The face whose folder wears a word, by the key it goes by here.
    const makersSaid = (args["householdMakers"] ?? {}) as Record<string, unknown>;
    const folderMaker = (word: string): string | null => faces.find((f) => f.petname !== null && Object.hasOwn(makersSaid, word) && f.petname === makersSaid[word])?.key ?? null;
    const householdOwner = async (): Promise<(slug: string) => string | null> => {
      const minted: Array<{ key: string; catalog: LarDoc | null }> = [];
      for (const f of faces) if (f.group !== null && f.key !== null) minted.push({ key: f.key, catalog: (await catalogOfFace(ctx, litFaceOf(ctx, f.handleIndex)).catch(() => null))?.doc() ?? null });
      return (slug) => minted.find((face) => mintedWiki(face.catalog, slug))?.key ?? null;
    };
    // Each lit face's own book says which wiki its words mean. A book that has not come says nothing, and its shares wait as typed.
    const makers: MakerWords[] = [];
    for (const f of faces) {
      if (f.group === null || f.key === null) continue;
      const own = litFaceOf(ctx, f.handleIndex);
      if (!own.secret) continue;
      const { book } = canonHomeAt(ctx, own.key, () => own.secret);
      makers.push({ key: f.key, words: await book.words(), bags: await book.bags(), joined: await book.joined(), oneSpace: await book.oneSpace() });
    }
    const shares = sharesById(await readShareEntries(state), makers, faces.flatMap((f) => f.key === null ? [] : [f.key]));
    const { ends, among } = unshare.length === 0 ? { ends: [], among: [] } : sharesToEnd(unshare, shares.entries.map(shareEntryKey), await readLandedShares(state), { keyOf: shares.keyOf, said: (key) => shares.said(key) }, args["kind"] === "bag" || args["kind"] === "wiki" ? args["kind"] : undefined);
    const homes = shares.household(household, folderMaker), shared = householdShareEntries(shares.entries, homes, await householdOwner(), faces, shares.wordOf);
    // A WIKI THAT SEATS NOBODY SAYS SO: a silent skip once shut two faces out of a whole founding.
    const unseated = unseatedHousehold(homes, shared, faces);
    if (unseated.length > 0) console.warn(`[share-apply] no other face takes a seat in ${unseated.map((slug) => shares.wordOf(slug) ?? slug).join(", ")}: no open face here made a wiki of that name`);
    const vesselBook = ctx.catalogUrl ? (await makeCatalogAccessor(ctx.repo, ctx.catalogUrl, null).handle()).doc() : null;
    const applied = await seatWatchOf(ctx).during(() => applyShares({
      guests: guestsOf,
      openToHouse: (entry) => entry.kind === "wiki" && homes.includes(entry.slug),
      ofRealm: (bag) => realmStandingDocUrl(vesselBook, bag) !== null,
      entries: async () => shared, faces,
      salt: auth.placeVerifyingKey,
      log: (line) => console.log(line),
      flag: {
        set: async (title) => { if (!(await state.get(title))) await state.put(mutableLarRecord(title, { text: "owed" }, "share-apply"), ORIGIN); },
        clear: async (title) => { if (await state.get(title)) await state.remove(title, ORIGIN); },
        has: async (title) => Boolean(await state.get(title)),
      },
      lander: askerOf(context).handleIndex ?? auth.handleIndex ?? null,
      // A WIKI ENTRY'S WORKING LAYER (`share-layer`): the owner's own hive seats each lit member face's circle on the owner's
      // own layer and ends the seat of each face the entry stopped naming; each member's catalog names the layer.
      workingLayer: async (entry, owner, members, ends) => {
        requireWorkingLayerShareable({ slug: entry.slug, checkoutSourced: isHouseCanonBag(meshBagUri(entry.slug)), ...(entry.workspace !== undefined ? { workspace: entry.workspace } : {}) });
        const own = litFaceOf(ctx, owner.handleIndex);
        if (!own.secret) throw new WorkingLayerRefusal("face-name-absent", `this island holds no private name for ${faceWho(owner.handleIndex)}, so its layer of "${entry.slug}" has no address`);
        const guests: SharedLayerGuest[] = [];
        for (const m of members) {
          const lit = litFaceOf(ctx, m.handleIndex), catalog = await catalogOfFace(ctx, lit);
          if (!catalog) throw new WorkingLayerRefusal("face-name-absent", `this island holds no catalog address for ${faceWho(m.handleIndex)}, so a share of "${entry.slug}" could not tell it the layer's name; nothing moved`);
          guests.push({ circle: m.group, access: m.access, ...(m.landed ? { landed: m.landed } : {}), door: await doorOf(lit.key), catalog });
        }
        const sameCircle = (a: string, b: string): boolean => a.replace(/^0x/i, "").toLowerCase() === b.replace(/^0x/i, "").toLowerCase();
        const landed = await landSharedLayer({
          slug: entry.slug, handedAs: owner.handedAs, url: ownLayerUrl(own.secret, entry.slug), owner: { circle: own.group, door: await doorOf(own.key) }, guests, ends, ...(vouch ? { vouch } : {}),
          catalogOf: async (circle) => { const face = faces.find((f) => f.group !== null && sameCircle(f.group, circle)); return face ? catalogOfFace(ctx, litFaceOf(ctx, face.handleIndex)).catch(() => null) : null; },
          ...(landsUnderAHand(context) ? {} : { handless: `\`lares wiki share ${shares.said(entry.slug)}\`` }),
        });
        // A SHARE MAY COME BEFORE THE FIRST WORD, and a guest begins no layer of its maker's: so the maker's own copy begins here, blank,
        // for a guest to open. It follows the seats, since a layer nobody wrote yet takes its first guest without a hand.
        if (members.length > 0) await ownSlotsOf(ctx, own.key).slotDoc(entry.slug, "working");
        return { slug: entry.slug, members: members.length, seated: landed.seated.length, removed: landed.removed, locks: landed.locks, gone: landed.gone, beside: landed.beside, held: landed.held,
          demoted: landed.demoted.flatMap((circle) => members.find((m) => sameCircle(m.group, circle))?.handleIndex ?? []) };
      },
      // A BAG'S GRANT SEATS THE GRANTEE'S CIRCLE on every lock of the bag's one document, at the owner's own hive (`share-seat`);
      // an unshare ends that seat. Each face answers through its own door, and a face that stands shut has none.
      ...(unshare.length > 0 ? { unshare: ends } : {}),
      ...(retract.length > 0 ? { retract: retract.map((r) => ({ ...r, slug: shares.keyOf(r.slug) })) } : {}),
      ended: async (grantee, slug, maker) => {
        const who = litAt(grantee);
        if (!who) throw new VerbRefusal("share-face-shut", "share-face-shut: a face of this grant stands shut here");
        return endHandedWiki(guestAt(who, () => catalogOfFace(ctx, litFaceOf(ctx, grantee))), slug, maker);
      },
      standsAgain: (grantee, slug) => { const who = litAt(grantee); if (who) ports.left(wikiIdAt(auth, who, slug)); },
      revoke: async (g) => unseatGrantee({ ...(await seatOf(g)), ...(g.stays ? { stays: g.stays } : {}) }),
      grant: async (g) => seatGrantee({ ...(await seatOf(g)), access: g.access, ...(g.landed ? { landed: g.landed } : {}), ...(vouch ? { vouch } : {}) }),
      sits: async (owner, grantee, locks) => {
        let own: ReturnType<typeof litFaceOf>, to: ReturnType<typeof litFaceOf>;
        try { own = litFaceOf(ctx, owner); to = litFaceOf(ctx, grantee); } catch { return null; }
        const door = await doorOf(own.key), who = bareId(to.group);
        return (await Promise.all(locks.map((lock) => door.seats(lock).then((held) => held.has(who), () => false)))).some(Boolean);
      },
      ...(afresh.length > 0 ? { afresh: afresh.map((a) => ({ ...a, slug: shares.keyOf(a.slug) })) } : {}),
      landed: {
        read: () => readLandedShares(state), rest: (share, landed) => restLandedShare(state, share, landed),
        line: (entry) => shares.entries.includes(entry),
        // A wiki its maker joined to another goes on there, and a line whose id no book gave yet may mean any of its maker's wikis.
        goesOn: (share) => shares.entries.some((entry) => shares.before(entry).some((was) => shareEntryKey(was) === share)
          || (entry.kind === "wiki" && !spellsId(entry.slug) && share.startsWith(`${entry.owner ?? ""}/`))),
      },
    }));
    return { wikis: shares.wikis, ...shares.said({ ok: true, ...applied, ...(unshare.length > 0 ? { unshares: [...ends], ...(among.length > 0 ? { unsharesAmong: [...among] } : {}) } : {}), waiting: [...applied.waiting], ...(applied.standing ? { standing: [...applied.standing] } : {}), workingLayers: applied.workingLayers.map((w) => ({ ...w, removed: [...w.removed] })) }) };
  };
  register("share-apply", async (args, context) => {
    const { faces, household, householdMakers } = args, { asker: _hand, ...seat } = context as VerbContext & { readonly asker?: string };
    lastLanding = () => landShares({ faces, household, householdMakers }, seat as VerbContext);
    for (const { handleIndex } of [auth, ...ports.siblings().values()]) {
      if (typeof handleIndex !== "number") continue;
      const { group } = litFaceOf(ctx, handleIndex);
      if (!hearers.has(group)) hearers.set(group, hearsGuests(ctx.repo, group, landsAgain));
    }
    return landShares(args, context);
  });
  const faceLit = (who: DaemonAuth | JoinedFaceAuth): void => {
    const key = bareKey(who.atom!.key), stops: Array<() => void> = [];
    faceLeft(key);
    tended.set(key, stops);
    tendsFace(who, (stop) => { if (tended.get(key) === stops) stops.push(stop); else stop(); });
  };
  if (auth.atom) faceLit(auth);
  for (const [key, who] of ports.siblings()) if (ports.stands(key)) faceLit(who);
  return { faceLit, faceLeft: (key) => faceLeft(bareKey(key)) };
}
