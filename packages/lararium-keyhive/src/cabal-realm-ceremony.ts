/**
 * cabal-realm-ceremony — the reusable cabal-realm LIFECYCLE TRIO (found / join /
 * evict) over real Keyhive, composed onto the platform-blind mesh FLOOR
 * (@lararium/mesh: cabal-realm.ts + epoch-lease.ts + bag-residency.ts).
 *
 * This GENERALIZES the one-off MeshCabal founding block in
 * ceremony-core.ts (~line 161 — createSentinelDoc(MESH_CABAL_SENTINEL_URI) +
 * addSentinelMember) into a primitive any number of cabal-realms re-enact: a
 * realm FOUNDS by minting its sentinel Document identity and takes a dweller by
 * adding them to that sentinel. The mesh floor carries
 * the LIVENESS (maintenance feed + residency); this carries the AUTHORITY graph (Keyhive).
 *
 * DESIGN CONSTRAINTS:
 *   · DOCUMENT, not Group, and that is RULED rather than pending. A Group carries one HUMAN'S
 *     cloud — a veil, a PersonaGroup — where nested membership is the real shape. A CABAL takes
 *     a Document: canon #the-realm names the realm by its content-addressed *doc* identity, and
 *     a cabal IS the shared relation over that realm's resources, so it has no other name to
 *     take. `transitiveMembers()` would answer a question nobody asks of a cabal here.
 *     GroupId round-trips from stored bytes, so persistence never decided this either way.
 *   · forward_secrecy STAYS false — a deliberate THREAT-MODEL CHOICE, not an
 *     architectural impossibility (BeeKEM the substrate DOES keep
 *     FS against a passive adversary; the FS falls away one layer up, at Keyhive's
 *     whole-DOCUMENT-access — a current member reads the whole doc, so per-chunk FS
 *     buys little, and replayable access lets a later-admitted device derive the key.
 *     See keyhive-provider.ts init `false`). This module never touches it (it rides
 *     the provider's init choice).
 *   · membership rides the Keyhive DOC-ROSTER — a LIST verified per-member against the
 *     sentinel (dwellersHolding below), NOT the closure-query of canon
 *     #RULED-by-the-closure. The closure ("evaluated as a query, never instantiated")
 *     stands unbuilt. `dwellersHolding` FILTERS and so needs candidates already in hand;
 *     where none are, `KeyhiveProvider.sentinelCgkaMembers` enumerates the effective
 *     reader set instead. Both read THIS replica — an unsynced offering is absent from
 *     each, so neither length is a count across the mesh.
 *
 * THIN CEREMONY: this calls the provider + the mesh floor and bakes NO legitimacy.
 * The join routes through cabalRealmJoinGate (INERT — the Ostrom-P1 voucher/capture
 * answer mounts there when the operator seats it; #the-unswept-corner stays OPEN). The
 * introduction of a member as a known Keyhive agent (receiveContactCard) stays the
 * CALLER's job — mirrors the founding ceremony, whose vessel/PersonaGroup agents
 * already stand in-scope before addSentinelMember.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm
 */

import { DEFAULT_GRAIN_TYPE, type BagStowage } from "@lararium/mesh/bag-residency";
import {
  cabalRealmJoinGate,
  cabalRealmLeaseSlot,
  deriveCabalRealmLiveness,
  type CabalRealm,
  type CabalRealmLiveness,
} from "@lararium/mesh/cabal-realm";
import { projectRealmGlamour, type RealmGlamourMeta, type RealmGlamour } from "./realm-glamour.js";
import type { KeyhiveProvider } from "./keyhive-provider.js";

/**
 * Optional founding side-effects — both composed onto the mesh floor, both inert
 * when omitted (a bare found just mints the sentinel + pairs the substrate):
 *   · residency  — registerCold the substrate (born anu / unfed until the first
 *                  feedCabalRealm warms it — #the-realm DISSOLVED-by-cooling).
 *   · leaseWriterId + leaseSlots — REGISTER this writer's maintenance-feed slot
 *                  (cabalRealmLeaseSlot) at genesis epoch 0 in the provided
 *                  per-writer backing store. In production the
 *                  backing store holds a set of daemon realm-feed tiddlers; here the
 *                  caller passes a Map so the floor stays storage-blind.
 */
