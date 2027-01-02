/**
 * face-lane — EACH HAT REACHED BY NAME on the daemon island (the hats: worn = the default reach · lit = reachable by name ·
 * shut = silent). A store verb runs as the face whose session placed it:
 *
 *   · THE MOUNTED FACE (or an ask that names no presenter) runs the verb as it always ran, over the mount's own wiki.
 *   · A LIT SIBLING runs it on ITS OWN LANE: the one bag of its own the lit set resolves for that face (`lit-face-target`,
 *     its daemon canon by its own relation, or a daemon slot its own wear named), whose document that face owns. Its session
 *     booked the call under its own face key, so whatever the verb writes seals under that face's own chain and holder
 *     (its own hive). A container naming anything else (a recipe, another bag, a realm, a lane another face owns) refuses
 *     `face-lane-holds-its-own`.
 *   · A PRESENTER NEITHER MOUNTED NOR LIT (a shut face) refuses `face-not-open`, and nothing runs.
 *
 * THE TIDDLER DOOR BY FACE (`faceEngineReactor`): the engine verbs (`FACE_ENGINE_VERBS`) answer through a live TiddlyWiki
 * engine. The mount's engine answers the mounted face; a LIT sibling's verb runs in THAT face's own engine (`face-engine`), the
 * anchor composition over its own daemon canon and the working and personal slots its own wear named, so its read sees
 * its own wiki and its write lands in its own working document. A sibling names its own daemon wiki (`recipe: "default"`)
 * or a wiki of the place (the herm, the crossroads), which every face shares and whose island answers by the asking face's own keys,
 * or another wiki its own catalog reaches (`wikiOf`), which runs in an island of that face's own;
 * any other container refuses `face-lane-holds-its-own`, and a shut face refuses `face-not-open`. A `bag` beside the
 * wiki (`FACE_LANE_BAG_VERBS`) picks one layer: a layer the sibling's daemon wiki mounts (`mounts`) answers in that wiki's own
 * island, so its engine hears every write there, one another face left included. Any other bag reads, lands or leaves on the
 * sibling's own lane, over the one document the lit set resolves for that face, and a bag it owns none of refuses.
 *
 * Every answer names the face it acted as (`face`, its handle index), so a write says where it landed. No delegation stands
 * between faces: the face acts as itself, or not at all.
 *
 * A LIT FACE RECEIVES VISITS (`crossFaceReactor`, operator ruling 2026-11-20, state/decisions "the cross-face reach"): a read
 * or render verb (`CROSS_FACE_READ_VERBS`) naming another face as its `target` keeps the session's worn face (its presenter
 * and asker stay its own) and answers from the TARGET's cross-face view (`composeCrossFaceView`: its daemon canon and working
 * layer, the shared libraries and the floor, never a private one), with no lei, under the target's own standing read; no
 * admin ask passes there. The door's order: a `bag` naming a PRIVATE layer refuses `cross-face-private` first; a verb outside
 * the read set refuses `cross-face-write-refused` (a put leaves its record through the address of the face's own realm, under its pet name, `<realm>:lar:///x`); a target neither
 * mounted nor lit refuses `face-not-open`; a realm refuses `cross-face-wiki-unreached`. A NAMED WIKI (`recipe=<slug>`) composes
 * under the TARGET's own catalog half and the working layer it stands in (`wikiView`, read-only; the half opens for reading alone and closes
 * with the face): a wiki whose working layer the place holds refuses `cross-face-wiki-unseated`, and a wiki
 * the house cannot compose, or a door that stands without `wikiView`, refuses `cross-face-wiki-unreached` (a gap in the visit). The answer names
 * the face it read (`face`) and the face worn (`worn`), and carries `visit: true`, which the vessel's receipt doors read to
 * withhold a visit's body from every retrieval but the answer itself. A target naming the face worn reads as no target.
 * ONE OWNER OF A FACE'S LIFE: whether a visit's answer may leave, the vessel's face actor alone decides (`face-lifecycle`: the
 * visit admits on the target's actor and delivers through its mailbox, and a close refuses every visit not yet delivered before
 * the island ever hears the drop). This island keeps no opening count of its own: it reads only whether the target stands lit
 * here (`stands`), so a visit to a face it never lit, or already dropped, refuses `face-not-open`.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { bareId as bare } from "./bare-id.js";
import { isPlaceWiki, wikiBagUri, wikiSlotKindOf, wikiSlotUri, WIKI_SLOT_KINDS, type WikiSlotKind } from "@lararium/mesh/wiki-recipe";
import { faceWho } from "@lararium/mesh/face-who";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { CROSS_FACE_READ_VERBS, crossFacePrivateRefusal, CROSS_FACE_PRIVATE, visitUnsearched } from "@lararium/mesh/cross-face-reach";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { bagUri } from "@lararium/mesh/lar-uris";
import { type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { asksAVisit, bagUriOf, CATALOG_SLUG, type FaceEngine, type VerbContext, type VerbReactor } from "@lararium/tw5";

/** The tiddler door's verbs a lit sibling reaches in its own engine (`faceEngineReactor`). */
export const FACE_ENGINE_VERBS: ReadonlySet<string> = new Set(["tiddler-get", "tiddler-put", "tiddler-delete", "tiddler-rename", "wiki-filter", "wiki-render", "wiki-parse", "wiki-status", "oracle-cast", "msg", "carrier-act", "meme-project"]);
/** The engine verbs a lit sibling reaches on its OWN LANE as well, by naming its own bag: one record read, landed or removed there. */
export const FACE_LANE_BAG_VERBS: ReadonlySet<string> = new Set(["tiddler-get", "tiddler-put", "tiddler-delete", "meme-project"]);
/** The verbs a lit sibling runs over its own catalog, home and layers: it founds, lists, retires and shares wikis of its own, leaves one shared with it, and turns the circles in its own names book. */
export const FACE_CATALOG_VERBS: ReadonlySet<string> = new Set(["init-wiki", "place-make", "place-turn", "list-wikis", "retire-wiki", "leave-wiki", "share-list", "share-set", "share-apply", "circle-add", "circle-remove", "circle-list"]);
/** The verbs a lit sibling reaches on its own lane: the family listing on its own document, the engine verbs in its own engine, the catalog verbs in its own catalog. */
export const FACE_LANE_VERBS: ReadonlySet<string> = new Set(["meme-list", ...FACE_ENGINE_VERBS, ...FACE_CATALOG_VERBS]);

