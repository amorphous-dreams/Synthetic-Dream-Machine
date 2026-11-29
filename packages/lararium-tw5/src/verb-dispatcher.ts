/**
 * verb-dispatcher — daemon-VM verb dispatcher for the lararium causal island.
 *
 * Subscription model (dual-path):
 *
 *   LOCAL path  — in-process callers use placeVerb(wiki, opts) to write a
 *                 volatile invocation tiddler at lararium.local.vm/verbs/<id>
 *                 directly to the daemon TW5 wiki. The dispatcher watches wiki
 *                 change events and picks these up immediately.
 *
 *   REMOTE path — a verb-summons tiddler at bags/control/summons/<id> lands in the
 *                 vessel's control document (`control-home`). IslandAdaptor flows
 *                 it into the TW5 wiki. The dispatcher's Automerge subscriber
 *                 sees the summons, calls placeVerb() to create the volatile
 *                 invocation, then tombstones the summons tiddler.
 *                 The summons carries edge transport, not durable coordination state.
 *
 * Outcome flow: handler result → concludeVerb → the control store (the vessel's control document, no recipe layer and
 *   no mirror, sealed under the lit face) → bags/control/outcomes/<id> in Automerge.
 *   Durable shared meaning begins at the outcome, not at the summons.
 *
 * Daemon-only law: ONLY the daemon VM runs a VerbDispatcher. Pinned wiki and
 *   warm/cold wikis are content surfaces — they do not dispatch.
 *
 * Federation model: every lararium vessel runs its own daemon VM + VerbDispatcher.
 *   Invocations are vessel-local scratch. Outcomes sync to all vessels via Automerge.
 *   Vessels coordinate through shared outcome space, not shared invocation queues.
 *
 * Reaction Engine note (UEFN / kumu):
 *   When the Verse-inspired ReactionEngine matures, this dispatcher pattern
 *   federates across causal-island bounds. VerbReactor signatures are pure
 *   (args, context) → result — already ReactionEngine-compatible.
 *
 * Architecture laws:
 *   - TW5 vm primacy: handlers may invoke vm action-widgets.
 *   - Web3 law: no HTTP/RPC control plane. Coordination is TW5 wiki events + CRDT sync.
 *   - Capability hooks: ctx.cap is bound per-invocation to requestedBy DID.
 *
 * Isomorphic: no Node or browser platform APIs. Runs in any sovereign Worker.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/verb-dispatcher
 */

import {
  type Verb,
  type VerbTargetResult,
  parseVerb,
  VERB_URI_PREFIX,
  OUTCOME_URI_PREFIX,
  SUMMONS_URI_PREFIX,
  verbInputDigest,
} from "@lararium/mesh/verb-tiddler";
import { type ChoreReceiptMark } from "@lararium/mesh/chore-ask";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import { type CapabilityVerifier } from "@lararium/mesh/capability";
import { type LarTiddlerChange } from "@lararium/mesh/tiddler-store";
import { wikiSlugOfBag } from "@lararium/mesh/surface-recipe-door";
import { ControlHomeUnavailable, answerRingOf } from "@lararium/mesh/control-home";
import type { Hand } from "@lararium/mesh/session-contract";
import { dispatchVerb, placeVerb, copyEffectOutcome, writeOutcome, removeVerb, isVisitResults, EFFECT_URI_PREFIX } from "./verb-vm.js";
import type { TW5Engine } from "./tw5-vm.js";
import { heedSummons } from "./verb-summons.js";
import type { SummonsRequest } from "./verb-summons.js";
import { runLocalVerb, gateRoutedVerb, refuseSeatCanonRouted, RoutedCapDenied, makeCapVerify, routedAddressesWiki, routedWikiSlug } from "./verb-local-dispatch.js";
import { callOfSigil, dryUnwalked, hostAnswer, isCallSigil, isDryPlan, muAnswer, planCall, reactorArgs, seatVerbOf, stampAnswer, unhandled, voicedAnswer, voicedRefusal, type CallPlan, type CallReader, type CallSeat, type CallVoice, type MacroCallParse } from "./modules/call.js";
import { dryDepthOf } from "./modules/mu.js";
import { surfaceOf } from "./affordance-read.js";

export interface VerbContext {
  readonly daemon: CompositeStore;
  readonly invocation: Verb;
  readonly signal?: AbortSignal;
  /** Who the verb presents as (the capability's presenter); absent where no dispatcher named one. */
  readonly presenter?: string;
  /** True for a verb the vessel's own presence channel took; absent or false for a synced summons. */
  readonly local?: boolean;
  readonly surface?: boolean;
  /**
   * The face a session wore, as the vessel's main thread booked it when it placed the ask: the face's ordinal on this
   * vessel and the presenter the session door verified. Absent for every ask that rode no session; never read off a
   * delegate, a payload or a tiddler.
   */
  readonly worn?: SessionWorn;
  /**
   * The asker's hand (`seat`, `cli`, `tab`), as the vessel's own door read it and the island booked it with the act. Absent
   * for an ask no door read (a synced summons, content). A house canon write door refuses a `seat` asker by name
   * (`seat-canon-reach`); never read off args, a payload or a tiddler.
   */
  readonly asker?: Hand;
  readonly cap:   (access: import("@lararium/mesh/capability").CapabilityAccess, bagUrl: string) => Promise<import("@lararium/mesh/capability").CapabilityVerifyResult>;
}

