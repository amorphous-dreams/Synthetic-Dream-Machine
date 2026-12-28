/**
 * daemon-behavior — isomorphic daemon island behavior for all platforms.
 *
 * makeDaemonBehavior() returns an IslandBehavior that:
 *   - Starts a VerbDispatcher subscribed to TW5 wiki change events (local path)
 *     and to the daemon CompositeStore (remote/signal path).
 *   - Routes wiki-scope verbs to the vessel via DaemonMsg_DelegateVerb /
 *     DaemonMsg_VerbResult, holding Promise resolvers in a pending delegation map.
 *   - Handles daemon:place-verb from the vessel (main-thread → island).
 *   - Handles daemon:verb-result from the vessel (island delegation round-trip).
 *
 * Runs identically in Node worker_threads and browser Web Workers.
 *
 * Island Sovereignty Law §9 applies: this behavior always runs inside a Worker.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/daemon-behavior
 */

import { addCallTouches, readCallTouches } from "@lararium/mesh/call-touches";
import { makeDelegationBook } from "./delegation-book.js";
import { makeIslandWearDoor, type IslandWearDoor } from "./island-wear.js";
import { seatRepoReach, seatRepoWear, turnRepoReach } from "@lararium/mesh/repo-wear";
import { type DaemonMsg_WearActorResult, type WikiGrant } from "@lararium/mesh/island-protocol";
import { handCodeOf } from "@lararium/mesh/hand-refusal";
import type { SessionWorn, VerbContext, WikiCrossing } from "./verb-dispatcher.js";
import type { WikiGrantAsk } from "./wiki-grant.js";
import { hasFencedPort, type PortShown } from "./fenced-port.js";
import { PROMOTE_PANEL_HAND_CODES } from "@lararium/mesh/promote-main-verbs";
import { HAND_STORE_VERB_HAND_CODES } from "@lararium/mesh/hand-store-door";
import {
  mkDaemonResolveBindingResult,
  mkDaemonGateVerbResult,
  mkDaemonWorldlineCompareResult,
  mkDaemonWorldlineTrajectoryResult,
  type DaemonMsg_PlaceVerb,
  type DaemonMsg_VerbResult,
  type DaemonMsg_FaceLit,
  type DaemonMsg_FaceDrop,
  type DaemonMsg_FaceBags,
  type DaemonMsg_ResolveBindingRequest,
  type DaemonMsg_GateVerbRequest,
  type DaemonMsg_WorldlineCompareRequest,
  type DaemonMsg_WorldlineTrajectoryRequest,
} from "@lararium/mesh/island-protocol";
import { newRequestId, type BatchMode, type Verb } from "@lararium/mesh/verb-tiddler";
import { type ChoreReceiptMark } from "@lararium/mesh/chore-ask";
import { type CapabilityVerifier } from "@lararium/mesh/capability";
import { type CaptureEngine, type CapturePost } from "@lararium/mesh/capture/capture-engine";
import type { Hand } from "@lararium/mesh/session-contract";
import type { SlotBindings } from "./vessel-steps.js";
import { composeIsland } from "./island-caps.js";
import { hasTriad } from "./triad-grant-cap.js";
import { hasIslandBook } from "./island-book-cap.js";
import { hasEngineWatch, hasHandBoundary, hasProjection } from "./has-island-watches.js";
import { hasRenderedTiddlers } from "./rendered-tiddler.js";
import { hasWaveShore } from "./wave-shore.js";
import { hasCapture } from "./capture/has-capture.js";
import { writeShoreLog } from "./shore-log-island.js";
import { VerbDispatcher, VerbTable } from "./verb-dispatcher.js";
import type { IslandCap } from "./island-caps.js";
import type { ComposedIslandContext, IslandContext, IslandBehavior, WritableOutcome } from "./island-context.js";
import { answersOf } from "./island-context.js";
import type { RunnableHulls } from "@lararium/mesh/flow";
import { seedDaemonProtocol } from "./daemon-protocol-seed.js";
import { canonicalJson } from "@lararium/mesh/crypto";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { VERB_URI_PREFIX } from "@lararium/mesh/verb-tiddler";

const WRITE_LAYER_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";

/**
 * Resolves once the wiki reads the working slot as its write-layer pointer. A working layer that
 * stands as the composite's default writable re-seeds that pointer through the shore's landing queue;
 * a hand write routed before the pointer lands refuses as unrouted. The wait rides the wiki's own change
 * event, never a timer. Without a standing working default there is nothing to wait for.
 */