export interface FaceLanePorts {
  /** Whom this island acts as: the mounted face's bare atom key, the place's own where none stands, or null for neither. */
  mountedKey(): string | null;
  /** The mounted face's handle index, or null where it names none. */
  mountedOrdinal(): number | null;
  /** The lit sibling a bare presenter key names (its handle index), or null. */
  lit(key: string): { readonly handleIndex: number } | null;
  /** The light a face of the composition still runs, named by bare key or handle index: a call naming it waits on that light. */
  waking?(face: string | number): Promise<void> | undefined;
  /** The lit set's resolution of `bag` for face `face`: a store over that face's own document and the face the control
   *  document names as its owner, or null where none resolves. */
  target(face: number, bag: string): Promise<{ readonly store: LarTiddlerStore; readonly owner: number | null } | null>;
}

/** The ports the engine verbs read: who the presenter names, and a lit face's own engine. */
export interface FaceEnginePorts extends Pick<FaceLanePorts, "mountedKey" | "mountedOrdinal" | "lit" | "waking">, Partial<Pick<FaceLanePorts, "target">> {
  /** Whether the lit face's own daemon wiki mounts `bag`: a call naming it then runs in that wiki's island. */
  mounts?(face: number, bag: string): boolean;
  /** Whether a named wiki's own island holds `bag`. A bag its recipe stacks and its island does not hold answers from the bag's own store (`byStoreOf`). */
  holds?(slug: string, bag: string): Promise<boolean>;
  /** Run the verb in the lit face's own wiki (`slug`, its daemon wiki where none stands named), which stands in an island of its own. */
  run(face: number, verb: string, args: Readonly<Record<string, unknown>>, ctx: VerbContext, slug?: string): Promise<Record<string, unknown>>;
  /** The slug a lit face runs the wiki it names under, off its own catalog and the house's floor; null where neither names one. */
  wikiOf?(face: number, name: string): Promise<string | null>;
  /** The lit face's shared layers, read-only: what a visit over many wikis lists from. */
  view(face: number): Promise<Pick<FaceEngine, "tw5" | "composite"> | null>;
}

