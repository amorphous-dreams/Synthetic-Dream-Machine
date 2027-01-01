/**
 * handle-announce — the bridge that carries a handle-card onto a SYNCED doc, so announcing a Handle rides the
 * transport the mesh already runs.
 *
 * The card + the reader rule are pure and transport-blind (handle-card).
 * This module lands a signed card in a LarDoc as a namespaced tiddler and reads cards back out — nothing more.
 * Once the card is a tiddler in a read-open doc, the EXISTING Automerge sync distributes it over the relay
 * (browser↔node↔browser) with no new channel, as every shared document crosses.
 * Which read-open bag HOSTS the announce is the caller's wiring choice — the cards ride under their own key
 * prefix, so they coexist cleanly with whatever else the doc holds.
 *
 * NEXUS-SCOPED, NEVER GLOBAL (causal islands). "Public" here means public within the causal island that has
 * synced the announce doc — the largest practical such island is the Nexus (the WHO plane, sibling to the
 * meshpalace FLOW-map's WHERE plane). There is no global DreamNet registry of Handles, because there is no
 * global now: a Handle federates exactly as far as its announce doc syncs, and crossing to another Nexus
 * RE-ANNOUNCES. Re-announcement is cheap by the card's self-certifying design — the SAME signed card re-lands
 * in the target Nexus's doc with no re-sign, and the tiddler key stays stable (it names the identity KIND, so
 * recognition carries across islands), while the hosting bag carries the island-scoped reach.
 *
 * WRITE-OPEN, READ-CERTIFIED — the board gates nothing; the recogniser decides standing. `writeHandleAnnounce`
 * runs NO membership check: any nym's card lands at its key, including one standing in no PersonaGroup, no
 * cabal, and no recogniser's book. `readHandleAnnounces` filters SHAPE and certifies nothing. Standing arrives
 * only as a READ verdict, from the card's own chain (`verifyHandleCard`).
 *
 * A membership gate added to the WRITE path reads as a REGRESSION, never a hardening. To refuse a stranger at
 * write time the writer must consult a set of who-may-announce — and that set IS the compiled registry the
 * registry-filter law rejects. It would also buy nothing: an uncertified card already loses at the read, and a
 * certified one needs nobody's permission to travel. `tests/who-board-write-open.test.ts` welds this shut.
 *
 * Pure and I/O-free: it mutates a LarDoc draft the caller opened inside `handle.change()`, and reads a plain
 * LarDoc. It holds no key and touches no network. Untrusted by construction — a card arrives from an open
 * synced doc, so reading NEVER throws on a malformed tiddler (a bad entry is skipped, and every surviving card
 * still passes the recogniser rule before it is trusted).
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/lararium-identity#/the-oracle-plane (the read-open plane the card
 * publishes on); lar:///ha.ka.ba/lares/api/pono/persona-circle#/the-vault (the publication model).
 */
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { HANDLE_CARD_DOMAIN, type HandleCard } from "./handle-card.js";
import { storedLarRecord } from "./stored-record.js";

/** The tiddler-key prefix announced handle-cards ride under, so they namespace apart from a doc's other content.
 *  On the DreamNet plane, not one lararium's `lares` API — an announced Handle is a super-mesh-wide face. */
export const HANDLE_ANNOUNCE_PREFIX = "lar:///ha.ka.ba/dreamnet/handles/" as const;

/** The tiddler key one publication act announces under — CID-keyed so concurrent acts remain observable. */
export function handleAnnounceKey(nym: string, actCid: string): string {
  return `${HANDLE_ANNOUNCE_PREFIX}${nym}/${actCid}`;
}

/**
 * Announce a card onto a doc draft — write it as a namespaced tiddler, keyed by nym and semantic act CID. Call
 * INSIDE a `handle.change()` callback (the draft mutates there, exactly as base-doc writes its oracle tiddlers).
 * Each act gets its own CID-keyed tiddler, so concurrent heads remain observable; a reader
 * performs the causal fold and refuses missing, contradictory, or forged evidence.
 */
export function writeHandleAnnounce(draft: LarDoc, card: HandleCard): void {
  const key = handleAnnounceKey(card.nym, card.actCid);
  draft.tiddlers[key] = storedLarRecord(key, { text: JSON.stringify(card) }, card.nym);
}

/**
 * Read every announced card out of a doc — parse each handle-card tiddler, skipping any that fails to parse or
 * carries the wrong domain. This is a SHAPE filter only: it certifies nothing. Feed the results through a
 * reader (`people-heard`, `board-claims`), which runs the rule.
 */
export function readHandleAnnounces(doc: LarDoc): HandleCard[] {
  const cards: HandleCard[] = [];
  for (const [key, record] of Object.entries(doc.tiddlers ?? {})) {
    if (!key.startsWith(HANDLE_ANNOUNCE_PREFIX)) continue;
    const text = tiddlerText(record);
    if (text === null) continue;
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { continue; }   // a malformed tiddler is skipped, never thrown
    if (
      parsed && typeof parsed === "object" &&
      (parsed as { kind?: unknown }).kind === HANDLE_CARD_DOMAIN
    ) {
      cards.push(parsed as HandleCard);
    }
  }
  return cards;
}

