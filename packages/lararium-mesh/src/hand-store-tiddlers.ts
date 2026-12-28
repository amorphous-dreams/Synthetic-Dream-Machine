/**
 * hand-store-tiddlers — the hand's store controls as signed records under `$:/lares/hand/`, resting in the vessel's sealed custody tiddler.
 *
 * Placement keeps them off disk: a custody tiddler has no mirror and no Repo announces it (the node's `hand-store-wiki`, the pūlama's
 * `pulama-state` records); this module holds the records. Each record rests as the JSON of
 * `{ body, signer, sig }` in a tiddler's text, the body naming the `hand-store-act` domain, and a READ verifies it before it trusts a byte:
 * shape, domain, face group, signature, the title the body belongs at, and the role of the signer. Any failure reads as refused, and the
 * caller treats a refused record as absent, so a read fails closed.
 *
 *   lei/<rite>/<branch>/<lei cid>
 *                              a lei binds a rite (`push` · `kukulu` · `keep`, `hand-store-lei-rite.ts`), a branch, a head and the lei it follows
 *                              there (`after`: that lei's cid, null for the first of its rite at the branch); each lei rests at its
 *                              own tiddler; signed by the face's hand; read only beside its co-sign, asked under `ward-<rite>-lei`; a
 *                              rite's standing lei at a branch ends the longest co-signed `after` chain from its first lei (two tips
 *                              read as a fork, and neither stands); returned once (`lei-returned/<lei cid>`, the vessel's witness). One
 *                              rite's lei never reads, co-signs or spends as the other's.
 *                              A lei's REACH: a `wide` lei (the default) names no head and carries `returns`, the count of spends
 *                              the hand wrote into it; a `head` lei pins one head and spends once. The signed lei stands as the
 *                              operator's consent, and a `push` lei adds its ward co-sign; no receipt weighs a spend.
 *   lei-returned/<lei cid>/<n>      one spend of a lei, the vessel's witness: `n` counts from 1 to the lei's returns, each tiddler claimed
 *                              atomically; any tiddler under `lei-returned/<lei cid>/` counts against the lei, signed or not
 *   lei-unstrung/<lei cid>     the hand unstrung a lei that still held returns: signed by the face's hand; any tiddler here ends
 *                              the lei, and the lei's own tiddler rests on
 *   tessera/<tessera>/guest · tessera/<tessera>/host
 *                              the two halves of one rite across a restart (`hand-store-tessera.ts`): `rite-begun` rests before the
 *                              vessel goes down, `rite-landed` after it stands again; each the VESSEL's witness
 *   tessera/<tessera>/abandoned
 *                              `rite-abandoned`: an abandon under the lei set a begun half down unlanded (a tombstone beside it, never a delete);
 *                              the vessel witnesses it once the one hand gate admits the act; or a kūkulu over a newer head set
 *                              down a half whose landing never started (`by: "kukulu"`, naming the head that supersedes it)
 *
 * Signing goes through `HandStoreSignerPort`, so the ward's signer swaps in beside the face's root signer without touching a record.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { canonicalJsonBytes, sha256HexBytesSync } from "./crypto.js";
import { HAND_STORE_ACT_DOMAIN } from "./domains.js";
import { verifyEd25519 } from "./ed25519-door.js";
import type { ActSigner } from "./named-act.js";
import { HAND_STORE_URI_PREFIX } from "./lar-uris.js";
import { HAND_STORE_LEI_RITES, isHandStoreLeiRite, leiRiteCosigns, wardLeiVerb, type HandStoreLeiRite } from "./hand-store-lei-rite.js";
import { HandStoreRefused } from "./hand-store-refused.js";
import { wardActRefusal, type WardActRefusal, type WardActWitness } from "./ward-cosign.js";

export { HAND_STORE_URI_PREFIX } from "./lar-uris.js";

/** The signing seat: a key and its signature over canonical bytes. The face's root signer fills it now; the ward's fills it at S2. */
export interface HandStoreSignerPort { readonly key: string; readonly sign: ActSigner }

