/**
 * deterministic-doc — per-Nexus doc addresses every island member computes ALIKE, so a shared board needs no
 * advertisement and no mint-race.
 *
 * The oracle plane already proves the shape (genesis-doc: floorGenesisDocUrl derives an automerge: URL from
 * a well-known seed, so every vessel materializes the SAME doc under one stable id). The WHO plane reuses it:
 * a Nexus's crossroads doc and its WHO board each derive a deterministic URL from the nexus-pubkey, so two
 * browsers on one island resolve the identical board WITHOUT any node advertising its URL — and because the
 * board's id is a pure function of the nexus, no two vessels ever mint two competing boards (the pointer
 * write-back becomes idempotent: every vessel writes the same URL).
 *
 * Pure address derivation + a find-or-materialize helper. No key, no HTTP. The rare cross-version residual is
 * the same one the oracle doc carries (genesis-doc): a peer SYNCS an existing board far more often than it
 * re-materializes, and a blank board merges trivially.
 */
import type { Repo, DocHandle, DocumentId } from "@automerge/automerge-repo";
import { interpretAsDocumentId, type AutomergeUrl } from "@automerge/automerge-repo";
import { repoAt } from "./automerge-repo.js";
import { save as automergeSave } from "@automerge/automerge";
import { pinnedDoc } from "./pinned-doc.js";
import { hex, hexToBytes, sha256BytesSync, utf8Bytes } from "./crypto.js";
import { OPEN_GROUND_DOMAIN } from "./domains.js";
import { resolveBootDoc } from "./boot-resolver.js";
import { derivedDocAddresses, derivedDocUrl, labelDerived, privateDocUrl } from "./layer-address.js";
import { CROSSROADS_DOC_URI, bagUri, nexusHandlesUri, nexusRegistryUri } from "./lar-uris.js";
import { emptyLarDoc, type LarDoc } from "./base-doc.js";

/**
 * An OPEN GROUND address computed from a seed string: 16 bytes, the rest zeros. No key guards what rests there, so only a public
 * board takes it; a private document takes `privateDocUrl` (`layer-address`).
 */
export function deterministicDocUrl(seed: string): AutomergeUrl { return openGroundUrl(sha256BytesSync(utf8Bytes(seed)), seed); }

/**
 * An open ground address from a digest: a board's seed, or a sealed body's own content address. Twelve bytes of the digest, then
 * four that check them, so the address itself says it was computed as open ground. Any thread of any vessel reads that alone.
 */
export function openGroundUrl(digest: Uint8Array, seed: string): AutomergeUrl {
  const name = digest.slice(0, 12), id = new Uint8Array(16);
  id.set(name); id.set(groundCheck(name), 12);
  return derivedDocUrl(id, seed);
}
const groundCheck = (name: Uint8Array): Uint8Array => {
  const domain = utf8Bytes(OPEN_GROUND_DOMAIN), said = new Uint8Array(domain.length + name.length);
  said.set(domain); said.set(name, domain.length);
  return sha256BytesSync(said).slice(0, 4);
};

/** Whether a 32-byte address in hex was computed as open ground. A random or a short private id fails its check. */
export function isOpenGround(address: string): boolean {
  if (!/^[0-9a-f]{32}0{32}$/.test(address)) return false;
  return hex(groundCheck(hexToBytes(address.slice(0, 24)))) === address.slice(24, 32);
}

export { derivedDocAddresses };

/** The Nexus's crossroads doc URL — the public plane's per-island address (deterministic). */
export function crossroadsDocUrl(nexusPubkey: string): AutomergeUrl {
  return deterministicDocUrl(`${CROSSROADS_DOC_URI}#${nexusPubkey}`);
}

/** The Nexus's WHO board URL — deterministic, so every island member resolves the one board with no mint-race. */
export function whoBoardDocUrl(nexusPubkey: string): AutomergeUrl {
  return deterministicDocUrl(`${nexusHandlesUri(nexusPubkey)}#board`);
}