export interface FoundCabalRealmOpts {
  readonly residency?:     BagStowage;
  readonly leaseWriterId?: string;
  readonly leaseSlots?:    Map<string, string>;
}

/**
 * FOUND a cabal-realm — mint its content-addressed sentinel Document identity (the
 * realm's NAME; knowing it grants nothing, #the-realm NAMED-not-ruled), pair it with
 * its Automerge substrate URL + its semantic lar: bearing (genesisUri = uri).
 *
 * Generalizes ceremony-core's MeshCabal founding: same createSentinelDoc, but for
 * an arbitrary realm uri, returned as a mesh-floor CabalRealm ready for join/evict.
 */
export async function foundCabalRealm(
  provider:     KeyhiveProvider,
  uri:          string,
  // A substrate whose address derives from the realm's own name (a private cabal's working layer, `realmWorkingLayerDocUrl`) reads
  // the minted sentinel id; every other founding names its substrate up front.
  substrateUrl: string | ((realmDocIdHex: string) => string),
  opts:         FoundCabalRealmOpts = {},
): Promise<CabalRealm> {
  const sentinel = await provider.createSentinelDoc(uri);
  const realm: CabalRealm = {
    realmDocIdHex:   sentinel.docIdHex,
    realmAgentIdHex: sentinel.agentIdHex,
    substrateUrl:    typeof substrateUrl === "function" ? substrateUrl(sentinel.docIdHex) : substrateUrl,
    genesisUri:      uri,
  };

  // The substrate begins COLD — it warms only when the members feed it.
  // "unfed", not blindness: the rite KNOWS this substrate was born and that nobody has made the
  // first offering yet. `first-realm-arc` puts the founding IN that offering, so an unfed realm is
  // a fact about the realm — never this vessel failing to look.
  if (opts.residency) opts.residency.registerCold(realm.substrateUrl, DEFAULT_GRAIN_TYPE, "unfed");

  // Register this writer's maintenance-feed slot at genesis epoch 0.
  if (opts.leaseWriterId && opts.leaseSlots) {
    const slot = cabalRealmLeaseSlot(realm.realmDocIdHex, opts.leaseWriterId);
    if (!opts.leaseSlots.has(slot)) opts.leaseSlots.set(slot, "0");
  }

  return realm;
}

/**
 * A FOUNDED cabal-realm AND its public CHARTER, born together — the realm's
 * sovereign identity (members-only substrate + roster + maintenance feed) PLUS its
 * veil-public face (the only projection that ever crosses the read-face wire).
 */
export interface FoundedCabalRealm {
  readonly realm:   CabalRealm;
  readonly glamour: RealmGlamour;
}

/**
 * FOUND a cabal-realm AND its veil-public CHARTER in one act — the founding that
 * gives the realm its public face. Mints the sentinel + substrate + maintenance feed
 * (foundCabalRealm, unchanged) and ALSO projects the realm's charter through the
 * pure disclosure shore (mesh/projectRealmGlamour): the charter carries
 * ONLY the realm's content-addressed name + bearing + whatever the founder CHOOSES
 * to advertise (`meta` — title / description / foundedAt; an empty meta founds a
 * name-only realm). The members-only substrate + roster NEVER enter the charter —
 * structurally, the shore reads only {realm, meta} (canon #the-veil-public-set).
 *
 * `foundedAt` rides `meta` so the founder stamps the founding MOMENT from its own
 * runtime clock (the ceremony stays a deterministic, clock-free function — a test
 * passes a fixed value, a live founding passes Date.now()). The returned charter stands
 * publish-ready: hand it to mesh/realmGlamourExporter to serve it through the
 * existing flow read-face. This founds the charter; SERVING it (mounting the
 * read-face) stays the caller's separate act.
 */
