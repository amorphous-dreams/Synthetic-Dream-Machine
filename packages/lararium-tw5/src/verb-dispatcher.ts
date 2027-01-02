/**
 * verb-dispatcher — daemon-VM verb dispatcher for the lararium causal island.
 *
 * Intake: placeVerb(opts) takes an ask straight from the island's channel and holds it in memory until it concludes.
 *   No invocation rests in the wiki. No remote summons channel stands: early alpha holds no remote peer, and a verb
 *   reaches the island through the vessel's door alone.
 *
 * Outcome flow: handler result → concludeVerb → the island's outcome ledger and answer ring.
 *
 * Daemon-only law: ONLY the daemon VM runs a VerbDispatcher. Pinned wiki and
 *   warm/cold wikis are content surfaces — they do not dispatch.
 *
 * Every lararium vessel runs its own daemon VM + VerbDispatcher; invocations stay vessel-local scratch.
 *
 * Reaction Engine note (UEFN / kumu):
 *   When the Verse-inspired ReactionEngine matures, this dispatcher pattern
 *   federates across causal-island bounds. VerbReactor signatures are pure
 *   (args, context) → result — already ReactionEngine-compatible.
 *
 * Architecture laws:
 *   - TW5 vm primacy: handlers may invoke vm action-widgets.
 *   - Web3 law: no HTTP/RPC control plane. Asks ride the island's own channel.
 *   - Capability hooks: ctx.cap is bound per-invocation to requestedBy DID.
 *
 * Isomorphic: no Node or browser platform APIs. Runs in any sovereign Worker.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/verb-dispatcher
 */