/** The wiki a hand-store record rests in. `writeNew` lands a tiddler only where none stands and answers whether it landed (an atomic claim). */
export interface HandStoreWikiPort {
  read(title: string): Promise<string | null>;
  write(title: string, text: string): Promise<void>;
  writeNew(title: string, text: string): Promise<boolean>;
  /** Every title the wiki holds under a prefix: a branch's lei rest at their own tiddlers, and its reader walks them all. */
  list(prefix: string): Promise<readonly string[]>;
}

/** Who may sign what: the face's hand, and the vessel as witness. */
export interface HandStoreTrust {
  readonly hand: (key: string) => boolean;
  readonly vessel: (key: string) => boolean;
}

const malformed = (detail: string): never => { throw new HandStoreRefused("hand-store-name-malformed", detail); };

/** The name, and the name as a reader decodes it (a percent escape it spells), each split on `/`. */
function spellings(name: string): string[] {
  const out = [name];
  try { out.push(decodeURIComponent(name)); } catch { /* a malformed escape keeps its bytes */ }
  return out;
}

/**
 * A name that rides title segments. Neither the name nor its decoded form may hold an empty, `.` or `..` segment, since
 * `resolvedTitlePath` decodes before it folds dots and a dot segment would carry the title out of the prefix. `slashes` names
 * the one family whose name spans segments (a branch); every other name rides one segment and refuses a `/` in either spelling.
 */
function segment(name: unknown, slashes = false): string {
  if (typeof name !== "string" || name.length === 0 || name.length > 200 || /[\u0000-\u001f\u007f]/.test(name)) malformed("a hand-store name carries 1 to 200 characters, with no control character");
  for (const spelling of spellings(name as string)) {
    if (!slashes && spelling.includes("/")) malformed("this hand-store name rides one title segment and holds no slash, in any spelling");
    if (spelling.split("/").some((s) => s === "" || s === "." || s === "..")) malformed("a hand-store name holds no empty, `.` or `..` segment, in any spelling");
  }
  return encodeURIComponent(name as string);
}

/**
 * A branch as git reads a ref name (`git check-ref-format`, the rules a branch name keeps): no `..`, no component that starts
 * with `.` or ends `.lock`, no trailing `.`, no `@{`, not `@` alone, none of space `~ ^ : ? * [ \\`, and no control character.
 */