function writeLayerPointerStands(ctx: IslandContext): Promise<void> {
  const working = wikiSlotUri(ctx.recipe.wikiSlug, "working");
  if (ctx.composite.defaultWritableBagId() !== working) return Promise.resolve();
  if (!ctx.composite.hasWritableBag(wikiSlotUri(ctx.recipe.wikiSlug, "temp"))) return Promise.resolve();
  const wiki = ctx.tw5.$tw.wiki as unknown as {
    getTiddlerText(title: string, fallback?: string): string | undefined;
    addEventListener(type: string, listener: (changes: Record<string, unknown>) => void): void;
    removeEventListener(type: string, listener: (changes: Record<string, unknown>) => void): void;
  };
  if (wiki.getTiddlerText(WRITE_LAYER_POINTER, "") === working) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const onChange = (changes: Record<string, unknown>): void => {
      if (!(WRITE_LAYER_POINTER in changes) || wiki.getTiddlerText(WRITE_LAYER_POINTER, "") !== working) return;
      wiki.removeEventListener("change", onChange);
      resolve();
    };
    wiki.addEventListener("change", onChange);
  });
}

export interface DaemonBehaviorOptions {
  /** A ready verifier (e.g. tests, or a host-provided one). */
  verifier?: CapabilityVerifier;
  /** Start, once the composition lays and before the engine boots, what reads no engine (the keyhive and the face's seat). */
  onComposed?: (ctx: ComposedIslandContext) => void;
  /** Stand the daemon working route during the writable startup marker. */
  onWritable?: (ctx: IslandContext) => Promise<WritableOutcome>;
  /** Close what the daemon's own composition stood (its engine pools) as the island comes down, before the drain loop stops. */
  onHooAnu?: (ctx: IslandContext) => void | Promise<void>;
  onHostMessage?: (msg: DaemonMsg_FaceLit | DaemonMsg_FaceDrop | DaemonMsg_FaceBags, ctx: IslandContext) => Promise<void>;
  /**
   * Projection mount shore — the daemon INHERITS the wiki's render cap (hasProjection). When the worker
   * entry supplies onBoot (mountProjection), the daemon becomes a surfaceable wiki like any other: the user
   * pins it to render, the same path any wiki takes (it's the same TW5 VM under the hood). Absent → the cap
   * stays inert (the daemon runs headless, its historical resting state). role = capability ≠ platform.
   */
  onBoot?: (ctx: IslandContext) => (() => void) | undefined;
  /**
   * Async verifier source resolved in `onEa` with the live IslandContext —
   * the isomorphic-vessel Stage-1 hook. Platform worker entries pass a factory
   * that calls `bootDaemonKeyhive` over `ctx.composite` (keeping keyhive out of
   * @lararium/tw5). Takes precedence over `verifier`. A throw here (gate failure)
   * propagates out of `onEa` → the island kernel posts `fault`, so the vessel
   * never goes live with an unauthorized identity.
   */
  verifierFactory?: (ctx: IslandContext) => Promise<CapabilityVerifier>;
  /**
   * Who a verb presents as, resolved once per invocation for every cap check; absent: its `requestedBy`. `local` reads
   * true for a verb that arrived over the vessel's own presence channel (`daemon:place-verb`), false for one a synced
   * summons carried: the channel decides authority, never the unsigned `requestedBy` claim.
   */
  presenterOf?: (invocation: Verb, local: boolean) => string;
  /**
   * The lineage name of the lit face a presenter's key belongs to (its persona KEL's prefix), or null where it names none.
   * `bound` reads true where the vessel's door bound a session to that face; without one the mounted face alone speaks.
   */
  lineageOf?: (presenter: string, bound: boolean) => string | null;
  /**
   * Resolve (or mint+delegate) the personal/draft binding pair island-side —
   * the mint needs keyhive + the island Repo. The platform entry supplies this
   * closing over the booted keyhive; it calls `resolveOrMintBinding` with
   * `ctx.repo` + `ctx.composite`. Opaque so tw5 stays keyhive-free.
   */
  resolveBinding?: (
    ctx: ComposedIslandContext,
    fingerprint: string,
    recipeTrace: { wikiDocId: string; libraryBagDocIds: readonly string[] },
    wikiSlug: string,
  ) => Promise<SlotBindings & { workingDoc?: Uint8Array }>;
  /**
   * Sovereign-worker data-plane: register the residency / wiki / where / resolve
   * reactors into the worker's VerbDispatcher, in-worker, over the IslandContext.
   * Called in `onEa` before dispatch starts; the reactors inherit verify-then-delegate.
   * The platform entry supplies it (closing over the reactor factories); pool-touching
   * reactors command main via `ctx.post` (daemon:evict-request). Absent → no data-plane.
   */
  wireWorkerVerbs?: (registry: VerbTable, ctx: IslandContext, cross?: (crossing: WikiCrossing, context: VerbContext) => Promise<Record<string, unknown>>,
    house?: (verb: string, args: Record<string, unknown>, context: VerbContext) => Promise<Record<string, unknown>>) => void;
  /** What a page on this island's own wiki may see (`fenced-port`). Absent, no page opens here. */
  shownTo?: (ctx: IslandContext) => Promise<PortShown>;
  /** What an ask may do in the wiki `slug` (`wiki-grant`). The platform entry holds the place, the worn face and their verifiers. */
  grantOf?: (ctx: IslandContext, slug: string, ask: WikiGrantAsk, hat?: string) => Promise<WikiGrant>;
  /**
   * The telemetry capture SINK (node: makeNodeCaptureEngine wired to the palace). Every daemon
   * ALWAYS carries the capture cap (idempotent — tending the bound operator's session-capture is a
   * daemon duty); this shore, when wired, makes it LIVE. Absent → the cap stays inert (sink not
   * wired, a valid resting state). role = capability ≠ platform — tw5 never imports the node sink.
   */
  makeCaptureEngine?: (post: CapturePost, ctx: IslandContext) => CaptureEngine;
  /**
   * The vessel's runnable hulls — when present, makeDaemonBehavior runs the ONE cap-gated protocol seed
   * ({@link seedDaemonProtocol}) in `onEa`, so neither boot entry re-seeds (the isomorphic seed lift). A
   * ts-only vessel (browser) passes HULLS_TS_ONLY → crystal alone; a full node vessel passes HULLS_FULL →
   * all three flows. ABSENT → no seed (a non-operator makeDaemonBehavior caller keeps its old behavior).
   */
  runnableHulls?: RunnableHulls;
  /** Seed the read-only face pane only when this vessel wears a face. */
  faceIntents?: boolean;
}

