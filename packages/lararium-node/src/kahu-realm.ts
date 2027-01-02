/**
 * kahu-realm — where the live `lararium` document RESTS: beside the other house canon, as realm bags of the hearth's own realm, kept
 * by the Kahu cabal, and held by no vessel outside it.
 *
 * The ruling (`lar:///ha.ka.ba/lares/docs/stable-founding-road` #/rulings, one owner per registry): the Kahu realm holds
 * the live system documents; `bags/` projects on the Kahu's vessel alone; a vessel without a counted admission holds
 * no pointer and no layer, and reads the floor through the read-face.
 *
 *   · THE FOUNDING LANDS THE REALM (`landKahuRealm`). Beside the counted admission, the one-seat founding mints one
 *     document per system bag and registers each as a realm bag on the realm doc the charter names (the Nexus AID's
 *     deterministic doc), sealed by persona zero's per-Nexus key as the steward. A registration that already counts
 *     mints nothing new, so a founding run again registers no second document; one an earlier key of the steward's line
 *     sealed re-seals under the line's head (`standKahuRegistrations`).
 *   · A VESSEL STANDS ITS CANON AT BOOT (`standKahuCanon`). It names the documents only where the cabal's board
 *     carries a counted admission for the Kahu realm's group: the registrations come off the realm doc, folded and
 *     seal-verified, and a vessel with no charter, no admission, a removed group or no registration holds none. The
 *     keel mounts exactly what this returns; no catalog entry names a system bag any more.
 *
 * THE GROUP SEAM. The group is named by `kahuRealmGroup` and the steward's face by `kahuRealmHandleIndex`: persona zero
 * for now. The Kahu face's own group (road `P21`) swaps in at these two accessors alone; the registrations key on the Nexus AID, so no data
 * moves (`w26-floor-lane#/the-seam-owed-to-wave-c`).
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-slices
 */
