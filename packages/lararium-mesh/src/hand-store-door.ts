/**
 * hand-store-door — the lei's verbs: `show`, `lei-kui`, `lei-unstring`, `lei-restring`, `lei-land`.
 *
 * ADVISORY at this slice: a client names its own hand, so the socket gate (`HAND_STORE_VERB_HAND_CODES`) and the `who` check here refuse a
 * seat but cannot bind a script holding the face's custody; the ward slice binds them. The signer arrives as a `HandStoreSignerPort`, so
 * the ward's signer replaces the face's root signer without touching a verb.
 *
 * With no standing daemon wiki every act, `show` too, refuses by name and writes nothing: no flat-file fallback.
 *
 * A HAND RECORD LANDS (`lei-land`): under a pūlama the vessel holds no face root, so the hand signs a lei or an unstring at the
 * pūlama's hand door, sign-only, and the vessel lands that record here. The door verifies it against the face's grant and group,
 * then runs the act it names (`lei-kui`, `lei-unstring`) over the record's own signature: the same checks, the same co-sign gate
 * (a push lei waits on a second device here, at landing), the same tiddler. The vessel signs nothing of its own.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { HandStoreRefused } from "./hand-store-refused.js";
import { readLei, readLeiChain, HAND_STORE_URI_PREFIX, handStoreLeiTitle, handStoreLeiReturnedPrefix, handStoreLeiUnstrungTitle, signHandStoreAct, handStoreActCid, handStoreLeiHead, handStoreLeiRecordTitle, verifyHandStoreRecord, type SignedHandStoreAct, type HandStoreSignerPort, type HandStoreTrust, type HandStoreLeiReach, type HandStoreLeiTerms, type HandStoreWikiPort } from "./hand-store-tiddlers.js";
import { canonicalJsonBytes } from "./crypto.js";
import { isHandStoreLeiRite, leiRiteCosigns, wardLeiVerb, type HandStoreLeiRite } from "./hand-store-lei-rite.js";
import { cosignPortWitness, WardActAlreadyRun, wardCosignGate, type WardCosignAct, type WardCosignPort } from "./ward-cosign-gate.js";
import { WARD_GATE_DECIDED } from "./ward-door-decided.js";
import { WardRefused } from "./ward-slots.js";
import { handCodesOf } from "./hand-refusal.js";

/** The verbs only a hand runs, by the code each refuses under: the lei wing's view of the one hand table. `lei-show` stays open to a seat. */
export const HAND_STORE_VERB_HAND_CODES: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(handCodesOf("lei")));

/** A wide lei's returns hold no hard cap; a kui of more than this many asks an explicit confirm. */
export const LEI_RETURNS_ASK_ABOVE = 12;

export type HandStoreRequest =
  /** `rite` and `branch` ask after one rite's line; `head` beside them asks after one head. A branch with no rite refuses. */
  | { readonly action: "show"; readonly rite?: HandStoreLeiRite; readonly branch?: string; readonly head?: string }
  /** `rite`: the one power the lei carries (`push` · `kukulu` · `keep`); the door refuses a lei that names none. `after`: the cid of the lei
   *  this one follows at its rite's line for the branch (`show` names it), null for the first there. One issue names one lei, so a
   *  fresh lei for one head asks afresh, and a replay of an approved lei names the same intent and refuses spent. */
  | { readonly action: "lei-kui"; readonly rite: HandStoreLeiRite; readonly branch: string; readonly after: string | null;
      /** The lei's reach. Absent reads `wide`, the default: the lei names no head and needs `returns`, the count of spends the hand
       *  writes into it. `head` pins one head and needs `head`. `standing` (the keep alone) needs neither and asks `confirm`.
       *  A lei that mixes them refuses. */
      readonly reach?: HandStoreLeiReach; readonly returns?: number; readonly head?: string;
      /** A count above `LEI_RETURNS_ASK_ABOVE` strings only with this confirm. */
      readonly confirm?: boolean;
      }
  /** UNSTRING: revoke a lei that still holds returns. `lei` names it by cid on its rite's line at the branch. The hand signs
   *  `lei-unstrung/<lei cid>` and nothing gets deleted; no co-sign waits, since a revoke only narrows. */
  | { readonly action: "lei-unstring"; readonly rite: HandStoreLeiRite; readonly branch: string; readonly lei: string }
  /** RESTRING: supersede the standing lei with a newer one. The door reads the line's tip and strings the new lei after it (a
   *  `lei-kui` whose `after` the door fills), so the newer lei's own signed tiddler names the one it supersedes. */
  | { readonly action: "lei-restring"; readonly rite: HandStoreLeiRite; readonly branch: string;
      readonly reach?: HandStoreLeiReach; readonly returns?: number; readonly head?: string; readonly confirm?: boolean }
  /** LAND A HAND RECORD: a lei (a kui, or a restring the hand signed after the tip it read) or an unstring the hand signed apart,
   *  as a `SignedHandStoreAct` or its JSON text. The door verifies it, then runs the act it names over the record's own signature. */
  | { readonly action: "lei-land"; readonly record: unknown };