export function makeDaemonBehavior(opts: DaemonBehaviorOptions = {}): IslandBehavior {
  let _dispatcher: VerbDispatcher | null = null;
  /** The requests that came in over the vessel's own presence channel or a surface leg, while each one stands. */
  const localAsks = makeLocalAskBook();
  /** Asks that arrived before the dispatcher stood, held in arrival order until it does. */
  const early: DaemonMsg_PlaceVerb[] = [];
  const takeAsk = (dispatcher: VerbDispatcher, msg: DaemonMsg_PlaceVerb): void => {
    const requestId = msg.requestId || newRequestId();
    // A re-send under a running id books nothing, so the running act keeps what it arrived with.
    if (dispatcher.holds(requestId)) return;
    // THE WORN FACE RIDES AS CARRIED: a watch names the face that bound it by `worn.presenter` (`watchFaceOf`); on the node only the
    // vessel's session door sets it. A browser island books a tab's `msg.worn` and `origin` as the holder hands them, so if a
    // browser island ever hosts sibling faces, the holder must strip or set `worn` and `origin` itself before this booking.
    if (placedAskIsLocal(msg)) localAsks.add({ requestId, action: msg.verb, args: msg.args, requestedBy: msg.requestedBy, origin: msg.origin === "surface" ? "surface" : "channel", ...(msg.asker ? { asker: msg.asker } : {}), ...(msg.chore ? { chore: msg.chore } : {}), ...(msg.worn ? { worn: msg.worn } : {}) });
    dispatcher.placeVerb({
      verb:        msg.verb,
      args:        msg.args,
      requestedBy: msg.requestedBy,
      requestId,
      ...(msg.targets   ? { targets:    msg.targets              } : {}),
      ...(msg.batchMode ? { batchMode:  msg.batchMode as BatchMode } : {}),
      ...(msg.fromUri   ? { fromUri:    msg.fromUri               } : {}),
      ...(msg.listenable? { listenable: msg.listenable            } : {}),
      ...(msg.effectKey ? { effectKey:  msg.effectKey             } : {}),
      ...(msg.face      ? { face:       msg.face                  } : {}),
    });
  };

  // The asks to main wait here until main answers; `post` binds with the island's context at its first ea.
  let _post: IslandContext["post"] = () => {};
  const delegations = makeDelegationBook((msg) => _post(msg));
  // THE ISLAND'S ACTOR DOOR: its Repo writes a worn face's change under an actor the vessel derives (`island-wear`).
  let _wear: IslandWearDoor | null = null;
  // THE REACH THIS DAEMON WIKI GIVES, by a mark no other life mints: a rotation composes this island afresh and turns every face's mark, and
  // a face that leaves turns its own alone. Each grant carries its face's mark (`wiki-grant`), and the vessel says whether it stands.
  const reachMark = crypto.randomUUID();
  const faceLeaves = (ctx: Pick<IslandContext, "repo">, left: string): void => {
    if (ctx.repo) turnRepoReach(ctx.repo, left);
    _post({ type: "daemon:reach-stands", mark: reachMark, left });
  };

  // The daemon island is a nameless cap stack: #has engine-watch + #has daemon-dispatch (the
  // VerbDispatcher + the daemon:* signal family). The dispatch cap below holds the
  // whole behavior but the engine-watch, which stands as its own shared cap.
  // A SLOT BINDING reads no engine: the daemon answers it over the composed context, before its own engine boots, the moment the
  // behavior's resolver can (under a face, once custody stands: the keyhive, its holder and the face's seat).
  const answerBinding = (msg: DaemonMsg_ResolveBindingRequest, ctx: ComposedIslandContext): void => {
    const { post } = ctx;
    if (!opts.resolveBinding) {
      post(mkDaemonResolveBindingResult({ requestId: msg.requestId, error: "no resolveBinding configured" }));
      return;
    }
    opts.resolveBinding(ctx, msg.fingerprint, msg.recipeTrace, msg.wikiSlug)
      .then((r) => post(mkDaemonResolveBindingResult({
        requestId: msg.requestId, ...(r.personalUrl ? { personalUrl: r.personalUrl } : {}), ...(r.draftUrl ? { draftUrl: r.draftUrl } : {}), ...(!r.personalUrl || !r.draftUrl ? { standing: true as const } : {}), ...(r.workingUrl ? { workingUrl: r.workingUrl } : {}),
        // The stood working document crosses WITH its name, so the vessel holds it before the mount reads it.
        ...(r.workingUrl && r.workingDoc ? { workingDoc: r.workingDoc } : {}),
        ...(r.writeSlot ? { writeSlot: r.writeSlot } : {}),
        ...(r.hat ? { hat: r.hat } : {}),
      })))
      .catch((err: unknown) => post(mkDaemonResolveBindingResult({
        requestId: msg.requestId, error: err instanceof Error ? err.message : String(err),
      })));
  };

  const dispatchCap: IslandCap = {
    name: "daemon-dispatch",
    onComposed(ctx: ComposedIslandContext) {
      opts.onComposed?.(ctx);
    },
    onComposedSignal(type: string, raw: unknown, ctx: ComposedIslandContext): boolean {
      if (type !== "daemon:resolve-binding-request") return false;
      answerBinding(raw as DaemonMsg_ResolveBindingRequest, ctx);
      return true;
    },
    async onWritable(ctx: IslandContext) {
      const outcome = await opts.onWritable?.(ctx) ?? { state: "standing" as const };
      if (outcome.state === "standing" && opts.onWritable) await writeLayerPointerStands(ctx);
      return outcome;
    },
    async onEa(ctx: IslandContext) {
      const { tw5, composite, post } = ctx;
      _post = post;
      // Every store over the island Repo's documents (`wearOf(repo)`) writes a worn face's change through this door.
      _wear = makeIslandWearDoor((msg) => _post(msg));
      if (ctx.repo) seatRepoWear(ctx.repo, _wear.door);
      if (ctx.repo) seatRepoReach(ctx.repo, reachMark);
      _post({ type: "daemon:reach-stands", mark: reachMark });
      // Resolve the verifier: the async factory (bootDaemonKeyhive over the daemon
      // composite, then the working-layer attach) wins; else a ready verifier; else none (delegated-verb path).
      const verifier = opts.verifierFactory ? await opts.verifierFactory(ctx) : opts.verifier;
      // No writer fires before the working layer stands: the wiki reads the re-seeded write-layer pointer first.
      await writeLayerPointerStands(ctx);
      // The ONE cap-gated daemon protocol seed (the isomorphic seed lift): Ui+Persona+Circle+Flow, once,
      // on the hook BOTH boots reach — so neither entry re-seeds. Gated on `runnableHulls` (absent → skip,
      // preserving old behavior for non-operator callers). Idempotent (each seed setTiddler-overwrites).
      if (opts.runnableHulls) seedDaemonProtocol(tw5, opts.runnableHulls, opts.faceIntents === true);
      const registry = new VerbTable();
      // The panel's six verbs, the store door's `promote-orphan` entry and the hand store's hand-only entries answer an ask that arrived on the surface path alone; every other
      // origin (a session call, a bag put, a synced ask) refuses by the verb's own code before anything routes to main.
      registry.handOnly(DAEMON_HAND_ONLY_CODES);
      // Sovereign-worker: the data-plane reactors register HERE, in-worker, over the
      // IslandContext (ctx.composite/ctx.repo) — so they ride the dispatcher's
      // verify-then-delegate gate FOR FREE (a gate a main-thread jobRegistry
      // lacks). Pool-touching reactors command main via ctx.post (daemon:evict-request).
      opts.wireWorkerVerbs?.(registry, ctx, (crossing, context) => _dispatcher!.routeGranted(crossing, context),
        (verb, args, context) => _dispatcher!.routeHouse(verb, args, context));
      // A verb's answers ride the island's answer store alone; an island granted none stands no dispatcher.
      _dispatcher = new VerbDispatcher({
        daemon:    composite,
        answers:   answersOf(ctx),
        registry,
        routeFn:  (invocation, signal, beside) => delegations.route(invocation, signal, beside),
        ...(opts.grantOf ? { grantOf: (slug: string, context: VerbContext, hat?: string) => opts.grantOf!(ctx, slug, context, hat) } : {}),
        ...(verifier ? { verifier } : {}),
        ...(opts.presenterOf ? { presenterOf: (inv: Verb) => opts.presenterOf!(inv, localAsks.has(inv)) } : {}),
        localOf: (inv: Verb) => localAsks.has(inv),
        surfaceOf: (inv: Verb) => localAsks.isSurface(inv),
        askerOf: (inv: Verb) => localAsks.askerOf(inv),
        choreOf: (inv: Verb) => localAsks.choreOf(inv),
        wornOf: (inv: Verb) => localAsks.wornOf(inv),
        // A synced ask names no speaker: its `requestedBy` stands unsigned.
        lineageOf: (inv: Verb) => {
          if (!localAsks.has(inv)) return undefined;
          const worn = localAsks.wornOf(inv);
          return opts.lineageOf?.(worn?.presenter ?? opts.presenterOf?.(inv, true) ?? inv.requestedBy, worn !== undefined) ?? undefined;
        },
        // A local id serves its own invocation alone: it retires once the verb concludes.
        onConcluded: (requestId) => localAsks.retire(requestId),
      });
      _dispatcher.start();
      for (const msg of early.splice(0)) takeAsk(_dispatcher, msg);
      // The daemon's verb OUT-path rides the kernel: `IslandKernel.bootTw5` forwards every `tm-verse-event` the
      // reaction router fires (a projected switcher click, a summon button) as ONE island `event`, for the daemon as
      // for every pool wiki; main's daemon-vm listener routes it to placeVerb. A forwarder here posts each summon a
      // second time and main places the verb twice.
      return () => {
        _dispatcher?.stop();
        _dispatcher = null;
      };
    },

    onSignal(type: string, raw: unknown, ctx: IslandContext): boolean {
      const { tw5, post } = ctx;
      if (type === "daemon:face-lit" || type === "daemon:face-drop" || type === "daemon:face-bags") {
        const msg = raw as DaemonMsg_FaceLit | DaemonMsg_FaceDrop | DaemonMsg_FaceBags;
        const atomKey = msg.type === "daemon:face-lit" ? msg.entry.atom.key : msg.atomKey;
        const op = msg.type === "daemon:face-lit" ? "lit" : msg.type === "daemon:face-bags" ? "bags" : "dropped";
        // A FACE'S MARK TURNS AS IT STARTS TO LEAVE AND AGAIN ONCE IT LEFT: a grant read between the two still found its provider.
        if (op === "dropped") faceLeaves(ctx, atomKey);
        void Promise.resolve().then(() => {
          if (!opts.onHostMessage) throw new Error("face handler unavailable");
          return opts.onHostMessage(msg, ctx);
        }).then(() => { if (op === "dropped") faceLeaves(ctx, atomKey); }).then(
          () => post({ type: "daemon:face-settled", atomKey, op, ok: true }),
          (error) => post({ type: "daemon:face-settled", atomKey, op, ok: false, reason: error instanceof Error ? error.message : String(error) }),
        );
        return true;
      }
      // THE VESSEL'S LOG RECORDS land in the worn face's daemon temp layer (`shore-log-island`); nothing answers.
      if (type === "daemon:shore-log") {
        void writeShoreLog(ctx, (raw as { records?: readonly unknown[] }).records ?? []);
        return true;
      }
      if (type === "daemon:place-verb") {
        const msg = raw as DaemonMsg_PlaceVerb;
        if (_dispatcher) takeAsk(_dispatcher, msg);
        else early.push(msg);
        return true;
      }

      // A CALLER THAT LEFT WITHDRAWS ITS ASK: a running handler's signal aborts; an ask still held early leaves unrun.
      if (type === "daemon:withdraw-verb") {
        const requestId = (raw as { requestId?: unknown }).requestId;
        if (typeof requestId !== "string" || requestId === "") return true;
        if (!dropEarly(early, requestId)) _dispatcher?.withdraw(requestId);
        return true;
      }

      if (type === "daemon:wear-actor-result") {
        _wear?.answer(raw as DaemonMsg_WearActorResult);
        return true;
      }

      if (type === "daemon:verb-result") {
        const msg = raw as DaemonMsg_VerbResult;
        // MAIN'S CHANGES FOR THE DELEGATED CALL fold into the island's tally before the answer resumes the call.
        addCallTouches(msg.requestId, readCallTouches(msg.touched));
        delegations.answer(msg.requestId, { ...(msg.error ? { error: msg.error } : {}), ...(msg.refusal !== undefined ? { refusal: msg.refusal } : {}), ...(msg.result ? { result: msg.result } : {}) });
        void post;
        return true;
      }

      if (type === "daemon:worldline-compare-request") {
        // Well 1, the ITC LIVE-READ — homed in THIS island VM (the cap-stack lifts whole, no
        // coordinator carve-out). The in-VM fn projects the registry from the carried edge-DAG +
        // answers the causal verdict; an unknown handle throws → a graceful `error` across the wire.
        const msg = raw as DaemonMsg_WorldlineCompareRequest;
        try {
          const $tw = (tw5 as { $tw?: { lares?: { worldlineCompareVm?: (i: { a: string; b: string; opens: unknown; closes?: unknown; root?: string }) => { order: string; uncertain?: readonly string[] } } } } | undefined)?.$tw;
          const fn = $tw?.lares?.worldlineCompareVm;
          if (!fn) {
            console.warn("[daemon-behavior] $tw.lares.worldlineCompareVm absent (plugin not loaded) — worldline-compare unavailable");
            post(mkDaemonWorldlineCompareResult({ requestId: msg.requestId, error: "worldlineCompareVm absent (plugin not loaded)" }));
          } else {
            const r = fn({
              a: msg.a, b: msg.b, opens: msg.opens,
              ...(msg.closes !== undefined ? { closes: msg.closes } : {}),
              ...(msg.root   !== undefined ? { root: msg.root }     : {}),
            });
            post(mkDaemonWorldlineCompareResult({ requestId: msg.requestId, order: r.order, ...(r.uncertain !== undefined ? { uncertain: r.uncertain } : {}) }));
          }
        } catch (err) {
          post(mkDaemonWorldlineCompareResult({ requestId: msg.requestId, error: err instanceof Error ? err.message : String(err) }));
        }
        return true;
      }

      if (type === "daemon:worldline-trajectory-request") {
        // Well 3 (THE CORE) + Well 4 (NULL-READY) — homed in THIS island VM. The in-VM fn orders the
        // handle's turns, joins the form-vectors the host shipped, and optionally rides the null
        // shuffle. Total (empty stubs → empty trajectory); a fault degrades to an `error`.
        const msg = raw as DaemonMsg_WorldlineTrajectoryRequest;
        try {
          const $tw = (tw5 as { $tw?: { lares?: { worldlineTrajectoryVm?: (i: { handle: string; stubs: unknown; joinForm?: boolean; includeNull?: boolean; seed?: number; window?: number }) => { trajectory: unknown; nullBaseline?: unknown } } } } | undefined)?.$tw;
          const fn = $tw?.lares?.worldlineTrajectoryVm;
          if (!fn) {
            console.warn("[daemon-behavior] $tw.lares.worldlineTrajectoryVm absent (plugin not loaded) — worldline-trajectory unavailable");
            post(mkDaemonWorldlineTrajectoryResult({ requestId: msg.requestId, error: "worldlineTrajectoryVm absent (plugin not loaded)" }));
          } else {
            const r = fn({
              handle: msg.handle, stubs: msg.stubs,
              ...(msg.joinForm    !== undefined ? { joinForm: msg.joinForm }       : {}),
              ...(msg.includeNull !== undefined ? { includeNull: msg.includeNull } : {}),
              ...(msg.seed        !== undefined ? { seed: msg.seed }               : {}),
              ...(msg.window      !== undefined ? { window: msg.window }           : {}),
            });
            post(mkDaemonWorldlineTrajectoryResult({
              requestId: msg.requestId,
              trajectory: r.trajectory,
              ...(r.nullBaseline !== undefined ? { nullBaseline: r.nullBaseline } : {}),
            }));
          }
        } catch (err) {
          post(mkDaemonWorldlineTrajectoryResult({ requestId: msg.requestId, error: err instanceof Error ? err.message : String(err) }));
        }
        return true;
      }

      if (type === "daemon:gate-verb-request") {
        // A SESSION'S FACE ENTRY MEETS THE ROUTED CLEARANCE ALONE: local, as the presenter the session door verified (read
        // through this island's presenter mapping), never placed and never dispatched, so no outcome follows; main runs
        // the entry once it clears. The clearance takes its locality as given, so no ask the island holds lends it.
        const msg = raw as DaemonMsg_GateVerbRequest;
        const dispatcher = _dispatcher;
        if (!dispatcher) {
          post(mkDaemonGateVerbResult({ requestId: msg.requestId, error: "the daemon's dispatcher does not stand yet" }));
          return true;
        }
        // The invocation never rests and never dispatches, so it carries no clock.
        const invocation = {
          title: `${VERB_URI_PREFIX}${msg.requestId}`, requestId: msg.requestId, action: msg.verb, args: msg.args,
          requestedBy: msg.requestedBy, requestedAt: "", targets: [], batchMode: "best-effort" as const, status: "pending" as const,
        } as Verb;
        const presenter = opts.presenterOf ? opts.presenterOf(invocation, true) : msg.requestedBy;
        dispatcher.clearRouted(invocation, { local: true, presenter }).then(
          () => post(mkDaemonGateVerbResult({ requestId: msg.requestId })),
          (err: unknown) => post(mkDaemonGateVerbResult({ requestId: msg.requestId, error: err instanceof Error ? err.message : String(err) })),
        );
        return true;
      }

      if (type === "daemon:resolve-binding-request") { answerBinding(raw as DaemonMsg_ResolveBindingRequest, ctx); return true; }

      return false;
    },
  };

  // The daemon's #has stack: dispatch (AUTHORITY plane) + engine-watch + the IDEMPOTENT capture
  // cap (FLOW plane — the bound operator's session-capture duty). dispatch onEa runs first (LIFO
  // teardown stops it last); the capture cap tears down first (final flush, then dispose). The
  // capture cap stays a DISTINCT #has unit — it never gates authz; the master cut holds at the cap
  // shore, not the worker. Inert when no sink is wired (makeCaptureEngine absent) — every daemon
  // carries the cap; whether it breathes depends on a wired sink + feed.
  return composeIsland([
    // A person's hand in the daemon surface lands on the same boundary a pool wiki's does; claims nothing, stands first.
    hasHandBoundary(),
    dispatchCap,
    // Inherit the wiki's render cap — inert until a worker entry wires onBoot (mountProjection), at which
    // point the daemon surfaces like any pinned wiki (same VM, same path).
    hasProjection(opts.onBoot),
    hasEngineWatch(),
    // A page opens this wiki by its port, over the bags it may see alone. A vessel that names none opens no page here.
    ...(opts.shownTo ? [hasFencedPort(opts.shownTo)] : []),
    // A marked source renders into a live tiddler of its own, on the daemon wiki as on a pool wiki.
    hasRenderedTiddlers(),
    // The triad stands here as in every wiki: the `wire` pass delivers and crosses by grant; this island answers to `default`.
    hasTriad({ space: "default" }),
    hasIslandBook(),
    // The daemon's own roads publish their waves to the herm, as a pool wiki's do.
    hasWaveShore(),
    hasCapture({
      ...(opts.makeCaptureEngine ? { makeEngine: opts.makeCaptureEngine } : {}),
    }),
    // The composition's close reaches what the caller stood over this island (its engine pools drain their owed saves).
    ...(opts.onHooAnu ? [{ onHooAnu: opts.onHooAnu }] : []),
  ]);
}