import { interpretAsDocumentId, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import { LARARIUM_DOC_URI } from "@lararium/mesh/lar-uris";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { kahuCabalStanding, kahuCabalActsFromBoard } from "@lararium/mesh/kahu-cabal-admission";
import { kahuRealmGroup, houseCanonBagsSeated, houseCanonIsHousehold, houseCanonSlugsSeated, seatHouseCanon } from "@lararium/mesh/kahu-canon-reach";
import { canonicalJson } from "@lararium/mesh/crypto";
import {
  parseRealmBagRegistration,
  realmBagRegistrationCounts,
  realmBagRegistrationsFromDoc,
  realmDocUrl,
  signRealmBagRegistration,
  type RealmBagRegistration,
  type StewardSigner, landRealmBagRegistration,
} from "@lararium/mesh/realm-bag";
import { ed25519SignerFromSeed } from "@lararium/mesh/ed25519-door";
import { admittedKeyOf, followNexusKeyLine } from "@lararium/mesh/nexus-key-line";
import { foundingRoster, nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type ProtectedDocClass } from "@lararium/mesh/protected-doc-guard";
import { createHmac } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { projectionRoots } from "./bag-paths.js";
import { daemonBagsDir } from "./lares-config.js";
import { mintNexusLeaf } from "./nexus-leaf.js";
import { nexusKeyPublicOf, readNexusKeys } from "./face-key-custody.js";
import { CustodyLocked } from "./custody-holder.js";
import { keyLineAt } from "./nexus-carriage.js";
import { NexusCabalError, cabalCore } from "./commands/nexus-cabal.js";
import { faceKeyOf } from "./face-keeper.js";
import { foundingPlaceOf, readFaceIndexSync } from "./face-index.js";
import { larIdentityDir } from "./vessel-paths.js";
import { loadIdentityAnchors } from "./identity-anchors.js";
import { nexusCharterDocPath, readNexusDoc } from "./nexus-doc.js";

/**
 * The house canon the Kahu cabal keeps live: the ONE derived set (`houseCanonBagsSeated`, mesh kahu-canon-reach), read at
 * each call so the set a vessel seats at boot off its disk-sourced holdings is the set the realm lands and stands.
 */
export function kahuRealmBags(): readonly string[] { return houseCanonBagsSeated(); }

/**
 * WHETHER A CANON SOURCE STANDS IN A CHECKOUT of this repo (a household's canon): the `pnpm-workspace.yaml` the repo root carries
 * beside `bags/`. A household's canon follows its checkout (operator ruling 2026-11-28): the vessel cuts that checkout's canon into
 * the house floor at each boot and on each hint (floor-design §4), and no canon lands live from the disk.
 */
export const canonSourceStandsInCheckout = (canonBags: string): boolean => existsSync(join(dirname(resolve(canonBags)), "pnpm-workspace.yaml"));

/**
 * SEAT THE HOUSE CANON off this vessel's checkout: every holding whose source dir stands under the canon source the daemon
 * resolves (`projectionRoots(...).sourcedSlugs()`, the same reading the seed's `canonIsDisk` makes), the public board
 * excepted, and whether that source stands in a checkout (a household). A scratch house with no checkout seats the system canon
 * alone. Returns the seated slugs.
 */
export function seatHouseCanonFromCheckout(canonBags: string = daemonBagsDir()): string[] {
  const household = canonSourceStandsInCheckout(canonBags);
  seatHouseCanon(projectionRoots({ projectionRoot: canonBags, canonBags }).sourcedSlugs(), { household });
  return houseCanonSlugsSeated();
}

/** THE ONE ACCESSOR for the face whose per-Nexus key stewards the Kahu realm. Pairs with `kahuRealmGroup`; road `P21` swaps both. */
export function kahuRealmHandleIndex(): number { return 0; }

/**
 * The live documents a vessel holds, by bag; a field stays absent where this vessel holds none. `bags` names every house
 * canon document that stands (the system canon among them); `lararium` names the one the keel mounts by name.
 */
export interface KahuCanonDocs { readonly lararium?: AutomergeUrl; readonly bags?: Readonly<Record<string, AutomergeUrl>> }

/** The canon docs a standing map names: every bag, and the system canon by name. */
function canonDocsOf(standing: ReadonlyMap<string, { readonly docUrl: string }>): KahuCanonDocs {
  const bags: Record<string, AutomergeUrl> = {};
  for (const [bag, rec] of standing) bags[bag] = rec.docUrl as AutomergeUrl;
  const lararium = urlOf(standing, LARARIUM_DOC_URI);
  return { ...(lararium ? { lararium } : {}), ...(Object.keys(bags).length > 0 ? { bags } : {}) };
}

/**
 * THE FOUNDING MINTS A KAHU BAG'S DOCUMENT AT THE STEWARD'S OWN DERIVATION: a MAC under the steward's per-Nexus seed over
 * the Nexus and the bag seeds its id. No other hand can compute it before the registration publishes it, so no peer
 * pre-seeds the canon a founding adopts; one leaf mints one document per bag, so a founding retry under that leaf
 * re-registers the same document. Only the founding computes it: a reader stands what the steward sealed (the
 * registration and the kept copy), so a reader needs no steward secret beyond the seal it checks.
 */
export async function kahuBagDocUrl(nexus: string, bagUri: string): Promise<AutomergeUrl> {
  const leaf = await mintNexusLeaf(kahuRealmHandleIndex(), nexus);
  try { return kahuBagDocUrlFrom(leaf.seed, nexus, bagUri); } finally { leaf.seed.fill(0); }
}

/** The founding's derivation under one steward seed: the document a leaf mints (or minted) for a Kahu bag. */
function kahuBagDocUrlFrom(seed: Uint8Array, nexus: string, bagUri: string): AutomergeUrl {
  return privateDocUrl(`kahu-doc:${createHmac("sha256", seed).update(`kahu-doc|${nexus}|${bagUri}`).digest("hex")}`);
}

const urlOf = (docs: ReadonlyMap<string, { readonly docUrl: string }>, bag: string): AutomergeUrl | undefined =>
  docs.get(bag)?.docUrl as AutomergeUrl | undefined;

/**
 * THE KAHU STEWARD READS AS ITS KEY LINE (kahu.mem, the gate's shape: a gate stands a presenter under the HEAD of the
 * key's line alone, and reads a line that forks as denied). The steward is persona zero's per-Nexus key at the hearth's
 * Nexus; `lares persona reissue` hands it on by a hand-over both keys sign, so the canon counts an entry sealed by ANY key
 * of the line and re-seals it under the head. The head is the key this face holds that heads its own line, read over
 * the carriage board and the hearth's kept copy (`keyLineAt`): mid re-issue the entry holds the standing key and its
 * successor, and whichever the line names as head stewards. A held key whose line forks, or that the line handed on,
 * stewards nothing, so a forked line stands no canon. A face that holds no key at this Nexus mints its first (the
 * founding). A paper restore's successor rides the face-key roll (face-proof.mem #/causal-withdrawal), which no code
 * builds yet: its fresh key heads a line of its own, and until a roll names it the canon stands none.
 */
interface KahuStewardLine {
  readonly head: string;
  /** The line from the admitted key to the head; an entry sealed by any of them counts. */
  readonly keys: ReadonlySet<string>;
  /** The head's signer, read at the moment it seals and zero-filled after. */
  readonly signHead: () => Promise<StewardSigner & { readonly done: () => void }>;
}
async function kahuStewardLine(sealHome: string, nexus: string, board: LarDoc | undefined): Promise<KahuStewardLine | null> {
  let held = await readNexusKeys(kahuRealmHandleIndex(), nexus);
  if (held.length === 0) {
    const leaf = await mintNexusLeaf(kahuRealmHandleIndex(), nexus);
    held = [leaf.seed];
  }
  try {
    const carried = keyLineAt(sealHome, nexus, board);
    for (const seed of held) {
      const key = nexusKeyPublicOf(seed).toLowerCase();
      const admitted = admittedKeyOf({ nexus, key, carried });
      if (admitted === null) continue;
      const walk = followNexusKeyLine({ nexus, admitted, carried });
      if (!("head" in walk) || walk.head !== key) continue;
      const keys = new Set(walk.keys.map((k) => k.toLowerCase()));
      return {
        head: key, keys,
        signHead: async () => {
          const seeds = await readNexusKeys(kahuRealmHandleIndex(), nexus);
          const again = seeds.find((s) => nexusKeyPublicOf(s).toLowerCase() === key);
          for (const other of seeds) if (other !== again) other.fill(0);
          if (!again) throw new NexusCabalError("the Kahu steward's head key left this vessel while it sealed");
          return { signer: key, sign: ed25519SignerFromSeed(again), done: () => again.fill(0) };
        },
      };
    }
    return null;
  } finally { for (const seed of held) seed.fill(0); }
}

/** Where the hearth keeps each registration its steward sealed: `<sealHome>/nexus/kahu-realm/<nexus>/<slug>.json`. */
function keptRegistrationPath(sealHome: string, nexus: string, bagUri: string): string {
  return join(sealHome, "nexus", "kahu-realm", nexus, `${encodeURIComponent(bagUri)}.json`);
}
/**
 * Keep a registration the steward sealed, under the hearth's seal home. The write is a CLASSIFICATION SOURCE (road `P26`):
 * every live holder of the protected canon ids hears it and recounts at once (`noteKahuClassificationWrite`).
 */
export function keepKahuRegistration(sealHome: string, rec: RealmBagRegistration): void {
  const path = keptRegistrationPath(sealHome, rec.realmId, rec.bagUri);
  mkdirSync(join(path, ".."), { recursive: true });
  atomicWriteFileSync(path, JSON.stringify(rec, null, 2));
  noteKahuClassificationWrite();
}

/** The holders listening for a classification write in this process (`kahuProtectedHolder`). */
const CLASSIFICATION_WRITES = new Set<() => void>();
/**
 * A write to a source the Kahu canon's classification reads (a kept registration, a key re-issue's hand-over): every live
 * holder recounts. Called by the source's own writer, never by a reader.
 */
export function noteKahuClassificationWrite(): void {
  for (const fn of [...CLASSIFICATION_WRITES]) { try { fn(); } catch { /* a holder never breaks the writer */ } }
}
/** The hearth's kept registration for a bag, where it reads whole and verifies as a seal of the steward's line over this Nexus and bag; else none. */
async function keptRegistration(sealHome: string, nexus: string, bagUri: string, line: KahuStewardLine): Promise<RealmBagRegistration | null> {
  const path = keptRegistrationPath(sealHome, nexus, bagUri);
  if (!existsSync(path)) return null;
  let text: string;
  try { text = readFileSync(path, "utf8"); } catch { return null; }
  const rec = parseRealmBagRegistration(text);
  if (!rec || rec.realmId !== nexus || rec.bagUri !== bagUri) return null;
  if (rec.keptBy.length !== 1 || !line.keys.has(rec.keptBy[0]!.toLowerCase())) return null;
  return (await realmBagRegistrationCounts(rec, nexus)) ? rec : null;
}

/**
 * THE CANON WHILE THE STEWARD'S FACE RESTS LOCKED: the hearth's own kept copies name the documents, so a house worn by another face reads
 * the canon it read before. A copy stands where its seal counts at this Nexus and the line of the key that sealed it names one head. This
 * reading re-seals, restores and lands nothing; the steward's open face reads the registry again, and the wear to it compares the two.
 */
async function keptCanon(sealHome: string, nexus: string, board: LarDoc | undefined): Promise<KahuCanonDocs> {
  const carried = keyLineAt(sealHome, nexus, board), standing = new Map<string, RealmBagRegistration>();
  for (const bagUri of kahuRealmBags()) {
    let kept: RealmBagRegistration | null = null;
    try { kept = parseRealmBagRegistration(readFileSync(keptRegistrationPath(sealHome, nexus, bagUri), "utf8")); } catch { continue; }
    if (!kept || kept.realmId !== nexus || kept.bagUri !== bagUri || kept.keptBy.length !== 1) continue;
    if (!("head" in followNexusKeyLine({ nexus, admitted: kept.keptBy[0]!.toLowerCase(), carried }))) continue;
    if (await realmBagRegistrationCounts(kept, nexus)) standing.set(bagUri, kept);
  }
  return canonDocsOf(standing);
}

/** The registry's entries for each Kahu bag sealed by exactly one key of the hearth's Kahu steward's line and counted at this Nexus. */
async function stewardEntries(doc: LarDoc | undefined | null, nexus: string, line: KahuStewardLine): Promise<ReadonlyMap<string, readonly RealmBagRegistration[]>> {
  const entries = new Map<string, RealmBagRegistration[]>();
  for (const rec of realmBagRegistrationsFromDoc(doc)) {
    if (rec.keptBy.length !== 1 || !line.keys.has(rec.keptBy[0]!.toLowerCase())) continue;
    if (!kahuRealmBags().includes(rec.bagUri)) continue;
    if (!(await realmBagRegistrationCounts(rec, nexus))) continue;
    entries.set(rec.bagUri, [...(entries.get(rec.bagUri) ?? []), rec]);
  }
  return entries;
}

/**
 * THE KAHU CANON STANDS ON ONE STEWARD AND ITS SEAL. `foldRealmBags` verifies every self-named steward's seal
 * and never that the hand holds the hearth's canon, so the Kahu canon counts only registrations sealed by one key of the
 * hearth's Kahu steward's LINE (one owner per registry; kahu.mem: kept by that one name, whose line a re-issue moves), and
 * re-seals under the line's head any an earlier key sealed. The registration the hearth KEEPS
 * stands first where it verifies, and lands on the registry again where no entry there carries it; a bag the hearth keeps
 * none for stands on the steward's one counted document and is kept from then on, and the steward's seals over two
 * documents stand none (`equivocal`). A kept file stands only where it verifies. No reader recomputes the founding's
 * derivation: one leaf mints one document per bag, so the steward's seals name one document.
 */
async function standKahuRegistrations(
  realm: { doc(): LarDoc | undefined; change(fn: (d: LarDoc) => void): unknown }, sealHome: string, nexus: string, line: KahuStewardLine,
): Promise<{ readonly standing: ReadonlyMap<string, RealmBagRegistration>; readonly restored: readonly string[]; readonly equivocal: readonly string[] }> {
  const entries = await stewardEntries(realm.doc(), nexus, line);
  const standing = new Map<string, RealmBagRegistration>();
  const restored: string[] = [], equivocal: string[] = [];
  for (const bagUri of kahuRealmBags()) {
    const onRegistry = entries.get(bagUri) ?? [];
    let kept = await keptRegistration(sealHome, nexus, bagUri, line);
    if (!kept) {
      if (new Set(onRegistry.map((rec) => rec.docUrl)).size > 1) { equivocal.push(bagUri); continue; }
      if (onRegistry.length === 0) continue;
      kept = onRegistry[0]!;
      keepKahuRegistration(sealHome, kept);
    }
    // THE HEAD RE-SEALS. A registration an earlier key of the line sealed re-seals under the head, over the same document:
    // kept before it publishes, and the predecessor's entry retires in the same change, so the registry names the head alone.
    const sealedBy = kept.keptBy[0]!.toLowerCase();
    if (sealedBy !== line.head) {
      const head = await line.signHead();
      try {
        const { realmId, docUrl, readTier, charters, expiry } = kept;
        const resealed = await signRealmBagRegistration({ realmId, bagUri, docUrl, readTier, ...(charters ? { charters } : {}), ...(expiry !== undefined ? { expiry } : {}) }, [head]);
        if (!(await realmBagRegistrationCounts(resealed, nexus))) throw new NexusCabalError(`the Kahu steward's head could not re-seal ${bagUri}: its seal does not verify`);
        keepKahuRegistration(sealHome, resealed);
        await landRealmBagRegistration(realm, resealed, line.head, true, sealedBy);
        kept = resealed;
        restored.push(bagUri);
      } finally { head.done(); }
      standing.set(bagUri, kept);
      continue;
    }
    standing.set(bagUri, kept);
    const bytes = canonicalJson(kept);
    if (!onRegistry.some((rec) => canonicalJson(rec) === bytes)) {
      await landRealmBagRegistration(realm, kept!, line.head, true);
      restored.push(bagUri);
    }
  }
  return { standing, restored, equivocal };
}

/**
 * Land the Kahu realm at the founding: one live document per system bag (derived, `kahuBagDocUrl`), registered on the hearth's realm doc under
 * persona zero's per-Nexus key. Idempotent. Refuses (`NexusCabalError`) where this vessel holds no seated charter.
 */
export async function landKahuRealm(opts: {
  readonly repo: Repo; readonly sealHome: string;
  /** The steward's signer at the Nexus; absent, persona zero's per-Nexus key (minted where none stands). */
  readonly steward?: (nexusAid: string) => Promise<StewardSigner>;
}): Promise<{ readonly nexus: string; readonly docs: Required<KahuCanonDocs>; readonly registered: readonly string[] }> {
  const core = await cabalCore(opts.repo, opts.sealHome, undefined);
  const realm = await materializeSharedLarDoc(opts.repo, realmDocUrl(core.nexus), "realm");
  const line = await kahuStewardLine(opts.sealHome, core.nexus, core.handle.doc());
  if (line === null) throw new NexusCabalError("the Kahu steward's key line at this Nexus forks, or this face's key handed its standing on: no canon stands under a line that forks");
  const { standing, restored, equivocal } = await standKahuRegistrations(realm, opts.sealHome, core.nexus, line);
  // AN EQUIVOCAL REGISTRY IS NO ABSENCE: the steward's own seals naming two documents for a bag, with no kept copy to
  // pin one, refuse the founding rather than mint a replacement canon over them.
  if (equivocal.length > 0) {
    throw new NexusCabalError(`the Kahu realm's registry holds the steward's seals over two documents for ${equivocal.join(", ")}, and this hearth keeps no registration to pin one; restore the kept registration (<sealHome>/nexus/kahu-realm/) before founding again`);
  }
  const registered: string[] = [...restored, ...await landUnstood({ repo: opts.repo, sealHome: opts.sealHome, nexus: core.nexus, realm, standing, line, ...(opts.steward ? { steward: opts.steward } : {}) })];
  const { standing: landed } = await standKahuRegistrations(realm, opts.sealHome, core.nexus, line);
  const docs = canonDocsOf(landed);
  if (!docs.lararium || kahuRealmBags().some((bag) => !landed.has(bag))) throw new NexusCabalError("the Kahu realm's registrations did not fold to standing");
  return { nexus: core.nexus, docs: { lararium: docs.lararium, bags: docs.bags ?? {} }, registered };
}

/**
 * Mint and register, at the CONTRACT tier, every house canon bag the realm does not yet stand: one document per bag at the
 * steward's own derivation (`kahuBagDocUrl`), kept before it publishes. The founding calls it, and so does the steward's
 * boot (`standKahuCanon`), so a house canon bag the checkout gained since the founding lands in the realm on the steward's
 * next boot, never as a catalog entry. Returns the bags it registered.
 */
async function landUnstood(opts: {
  readonly repo: Repo; readonly sealHome: string; readonly nexus: string;
  readonly realm: { change(fn: (d: LarDoc) => void): unknown };
  readonly standing: ReadonlyMap<string, RealmBagRegistration>; readonly line: KahuStewardLine;
  readonly steward?: (nexusAid: string) => Promise<StewardSigner>; readonly skip?: readonly string[];
}): Promise<string[]> {
  const registered: string[] = [];
  let signer: StewardSigner | null = null;
  try {
    for (const bagUri of kahuRealmBags()) {
      if (opts.standing.has(bagUri) || opts.skip?.includes(bagUri)) continue;
      signer ??= opts.steward ? await opts.steward(opts.nexus) : await opts.line.signHead();
      const doc = await materializeSharedLarDoc(opts.repo, await kahuBagDocUrl(opts.nexus, bagUri), bagUri);
      const rec = await signRealmBagRegistration({ realmId: opts.nexus, bagUri, docUrl: doc.url, readTier: "contract" }, [signer]);
      if (!(await realmBagRegistrationCounts(rec, opts.nexus))) throw new NexusCabalError(`the Kahu realm's registration of ${bagUri} counts nothing: the steward's seal does not verify`);
      // KEPT BEFORE IT IS PUBLISHED: no registry entry of the steward's ever stands without the hearth's own copy.
      keepKahuRegistration(opts.sealHome, rec);
      const by = signer.signer;
      await landRealmBagRegistration(opts.realm, rec, by, true);
      registered.push(bagUri);
    }
  } finally { if (signer && "done" in signer) (signer as { done: () => void }).done(); }
  return registered;
}

/**
 * The live system documents THIS vessel holds, read at boot: only where the cabal's board carries a counted admission
 * for the group of a face this vessel carries, and the realm doc carries a standing registration for the bag. Everything else reads
 * none, and the keel then mounts no layer for it. `personaGroupId` names the face that answers the outside, or null where none does:
 * a house opens with nobody worn, and every face it carries counts alike. A place that carries no face stands none.
 *
 * A HOUSEHOLD STANDS ITS CANON FOR EVERY FACE IT WEARS (operator ruling 2026-11-28, disk as replica, fork 5: a household's own
 * recipes read live canon), and every face a vessel carries stands as one operator's hat. So any carried face the cabal admitted
 * opens both the reading and the steward's act (landing a bag the set gained), and a wear moves no canon. The steward's own key
 * still seals each landing: while that face stands locked, the kept registrations answer and nothing lands. `carried` names those
 * faces' groups off the vessel's own boot book, which reads whether a face stands lit or locked. ANOTHER PERSON'S VESSEL carries no admitted face, so it
 * names none: the hearth withholds those documents from it, and a layer over one would wait on bytes that never come.
 */
export async function standKahuCanon(opts: {
  readonly repo: Repo; readonly sealHome: string; readonly vesselKey: string; readonly personaGroupId: string | null;
  /** The groups of every face this vessel carries; absent, `personaGroupId` answers alone. */
  readonly carried?: readonly string[];
}): Promise<KahuCanonDocs> {
  const faces = [opts.personaGroupId, ...opts.carried ?? []].flatMap((face) => { try { return face === null ? [] : [kahuRealmGroup(face)]; } catch { return []; } });
  if (faces.length === 0) return {};
  let core: Awaited<ReturnType<typeof cabalCore>>;
  // Nobody worn lends no key, and the vessel's own then answers.
  try { core = await cabalCore(opts.repo, opts.sealHome, undefined, opts.vesselKey || undefined); }
  catch (err) { if (err instanceof NexusCabalError) return {}; throw err; }
  const acts = kahuCabalActsFromBoard(core.handle.doc());
  const admitted = faces.some((face) => kahuCabalStanding(acts, face, core.roster, core.nexus).standing === "admitted");
  if (!admitted && !houseCanonIsHousehold()) return {};
  const realm = await materializeSharedLarDoc(opts.repo, realmDocUrl(core.nexus), "realm");
  let line: KahuStewardLine | null;
  try { line = await kahuStewardLine(opts.sealHome, core.nexus, core.handle.doc()); }
  catch (locked) { if (locked instanceof CustodyLocked) return await keptCanon(opts.sealHome, core.nexus, core.handle.doc()); throw locked; }
  if (line === null) return {};
  const first = await standKahuRegistrations(realm, opts.sealHome, core.nexus, line);
  if (first.restored.length > 0) console.log(`[kahu-realm] the steward restored its own registration of ${first.restored.join(", ")} on the realm doc`);
  // THE STEWARD LANDS WHAT THE SET GAINED: a house canon bag the checkout carries that the founding never saw mints and
  // registers here, at contract. Only a bag with NO trace lands: never the system canon (the founding's own), never a bag the
  // hearth keeps a registration file for (a file that fails to verify stands none, never re-minted over), never an
  // equivocal one.
  const skip = kahuRealmBags().filter((bag) => bag === LARARIUM_DOC_URI || first.equivocal.includes(bag) || existsSync(keptRegistrationPath(opts.sealHome, core.nexus, bag)));
  const gained = admitted && kahuRealmBags().some((bag) => !first.standing.has(bag) && !skip.includes(bag))
    ? await landUnstood({ repo: opts.repo, sealHome: opts.sealHome, nexus: core.nexus, realm, standing: first.standing, line, skip })
    : [];
  if (gained.length > 0) console.log(`[kahu-realm] the steward landed house canon ${gained.join(", ")} in the realm at contract`);
  const standing = gained.length > 0 ? (await standKahuRegistrations(realm, opts.sealHome, core.nexus, line)).standing : first.standing;
  return canonDocsOf(standing);
}

/**
 * THE CANON DOCUMENTS A HEARTH NAMES TO A JOINEE — `lararium` and its fellows by bag title, as the Kahu realm's registry
 * stands them for the face this hearth wears: the one read the keel mounts them by (`standKahuCanon`). A catalog never
 * names them (the realm registry owns the system bags; one owner per registry), so a list read off catalog titles named
 * nothing on every hearth and every joined leaf read "the admit names no hearth canon" (walk R4). They ride the
 * fleet-join answer's signed carriage, so the joinee's gate widens by exactly these documents. `stand` is a named seam
 * for a measure; the keel's own reader rides by default.
 */
export async function admitCanonDocs(
  repo: Repo, sealHome: string, personaGroupId: string | null,
  stand: (opts: { readonly repo: Repo; readonly sealHome: string; readonly vesselKey: string; readonly personaGroupId: string | null }) => Promise<KahuCanonDocs> = standKahuCanon,
): Promise<Readonly<Record<string, string>>> {
  if (personaGroupId === null) return {};
  const vesselKey = await faceKeyOf(personaGroupId).catch(() => null);
  if (vesselKey === null) return {};
  const docs = await stand({ repo, sealHome, vesselKey, personaGroupId });
  return { ...(docs.bags ?? {}), ...(docs.lararium ? { [LARARIUM_DOC_URI]: docs.lararium } : {}) };
}

/** The face this hearth wears under sealed custody: the founding face's anchors' group (the composer's own reading); a locked or faceless place names none. */
export async function hearthCustodyGroup(): Promise<string | null> {
  return faceCustodyGroup(foundingPlaceOf(readFaceIndexSync(larIdentityDir())));
}

/**
 * The group of ONE face this hearth holds, by its index: the group an admit that seats a device of THAT face reads the
 * realm's canon for (`admitCanonDocs`). The hearth's wire hands house canon to a session of a face the Kahu cabal admitted
 * and to no other, so an admit names canon by the face it seats, never by the founding face. A face the hearth holds no
 * anchors for names none.
 */
export async function faceCustodyGroup(face: number): Promise<string | null> {
  return (await loadIdentityAnchors(face).catch(() => null))?.personaGroupId ?? null;
}


/** The document ids of the live system documents this vessel holds: the Kahu canon a realm gate closes (road `P26`). */
export function kahuCanonDocIds(canon: KahuCanonDocs): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const url of [canon.lararium, ...Object.values(canon.bags ?? {})]) {
    if (!url) continue;
    try { ids.add(String(interpretAsDocumentId(url))); } catch { /* a malformed url names nothing */ }
  }
  return ids;
}