function branchSegment(branch: unknown): string {
  const named = segment(branch, true);
  const b = branch as string;
  if (b.includes("..") || b.includes("@{") || b === "@" || b.endsWith(".") || /[\s~^:?*[\\]/.test(b)) malformed("a lei's branch is a git ref name (git check-ref-format)");
  if (b.split("/").some((c) => c.startsWith(".") || c.endsWith(".lock"))) malformed("a lei's branch is a git ref name: no component starts with `.` or ends `.lock`");
  return named;
}

/** A lei's rite as a title segment: one of the listed rites, or the name refuses. */
function riteSegment(rite: unknown): HandStoreLeiRite {
  if (!isHandStoreLeiRite(rite)) malformed(`a lei's rite names one listed power (${HAND_STORE_LEI_RITES.join(", ")})`);
  return rite as HandStoreLeiRite;
}
/** The family title one rite's lei at a branch rest under; each lei rests at its own tiddler beneath it (`handStoreLeiRecordTitle`). */
export const handStoreLeiTitle = (rite: HandStoreLeiRite, branch: string): string => `${HAND_STORE_URI_PREFIX}lei/${riteSegment(rite)}/${branchSegment(branch)}`;
export const handStoreLeiRecordTitle = (rite: HandStoreLeiRite, branch: string, leiCid: string): string => `${handStoreLeiTitle(rite, branch)}/${segment(leiCid)}`;
/** The prefix every spend of one lei rests under; a tiddler here counts against the lei whatever it holds. */
export const handStoreLeiReturnedPrefix = (leiCid: string): string => `${HAND_STORE_URI_PREFIX}lei-returned/${segment(leiCid)}/`;
/** The `n`th spend of a lei, counted from 1. */
export const handStoreLeiReturnedTitle = (leiCid: string, n: number): string => {
  if (!positive(n)) malformed("a spend counts from 1");
  return `${handStoreLeiReturnedPrefix(leiCid)}${n}`;
};
/** The prefix every tessera half rests under. */
export const handStoreTesseraPrefix = (): string => `${HAND_STORE_URI_PREFIX}tessera/`;
/** One half of a tessera: the `guest` half (`rite-begun`), the `host` half (`rite-landed`), or the set-down mark (`rite-abandoned`). */
export const handStoreTesseraTitle = (tessera: string, half: "guest" | "host" | "abandoned"): string => {
  if (half !== "guest" && half !== "host" && half !== "abandoned") malformed("a tessera holds a guest half, a host half, and the set-down mark");
  return `${handStoreTesseraPrefix()}${segment(tessera)}/${half}`;
};
export const handStoreLeiUnstrungTitle = (leiCid: string): string => `${HAND_STORE_URI_PREFIX}lei-unstrung/${segment(leiCid)}`;


/**
 * A lei's reach, and what each reach binds. `wide` (the default): the lei names no head, and
 * `returns` holds the count of spends the hand wrote into it. `head`: the lei pins one head and spends once. `standing` (the `keep`
 * rite alone): the lei names neither, counts nothing and stands until an unstring or a newer lei ends it; no return spends on it.
 */
export type HandStoreLeiReach = "wide" | "head" | "standing";
export type HandStoreLeiTerms = { readonly reach: "wide"; readonly returns: number } | { readonly reach: "head"; readonly head: string } | { readonly reach: "standing" };
/** `rite` names the one power the lei carries. `after` names the lei this one follows at its rite's title for the branch (its
 *  cid), or null for the first there: one issue, one lei. */
export type HandStoreLeiBody = { readonly act: "lei"; readonly group: string; readonly rite: HandStoreLeiRite; readonly branch: string; readonly after: string | null } & HandStoreLeiTerms;
/** One return: the lei, its count `n`, and the head and tree the vessel returned it at (the vessel testifies that the tree belongs to the head). */
export interface HandStoreLeiReturnedBody { readonly act: "lei-returned"; readonly group: string; readonly branch: string; readonly head: string; readonly tree: string; readonly lei: string; readonly n: number;
  /** The image the return paid to raise, where the spend names one (a kūkulu): a begin reuses an orphan return only over the same image. */
  readonly image?: string }
/** The hand unstrung a lei: the lei, and the rite and branch whose line it rests on. */
export interface HandStoreLeiUnstrungBody { readonly act: "lei-unstrung"; readonly group: string; readonly rite: HandStoreLeiRite; readonly branch: string; readonly lei: string }
/** The guest half: the rite began. `lei` and `n` name the return that paid for it; `head` and `tree` name what the rite runs at. */
export interface HandStoreRiteBegunBody { readonly act: "rite-begun"; readonly group: string; readonly rite: HandStoreLeiRite; readonly branch: string; readonly head: string; readonly tree: string; readonly lei: string; readonly n: number; readonly tessera: string;
  /** The image the rite raises, by its digest, where the begin names one (a kūkulu): the landing reads par only over the same image. */
  readonly image?: string }
/** The host half: the vessel stood again. `begun` names the guest half by its cid; `head` names the head the vessel stands at. */
export interface HandStoreRiteLandedBody { readonly act: "rite-landed"; readonly group: string; readonly rite: HandStoreLeiRite; readonly tessera: string; readonly begun: string; readonly head: string;
  /** The image the vessel stands from, where the landing names one. */
  readonly image?: string }
/**
 * The hand set a begun half down unlanded (a kāpae over it): the half rests, its return stays spent, and no landing takes it
 * after. `begun` names the exact guest half by its cid; `by` names who set it down (the hand, whose gate admitted the act); the
 * vessel witnesses it, as it witnesses both halves.
 */
export type HandStoreRiteAbandonedBody = { readonly act: "rite-abandoned"; readonly group: string; readonly rite: HandStoreLeiRite; readonly branch: string; readonly tessera: string; readonly begun: string }
  & ({ readonly by: "hand" } | {
    /** A kūkulu over a newer head set the half down: its landing never started (the vessel stood on the image the begin left). */
    readonly by: "kukulu";
    /** The head whose fresh begin supersedes the half. */
    readonly supersededBy: string });
export type HandStoreBodyParts = HandStoreLeiBody | HandStoreLeiReturnedBody | HandStoreLeiUnstrungBody | HandStoreRiteBegunBody | HandStoreRiteLandedBody | HandStoreRiteAbandonedBody;
export type HandStoreBody = HandStoreBodyParts & { readonly kind: typeof HAND_STORE_ACT_DOMAIN };
export interface SignedHandStoreAct { readonly body: HandStoreBody; readonly signer: string; readonly sig: string }
export type HandStoreReadRefusal = "absent" | "shape" | "domain" | "group" | "signature" | "title" | "role";

const object = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const str = (x: unknown): x is string => typeof x === "string" && x.length > 0;
function positive(x: unknown): x is number { return typeof x === "number" && Number.isSafeInteger(x) && x >= 1; }
const hex = (x: unknown, n: number): boolean => typeof x === "string" && new RegExp(`^[0-9a-f]{${n}}$`).test(x);

/** A tessera half's image, where it names one: a digest, `<algorithm>:<hex>`. */
const imageOrNone = (b: Record<string, unknown>): boolean => !("image" in b) || (typeof b["image"] === "string" && /^[a-z0-9]+:[0-9a-f]{32,128}$/.test(b["image"]));

function shape(b: Record<string, unknown>): boolean {
  if (!str(b["group"])) return false;
  switch (b["act"]) {
    // A lei holds one reach whole: a wide lei carries its returns and no head, a head lei its head and no returns, a standing lei neither (the keep alone).
    case "lei": return isHandStoreLeiRite(b["rite"]) && str(b["branch"]) && (b["after"] === null || hex(b["after"], 64))
      && (b["reach"] === "wide" ? positive(b["returns"]) && !("head" in b) : b["reach"] === "head" ? str(b["head"]) && !("returns" in b)
        : b["reach"] === "standing" ? b["rite"] === "keep" && !("returns" in b) && !("head" in b) : false)
      && !("scope" in b);
    case "lei-returned": return str(b["branch"]) && str(b["head"]) && str(b["tree"]) && hex(b["lei"], 64) && positive(b["n"]) && imageOrNone(b);
    case "lei-unstrung": return hex(b["lei"], 64) && isHandStoreLeiRite(b["rite"]) && str(b["branch"]);
    case "rite-begun": return isHandStoreLeiRite(b["rite"]) && str(b["branch"]) && str(b["head"]) && str(b["tree"]) && hex(b["lei"], 64) && positive(b["n"]) && hex(b["tessera"], 64) && imageOrNone(b);
    case "rite-landed": return isHandStoreLeiRite(b["rite"]) && hex(b["tessera"], 64) && hex(b["begun"], 64) && str(b["head"]) && imageOrNone(b);
    case "rite-abandoned": return isHandStoreLeiRite(b["rite"]) && str(b["branch"]) && hex(b["tessera"], 64) && hex(b["begun"], 64)
      && (b["by"] === "hand" ? !("supersededBy" in b) : b["by"] === "kukulu" && str(b["supersededBy"]));
    default: return false;
  }
}

/** The title a body belongs at, or null where its names do not form a title. */
function titleOf(b: HandStoreBody): string | null {
  try {
    switch (b.act) {
      case "lei": return handStoreLeiTitle(b.rite, b.branch);
      case "lei-returned": return handStoreLeiReturnedTitle(b.lei, b.n);
      case "lei-unstrung": return handStoreLeiUnstrungTitle(b.lei);
      case "rite-begun": return handStoreTesseraTitle(b.tessera, "guest");
      case "rite-landed": return handStoreTesseraTitle(b.tessera, "host");
      case "rite-abandoned": return handStoreTesseraTitle(b.tessera, "abandoned");
    }
  } catch { return null; }
}

export const handStoreActCid = (act: { readonly body: HandStoreBody; readonly signer: string }): string => sha256HexBytesSync(canonicalJsonBytes({ body: act.body, signer: act.signer }));

export async function signHandStoreAct(parts: HandStoreBodyParts, signer: HandStoreSignerPort): Promise<SignedHandStoreAct> {
  const body = { ...parts, kind: HAND_STORE_ACT_DOMAIN } as HandStoreBody;
  if (!shape(body as unknown as Record<string, unknown>) || titleOf(body) === null) throw new HandStoreRefused("hand-store-shape", "the record's body does not form a hand-store control");
  return { body, signer: signer.key.toLowerCase(), sig: await signer.sign(canonicalJsonBytes(body), { act: "hand-store", record: body }) };
}
/** The bytes a vessel's signature covers over a record it WITNESSES (a return, a rite's halves, a set-down), or null. A lei and its unstringing ask the hand, so no vessel's key signs one. */
export function handStoreWitnessBytes(raw: unknown, group: string): Uint8Array | "foreign" | null {
  if (!object(raw) || raw["kind"] !== HAND_STORE_ACT_DOMAIN || !shape(raw) || raw["act"] === "lei" || raw["act"] === "lei-unstrung" || titleOf(raw as unknown as HandStoreBody) === null) return null;
  return raw["group"] === group ? canonicalJsonBytes(raw) : "foreign";
}

const allowed = (b: HandStoreBody, key: string, trust: HandStoreTrust): boolean => {
  switch (b.act) {
    case "lei": case "lei-unstrung": return trust.hand(key);
    case "lei-returned": case "rite-begun": case "rite-landed": case "rite-abandoned": return trust.vessel(key);
  }
};

/** Verify one record's JSON at the title it came from. Every check runs before the role, and a record that fails any one is refused. */
export function verifyHandStoreRecord(text: string | null, title: string, trust: HandStoreTrust, group: string): { ok: true; act: SignedHandStoreAct; cid: string } | { ok: false; refusal: HandStoreReadRefusal } {
  if (text === null) return { ok: false, refusal: "absent" };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, refusal: "shape" }; }
  if (!object(raw) || !object(raw["body"]) || !hex(raw["signer"], 64) || typeof raw["sig"] !== "string" || !shape(raw["body"])) return { ok: false, refusal: "shape" };
  const body = raw["body"] as unknown as HandStoreBody;
  if (body.kind !== HAND_STORE_ACT_DOMAIN) return { ok: false, refusal: "domain" };
  if (body.group !== group) return { ok: false, refusal: "group" };
  try { if (!verifyEd25519(raw["sig"], canonicalJsonBytes(body), raw["signer"] as string)) return { ok: false, refusal: "signature" }; } catch { return { ok: false, refusal: "signature" }; }
  const act = raw as unknown as SignedHandStoreAct, cid = handStoreActCid(act);
  let at: string | null;
  try { at = body.act === "lei" ? handStoreLeiRecordTitle(body.rite, body.branch, cid) : titleOf(body); } catch { at = null; }
  if (at !== title) return { ok: false, refusal: "title" };
  if (!allowed(body, raw["signer"] as string, trust)) return { ok: false, refusal: "role" };
  return { ok: true, act, cid };
}

