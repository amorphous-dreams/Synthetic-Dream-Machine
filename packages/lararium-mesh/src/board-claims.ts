/**
 * board-claims — WHO CLAIMS WHICH WORD ON A NEXUS'S PUBLIC BOARD, read from the signed cards that rest there.
 *
 * A Nexus keeps a board where people claim words, and it grants none (lar:///ha.ka.ba/memory/rulings/the-crossroads-serves-as-the-board-of-claims).
 * A person posts by publishing a handle's card and takes the claim down by burning that handle. Both rest on the WHO board, signed,
 * so this fold writes nothing and trusts no writer: each card proves itself, or its claim says what it lacks.
 *
 * ONE WORD MAY WEAR SEVERAL CLAIMS. Each stands under the id its own key grew, and nothing here ranks them or says whose came first.
 * Two houses that hold the same cards read the same claims, in one order.
 *
 * THE NEXUS REFUSES A PERSON, BY QUORUM (`kapae-antigen`): the caller names the refused ids, and a refusal outlasts any later card.
 *
 * AN OWNER'S ACT READS AGAINST THE OWNER'S KEY HISTORY (`OwnerKeys`), and no clock decides:
 *   · signed by the key that stands now: the act counts.
 *   · signed by a key that owner once held: nobody can say whether the act came before the turn, so the claim waits.
 *   · signed by a key that owner never held, as far as this house has heard: a stranger's card, which leaves the reading. Where a newer
 *     key of the owner's arrives later, the same card counts from then on.
 *   · the history has not arrived: the claim waits.
 *
 * Pure: a document in, claims out. It holds no key, opens no document and asks no network.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/handle-card
 */
import { readClaimMark } from "./claim-edge.js";
import type { LarDoc } from "./base-doc.js";
import { readHandleAnnounces } from "./handle-announce.js";
import { foldHandleCardsDetailed, verifyHandleCard, type HandleCard } from "./handle-card.js";
import { grewUnder, verifyHandleKelFull, type HandleKelEvent, type OwnerHeadResolver } from "./handle-kel.js";
import { headOpKey, type PersonaKelEvent } from "./persona-kel.js";
import { personaKelChainForPrefix } from "./persona-kel-board.js";

/** A name as its board stands: the chain, what it shows, and the card heads the next card links. */
export interface StandingName { readonly nym: string; readonly chain: HandleKelEvent[]; readonly glamour: string; readonly heads: readonly string[] }
export type NameReading =
  | { readonly reads: "absent" }
  | { readonly reads: "buried"; /** How often the buried chain turned its key. */ readonly turns: number }
  | { readonly reads: "standing"; readonly name: StandingName }
  | { readonly reads: "unread"; /** An earlier card has not arrived here; where false, the cards that did arrive prove no claim. */ readonly waits: boolean; readonly why: string; /** Cards that part over one same chain: the next publish joins them. */ readonly parted?: StandingName };

/**
 * What a card lacks here rather than what it got wrong: a card before it, or the owner's own keys. `owner-head-refused` stands among
 * them: a reader knows an owner by the key that stands now, so an ending signed before the owner's key turned fails that check, as a
 * stranger's does. Such a card stays in the reading, or a handle its owner ended would stand again.
 */
const AWAITS: ReadonlySet<string> = new Set(["unavailable", "handle-rotation-unverified", "owner-head-refused"]);

/** The keys one owner acted under: the one that stands now (null where the history settles none) and every one it ever seated, in lower case. */
export interface OwnerKeys { readonly now: string | null; readonly held: ReadonlySet<string> }
/** An owner's keys by its persona prefix; null where its history has not arrived here. */
export type OwnerKeysOf = (personaPrefix: string) => Promise<OwnerKeys | null>;

/** The keys a persona's chain seats. Null for no chain. */
export async function ownerKeysOfChain(chain: readonly PersonaKelEvent[] | null | undefined): Promise<OwnerKeys | null> {
  if (!chain || chain.length === 0) return null;
  return { now: (await headOpKey(chain))?.toLowerCase() ?? null, held: new Set(chain.map((e) => e.opKeyDid.toLowerCase())) };
}
/** Owners' keys off the public board of persona histories. */
export function ownerKeysFromBoard(kel: LarDoc | null | undefined): OwnerKeysOf {
  return (prefix) => ownerKeysOfChain(personaKelChainForPrefix(kel, prefix));
}

/**
 * Whether a card names an owner's act nobody here could ever count: a signature that fails under the very key it names, or a key its owner
 * never held as far as the history here says.
 */
async function strangersAct(card: HandleCard, owners: OwnerKeysOf | undefined): Promise<boolean> {
  if (!(await verifyHandleKelFull(card.chain, async () => true)).ok) return true;
  if (!owners) return false;
  for (const step of card.chain) {
    const signers = [...(step.ownerAuthMemberPrefix !== null && step.ownerAuthKeyDid !== null ? [{ prefix: step.ownerAuthMemberPrefix, key: step.ownerAuthKeyDid }] : []),
      ...(step.coSigs ?? []).map((s) => ({ prefix: s.memberPrefix, key: s.keyDid }))];
    for (const { prefix, key } of signers) {
      const keys = await owners(prefix);
      if (keys && !keys.held.has(key.toLowerCase())) return true;
    }
  }
  return false;
}