/**
 * KAHU REACH AT THE WIRE (road `P26`): a peer holds it at this hearth exactly where its session wears the custody face,
 * proven same-operator by this gate's grant ring, that face's own proof has passed, and the face's group stands ADMITTED
 * to the Kahu cabal as the board reads NOW (`watchKahuStanding`). A counted removal closes the wire at the board's next
 * change, never at the next boot (kahu.mem #/cabal-admission: a removal closes the access path for every reader that
 * consults it). The sentinel half of the predicate reads in the daemon island, whose write doors consult it; this wire
 * reads the admission, the act that closes access.
 *
 * Every other peer reads none, fail closed: a contracted member, a sibling, a place's seat, a session of another
 * face. A hand of ANOTHER admitted group stays open: across operators no wire proof binds a peer to a PersonaGroup
 * (the root map stays empty at the seat), and the sentinel half of the predicate reads in the daemon island, so such a
 * hand reaches the canon through the write doors of its own vessel's cabal, never this wire, until both stand.
 */
export function kahuHandAtWire(input: {
  readonly session: { readonly class: string; readonly face: { readonly personaGroup: string } | null } | undefined;
  readonly custodyGroup: string | null; readonly faceProven: boolean; readonly canon: KahuCanonDocs;
  /** The custody group's Kahu admission as the board reads NOW (`watchKahuStanding`), never the boot's snapshot. */
  readonly kahuStanding: boolean;
}): boolean {
  // A household's worn face reads its own canon whatever the cabal's standing: every face stands the one operator's hat (fork 5).
  if ((!input.kahuStanding && !houseCanonIsHousehold()) || !input.faceProven || input.custodyGroup === null) return false;
  if (!input.canon.lararium && Object.keys(input.canon.bags ?? {}).length === 0) return false;
  const session = input.session;
  if (!session || session.class !== "same-operator" || !session.face) return false;
  return session.face.personaGroup.toLowerCase() === input.custodyGroup.toLowerCase();
}


