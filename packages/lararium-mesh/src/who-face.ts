/**
 * who-face — announce onto the per-Nexus WHO board, and register the crossroads plane in the vessel catalog.
 *
 * The WHO board's address DERIVES from the Nexus key (`whoBoardDocUrl`): every reader and the cap compute
 * it, and no crossroads tiddler points at it, so a peer-writable doc never steers where the board lives.
 * This file holds the card↔doc announce (handle-announce) and the catalog's crossroads registration.
 *
 * The board carries NO write-ACL, by design: a handle-card is self-certifying (valid only if signed by its
 * own nym), so an openly-appendable board stays trustworthy — forgery is structurally impossible, and a
 * recogniser's acceptHandleUpdate vets every card. Trust rides the card, never a per-writer capability (the
 * Nostr-relay model: validity lives in the signature). "Public" grants an anonymous principal read; the gate
 * still holds (pull ≠ read) — a garbage or unsigned tiddler is simply ignored at ingest.
 *
 * Pure and platform-blind: the caller supplies the repo `resolve` strategy (node races whenReady, browser
 * reads progress through `findWithProgress`, since `allowableStates` takes no effect in the pinned repo).
 * Holds no key, mounts no HTTP.
 *
 * Canon: lar:///ha.ka.ba/lararium/docs/crossroads (the public plane); persona-circle#the-vault (the WHO model).
 */
import type { Repo, DocHandle, AutomergeUrl } from "@automerge/automerge-repo";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { CROSSROADS_DOC_URI } from "./lar-uris.js";
import { writeHandleAnnounce } from "./handle-announce.js";
import { crossroadsDocUrl, materializeSharedLarDoc } from "./deterministic-doc.js";
import type { HandleCard } from "./handle-card.js";
import { isNexusScope } from "./nexus-identity.js";
import { storedLarRecord } from "./stored-record.js";
import { ownEntry, plainField, type StoredLarRecord } from "./stored-value.js";

/**
 * Announce a card onto a resolved WHO board. Each semantic act receives its own key, so concurrent
 * publications remain available to a recogniser's local causal fold.
 */
export function announceToWhoFace(whoFaceHandle: DocHandle<LarDoc>, card: HandleCard): Promise<void> {
  return whoFaceHandle.change((d) => writeHandleAnnounce(d, card));
}

/** The field of the catalog's crossroads entry that names the Nexus, so a wiki's own engine can compute its public boards. */
export const CROSSROADS_NEXUS_FIELD = "nexus";

/** The Nexus a vessel's catalog names beside its crossroads; null where it names none. */
export function crossroadsNexus(catalog: LarDoc | null | undefined): string | null {
  return nexusOfCrossroads(ownEntry(catalog?.tiddlers, CROSSROADS_DOC_URI));
}
/** The same, from the catalog's crossroads entry alone. */
export function nexusOfCrossroads(entry: StoredLarRecord | null | undefined): string | null {
  const key = plainField(entry, CROSSROADS_NEXUS_FIELD);
  return isNexusScope(key) ? key : null;
}

/**
 * Register the per-Nexus crossroads (the public oracle plane) into the vessel catalog — the pointer plane,
 * alongside the lararium system-bag pointer. ISOMORPHIC: node and browser boots both call this so a
 * vessel's TW5 kernel resolves the crossroads plane the same well-known-tiddler way (sovereign-kernel). A RUNTIME write,
 * not genesis-seeded like the static system bags — the crossroads plane is per-Nexus, so its address is known only once
 * the vessel holds its confederation key (the node's own gate key; a browser leaf's admitted island). Idempotent:
 * each vessel writes the deterministic url to its own catalog, so re-registration never diverges. Returns the url.
 */
export async function registerCrossroadsPointer(
  repo: Repo,
  registry: DocHandle<LarDoc>,
  nexusPubkey: string,
): Promise<AutomergeUrl> {
  const url = crossroadsDocUrl(nexusPubkey);
  await materializeSharedLarDoc(repo, url, "board:crossroads");
  const held = ownEntry(registry.doc()?.tiddlers, CROSSROADS_DOC_URI);
  if (tiddlerText(held) !== url || plainField(held, CROSSROADS_NEXUS_FIELD) !== nexusPubkey) {
    await registry.change((doc) => {
      doc.tiddlers[CROSSROADS_DOC_URI] = storedLarRecord(CROSSROADS_DOC_URI, { text: url, [CROSSROADS_NEXUS_FIELD]: nexusPubkey }, "vessel-boot");
    });
  }
  return url;
}