/** A LAYER SPOKEN BY ITS BARE WORD (`personal`, `working`, `temp`) names that layer of the wiki the call reads. */
const layerSpoken = (args: Readonly<Record<string, unknown>>, slug: string): Readonly<Record<string, unknown>> =>
  WIKI_SLOT_KINDS.includes(args["bag"] as WikiSlotKind) ? { ...args, bag: wikiSlotUri(slug, args["bag"] as WikiSlotKind) } : args;

const withFace = (out: unknown, face: number | null): Record<string, unknown> => {
  const answer = out !== null && typeof out === "object" && !Array.isArray(out) ? out as Record<string, unknown> : { value: out };
  return face === null ? answer : { ...answer, face };
};

/** The face a call's presenter names: the mount (or no presenter), a lit sibling, or a refusal for a shut face. */
/** A call waits while the face that asks, or the face it names, still lights: such a face stands neither lit nor shut yet. */
async function lightsEnd(ctx: VerbContext, ports: Pick<FaceLanePorts, "waking">, target?: number | null): Promise<void> {
  if (ctx.presenter !== undefined) await ports.waking?.(bare(ctx.presenter));
  if (typeof target === "number") await ports.waking?.(target);
}

function presenterFace(verb: string, ctx: VerbContext, ports: Pick<FaceLanePorts, "mountedKey" | "lit">): { readonly handleIndex: number } | "mounted" {
  const presenter = ctx.presenter === undefined ? null : bare(ctx.presenter);
  const mount = ports.mountedKey();
  if (presenter === null || (mount !== null && presenter === bare(mount))) return "mounted";
  const sibling = ports.lit(presenter);
  if (sibling === null) {
    throw new VerbRefusal("face-not-open", `face-not-open: ${verb} — the asking face stands shut on this island; nothing ran.`);
  }
  return sibling;
}

/** Wrap a store verb so it runs as the face whose session placed it: the mount's reactor, or the sibling's own lane. */
export function faceLaneReactor(
  verb: string,
  mounted: VerbReactor,
  laneOf: (lane: { readonly bag: string; readonly store: LarTiddlerStore }) => VerbReactor,
  ports: FaceLanePorts,
): VerbReactor {
  return async (args, ctx) => {
    await lightsEnd(ctx, ports);
    const sibling = presenterFace(verb, ctx, ports);
    if (sibling === "mounted") return withFace(await mounted(args, ctx), ports.mountedOrdinal());
    // A PLACE'S WIKI READS ALIKE FOR EVERY FACE.
    if (CROSS_FACE_READ_VERBS.has(verb) && typeof args["recipe"] === "string" && isPlaceWiki(args["recipe"]) && args["realm"] === undefined) return withFace(await mounted(args, ctx), sibling.handleIndex);
    const holds = (why: string): VerbRefusal =>
      new VerbRefusal("face-lane-holds-its-own", `face-lane-holds-its-own: ${verb} — face ${faceWho(sibling.handleIndex)} reaches its own lane alone (its daemon canon, \`--bag lar:///ha.ka.ba/bags/daemon-<its relation>\`, or a daemon slot its own wear named); ${why}, and nothing moved.`);
    const bag = typeof args["bag"] === "string" ? args["bag"] : null;
    // A bag rides inside its recipe (affordance#/takes/container), so `recipe: default` beside it names the same lane.
    if (bag === null || (args["recipe"] !== undefined && args["recipe"] !== "default") || args["realm"] !== undefined) throw holds("this container names no bag of its own");
    const resolved = await ports.target(sibling.handleIndex, bag);
    if (resolved === null || resolved.owner !== sibling.handleIndex) throw holds(`${bag} names no document this face owns`);
    const { recipe: _recipe, ...laneArgs } = args;
    return withFace(await laneOf({ bag, store: resolved.store })(laneArgs, ctx), sibling.handleIndex);
  };
}