/**
 * THE KAHU STANDING, LIVE (road `P26`): whether the custody group stands admitted to the Kahu cabal, read off the carriage
 * board as of its last sync and re-read on every board change, and on `refresh` (a charter import or roll moves the roster
 * the acts count under). `onChange` hears each flip, so the composer re-asks its cached share verdicts. A vessel with no
 * face, no seated charter or no readable group reads not admitted and never changes.
 */
export async function watchKahuStanding(opts: {
  readonly repo: Repo; readonly sealHome: string; readonly vesselKey: string; readonly personaGroupId: string | null;
  /** The Nexus whose board to read: a carried home's AID; the primary home where none is named. */
  readonly aid?: string;
  readonly onChange?: (held: boolean) => void;
  /** Hears EVERY board change, flip or none: the board carries key hand-overs the canon's classification reads. */
  readonly onBoardChange?: () => void;
}): Promise<{ held(): boolean; refresh(): void; close(): void; readonly nexus: string | null }> {
  const inert = { held: () => false, refresh: () => {}, close: () => {}, nexus: null };
  if (opts.personaGroupId === null) return inert;
  let group: string;
  try { group = kahuRealmGroup(opts.personaGroupId); } catch { return inert; }
  let core: Awaited<ReturnType<typeof cabalCore>>;
  try { core = await cabalCore(opts.repo, opts.sealHome, opts.aid, opts.vesselKey); }
  catch (err) { if (err instanceof NexusCabalError) return inert; throw err; }
  const read = (): boolean => {
    try {
      const roster = foundingRoster(readNexusDoc(core.home));
      return kahuCabalStanding(kahuCabalActsFromBoard(core.handle.doc()), group, roster, core.nexus).standing === "admitted";
    } catch { return false; }
  };
  let held = read();
  let closed = false;
  const refresh = (): void => {
    if (closed) return;
    const now = read();
    if (now === held) return;
    held = now;
    try { opts.onChange?.(held); } catch { /* a listener never breaks the reading */ }
  };
  const onBoard = (): void => {
    refresh();
    if (!closed) { try { opts.onBoardChange?.(); } catch { /* a listener never breaks the reading */ } }
  };
  core.handle.on("change", onBoard);
  return { held: () => held, refresh, close: () => { closed = true; core.handle.off("change", onBoard); }, nexus: core.nexus };
}