/** What a session wore: its face's ordinal on this vessel, the presenter its door verified, and the PersonaGroup the
 *  vessel's worn face maps the ordinal to (absent where it maps none). A tool-door write names the group on its origin
 *  (`ChangeOrigin.face`), so it lands under the actor that face derives. */
export interface SessionWorn { readonly ordinal: number; readonly presenter: string; readonly group?: string }

/** The face a write's origin names for this verb's worn face: its group, or nothing where the ask rode no session or
 *  the vessel mapped its ordinal to no group (the write then rides the engine's actor). */
export function wornOrigin(worn: SessionWorn | undefined): { readonly face?: string } {
  return typeof worn?.group === "string" ? { face: worn.group } : {};
}

export type VerbReactor = (
  args:    Readonly<Record<string, unknown>>,
  context: VerbContext,
) => Promise<Record<string, unknown>>;

/**
 * What a verb tells the SURFACES about itself — the metadata a projection needs, held beside the handler
 * rather than in a second list somewhere.
 *
 * A surface that keeps its own catalogue drifts from the plane it claims to expose, and drift of that kind
 * never announces itself: it shows up as a verb an agent can reach and a human cannot, or the reverse. So a
 * verb declares its surfaces HERE, once, and every projection reads that declaration.
 */
export interface VerbSpec {
  /** One line, shown by whichever surface renders it. */
  readonly summary: string;
  /**
   * Which projections MAY expose this verb. Held open-ended on purpose — a CLI and an agent surface are the
   * two standing today, and a wiki face or a remote face costs a string rather than a redesign.
   */
  readonly surfaces: readonly string[];
  /**
   * TRUE when performing this verb HOLDS A KEY.
   *
   * An agent surface may COMPOSE such an act into a presentable artifact and MUST NEVER execute it: the
   * signing hand stays the human's. The pattern already runs twice in this house — `nexus accept-carriage`
   * mints a token a human carries to a kahu, and a seal roll opens only on a card a live human reads in.
   * Marking it here turns that convention into something a projection can enforce.
   */
  readonly signs?: boolean;
}

/** The surfaces standing today. A projection names its own; nothing here forbids a third. */
export const VERB_SURFACE = { cli: "cli", agent: "agent" } as const;

/** What any table's entry must tell a projection about itself. */
export interface SurfaceDeclared {
  readonly surfaces?: readonly string[];
  readonly signs?:    boolean;
}

/**
 * PROJECT any declaring table onto one surface — the four decisions, held in ONE place.
 *
 * Two tables stand (the CLI's commands run in-process at a terminal; the daemon's verbs route through the
 * VM into a vessel) and they must not merge — but the RULES for reading them must, or the two projections
 * drift on exactly the questions that matter: what an undeclared entry defaults to, whether a key-holding
 * act may execute, and what order a face renders in. Written twice, those answers diverge silently.
 *
 *   · an entry declaring nothing reaches `cli` alone — nothing reaches an agent until a hand declares it
 *   · `executableOnly` drops key-holding acts, so an agent face cannot reach one by accident
 *   · the result sorts by name, so a consuming face renders without re-deriving an order
 */
export function projectOntoSurface<T>(
  items: readonly T[],
  read: (item: T) => (SurfaceDeclared & { readonly name: string }) | undefined,
  surface: string,
  executableOnly = false,
): readonly T[] {
  return items
    .map((item) => ({ item, d: read(item) }))
    .filter((e): e is { item: T; d: SurfaceDeclared & { name: string } } => e.d !== undefined)
    .filter((e) => (e.d.surfaces ?? [VERB_SURFACE.cli]).includes(surface))
    .filter((e) => !(executableOnly && e.d.signs === true))
    .sort((a, b) => a.d.name.localeCompare(b.d.name))
    .map((e) => e.item);
}

/** A table's one fence: what it checks, and the verbs it leaves open, each with its reason. */
export interface VerbFence {
  /** Runs before every fenced verb; a throw refuses the verb before its handler reads anything. */
  readonly check: (verbName: string, context: VerbContext) => void;
  /** The verbs the check never runs before, each mapped to its one-line reason. */
  readonly open: Readonly<Record<string, string>>;
  /** Runs every verb, open or fenced, once past the check: the fence's owner may hold what the verb uses until it settles. */
  readonly span?: (context: VerbContext, run: () => Promise<Record<string, unknown>>) => Promise<Record<string, unknown>>;
}

export class VerbTable {
  private readonly handlers = new Map<string, VerbReactor>();
  private readonly specs    = new Map<string, VerbSpec>();
  private readonly seats    = new Map<string, CallSeat>();
  private fenceOf: VerbFence | null = null;
  private handCodes: Readonly<Record<string, string>> | null = null;

  handOnly(codes: Readonly<Record<string, string>>): void {
    if (this.handCodes) throw new Error("[verb-dispatcher] hand-only codes already set");
    this.handCodes = { ...codes };
  }

  private admitHand(verbName: string, context: VerbContext): void {
    const code = this.handCodes?.[verbName];
    if (code && context.surface !== true) throw Object.assign(new Error(code), { reason: code });
  }

  /**
   * Register a verb, optionally declaring what the surfaces should know about it.
   *
   * The spec stays OPTIONAL so a verb may exist without reaching any surface — an internally-routed act is
   * a legitimate thing, and forcing every one of them to declare a summary would invite meaningless ones.
   * An undeclared verb simply projects nowhere, which reads as the honest default: a surface exposes what
   * asked to be exposed, never everything it can see.
   */
  register(verbName: string, handler: VerbReactor, spec?: VerbSpec): void {
    if (this.handlers.has(verbName)) {
      throw new Error(`[verb-dispatcher] duplicate handler for "${verbName}"`);
    }
    this.handlers.set(verbName, handler);
    if (spec) this.specs.set(verbName, spec);
  }