import { faceBagWord } from "@lararium/mesh/handed-wiki";
import { bagAddressByWord } from "@lararium/mesh/wiki-by-word";
import { fieldsSaid, namesTurned, type KeysOf } from "./typed-names.js";
import { addressBy, type Turned } from "./references-turned.js";
import { framesCarrier } from "./place-meme.js";
import {
  type Verb,
  type VerbTargetResult,
  parseVerb,
  buildVerb,
  OUTCOME_URI_PREFIX,
  verbInputDigest,
} from "@lararium/mesh/verb-tiddler";
import { type ChoreReceiptMark } from "@lararium/mesh/chore-ask";
import { type CompositeStore } from "@lararium/mesh/composite-store";
import { type CapabilityVerifier } from "@lararium/mesh/capability";
import { wikiSlugOfBag } from "@lararium/mesh/surface-recipe-door";
import { answerRingOf } from "@lararium/mesh/answer-home";
import { READ_VERBS } from "@lararium/mesh/call-touches";
import { bagUri, NOI_LISTENABLES } from "@lararium/mesh/lar-uris";
import { CoalesceSeat, serialLane } from "@lararium/mesh/nalu";
import type { Hand } from "@lararium/mesh/session-contract";
import type { WriteFence } from "@lararium/mesh/tiddler-store";
import { askerRefusal } from "@lararium/mesh/hand-refusal";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { isShoreVotumVerb, type ShoreVotumVerb } from "@lararium/mesh/shore-votum";
import { addressOf, foldAddressParams, placeAsked, type PlaceAsked, foldRenameTarget, addressedParams, reachAsking, spokenParams, runsAt, wikiNamed, type AddressReach, type FaceVisits } from "@lararium/mesh/address-fold";
import { CROSS_FACE_READ_VERBS } from "@lararium/mesh/cross-face-reach";
import { namesWholeWiki, WIKI_WORD } from "@lararium/mesh/realm-prefix";
import { spellsId } from "@lararium/mesh/place-book";
import { HERM_UNANSWERED, hermTitle, hermUnansweredWords } from "@lararium/mesh/wiki-title";
import { addressedAnswer } from "./answer-address.js";
import { WIKI_ANSWER_BYTES_MAX } from "./filter-page.js";
import { bookReader, type BookReader } from "@lararium/mesh/book-reader";
import { dispatchVerb, type VerbPlacement, copyEffectOutcome, isVisitResults, EFFECT_URI_PREFIX } from "./verb-vm.js";
import type { WikiGrant, WikiGrantAsked } from "@lararium/mesh/island-protocol";
import type { Beside } from "./delegation-book.js";
import { runLocalVerb, gateRoutedVerb, refuseSeatCanonRouted, RoutedCapDenied, makeCapVerify, routedAddressesWiki, routedWikiSlug } from "./verb-local-dispatch.js";
import { type CallEvaluator, CallRefusal, type CallSpeech, callOfSigil, cureCall, dryUnwalked, hostAnswer, isCallSigil, isDryPlan, muAnswer, planCall, seatWords, recipeUnspoken, wordsSeated, wholeAnswered, worksAPlace, speaksBlankWiki, wikiRidesInside, reactorArgs, seatVerbOf, stampAnswer, unhandled, voicedAnswer, voicedRefusal, type CallPlan, type CallReader, type CallSeat, type CallVoice, type MacroCallParse } from "./modules/call.js";
import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import { DAEMON_WIKI_SLUG, isPlaceWiki, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { addressesLeaving, type SpaceOf } from "@lararium/mesh/crossing/papalohe";
import { islandOfGrant } from "./wiki-grant.js";
import { makersNamed } from "./shared-wikis.js";
import type { RealmWord } from "@lararium/mesh/island";
import { dryDepthOf } from "./modules/mu.js";
import { surfaceOf, takesLines } from "./affordance-read.js";
import { projectOntoSurface } from "./verb-surface.js";

export interface VerbContext {
  /** A message's destination and the receiving face's existing leave door. `home` spells an address of the sender's wiki as the reader opens it (`signedHome`). */
  readonly messageLeave?: { readonly to: string; readonly home: ((title: string) => string) | null; readonly address: (title: string) => string; readonly send: (args: Readonly<Record<string, unknown>>) => Promise<Record<string, unknown>> };
  readonly daemon: CompositeStore;
  readonly invocation: Verb;
  readonly signal?: AbortSignal;
  /** Who the verb presents as (the capability's presenter); absent where no dispatcher named one. */
  readonly presenter?: string;
  /** True for a verb the vessel's own presence channel took; absent or false for any other path. */
  readonly local?: boolean;
  readonly surface?: boolean;
  /**
   * The face a session wore, as the vessel's main thread booked it when it placed the ask: the face's ordinal on this
   * vessel and the presenter the session door verified. Absent for every ask that rode no session; never read off a
   * delegate, a payload or a tiddler. A face asked with no session holds its writes' fence here and nothing else.
   */
  readonly worn?: SessionWorn | GrantWorn;
  /**
   * Whom the face that speaks signs as in a wiki (`userIdOf`), by the wiki's slug; null where it signs nobody there. The vessel answers off the
   * presenter it settled, so no payload and no tiddler names another. Absent where no face speaks.
   */
  readonly signsAs?: (slug: string) => Promise<string | null>;
  /**
   * The asker's hand (`seat`, `cli`, `tab`), as the vessel's own door read it and the island booked it with the act. Absent
   * for an ask no door read (content). A house canon write door refuses a `seat` asker by name
   * (`seat-canon-reach`); never read off args, a payload or a tiddler.
   */
  readonly asker?: Hand;
  /** The page this ask came from, by the session its vessel opened for it: whatever window the act raises opens there. Absent where no page asked; never read off args. */
  readonly page?: string;
  /**
   * The call a carrier's act may send (`<$action-call>` under an act): the same door that took the outer call, under the same
   * asker and face. The call reactor seats it one deep, so a call an act sends carries none and no act loops through itself.
   */
  readonly call?: (word: string, params: Readonly<Record<string, unknown>>) => Promise<Record<string, unknown>>;
  readonly cap:   (access: import("@lararium/mesh/capability").CapabilityAccess, bagUrl: string) => Promise<import("@lararium/mesh/capability").CapabilityVerifyResult>;
}

/** What a session wore: its face's ordinal on this vessel, the presenter its door verified, and the PersonaGroup the
 *  vessel's worn face maps the ordinal to (absent where it maps none). A tool-door write names the group on its origin
 *  (`ChangeOrigin.face`), so it lands under the actor that face derives. */
export interface SessionWorn { readonly ordinal: number; readonly presenter: string; readonly group?: string; readonly fence?: WriteFence }

/** What a granted ask with no session wears: a face's own fence, or, where no face stands, the place's actor (`group: null`). */
export interface GrantWorn { readonly ordinal?: never; readonly presenter?: never; readonly group?: null; readonly fence?: WriteFence }

/**
 * WHO SPEAKS, AS A CARD MAY READ IT (`speaker-id`): whom the speaking face signs as in the wiki the call names, one on every device that wears
 * the face and another in each wiki, or nothing where nobody signs. The render and the act lay it over the call's params, in the wiki
 * they run in, so no caller names another's. A signing key never stands in for it: it reads the same in every wiki, and so joins what one person wrote across them.
 */
export const speakerIn = async (ctx: Pick<VerbContext, "signsAs">, recipe: unknown): Promise<{ readonly "speaker-id": string }> =>
  ({ "speaker-id": await ctx.signsAs?.(speaksFrom(typeof recipe === "string" && recipe !== "" && recipe !== "default" ? recipe : DAEMON_WIKI_SLUG)) ?? "" });

/**
 * The wiki whose id a person speaks by in the wiki `slug`. A place's wiki (the herm) signs no page, yet a note or a letter there rests on
 * somebody's trail, so a person speaks there from home: a place's words stay on this vessel, where every face belongs to one human.
 */
export const speaksFrom = (slug: string): string => isPlaceWiki(slug) ? DAEMON_WIKI_SLUG : slug;

/**
 * HOW A LETTER SPELLS ITS SENDER'S PAGES FOR ANOTHER FACE: by whom that face signs as in the wiki it writes from, never by the pet name a
 * person here gave it (lar:///ha.ka.ba/memory/rulings/zookos-triangle-wherever-tw5-wants-a-username). A place's wiki stands once for every
 * face, so its address names nobody, and a letter nobody signs (a sprite's notice) goes as
 * written rather than wait. The daemon wiki stays blank after the "@": that face's own (`placelessTitle` keeps it apart from here).
 */
async function signedHome(ctx: Pick<VerbContext, "signsAs">, recipe: unknown): Promise<(title: string) => string> {
  const wiki = typeof recipe === "string" && recipe !== "" && recipe !== "default" ? recipe : DAEMON_WIKI_SLUG;
  const id = isPlaceWiki(wiki) ? null : await ctx.signsAs?.(wiki) ?? null;
  if (id === null && !isPlaceWiki(wiki)) return (title) => title;
  return (title) => `lar://${id === null ? "" : `${id}@`}${wiki === DAEMON_WIKI_SLUG ? "" : wiki}/${title.slice("lar:///".length)}`;
}

/** A letter's words as they leave: each address in them speaks by the one rule every crossing takes (`addressesLeaving`). Its title, and the address it goes to, stand as the door wrote them. */
function lettersLeaving(args: Readonly<Record<string, unknown>>, spaceOf: SpaceOf): Record<string, unknown> {
  const fields = Object.entries((args["fields"] ?? {}) as Record<string, unknown>);
  return { ...args, fields: Object.fromEntries(fields.map(([k, v]) => [k, typeof v === "string" && k !== "msg-to" && k !== "to" ? addressesLeaving(v, spaceOf) : v])) };
}

/**
 * WHOM A VERB'S ASKER SIGNS AS, ASKED ONLY WHERE THE VERB SIGNS OR NAMES THEM: a write signs, and a card's page or act may name the speaker. A
 * plain read does neither, so it asks nobody: it waits on no seat, and no failed answer ends it. A page still draws, nameless, where the ask fails.
 */
export function signerFor(verb: string, args: Readonly<Record<string, unknown>>, signsAs: VerbContext["signsAs"]): NonNullable<VerbContext["signsAs"]> {
  const inner = callInnerVerbOf(verb, args), reads = CROSS_FACE_READ_VERBS.has(inner);
  if (signsAs === undefined || (reads && !(inner === "wiki-render" && args["variables"] !== undefined))) return async () => null;
  return reads ? (slug) => signsAs(slug).catch(() => null) : signsAs;
}

/** What a write's origin carries of this verb's worn face: its group (null at the place), or nothing where the ask rode no session or the
 *  vessel mapped its ordinal to no group (the write then rides the engine's actor), and the fence its writes meet. */
export function wornOrigin(worn: SessionWorn | GrantWorn | undefined): { readonly face?: string | null; readonly fence?: WriteFence } {
  return { ...(worn?.group !== undefined ? { face: worn.group } : {}), ...(worn?.fence ? { fence: worn.fence } : {}) };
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

/** A table's one fence: what it checks, and the verbs it leaves open, each with its reason. */
export interface VerbFence {
  /** Awaited before the check of a fenced verb: the fence's owner holds the ask until what its check reads has settled. */
  readonly ready?: (verbName: string, context: VerbContext) => Promise<void>;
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

  /** A hand-only verb runs on a surface gesture or on an asker whose hand the door read (`cli`) or a keeper pass proved (`tab`). */
  private admitHand(verbName: string, context: VerbContext): void {
    const code = this.handCodes?.[verbName];
    if (code && context.surface !== true && askerRefusal(context.asker) !== null) throw Object.assign(new Error(code), { reason: code });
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

  /** Wait until the fence's check can read a settled house for this verb (`VerbFence.ready`); an open verb waits on nothing. */
  async settled(verbName: string, context: VerbContext): Promise<void> {
    if (this.fenceOf?.ready && !Object.hasOwn(this.fenceOf.open, verbName)) await this.fenceOf.ready(verbName, context);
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
      if (fenced) { await this.settled(verbName, context); fence!.check(verbName, context); }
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
    const entries = this.list().map((verb) => ({ verb, spec: this.specs.get(verb) }));
    return projectOntoSurface(entries, (r) => r.spec ? { ...r.spec, name: r.verb } : undefined, surface, executableOnly)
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
export async function runPlan(table: VerbTable, plan: CallPlan, ctx: VerbContext, words: readonly RealmWord[] = []): Promise<Record<string, unknown>> {
  const seat = table.seatOf(plan.address);
  if (seat === undefined && (plan.act !== undefined || plan.page !== undefined)) {
    if (plan.act === undefined && isDryPlan(plan)) throw dryUnwalked(plan);
    const acted = plan.act === undefined ? {} : await runCarrierAct(table, plan, ctx);
    // THE PAGE DRAWS AFTER THE ACT, so it says how the wiki stands now. It reads what the act moved and sent as `answer` (JSON:
    // `wrote`, `removed`, `messages`, and `dry` where the act ran dry and moved nothing), as a seated verb's page reads its answer.
    const moved = plan.act === undefined ? {} : { answer: JSON.stringify({ wrote: acted["wrote"] ?? [], removed: acted["removed"] ?? [], messages: acted["messages"] ?? [], ...(isDryPlan(plan) ? { dry: true } : {}) }) };
    return plan.page === undefined ? acted : { ...acted, ...(await drawCarrierPage(table, plan, ctx, moved)) };
  }
  if (seat === undefined) throw unhandled(plan);
  // A DRY CARRY REACHES ONLY A SEAT THAT WALKS A DRY PATH (landing 7): any other refuses and names the plain call, so a layer
  // that tables a dry cell on a door with no preview still lands no write.
  if (isDryPlan(plan) && seat.dry !== true) throw dryUnwalked(plan);
  // A SEAT MAY CHOOSE ITS VERB BY THE CALL'S ARGS (landing 6): a get with `meme` and no title lists the families.
  const args = reactorArgs(plan.params, seat);
  const reactor = table.get(seatVerbOf(seat, args));
  if (reactor === undefined) throw unhandled(plan);
  const answer = makersNamed(await (seat.around?.(reactor, (verb) => table.get(verb)) ?? reactor)(args, ctx), words);
  // A SEATED VERB'S CARD MAY DRAW ITS ANSWER: the page reads it whole as `answer`, JSON a filter opens (`jsonget`, `jsonindexes`).
  // The verb bounded its own answer, so the page over it takes the render's whole ceiling, past the cap a bare render holds.
  return plan.page === undefined || isDryPlan(plan) ? answer : { ...answer, ...(await drawCarrierPage(table, plan, ctx, { answer: JSON.stringify(answer) }, WIKI_ANSWER_BYTES_MAX)) };
}

/** The message `<$action-call>` rises as (`widgets/action-call.ts` speaks the same word; `tests/door-act.test.ts` holds the two together). */
export const CALL_MESSAGE = "tm-lares-call";

/** WHAT THE HERM SAYS OF A RENAME, asked by the rename seat's own question, for a rename that runs past that seat: its args, the herm's words beside them. */
async function renamePastTheHerm(table: VerbTable, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  let said: Record<string, unknown> = args;
  await table.seatOf("lar:///engine.record.renames")?.around?.(async (asked) => (said = asked), (verb) => table.get(verb))(args, ctx);
  return said;
}

/** A BLANK READS HERE: a carrier's act or card that names no wiki runs in the asking face's own, as a record door's does. */
const wikiOf = (recipe: unknown): string => (typeof recipe === "string" && recipe !== "" ? recipe : "default");

/**
 * A CARRIER'S OWN ACT (comms-ux-enacts landing 13): an address no seat answers, whose skin line names `acts/<title>`, runs that
 * action tiddler through the registry's `carrier-act` reactor, live on the named recipe's engine under the caller's face; the
 * bound params ride as its variables (the container and the depth stay the call's own). A dry carry runs it over a capture
 * view and lands nothing. A registry seating no `carrier-act` answers `affordance-unhandled`, as an address with no act does.
 */
async function runCarrierAct(table: VerbTable, plan: CallPlan, ctx: VerbContext): Promise<Record<string, unknown>> {
  const reactor = table.get("carrier-act");
  if (reactor === undefined) throw unhandled(plan);
  const { recipe, bag: _bag, mu: _mu, ...params } = plan.params;
  const dry = isDryPlan(plan) && plan.mu !== undefined ? dryDepthOf(plan.mu.carry) : null;
  const act = { recipe: wikiOf(recipe), act: plan.act!.title, ...(plan.act!.text === undefined ? {} : { text: plan.act!.text }), address: plan.address, params, ...(dry !== null ? { dry } : {}) };
  // THE DOOR ASKS THE HERM about each rename the act would send, before the act lands anything: the act answers `asks` until every title it renames came with the herm's words.
  const herm: Record<string, unknown>[] = [];
  let acted = await reactor({ ...act, herm }, ctx);
  while (Array.isArray(acted["asks"])) {
    for (const asked of acted["asks"] as Record<string, unknown>[]) herm.push(await renamePastTheHerm(table, { recipe: acted["recipe"], ...asked }, ctx));
    acted = await reactor({ ...act, herm }, ctx);
  }
  const sent = acted["messages"];
  if (dry !== null || !Array.isArray(sent)) return acted;
  // THE DOOR MAKES THE CALLS AN ACT SENT, in the order sent, once its writes stand: the wiki the act ran in may stand on another
  // island, where no door of this caller reaches. A call refused stops nothing already landed.
  const messages: Record<string, unknown>[] = [];
  for (const message of sent as Record<string, unknown>[]) {
    if (message["type"] !== CALL_MESSAGE) { messages.push(message); continue; }
    const { params: asked, ...said } = message;
    if (ctx.call === undefined) { messages.push({ ...said, refused: "call-unseated" }); continue; }
    try {
      const answer = await ctx.call(String(said["word"] ?? ""), (asked ?? {}) as Record<string, unknown>);
      messages.push({ ...said, decision: String(answer["decision"] ?? answer["band"] ?? "answered"), ...(typeof answer["title"] === "string" ? { title: answer["title"] } : {}) });
    } catch (fault: unknown) {
      messages.push({ ...said, refused: fault instanceof VerbRefusal ? fault.reason : fault instanceof Error ? fault.message : String(fault) });
    }
  }
  return { ...acted, messages };
}

/**
 * A CARRIER'S OWN PAGE (`reads/<title>`): its template renders to plain text through the registry's `wiki-render`, over the caller's
 * own view of the wiki the call names, the bound params as its variables. A render past the page cap names the cursor it cut at.
 */
async function drawCarrierPage(table: VerbTable, plan: CallPlan, ctx: VerbContext, more: Readonly<Record<string, string>> = {}, maxBytes?: number): Promise<Record<string, unknown>> {
  const reactor = table.get("wiki-render");
  if (reactor === undefined) throw unhandled(plan);
  const { recipe, bag: _bag, mu: _mu, ...params } = plan.params;
  const variables = Object.fromEntries(Object.entries(params).map(([name, value]) => [name, typeof value === "string" ? value : JSON.stringify(value)]));
  // A visit's answer draws at home: the wiki its address named belongs to the visited face.
  const draw = (text: string) => reactor({ recipe: wikiOf(params["target"] === undefined ? recipe : undefined), text, variables: { ...variables, ...more }, ...(maxBytes === undefined ? {} : { maxBytes }) }, ctx);
  if (plan.checks !== undefined) {
    const [code = "", ...why] = String((await draw(plan.checks.text))["text"] ?? "").trim().split("\n");
    if (code !== "") throw new CallRefusal(code.trim(), why.join(" ").trim() || code.trim(), cureCall("get", { title: `${plan.address}#/refuses` }));
  }
  const drawn = await draw(plan.page!.text);
  return { page: plan.page!.title, human: String(drawn["text"] ?? "").trim(), ...(drawn["truncated"] === true ? { truncated: true } : {}) };
}

/** Where the daemon `call` reads: the reader view of the recipe a call's params name, and the engine's own macro-call parser. */
export interface CallSource {
  readerOf(ctx: VerbContext, params: Readonly<Record<string, unknown>>): CallReader | Promise<CallReader>;
  readonly parse?: MacroCallParse | undefined;
  /** The evaluator a sigil's nested calls and typed values run through (`callOfSigil`); absent, such a sigil refuses naming it missing. */
  readonly evaluator?: CallEvaluator | undefined;
  /** The machina's voice (landing 21): the renderer and floor Iris-Sprite's templates read through; absent, the plain words stand. */
  readonly voice?: CallVoice | undefined;
  /** The host's clock seam: the time a `takes/time needs/always` arg left unnamed reads, as testimony (bindCall). Absent, none stamps. */
  readonly now?: (() => string) | undefined;
  /**
   * What the caller's face calls things (`bookReader`), asked at each call: the one reading `title=lar://<wiki>/…` folds through. Absent, no
   * word leads anywhere, and every address that names a wiki refuses as out of reach.
   */
  readonly names?: ((ctx: VerbContext) => BookReader | Promise<BookReader>) | undefined;
  /** Whether a bag of this very address stands, so it keeps its address though a wiki wears its word. */
  readonly bagStands?: ((uri: string) => Promise<boolean>) | undefined;
  /** The id of each bag the caller's face made and calls by this word. */
  readonly bagsCalled?: ((word: string, ctx: VerbContext) => Promise<readonly string[]>) | undefined;
  /** The keys the caller's own book gives a typed name (`typed-names.ts`); none where the engine wears another face than the one that calls. */
  readonly keysOf?: ((ctx: VerbContext) => KeysOf) | undefined;
  /** A page's words with each private name turned where a reference stands (`references-turned.ts`); `elsewhere` marks a put into another wiki. */
  readonly referencesOf?: ((ctx: VerbContext, address: (address: string) => string) => (text: string, type: string, elsewhere: boolean) => Turned) | undefined;
  /** The CALLER's own face: its pet name bound to the space its daemon wiki rests in, so its realm with a blank wiki folds there.
   *  Asked per call, with the caller's context. Absent, or an empty map where the island cannot tell which face calls: no face names a realm. */
  readonly faces?: ((ctx: VerbContext) => Readonly<Record<string, string>>) | undefined;
  /** The other faces this house holds, asked per call with the caller's context: a lit face's realm with a blank wiki folds to a visit
   *  (`target=h<N>`), a dark one's refuses `face-not-open`. Absent, a face this map does not name refuses as an unknown realm. */
  readonly visits?: ((ctx: VerbContext) => FaceVisits) | undefined;
  /** The realms the house's labels name (`config/realm-labels`), read at each call so a label added or renamed reads true at once: each
   *  (owner, slug) a label names reaches a wiki whose slug the book binds. A label names a wiki and seats no one. */
  readonly realms?: (() => ReadonlyArray<import("@lararium/mesh/island").RealmWord>) | undefined;
  /** A PUT TO ANOTHER FACE'S REALM LEAVES A RECORD THERE (lar:///ha.ka.ba/memory/rulings/a-face-leaves-things-for-another-at-once): the
   *  island that holds the faces issues the vowed votum and answers by the drain. Absent, a write to another face refuses as it did. */
  readonly leave?: ((input: LeaveInput) => Promise<LeaveAnswer>) | undefined;
}

/** What a put to another face's realm hands the island: the face (its pet name and, where lit, its ordinal), the put's own arguments, and the address the caller spelled. */
export interface LeaveInput {
  readonly ctx: VerbContext;
  /** What the call leaves: a put's record, a delete's removal or a rename's move (each lands in the same working layer, the lock its one gate). */
  readonly verb: ShoreVotumVerb;
  readonly face: string;
  readonly ordinal: number | null;
  readonly dark: boolean;
  /** The pet name of the face the caller wears, who left it: null where the island cannot tell. */
  readonly vower: string | null;
  /** The named wiki (null: the face's daemon wiki). */
  readonly wiki: string | null;
  readonly args: Readonly<Record<string, unknown>>;
  readonly address: string;
}

/** The island's answer to a leave: landed, owed (the face stands locked; it lands when the face lights) with the votum's id, or the drain's refusal. */
export type LeaveAnswer =
  | { readonly status: "landed" | "owed"; readonly id: string; readonly outcome?: string | null; readonly covered?: unknown; /** Why an owed leave waits, where its door met more than a locked face. */ readonly waits?: string }
  | { readonly status: "refused"; readonly reason: string; readonly detail: string };

/** THE CALL HOST'S CLOCK SEAM: the one wall-clock read a call takes, the time an act happened, handed to CallSource.now. */
export const callHostNow = (): string => new Date().toISOString();

/**
 * THE DAEMON VERB `call` (comms-ux-enacts landing 4): `{verb, params, surface?}`. The verb word, skin spelling or address
 * resolves through the live routes the reader's stack spells, the params bind against the live `#/takes` (`planCall`), and
 * the plan runs through the registry (`runPlan`); a carrier whose door the host runs answers `handler/host` with its bound
 * params. Every answer names the carrier that shaped it (`carrier/ carrier-bag/ base/` on the has line), and spells each record it names
 * as an address its reader hands straight back (`addressedAnswer`).
 *
 * A SIGIL GOES IN (landing 5): `{sigil: "<<~ lares get=`…`>>"}` stands for `{verb, params}`, read by the engine's own macro-call
 * parser (`source.parse`); params given beside it fill what the sigil leaves out.
 *
 * THE HERM'S STACK DECIDES (`tiddlerCallSource`): each call reads its carriers there, through the caller's own view, so a carrier the
 * caller's face may not read shapes none. An island with no door to a herm reads the stack of the wiki its params name.
 *
 * THE HAND STAYS AT THE DOOR: a seated address runs through `VerbTable.get`, so a hand-only verb refuses every ask that did
 * not arrive on a hand's own path by its own code, whatever the carrier's `#/gate` or `#/skins` lines say and whatever grants
 * the asker holds. A carrier describes; it never grants.
 *
 * THE MACHINA'S VOICE (landing 21): the answer carries its human line (`human`) and a call refusal its line, each rendered
 * through Iris-Sprite's templates over the same reader view (`source.voice`).
 */
export function makeCallReactor(table: VerbTable, source: CallSource): VerbReactor {
  const reactor: VerbReactor = async (args, callerCtx) => {
    // THE FOLD STANDS ONCE: a call folds its address here, and the door verb it reaches reads the ctx's mark, so no title folds twice
    // (a record whose own bytes spell `lar://<wiki>/…` stays that literal title once the call has folded it).
    // AN ACT'S CALL RIDES THIS DOOR, ONE DEEP: the call an act sends folds its own address and seats no further call.
    const { call: outer, ...plain } = callerCtx;
    const call = outer !== undefined ? undefined : (word: string, params: Readonly<Record<string, unknown>>) => reactor({ verb: word, params, ...(typeof args["surface"] === "string" ? { surface: args["surface"] } : {}) }, { ...plain, call: NESTED } as VerbContext);
    const ctx = { ...plain, addressFolded: true, ...(call === undefined ? {} : { call }) } as VerbContext;
    const meant = await meaningOfCall(table, source, args, ctx);
    if (meant.means === "answer") return meant.answer;
    if (meant.means === "leave") {
      // A RENAME LEFT FOR ANOTHER FACE meets the one canon every face reads here, before anything leaves: it lands past this door.
      const links = meant.input.verb === "tiddler-rename" ? (await renamePastTheHerm(table, meant.input.args, ctx))["hermLinks"] : undefined;
      if (typeof links === "string") throw new CallRefusal(HERM_UNANSWERED, `${hermUnansweredWords(String(meant.input.address), links)}. Nothing left`);
      if (Array.isArray(links) && links.length > 0) throw new CallRefusal("rename-referrers-unreachable", `canon in the herm links ${meant.input.address}, so the rename would leave stale references there: ${links.slice(0, 3).map((title) => hermTitle(String(title))).join(" · ")}${links.length > 3 ? " · …" : ""}. Nothing left`);
      const rest = meant.input.verb === "tiddler-put" ? wordsAtRest(source, ctx, meant.reach, meant.input.args, true) : { params: meant.input.args };
      const input = { ...meant.input, args: rest.params }, left = leftAnswer({ ...meant, input }, await source.leave!({ ...input, ctx }));
      return "turned" in rest ? { ...left, turned: rest.turned } : left;
    }
    const { reader, reach } = meant;
    let { plan } = meant;
    try {
      const receipt = reader.receiptOf(plan.carrier);
      if (plan.host) return await voicedAnswer(hostAnswer(plan, receipt), reader, source.voice);
      let runCtx = ctx;
      if (plan.address === "lar:///engine.msg.lands" && reach && typeof plan.params["to"] === "string") {
        const spoken = String(plan.params["to"]);
        const dest = foldAddressParams({ title: spoken }, reach.names, { ...reach, leaving: true });
        // An id reads only while its face stands open here, so an answer to a locked one says so before anything reads the address as a plain title.
        if (dest.refusal?.reason === "address-who-unknown") throw new CallRefusal(dest.refusal.reason, `${dest.refusal.detail.replace(/^title=/, "to=")}. A face that rests locked answers to its pet name alone. Nothing landed`);
        if (dest.refusal === undefined && dest.visit !== undefined && typeof dest.params["title"] === "string") {
          if (!source.leave) throw new CallRefusal("msg-face-unreached", `the house cannot leave a message for ${dest.visit} on this road; nothing landed`);
          const face = dest.visit, dark = dest.dark === true, target = dest.params["target"], wiki = dest.params["recipe"], realm = Object.keys(reach.faces ?? {})[0] ?? null;
          runCtx = { ...ctx, messageLeave: { to: dest.params["title"], home: realm === null ? null : await signedHome(ctx, plan.params["recipe"]), address: (title) => addressOf(title, typeof wiki === "string" && wiki !== "" ? wiki : "default", reach, face) ?? `${face}:${title}`, send: async (putArgs) => {
            const answer = await source.leave!({ ctx, verb: "tiddler-put", face, ordinal: typeof target === "string" && /^h\d+$/.test(target) ? Number(target.slice(1)) : null,
              dark, vower: realm, wiki: typeof wiki === "string" && wiki !== "default" ? wiki : null, args: lettersLeaving(putArgs, runsAt(reach)), address: spoken });
            return leftAnswer({ means: "leave", toAddress: null, input: { verb: "tiddler-put", face, ordinal: null, dark, vower: realm, wiki: typeof wiki === "string" && wiki !== "default" ? wiki : null, args: putArgs, address: spoken } }, answer);
          } } };
        }
      }
      const seat = table.seatOf(plan.address), puts = seat !== undefined && seatVerbOf(seat, reactorArgs(plan.params, seat)) === "tiddler-put";
      const recipe = plan.params["recipe"], elsewhere = typeof recipe === "string" && recipe !== "" && recipe !== "default" && recipe !== DAEMON_WIKI_SLUG;
      const rest = puts ? wordsAtRest(source, ctx, reach, plan.params, elsewhere) : actWordsAtRest(reader, plan, (params) => wordsAtRest(source, ctx, reach, params, elsewhere));
      if (rest.params !== plan.params) plan = { ...plan, params: rest.params };
      const settled = await runPlan(table, plan, runCtx, reach?.realms), ran = "turned" in rest ? { ...settled, turned: rest.turned } : settled;
      // A VISIT SAYS WHOSE FACE IT READ: the vessel's door hands the answer to that face's actor by this mark, so one that lost it goes nowhere.
      if (meant.visits && ran["visit"] !== true) throw new CallRefusal("visit-face-unknown", `${plan.address} read another face and its answer names none, so nothing it read crossed`);
      const answer = muAnswer(stampAnswer(ran, plan.address, receipt), plan);
      return await voicedAnswer(addressedAnswer(answer, plan, reach), reader, source.voice);
    } catch (fault) {
      // A door's own refusal cures by reading the carrier that refused.
      throw await voicedRefusal(fault, reader, source.voice, plan.address, plan.carrier);
    }
  };
  return reactor;
}

/**
 * AN ACT'S OWN ADDRESS NAMES THE WIKI IT RUNS IN (the operator, 2026-12-27: the realm and the wiki of an address say which wiki a
 * call goes to, and that wiki's own store says which bag it lands in). `lar://<wiki>/t1.t2.t3` and `<realm>:lar://<wiki>/t1.t2.t3`
 * fold through the one address fold a title rides: the word comes back hostless, and the wiki the caller's names lead to comes back
 * beside it. A blank wiki names none, so the act's own rule reads where it runs. A wiki no name here leads to refuses by
 * name with the names that do, and another face's realm refuses, since an act runs where the worn face stands.
 */
function actAddressOf(verb: string, reach: AddressReach): { readonly word: string; readonly space: string | null; readonly spoken: string } {
  if (!/(?:^|:)lar:\/\//.test(verb)) return { word: verb, space: null, spoken: verb };
  const folded = foldAddressParams({ title: verb }, reach.names, { ...reach, leaving: false });
  if (folded.refusal !== undefined) throw new CallRefusal(folded.refusal.reason, folded.refusal.detail.replace(/^title=/, ""));
  if (folded.visit !== undefined) throw new CallRefusal("cross-face-write-refused", `${verb} names the realm of the face ${folded.visit}; an act runs in a wiki the worn face stands in, so wear that face first (\`lares wear <n>\`). Nothing ran`);
  const word = typeof folded.params["title"] === "string" && folded.params["title"] !== "" ? folded.params["title"] : verb;
  const space = typeof folded.params["recipe"] === "string" && folded.params["recipe"] !== "" ? folded.params["recipe"] : null;
  return { word, space, spoken: verb };
}

/** The words that name a wiki's own layers, never a bag somebody called so. */
const OWN_LAYER_WORDS: ReadonlySet<string> = new Set(["personal", "working", "temp"]);

/**
 * AN ACT WHOSE OBJECT STANDS AS A WIKI (`takes/wiki`) hears the wiki its caller named, read where every address folds and by the same
 * names (`wikiNamed`). The plan comes back holding the space that wiki runs under; what the caller said stays in `said`. A line that
 * takes a bag's address (`takes/bag-uri`) hears the word inside it by the same book (`bagAddressByWord`), and a bare word means the bag of that word.
 */
async function wikisNamed(plan: CallPlan, reader: CallReader, asked: AddressReach, hold: Pick<CallSource, "bagStands" | "bagsCalled">, ctx: VerbContext): Promise<CallPlan> {
  const taking = (kind: string): string[] => takesLines(reader.textOf, plan.carrier).filter((line) => line.params["takes"] === kind && typeof plan.params[line.name] === "string").map((line) => line.name);
  const named = taking("wiki"), bags = taking("bag-uri");
  const reach: AddressReach = { ...asked, leaving: false };
  const params: Record<string, unknown> = { ...plan.params };
  // A CARD'S OWN HOME WIKI rides as its word (`default/forge`): this face's book turns it, as it turns one the caller types. A word the
  // book leads nowhere stands, and the act refuses by naming it. A visit's word waits for the visited face's own book (`target`).
  const home = params["recipe"];
  if (params["target"] === undefined && typeof home === "string" && home !== "" && home !== "default" && !spellsId(home)) {
    const heard = wikiNamed(home, await reachAsking(reach, (asking) => wikiNamed(home, asking)));
    if ("space" in heard) params["recipe"] = heard.space;
  }
  for (const name of named) {
    const word = String(params[name]), heard = wikiNamed(word, await reachAsking(reach, (asking) => wikiNamed(word, asking)));
    if ("refusal" in heard) throw new CallRefusal(heard.refusal.reason, heard.refusal.detail);
    params[name] = heard.space;
  }
  for (const name of bags) {
    // A BARE WORD MEANS THE BAG OF THAT WORD, as a bare word means a wiki.
    const typed = String(params[name]), said = WIKI_WORD.test(typed) && !OWN_LAYER_WORDS.has(typed) ? bagUri(typed) : typed, stands = await hold.bagStands?.(said) ?? false, word = faceBagWord(said);
    const called = stands || word === null ? [] : await hold.bagsCalled?.(word, ctx) ?? [], heard = bagAddressByWord(said, asked.names, stands, called);
    if ("several" in heard) throw new CallRefusal("address-word-shared", `${said} wears a word two of yours wear; name one: ${heard.several.join(", ")}`);
    params[name] = heard.uri;
  }
  return { ...plan, params };
}

/** The mark a call an act sent wears in place of a call of its own; nothing runs it. */
const NESTED: NonNullable<VerbContext["call"]> = () => Promise.reject(new Error("call-nested"));

/**
 * A PUT'S WORDS AS THEY REST: a private name in a link, an embed or a hand step turns by the pen's own rule, here, beside the caller's
 * book, before the words leave for whichever wiki takes them. The answer says each word it moved, and each name two things wear, which
 * stays as typed. A whole carrier stands as given: its block check covers its exact words. So does a `$:/` page, as at the pen.
 */
function wordsAtRest(source: CallSource, ctx: VerbContext, reach: AddressReach | null, params: Readonly<Record<string, unknown>>, elsewhere: boolean): { readonly params: Readonly<Record<string, unknown>>; readonly turned?: { readonly words: string } } {
  const fields = fieldsSaid(params["fields"]), text = typeof params["text"] === "string" ? params["text"] : fields?.["text"];
  if (source.referencesOf === undefined || reach === null || typeof text !== "string" || String(params["title"] ?? "").startsWith("$:/") || framesCarrier(text)) return { params };
  const shared = new Set<string>();
  const runs = runsAt(reach), spaceOf: SpaceOf = (word) => { const space = runs(word); if (space === null && reach.names.shared({ wiki: word }).length > 1) shared.add(word); return space; };
  const placeOf = (place: string): string | null => { const named = wikiNamed(place, { ...reach, leaving: false }); return "space" in named ? named.space : null; };
  const { text: rests, moved, two } = source.referencesOf(ctx, (address) => addressBy(address, spaceOf, placeOf))(text, typeof fields?.["type"] === "string" ? fields["type"] : "", elsewhere);
  const said = [
    ...(moved.length > 0 ? [`your names rest as the words others can open: ${[...new Set(moved.map(({ from, to }) => `${from} → ${to}`))].join(", ")}`] : []),
    ...[...shared, ...two.keys()].map((word) => `${word} names more than one here, so it stays as typed`),
  ];
  if (said.length === 0) return { params };
  const next = typeof params["text"] === "string" ? { ...params, text: rests } : { ...params, fields: { ...fields, text: rests } };
  return { params: next, turned: { words: said.join("; ") } };
}

/** An act's words as they rest: each param its card marks `rests/page` holds the text of a page the act lands, so it takes the put's own rule. */
function actWordsAtRest(reader: CallReader, plan: CallPlan, rest: (params: Readonly<Record<string, unknown>>) => ReturnType<typeof wordsAtRest>): ReturnType<typeof wordsAtRest> {
  let params = plan.params;
  const said: string[] = [];
  for (const { name } of takesLines(reader.textOf, plan.carrier).filter((line) => line.params["rests"] === "page")) {
    const heard = rest({ title: params["title"], text: params[name] });
    if (heard.turned !== undefined) said.push(heard.turned.words);
    if (heard.params["text"] !== params[name]) params = { ...params, [name]: heard.params["text"] };
  }
  return said.length === 0 ? { params } : { params, turned: { words: said.join("; ") } };
}

/** What a call means, before anything runs: an answer already whole (a bind), a record to leave for another face, or a plan to run. */
type CallMeaning =
  | { readonly means: "answer"; readonly answer: Record<string, unknown> }
  | { readonly means: "leave"; readonly input: Omit<LeaveInput, "ctx">; readonly toAddress: string | null; readonly reach: AddressReach }
  | { readonly means: "run"; readonly plan: CallPlan; readonly reader: CallReader; readonly reach: AddressReach | null; readonly visits: boolean };

/** The reads a terminal or a seat runs at its own door, each by the verb it asks there. */
const HOST_READS: Readonly<Record<string, string>> = { "lar:///engine.wiki.renders": "wiki-render", "lar:///engine.meme.projects": "meme-project" };

/** What stands at each place a call names whole: `place` under its title, and `onto` where a `to` says where it turns. */
function placesSaid(params: Readonly<Record<string, unknown>>, reach: AddressReach): Readonly<Record<string, PlaceAsked>> {
  const at = (title: unknown): PlaceAsked => {
    const asked = placeAsked(String(title), reach.names, reach);
    if (asked.refusal !== undefined) throw new CallRefusal(asked.refusal.reason, asked.refusal.detail);
    return asked.place;
  };
  return { place: at(params["title"]), ...(typeof params["to"] === "string" ? { onto: at(params["to"]) } : {}) };
}

/** THE READING OF A CALL, apart from its running (the-herm-stands-first): it folds the address, routes the word and binds the params. */
async function meaningOfCall(table: VerbTable, source: CallSource, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<CallMeaning> {
  const raw = args["params"];
  let params = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  let verb = typeof args["verb"] === "string" ? args["verb"].trim() : "";
  const sigil = typeof args["sigil"] === "string" ? args["sigil"] : (isCallSigil(verb) ? verb : "");
  if (sigil !== "") {
    const read = callOfSigil(sigil, source.parse, source.evaluator);
    verb = read.word;
    params = { ...params, ...read.params };
  }
  const surface = surfaceOf(typeof args["surface"] === "string" ? args["surface"] : "console");
  // A LINE'S BARE WORDS SIT BEFORE THE ADDRESS FOLDS, so an address reads the same bare and as `title=`.
  if (args["bind"] !== true && Array.isArray(args["words"])) {
    const own = await source.readerOf(ctx, {});
    try { ({ word: verb, params } = seatWords(own, (args["words"] as unknown[]).filter((w): w is string => typeof w === "string" && w !== ""), params)); }
    catch (fault) { throw await voicedRefusal(fault, own, source.voice, verb); }
  }
  // A TYPED NAME TURNS INTO ITS KEY HERE, beside the caller's own book and before any wiki gets picked (`typed-names.ts`).
  if (source.keysOf !== undefined) params = namesTurned(params, source.keysOf(ctx));
  // THE ADDRESS RESOLVES ONCE, HERE (shores-speak-the-address): `title=lar://<wiki>/…` folds into the hostless title and the
  // wiki's recipe before any reader picks a wiki, for the CLI, the MCP seat and a sigil alike.
  let reach: AddressReach = { names: source.names !== undefined ? await source.names(ctx) : bookReader({ mine: null }), faces: source.faces?.(ctx), visits: source.visits?.(ctx), realms: source.realms?.(), leaving: source.leave !== undefined };
  reach = await reachAsking(reach, (asking) => {
    for (const said of [params["title"], params["to"], verb]) if (typeof said === "string") foldAddressParams({ title: said }, asking.names, { ...asking, leaving: true, whole: true });
  });
  const spokenTitle = typeof params["title"] === "string" ? params["title"].trim() : "";
  // AN ACT'S OWN ADDRESS NAMES THE WIKI IT RUNS IN: the word folds to its hostless bearing here, before anything routes by it.
  const acted = actAddressOf(verb, reach);
  verb = acted.word;
  // THE ADDRESS ALONE NAMES A READ'S WIKI: a spoken `recipe` refuses before the fold sets the one the door reads by, against the
  // caller's own carriers, since the word itself may name a wiki out of reach.
  // A terminal line's words route longest spelling first, as its bind reads them; what stands past the door's words sits in its seats.
  const words = args["bind"] === true && Array.isArray(args["words"]) ? (args["words"] as unknown[]).filter((w): w is string => typeof w === "string" && w !== "") : [];
  const spelled = words.length > 0 ? spellings(words).map((n) => ({ word: words.slice(0, n).join(" "), seated: words.slice(n) })) : verb === "" ? [] : [{ word: verb, seated: [] }];
  const wholeSaid = namesWholeWiki(params["title"]);
  let places: Readonly<Record<string, PlaceAsked>> | null = null;
  if (params["recipe"] !== undefined || params["uri"] !== undefined || wholeSaid || words.length > 0) {
    const own = await source.readerOf(ctx, {});
    for (const { word, seated } of spelled) {
      const refused = recipeUnspoken(own, word, params, surface, (said) => addressedParams(said, reach), sigil !== "", typeof args["file"] === "string" ? args["file"] : "", seated);
      if (refused !== null) throw await voicedRefusal(refused, own, source.voice, word);
    }
    // THE CARD SAYS WHERE A WHOLE WIKI ANSWERS, so the fold hears it before the address picks a wiki.
    if (wholeSaid && spelled.some(({ word }) => wholeAnswered(own, word, params))) reach = { ...reach, whole: true };
    // A CARD THAT WORKS A WHOLE PLACE (`of/place`) hears what stands at it, and no fold picks a wiki: the place itself stands as the object.
    if (wholeSaid && spelled.some(({ word }) => worksAPlace(own, word, params))) places = placesSaid(params, reach);
  }
  // A RENAME'S `to=` rides the same fold: the title's wiki and the new title's wiki read as one, or the call refuses by name.
  const renames = verb === "rename" || /\/engine\.record\.renames$/.test(verb);
  const read = places === null ? foldAddressParams(params, reach.names, reach) : { params };
  const folded = renames && places === null ? foldRenameTarget(params, read, reach.names, reach) : read;
  if ((verb === "msg" || verb.endsWith("/engine.msg.lands")) && params["mu"] === "00" && folded.refusal === undefined && folded.visit !== undefined) {
    throw new CallRefusal("msg-withdraw-cross-face", `a withdrawal cannot inspect replies in ${folded.visit}'s wiki; wear that face to withdraw the message. Nothing moved`);
  }
  if (folded.refusal !== undefined) {
    const { reason, detail, cure } = folded.refusal;
    // The cure keeps every word the caller said and moves the address alone; a crossed `recipe=` leaves, since the title names the wiki.
    const kept = Object.fromEntries(Object.entries(params).filter(([key]) => key !== "recipe" || reason !== "island-recipe-crossed"));
    throw new CallRefusal(reason, detail, cure === undefined ? undefined : cureCall(verb === "" ? "get" : verb, { ...kept, ...cure }));
  }
  const byAddress = params["recipe"] === undefined;
  // THE VISIT RIDES BESIDE THE WORDS, never among them: the fold's `target` waits here until a card binds, so a word a caller spoke
  // meets the card as any other word does.
  const { target: visited, ...hostless } = folded.params;
  if (folded.visit === undefined) params = folded.params;
  else params = params["target"] === undefined ? hostless : { ...hostless, target: params["target"] };
  // THE ACT'S ADDRESS HANDS ITS WIKI DOWN AS THE TITLE'S FOLD DOES: a card that takes its wiki from the address reads it as `recipe`;
  // any other card refuses by name, and an act address beside a title that names another wiki refuses naming both.
  if (acted.space !== null) {
    const { recipe: titled, ...rest } = params;
    if (typeof titled === "string" && titled !== "" && titled !== acted.space) {
      throw new CallRefusal("address-wikis-crossed", `${acted.spoken} names the wiki ${acted.space} and title=${spokenTitle} names the wiki ${titled}; one call runs in one wiki, so name it once`);
    }
    if (!wikiRidesInside(await source.readerOf(ctx, {}), verb, rest)) {
      throw new CallRefusal("act-wiki-unread", `${acted.spoken} names a wiki in the act's own address, and ${verb} reads none there (its title= names the wiki a record stands in); speak the act hostless`, cureCall(verb, spokenParams(params, reach)));
    }
    params = { ...rest, recipe: acted.space };
  }
  // A BLANK WIKI READS WHERE THE CALLER STANDS (`here`, the wiki a page's button stands in): it fills the wiki a card takes from its
  // address, and leaves every other card's call as spoken.
  const here = typeof args["here"] === "string" ? args["here"].trim() : "";
  if (here !== "" && folded.visit === undefined && speaksBlankWiki(spokenTitle) && wikiRidesInside(await source.readerOf(ctx, { recipe: here }), verb, params)) params = { ...params, recipe: here };
  // THE ADDRESS GOES BACK OUT AS IT CAME IN: a source that holds the caller's names stands at a shore, so its answers and cures spell
  // another wiki in the address. A source with none (a wiki VM's own port) reads its one wiki, where every title already reads as here.
  const atShore = source.names !== undefined;
  // An act whose own address named the wiki says it there again, and the `recipe` it folded to leaves.
  const speak: CallSpeech | undefined = acted.space !== null
    ? Object.assign(({ recipe: _folded, ...said }: Readonly<Record<string, unknown>>) => said, { word: (word: string) => (word === acted.word ? acted.spoken : word) })
    : atShore ? (said) => spokenParams(folded.visit === undefined ? said : { ...said, target: visited }, reach) : undefined;
  // A VISIT'S WIKI BELONGS TO THE VISITED FACE, so the caller's own carriers route it.
  const reader = await source.readerOf(ctx, folded.visit === undefined ? params : {});
  // A VISIT READS; A WRITE ASKS: the visit joins a plan whose door reads across faces, and every other door refuses by name. A door the
  // terminal or the seat runs hears the address whole, as the caller spoke it, and the vessel folds it when that door asks.
  const visiting = (plan: CallPlan): CallPlan => {
    if (folded.visit === undefined) return plan;
    const seat = table.seatOf(plan.address), params = { ...plan.params, target: visited };
    if (!CROSS_FACE_READ_VERBS.has(seat === undefined ? HOST_READS[plan.address] ?? "" : seatVerbOf(seat, reactorArgs(params, seat)))) {
      const at = typeof visited === "string" ? /^h(\d+)$/.exec(visited)?.[1] : undefined;
      throw new CallRefusal("cross-face-write-refused", `${verb || plan.address} names the realm of the face ${folded.visit}; a read visits another lit face, a put there leaves its record in that face's working layer at once, a delete there removes it from that layer the same way, a rename there moves it inside that layer, and any other write there needs that face worn (\`lares wear <n>\`). Nothing moved`,
        at === undefined ? `lares wear <${folded.visit}'s number>` : `lares wear ${at}`);
    }
    const { recipe: _recipe, ...said } = plan.params;
    return { ...plan, params: seat === undefined || plan.host ? { ...said, title: spokenTitle } : params };
  };
  // THE BIND ALONE (`bind: true`): a terminal line's words, longest spelling first, bind against the carrier the stack routes,
  // and nothing runs. The answer names the address and the bound params; a line no spelling routes answers `bound: false`.
  // A door's own handler then runs on the terminal, so a typo refuses by name before any act, against the live stack.
  if (args["bind"] === true && Array.isArray(args["words"])) {
    const words = (args["words"] as unknown[]).filter((w): w is string => typeof w === "string" && w !== "");
    try {
      for (const n of spellings(words)) {
        const spelled = words.slice(0, n).join(" ");
        let plan: ReturnType<typeof planCall>;
        try {
          wordsSeated(reader, spelled, params, words.slice(n));
          plan = await wikisNamed(visiting(planCall(reader, spelled, params, surface, source.now, speak, byAddress)), reader, reach, source, ctx);
        } catch (fault) { if (fault instanceof CallRefusal && fault.reason === "call-unrouted") continue; throw fault; }
        return { means: "answer", answer: { bound: true, spelled, address: plan.address, params: plan.params } };
      }
      return { means: "answer", answer: { bound: false } };
    } catch (fault) {
      throw await voicedRefusal(fault, reader, source.voice, words.join(" "));
    }
  }
  if (verb === "") throw new Error("call: name args.verb (a verb word, a skin spelling or an affordance address) or args.sigil (a whole call sigil)");
  // A PUT TO ANOTHER FACE'S REALM LEAVES A RECORD THERE (a-face-leaves-things-for-another-at-once): a visit reads, and a put routes to the
  // island's leave, which vows it to that face's own hand and answers by the drain. A dark face answers a put, a delete or a rename alone; every other verb
  // naming it refuses as a shut face, and a lit face's other writes refuse below as before.
  if (folded.visit !== undefined && source.leave !== undefined) {
    // A LOCKED FACE'S NAMED WIKI stands in no book of this caller: the plan reads the put's shape over the caller's own
    // wiki, and the wiki's name rides to the island apart (the receiving face's own seat opens it when it lights).
    const { recipe: darkWiki, ...bareDark } = params;
    let leavePlan: ReturnType<typeof planCall> | undefined;
    try { leavePlan = planCall(reader, verb, folded.dark === true ? bareDark : params, surface, source.now, speak); } catch { leavePlan = undefined; }
    const leaveSeat = leavePlan === undefined ? undefined : table.seatOf(leavePlan.address);
    const leaveArgs = leavePlan === undefined || leaveSeat === undefined ? undefined : reactorArgs(leavePlan.params, leaveSeat);
    const leaveVerb = leaveSeat === undefined || leaveArgs === undefined ? undefined : seatVerbOf(leaveSeat, leaveArgs);
    if (leavePlan !== undefined && leaveArgs !== undefined && isShoreVotumVerb(leaveVerb) && !isDryPlan(leavePlan)) {
      const at = typeof visited === "string" ? /^h(\d+)$/.exec(visited)?.[1] : undefined;
      const { recipe, bag: _bag, mu: _mu, ...putArgs } = leaveArgs;
      const namedWiki = folded.dark === true ? darkWiki : recipe;
      // A RENAME ANSWERS BY ADDRESS: the new title reads in the same realm and wiki its old one stands in.
      const to = typeof putArgs["to"] === "string" ? putArgs["to"] : null;
      return { means: "leave", reach, toAddress: to === null ? null : addressOf(to, typeof namedWiki === "string" && namedWiki !== "" ? namedWiki : "default", reach, folded.visit),
        input: { verb: leaveVerb, face: folded.visit, ordinal: at === undefined ? null : Number(at), dark: folded.dark === true, vower: Object.keys(reach.faces ?? {})[0] ?? null,
          wiki: typeof namedWiki === "string" && namedWiki !== "" && namedWiki !== "default" ? namedWiki : null, args: putArgs, address: spokenTitle } };
    }
    if (folded.dark === true) throw new CallRefusal("face-not-open", `${verb} names the realm of the face ${folded.visit}, which stands locked on this house; a locked face receives a put, a delete or a rename (it lands when the face lights), and a read waits until it lights. Nothing ran.`);
  }
  try {
    const plan = await wikisNamed(visiting(planCall(reader, verb, params, surface, source.now, speak, byAddress)), reader, reach, source, ctx), rests = atShore ? table.seatOf(plan.address)?.rests : undefined;
    const rested = rests === undefined ? plan.params : rests(plan.params, reach);
    return { means: "run", plan: { ...plan, params: { ...rested, ...places } }, reader, reach: atShore ? reach : null, visits: folded.visit !== undefined };
  }
  catch (fault) {
    throw await voicedRefusal(fault, reader, source.voice, verb);
  }
}

/** How many leading words of a line may spell its door, the longest first: no carrier's spelling runs past four. */
const spellings = (words: readonly string[]): number[] => [4, 3, 2, 1].filter((n) => n <= words.length);

/** A `covered` as the asker reads it: the receiving wiki calls the title its own, and the face that opens a draft there gets its name. */
function coveredAbroad(covered: unknown, { args, address, face }: { readonly args: Readonly<Record<string, unknown>>; readonly address: string; readonly face: string }): unknown {
  const words = (covered as { words?: unknown } | null)?.words, title = args["title"];
  return typeof words !== "string" || typeof title !== "string" || title === "" ? covered : { ...(covered as object), words: ['title=', 'title="'].reduce((said, lead) => said.replaceAll(`${lead}${title.split("#")[0]}`, `${lead}${address.split("#")[0]}`), words).replace("its own face alone opens", `${face} alone opens`) };
}

/** The answer of a leave: where the record rests, and whether it landed or waits for its face. */
function leftAnswer({ input, toAddress }: Omit<Extract<CallMeaning, { means: "leave" }>, "reach">, answered: LeaveAnswer): Record<string, unknown> {
  if (answered.status === "refused") throw new CallRefusal(answered.reason, answered.detail);
  const to = typeof input.args["to"] === "string" ? input.args["to"] : null;
  return { verb: input.verb, title: input.address, address: input.address, ...(to === null ? {} : { to, ...(toAddress === null ? {} : { toAddress }) }), face: input.face, status: answered.status, id: answered.id,
    ...(answered.outcome ? { outcome: answered.outcome } : {}), ...(answered.covered === undefined ? {} : { covered: coveredAbroad(answered.covered, input) }),
    ...(answered.status === "landed" ? { landed: true } : { owed: true, ...(answered.waits ? { waits: answered.waits } : {}) }) };
}

export interface VerbDispatcherOptions {
  readonly daemon:    CompositeStore;
  /**
   * The island's ANSWER store (`answerStore`): the outcome ledger and effect index this dispatcher writes and reads, in
   * memory alone. No recipe composes it and no mirror names it, so no answer reaches a projected layer by placement.
   */
  readonly answers:   CompositeStore;
  readonly registry:  VerbTable;
  readonly verifier?: CapabilityVerifier;
  /** Who a verb presents as. Absent: the invocation's own `requestedBy`. The one place every cap check resolves it. */
  readonly presenterOf?: (invocation: Verb) => string;
  /** The id a wiki runs under for whoever presents: each open face's wiki runs in an island of its own. Absent, the slug names it. */
  readonly islandOf?: (slug: string, presenter: string) => string;
  /** True for a verb the vessel's own presence channel took; the verifier reads it as `channel: "local"`. */
  readonly localOf?: (invocation: Verb) => boolean;
  readonly surfaceOf?: (invocation: Verb) => boolean;
  /** The asker's hand the island booked for this exact act; absent where no door read one. */
  readonly askerOf?: (invocation: Verb) => Hand | undefined;
  /** The chore's receipt mark the island booked for this exact act; the outcome carries it. Absent where none. */
  readonly choreOf?: (invocation: Verb) => ChoreReceiptMark | undefined;
  /** The face a session wore, as the island booked it with this exact act; absent for every ask that rode no session. */
  readonly wornOf?: (invocation: Verb) => SessionWorn | undefined;
  /** Whom the face this ask speaks as signs as in a wiki (`VerbContext.signsAs`); null where it signs nobody there. */
  readonly signsAs?: (invocation: Verb, slug: string) => Promise<string | null>;
  /** The ask has concluded (answered, refused, skipped as a redelivery, or crashed): the caller retires what it booked for it. */
  readonly onConcluded?: (requestId: string) => void;
  /** Route a verb to main. `signal` aborts when the dispatcher gives up on the ask (a mount that timed out), so the router drops what it holds for it.
   *  `beside` crosses with the verb and never in its args. */
  readonly routeFn?:  (invocation: Verb, signal?: AbortSignal, beside?: Beside) => Promise<Record<string, unknown>>;
  /** What this ask may do in the wiki `slug`, worked out from what the island holds and booked, never from the ask's args. */
  readonly grantOf?:  (slug: string, context: VerbContext, hat?: string) => Promise<WikiGrant>;
}

/** What a held watch's caller hears once its ask is withdrawn, wherever the watch stood; `id` where the watch had one. */
export const watchWithdrawn = (id?: string): VerbRefusal => new VerbRefusal("watch-withdrawn",
  `watch-withdrawn: the caller left (its line dropped, or it cancelled the ask) or its face closed, so ${id === undefined ? "the watch" : `watch ${id}`} dropped with its record; start again with \`lares watch filter=<filter>\`.`);

/** Reads that HOLD: each ask waits on its own, so none shares another's run. */
const HELD_READS: ReadonlySet<string> = new Set(["events", "filter-watch"]);

/** A read that may share one run with its twins: it writes nothing, names no effect, holds nothing and visits no face. */
function folds(invocation: Verb): boolean {
  return READ_VERBS.has(invocation.action) && !HELD_READS.has(invocation.action) && !invocation.effectKey && invocation.args["target"] === undefined;
}

/** JSON with object keys sorted, so two spellings of one ask read as one key. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v);
}

/**
 * THE TURN A NOI CROSSING TAKES: the one far record it lands (its space and its title), or null for any other ask. A wire keeps
 * one msg per target, so its next head crosses onto the same title; heads are hashes and name no order, so only the order the
 * fires arrived in tells the newer from the older.
 */
function crossingTurnOf(invocation: Verb): string | null {
  if (invocation.listenable === undefined || !NOI_LISTENABLES.has(invocation.listenable)) return null;
  const { recipe, title } = invocation.args as Record<string, unknown>;
  return typeof recipe === "string" && typeof title === "string" ? canonical([recipe, title]) : null;
}

/** One read waiting for the run its key owes. */
interface FoldedRead {
  readonly invocation: Verb;
  readonly signal: AbortSignal;
  readonly done: () => void;
  readonly fail: (error: unknown) => void;
}

/** Whether the seat a grant speaks for meets a layer of its wiki that no island laid in this life yet. */
const unregistered = ({ wiki, place, face }: WikiGrant): boolean =>
  (["working", "personal"] as const).some((kind) => { const { edit } = (face ?? place).bags[wikiSlotUri(wiki, kind)] ?? {}; return edit?.ok === false && edit.kind === "layers-unlaid"; });

/** One verb leaving the door for a wiki's own island, and what the door alone reads for it; `mints` marks one that opens its wiki to write. */
export interface WikiCrossing { readonly verb: string; readonly args: Readonly<Record<string, unknown>>; readonly slug: string; readonly hat?: string; readonly asked?: Omit<WikiGrantAsked, "act"> }

/** The roads a granted verb crosses by: the grant for its asker, the wiki's island, and the wake of one that sleeps. */
export interface GrantedRoads {
  readonly grantOf: (slug: string, ask: VerbContext, hat?: string) => Promise<WikiGrant>;
  readonly run: (invocation: Verb, signal: AbortSignal | undefined, rides: { readonly asker?: Hand; readonly grant: WikiGrant }) => Promise<Record<string, unknown>>;
  readonly wake: (island: string, invocation: Verb) => Promise<void>;
}

/** Run one verb in its wiki's own island, under the grant read for whoever asks. Its door already admitted the ask. */
export async function crossGranted({ grantOf, run, wake }: GrantedRoads, { verb, args, slug, hat, asked }: WikiCrossing, context: VerbContext): Promise<Record<string, unknown>> {
  const { action, requestId } = context.invocation;
  for (let said = args, answered: readonly string[] | undefined;;) {
    const invocation = { ...context.invocation, action: verb, args: said }, read = (): Promise<WikiGrant> => grantOf(slug, { ...context, invocation }, hat);
    let grant = await read();
    // A layer registers as its wiki opens. So where one stands unregistered the wiki opens first, whole, and
    // the grant reads again: a layer still unregistered then stands nowhere.
    if (unregistered(grant)) {
      await wake(islandOfGrant(grant), invocation).catch((cause: Error) => { throw new VerbRefusal("wiki-unreached", `wiki-unreached: ${verb}: the wiki "${slug}" does not wake here (${cause.message})`); });
      grant = await read();
    }
    const answer = await run(invocation, context.signal, { ...(context.asker ? { asker: context.asker } : {}), grant: { ...grant, ask: { act: { action, requestId }, ...asked, ...(answered ? { answered } : {}) } } })
      .catch((cause: unknown) => { throw verb === "filter-watch" && context.signal?.aborted ? watchWithdrawn(typeof said["id"] === "string" ? said["id"] : undefined) : cause; });
    // The wiki moved under a held watch, so the watch goes on from where it stood, under a grant that names what the wiki holds now.
    if (verb !== "filter-watch" || answer["band"] !== "moved") return answer;
    said = { ...said, id: answer["id"], asOf: answer["asOf"] };
    answered = answer["had"] as string[];
  }
}

export class VerbDispatcher {
  private live = false;
  /** ACTS ACCUMULATE: every ask passes the intake once, in arrival order, and none leaves it unstarted but a withdrawn one. */
  private readonly intake = serialLane();
  private readonly foldedReads = new Map<string, FoldedRead[]>();
  /** READS COALESCE: one run per key at a time; asks that arrive while it runs share exactly one more. */
  private readonly reads = new CoalesceSeat<string>({
    lanes: "per-key",
    run: (key) => this.runReads(key),
    yieldPort: () => Promise.resolve(),
    report: (error) => console.error("[verb-dispatcher] read gate crashed:", error),
  });
  private readonly inFlightAbort = new Map<string, AbortController>();
  /**
   * Effect dedup (D1, P2.5 iter 4) — one chained promise per effectKey. A second attempt
   * under a NEW requestId with the SAME effectKey finds this entry and chains onto it
   * (awaits the first, THEN re-reads the effect index) rather than racing it — see
   * `dispatchWithEffectDedup` below. Cleared once the chain it names has settled.
   */
  private readonly inFlightEffect = new Map<string, Promise<void>>();
  /** One chained promise per far record a noi crossing lands (`crossingTurnOf`); cleared once its chain settles. */
  private readonly inFlightCrossing = new Map<string, Promise<void>>();

  constructor(private readonly opts: VerbDispatcherOptions) {}

  /** Run the invocation's handler — local registry first, else the verify-then-delegate
   *  route to main, else a "no handler" refusal. Shared by the plain-dispatch path and
   *  the effect-dedup "run fresh" path (both end up calling exactly this). */
  private async runHandler(invocation: Verb, signal?: AbortSignal): Promise<Record<string, unknown>> {
    if (this.opts.registry.has(invocation.action)) {
      return runLocalVerb(invocation, { ...this.opts, ...(signal ? { signal } : {}) });
    }
    if (this.opts.routeFn) {
      await this.clearRouted(invocation);
      return this.opts.routeFn(invocation, undefined, this.besideOf(invocation));
    }
    throw new Error(`no handler registered for "${invocation.action}"`);
  }

  private besideOf(invocation: Verb): Beside {
    const asker = this.opts.askerOf?.(invocation);
    return asker ? { asker } : {};
  }

  /**
   * AN ACT IN A WIKI'S OWN ISLAND: this table's fence answers first, then the grant gets built, and it crosses to main beside the verb.
   * `context` belongs to the ask the door already runs, so its presenter, its hand and its request id ride on.
   */
  async routeGranted(crossing: WikiCrossing, context: VerbContext): Promise<Record<string, unknown>> {
    const { grantOf, routeFn, registry } = this.opts, { verb, slug } = crossing;
    if (!grantOf || !routeFn) throw new Error(`no grant stands for "${verb}" in wiki "${slug}"`);
    await registry.settled(verb, context);
    registry.admitRouted(verb, context);
    return crossGranted({ grantOf, run: routeFn, wake: (island, invocation) => this.mountAimedWiki(island, invocation) }, crossing, context);
  }

  /**
   * A VERB OF THE HOUSE'S OWN TABLE, asked by a reactor here for the caller it already serves. It meets each gate a routed ask meets
   * (the fence, the hand, the seat's canon, the cap), read off that caller's own context, before main runs it. One ask of a call waits at a time (`delegation-book.ts`).
   *
   * A VERB THIS TABLE REGISTERS ASKS NO ROUTED CAP: the table admits it and hands its run to the house, and what it asks of a bag it asks
   * for itself. Main hears the presenter this island settled, never the claim the ask came with.
   */
  async routeHouse(verb: string, args: Readonly<Record<string, unknown>>, context: VerbContext): Promise<Record<string, unknown>> {
    const { registry, routeFn, verifier } = this.opts, { asker, signal } = context;
    if (!routeFn) throw new Error(`no road to the house stands for "${verb}"`);
    const invocation = { ...context.invocation, action: verb, args, ...(context.presenter !== undefined ? { requestedBy: context.presenter } : {}) };
    await registry.settled(verb, context);
    registry.admitRouted(verb, context);
    refuseSeatCanonRouted(invocation, asker);
    if (verifier && !registry.has(verb)) await gateRoutedVerb(invocation, verifier, context.presenter ?? invocation.requestedBy, context.local === true);
    // The session asked by the card's name and the house hears its own, so the ask says whose session it serves.
    const servesFor = context.worn?.presenter;
    return routeFn(invocation, signal, { ...(asker ? { asker } : {}), ...(servesFor !== undefined ? { servesFor } : {}) });
  }

  /**
   * THE CLEARANCE A ROUTED VERB MEETS before main runs it under this island's trust: the fence, for a wiki-addressing
   * envelope or an ask that did not arrive local, then the capability. A refusal throws. The delegate route meets it
   * before it posts to main, and a session's face entry meets it alone (`daemon:gate-verb-request`) before main runs
   * the entry as the session's face, its answer on the socket.
   */
  async clearRouted(invocation: Verb, given?: { readonly local: boolean; readonly presenter: string }): Promise<void> {
    // A face entry's clearance (`given`) comes from the session door, whose socket already refused a seat's hand-only act, so it carries the
    // hand mark; a PLACED ask has no `given` and must have arrived on the surface path for a hand-only verb to pass.
    // A face entry's clearance names its locality and presenter itself (the session door verified both), so no ask the
    // island holds ever lends or borrows them.
    const presenter = given?.presenter ?? this.opts.presenterOf?.(invocation) ?? invocation.requestedBy;
    const local = given?.local ?? this.opts.localOf?.(invocation) === true;
    // A wiki-addressing envelope meets the fence by its presenter. Any other routed ask that did not arrive local (a
    // content ask) names no presenter that can wear a face here, so the fence reads it as naming none.
    // The asker the island booked with this act rides too: a hand-only verb admits a hand the door read (`cli`) or a keeper pass proved (`tab`).
    const asker = given === undefined ? this.opts.askerOf?.(invocation) : undefined;
    const routed: VerbContext = { daemon: this.opts.daemon, invocation, ...(local ? { presenter } : {}), local, surface: given !== undefined || this.opts.surfaceOf?.(invocation) === true, ...(asker ? { asker } : {}), cap: makeCapVerify(this.opts.verifier, presenter, local) };
    const fenced = routedAddressesWiki(invocation) || !local;
    if (fenced) await this.opts.registry.settled(invocation.action, routed);
    this.opts.registry.admitRouted(invocation.action, routed, fenced);
    // A face entry (`given`) rides a session the door cleared; a placed ask carries the asker the island booked with it.
    if (given === undefined) refuseSeatCanonRouted(invocation, asker);
    // Verify-then-delegate: the keyholder worker gates the cap BEFORE
    // routing to main; main then trusts the worker→main channel as the
    // capability (project_verification_placement). Enforced only when a
    // real verifier exists; a pre-sovereign/test island (no verifier)
    // routes as before.
    if (!this.opts.verifier) return;
    try {
      await gateRoutedVerb(invocation, this.opts.verifier, presenter, local);
    } catch (refusal) {
      // THE MOUNT FOLLOWS THE VERIFIER'S OWN WORD. A wiki's layers lay at its first mount, so the one denial that asks
      // for a mount reads `layers-unlaid` for a slot of the wiki the act aims at: a presenter the verifier denies for any
      // other reason (no face, no seat) never reaches a mount, and the fence ran before.
      const slug = routedWikiSlug(invocation);
      const unregistered = refusal instanceof RoutedCapDenied && refusal.kind === "layers-unlaid" ? refusal.bagUrl : undefined;
      if (!slug || !unregistered || wikiSlugOfBag(unregistered) !== slug) throw refusal;
      await this.mountAimedWiki(this.opts.islandOf?.(slug, presenter) ?? slug, invocation);
      await gateRoutedVerb(invocation, this.opts.verifier, presenter, local);
    }
  }

  /**
   * W27: an act aimed at a wiki no island mounts asks the vessel to mount it, and refuses by name when the mount cannot
   * stand. It follows the fence and the verifier's own `layers-unlaid` (see clearRouted), so only a presenter the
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
   * Effect dedup (D1, P2.5 iter 4) — before running, read `<answer home>/effects/<effectKey>`.
   * A prior `done` attempt under a DIFFERENT requestId with a MATCHING input digest (the digest the
   * effect record itself names) answers this attempt as a copy (`effect-of: priorRequestId`) and never
   * runs the handler: the copy carries the prior body where this island's answer ring still holds
   * it, and the entry's own measure of it (`result-sha256`, `result-bytes`) where the body left. A changed-digest reuse of the same effectKey string skips the shortcut (logged by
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
      const asker = this.opts.askerOf?.(invocation);
      this.opts.registry[registered ? "admit" : "admitRouted"](invocation.action, {
        daemon: this.opts.daemon, invocation, cap: async () => ({ ok: false, reason: "replay" }), ...named, local, surface: this.opts.surfaceOf?.(invocation) === true, ...(asker ? { asker } : {}),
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

    const priorFact = await this.opts.answers.getLive(EFFECT_URI_PREFIX + effectKey);
    // WITHDRAWN AT THE QUEUE: a caller that left while its ask waited behind this effect key runs nothing and copies nothing.
    if (signal?.aborted) return;
    const priorRequestId = priorFact ? String(priorFact.tiddler["request-id"] ?? "") : "";
    if (priorRequestId) {
      const field = (fields: Record<string, unknown> | undefined, key: string): string | undefined =>
        typeof fields?.[key] === "string" && (fields[key] as string).length > 0 ? fields[key] as string : undefined;
      const effectRecord = priorFact!.tiddler as Record<string, unknown>;
      // THE EFFECT RECORD ANSWERS BY ITSELF: it names its attempt's digest and the measure of the body that attempt left, so
      // the decision joins no outcome entry. An entry that names no digest names no claim to compare, and the attempt runs fresh.
      const priorDigest = field(effectRecord, "input-digest");
      const resultSha256 = field(effectRecord, "result-sha256");
      const resultBytes = field(effectRecord, "result-bytes");
      if (priorDigest === undefined) console.log(`[verb-dispatcher] effect "${effectKey}" names prior request "${priorRequestId}" and no input digest — running fresh, no dedup`);
      if (priorDigest === inputDigest) {
        // THE BODY, WHERE THIS ISLAND STILL HOLDS IT: its answer ring. A body
        // that will not parse matches nothing, and a body that left answers by its measure alone.
        const held = answerRingOf(this.opts.answers).get(priorRequestId)?.tiddler as Record<string, unknown> | undefined;
        const heldResults = held?.["status"] === "done" ? field(held, "results") : undefined;
        let priorResults: Record<string, VerbTargetResult> | null = null;
        let torn = false;
        if (heldResults !== undefined) {
          try { priorResults = JSON.parse(heldResults) as Record<string, VerbTargetResult>; }
          catch { torn = true; console.log(`[verb-dispatcher] effect "${effectKey}" indexes prior request "${priorRequestId}" whose results do not parse — no body rides this copy`); }
        }
        // A VISIT NEVER REPLAYS: an index naming a visit's outcome copies nothing, and the reactor runs afresh.
        const visit = priorResults !== null && isVisitResults(priorResults);
        // A copy answers a body or the measure of one: a prior that offers neither (a torn body beside no hash) runs fresh.
        const answerable = priorResults !== null || resultSha256 !== undefined;
        if (!visit && answerable && this.replayAdmitted(invocation)) {
          await copyEffectOutcome(this.opts.answers, invocation, {
            priorRequestId, priorResults, inputDigest, ...this.markOf(invocation),
            ...(resultSha256 !== undefined && { resultSha256 }), ...(resultBytes !== undefined && { resultBytes }),
          });
          return;
        }
        if (torn && !answerable) console.log(`[verb-dispatcher] effect "${effectKey}" (request=${invocation.requestId}, prior=${priorRequestId}) names no readable body and no measure — running fresh, no dedup`);
      } else if (priorDigest !== undefined) {
        console.log(`[verb-dispatcher] effect "${effectKey}" reused with a changed digest (request=${invocation.requestId}, prior=${priorRequestId}) — running fresh, no dedup`);
      }
    }

    await dispatchVerb(this.opts.answers, invocation, () => this.runHandler(invocation, signal), this.opts.choreOf?.(invocation));
  }

  /** The chore mark the island booked for this act, as an outcome's spread (empty where none). */
  private markOf(invocation: Verb): { chore?: ChoreReceiptMark } {
    const chore = this.opts.choreOf?.(invocation);
    return chore !== undefined ? { chore } : {};
  }

  start(): void {
    if (this.live) return;
    this.live = true;
    console.log(`[verb-dispatcher] live — handlers: ${this.opts.registry.list().join(", ") || "(none)"}`);
  }

  stop(): void {
    this.live = false;
  }

  /** True while an ask under this id runs. */
  holds(requestId: string): boolean {
    return this.inFlightAbort.has(requestId);
  }

  /** A caller left: abort the running ask's signal. Answers whether one ran. */
  withdraw(requestId: string): boolean {
    const abort = this.inFlightAbort.get(requestId);
    abort?.abort();
    return abort !== undefined;
  }

  /**
   * THE INTAKE: an ask enters here and rests in no wiki, so a call moves no change count and wakes no listener. A re-send
   * under a running id runs nothing. A stopped dispatcher takes none.
   *
   * THE ORDER LAW. Asks START in arrival order and run beside one another (a routed ask may wait on a later one), so they
   * may finish in any order. Past its start, an ask's own gates set its pace: a capability check, an effect key,
   * which waits behind that key's earlier attempts, or a noi crossing's turn (`crossInTurn`). A folded read starts when its key's run does, never before the ask
   * itself arrived. A caller that needs one act to land before the next waits for the first answer.
   */
  placeVerb(opts: VerbPlacement): string {
    const invocation = parseVerb(buildVerb(opts))!;
    const { requestId } = invocation;
    if (!this.live || this.holds(requestId)) return requestId;
    const abort = new AbortController();
    this.inFlightAbort.set(requestId, abort);
    // The lane covers the look-up and the start alone; it hands back the run unawaited, so no ask waits on another's end.
    void this.intake(async () => {
      const prior = await this.opts.answers.getLive(OUTCOME_URI_PREFIX + requestId);
      return { run: this.startAsk(invocation, prior?.tiddler, abort.signal) };
    }).then((started) => started.run).then(() => null, (fault: unknown) => ({ fault })).then(async (fell) => {
      // EVERY ASK THAT ENDS HAS AN OUTCOME, and this one place gives it to an ask whose caller left before it ran, in whichever queue it waited,
      // and to one whose dispatch fell. The seat's wait ends on that outcome alone, and a face closes only once each wait it admitted has ended.
      if (fell === null && !abort.signal.aborted) return;
      if (fell !== null) console.error("[verb-dispatcher] verb dispatch crashed:", fell.fault);
      if (await this.opts.answers.getLive(OUTCOME_URI_PREFIX + requestId)) return;
      await dispatchVerb(this.opts.answers, invocation, () => Promise.reject(fell === null ? watchWithdrawn() : fell.fault), this.opts.choreOf?.(invocation));
    }).catch((err) => {
      console.error("[verb-dispatcher] an ask ended and its outcome did not land:", err);
    }).finally(() => {
      this.inFlightAbort.delete(requestId);
      this.opts.onConcluded?.(requestId);
    });
    return requestId;
  }

  private async startAsk(invocation: Verb, prior: Readonly<Record<string, unknown>> | undefined, signal: AbortSignal): Promise<void> {
    // Idempotency: a verb whose outcome already landed has already taken effect, so skip re-execution
    // (exactly-once EFFECT, not delivery). See project_asymmetric_peer_handoff.
    if (prior) return this.nameChangedRedelivery(invocation, prior["input-digest"]);
    if (signal.aborted) return;
    // Effect dedup (D1): a distinct requestId naming the SAME effect skips the
    // handler entirely when a prior done attempt's digest matches; see above.
    if (invocation.effectKey) return this.dispatchWithEffectDedup(invocation, signal);
    if (folds(invocation)) return this.foldRead(invocation, signal);
    const run = (): Promise<void> => dispatchVerb(this.opts.answers, invocation, () => this.runHandler(invocation, signal), this.opts.choreOf?.(invocation));
    const turn = crossingTurnOf(invocation);
    return turn === null ? run() : this.crossInTurn(turn, run, signal);
  }

  /**
   * CROSSINGS OF ONE RECORD LAND IN TURN. The vessel places a wire's fires as they come and waits for no answer, and two puts of
   * one title that run beside one another may finish in any order: an older head landing last would stand for good, while the
   * origin reads `fired` at the newer. Each waits for the one ahead to end, however it ends. One withdrawn while it waits runs nothing.
   */
  private crossInTurn(turn: string, run: () => Promise<void>, signal: AbortSignal): Promise<void> {
    const ahead = this.inFlightCrossing.get(turn) ?? Promise.resolve();
    const chained = ahead.catch(() => {}).then(() => (signal.aborted ? undefined : run()));
    this.inFlightCrossing.set(turn, chained);
    return chained.finally(() => {
      if (this.inFlightCrossing.get(turn) === chained) this.inFlightCrossing.delete(turn);
    });
  }

  /** The outcome stamped its input digest: a redelivery of its id with DIFFERENT content never matches it, so it is named,
   *  though the landed outcome is never re-derived either way. */
  private async nameChangedRedelivery(invocation: Verb, priorDigest: unknown): Promise<void> {
    if (typeof priorDigest !== "string") return;
    const redeliveredDigest = await verbInputDigest({
      verb: invocation.action, args: invocation.args, face: invocation.face,
      ...(invocation.effectKey !== undefined && { effectKey: invocation.effectKey }),
    });
    if (redeliveredDigest !== priorDigest) {
      console.warn(`[verb-dispatcher] requestId "${invocation.requestId}" (verb "${invocation.action}") redelivered with a changed input digest against its already-landed outcome — skipping re-execution, not re-deriving`);
    }
  }

  /** Join the read's key. The key names everything the handler's answer and its fences read, so twins alone share a run. */
  private foldRead(invocation: Verb, signal: AbortSignal): Promise<void> {
    const key = canonical([
      invocation.action, invocation.args, invocation.requestedBy, invocation.face, invocation.targets, invocation.batchMode,
      this.opts.presenterOf?.(invocation), this.opts.localOf?.(invocation), this.opts.surfaceOf?.(invocation),
      this.opts.askerOf?.(invocation), this.opts.wornOf?.(invocation),
    ]);
    return new Promise((done, fail) => {
      const waiting = this.foldedReads.get(key) ?? [];
      waiting.push({ invocation, signal, done, fail });
      this.foldedReads.set(key, waiting);
      this.reads.mark(key);
    });
  }

  /** One run for every read waiting under `key`; each takes its own outcome from it. */
  private async runReads(key: string): Promise<void> {
    const waiting = this.foldedReads.get(key) ?? [];
    this.foldedReads.delete(key);
    for (const gone of waiting.filter((w) => w.signal.aborted)) gone.done();
    const [lead, ...rest] = waiting.filter((w) => !w.signal.aborted);
    if (lead === undefined) return;
    const asked = (w: FoldedRead): { invocation: Verb; chore?: ChoreReceiptMark } => {
      const chore = this.opts.choreOf?.(w.invocation);
      return { invocation: w.invocation, ...(chore !== undefined && { chore }) };
    };
    try {
      // A shared run takes no single caller's signal: one that leaves never ends the others' read.
      await dispatchVerb(this.opts.answers, lead.invocation, () => this.runHandler(lead.invocation, rest.length === 0 ? lead.signal : undefined), asked(lead).chore, rest.map(asked));
      for (const w of [lead, ...rest]) w.done();
    } catch (error) {
      for (const w of [lead, ...rest]) w.fail(error);
    }
  }
}