/** One live Kahu standing watch (`watchKahuStanding`). */
export interface KahuStandingWatch { held(): boolean; refresh(): void; close(): void; readonly nexus: string | null }

/**
 * EVERY HOME'S KAHU STANDING, IN ONE BOOK (road `P26`; Sol's transport read, BLOCKER 4): the primary home's watch and one per
 * carried home. A document reads its own home's watch (`heldAt`; null names the primary, where the keel's canon stands); an
 * unwatched home reads not admitted. A charter roll re-reads EVERY watch (`refreshAll`), so a carried home's admission a
 * roll closed never waits on that home's next board change.
 */
export function kahuStandingBook(): {
  readonly primary: KahuStandingWatch | null;
  setPrimary(watch: KahuStandingWatch): void;
  hasCarried(nexus: string): boolean;
  addCarried(nexus: string, watch: KahuStandingWatch): void;
  heldAt(nexus: string | null): boolean;
  refreshAll(): void;
  close(): void;
} {
  let primary: KahuStandingWatch | null = null;
  const carried = new Map<string, KahuStandingWatch>();
  return {
    get primary() { return primary; },
    setPrimary(watch) { primary = watch; },
    hasCarried: (nexus) => carried.has(nexus),
    addCarried(nexus, watch) { if (carried.has(nexus)) { watch.close(); return; } carried.set(nexus, watch); },
    heldAt(nexus) {
      if (nexus === null || (primary !== null && nexus === primary.nexus)) return primary?.held() === true;
      return carried.get(nexus)?.held() === true;
    },
    refreshAll() {
      try { primary?.refresh(); } catch { /* one watch never stops the rest */ }
      for (const watch of carried.values()) { try { watch.refresh(); } catch { /* one watch never stops the rest */ } }
    },
    close() { for (const watch of carried.values()) watch.close(); carried.clear(); primary?.close(); primary = null; },
  };
}