  /**
   * THE FENCE DENIES BY DEFAULT. `check` runs on the context of every verb, registered before or after this call,
   * except the verbs `open` names, each with the reason it touches nothing the fence keeps. A verb nobody named
   * stands fenced, so a new verb chooses by joining the open list with its reason. One fence per table.
   */
  fence(fence: VerbFence): void {
    if (this.fenceOf) throw new Error("[verb-dispatcher] this table already stands a fence");
    this.fenceOf = fence;
  }

  /** True when the fence's check runs before this registered verb. */
  fenced(verbName: string): boolean {
    return this.fenceOf !== null && this.handlers.has(verbName) && !Object.hasOwn(this.fenceOf.open, verbName);
  }

  /** Run the fence's check for a registered verb on a path that answers without its handler (an effect's replay). */
  admit(verbName: string, context: VerbContext): void {
    this.admitHand(verbName, context);
    if (this.fenceOf && this.fenced(verbName)) this.fenceOf.check(verbName, context);
  }

  admitRouted(verbName: string, context: VerbContext, checkFence = true): void {
    this.admitHand(verbName, context);
    if (checkFence && this.fenceOf && !Object.hasOwn(this.fenceOf.open, verbName)) this.fenceOf.check(verbName, context);
  }

  get(verbName: string): VerbReactor | undefined {
    const inner = this.handlers.get(verbName);
    const fence = this.fenceOf;
    if (!inner) return inner;
    const fenced = this.fenced(verbName);
    const span = fence?.span;
    return async (args, context) => {
      this.admitHand(verbName, context);
      if (fenced) fence!.check(verbName, context);
      return span ? span(context, () => inner(args, context)) : inner(args, context);
    };
  }
  has(verbName: string): boolean { return this.handlers.has(verbName); }

  /**
   * REGISTER BY ADDRESS (comms-ux-enacts landing 4): the one address-to-reactor registry `call` dispatches through. A seat
   * names the daemon verb that answers the affordance address (`lar:///engine.record.reads` → `tiddler-get`), the params whose
   * reactor spelling breaks the camelCase rule, and any fold. One address takes one seat; the verb may register before or after.
   */
  answer(address: string, seat: CallSeat | string): void {
    if (this.seats.has(address)) throw new Error(`[verb-dispatcher] duplicate seat for "${address}"`);
    this.seats.set(address, typeof seat === "string" ? { verb: seat } : seat);
  }

  /** The seat registered for an address, or undefined. */
  seatOf(address: string): CallSeat | undefined { return this.seats.get(address); }

  /** Every address the registry seats, sorted. */
  addresses(): readonly string[] { return [...this.seats.keys()].sort(); }
  list(): readonly string[] { return [...this.handlers.keys()].sort(); }

  /** What a verb declared, or undefined when it declared nothing. */
  spec(verbName: string): VerbSpec | undefined { return this.specs.get(verbName); }

  /**
   * PROJECT the plane onto one surface — the verbs that declared it, in a stable order.
   *
   * This reads over what the vessel actually COMPOSED. A verb whose provider cap never composed never
   * registered, so it cannot project — capability-degradation reaching the surface for free, with no
   * per-vessel allowlist to maintain and none to fall out of date. A Herm exposes less than a hearth
   * because it composed less, and nobody wrote that down anywhere.
   */
  project(surface: string, executableOnly = false): readonly { readonly verb: string; readonly spec: VerbSpec }[] {
    const rows = this.list().map((verb) => ({ verb, spec: this.specs.get(verb) }));
    return projectOntoSurface(rows, (r) => r.spec ? { ...r.spec, name: r.verb } : undefined, surface, executableOnly)
      .filter((r): r is { verb: string; spec: VerbSpec } => r.spec !== undefined);
  }

  /**
   * The verbs a surface may EXECUTE, as against merely compose. Identical to `project` except that
   * key-holding acts drop out — so an agent surface built from this cannot reach a signing verb even by
   * accident, and reaching one takes a deliberate call to `project` plus a deliberate compose-only path.
   */
  projectExecutable(surface: string): readonly { readonly verb: string; readonly spec: VerbSpec }[] {
    return this.project(surface, true);
  }
}

/**
 * RUN ONE BOUND PLAN through the registry: the seat's verb, wrapped by its own fence and hand (`VerbTable.get`), answers with the
 * plan's params in the reactor's spellings. An address no seat answers refuses `affordance-unhandled` with a cure.
 * A dry carry (landing 7) reaches only a seat that names `dry`; any other refuses `mu-cell-empty` naming the plain call.
 */
export async function runPlan(table: VerbTable, plan: CallPlan, ctx: VerbContext): Promise<Record<string, unknown>> {
  const seat = table.seatOf(plan.address);
  if (seat === undefined && plan.act !== undefined) return runCarrierAct(table, plan, ctx);
  if (seat === undefined) throw unhandled(plan);
  // A DRY CARRY REACHES ONLY A SEAT THAT WALKS A DRY PATH (landing 7): any other refuses and names the plain call, so a layer
  // that tables a dry cell on a door with no preview still lands no write.
  if (isDryPlan(plan) && seat.dry !== true) throw dryUnwalked(plan);
  // A SEAT MAY CHOOSE ITS VERB BY THE CALL'S ARGS (landing 6): a get with `meme` and no title lists the families.
  const args = reactorArgs(plan.params, seat);
  const reactor = table.get(seatVerbOf(seat, args));
  if (reactor === undefined) throw unhandled(plan);
  return reactor(args, ctx);
}