/** One placed ask, as the local book reads it: its id and the act it names. */
export interface LocalAsk {
  readonly requestId: string; readonly action: string; readonly args: unknown; readonly requestedBy: string; readonly origin?: "channel" | "surface";
  /** The asker's hand the vessel's door read (`DaemonMsg_PlaceVerb.asker`); booked with the act, lent to no other. */
  readonly asker?: Hand;
  /** The chore's receipt mark the vessel's door built (`DaemonMsg_PlaceVerb.chore`); the outcome carries it. */
  readonly chore?: ChoreReceiptMark;
  /** The face a session wore (`DaemonMsg_PlaceVerb.worn`); booked with the act, lent to no other. */
  readonly worn?: SessionWorn;
}

/**
 * THE LOCAL ASKS, each the exact invocation the vessel's channel or a surface leg placed, standing only while it does
 * (Sol's reads): an id lends locality only to the act placed under it (its verb, its args, its claim), and retires once
 * its verb concludes, so a summons reusing or overwriting an id reads as the synced claim it is. Kept to a
 * bound; an evicted id reads non-local, which refuses rather than lends.
 */
/**
 * The verbs the daemon island answers to a hand's surface gesture alone, each with the code it refuses under elsewhere: the promote panel's
 * six, the store door's `promote-orphan`, and the hand store's three that set or issue (`lei-show` stays open). A session-cleared face entry
 * passes (the socket already refused a seat); a channel ask, a bag put and a synced ask refuse by code.
 */