/**
 * THE KAHU CANON'S IDS, DURABLY, OVER EVERY HOME (road `P26`; controller design rulings 2026-10-31): every document id this
 * vessel would hold as a live `lararium` document at ANY Nexus it holds a charter for, read without consulting
 * standing, titles, catalog entries or a registration's presence, so a document keeps its class after a removal, across a
 * reboot, under any other name, and at a carried home as at the primary one. The set joins:
 *   (1) every document a kept registration names under the primary home and under every carried home
 *       (`<home>/nexus/kahu-realm/<nexus>/`, plain on disk, read whatever the charter beside it reads);
 *   (2) the founding's derivation (`kahuBagDocUrl`) under every key persona zero holds at each such Nexus (the standing key
 *       and, mid re-issue, its successor);
 *   (3) the canon the keel stood, where given.
 * A home or a key the vessel cannot read contributes what it can and logs; the ids already read still stand, so a missing
 * input never reads as "no canon" for what was read.
 */
export async function kahuProtectedDocIds(opts: { readonly sealHome: string; readonly canon?: KahuCanonDocs }): Promise<ReadonlySet<string>> {
  return new Set((await kahuProtectedDocHomes(opts)).keys());
}

/**
 * The same ids, each with the HOME NEXUS it was classed under (road `P26`; Sol's lanes read, SHOULD 3): a kept registration's
 * Nexus, the Nexus a derivation ran at, or null for the canon the keel stood at the primary home. The guard decides each
 * document on its own home's live standing, never the primary's alone.
 */