export async function putHandStoreAct(wiki: HandStoreWikiPort, title: string, act: SignedHandStoreAct): Promise<void> { await wiki.write(title, JSON.stringify(act)); }
export async function readHandStoreRecord(wiki: HandStoreWikiPort, title: string, trust: HandStoreTrust, group: string) { return verifyHandStoreRecord(await wiki.read(title), title, trust, group); }

/** The head a lei's co-sign names: its rite, its branch, its reach with what that reach binds (a wide lei's returns, a head lei's
 *  head) and the lei it follows. A second device answers the reach it read, so a wide lei never rides a head lei's answer. */
export const handStoreLeiHead = (lei: { readonly rite: HandStoreLeiRite; readonly branch: string; readonly after: string | null } & HandStoreLeiTerms): string =>
  sha256HexBytesSync(canonicalJsonBytes({ ...(lei.reach === "wide"
    ? { rite: lei.rite, branch: lei.branch, reach: lei.reach, returns: lei.returns, after: lei.after }
    : lei.reach === "head" ? { rite: lei.rite, branch: lei.branch, reach: lei.reach, head: lei.head, after: lei.after }
    : { rite: lei.rite, branch: lei.branch, reach: lei.reach, after: lei.after }) }));

/** Which lei a reader asks for: one rite's, at one branch. */
export interface HandStoreLeiLine { readonly rite: HandStoreLeiRite; readonly branch: string }

