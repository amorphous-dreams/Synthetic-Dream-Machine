/** The node store holder's face-scoped intent door. */
import type { WardCredential } from "../ward-credential.js";
import { CustodyLocked } from "../custody-holder.js";
import { randomBytes } from "node:crypto";
import type { Repo } from "@automerge/automerge-repo";
import {
  buildAnswer,
  buildAsks,
  buildCancel,
  buildClaim,
  buildDelegation,
  buildDelegationRevoke,
  buildIntent,
  buildSupersede,
  buildTakeover,
  faceRosterForIntents,
  type IntentSigner,
} from "@lararium/mesh/intent-issue";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { docAtRest, faceCardOn, lightFaceOn } from "@lararium/keyhive/repo-homes";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { faceIntentVerbs, intentIdTakenAdvice } from "@lararium/mesh/intent-verbs";
import { faceRecordsOf, readFace } from "@lararium/mesh/face-reading";
import {
  intentEntryCid,
  intentEntryRecordsOfGroup,
  intentId,
  readIntentEntry,
  signIntentEntry,
  landIntent,
  type IntentAudience,
  type IntentBound,
  type SignedIntentEntry,
} from "@lararium/mesh/intent-entry";
import { intentAdmissionRecordsOfGroup } from "@lararium/mesh/intent-admission";
import { intentPaneModel } from "@lararium/mesh/intent-view";
import { intentIdTakenBy, readIntentPlane } from "@lararium/mesh/intent-read";
import { deviceEdgeId, fleetEdgeAuthority } from "@lararium/mesh/dyad";
import { fleetEdgeBoardDocUrl, materializeSharedLarDoc, edgeLedgerDocUrl } from "@lararium/mesh/deterministic-doc";
import { fleetFrontierLinks, fleetRaiseCids, fleetStoodAt, readFleetFrontier, FLEET_HAND } from "@lararium/mesh/fleet-frontier";
import { readFrontierPins } from "@lararium/mesh/edge-frontier-board";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { intentPlaneCosignPort, type WardCosignPort } from "@lararium/mesh/ward-cosign-gate";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { replicaHeads } from "@lararium/mesh/island-repo-door";
import { WardRefused } from "@lararium/mesh/ward-slots";
import { KEEPER_NONCE, keeperCosignGate } from "@lararium/mesh/keeper-cosign";
import { askShown, answerRefusal, buildWardedAnswer, type AskShown } from "@lararium/mesh/ward-answer";
import { type PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { type DelegationCite, type DelegationPolicy } from "@lararium/mesh/intent-delegation";
import { findOrThrow, makeCatalogAccessor } from "@lararium/tw5";
import { existsSync } from "node:fs";
import { larBootstrapPath } from "../vessel-paths.js";
import { bootFacePlanes } from "../boot-face-planes.js";
import { listAnchoredPersonas, loadIdentityAnchors } from "../identity-anchors.js";
import { faceJoinNonce, ownSummonsOf, witnessed, watchHandles, type AuthorityAcquisition } from "@lararium/keyhive";
import { loadFaceAnchorOfGroup } from "../face-anchor-store.js";
import { loadFaceAtomOfGroup } from "../face-atom-store.js";
import { loadPersonaGroupRootSeed } from "../node-vessel-identity.js";
import { fleetFaceChainForVessel } from "../fleet-lineage.js";
import { FaceNotNamed } from "../face-selector.js";
import { unlockedFaceOrdinals, withWardKeyCustody } from "../custody-seat.js";
import { readVesselEdgeBoard } from "../edge-board.js";
import { readSocialBootstrap } from "../social-bootstrap.js";

export class IntentRefused extends Error { override name = "IntentRefused"; }
/** The named face, else the ONE face standing open; `held` (the open faces holding anchors) gates the choice and never makes it. */
export function resolveIntentFaceIndex(named: number | undefined, held: readonly number[], open: readonly number[]): number {
  if (named === undefined) {
    if (open.length !== 1) throw new FaceNotNamed(`FaceNotNamed: name face=N for ${open.map((n) => `h${n}`).join(", ") || "a face this vessel holds"}`);
    named = open[0]!;
  }
  if (!Number.isSafeInteger(named) || named < 0 || !held.includes(named)) throw new IntentRefused(`face-not-held: h${named}`);
  return named;
}
export function intentAudience(input: { to?: string; prefer?: string; class?: string; every?: boolean }): IntentAudience {
  const selected = [input.to !== undefined, input.prefer !== undefined, input.class !== undefined, input.every === true].filter(Boolean).length;
  if (selected !== 1) throw new IntentRefused("audience: name exactly one of to=, prefer=, class=, every=true");
  if (input.to) return { mode: "pinned", atom: input.to };
  if (input.prefer) return { mode: "prefer", atoms: input.prefer.split(",").map((s) => s.trim()) };
  if (input.class) return { mode: "class", capability: input.class };
  return { mode: "every" };
}
export function intentDelegationCite(raw: string): DelegationCite {
  const match = /^(roster|frontier|control):([0-9a-f]{64})$/.exec(raw);
  if (!match) throw new IntentRefused("delegation-cite-malformed");
  return { [match[1]!]: match[2]! } as DelegationCite;
}

/** The answer door's reading and refusal, shared with the browser's answer door (`ward-answer.ts`). */
export { askShown, answerRefusal };

/**
 * Sign one answer to an ask. The door signs no ward answer the plane would count as nothing: it refuses before it signs.
 *
 * THE CO-SIGNER OPENS ITS WARD (seat-harness#/the-hand-store-slices): an approve of a ward act signs only inside a fresh unlock of this
 * device's OWN ward for the face, opened from its own human route for this one act and zeroed when the act settles; a passkey never
 * opens it. A joinee holds no face root, yet its ward stands: the join request founds the face's custody, and that founding binds
 * the ward beside it. A deny releases nothing and an answer to any other ask is no ward act, so neither asks a route.
 *
 * THE WARD ON THE WIRE: inside that unlock, this device's per-face ward key (`WardSeat.wardSign`, the key whose public half its
 * admission into the face carries) signs (the answer, the ask's digest, the fleet frontier this vessel read), and the answer carries
 * that frontier and that signature. An approve with no frontier read refuses `ward-cosign-frontier-unknown` before the ward opens.
 */
export async function signIntentAnswer(input: {
  readonly group: string; readonly signer: IntentSigner; readonly ask: string; readonly executor: string; readonly deny: boolean;
  readonly asked: AskShown | null;
  /** The cid of the fleet's signed frontier head as this vessel reads it now; null where it does not read known. */
  readonly frontier: string | null;
  /** The face's handle index on this vessel, and the act's ward route. */
  readonly face: number; readonly ward?: WardCredential;
}): Promise<SignedIntentEntry> {
  const refusal = answerRefusal(input.asked, input.signer.key, input.executor, input.deny);
  if (refusal || !input.asked) throw new IntentRefused(refusal ?? "ward-ask-unseen");
  const asked = input.asked;
  const sign = () => buildAnswer({ group: input.group, signer: input.signer, ask: input.ask, executor: input.executor, verdict: input.deny ? "deny" : "approve", refs: [input.ask] });
  if (!asked.cosign || input.deny) return sign();
  const frontier = input.frontier;
  if (frontier === null) throw new IntentRefused("ward-cosign-frontier-unknown: this vessel reads no known fleet frontier, so its approve names none");
  return withWardKeyCustody({ ordinal: input.face }, input.ward, (seat) => buildWardedAnswer({ group: input.group, signer: input.signer, ask: input.ask,
    detail: String(asked.detail ?? ""), executor: input.executor, frontier, wardSign: (bytes) => seat.wardSign(bytes) }), `the co-sign approve of ${asked.verb}`);
}

export interface IntentCommandOptions {
  /** The face's ward route for this act (seat-harness#/the-ward): the root signs only under a fresh ward unlock. */
  readonly ward?: WardCredential;
  readonly repo: Repo;
  readonly catalogUrl?: string;
  readonly face?: number;
  readonly action: "issue" | "show" | "ask" | "answer" | "claim" | "takeover" | "release" | "cancel" | "supersede" | "release-root" | "delegate" | "delegate-revoke" | "delegations";
  readonly target?: string;
  readonly verb?: string;
  readonly args?: unknown;
  readonly nonce?: string;
  readonly to?: string;
  readonly prefer?: string;
  readonly class?: string;
  readonly every?: boolean;
  readonly voidAt?: string;
  readonly through?: string;
  readonly executor?: string;
  /** `ask`: the digest of the act a co-sign ask names (act, face, wiki, head). */
  readonly detail?: string;
  readonly deny?: boolean;
  readonly agent?: string;
  readonly prefix?: string;
  readonly policy?: unknown;
  readonly asOf?: string;
  readonly until?: string;
}

/** The face's persona plane as the founding's bootstrap names it, or null. Cleartext, so it proves nothing alone: the
 *  caller projects its records against the face's KEL lineage. */
function bootstrapPersonaUrlOf(group: string): string | null {
  try {
    const path = larBootstrapPath();
    if (!existsSync(path)) return null;
    return bootFacePlanes(readSocialBootstrap(path), group).personaUrl;
  } catch { return null; }
}

/**
 * The face's signed admission fold and its live readers, without its intents plane: the anchors, the KEL-backed lineage, the persona
 * plane's projection, this vessel's face atom and the fleet's standing and frontier. A co-sign gate reads its device count here, so a
 * one-device face acts on its unlock alone even where its intents plane cannot load.
 */
export async function loadFaceFold(repo: Repo, catalogUrl: string | undefined, selector: { index?: number | undefined } | { group: string }, opts?: { readonly foundingBootstrap?: boolean; /** Read the persona plane as it rests, holding nothing open: for a report. */ readonly glance?: boolean }) {
  const held = await listAnchoredPersonas();
  let named: number | undefined;
  if ("group" in selector) {
    for (const candidate of held) {
      try { if ((await loadIdentityAnchors(candidate))?.personaGroupId === selector.group) { named = candidate; break; } }
      catch (error) { if (error instanceof CustodyLocked) throw error; }
    }
    if (named === undefined) throw new IntentRefused("face-not-held");
  } else named = selector.index;
  const index = resolveIntentFaceIndex(named, held, await unlockedFaceOrdinals());
  const anchors = await loadIdentityAnchors(index);
  if (!anchors) throw new IntentRefused(`face-not-held: h${index}`);
  const group = anchors.personaGroupId;
  const anchor = await loadFaceAnchorOfGroup(group);
  if (!anchor) throw new IntentRefused("face-anchor-absent");
  if (!catalogUrl && !opts?.foundingBootstrap) throw new IntentRefused("catalog-absent");
  const catalog = catalogUrl ? makeCatalogAccessor(repo, catalogUrl) : null;
  const faceSource = await fleetFaceChainForVessel(repo, groupRoot(anchors), anchor);
  if (!faceSource) throw new IntentRefused("face-lineage-unreadable");
  // THE LOADED FACE HANDS BACK LIVE READERS, never what stood when the load returned: the chain reads the KEL board's replica at
  // each call, and the fleet board's verified fold (standings and the held frontier) rests under a witness over every document it
  // reads, so a door deciding later reads a rotation, a raise or a frontier merged after this load.
  const { face, board: kelBoard, prefix: kelPrefix } = faceSource;
  const kelChain = (): readonly PersonaKelEvent[] | null => personaKelChainForPrefix(kelBoard.doc(), kelPrefix);
  const atomSeed = await loadFaceAtomOfGroup(group);
  if (!atomSeed) throw new IntentRefused("face-atom-absent");
  const atom = faceAtomKeyFromSeed(atomSeed, group);
  await lightFaceOn(repo, atom.key, atomSeed, group);   // the plane rests in the face's own home, dark until somebody lights it
  // THE FACE'S PROOF ANSWERS WHAT THE PLANE ENTRY ANSWERED (sealed-store#/owed, U1): a face's plane entries rest in its own
  // catalog, sealed, which a door with no vessel standing never opens. The persona plane reads off the lit catalog's entry
  // where one stands, else off the bootstrap the founding wrote; either way its records verify against the face's KEL
  // lineage, so a url that holds no signed log projects nothing. The intents plane reads off the face's signed plane act.
  const personaUrl = (await catalog?.urlOf(personaBagIdFor(group)).catch(() => null)) ?? bootstrapPersonaUrlOf(group);
  const persona: { doc(): LarDoc | undefined } | null = !personaUrl ? null
    : opts?.glance ? await docAtRest(repo, personaUrl).then((doc) => doc && { doc: () => doc })
    : await findOrThrow(repo, personaUrl, "the face's persona plane").catch(() => null);
  const projection = face.project(faceRecordsOf([persona?.doc()], group), group);
  if (!projection.founded || projection.fork) throw new IntentRefused("face-log-unreadable");
  const signer: IntentSigner = { key: atom.key, sign: atom.sign };
  const verbs = faceIntentVerbs();
  const fleetRoot = groupRoot(anchors);
  const fleetRead = async (): Promise<{ readonly standing: (key: string) => "stands" | "aside" | "unknown"; readonly heldFrontiers: ReadonlySet<string>;
    readonly head: string | null; readonly stoodAt: (key: string, frontier: string) => boolean } | null> => {
    const lineage = readFace(kelChain() ?? undefined, anchor)?.lineage;
    if (!lineage) return null;
    const board = await readVesselEdgeBoard({ repo, scope: fleetRoot, kind: "fleet",
      boardUrl: fleetEdgeBoardDocUrl(fleetRoot), label: "board:edge-kapae", vesselKey: atom.key,
      authorityFor: fleetEdgeAuthority(fleetRoot) });
    const frontier = readFleetFrontier({ fleetRoot, board: board.handle.doc(), lineage,
      seenRaises: fleetRaiseCids(board.counted.acts), pinned: readFrontierPins(board.ledger.doc(), fleetRoot)[FLEET_HAND] ?? null });
    // A frozen spend reads at the link its outcome cites, so the chain's links read even while the head waits on a raise to count.
    const links = fleetFrontierLinks({ fleetRoot, board: board.handle.doc(), lineage });
    const stoodAt = (key: string, at: string): boolean => fleetStoodAt({ links, readings: board.readings, fleetRoot, atom: key, frontier: at });
    const head = frontier.status === "known" ? frontier.asOf[FLEET_HAND]?.cid ?? null : null;
    if (head === null) return { heldFrontiers: new Set<string>(), head, stoodAt, standing: () => "unknown" };
    return { heldFrontiers: new Set([head]), head, stoodAt,
      standing: (key) => {
        const verdict = board.readings.get(deviceEdgeId(fleetRoot, key));
        return verdict?.stands === true ? "aside" : verdict && verdict.raiseCids.length > 0 ? "unknown" : "stands";
      } };
  };
  let fleet: { readonly now: () => Awaited<ReturnType<typeof fleetRead>> | null; readonly acquisition: AuthorityAcquisition } | null = null;
  try {
    const [edgeBoard, edgeLedger] = [await materializeSharedLarDoc(repo, fleetEdgeBoardDocUrl(fleetRoot), "board:edge-kapae"), await materializeSharedLarDoc(repo, edgeLedgerDocUrl(atom.key), "ledger:edge")];
    fleet = witnessed(fleetRead, () => [edgeBoard, edgeLedger, kelBoard].map((h) => replicaHeads(h).join(",")).join("|"), { watch: watchHandles([edgeBoard, edgeLedger, kelBoard]) });
    await fleet.acquisition.acquire(new Set());
  } catch { fleet = null; /* A board that cannot verify leaves standing unknown and no frontier held. */ }
  const standing = (key: string): "stands" | "aside" | "unknown" => fleet?.now()?.standing(key) ?? "unknown";
  const heldFrontiers = (): ReadonlySet<string> => fleet?.now()?.heldFrontiers ?? new Set<string>();
  // The fleet's signed frontier head as the witness reads it now: null for a board that cannot verify, or a frontier that does not read known.
  const frontier = (): string | null => fleet?.now()?.head ?? null;
  // Whether a device stood at one link of the fleet's frontier chain (a ward act's outcome cites the link it spent at).
  const stoodAt = (key: string, at: string): boolean => fleet?.now()?.stoodAt(key, at) ?? false;
  const acquisition = fleet?.acquisition;
  if ("group" in selector && group !== selector.group) throw new IntentRefused("face-not-held");
  return { repo, group, index, anchors, anchor, face, kelChain, projection, catalog, personaPlane: persona, standing, heldFrontiers, frontier, stoodAt, acquisition, verbs, atom, atomSeed, signer };
}
export type FaceFold = Awaited<ReturnType<typeof loadFaceFold>>;

/** The face's intents plane, proved against the fold's signed plane act. */
export async function loadFacePlane(fold: FaceFold) {
  const plane = await findOrThrow(fold.repo, await facePlaneUrl(fold), "the face's intents plane").catch(() => null);
  if (!plane) throw new IntentRefused("intent-plane-unregistered");
  return plane;
}

/** Where the face's intents plane rests, by the face's signed plane act. */
export async function facePlaneUrl(fold: FaceFold): Promise<string> {
  const bag = personaSiblingBagIds(personaBagIdFor(fold.group))?.intents;
  if (!bag) throw new IntentRefused("intent-plane-name-absent");
  // THE FACE'S PROOF ANSWERS WHAT THE PLANE ENTRY ANSWERED (sealed-store#/owed, U1): the intents plane reads off the face's signed plane
  // act, and a catalog entry, where the lit catalog holds one, must agree with it.
  const entryUrl = await fold.catalog?.urlOf(bag).catch(() => null) ?? null;
  const planeUrl = fold.projection.planes["intents"] ?? null;
  if (!planeUrl) throw new IntentRefused("intent-plane-unregistered");
  if (entryUrl !== null && entryUrl !== planeUrl) throw new IntentRefused("intent-plane-unproved: the catalog entry lacks the face's signed plane act");
  return planeUrl;
}

export async function loadIntentFace(repo: Repo, catalogUrl: string | undefined, selector: { index?: number | undefined } | { group: string }) {
  const fold = await loadFaceFold(repo, catalogUrl, selector);
  return { ...fold, plane: await loadFacePlane(fold) };
}

/**
 * The face's intent plane as a ward act's co-sign gate reads it (seat-harness#/the-hand-store-slices): the loaded face's own plane (or
 * none, where it did not load), roster, fleet standing and frontier, read fresh at each call, and its atom as the act's issuer.
 */
export function nodeWardCosignPort(repo: Repo, loaded: Pick<FaceFold, "group" | "projection" | "face" | "standing" | "heldFrontiers" | "frontier" | "stoodAt" | "verbs" | "signer"> & { readonly plane: Awaited<ReturnType<typeof loadFacePlane>> | null }): WardCosignPort {
  const { group, plane, projection, face, standing, heldFrontiers, frontier, stoodAt, verbs, signer } = loaded;
  return intentPlaneCosignPort({ group, requester: signer, verbs, plane, flush: () => repo.flush(),
    face: () => faceRosterForIntents(projection, face.lineage), standing, heldFrontiers, frontier, stoodAt, wardKey: (atom) => projection.wardKeys[atom] ?? null });
}

/** The gate's port over a loaded fold: the intents plane loads at the act, and a plane that cannot load leaves the port planeless. */
export async function nodeWardCosignPortOf(repo: Repo, fold: FaceFold): Promise<WardCosignPort> {
  let plane: Awaited<ReturnType<typeof loadFacePlane>> | null = null;
  try { plane = await loadFacePlane(fold); }
  catch (e) { if (!(e instanceof IntentRefused)) throw e; }
  return nodeWardCosignPort(repo, { ...fold, plane });
}

/** The gate's port loaded at the act: a fold that cannot be read refuses `ward-cosign-fold-unread` by name. */
export async function loadNodeWardCosignPort(repo: Repo, catalogUrl: string | undefined, selector: { index?: number | undefined } | { group: string }): Promise<WardCosignPort> {
  let fold: FaceFold;
  try { fold = await loadFaceFold(repo, catalogUrl, selector); }
  catch (e) { if (e instanceof IntentRefused) throw new WardRefused("ward-cosign-fold-unread", e.message); throw e; }
  return nodeWardCosignPortOf(repo, fold);
}

/**
 * THE KEEPER VEST'S CO-SIGN, VESSEL SIDE (`lares intent keeper-cosign`): run `ward-keeper-vest` over one successor (the successor
 * closure D′, the chain head it links to, its nonce) through this face's ward co-sign gate, and answer what the commit carries: the
 * face's roster and, past one device, the spent co-sign (`keeperCosignGate`). An unanswered ask refuses `ward-awaiting-cosign`.
 * The co-sign's group reads `loadFaceFold().group` (the PersonaGroup id), the owner the kūkulu offer's face reads too (`riteFaceOf`),
 * so the keeper's check of a vouch's group against a co-sign's group compares one name with itself.
 */
export async function runKeeperCosign(opts: { readonly repo: Repo; readonly catalogUrl?: string; readonly face?: number; readonly next: string; readonly prev: string | null; readonly nonce: string }): Promise<Record<string, unknown>> {
  if (!/^sha256:[0-9a-f]{64}$/.test(opts.next)) throw new IntentRefused("keeper-cosign-next-malformed: the successor closure reads `sha256:<64 hex>`");
  if (opts.prev !== null && !/^[0-9a-f]{64}$/.test(opts.prev)) throw new IntentRefused("keeper-cosign-prev-malformed: the chain head reads 64 hex, or `none` at the founding link");
  if (!KEEPER_NONCE.test(opts.nonce)) throw new IntentRefused("keeper-cosign-nonce-malformed: the commit's nonce reads 64 hex");
  const fold = await loadFaceFold(opts.repo, opts.catalogUrl, { index: opts.face });
  const port = await nodeWardCosignPortOf(opts.repo, fold);
  return { cosign: await keeperCosignGate(port, { ordinal: fold.index, next: opts.next, prev: opts.prev, nonce: opts.nonce }) };
}

/** What one signed intent holds: its arguments, read back whole. A save the house refused keeps its words here alone. */
export function intentHolds(records: readonly unknown[], group: string, cid: string): unknown {
  for (const raw of records) {
    const read = readIntentEntry(raw, { group, authorize: () => true });
    if (read.ok && read.cid === cid) return read.entry.body["args"] ?? null;
  }
  return null;
}

export async function runIntentCommand(opts: IntentCommandOptions): Promise<Record<string, unknown>> {
  const { group, index, anchors, face, projection, plane, standing, heldFrontiers, frontier, verbs, atom, atomSeed, signer } = await loadIntentFace(opts.repo, opts.catalogUrl, { index: opts.face });
  const records = intentEntryRecordsOfGroup(plane.doc(), group);
  const view = () => readIntentPlane({
    group, records, verbs, heldFrontiers: heldFrontiers(), admissions: intentAdmissionRecordsOfGroup(plane.doc(), group),
    face: { devices: projection.devices, rosterCids: projection.cids,
      admittedAt: new Map(projection.admissions.map(({ deviceKey, cid }) => [deviceKey, cid])), lineage: face.lineage },
    standing,
  });
  if (opts.action === "show" || opts.action === "delegations") {
    const reading = view(), pane = intentPaneModel(reading);
    if (opts.action === "delegations") return { delegations: reading.delegations };
    return { entries: opts.target ? pane.entries.filter((r) => r.id === opts.target).map((r) => ({ ...r, args: intentHolds(records, group, reading.intents.find((state) => state.id === r.id)!.cid) })) : pane.entries,
      outcomes: reading.intents.flatMap((state) => state.slots.flatMap((slot) => [slot.winner, ...slot.duplicates].filter((r) => r !== null)
        .map((r) => ({ cause: state.id, signer: r!.entry.signer, winner: slot.winner === r, result: r!.entry.body["result"] })))),
      strayAnswers: reading.strayAnswers.map((r) => r.cid), refused: reading.refused,
      standing: standing(atom.key), delegations: reading.delegations,
      // THE FACE'S DEVICE COUNT, off its signed admission fold: the keeper tally's commit carries it (a vest fails closed past one).
      devices: projection.devices.length };
  }
  const target = opts.target;
  const intentNamedBy = (name: string): string => {
    const states = view().intents;
    if (states.some((state) => state.id === name)) return name;
    const claimOwner = states.find((state) => state.claims.some((claim) => claim.cid === name));
    if (claimOwner) return claimOwner.id;
    for (const raw of records) {
      const read = readIntentEntry(raw, { group, authorize: () => true });
      if (!read.ok || read.cid !== name || read.entry.body.entry !== "intent") continue;
      const id = intentId(read.entry.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string });
      if (states.some((state) => state.id === id)) return id;
    }
    return name;
  };
  let entry: SignedIntentEntry;
  let shown: AskShown | null = null;
  try {
    switch (opts.action) {
      case "issue": {
        if (!opts.verb) throw new IntentRefused("verb-absent");
        const bound: IntentBound = { ...(opts.voidAt ? { void: opts.voidAt } : {}), ...(opts.through ? { through: opts.through } : {}) };
        const named = opts.to !== undefined || opts.prefer !== undefined || opts.class !== undefined || opts.every === true;
        let args = opts.args, nonce = opts.nonce, audience: IntentAudience;
        if (opts.verb === "face-join") {
          // A joinee asks the face's founding hearth to seat it: the request carries this vessel's own ContactCard and complete
          // device edge, pins the hearth, and takes the face-join nonce (the atom and the pin) so a replay keeps one intent id.
          const hearth = projection.admissions[0]?.deviceKey;
          if (!named && !hearth) throw new IntentRefused("hearth-absent: the face's log names no founding hearth; name one with to=");
          audience = named ? intentAudience(opts) : { mode: "pinned", atom: hearth! };
          if (args === undefined) {
            // A ContactCard is not byte-stable across derivations, so a replay returns the request already standing.
            // The summons standing for THIS pin alone (`ownSummonsOf`, the leaf's own rule): one pinned elsewhere is no replay.
            const standing = ownSummonsOf(view(), atom.key, audience.mode === "pinned" ? audience.atom : undefined);
            if (standing) return { id: standing.id, replayed: true };
            // The summons presents the card of the face's own hive, whose archive holds that card's prekey secret.
            const contactCard = Buffer.from(await faceCardOn(opts.repo, atom.key, atomSeed, group)).toString("base64");
            args = { summons: { contactCard, deviceEdge: anchors.deviceEdge } };
          }
          nonce ??= faceJoinNonce(atom.key, audience);
        } else audience = intentAudience(opts);
        // An idempotent verb names its votum by its word alone: the empty nonce, so the same word twice is one votum.
        entry = await buildIntent({ group, signer, verb: opts.verb, args: args ?? {},
          nonce: nonce ?? (verbs.classOfVerb(opts.verb)?.class === "idempotent" ? "" : randomBytes(16).toString("hex")), audience, bound, verbs });
        // THE SAME WORD NAMES ONE VOTUM: a body already standing under this id (the word under another audience or bound)
        // refuses here, before a second body could void the first and orphan its outcome.
        { const taken = intentIdTakenBy(view(), entry);
          if (taken) throw new IntentRefused(`intent-id-taken: votum ${intentId(entry.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string }).slice(0, 12)}… stands under another audience or bound (${taken.slice(0, 12)}…); ${intentIdTakenAdvice(verbs.classOfVerb(opts.verb))}`); }
        break;
      }
      case "ask":
        if (!target) throw new IntentRefused("intent-id-absent");
        entry = await buildAsks({ group, signer, intent: intentNamedBy(target), needs: "approval", ...(opts.detail !== undefined ? { detail: opts.detail } : {}) }); break;
      case "answer": {
        if (!target || !opts.executor) throw new IntentRefused("ask-or-executor-absent");
        const asked = askShown(view(), target);
        shown = asked;
        entry = await signIntentAnswer({ group, signer, ask: target, executor: opts.executor, deny: !!opts.deny, asked, face: index, frontier: frontier(),
          ...(opts.ward ? { ward: opts.ward } : {}) }); break;
      }
      case "claim":
        if (!target) throw new IntentRefused("intent-id-absent");
        entry = await buildClaim({ group, signer, intent: intentNamedBy(target) }); break;
      case "takeover":
        if (!target) throw new IntentRefused("claim-cid-absent");
        entry = await buildTakeover({ group, signer, claim: target, refs: [target] }); break;
      case "release": {
        if (!target) throw new IntentRefused("intent-id-absent");
        const state = view().intents.find((s) => s.id === intentNamedBy(target));
        if (!state?.claim || state.claim.entry.signer !== atom.key) throw new IntentRefused("not-claimant");
        entry = await signIntentEntry({ group, entry: "release", intent: state.id, claim: state.claim.cid, refs: [state.claim.cid] }, signer);
        break;
      }
      case "cancel": case "supersede": case "release-root": case "delegate": case "delegate-revoke": {
        if (opts.action !== "delegate" && !target) throw new IntentRefused("intent-id-absent");
        let seed: Uint8Array;
        try { seed = await loadPersonaGroupRootSeed(index, opts.ward); }
        catch (err) {
          // A root act is a ward act: a missing or wrong route names itself, never as an absent root.
          if (err instanceof Error && /^ward-/.test(err.message)) throw new IntentRefused(err.message);
          throw new IntentRefused("root-absent: ask the root's hearth with `lares intent ask <intent-id>`");
        }
        // THE ROOT SEED LIVES FOR THIS ONE ACT: it zero-fills once the entry is signed, whatever happened (seat-harness#/the-ward).
        try {
        const key = await ed25519VerifyingKeyFromSeed(seed);
        if (!face.currentSigner(key)) throw new IntentRefused("root-rotated: ask the root's hearth with `lares intent ask <intent-id>`");
        const rootSigner = { key, sign: ed25519SignerFromSeed(seed) };
        const epoch = face.lineage[face.lineage.length - 1]!.epoch;
        if (opts.action === "delegate") {
          if (!opts.agent || !opts.prefix || opts.policy === undefined) throw new IntentRefused("delegation-shape");
          let policy: DelegationPolicy;
          try { policy = (typeof opts.policy === "string" ? JSON.parse(opts.policy) : opts.policy) as DelegationPolicy; }
          catch { throw new IntentRefused("delegation-shape"); }
          entry = await buildDelegation({ group, signer: rootSigner, epoch, agent: opts.agent, prefix: opts.prefix, policy,
            bound: { ...(opts.asOf ? { asOf: intentDelegationCite(opts.asOf) } : {}), ...(opts.until ? { until: intentDelegationCite(opts.until) } : {}) }, nonce: opts.nonce ?? randomBytes(16).toString("hex") });
        } else if (opts.action === "delegate-revoke") entry = await buildDelegationRevoke({ group, signer: rootSigner, epoch, delegation: target! });
        else {
          const intent = intentNamedBy(target!);
          entry = opts.action === "cancel" ? await buildCancel({ group, signer: rootSigner, intent, epoch })
            : opts.action === "supersede" ? await buildSupersede({ group, signer: rootSigner, intent, epoch })
            : await signIntentEntry({ group, entry: "release", intent, epoch, refs: [] }, rootSigner);
        }
        } finally { seed.fill(0); }
        break;
      }
    }
  } catch (err) {
    if (err instanceof IntentRefused || err instanceof FaceNotNamed) throw err;
    throw new IntentRefused((err as Error).message);
  }
  await landIntent(plane, entry);
  await opts.repo.flush();
  return { cid: intentEntryCid(entry), ...(opts.action === "answer" && shown ? { shown } : {}), ...(opts.action === "issue" ? { id: intentId(entry.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string }) } : {}) };
}

function groupRoot(anchors: { readonly deviceEdge?: { readonly personaRootDid: string } | null }): string {
  if (!anchors.deviceEdge) throw new IntentRefused("fleet-root-absent");
  return anchors.deviceEdge.personaRootDid;
}