export interface HandStoreDoorDeps {
  readonly group: string;
  /** The face the door signs under. */
  readonly face: { readonly group: string; readonly grant: (key: string) => boolean };
  readonly signer: HandStoreSignerPort;
  readonly trust: HandStoreTrust;
  readonly epoch: () => number;
  /** The daemon wiki, where one stands; absent before the wiki stands. */
  readonly wiki?: HandStoreWikiPort;
  readonly who: { readonly kind: "hand" | "seat"; readonly id: string };
  /** The face's intent plane, where a lei's co-sign rides (seat-harness#/the-hand-store-slices). */
  readonly cosign: () => WardCosignPort | Promise<WardCosignPort>;
}

/** Run a co-signed hand-store act through the gate, its refusals named as the hand store's own. */
async function gated<T>(deps: HandStoreDoorDeps, act: WardCosignAct, effect: () => Promise<T>): Promise<T> {
  try { return await wardCosignGate(await deps.cosign(), act, effect); }
  catch (e) { if (e instanceof WardRefused) throw new HandStoreRefused(e.reading, e.message.slice(e.reading.length + 2)); throw e; }
}

/**
 * Where a fresh lei may follow on its branch: a lei naming an `after` a co-signed lei already follows forks the chain and refuses
 * `lei-forked`; one naming neither a tip of the longest co-signed chain (nor null on a branch with none) refuses
 * `lei-after-moved`. This very lei resting already (a replay) passes on to the gate, which names it spent or already run.
 */
function leiFollowRefusal(chain: Awaited<ReturnType<typeof readLeiChain>>, branch: string, leiHead: string, after: string | null): HandStoreRefused | null {
  if (chain.resting.some((g) => handStoreLeiHead(g.body) === leiHead)) return null;
  if (chain.cosigned.some((g) => g.body.after === after)) return new HandStoreRefused("lei-forked", `a lei at "${branch}" already follows ${after ?? "the branch's start"}; name the chain's tip`);
  const tips = chain.tips.map((g) => g.cid);
  if (tips.length === 0 ? after !== null : after === null || !tips.includes(after)) {
    return new HandStoreRefused("lei-after-moved", `the lei at "${branch}" moved since this issue named the one it follows; name ${tips.join(" or ") || "null"}`);
  }
  return null;
}

/**
 * The hand record a landing names, verified against the face: its body a lei or an unstring, its group the face's, its signature
 * over its own body by a key the face trusts as its hand, at the tiddler its body names. Anything else refuses
 * `hand-store-hand-record-unverified` by the reading it failed.
 */
function verifiedHandRecord(raw: unknown, deps: HandStoreDoorDeps): SignedHandStoreAct {
  const unverified = (why: string): HandStoreRefused => new HandStoreRefused("hand-store-hand-record-unverified", `the hand record ${why}; nothing landed`);
  let text = "";
  try { text = typeof raw === "string" ? raw : JSON.stringify(raw) ?? ""; } catch { /* a record that forms no JSON reads as no record */ }
  const parsed = ((): unknown => { try { return JSON.parse(text); } catch { return null; } })();
  const body = typeof parsed === "object" && parsed !== null ? (parsed as { readonly body?: unknown }).body : undefined;
  const b = (typeof body === "object" && body !== null ? body : {}) as { readonly act?: unknown; readonly rite?: unknown; readonly branch?: unknown; readonly lei?: unknown };
  if (b.act !== "lei" && b.act !== "lei-unstrung") throw unverified("names no lei and no unstring");
  let title: string;
  try { title = b.act === "lei" ? handStoreLeiRecordTitle(b.rite as HandStoreLeiRite, b.branch as string, handStoreActCid(parsed as SignedHandStoreAct)) : handStoreLeiUnstrungTitle(b.lei as string); }
  catch { throw unverified("reads shape"); }
  const read = verifyHandStoreRecord(text, title, deps.trust, deps.group);
  if (!read.ok) throw unverified(`reads ${read.refusal}`);
  return read.act;
}

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