type LeiRecord = { readonly act: SignedHandStoreAct; readonly cid: string; readonly body: HandStoreLeiBody };

/**
 * One rite's lei at a branch as their reader holds them. `resting`: every tiddler under the rite's title for the branch that verifies
 * as the hand's lei for it, co-signed or not. `cosigned`: those that stand beside their co-sign (`ward`, asked under the rite's own
 * verb). `tips`: the ends of the LONGEST co-signed `after` chain from the first lei there (`after: null`); a lei whose `after` no
 * chain lei carries (an orphan) stands on no chain, and an older lei written again changes nothing, since the chain it ends stays
 * shorter. `refusal`: the first refusal a tiddler read, where no lei rests. A lei of the other rite rests under another title and
 * never enters this read.
 */
export async function readLeiChain(wiki: HandStoreWikiPort, line: HandStoreLeiLine, trust: HandStoreTrust, group: string, ward: WardActWitness): Promise<{
  readonly resting: readonly LeiRecord[]; readonly cosigned: readonly LeiRecord[]; readonly tips: readonly LeiRecord[]; readonly refusal: HandStoreReadRefusal | WardActRefusal | null;
}> {
  const resting: LeiRecord[] = [], refusals: HandStoreReadRefusal[] = [];
  const { rite, branch } = line;
  for (const title of [...await wiki.list(`${handStoreLeiTitle(rite, branch)}/`)].sort()) {
    const read = verifyHandStoreRecord(await wiki.read(title), title, trust, group);
    if (!read.ok) { refusals.push(read.refusal); continue; }
    const body = read.act.body;
    if (body.act === "lei" && body.rite === rite && body.branch === branch) resting.push({ act: read.act, cid: read.cid, body });
  }
  // A rite that stays on the device asks no co-sign: its lei stands on the hand's signature alone.
  const wardReads = resting.map((g) => (leiRiteCosigns(g.body.rite) ? wardActRefusal(ward, { verb: wardLeiVerb(g.body.rite), wiki: "daemon", head: handStoreLeiHead(g.body) }) : null));
  const cosigned = resting.filter((_, i) => wardReads[i] === null);
  const children = new Map<string | null, LeiRecord[]>();
  for (const g of cosigned) children.set(g.body.after, [...(children.get(g.body.after) ?? []), g]);
  // Walk the chain level by level from the branch's first lei: the deepest level holds the tips.
  let level = children.get(null) ?? [], tips: LeiRecord[] = [];
  const seen = new Set<string>();
  while (level.length > 0) {
    tips = level;
    for (const g of level) seen.add(g.cid);
    level = level.flatMap((g) => children.get(g.cid) ?? []).filter((g) => !seen.has(g.cid));
  }
  const refusal = resting.length > cosigned.length && cosigned.length === 0 ? wardReads.find((r) => r !== null) ?? "ward-act-uncosigned" : resting.length === 0 ? refusals[0] ?? null : null;
  return { resting, cosigned, tips: [...tips].sort((a, b) => a.cid.localeCompare(b.cid)), refusal };
}