/** What a reader may lean on for an owner's acts: the history, or the bare heads where a caller holds no more. */
export interface OwnersRead { readonly heads?: OwnerHeadResolver; readonly owners?: OwnerKeysOf }
const headsOf = ({ heads, owners }: OwnersRead): OwnerHeadResolver | undefined =>
  heads ?? (owners ? async (prefix, key) => (await owners(prefix))?.now === key.toLowerCase() : undefined);

/**
 * How one name stands, from every card that bears its id. Anybody may write to the board, so a card that proves false to every reader leaves
 * before the reading folds: a stranger's forgery under somebody's id costs that person nothing.
 */
export async function readNameCards(rested: readonly HandleCard[], by: OwnersRead = {}): Promise<NameReading> {
  const heads = headsOf(by);
  const nym = rested[0]?.nym;
  if (nym === undefined) return { reads: "absent" };
  const read = await Promise.all(rested.map(async (card) => {
    const verdict = await verifyHandleCard(card, heads), { reject } = verdict;
    return { card, verdict, counts: reject === undefined || reject === "burned" || (AWAITS.has(reject) && !(await strangersAct(card, by.owners))) };
  }));
  const proved = read.filter((r) => r.counts);
  const kept = proved.length > 0 ? proved : read;
  const cards = kept.map((r) => r.card), verdicts = kept.map((r) => r.verdict);
  const buried = cards.filter((_, i) => verdicts[i]!.reject === "burned");
  if (buried.length > 0) return { reads: "buried", turns: Math.max(...buried.map((card) => card.chain.filter((e) => e.kind === "rotation").length)) };
  const folded = await foldHandleCardsDetailed(cards, heads);
  const nameOf = (card: HandleCard): StandingName => ({ nym, chain: [...card.chain] as HandleKelEvent[], glamour: card.glamour, heads: folded.heads });
  if (folded.status === "held" && folded.card) return { reads: "standing", name: nameOf(folded.card) };
  const tops = folded.cards.filter((c) => folded.heads.includes(c.actCid));
  const oneChain = tops.length > 1 && new Set(tops.map((c) => c.chain.at(-1)!.eventCid)).size === 1;
  const refusals = [...new Set(verdicts.flatMap((v) => v.reject ?? []))];
  return {
    reads: "unread", waits: folded.status === "unavailable" || (!verdicts.some((v) => v.reject !== undefined && !AWAITS.has(v.reject)) && verdicts.some((v) => !v.ok)),
    why: `its cards on the WHO board read ${folded.status}${refusals.length > 0 ? ` (${refusals.join(", ")})` : ""}`,
    ...(oneChain ? { parted: nameOf(tops[0]!) } : {}),
  };
}

/** One claim as a reader sees it. `word` speaks for a standing claim alone; `lastWord` says what its cards last proved, where it stands no more or not yet. */
export interface BoardClaim {
  readonly nym: string;
  readonly word?: string;
  readonly lastWord?: string;
  /** `down`: its holder took it down here, and may put it back (`claim-edge.ts`). `waits`: something this claim rests on has not arrived here yet. `unproven`: what arrived proves no claim. */
  readonly stands: "stands" | "down" | "burned" | "refused" | "waits" | "unproven";
  readonly why?: string;
}

/** Every claim on a board, by word and then by id. `nexus` names whose board this reads, so a holder's own marker over a claim counts. */
export async function claimsOnBoard(doc: LarDoc | null | undefined, at: { readonly owners?: OwnerKeysOf; readonly nexus?: string; readonly refused?: ReadonlySet<string>; /** Read one persona's names alone, by its key history's id. */ readonly of?: string } = {}): Promise<BoardClaim[]> {
  const byNym = new Map<string, HandleCard[]>();
  for (const card of doc ? readHandleAnnounces(doc) : []) if (typeof card.nym === "string" && (at.of === undefined || grewUnder(card.chain, at.of))) byNym.set(card.nym, [...byNym.get(card.nym) ?? [], card]);
  const claims = await Promise.all([...byNym].map(async ([nym, cards]): Promise<BoardClaim> => {
    const reading = await readNameCards(cards, at), refused = at.refused?.has(nym) === true;
    if (reading.reads === "standing" && !refused) {
      const { glamour, chain } = reading.name, marked = at.nexus !== undefined && (await readClaimMark(doc, at.nexus, nym, chain.at(-1)!.handleKeyDid)).down;
      return marked ? { nym, lastWord: glamour, stands: "down" } : { nym, word: glamour, stands: "stands" };
    }
    const lastWord = await provedWord(cards, headsOf(at)), last = lastWord === null ? {} : { lastWord };
    if (refused) return { nym, ...last, stands: "refused" };
    return reading.reads === "unread" ? { nym, ...last, stands: reading.waits ? "waits" : "unproven", why: reading.why } : { nym, ...last, stands: "burned" };
  }));
  const shown = (c: BoardClaim): string => c.word ?? c.lastWord ?? "";
  return claims.sort((a, b) => (shown(a) < shown(b) ? -1 : shown(a) > shown(b) ? 1 : a.nym < b.nym ? -1 : 1));
}

/** The word the cards that prove themselves say together, an ending and every unproved card left out; null where they say none. */
async function provedWord(cards: readonly HandleCard[], heads: OwnerHeadResolver | undefined): Promise<string | null> {
  const proved: HandleCard[] = [];
  for (const card of cards) if ((await verifyHandleCard(card, heads)).ok) proved.push(card);
  return (await foldHandleCardsDetailed(proved, heads)).card?.glamour ?? null;
}