/** Wrap an engine verb so it runs in the daemon wiki of the face whose session placed it: the mount's here, or the sibling's in its own island. */
export function faceEngineReactor(
  verb: string,
  mounted: VerbReactor,
  viewOf: (view: Pick<FaceEngine, "tw5" | "composite">) => VerbReactor,
  ports: FaceEnginePorts,
  /** The verb over a sibling's own lane (`FACE_LANE_BAG_VERBS` naming `bag`); absent, a bag refuses as any other container. */
  laneOf?: (lane: { readonly bag: string; readonly store: LarTiddlerStore }) => VerbReactor,
  /** The verb over the one catalog this face reads; absent, the catalog refuses as any other container. */
  catalogOf?: (face: number) => VerbReactor,
  /** The verb over the stores this face's own catalog names, for a bag its wiki stacks and no engine of that wiki holds. */
  byStoreOf?: (face: number) => VerbReactor,
): VerbReactor {
  return async (spoken, ctx) => {
    await lightsEnd(ctx, ports);
    const sibling = presenterFace(verb, ctx, ports);
    if (sibling === "mounted") return withFace(await mounted(spoken, ctx), ports.mountedOrdinal());
    const inDaemon = spoken["recipe"] === undefined || spoken["recipe"] === "default";
    const args = inDaemon ? layerSpoken(spoken, DAEMON_WIKI_SLUG) : spoken;
    if (catalogOf && args["recipe"] === CATALOG_SLUG && args["realm"] === undefined && !asksAVisit(args)) return withFace(await catalogOf(sibling.handleIndex)(args, ctx), sibling.handleIndex);
    const holds = (why: string): VerbRefusal =>
      new VerbRefusal("face-lane-holds-its-own", `face-lane-holds-its-own: ${verb} — face ${faceWho(sibling.handleIndex)} reaches its own daemon wiki (\`title=lar:///<path>\`, in its own engine), the herm, or its own lane by its bag; ${why}, and nothing moved.`);
    const bag = typeof args["bag"] === "string" ? args["bag"] : null;
    // A BAG RIDES INSIDE ITS RECIPE (affordance#/takes/container: "one layer inside the recipe's own stack"): the one call fills
    // `recipe: default` beside the bag it names, so a bag inside the face's own daemon wiki reaches its lane as a bare bag does.
    if (bag !== null && laneOf && ports.target && FACE_LANE_BAG_VERBS.has(verb) && (args["recipe"] === undefined || args["recipe"] === "default") && args["realm"] === undefined) {
      if (ports.mounts?.(sibling.handleIndex, bag)) return withFace(await ports.run(sibling.handleIndex, verb, { ...args, recipe: "default" }, ctx), sibling.handleIndex);
      const resolved = await ports.target(sibling.handleIndex, bag);
      if (resolved === null || resolved.owner !== sibling.handleIndex) throw holds(`${bag} names no document this face owns`);
      const { recipe: _recipe, ...laneArgs } = args;
      return withFace(await laneOf({ bag, store: resolved.store })(laneArgs, ctx), sibling.handleIndex);
    }
    // THE HERM SERVES EVERY FACE ALIKE (lar:///ha.ka.ba/memory/rulings/one-herm-per-vessel): the ask crosses to its island as this face.
    if (typeof args["recipe"] === "string" && isPlaceWiki(args["recipe"]) && args["realm"] === undefined && !asksAVisit(args)) {
      const inHerm = layerSpoken(args, args["recipe"]), layer = typeof inHerm["bag"] === "string" ? bagUriOf(inHerm["bag"]) : null;
      if (layer === null || wikiSlotKindOf(args["recipe"], layer) !== null || layer === wikiBagUri(args["recipe"])) return withFace(await mounted(inHerm, ctx), sibling.handleIndex);
    }
    // A FACE'S OTHER WIKIS RUN IN ISLANDS OF THEIR OWN, as its daemon wiki does: its own layers, under its own catalog.
    if (typeof args["recipe"] === "string" && args["recipe"] !== "default" && args["realm"] === undefined && !asksAVisit(args)) {
      const slug = await ports.wikiOf?.(sibling.handleIndex, args["recipe"]) ?? null;
      // The wiki knows its own stack, a bag a person added to it included, and refuses a layer it never took.
      if (slug !== null) {
        const said = { ...layerSpoken(args, slug), recipe: slug }, layer = bag === null ? null : bagUriOf(String((said as Record<string, unknown>)["bag"]));
        if (layer !== null && byStoreOf && ports.holds && !await ports.holds(slug, layer)) return withFace(await byStoreOf(sibling.handleIndex)(said, ctx), sibling.handleIndex);
        return withFace(await ports.run(sibling.handleIndex, verb, said, ctx, slug), sibling.handleIndex);
      }
    }
    if (args["recipe"] !== "default" || args["bag"] !== undefined || args["realm"] !== undefined) throw holds("this container names another");
    // A VISIT WALKS THE ROADS THAT STAND AT THIS DOOR, so its list of wikis reads here.
    if (!asksAVisit(args)) return withFace(await ports.run(sibling.handleIndex, verb, args, ctx), sibling.handleIndex);
    const view = await ports.view(sibling.handleIndex);
    if (view === null) throw new VerbRefusal("face-not-open", `face-not-open: ${verb} — face ${faceWho(sibling.handleIndex)} lays no layer a visit reads here; nothing ran.`);
    return withFace(await viewOf(view)(args, ctx), sibling.handleIndex);
  };
}