export async function foundCabalRealmWithGlamour(
  provider:     KeyhiveProvider,
  uri:          string,
  substrateUrl: string,
  meta:         RealmGlamourMeta = {},
  opts:         FoundCabalRealmOpts = {},
): Promise<FoundedCabalRealm> {
  const realm = await foundCabalRealm(provider, uri, substrateUrl, opts);
  // The shore reads ONLY {realm, meta}; no roster exists yet at founding, and
  // none could cross even if it did (#the-veil — projectRealmGlamour proof).
  const glamour = projectRealmGlamour({ realm, meta });
  return { realm, glamour };
}

/**
 * OPEN a dwelling — grant one party access to the realm's sentinel, which carries the SUBSTRATE half of dwelling.
 *
 * WHAT THIS DOES AND DOES NOT DO. It opens the door; it deposits no standing. Dwelling accrues by the acts a
 * party takes once inside (`nohopapa` — the settling that maintaining deposits), and this ceremony holds none
 * of that: no depth, no rank, no roster entry. A party who opens a dwelling and never acts has exactly the
 * standing they arrived with, which reads as the model behaving correctly rather than as a gap in this function.
 *
 * THE GATE STAYS INERT, deliberately. `cabalRealmJoinGate` bakes no legitimacy — a gate that computed it would
 * BECOME the captured object (`cabal-realm#the-unswept-corner`). Whatever conversion rite a realm runs before
 * opening a dwelling stays that realm's own and never reaches this layer (`the-thing-event#unmodelled`).
 *
 * NO CLOSING PAIR EXISTS, and that reads as the design. This module holds no party-level eviction: a realm
 * holds no container a party could be put out of, so no eviction reaches one. Dwelling ends when the
 * dwelling stops, and a
 * hostile hand shadows the RELATION (`edge-kapae`) rather than the party. Where captors must be left behind
 * wholesale, a fork excludes BY OMISSION — the survivors open dwellings in a fresh realm and no hand ever
 * opens the captors one (`fork-realm-ceremony`).
 *
 * The caller introduces the party as a known Keyhive agent (receiveContactCard) first — this ceremony assumes
 * an in-scope agent, mirroring the founding.
 */
export async function openDwelling(
  provider:            KeyhiveProvider,
  realm:               CabalRealm,
  dwellerIdentifierHex: string,
): Promise<void> {
  const gated = cabalRealmJoinGate(dwellerIdentifierHex);   // INERT shore — no legitimacy baked
  await provider.addSentinelMember(gated, realm.realmDocIdHex);
}

/**
 * CHECK which named candidates hold a dwelling — each verified against the sentinel, those holding access
 * returned. It answers "does this one hold" and NEVER "who holds", which marks the distinction the name carries.
 *
 * INVERSION OF CONTROL, and it rides in the signature. The caller supplies the candidates; this reads no
 * membership list because none exists to read. The provider exposes a per-agent access check alone, so a
 * dwelling reads as VERIFIED-ON-ASK, never enumerated — no roster to seize, no list to delete, and no count
 * that could be presented as total. A realm's dwellers ride as a closure evaluated on ask, never instantiated.
 */
export async function dwellersHolding(
  provider:          KeyhiveProvider,
  realm:             CabalRealm,
  candidateDwellerHexes: readonly string[],
): Promise<string[]> {
  const held: string[] = [];
  for (const hex of candidateDwellerHexes) {
    const v = await provider.verifySentinelMembership(hex, realm.realmDocIdHex);
    if (v.ok) held.push(hex);
  }
  return held;
}

/**
 * READ the realm's liveness from the residency temperature of its substrate — and report
 * `unread` where this vessel holds no reading at all.
 *
 * The absence travels rather than collapsing: a substrate this replica never synced says
 * nothing about whether the polity stands, so answering "dissolved" there would report the
 * vessel's own blindness as the realm's death. The caller receives the gap and decides.
 *
 * The COOLING CAUSE travels with the temperature for the same reason. A cold substrate that the
 * residency cap LRU-trimmed went cold on this vessel's memory budget, not on the realm's neglect,
 * and only an UNFED cooling carries a reading about the polity.
 */
export function cabalRealmLiveness(
  residency: BagStowage,
  realm:     CabalRealm,
): CabalRealmLiveness {
  return deriveCabalRealmLiveness(
    residency.tier(realm.substrateUrl),
    residency.cooledBy(realm.substrateUrl),
  );
}