/**
 * The Nexus's Kapae-ANTIGEN board URL — deterministic, so the quorum-signed immune antigen rides the
 * always-carried public plane every island member resolves alike (carry-contract MANDATORY tier). The
 * federation gate federates this board like the crossroads doc + WHO, so the antigen propagates to every honest
 * carrier by contract — the immune system saturates the connected mesh (bounded by sync-latency, never
 * instant; siege-resilience #the-honest-edges).
 */
export function kapaeAntigenDocUrl(nexusPubkey: string): AutomergeUrl {
  return deterministicDocUrl(`${nexusRegistryUri(nexusPubkey)}#kapae-antigen`);
}

/**
 * The Nexus's operator MEMBERS-registry board URL — deterministic, so the quorum-signed members{} ALLOW-set
 * rides the always-carried public plane every island member resolves alike (carry-contract MANDATORY tier).
 * The ALLOW-twin of `kapaeAntigenDocUrl` (members{} ⊥ blocked{}), a sibling under the same `nexusRegistryUri`.
 * The federation gate federates this board like the crossroads doc + WHO + the antigen, so an admit propagates to
 * every honest carrier and the carry-split's member gate reads a live set — bounded by sync-latency, never a
 * global now. It carries operator CONTRACTS only (pubkey + charter-epoch + accepts-carriage), never a user.
 */
export function carriageDocUrl(nexusPubkey: string): AutomergeUrl {
  return deterministicDocUrl(`${nexusRegistryUri(nexusPubkey)}#carriage`);
}

/**
 * The Nexus's REALM-ANNOUNCE board URL — deterministic, so every island member and every carrier resolves the one board
 * that carries each realm's public announces (`writeRealmBagAnnounce`). It stands apart from the crossroads document: the
 * crossroads bag mounts in a recipe and mirrors to its canon source, and a board no recipe mounts reaches no mirror, so a
 * house-minted announce never writes to disk and a file under the crossroads mirror never folds as a book. The federation
 * gate federates it beside the crossroads document, so a carrier replicates it the way it replicates the public plane.
 */
export function realmAnnounceDocUrl(nexusPubkey: string): AutomergeUrl {
  return deterministicDocUrl(`${nexusRegistryUri(nexusPubkey)}#realm-announce`);
}

/**
 * The Nexus's PUBLICATION board URL — deterministic, so every island member, joinee and carrier resolves the one board that
 * carries the Nexus's signed publications: each plugin offering's announce (`writeOfferingAnnounce`, `nexus publish`) and
 * each floor release (`writeFloorRelease`, `nexus release`), which the porch answers from. Each entry self-certifies, so a
 * reader re-verifies it off the board alone; that sets it apart from the realm-announce board, whose entries project a record
 * kept on the realm doc and carry no signature to re-check. Like that board it stands apart from the crossroads document: the
 * crossroads bag mounts in a recipe and mirrors to its canon source, and a board no recipe mounts reaches no mirror, so a
 * house-minted publication never writes to disk and a file under the crossroads mirror never reads as one. The federation
 * gate federates it beside the crossroads document.
 */
export function publicationDocUrl(nexusPubkey: string): AutomergeUrl {
  return deterministicDocUrl(`${nexusRegistryUri(nexusPubkey)}#publication`);
}

/**
 * The Nexus's OFFER TABLE — deterministic over the Nexus AID, so every face of every vessel in the Nexus resolves the one board
 * that carries signed canon offers (`canon-offer`) and the steward's retirements of them. It stands BESIDE the Kahu realm, never
 * in it: an entry self-certifies (its CID re-derives from its body, its signature verifies under the key it names), no recipe mounts
 * it and no mirror names it, so an offer reaches no canon document and no disk. Appending an offer grants nothing; only the
 * steward's promotion, under the Kahu reach, moves canon.
 */
export function canonOfferDocUrl(nexusAid: string): AutomergeUrl {
  return deterministicDocUrl(`${nexusRegistryUri(nexusAid.trim())}#canon-offer`);
}

/**
 * ONE HEARTH'S HOSTING DOC in one Nexus — deterministic over (the Nexus, the hearth's gate key). It carries that
 * hearth's signed hosting acts and nothing else: no carrier contract, no other hearth's act, no guest. A walker
 * reaches exactly this doc beside the shelf, computed from what its invite already names — the Nexus and the gate
 * key it pins — so every walker of one hearth reads the one doc and a hearth that showed two of them two epochs
 * would sign a fork onto it. The Nexus's carriers replicate it for the same cross-check; the carriage board's
 * contract ledger stays with the carriers, the kahu and the quorum who hold contracts.
 */