/**
 * A CARRIER'S OWN ACT (comms-ux-enacts landing 13): an address no seat answers, whose skin row names `acts/<title>`, runs that
 * action tiddler through the registry's `carrier-act` reactor, live on the named recipe's engine under the caller's face; the
 * bound params ride as its variables (the container and the depth stay the call's own). A dry carry runs it over a capture
 * view and lands nothing. A registry seating no `carrier-act` answers `affordance-unhandled`, as an address with no act does.
 */
async function runCarrierAct(table: VerbTable, plan: CallPlan, ctx: VerbContext): Promise<Record<string, unknown>> {
  const reactor = table.get("carrier-act");
  if (reactor === undefined) throw unhandled(plan);
  const { recipe, bag: _bag, mu: _mu, ...params } = plan.params;
  const dry = isDryPlan(plan) && plan.mu !== undefined ? dryDepthOf(plan.mu.carry) : null;
  return reactor({ ...(typeof recipe === "string" && recipe !== "" ? { recipe } : {}), act: plan.act, address: plan.address, params, ...(dry !== null ? { dry } : {}) }, ctx);
}

/** Where the daemon `call` reads: the reader view of the recipe a call's params name, and the engine's own macro-call parser. */
export interface CallSource {
  readerOf(ctx: VerbContext, params: Readonly<Record<string, unknown>>): CallReader | Promise<CallReader>;
  readonly parse?: MacroCallParse | undefined;
  /** The machina's voice (landing 21): the renderer and floor Iris-Sprite's templates read through; absent, the plain words stand. */
  readonly voice?: CallVoice | undefined;
  /** The host's clock seam: the time a `takes/time needs/always` arg left unnamed reads, as testimony (bindCall). Absent, none stamps. */
  readonly now?: (() => string) | undefined;
}

/** THE CALL HOST'S CLOCK SEAM: the one wall-clock read a call takes, the time an act happened, handed to CallSource.now. */
export const callHostNow = (): string => new Date().toISOString();

/** The host's seat of the registry inside a wiki VM (`$tw.lares.callDoor`): each plan runs under one context. */
export const callDoorOf = (table: VerbTable, ctx: VerbContext) => (plan: CallPlan): Promise<Record<string, unknown>> => runPlan(table, plan, ctx);

/**
 * THE DAEMON VERB `call` (comms-ux-enacts landing 4): `{verb, params, surface?}`. The verb word, skin spelling or address
 * resolves through the live routes the reader's stack spells, the params bind against the live `#/takes` (`planCall`), and
 * the plan runs through the registry (`runPlan`); a carrier whose door the host runs answers `handler/host` with its bound
 * params. Every answer names the carrier that shaped it (`carrier/ bag/ base/` on the has line).
 *
 * A SIGIL GOES IN (landing 5): `{sigil: "<<~ lares get=`…`>>"}` stands for `{verb, params}`, read by the engine's own macro-call
 * parser (`source.parse`); params given beside it fill what the sigil leaves out.
 *
 * THE NAMED RECIPE'S STACK DECIDES: each call reads its carriers over the reader view of the recipe its params name (`recipe`,
 * else `default`), so a carrier seated in that wiki's working layers shapes the call and one the caller's face may not read
 * shapes none. The operator's stack decides per recipe (mutability at the root).
 *
 * THE HAND STAYS AT THE DOOR: a seated address runs through `VerbTable.get`, so a hand-only verb refuses every ask that did
 * not arrive on a hand's own path by its own code, whatever the carrier's `#/gate` or `#/skins` rows say and whatever grants
 * the asker holds. A carrier describes; it never grants.
 *
 * THE MACHINA'S VOICE (landing 21): the answer carries its human line (`human`) and a call refusal its line, each rendered
 * through Iris-Sprite's templates over the same reader view (`source.voice`).
 */
export function makeCallReactor(table: VerbTable, source: CallSource): VerbReactor {
  return async (args, ctx) => {
    const raw = args["params"];
    let params = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    let verb = typeof args["verb"] === "string" ? args["verb"].trim() : "";
    const sigil = typeof args["sigil"] === "string" ? args["sigil"] : (isCallSigil(verb) ? verb : "");
    if (sigil !== "") {
      const read = callOfSigil(sigil, source.parse);
      verb = read.word;
      params = { ...params, ...read.params };
    }
    if (verb === "") throw new Error("call: name args.verb (a verb word, a skin spelling or an affordance address) or args.sigil (a whole call sigil)");
    const surface = surfaceOf(typeof args["surface"] === "string" ? args["surface"] : "console");
    const reader = await source.readerOf(ctx, params);
    try {
      const plan = planCall(reader, verb, params, surface, source.now);
      const receipt = reader.receiptOf(plan.carrier);
      const answer = plan.host ? hostAnswer(plan, receipt) : muAnswer(stampAnswer(await runPlan(table, plan, ctx), plan.address, receipt), plan);
      return await voicedAnswer(answer, reader, source.voice);
    } catch (fault) {
      throw await voicedRefusal(fault, reader, source.voice);
    }
  };
}