export async function handStoreCommand(req: HandStoreRequest, deps: HandStoreDoorDeps): Promise<Record<string, unknown>> {
  const wiki = deps.wiki;
  if (!wiki) throw new HandStoreRefused("hand-store-no-daemon", "no standing daemon: the hand's store needs the founded wiki");
  // Every read of the lei names the co-sign witness over the face's plane, read at this act.
  const witness = async () => {
    try { return cosignPortWitness(await deps.cosign()); }
    catch (e) { if (e instanceof WardRefused) throw new HandStoreRefused(e.reading, e.message.slice(e.reading.length + 2)); throw e; }
  };
  // A line whose rite stays on the device reads with no co-sign port at all (`leiRiteCosigns`).
  const lineWitness = async (rite: HandStoreLeiRite) => (leiRiteCosigns(rite) ? witness() : WARD_GATE_DECIDED);
  if (req.action === "show") {
    if (req.branch === undefined) {
      const prefix = `${HAND_STORE_URI_PREFIX}lei/`;
      const lines = new Map<string, { rite: HandStoreLeiRite; branch: string }>();
      for (const title of await wiki.list(prefix)) {
        const parts = title.slice(prefix.length).split("/");
        if (parts.length !== 3 || !isHandStoreLeiRite(parts[0])) continue;
        try {
          const branch = decodeURIComponent(parts[1]!);
          if (`${handStoreLeiTitle(parts[0], branch)}/${parts[2]}` !== title) continue;
          lines.set(`${parts[0]}/${parts[1]}`, { rite: parts[0], branch });
        } catch { /* malformed title carries no line */ }
      }
      const leis = [];
      for (const line of [...lines.values()].sort((a, b) => `${a.rite}/${a.branch}`.localeCompare(`${b.rite}/${b.branch}`))) {
        const result = await handStoreCommand({ action: "show", ...line }, deps);
        leis.push({ ...line, lei: result["lei"] });
      }
      return { leis };
    }
    if (!isHandStoreLeiRite(req.rite)) throw new HandStoreRefused("lei-malformed", "a lei names its rite (push, kukulu or keep): show reads one rite's lei");
    // A line reads by rite and branch; a head rides along only to ask after one head (a wide lei names none).
    const at = { rite: req.rite, branch: req.branch, ...(req.head !== undefined ? { head: req.head } : {}) };
    const lei = await readLei(wiki, at, deps.trust, deps.group, await lineWitness(at.rite));
    // `after` names only a standing lei: the one tip of the branch's longest co-signed chain; a fork names its tips instead.
    const chain = await readLeiChain(wiki, at, deps.trust, deps.group, await lineWitness(at.rite));
    const follows = chain.tips.length === 1 ? chain.tips[0]!.cid : null;
    const forks = chain.tips.length > 1 ? chain.tips.map((g) => g.cid) : undefined;
    // `returns`: the tip lei's wide count, so a spent line names how many its refill strings (the tip stays the line's last lei).
    const tipBody = chain.tips.length === 1 ? chain.tips[0]!.body : undefined;
    const tipReturns = tipBody && tipBody.reach === "wide" ? tipBody.returns : undefined;
    return { lei: { ...(lei.ok ? { standing: true, reach: lei.reach, returnsLeft: lei.returnsLeft, ...(lei.head !== undefined ? { head: lei.head } : {}) } : { standing: false, refusal: lei.refusal }), after: follows, ...(tipReturns !== undefined ? { returns: tipReturns } : {}), ...(forks ? { forks } : {}) } };
  }
  if (deps.who.kind !== "hand") throw new HandStoreRefused("lei-needs-hand", "a hand must decide");
  if (req.action === "lei-land") {
    const record = verifiedHandRecord(req.record, deps), body = record.body, cid = handStoreActCid(record);
    // THE RECORD'S OWN SIGNATURE SIGNS: the act this door composes must spell the very bytes the hand signed, or nothing lands.
    const hand: HandStoreSignerPort = { key: record.signer, sign: async (bytes) => {
      if (!sameBytes(bytes, canonicalJsonBytes(body))) throw new HandStoreRefused("hand-store-hand-record-mismatch", "the act this door would land differs from the one the hand signed");
      return record.sig;
    } };
    const landing: HandStoreDoorDeps = { ...deps, signer: hand };
    if (body.act === "lei-unstrung") return { ...await handStoreCommand({ action: "lei-unstring", rite: body.rite, branch: body.branch, lei: body.lei }, landing), landed: cid };
    if (body.act !== "lei") throw new HandStoreRefused("hand-store-hand-record-unverified", "the hand record names no lei and no unstring; nothing landed");
    const terms = body.reach === "wide" ? { reach: "wide" as const, returns: body.returns } : body.reach === "head" ? { reach: "head" as const, head: body.head } : { reach: "standing" as const };
    // The hand wrote the count into the record it signed, so a large one stands confirmed by that signature (the hand door asks it).
    return { ...await handStoreCommand({ action: "lei-kui", rite: body.rite, branch: body.branch, after: body.after, ...terms, confirm: true }, landing), landed: cid };
  }
  if (!deps.face.grant(deps.signer.key.toLowerCase())) throw new HandStoreRefused("hand-store-signer-not-grant", "the signer holds no grant of this face");
  if (req.action === "lei-unstring") {
    if (!isHandStoreLeiRite(req.rite)) throw new HandStoreRefused("lei-malformed", "a lei names its rite (push, kukulu or keep)");
    if (typeof req.branch !== "string" || req.branch.length === 0) throw new HandStoreRefused("lei-malformed", "a lei names a branch");
    if (typeof req.lei !== "string" || !/^[0-9a-f]{64}$/.test(req.lei)) throw new HandStoreRefused("lei-malformed", "an unstring names its lei by cid");
    const { rite, branch } = req, cid = req.lei;
    const tiddler = (await readLeiChain(wiki, { rite, branch }, deps.trust, deps.group, await lineWitness(rite))).resting.find((g) => g.cid === cid);
    if (!tiddler) throw new HandStoreRefused("lei-absent", `no lei ${cid} rests on the ${rite} line at "${branch}"`);
    // An unstring undoes a kui for the returns still held: a lei with none left holds nothing to revoke.
    const returns = tiddler.body.reach === "wide" ? tiddler.body.returns : 1;
    if ((await wiki.list(handStoreLeiReturnedPrefix(cid))).length >= returns) {
      throw tiddler.body.reach === "wide" ? new HandStoreRefused("lei-returns-spent", "this lei's returns ran out; nothing stays to unstring") : new HandStoreRefused("lei-returned", "this lei was already returned; nothing stays to unstring");
    }
    const act = await signHandStoreAct({ act: "lei-unstrung", group: deps.group, rite, branch, lei: cid }, deps.signer);
    if (!(await wiki.writeNew(handStoreLeiUnstrungTitle(cid), JSON.stringify(act)))) throw new HandStoreRefused("lei-unstrung", "this lei already reads unstrung");
    return { rite, branch, lei: cid, unstrung: true };
  }
  if (req.action === "lei-restring") {
    if (!isHandStoreLeiRite(req.rite)) throw new HandStoreRefused("lei-malformed", "a lei names its rite (push, kukulu or keep)");
    if (typeof req.branch !== "string" || req.branch.length === 0) throw new HandStoreRefused("lei-malformed", "a lei names a branch");
    const chain = await readLeiChain(wiki, { rite: req.rite, branch: req.branch }, deps.trust, deps.group, await lineWitness(req.rite));
    if (chain.tips.length > 1) throw new HandStoreRefused("lei-forked", `the ${req.rite} line at "${req.branch}" forks; name one tip with a kui`);
    const tip = chain.tips[0];
    if (!tip) throw new HandStoreRefused("lei-nothing-to-restring", `no lei stands on the ${req.rite} line at "${req.branch}"; a kui strings its first`);
    const { action: _restring, ...terms } = req;
    return { ...await handStoreCommand({ action: "lei-kui", ...terms, after: tip.cid }, deps), restrung: tip.cid };
  }
  {
    if (!isHandStoreLeiRite(req.rite)) throw new HandStoreRefused("lei-malformed", "a lei names its rite (push, kukulu or keep)");
    if (typeof req.branch !== "string" || req.branch.length === 0) throw new HandStoreRefused("lei-malformed", "a lei names a branch");
    // THE REACH: wide stands as the default, and each reach holds its own terms whole.
    const reach = req.reach ?? "wide";
    if (reach !== "wide" && reach !== "head" && reach !== "standing") throw new HandStoreRefused("lei-malformed", "a lei's reach reads wide, head or standing");
    let terms: HandStoreLeiTerms;
    if (reach === "wide") {
      if (req.head !== undefined) throw new HandStoreRefused("lei-malformed", "a wide lei names no head; name the head reach to pin one");
      if (typeof req.returns !== "number" || !Number.isSafeInteger(req.returns) || req.returns < 1) throw new HandStoreRefused("lei-malformed", "a wide lei names its returns, a count of at least one");
      // No hard cap holds the count; a large one asks the hand to say it twice.
      if (req.returns > LEI_RETURNS_ASK_ABOVE && req.confirm !== true) throw new HandStoreRefused("lei-returns-unconfirmed", `this lei would carry ${req.returns} returns, more than ${LEI_RETURNS_ASK_ABOVE}; confirm the count to string it`);
      terms = { reach, returns: req.returns };
    } else if (reach === "standing") {
      // A GRANT WITH NO COUNT: the keep alone carries it, since a keep reaches only the origins the trees and the workspace already name.
      if (req.rite !== "keep") throw new HandStoreRefused("lei-malformed", `a standing lei grants the keep alone; a ${req.rite} lei counts its returns or names its head`);
      if (req.returns !== undefined || req.head !== undefined) throw new HandStoreRefused("lei-malformed", "a standing lei names no returns and no head");
      if (req.confirm !== true) throw new HandStoreRefused("lei-standing-unconfirmed", "a standing lei holds until a hand unstrings it; confirm it to string it");
      terms = { reach };
    } else {
      if (req.returns !== undefined) throw new HandStoreRefused("lei-malformed", "a head lei spends once and names no returns");
      if (typeof req.head !== "string" || req.head.length === 0) throw new HandStoreRefused("lei-malformed", "a head lei names its head");
      terms = { reach, head: req.head };
    }
    if (req.after !== null && !(typeof req.after === "string" && /^[0-9a-f]{64}$/.test(req.after))) throw new HandStoreRefused("lei-malformed", "a lei names the lei it follows at its branch (`after`, a cid), or null for the branch's first");
    const rite = req.rite, branch = req.branch, after = req.after;
    const verb = wardLeiVerb(rite), leiHead = handStoreLeiHead({ rite, branch, after, ...terms });
    // A fork or a moved chain refuses before the gate asks, so no second device answers an act that cannot land.
    const cosigns = leiRiteCosigns(rite);
    const replay = (): Error => (cosigns ? new WardActAlreadyRun(verb, leiHead) : new HandStoreRefused("lei-already-strung", "this very lei already rests on the line; nothing more lands"));
    const early = leiFollowRefusal(await readLeiChain(wiki, { rite, branch }, deps.trust, deps.group, await lineWitness(rite)), branch, leiHead, after);
    if (early) throw early;
    const string = async () => {
      const chain = await readLeiChain(wiki, { rite, branch }, deps.trust, deps.group, await lineWitness(rite));
      // A REPLAY RUNS NOTHING: this very lei (its branch, head and `after`) already rests, its outcome never landed; the gate lands it.
      if (chain.resting.some((g) => handStoreLeiHead(g.body) === leiHead)) throw replay();
      const refused = leiFollowRefusal(chain, branch, leiHead, after);
      if (refused) throw refused;
      const act = await signHandStoreAct({ act: "lei", group: deps.group, rite, branch, after, ...terms }, deps.signer);
      const cid = handStoreActCid(act);
      // Each lei claims its own tiddler: a second writer of the same lei lands nothing more.
      if (!(await wiki.writeNew(handStoreLeiRecordTitle(rite, branch, cid), JSON.stringify(act)))) throw replay();
      // `lei`: the strung lei's cid, the line's tip a next lei follows.
      return { rite, branch, ...terms, lei: cid };
    };
    // THE CO-SIGN WEIGHS REACH: a rite whose effect leaves the device waits on a second device at the gate; one that stays home
    // strings on the hand's ward-bound signature alone.
    return cosigns ? gated(deps, { verb, wiki: "daemon", head: leiHead }, string) : string();
  }}

/**
 * Kui: string a lei. The hand grants one rite at one branch under one reach, and the door's `lei-kui` act runs it: the same
 * checks, the same co-sign gate, the same tiddler. A caller that holds the lei's terms names them here without spelling the action.
 */
/** Unstring: revoke a lei that still holds returns (the door's `lei-unstring` act). */
export const unstringLei = (lei: Omit<Extract<HandStoreRequest, { readonly action: "lei-unstring" }>, "action">, deps: HandStoreDoorDeps): Promise<Record<string, unknown>> =>
  handStoreCommand({ action: "lei-unstring", ...lei }, deps);
/** Restring: supersede the standing lei with a newer one (the door's `lei-restring` act). */
export const restringLei = (lei: Omit<Extract<HandStoreRequest, { readonly action: "lei-restring" }>, "action">, deps: HandStoreDoorDeps): Promise<Record<string, unknown>> =>
  handStoreCommand({ action: "lei-restring", ...lei }, deps);
export const kuiLei = (lei: Omit<Extract<HandStoreRequest, { readonly action: "lei-kui" }>, "action">, deps: HandStoreDoorDeps): Promise<Record<string, unknown>> =>
  handStoreCommand({ action: "lei-kui", ...lei }, deps);
