/**
 * people-heard — WHAT THE PEOPLE IN MY BOOK GO BY TODAY, read from every copy of their signed cards this house holds.
 *
 * My book names a person by their lasting id, with my own word for them, and their published word never rests on that page
 * (lar:///ha.ka.ba/memory/rulings/three-places-hold-the-names). So a reader works it out from the cards, each time.
 *
 * A COPY COUNTS AS A BOARD WHEREVER IT RESTS. A card and a key history each wear one title, on a Nexus's board or in my private layer. So a
 * follow rests the proof it stood on in my own book (`proofOf`), and a house with no board in reach goes on reading it there.
 *
 * ONLY THE FOLLOW WRITES. Hearing a newer card writes nothing: the boards here hold it already, and my own copy waits for my next act.
 *
 * NO COPY OUTRANKS ANOTHER. Cards and histories from every copy join before anything folds, so a board that lags behind never brings back an
 * older word. Where two copies hold different words under one title, both reach the fold, and the signatures decide.
 *
 * A PERSON WHO TAKES A CLAIM DOWN on one Nexus's board goes on wearing the word here: the claim belongs to that board, the name to them.
 *
 * Pure: documents in, words out. It holds no key, opens no document and asks no network.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/handle-card
 */
import { claimsOnBoard, ownerKeysFromBoard, type BoardClaim } from "./board-claims.js";
import { emptyLarDoc, tiddlerText, type LarDoc } from "./base-doc.js";
import { HANDLE_ANNOUNCE_PREFIX, readHandleAnnounces, writeHandleAnnounce } from "./handle-announce.js";
import { verifyHandleCard, type HandleCard } from "./handle-card.js";
import type { HandleKelEvent } from "./handle-kel.js";
import { PERSONA_KEL_ENTRY_PREFIX } from "./persona-kel-board.js";
import type { StoredLarRecord } from "./stored-value.js";

/** How one person in my book reads today. `unheard`: no card of theirs has reached this house, so the page shows my word or the bare id. */
export type PersonHeard = BoardClaim | { readonly nym: string; readonly stands: "unheard" };
type Copy = LarDoc | null | undefined;

/** One board out of every copy: the cards of these people, and every owner's key history. */
function joined(people: ReadonlySet<string>, copies: readonly Copy[]): LarDoc {
  const board = new Map<string, StoredLarRecord>();
  for (const copy of copies) {
    for (const [title, record] of Object.entries(copy?.tiddlers ?? {})) {
      const card = title.startsWith(HANDLE_ANNOUNCE_PREFIX);
      if (card ? !people.has(title.slice(HANDLE_ANNOUNCE_PREFIX.length).split("/")[0]!) : !title.startsWith(PERSONA_KEL_ENTRY_PREFIX)) continue;
      let at = title;
      for (let n = 1; board.has(at) && tiddlerText(board.get(at)) !== tiddlerText(record); n++) at = `${title}#${n}`;
      board.set(at, record);
    }
  }
  return { ...emptyLarDoc(), tiddlers: Object.fromEntries(board) };
}

/** What each of these people goes by, in the order asked. */
export async function peopleHeard(people: readonly string[], copies: readonly Copy[]): Promise<PersonHeard[]> {
  const board = joined(new Set(people), copies);
  const claims = new Map((await claimsOnBoard(board, { owners: ownerKeysFromBoard(board) })).map((claim) => [claim.nym, claim]));
  return people.map((nym) => claims.get(nym) ?? { nym, stands: "unheard" });
}

/** The personas a card's own history names as its owners. */
const ownersOf = (card: HandleCard): string[] => card.chain.flatMap((step) => [...step.ownerSetMembers, ...(step.ownerAuthMemberPrefix === null ? [] : [step.ownerAuthMemberPrefix])]);

/**
 * The records a follow rests in my own book: this person's cards that prove themselves, and their owners' key histories, each under the title it
 * wears on a board. Two devices that follow apart rest the same records under the same titles, so their meeting has nothing to settle.
 */
export async function proofOf(nym: string, copies: readonly Copy[]): Promise<Record<string, StoredLarRecord>> {
  const board = joined(new Set([nym]), copies), owners = ownerKeysFromBoard(board);
  const proof = new Map<string, StoredLarRecord>(), prefixes = new Set<string>();
  for (const [title, record] of Object.entries(board.tiddlers)) {
    const [card] = title.startsWith(HANDLE_ANNOUNCE_PREFIX) ? readHandleAnnounces({ ...board, tiddlers: { [title]: record } }) : [];
    if (card?.nym !== nym || !(await verifyHandleCard(card, async (prefix, key) => (await owners(prefix))?.held.has(key.toLowerCase()) === true)).ok) continue;
    proof.set(`${HANDLE_ANNOUNCE_PREFIX}${nym}/${card.actCid}`, record);
    for (const prefix of ownersOf(card)) prefixes.add(prefix);
  }
  for (const [title, record] of Object.entries(board.tiddlers)) {
    const rest = title.startsWith(PERSONA_KEL_ENTRY_PREFIX) ? title.slice(PERSONA_KEL_ENTRY_PREFIX.length) : null;
    if (rest !== null && prefixes.has(rest.split("/")[0]!)) proof.set(title, record);
  }
  return Object.fromEntries(proof);
}

/**
 * The longest key history of this name that proves itself across every copy, an ending included; null where no card of theirs proves here. Each
 * step past the first counts under any key its owner ever held, so a card an owner signed before turning their own key goes on counting.
 */
export async function chainHeard(nym: string, copies: readonly Copy[]): Promise<readonly HandleKelEvent[] | null> {
  const board = joined(new Set([nym]), copies), owners = ownerKeysFromBoard(board);
  let longest: readonly HandleKelEvent[] | null = null;
  for (const card of readHandleAnnounces(board)) {
    if (card.nym !== nym) continue;
    const verdict = await verifyHandleCard(card, async (prefix, key) => (await owners(prefix))?.held.has(key.toLowerCase()) === true);
    if ((verdict.ok || verdict.reject === "burned") && card.chain.length > (longest?.length ?? 0)) longest = card.chain;
  }
  return longest;
}

/**
 * A card somebody handed me, as a copy of its own beside the others; null where it proves false. It gets judged against the key histories here
 * with no other card of theirs to speak for it. One whose owner's history has not come yet neither proves nor fails, so it rests and waits.
 */
export async function carriedCopy(nym: string, card: HandleCard, copies: readonly Copy[]): Promise<LarDoc | null> {
  const carried = emptyLarDoc();
  try { if (card.nym !== nym) return null; writeHandleAnnounce(carried, card); } catch { return null; }
  const histories = copies.map((copy) => ({ ...emptyLarDoc(), tiddlers: Object.fromEntries(Object.entries(copy?.tiddlers ?? {}).filter(([title]) => title.startsWith(PERSONA_KEL_ENTRY_PREFIX))) }));
  const { stands } = (await peopleHeard([nym], [carried, ...histories]))[0]!;
  return stands === "unheard" || stands === "unproven" ? null : carried;
}