export async function kahuProtectedDocHomes(opts: { readonly sealHome: string; readonly canon?: KahuCanonDocs }): Promise<ReadonlyMap<string, string | null>> {
  return (await readKahuProtected(opts)).homes;
}

/** An absent path reads as nothing standing; every other error is a failure to read. */
const absent = (err: unknown): boolean => (err as { code?: unknown } | null)?.code === "ENOENT";

/**
 * The protected ids with their homes, AND every read failure met on the way (controller re-ruling 2026-10-31, after Sol's
 * re-read): a directory, a kept registration, a key or a charter that would not read is named here, so the holder can mark
 * its classification INCOMPLETE rather than take a partial count as truth. An absent path is no failure.
 */
async function readKahuProtected(opts: { readonly sealHome: string; readonly canon?: KahuCanonDocs }): Promise<{ readonly homes: ReadonlyMap<string, string | null>; readonly failures: readonly string[]; readonly locked: number }> {
  const failures: string[] = [];
  // How many of the failures a LOCKED VAULT caused (a key read that waits on the unlock): the count stays incomplete either
  // way, and the holder words a count that only the lock holds back as locked, never as torn.
  let locked = 0;
  const ids = new Map<string, string | null>(opts.canon ? [...kahuCanonDocIds(opts.canon)].map((id) => [id, null] as const) : []);
  const add = (url: string, nexus: string, where: string): void => {
    try { const id = String(interpretAsDocumentId(url as AutomergeUrl)); if (!ids.has(id) || ids.get(id) === null) ids.set(id, nexus); }
    catch { failures.push(`${where} names no document`); }
  };
  const homes: string[] = [opts.sealHome];
  try { for (const name of readdirSync(join(opts.sealHome, "carried")).sort()) homes.push(join(opts.sealHome, "carried", name)); }
  catch (err) { if (!absent(err)) failures.push(`the carried homes would not list: ${String(err)}`); }
  const nexuses = new Set<string>();
  for (const home of homes) {
    try {
      // A charter that STANDS and cannot be read reads TORN, never as none (dreamnet-architecture #/the-three-state-gradient).
      const doc = readNexusDoc(home);
      if (doc === null && existsSync(nexusCharterDocPath(home))) failures.push(`the charter at ${home} stands and reads as no charter`);
      const aid = nexusAidOf(doc); if (aid) nexuses.add(aid);
    }
    catch (err) { failures.push(`the charter at ${home} would not read: ${String(err)}`); }
    const keptRoot = join(home, "nexus", "kahu-realm");
    let dirs: string[] = [];
    try { dirs = readdirSync(keptRoot); } catch (err) { if (!absent(err)) failures.push(`${keptRoot} would not list: ${String(err)}`); }
    for (const nexus of dirs) {
      let files: string[] = [];
      try { files = readdirSync(join(keptRoot, nexus)).filter((f) => f.endsWith(".json")); }
      catch (err) { failures.push(`the kept registrations at ${join(keptRoot, nexus)} would not list: ${String(err)}`); }
      for (const file of files) {
        const at = join(keptRoot, nexus, file);
        let rec: RealmBagRegistration | null = null;
        try { rec = parseRealmBagRegistration(readFileSync(at, "utf8")); } catch (err) { failures.push(`${at} would not read: ${String(err)}`); continue; }
        if (rec === null) { failures.push(`${at} reads as no registration`); continue; }
        // EVERY KEPT REGISTRATION classes its document: a bag that left the house canon since keeps its class (no removal
        // ever declassifies a canon document).
        add(rec.docUrl, nexus, at);
      }
    }
  }
  for (const nexus of nexuses) {
    let seeds: Uint8Array[] = [];
    try { seeds = await readNexusKeys(kahuRealmHandleIndex(), nexus); }
    catch (err) { failures.push(`persona zero's keys at ${nexus.slice(0, 18)}… would not read: ${String(err)}`); if (err instanceof CustodyLocked) locked++; seeds = []; }
    try {
      for (const seed of seeds) for (const bagUri of kahuRealmBags()) add(kahuBagDocUrlFrom(seed, nexus, bagUri), nexus, `the derivation at ${nexus.slice(0, 18)}…`);
    } finally { for (const seed of seeds) seed.fill(0); }
  }
  return { homes: ids, failures, locked };
}

/** What the protected readings read off the Kahu canon holder (`kahuProtectedHolder`). */
export interface KahuProtectedReadings {
  ids(): ReadonlyMap<string, "kahu-canon">;
  settled(): Promise<void>;
  pending(): boolean;
  incomplete(): boolean;
}

/**
 * THE PROTECTED READINGS the one share guard takes (`protectedDocGuard`): the vessel's private documents, then the Kahu canon
 * over them, one id map rebuilt only when either moves. The holder stands late (the composer stands it in `systemCanon`), so
 * it is read through a cell: while the cell reads null the holder has NOT STOOD, and the readings read INCOMPLETE, so the guard
 * withholds every document from every wire peer (T22, test-recut-road: an input that has not stood withholds; defence in
 * depth, since the build order keeps a peer out of that window today). A torn vessel-private book reads incomplete too.
 */