export const DAEMON_HAND_ONLY_CODES: Readonly<Record<string, string>> = { ...PROMOTE_PANEL_HAND_CODES, "promote-orphan": handCodeOf("promote-orphan")!, ...HAND_STORE_VERB_HAND_CODES,
};

export function makeLocalAskBook(bound = 4096): {
  add(ask: LocalAsk): void;
  has(ask: LocalAsk): boolean;
  isSurface(ask: LocalAsk): boolean;
  askerOf(ask: LocalAsk): Hand | undefined;
  choreOf(ask: LocalAsk): ChoreReceiptMark | undefined;
  wornOf(ask: LocalAsk): SessionWorn | undefined;
  retire(requestId: string): void;
} {
  const acts = new Map<string, { act: string; origin?: "channel" | "surface"; asker?: Hand; chore?: ChoreReceiptMark; worn?: SessionWorn }>();
  const actOf = (ask: LocalAsk): string => canonicalJson([ask.action, JSON.parse(JSON.stringify(ask.args ?? {})), ask.requestedBy]);
  return {
    add: (ask) => { acts.delete(ask.requestId); acts.set(ask.requestId, { act: actOf(ask), ...(ask.origin ? { origin: ask.origin } : {}), ...(ask.asker ? { asker: ask.asker } : {}), ...(ask.chore ? { chore: ask.chore } : {}), ...(ask.worn ? { worn: ask.worn } : {}) }); if (acts.size > bound) acts.delete(acts.keys().next().value as string); },
    has: (ask) => acts.get(ask.requestId)?.act === actOf(ask),
    isSurface: (ask) => { const entry = acts.get(ask.requestId); return entry?.origin === "surface" && entry.act === actOf(ask); },
    askerOf: (ask) => { const entry = acts.get(ask.requestId); return entry !== undefined && entry.act === actOf(ask) ? entry.asker : undefined; },
    choreOf: (ask) => { const entry = acts.get(ask.requestId); return entry !== undefined && entry.act === actOf(ask) ? entry.chore : undefined; },
    wornOf: (ask) => { const entry = acts.get(ask.requestId); return entry !== undefined && entry.act === actOf(ask) ? entry.worn : undefined; },
    retire: (requestId) => { acts.delete(requestId); },
  };
}

export function placedAskIsLocal(msg: Pick<DaemonMsg_PlaceVerb, "origin">): boolean { return msg.origin === "channel" || msg.origin === "surface"; }

/** A withdrawn id leaves the early queue whole: a re-send before the dispatcher stood may have queued it twice. Answers whether any left. */
export function dropEarly(early: { requestId?: string }[], requestId: string): boolean {
  const before = early.length;
  for (let i = early.length - 1; i >= 0; i--) if (early[i]!.requestId === requestId) early.splice(i, 1);
  return early.length < before;
}