/** The ports a visit reads: who the presenter names, which faces stand lit, a target's cross-face view and its standing read. */
export interface CrossFacePorts<V = Pick<FaceEngine, "tw5" | "composite">> extends Pick<FaceLanePorts, "mountedKey" | "mountedOrdinal" | "lit" | "waking"> {
  /** Whether `face` stands lit on this island now (the mount, or a lit sibling). */
  stands(face: number): boolean;
  /** The target's cross-face view over its daemon wiki, or null where none composes. Where that wiki's own island answers, `V` names the wiki. */
  view(face: number): Promise<V | null>;
  /**
   * A LIT FACE'S NAMED WIKI, composed under THAT face's own catalog and standing (never the worn face's): the engine of the wiki
   * `slug` as the target sees its shared layers, read-only. It refuses by name where the place holds the wiki's working layer
   * (`cross-face-wiki-unseated`) or the house cannot reach it (`cross-face-wiki-unreached`). Absent, a named wiki refuses
   * `cross-face-wiki-unreached`, as before.
   */
  wikiView?(face: number, slug: string): Promise<V>;
  /** The target's standing read: the cap a visit's door asks, which answers a read alone. */
  readAs(face: number): VerbContext["cap"];
  /** The door's one address fold: the wiki a title names reads as the call's container, and another lit face's as its `target`. Absent, the args ride as given. */
  fold?(args: Readonly<Record<string, unknown>>, ctx: VerbContext, verb: string): Promise<Readonly<Record<string, unknown>>>;
}

/** The face a call's `target` names as the vessel's door resolved it (a whole handle index, or `h<N>`), or null. */
function targetOrdinal(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isSafeInteger(raw) && raw >= 0) return raw;
  if (typeof raw === "string" && /^h?(0|[1-9]\d*)$/.test(raw)) return Number(raw.replace(/^h/, ""));
  return null;
}

/** A visit's answer: what the view answered, the face read, and the face worn. */
const visitAnswer = (verb: string, out: Record<string, unknown>, target: number, worn: number | null, slug: string): Record<string, unknown> => ({
  ...withFace(out, target), ...(worn !== null ? { worn } : {}), visit: true,
  // A LIST NAMES WHAT IT NEVER OPENED: a page may rest in a private layer, so `0 of 0` alone would read as "none stands".
  ...(verb === "wiki-filter" ? { unsearched: visitUnsearched([slug]) } : {}),
});

/**
 * Wrap a verb so a read naming another lit face as its `target` answers from that face's CROSS-FACE VIEW, keeping the worn
 * face; `routed` (the face's own route: the mount's reactor, or a sibling's lane or engine) answers every call that names no
 * other face. See the module comment for the door's order.
 */