export function protectedDocsOver(
  holder: () => KahuProtectedReadings | null,
  vesselPrivate: { ids(): ReadonlySet<string>; torn(): boolean },
  /** Every wiki's realm working layer the vessel ledger names (cabal-realm#/the-working-layer), by document id → realm id. The map
   *  answers a new object only when the ledger moved, so the memo holds across asks. */
  workingLayers?: () => ReadonlyMap<string, string>,
): { ids(): ReadonlyMap<string, ProtectedDocClass>; settled(): Promise<void>; pending(): boolean; incomplete(): boolean } {
  const none: ReadonlyMap<string, "kahu-canon"> = new Map();
  const noBench: ReadonlyMap<string, string> = new Map();
  let memo: { kahu: ReadonlyMap<string, ProtectedDocClass>; priv: ReadonlySet<string>; size: number; bench: ReadonlyMap<string, string>; map: ReadonlyMap<string, ProtectedDocClass> } | null = null;
  return {
    ids: () => {
      const kahu = holder()?.ids() ?? none;
      const priv = vesselPrivate.ids();
      const bench = workingLayers?.() ?? noBench;
      if (memo && memo.kahu === kahu && memo.priv === priv && memo.size === priv.size && memo.bench === bench) return memo.map;
      const map = new Map<string, ProtectedDocClass>();
      for (const id of bench.keys()) map.set(id, "realm-working-layer");
      for (const id of priv) map.set(id, "vessel-private");
      for (const [id, cls] of kahu) map.set(id, cls);
      memo = { kahu, priv, size: priv.size, bench, map };
      return map;
    },
    settled: () => holder()?.settled() ?? Promise.resolve(),
    pending: () => holder()?.pending() === true,
    incomplete: () => { const h = holder(); return h === null || h.incomplete() || vesselPrivate.torn(); },
  };
}

/**
 * THE PROTECTED CANON IDS, HELD LIVE (road `P26`): the map the one guard reads, recounted at every classification source's
 * write (`noteKahuClassificationWrite`: a kept registration, a key re-issue), on `recount` (the composer's boot, board
 * changes and charter path), one recount at a time over the disk as it reads when its turn comes. `onChange` hears a map
 * that moved, so the composer re-asks its cached share verdicts. Until the first recount lands the map reads empty; the
 * composer recounts before any wire peer can stand.
 */
export function kahuProtectedHolder(opts: {
  readonly sealHome: string; readonly canon: () => KahuCanonDocs; readonly onChange?: () => void;
}): {
  ids(): ReadonlyMap<string, "kahu-canon">; homeOf(id: string): string | null; homes(): ReadonlySet<string>; recount(): Promise<void>;
  settled(): Promise<void>; pending(): boolean; incomplete(): boolean; close(): void;
} {
  let map: ReadonlyMap<string, "kahu-canon"> = new Map();
  let homes: ReadonlyMap<string, string | null> = new Map();
  let tail: Promise<void> = Promise.resolve();
  // RECOUNT GENERATIONS (Sol's transport read, BLOCKER 3): every recount takes the next number when it QUEUES, and `done`
  // names the last one that finished. `pending()` reads whether any queued recount stands unfinished NOW; the guard waits
  // until none does and classes in that same turn, so a write queued after an ask began still classes that ask.
  let queued = 0;
  let done = 0;
  // INCOMPLETE (controller re-ruling 2026-10-31): the last recount met a read failure. The guard then withholds every document
  // from every wire peer; only a fully successful recount clears it. A partial count never replaces the map.
  let incomplete = false;
  let said = false;
  let closed = false;
  const once = async (): Promise<void> => {
    if (closed) return;
    let read: Awaited<ReturnType<typeof readKahuProtected>>;
    try { read = await readKahuProtected({ sealHome: opts.sealHome, canon: opts.canon() }); }
    catch (err) { read = { homes: new Map(), failures: [`the recount threw: ${String(err)}`], locked: 0 }; }
    if (read.failures.length > 0) {
      const was = incomplete;
      incomplete = true;
      if (!said) {
        said = true;
        // A LOCKED VAULT IS NO TORN COUNT. Where every failure waits on the unlock (an ordinary locked boot), the line says
        // so plainly; any other failure raises the alarm. The ward reads the same either way: nothing crosses uncounted.
        if (read.locked === read.failures.length) console.log(`[kahu-realm] the protected canon stands LOCKED, UNCOUNTED (${read.locked} key read(s) wait on the vault: ${read.failures.slice(0, 3).join("; ")}): every document stays withheld from every wire peer until the unlock's recount reads whole`);
        else console.error(`[kahu-realm] ⚠ THE PROTECTED CANON COUNT IS INCOMPLETE (${read.failures.length} read failure(s): ${read.failures.slice(0, 3).join("; ")}): every document is withheld from every wire peer until a recount reads whole; the next classification write or board change retries it`);
      }
      if (!was) { try { opts.onChange?.(); } catch { /* a listener never breaks the count */ } }
      return;
    }
    const recovered = incomplete;
    incomplete = false;
    if (recovered) { said = false; console.warn("[kahu-realm] the protected canon count reads whole again: the wire's verdicts re-read"); }
    const next = new Map([...read.homes.keys()].map((id) => [id, "kahu-canon" as const]));
    const moved = recovered || next.size !== map.size || [...next.keys()].some((id) => !map.has(id) || homes.get(id) !== read.homes.get(id));
    map = next;
    homes = read.homes;
    if (moved) { try { opts.onChange?.(); } catch { /* a listener never breaks the count */ } }
  };
  // COALESCED (P26 held entry, lane `ralias`): a recount asked while another waits UNSTARTED joins it, since that count reads the
  // disk only when its turn comes and so sees both writes. A burst of any size queues at most one count behind the running one.
  let waiting: { gen: number; turn: Promise<void> } | null = null;
  const recount = (): Promise<void> => {
    if (waiting) { waiting.gen = ++queued; return waiting.turn; }
    const slot: { gen: number; turn: Promise<void> } = { gen: ++queued, turn: Promise.resolve() };
    slot.turn = tail.then(() => { if (waiting === slot) waiting = null; return once(); });
    waiting = slot;
    tail = slot.turn.catch((err: unknown) => { console.warn(`[kahu-realm] the protected canon ids would not recount: ${String(err)}`); })
      .then(() => { done = slot.gen; });
    return slot.turn;
  };
  // ONE ROUND: waits for the count queued now. The guard asks `pending()` after and bounds how many rounds it waits.
  const settled = async (): Promise<void> => { await tail; };
  const onWrite = (): void => { void recount().catch(() => {}); };
  CLASSIFICATION_WRITES.add(onWrite);
  return {
    ids: () => map,
    homeOf: (id) => homes.get(id) ?? null,
    homes: () => new Set([...homes.values()].filter((n): n is string => n !== null)),
    recount, settled, pending: () => done < queued, incomplete: () => incomplete,
    close: () => { closed = true; CLASSIFICATION_WRITES.delete(onWrite); },
  };
}