export interface VerbDispatcherOptions {
  readonly daemonVm:   TW5Engine;
  readonly daemon:    CompositeStore;
  /**
   * The vessel's CONTROL document as a store (`controlStoreOf`): the summons this dispatcher heeds, the outcome ledger and
   * effect index it writes and reads. No recipe composes it and no mirror names it, so no control record reaches a
   * projected layer by placement.
   */
  readonly control:   CompositeStore;
  readonly registry:  VerbTable;
  readonly verifier?: CapabilityVerifier;
  /** Who a verb presents as. Absent: the invocation's own `requestedBy`. The one place every cap check resolves it. */
  readonly presenterOf?: (invocation: Verb) => string;
  /** True for a verb the vessel's own presence channel took; the verifier reads it as `channel: "local"`. */
  readonly localOf?: (invocation: Verb) => boolean;
  readonly surfaceOf?: (invocation: Verb) => boolean;
  /** The asker's hand the island booked for this exact act; absent where no door read one. */
  readonly askerOf?: (invocation: Verb) => Hand | undefined;
  /** The chore's receipt mark the island booked for this exact act; the outcome carries it. Absent where none. */
  readonly choreOf?: (invocation: Verb) => ChoreReceiptMark | undefined;
  /** The face a session wore, as the island booked it with this exact act; absent for every ask that rode no session. */
  readonly wornOf?: (invocation: Verb) => SessionWorn | undefined;
  /** Route a verb to main. `signal` aborts when the dispatcher gives up on the ask (a mount that timed out), so the router drops what it holds for it. */
  readonly routeFn?:  (invocation: Verb, signal?: AbortSignal) => Promise<Record<string, unknown>>;
}

export class VerbDispatcher {
  private unsubWiki:      (() => void) | null = null;
  private unsubAutomerge: (() => void) | null = null;
  private readonly inFlight = new Set<string>();
  private readonly inFlightAbort = new Map<string, AbortController>();
  private readonly seenSummons = new Set<string>();
  /**
   * Effect dedup (D1, P2.5 iter 4) — one chained promise per effectKey. A second attempt
   * under a NEW requestId with the SAME effectKey finds this entry and chains onto it
   * (awaits the first, THEN re-reads the effect index) rather than racing it — see
   * `dispatchWithEffectDedup` below. Cleared once the chain it names has settled.
   */
  private readonly inFlightEffect = new Map<string, Promise<void>>();

  constructor(private readonly opts: VerbDispatcherOptions) {}

  /** Settles when the startup scan of persisted summons has heeded every pending record. */
  startupScan: Promise<void> = Promise.resolve();

  private async scanSummons(): Promise<void> {
    const titles = (await this.opts.control.listVisible()).filter((title) => title.startsWith(SUMMONS_URI_PREFIX));
    for (const title of titles) {
      if (!this.unsubAutomerge) return;
      const top = await this.opts.control.resolveTopmost(title);
      if (!top) continue;
      await this.receiveSummons({
        title,
        record: top.record,
        origin: { kind: "crdt-remote", edgeIsland: "startup-replay" },
        bag: top.bagId,
      });
    }
  }

  private receiveSummons(change: LarTiddlerChange): Promise<void> {
    return heedSummons(change, {
      control: this.opts.control,
      isInFlight: (requestId) => this.inFlight.has(requestId),
      seenRequestIds: this.seenSummons,
      placeVerb: (invocation) => { this.placeVerb(invocation); },
    });
  }

  /** Run the invocation's handler — local registry first, else the verify-then-delegate
   *  route to main, else a "no handler" refusal. Shared by the plain-dispatch path and
   *  the effect-dedup "run fresh" path (both end up calling exactly this). */
  private async runHandler(invocation: Verb, signal?: AbortSignal): Promise<Record<string, unknown>> {
    if (this.opts.registry.has(invocation.action)) {
      return runLocalVerb(invocation, {
        daemon:   this.opts.daemon,
        registry: this.opts.registry,
        ...(signal ? { signal } : {}),
        ...(this.opts.verifier ? { verifier: this.opts.verifier } : {}),
        ...(this.opts.presenterOf ? { presenterOf: this.opts.presenterOf } : {}),
        ...(this.opts.localOf ? { localOf: this.opts.localOf } : {}),
        ...(this.opts.surfaceOf ? { surfaceOf: this.opts.surfaceOf } : {}),
        ...(this.opts.askerOf ? { askerOf: this.opts.askerOf } : {}),
        ...(this.opts.wornOf ? { wornOf: this.opts.wornOf } : {}),
      });
    }
    if (this.opts.routeFn) {
      await this.clearRouted(invocation);
      return this.opts.routeFn(invocation);
    }
    throw new Error(`no handler registered for "${invocation.action}"`);
  }