export function hostingDocUrl(nexusAid: string, hearthKey: string): AutomergeUrl {
  return deterministicDocUrl(`${nexusRegistryUri(nexusAid.trim().toLowerCase())}#hosting/${hearthKey.trim().toLowerCase()}`);
}

/** The address family of the boards a REALM keeps among its own members — never under a Nexus key. */
const REALM_BOARD_URI = "lar:///ha.ka.ba/dreamnet/realm-board" as const;
/** The address family of the board a FLEET keeps among one face's own devices. */
const FLEET_BOARD_URI = "lar:///ha.ka.ba/dreamnet/fleet-board" as const;
/** The address family of a vessel's OWN edge ledger — a document that never crosses to another operator. */
const EDGE_LEDGER_URI = "lar:///ha.ka.ba/dreamnet/edge-ledger" as const;

/**
 * One REALM's VOUCH board URL — deterministic over the realm's own id, so every member folds the lineage from
 * the same issued invites. It says WHO VOUCHED FOR WHOM inside that one realm and nothing about any other: a
 * vouch names its voucher in the clear, so its record stays among the parties to the realm it crosses
 * (registry-filter#/the-private-room). It rides no Nexus board and no public shelf.
 */
export function realmVouchBoardDocUrl(realmId: string): AutomergeUrl {
  return privateDocUrl(`${REALM_BOARD_URI}/${realmId.trim().toLowerCase()}#vouch`);
}

/**
 * One REALM's EDGE board URL — the acts that set a vouch or a member edge aside, and the anchors each seal roll
 * writes beside them (`edge-kapae`). A removal's record stays among the parties to the relation it ends: it
 * crosses to a peer that holds standing in the realm and to nobody else (kapae#/four-edges).
 */
export function realmEdgeBoardDocUrl(realmId: string): AutomergeUrl {
  return privateDocUrl(`${REALM_BOARD_URI}/${realmId.trim().toLowerCase()}#edge-kapae`);
}

/**
 * One REALM's WORKING LAYER for one shared wiki — the wiki's SHARED working layer, ONE CRDT every member face syncs, a sibling of
 * the realm's vouch and edge boards. Deterministic over the realm's own id and the wiki's slug (NFC), so the address never
 * derives from a rotating key: a member added or removed moves no byte of it, and every member computes it from the realm id
 * alone. Who may READ it rides the realm's Keyhive Document (its members), never this address; knowing the url grants nothing.
 */
export function realmWorkingLayerDocUrl(realmId: string, slug: string): AutomergeUrl {
  return privateDocUrl(`${REALM_BOARD_URI}/${realmId.trim().toLowerCase()}#working/${slug.normalize("NFC")}`);
}

/**
 * One FLEET's EDGE board URL — the acts that set a device's dyad aside, keyed by the fleet root that bound it.
 * It crosses to the face's own devices alone (the sibling channel, same-operator sync): a dyad shown as set
 * aside on a Nexus board would tell that Nexus one device left one person.
 */
export function fleetEdgeBoardDocUrl(fleetRootDid: string): AutomergeUrl {
  return privateDocUrl(`${FLEET_BOARD_URI}/${fleetRootDid.trim().toLowerCase().replace(/^0x/, "")}#edge-kapae`);
}

/**
 * A vessel's OWN edge ledger URL — what this vessel has counted on the edge boards it reads, kept so a
 * deleted act still stands here and returns to its board (kapae#/accretion). No federation gate names it.
 */
export function edgeLedgerDocUrl(vesselKey: string): AutomergeUrl {
  return privateDocUrl(`${EDGE_LEDGER_URI}/${vesselKey.trim().toLowerCase().replace(/^0x/, "")}`);
}

/**
 * A vessel's OWN meshpalace FLOW-map URL — deterministic over the vessel's own key, so every compose of one vessel finds
 * the one map a prior boot rested and two vessels never stand one map between them. A compose mints nothing it cannot
 * find again: a map minted fresh at each compose, with no pointer read back, leaves one orphan per boot in the root store.
 * The map carries PUBLIC reachability (each vessel's own dials and routing slots, and what its carriage merges in), so a
 * derived address grants nothing: peers reach it through the signed read-face, never by its id.
 */