/**
 * The lei of one rite standing for one branch at one head: the one lei that ends that rite's longest co-signed `after` chain at the
 * branch (`readLeiChain`). A HEAD lei stands for the head it names alone (`head-mismatch`) and for one return (`returned`). A WIDE lei
 * stands for any head while returns stay (`returns-spent` once the tiddlers under its return prefix reach its count). A STANDING lei
 * stands for any head and counts nothing (`returnsLeft` null). A lei the hand
 * unstrung stands for nothing (`unstrung`). A newer lei on the chain replaces the tip, so a fresh lei restrings a returned or spent
 * line. Two tips read as a fork (`forked`) and neither stands until a fresh lei names one.
 * On a face of two devices a lei the root signed outside the door stands on no chain (`ward-act-uncosigned` where nothing else rests).
 */
export async function readLei(wiki: HandStoreWikiPort, at: HandStoreLeiLine & { readonly head?: string }, trust: HandStoreTrust, group: string, ward: WardActWitness,
  /** `spent`: a lei whose returns all went still reads, with no return left, so a begin can find the orphan its last claim left. */
  opts: { readonly spent?: true } = {}):
  Promise<{ ok: true; act: SignedHandStoreAct; cid: string; reach: HandStoreLeiReach; returnsLeft: number | null; head?: string } | { ok: false; refusal: HandStoreReadRefusal | "head-mismatch" | WardActRefusal | "unstrung" | "returned" | "returns-spent" | "forked" }> {
  const chain = await readLeiChain(wiki, at, trust, group, ward);
  if (chain.tips.length > 1) return { ok: false, refusal: "forked" };
  const tip = chain.tips[0];
  if (!tip) return { ok: false, refusal: chain.refusal ?? "absent" };
  const body = tip.body;
  // A read that names no head asks after the line alone: a head lei then answers with the head it pins.
  if (body.reach === "head" && at.head !== undefined && body.head !== at.head) return { ok: false, refusal: "head-mismatch" };
  // Any tiddler at the unstrung title ends the lei, signed or not: a forged unstringing fails closed.
  if ((await wiki.read(handStoreLeiUnstrungTitle(tip.cid))) !== null) return { ok: false, refusal: "unstrung" };
  // A standing grant counts nothing: the unstring above and a newer lei end it.
  if (body.reach === "standing") return { ok: true, act: tip.act, cid: tip.cid, reach: body.reach, returnsLeft: null };
  // Every tiddler under the spend prefix counts, signed or not: a forged spend fails closed.
  const returns = body.reach === "wide" ? body.returns : 1;
  const taken = (await wiki.list(handStoreLeiReturnedPrefix(tip.cid))).length;
  if (taken >= returns && opts.spent !== true) return { ok: false, refusal: body.reach === "wide" ? "returns-spent" : "returned" };
  return { ok: true, act: tip.act, cid: tip.cid, reach: body.reach, returnsLeft: Math.max(0, returns - taken), ...(body.reach === "head" ? { head: body.head } : {}) };
}