  /**
   * THE CLEARANCE A ROUTED VERB MEETS before main runs it under this island's trust: the fence, for a wiki-addressing
   * envelope or an ask that did not arrive local, then the capability. A refusal throws. The delegate route meets it
   * before it posts to main, and a session's face row meets it alone (`daemon:gate-verb-request`) before main runs
   * the row as the session's face, its answer on the socket.
   */
  async clearRouted(invocation: Verb, given?: { readonly local: boolean; readonly presenter: string }): Promise<void> {
    // A face row's clearance (`given`) comes from the session door, whose socket already refused a seat's hand-only act, so it carries the
    // hand mark; a PLACED ask has no `given` and must have arrived on the surface path for a hand-only verb to pass.
    // A face row's clearance names its locality and presenter itself (the session door verified both), so no ask the
    // island holds ever lends or borrows them.
    const presenter = given?.presenter ?? this.opts.presenterOf?.(invocation) ?? invocation.requestedBy;
    const local = given?.local ?? this.opts.localOf?.(invocation) === true;
    // A wiki-addressing envelope meets the fence by its presenter. Any other routed ask that did not arrive local (a
    // synced summons, content) names no presenter that can wear a face here, so the fence reads it as naming none.
    this.opts.registry.admitRouted(invocation.action, { daemon: this.opts.daemon, invocation, ...(local ? { presenter } : {}), local, surface: given !== undefined || this.opts.surfaceOf?.(invocation) === true, cap: makeCapVerify(this.opts.verifier, presenter, local) }, routedAddressesWiki(invocation) || !local);
    // A face row (`given`) rides a session the door cleared; a placed ask carries the asker the island booked with it.
    if (given === undefined) refuseSeatCanonRouted(invocation, this.opts.askerOf?.(invocation));
    // Verify-then-delegate: the keyholder worker gates the cap BEFORE
    // routing to main; main then trusts the worker→main channel as the
    // capability (project_verification_placement). Enforced only when a
    // real verifier exists; a pre-sovereign/test island (no verifier)
    // routes as before.
    if (!this.opts.verifier) return;
    try {
      await gateRoutedVerb(invocation, this.opts.verifier, presenter, local);
    } catch (refusal) {
      // THE MOUNT FOLLOWS THE CAP'S OWN WORD. A working slot's cap mints at its wiki's first mount, so the one denial
      // that asks for a mount reads `bag not registered` for a slot of the wiki the act aims at: a presenter the
      // verifier denies for any other reason (no face, no grant) never reaches a mount, and the fence ran before.
      const slug = routedWikiSlug(invocation);
      const unregistered = refusal instanceof RoutedCapDenied && refusal.kind === "bag-not-registered" ? refusal.bagUrl : undefined;
      if (!slug || !unregistered || wikiSlugOfBag(unregistered) !== slug) throw refusal;
      await this.mountAimedWiki(slug, invocation);
      await gateRoutedVerb(invocation, this.opts.verifier, presenter, local);
    }
  }

  /**
   * W27: an act aimed at a wiki no island mounts asks the vessel to mount it, and refuses by name when the mount cannot
   * stand. It follows the fence and the verifier's own `bag not registered` (see clearRouted), so only a presenter the
   * fence admits and the verifier otherwise clears can ask one. Main answers `wiki-switch` the way `ensureActive` does,
   * and that mount ends on the island's answer, its fault or the pool's named liveness bound, so the gate waits on main's
   * answer and no clock gives up on it.
   */
  private async mountAimedWiki(slug: string, invocation: Verb): Promise<void> {
    const refuse = (cause: string): Error => Object.assign(new Error(`wiki-mount-refused: ${cause}`), { reason: "wiki-mount-refused" });
    if (!this.opts.routeFn) throw refuse(`no-route: ${slug} has no island to ask`);
    const abandon = new AbortController();
    try {
      // The ask rides its own correlation id: a caller's request id never names a mount.
      const asked = this.opts.routeFn({
        requestId: `wiki-mount:${globalThis.crypto.randomUUID()}`, title: `wiki-mount:${slug}`, action: "wiki-switch", args: { slug }, requestedBy: invocation.requestedBy,
        targets: [], batchMode: "best-effort", status: "pending", requestedAt: invocation.requestedAt,
      } as Verb, abandon.signal);
      const answer = await asked;
      if (answer["active"] !== true) throw refuse(`${String(answer["cause"] ?? "not-active")}: ${String(answer["detail"] ?? slug)}`);
    } catch (cause) {
      if ((cause as { reason?: string }).reason === "wiki-mount-refused") throw cause;
      throw refuse(cause instanceof Error ? cause.message : String(cause));
    } finally {
      abandon.abort();   // a settled ask has no entry left in the router; the abort drops any that stands
    }
  }

  /**
   * Effect dedup (D1, P2.5 iter 4) — before running, read `<control home>/effects/<effectKey>`.
   * A prior `done` attempt under a DIFFERENT requestId with a MATCHING input digest (the digest the
   * effect row itself names) answers this attempt as a copy (`effect-of: priorRequestId`) and never
   * runs the handler: the copy carries the prior body where this island's answer ring still holds
   * it, and the row's own measure of it (`result-sha256`, `result-bytes`) where the body left. A changed-digest reuse of the same effectKey string skips the shortcut (logged by
   * name) and runs fresh — the effectKey names an EFFECT, not merely a string, and two requests
   * that hashed differently never shared one. An `error` prior indexes nothing (writeOutcome's
   * own law), so this function never even observes one.
   *
   * Concurrent same-effectKey attempts are serialized through `inFlightEffect`: each call chains
   * onto whatever promise the map already holds for this effectKey (so it AWAITS the one ahead
   * of it before doing its own read), then replaces the map entry with its own promise before
   * returning — so a third concurrent attempt chains onto THIS one in turn.
   */
  /**
   * A replay answers without the handler, so the table's fence asks first: a presenter the fence refuses never reads a
   * prior attempt's result, and its fresh run concludes refused by the fence's own name.
   */
  private replayAdmitted(invocation: Verb): boolean {
    try {
      const local = this.opts.localOf?.(invocation) ?? false;
      const presenter = this.opts.presenterOf?.(invocation) ?? invocation.requestedBy;
      const registered = this.opts.registry.has(invocation.action);

      const named = registered || local ? { presenter } : {};
      this.opts.registry[registered ? "admit" : "admitRouted"](invocation.action, {
        daemon: this.opts.daemon, invocation, cap: async () => ({ ok: false, reason: "replay" }), ...named, local, surface: this.opts.surfaceOf?.(invocation) === true,
      }, ...(!registered ? [routedAddressesWiki(invocation) || !local] as const : []));
      return true;
    } catch { return false; }
  }

