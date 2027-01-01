/**
 * face-restore-read: what a restore decides before it moves anything, for a terminal and a browser alike.
 *
 * It opens the sealed body, asks whether the body's own parts agree, whether the card beside it grew the same face, and whether the
 * newest key history in reach still answers to the root the body carries. Every answer comes from bytes handed in: this module opens no
 * store and writes none, so a shore brings its own board and its own records.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/custody#/the-restore
 */
import { ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { hexToBytes } from "@lararium/mesh/crypto";
import { openFaceBundleBody, readFaceBundleBody, type FaceBundleBody } from "@lararium/mesh/face-bundle";
import { RECOVERY_CONTACT_ENROLMENT_KIND, foldPersonaContests, mintPersonaInception, recoverySetCommitment, verifyPersonaKelFull, type PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { sealKeySetHash } from "@lararium/mesh/wax-stamp";

/** The names a restore refuses under (custody#/the-restore). `bundle-malformed` and `no-slot-opens` belong to the command, which opens the file. */
export const RESTORE_REFUSALS = [
  "bundle-refused", "bundle-inconsistent", "root-superseded", "face-already-held", "restore-pending", "place-unfounded",
  "founding-face-unlit", "no-hearth", "index-held", "roster-names-another-key", "orphan-names-another-key", "record-conflict",
  "recovery-contact-key-serves-another-face", "hearth-stands", "no-address-secret", "card-absent", "card-another-face",
] as const;
export type RestoreRefusal = (typeof RESTORE_REFUSALS)[number];

/** A restore that refuses. Every refusal lands before the commit record, so before any record moves. */
export class RestoreRefused extends Error {
  override readonly name = "RestoreRefused";
  constructor(readonly reason: RestoreRefusal, message: string) { super(message); }
}

/** What one card gives a restore: the recovery key's public half, the circle key's seed for this face, and the mark its custody slot wears. */
export interface RestoreCard { readonly recovery: string; readonly circle: Uint8Array; readonly mark?: string }

/** The head a restore read: its sequence, and whether the vessel's own board held it or the backup alone did. */
export interface CheckedHead { readonly seq: number; readonly from: "board" | "bundle" }

const bare = (did: string): string => did.trim().toLowerCase().replace(/^0x/, "");
const refuse = (reason: RestoreRefusal, message: string): never => { throw new RestoreRefused(reason, message); };

/** Open and read a bundle's body, or refuse: `bundle-refused` where the tag fails, `bundle-inconsistent` where the bytes read as no body. */
export function openRestoreBody(sealedBody: Uint8Array, bundleKey: Uint8Array): FaceBundleBody {
  const plain = openFaceBundleBody(sealedBody, bundleKey);
  if (plain === null) return refuse("bundle-refused", "the bundle's body failed its tag: altered bytes, or another bundle's key. The restore read nothing and moved nothing.");
  try {
    return readFaceBundleBody(plain) ?? refuse("bundle-inconsistent", "the bundle's body opened and reads as no bundle body. Nothing moved.");
  } finally { plain.fill(0); }
}

/**
 * THE BODY AGREES WITH ITSELF: the root's public key derives from its seed, the roster line names that key, the
 * signer's name reads as the root derives it, and the carried log verifies whole from an inception that seats that root under
 * the prefix the anchors name. Answers the recovery commitment that inception carries, which the head check reads: the
 * recovery key itself rests on the face's card, and no byte of a bundle reaches it.
 */
async function consistent(body: FaceBundleBody): Promise<{ readonly signerDid: string; readonly recoveryCommit: string }> {
  const inconsistent = (why: string): never => refuse("bundle-inconsistent", `the bundle's own parts disagree (${why}). Nothing moved.`);
  if ((await ed25519VerifyingKeyFromSeed(hexToBytes(body.root.signingKey))) !== body.root.verifyingKey) inconsistent("the root's key differs from the one its seed derives");
  if (body.rosterLine.verifyingKey !== body.root.verifyingKey) inconsistent("the roster line names another key than the root");
  if (bare(body.anchors.signerDid) !== body.root.verifyingKey) inconsistent("the signer's name differs from the root's key");
  const signerDid = `0x${body.root.verifyingKey}`;
  const recoveryCommit = body.kel[0]?.recoverySetHash;
  if (!recoveryCommit) return inconsistent("the carried key history holds no inception commitment");
  const inception = mintPersonaInception(signerDid, recoveryCommit);
  if (inception.prefix !== body.anchors.personaKelPrefix) inconsistent("the prefix differs from the carried inception");
  if (body.kel[0]!.eventCid !== inception.eventCid) inconsistent("the carried key history does not begin at the root's own inception");
  if (body.kel.some((e) => e.prefix !== inception.prefix)) inconsistent("the carried key history names another prefix");
  const verified = await verifyPersonaKelFull(body.kel);
  if (!verified.ok) inconsistent(`the carried key history fails to verify: ${verified.reason ?? "unverified"}`);
  // A CARRIED RECOVERY CONTACT SET recomputes the digest it names, and the carried log's own typed first enrolment commits it.
  const set = body.recoveryContactSet;
  if (set !== null) {
    const keys = set.recoveryContacts.map((g) => g.recoveryPubKey);
    if (new Set(keys).size !== keys.length || recoverySetCommitment(inception.prefix, keys, set.threshold) !== set.recoveryContactSetHash) inconsistent("the carried recovery contact set does not recompute the digest it names");
    if (!body.kel.some((e) => e.kind === RECOVERY_CONTACT_ENROLMENT_KIND && e.nextRecoverySetHash === set.recoveryContactSetHash)) inconsistent("the carried recovery contact set names a digest no enrolment in the carried key history commits");
  }
  return { signerDid, recoveryCommit };
}

/** What an agreed body says of its root: the signer's name, and the recovery commitment its inception carries. */
export interface AgreedBody { readonly signerDid: string; readonly recoveryCommit: string }

/** THE FILE STANDS WHOLE: it carries the face's address secret (its documents rest where that secret leads, and no restore mints a fresh one), and its parts agree. */
export async function bodyAgrees(body: FaceBundleBody): Promise<AgreedBody> {
  if (!body.addressSecret) {
    refuse("no-address-secret", "the bundle carries no address secret for the face, so the restored face could find no catalog document of its own: cut the bundle again on a vessel that wears the face. Nothing moved.");
  }
  return consistent(body);
}

/** THE CARD GREW THIS FACE: its recovery key meets the history's commitment, and its circle key the circle the body carries. */
export async function cardGrewBody(body: FaceBundleBody, { recoveryCommit }: AgreedBody, card: RestoreCard): Promise<void> {
  if (sealKeySetHash([card.recovery], 1) !== recoveryCommit || (body.personaGroup !== null && bare(body.personaGroup.key) !== await ed25519VerifyingKeyFromSeed(card.circle))) {
    refuse("card-another-face", "this card grew another face than the one the backup carries. Nothing moved.");
  }
}

/**
 * THE FACE'S CURRENT KEY HISTORY STILL ACCEPTS THE ROOT. Every event this vessel reads for the face, off its own
 * board and off the carried log, folds through the ONE reader (`foldPersonaContests`): an event that does not
 * verify moves nothing, and two verified events at one seat read as a fork the fold never settles. The lineage
 * must begin at the root's own inception and must not fork; its newest event, a rotation still open to contest
 * among them, must name the root as the operating key and commit recovery to the root's own recovery key.
 */
export async function rootStillAnswers(body: FaceBundleBody, carried: readonly PersonaKelEvent[], board: readonly PersonaKelEvent[], signerDid: string, recoveryCommit: string): Promise<CheckedHead & { readonly enrolledSet: string | null; readonly eventCid: string }> {
  const fold = foldPersonaContests([...board, ...carried].sort((a, b) => a.seq - b.seq));
  const head = fold.kel[fold.kel.length - 1];
  if (!head || fold.kel[0]!.eventCid !== body.kel[0]!.eventCid) return refuse("bundle-inconsistent", "the key history this vessel reads for the face does not begin at the root's own inception. Nothing moved.");
  if (fold.fork !== null) {
    return refuse("root-superseded", `the key history this vessel reads for the face FORKS at sequence ${fold.fork.seq}: two verified events claim one seat, and no reader settles that by order. Nothing moved.`);
  }
  // THE ROOT STILL ANSWERS: it operates, and recovery rests with its own key, or with the set the root itself enrolled
  // by the typed first event, which the one reader admits only over a one-of-one head under the same op-key.
  const enrolled = head.kind === RECOVERY_CONTACT_ENROLMENT_KIND;
  if (bare(head.opKeyDid) !== bare(signerDid) || (!enrolled && head.nextRecoverySetHash !== recoveryCommit)) {
    return refuse("root-superseded", `the newest key event this vessel reads for the face (sequence ${head.seq}) names another operating key or commits recovery to another key set: the face's current key history no longer accepts this root. Nothing moved.`);
  }
  if (body.recoveryContactSet !== null && body.recoveryContactSet.recoveryContactSetHash !== head.nextRecoverySetHash) {
    return refuse("root-superseded", `the newest key event this vessel reads for the face (sequence ${head.seq}) commits another recovery contact set than the one this bundle carries. Nothing moved.`);
  }
  // WHERE THE HEAD CAME FROM: this vessel's own board where the board itself holds that event, the bundle otherwise.
  return {
    seq: head.seq, from: board.some((event) => event.eventCid === head.eventCid) ? "board" : "bundle",
    enrolledSet: enrolled ? head.nextRecoverySetHash : null, eventCid: head.eventCid,
  };
}