/**
 * Spend a lei of the named rite at one head. The spend names the lei by its cid, which binds the rite and the reach.
 *
 * THE CONSENT: the hand's signed lei, with a `push` lei's ward co-sign, stands as the operator's consent; no receipt weighs the spend.
 * The spender still names the head's `tree` (the vessel reads it off the head, this core reads no repository), and the spend record
 * carries head and tree together under the vessel's signature: the vessel testifies the pairing, and a reader holds the record to it.
 *
 * THE COUNT: a wide lei spends `returns` times and a head lei once. Each spend claims the lowest free tiddler under
 * `lei-returned/<lei cid>/` atomically, so racing spends land no more than the count; past it a wide lei refuses
 * `lei-returns-spent` and a head lei `lei-returned`. No clock reads anywhere: the lei ends by count, by unstringing or by a
 * newer lei.
 */
export async function returnLei(wiki: HandStoreWikiPort, at: HandStoreLeiLine & { readonly head: string; readonly tree: string }, trust: HandStoreTrust, group: string, spender: HandStoreSignerPort, ward: WardActWitness): Promise<{ lei: string; reach: HandStoreLeiReach; n: number }> {
  return claimReturn(wiki, await checkReturn(wiki, at, trust, group, spender, ward));
}

/** A return a spend may claim: the standing lei, the line and head it spends at, and the vessel that spends it. */
export interface HandStoreReturnable {
  readonly at: HandStoreLeiLine & { readonly head: string; readonly tree: string; readonly image?: string };
  readonly lei: { readonly act: SignedHandStoreAct; readonly cid: string; readonly reach: HandStoreLeiReach; readonly returnsLeft: number };
  readonly group: string;
  readonly spender: HandStoreSignerPort;
  /** A return this spender claimed at this line, head, tree and image whose guest half never rested: the begin reuses it. */
  readonly orphan?: number;
}

/**
 * THE ORPHAN RETURN: one this spender claimed on the lei at the same branch, head, tree and image (none where the spend names
 * none) whose guest half never rested (a crash between the two writes). Null where none stands. It reads before the lei's count
 * refuses, so a crash after the LAST claim still finds it.
 */