export function meshPalaceDocUrl(vesselKey: string): AutomergeUrl {
  return privateDocUrl(`${bagUri("meshpalace")}#vessel/${vesselKey.trim().toLowerCase().replace(/^0x/, "")}`);
}

/**
 * The Nexus's PERSONA-KEL board URL — deterministic, so the per-Nexus key-event-log board (every persona's
 * PUBLIC KEL head/events) rides the always-carried plane every island member resolves alike. A sibling of the
 * WHO board (both derive from `nexusHandlesUri` — the public WHO face), because the KEL PUBLICLY advertises
 * which op-key currently heads each identifier; the PRIVATE keys / recovery-commit stay in the persona bag.
 * The federation gate federates this board like the crossroads doc + WHO, so a rotation propagates to every honest
 * carrier and a stranger walks the identifier→head mapping cold — bounded by sync-latency, never a global now.
 */
export function personaKelBoardDocUrl(nexusPubkey: string): AutomergeUrl {
  return deterministicDocUrl(`${nexusHandlesUri(nexusPubkey)}#persona-kel`);
}

/**
 * Find the shared doc if it's already present (a prior boot or a synced peer), else materialize a blank one
 * UNDER the deterministic id. Uses hearth-private patience (the oracle-doc materialize path's choice): a missing
 * doc is the legitimate first boot — the anchor materializes rather than waiting a long mesh-delivery window.
 * Two vessels racing to be first both import the SAME ambient-free blank bytes (`pinnedDoc` pins the actor AND
 * the clock — an unpinned clock alone splits one actor's seq 1 in two and automerge refuses the merge), so they
 * converge byte-identical and diverge only as each writes its own card, under the fresh actor its own handle
 * mints (the benign blank-merge the oracle-doc path also accepts).
 */
/**
 * `label` names the board for a HUMAN — it rides into the boot-resolver's failure text and its
 * still-joining record, and reaches no gate, no registry and no capability check.
 *
 * It therefore MUST NOT wear `@slug` clothing. In this house `@name` means a BAG: a thing that is seeded,
 * mounted, registered, cap-checked and reachable by that exact string. A board is none of those — it stands
 * at a deterministic doc url derived from a Nexus key, and its identity IS that url. A diagnostic dressed as
 * a bag id invites a reader to treat it as one, and the two kinds then sit one character apart in a grep.
 *
 * So boards read `board:<what-it-carries>`, and the sigil stays honest: `@` names a bag, everywhere.
 */
export async function materializeSharedLarDoc(
  through: Repo,
  url: AutomergeUrl,
  label: string,
): Promise<DocHandle<LarDoc>> {
  labelDerived(url, label);
  const repo = repoAt(through, url);   // the worn face's own copy, where it keeps one at that Nexus
  try {
    const existing = await resolveBootDoc<LarDoc>(repo, url, { tideline: "hearth-private", label });
    return existing;   // present (persisted or synced) → use it
  } catch {
    // unavailable → this vessel is first: materialize a blank board under the deterministic id
  }
  const bytes  = automergeSave(pinnedDoc(emptyLarDoc() as unknown as Record<string, unknown>));
  return repo.import<LarDoc>(bytes, { docId: interpretAsDocumentId(url) as DocumentId });
}

/** The seven public boards of one Nexus, each at the address its key computes. Every carrier of that Nexus holds the same ones. */
export function nexusBoardUrls(nexus: string): readonly AutomergeUrl[] {
  return [
    crossroadsDocUrl(nexus), whoBoardDocUrl(nexus),
    kapaeAntigenDocUrl(nexus),      // the quorum's denials, which every carrier must hold
    carriageDocUrl(nexus),          // the quorum's carriage contracts
    personaKelBoardDocUrl(nexus),   // each public identifier's key history
    realmAnnounceDocUrl(nexus),     // where each realm's public books rest
    publicationDocUrl(nexus),       // signed offerings and floor releases
  ];
}