export function crossFaceReactor<V = Pick<FaceEngine, "tw5" | "composite">>(
  verb: string,
  routed: VerbReactor,
  viewOf: (view: V) => VerbReactor,
  ports: CrossFacePorts<V>,
): VerbReactor {
  return async (spoken, ctx) => {
    // THE ADDRESS FOLDS FIRST, for the mount, a lit sibling and a visit alike.
    const args = ports.fold === undefined ? spoken : await ports.fold(spoken, ctx, verb);
    if (args["target"] === undefined) return routed(args, ctx);
    const { target: raw, ...rest } = args;
    // NO FACE HOLDS A HERM OF ITS OWN: a wiki the place holds stands once under them all, so no visit goes there.
    if (typeof rest["recipe"] === "string" && isPlaceWiki(rest["recipe"])) return routed(rest, ctx);
    // PRIVATE FIRST: a bag naming a private layer refuses before anything else reads the call.
    if (typeof rest["bag"] === "string") {
      const named = rest["bag"].startsWith("lar:") ? rest["bag"] : bagUri(rest["bag"]);
      const refusal = crossFacePrivateRefusal(named);
      if (refusal !== null) throw new VerbRefusal(CROSS_FACE_PRIVATE, `${refusal}; ${verb} moved nothing.`);
    }
    const target = targetOrdinal(raw);
    if (target === null) {
      throw new VerbRefusal("target-unresolved", `target-unresolved: ${verb} — the target ${JSON.stringify(raw)} names no face by handle index; the vessel's door resolves a pet name before the call reaches this island, and nothing ran.`);
    }
    await lightsEnd(ctx, ports, target);
    const wearing = presenterFace(verb, ctx, ports);
    const worn = wearing === "mounted" ? ports.mountedOrdinal() : wearing.handleIndex;
    if (target === worn) return routed(rest, ctx);
    if (!CROSS_FACE_READ_VERBS.has(verb)) {
      throw new VerbRefusal("cross-face-write-refused", `cross-face-write-refused: ${verb} names face ${faceWho(target)} while the session wears ${worn === null ? "no face" : faceWho(worn)}; a seat reads and renders another lit face (${[...CROSS_FACE_READ_VERBS].join(", ")}), and a write through a target flag stays with the face it wears, so nothing moved; a put names the face's own realm, under its pet name, in its address (\`<realm>:lar:///<path>\`) and leaves the record in that face's working layer at once, a delete there removes it from that layer the same way, a rename there moves it inside that layer, and any other write there needs that face worn (\`lares wear <n>\`).`);
    }
    if (!ports.stands(target)) {
      throw new VerbRefusal("face-not-open", `face-not-open: ${verb} — face ${faceWho(target)} stands shut on this island; a visit reads a lit face alone, and nothing ran.`);
    }
    const named = typeof rest["recipe"] === "string" && rest["recipe"] !== "default" ? rest["recipe"] : null;
    if (rest["realm"] !== undefined || (rest["recipe"] !== undefined && rest["recipe"] !== "default" && (named === null || ports.wikiView === undefined))) {
      throw new VerbRefusal("cross-face-wiki-unreached", `cross-face-wiki-unreached: ${verb} — a visit to face ${faceWho(target)} reads its daemon wiki (\`--recipe default\`, or one of its daemon bags); its named wikis compose under its own catalog and working layer seat, which this island reads for the worn face alone, and nothing ran.`);
    }
    if (named !== null) {
      // THE NAMED WIKI: the target's own engine of that wiki answers, and the call reads it as its default (the engine IS the wiki).
      const wiki = await ports.wikiView!(target, named);
      const { recipe: _named, ...forWiki } = rest;
      const answered = await viewOf(wiki)(forWiki, { ...ctx, cap: ports.readAs(target) });
      return { ...visitAnswer(verb, answered, target, worn, named), wiki: named };
    }
    const view = await ports.view(target);
    if (view === null) {
      throw new VerbRefusal("face-not-open", `face-not-open: ${verb} — face ${faceWho(target)} composes no cross-face view on this island; nothing ran.`);
    }
    const out = await viewOf(view)(rest, { ...ctx, cap: ports.readAs(target) });
    return visitAnswer(verb, out, target, worn, DAEMON_WIKI_SLUG);
  };
}