  private dispatchWithEffectDedup(invocation: Verb, signal?: AbortSignal): Promise<void> {
    const effectKey = invocation.effectKey as string;
    const ahead = this.inFlightEffect.get(effectKey);
    const chained = (ahead ?? Promise.resolve()).catch(() => {}).then(() => this.resolveEffect(invocation, effectKey, signal));
    this.inFlightEffect.set(effectKey, chained);
    return chained.finally(() => {
      if (this.inFlightEffect.get(effectKey) === chained) this.inFlightEffect.delete(effectKey);
    });
  }

  private async resolveEffect(invocation: Verb, effectKey: string, signal?: AbortSignal): Promise<void> {
    const inputDigest = await verbInputDigest({
      verb: invocation.action, args: invocation.args, face: invocation.face, effectKey,
    });

    const priorFact = await this.opts.control.getLive(EFFECT_URI_PREFIX + effectKey);
    const priorRequestId = priorFact ? String(priorFact.tiddler["request-id"] ?? "") : "";
    if (priorRequestId) {
      const field = (fields: Record<string, unknown> | undefined, key: string): string | undefined =>
        typeof fields?.[key] === "string" && (fields[key] as string).length > 0 ? fields[key] as string : undefined;
      const effectRow = priorFact!.tiddler as Record<string, unknown>;
      // THE EFFECT ROW ANSWERS BY ITSELF where it names its attempt's digest: the decision joins no outcome row, so a
      // prior verdict the ring let go changes nothing here. A row that names none (written before rows carried one)
      // reads the prior outcome row for it, as it always did.
      let priorDigest = field(effectRow, "input-digest");
      let resultSha256 = field(effectRow, "result-sha256");
      let resultBytes = field(effectRow, "result-bytes");
      let priorVisit = false;
      let restedResults: string | undefined;
      if (priorDigest === undefined) {
        const priorOutcome = await this.opts.control.getLive(OUTCOME_URI_PREFIX + priorRequestId);
        if (!priorOutcome) {
          // The effect index still names a prior requestId, the row names no digest of its own, and that attempt's
          // outcome is GONE (evicted by the ring's retention bound): nothing stands to compare against, and a
          // fresh-run fallthrough would silently re-perform an effect whose prior record a caller cannot check.
          // Conclude THIS attempt as refused; never run the handler.
          console.log(`[verb-dispatcher] effect "${effectKey}" indexes prior request "${priorRequestId}" whose outcome is evicted — refusing (retention-gap), handler not run`);
          await writeOutcome(this.opts.control, {
            invocation, status: "error",
            errorMessage: `effect "${effectKey}" indexes a prior outcome ("${priorRequestId}") that is no longer retained; nothing ran. Read what the effect left where it landed, and to land it again mint a fresh effect key`,
            refusal: "retention-gap",
            ...this.markOf(invocation),
          });
          removeVerb(this.opts.daemonVm, invocation.title);
          return;
        }
        const outcomeRow = priorOutcome.tiddler as Record<string, unknown>;
        priorDigest = String(outcomeRow["input-digest"] ?? "");
        resultSha256 = field(outcomeRow, "result-sha256");
        resultBytes = field(outcomeRow, "result-bytes");
        priorVisit = outcomeRow["visit"] === "true";
        restedResults = field(outcomeRow, "results");
      }
      if (priorDigest === inputDigest) {
        // THE BODY, WHERE THIS ISLAND STILL HOLDS IT: the answer ring first, then a row that rests a whole record. A body
        // that will not parse matches nothing, and a body that left answers by its measure alone.
        const held = answerRingOf(this.opts.control).get(priorRequestId)?.tiddler as Record<string, unknown> | undefined;
        const heldResults = held?.["status"] === "done" ? field(held, "results") : undefined;
        let priorResults: Record<string, VerbTargetResult> | null = null;
        let torn = false;
        const stored = heldResults ?? restedResults;
        if (stored !== undefined) {
          try { priorResults = JSON.parse(stored) as Record<string, VerbTargetResult>; }
          catch { torn = true; console.log(`[verb-dispatcher] effect "${effectKey}" indexes prior request "${priorRequestId}" whose results do not parse — no body rides this copy`); }
        }
        // A VISIT NEVER REPLAYS: an index naming a visit's outcome copies nothing, and the reactor runs afresh.
        const visit = priorVisit || (priorResults !== null && isVisitResults(priorResults));
        // A copy answers a body or the measure of one: a prior that offers neither (a torn body beside no hash) runs fresh.
        const answerable = priorResults !== null || resultSha256 !== undefined;
        if (!visit && answerable && this.replayAdmitted(invocation)) {
          await copyEffectOutcome(this.opts.daemonVm, this.opts.control, invocation, {
            priorRequestId, priorResults, inputDigest, ...this.markOf(invocation),
            ...(resultSha256 !== undefined && { resultSha256 }), ...(resultBytes !== undefined && { resultBytes }),
          });
          return;
        }
        if (torn && !answerable) console.log(`[verb-dispatcher] effect "${effectKey}" (request=${invocation.requestId}, prior=${priorRequestId}) names no readable body and no measure — running fresh, no dedup`);
      } else {
        console.log(`[verb-dispatcher] effect "${effectKey}" reused with a changed digest (request=${invocation.requestId}, prior=${priorRequestId}) — running fresh, no dedup`);
      }
    }

    await dispatchVerb(this.opts.daemonVm, this.opts.control, invocation, () => this.runHandler(invocation, signal), this.opts.choreOf?.(invocation));
  }