async function orphanReturn(wiki: HandStoreWikiPort, r: Omit<HandStoreReturnable, "orphan">): Promise<number | null> {
  const { at, lei, group, spender } = r;
  const returns = lei.reach === "wide" ? (lei.act.body as Extract<HandStoreLeiBody, { reach: "wide" }>).returns : 1;
  const own = spender.key.toLowerCase();
  const trust: HandStoreTrust = { hand: () => false, vessel: (key) => key.toLowerCase() === own };
  for (let n = 1; n <= returns; n++) {
    const title = handStoreLeiReturnedTitle(lei.cid, n);
    const text = await wiki.read(title);
    if (text === null) continue;
    const tessera = sha256HexBytesSync(canonicalJsonBytes({ lei: lei.cid, n }));
    if ((await wiki.read(handStoreTesseraTitle(tessera, "guest"))) !== null) continue;
    const read = verifyHandStoreRecord(text, title, trust, group);
    if (!read.ok || read.act.body.act !== "lei-returned") continue;
    const b = read.act.body;
    if (b.branch === at.branch && b.head === at.head && b.tree === at.tree && b.image === at.image) return n;
  }
  return null;
}

/**
 * JUDGE A SPEND AND CLAIM NOTHING: the lei stands with a return left (`readLei`), the vessel spends it. Each refusal reads as `returnLei` names it. A spend over many lines (a kūkulu's lit faces) checks every line first
 * and claims (`claimReturn`) only once every check answers.
 */
export async function checkReturn(wiki: HandStoreWikiPort, at: HandStoreLeiLine & { readonly head: string; readonly tree: string; readonly image?: string }, trust: HandStoreTrust, group: string, spender: HandStoreSignerPort, ward: WardActWitness,
  /** `orphan`: a BEGIN's check (one that rests a guest half per return), which reuses the orphan return its spender left. */
  opts: { readonly orphan?: true } = {}): Promise<HandStoreReturnable> {
  const lei = await readLei(wiki, at, trust, group, ward, { spent: true });
  if (!lei.ok) throw new HandStoreRefused(`lei-${lei.refusal}`, `the ${at.rite} lei for "${at.branch}" at ${at.head} does not stand (${lei.refusal})`);
  if (lei.returnsLeft === null) throw new HandStoreRefused("lei-standing-spends-nothing", `the ${at.rite} lei for "${at.branch}" stands as a grant and holds no return to spend`);
  if (!trust.vessel(spender.key.toLowerCase())) throw new HandStoreRefused("hand-store-return-role", "the vessel alone spends a lei");
  const checked = { at, lei: { act: lei.act, cid: lei.cid, reach: lei.reach, returnsLeft: lei.returnsLeft }, group, spender };
  const orphan = opts.orphan === true ? await orphanReturn(wiki, checked) : null;
  if (lei.returnsLeft === 0 && orphan === null) {
    const refusal = lei.reach === "wide" ? "returns-spent" : "returned";
    throw new HandStoreRefused(`lei-${refusal}`, `the ${at.rite} lei for "${at.branch}" at ${at.head} does not stand (${refusal})`);
  }
  return { ...checked, ...(orphan === null ? {} : { orphan }) };
}

/**
 * Claim the lowest free return tiddler of a checked lei, atomically; past its count it refuses spent. One list names the spent
 * titles, so a lei with a hundred returns behind it tries the first free one and never opens the store once per spent return. The
 * claim itself still decides inside the port's own read-decide-write: a title a racing spender took since the list reads taken.
 */
export async function claimReturn(wiki: HandStoreWikiPort, { at, lei, group, spender }: HandStoreReturnable): Promise<{ lei: string; reach: HandStoreLeiReach; n: number }> {
  const returns = lei.reach === "wide" ? (lei.act.body as Extract<HandStoreLeiBody, { reach: "wide" }>).returns : 1;
  const taken = new Set(await wiki.list(handStoreLeiReturnedPrefix(lei.cid)));
  for (let n = 1; n <= returns; n++) {
    if (taken.has(handStoreLeiReturnedTitle(lei.cid, n))) continue;
    const spent = await signHandStoreAct({ act: "lei-returned", group, branch: at.branch, head: at.head, tree: at.tree, lei: lei.cid, n, ...(at.image === undefined ? {} : { image: at.image }) }, spender);
    if (await wiki.writeNew(handStoreLeiReturnedTitle(lei.cid, n), JSON.stringify(spent))) return { lei: lei.cid, reach: lei.reach, n };
  }
  throw lei.reach === "wide"
    ? new HandStoreRefused("lei-returns-spent", "this lei's returns ran out; a fresh lei restrings it")
    : new HandStoreRefused("lei-returned", "this lei was already returned");
}