  /** The chore mark the island booked for this act, as an outcome's spread (empty where none). */
  private markOf(invocation: Verb): { chore?: ChoreReceiptMark } {
    const chore = this.opts.choreOf?.(invocation);
    return chore !== undefined ? { chore } : {};
  }

  start(): void {
    if (this.unsubWiki) return;

    const wiki = this.opts.daemonVm.$tw.wiki;
    const onWikiChange = (changedTiddlers: Record<string, { deleted?: boolean }>) => {
      for (const title of Object.keys(changedTiddlers)) {
        if (!title.startsWith(VERB_URI_PREFIX)) continue;
        if (changedTiddlers[title]?.deleted) {
          const requestId = title.slice(VERB_URI_PREFIX.length);
          this.inFlightAbort.get(requestId)?.abort();
          continue;
        }
        const tw5Tiddler = wiki.getTiddler(title) as { fields: Record<string, unknown> } | undefined;
        if (!tw5Tiddler) continue;
        const invocation = parseVerb(tw5Tiddler.fields);
        if (!invocation || invocation.status !== "pending" || this.inFlight.has(invocation.requestId)) continue;
        const abort = new AbortController();
        this.inFlight.add(invocation.requestId);
        this.inFlightAbort.set(invocation.requestId, abort);
        void this.opts.control.getLive(OUTCOME_URI_PREFIX + invocation.requestId).then(async (prior) => {
          // Durable idempotency — the CRDT is the dedup store: a verb whose
          // outcome already landed has already taken effect, so skip re-execution
          // (exactly-once EFFECT, not delivery). See project_asymmetric_peer_handoff.
          if (prior) {
            // Redelivery check: this requestId already has a landed outcome, which stamped
            // its own input digest. A REDELIVERED invocation carrying the SAME requestId but
            // DIFFERENT content never matches it — never a legitimate re-send, so it's worth
            // naming (by requestId + verb) even though the outcome, once landed, is never
            // re-derived either way.
            const priorDigest = prior.tiddler["input-digest"];
            if (typeof priorDigest === "string") {
              const redeliveredDigest = await verbInputDigest({
                verb: invocation.action, args: invocation.args, face: invocation.face,
                ...(invocation.effectKey !== undefined && { effectKey: invocation.effectKey }),
              });
              if (redeliveredDigest !== priorDigest) {
                console.warn(`[verb-dispatcher] requestId "${invocation.requestId}" (verb "${invocation.action}") redelivered with a changed input digest against its already-landed outcome — skipping re-execution, not re-deriving`);
              }
            }
            // The redelivery leaves the VM as a concluded verb does, so no stamp rides a standing invocation.
            removeVerb(this.opts.daemonVm, invocation.title);
            return undefined;
          }
          // Effect dedup (D1): a distinct requestId naming the SAME effect skips the
          // handler entirely when a prior done attempt's digest matches; see above.
          if (invocation.effectKey) return this.dispatchWithEffectDedup(invocation, abort.signal);
          return dispatchVerb(this.opts.daemonVm, this.opts.control, invocation, () => this.runHandler(invocation, abort.signal), this.opts.choreOf?.(invocation));
        }).catch((err) => {
          console.error("[verb-dispatcher] verb dispatch crashed:", err);
        }).finally(() => {
          this.inFlight.delete(invocation.requestId);
          this.inFlightAbort.delete(invocation.requestId);
        });
      }
    };
    wiki.addEventListener("change", onWikiChange);
    this.unsubWiki = () => wiki.removeEventListener("change", onWikiChange);

    this.unsubAutomerge = this.opts.control.subscribe((change) => {
      this.receiveSummons(change).catch((err) => {
        console.error("[verb-dispatcher] summons relay crashed:", err);
      });
    });

    // Startup scan: persisted pending summons are heeded once. The request-id set shared with live
    // delivery keeps a record that also arrives as a change from firing twice.
    this.startupScan = this.scanSummons().catch((err) => {
      // A FLOOR HOLDS NO SUMMONS: a place with no readable control document (no face landed, or its key stays shut) rests none,
      // so its scan reads the stand-in's refusal by name and nothing waits. Any other fault of the scan surfaces as itself.
      if (err instanceof ControlHomeUnavailable) { console.log(`[verb-dispatcher] no summons scan at the floor (${err.refusal})`); return; }
      console.error("[verb-dispatcher] summons startup scan crashed:", err);
    });

    console.log(`[verb-dispatcher] live — handlers: ${this.opts.registry.list().join(", ") || "(none)"}`);
  }

  stop(): void {
    this.unsubWiki?.(); this.unsubWiki = null;
    this.unsubAutomerge?.(); this.unsubAutomerge = null;
    // The set outlives a heeded summons on purpose (a replica may re-deliver the pending record after our
    // tombstone landed), so it is released with the dispatcher.
    this.seenSummons.clear();
  }

  placeVerb(opts: SummonsRequest): string {
    return placeVerb(this.opts.daemonVm, opts);
  }
}
