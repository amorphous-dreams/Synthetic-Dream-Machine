/**
 * face-card-restore — THE CARD READER: one card re-lands one face's lineage and root, and opens nothing sealed before.
 *
 * ── WHAT THE CARD HOLDS ─────────────────────────────────────────────────────────────────────────
 * One card spells one cold seed, and each face of a person grows from it (`face-card`): its root, and the recovery key its
 * key history commits by digest. A code names no face, so the person names the one to bring back, by its first root's public key
 * or by its prefix. The reader grows the card's faces until the inception one of them mints answers that name; a card
 * that grows no such face refuses `card-another-face` before anything reads the board.
 *
 * It then BUILDS the body `restoreFaceBody` lands: the root and its verifying key, a roster line at the target
 * index, the anchors (the signer's name, and the prefix of the inception), the inception alone as the carried key
 * history, no names, no proof keys, no handle-book records, no recovery contact set, the address
 * secret the card grows, and no circle: the restore founds a fresh one under the card's circle key. The board supplies any later key event, and the restore's head check folds
 * both: a rotation away from the root refuses `root-superseded`.
 *
 * ── THE CARD ALONE BRINGS THE FACE BACK, NEVER ITS SEALED WORDS ─────────────────────────────────────
 * The keys behind sealed words belong to the circle the face had, and only the backup file carries that circle. A person who holds
 * both restores from the file, beside the card (`lares vault restore <file>`).
 *
 * Node-main only: a worker never imports this module. The door `lares vault restore cards=true` reads the card on a
 * terminal by the custody prompt's law, builds the body in the person's own process, and hands it to the vessel
 * sealed under a fresh key, through the same `bundle.restore` act a bundle rides.
 * Canon: lar:///ha.ka.ba/lararium/mesh/custody#/the-restore
 */
import type { Repo } from "@automerge/automerge-repo";
import { coldKeySeedFromCode } from "@lararium/mesh/cold-key-card";
import { hex } from "@lararium/mesh/crypto";
import { faceInception, findFaceOnCard, type FaceFromCard } from "@lararium/mesh/face-card";
import type { FaceBundleBody } from "@lararium/mesh/face-bundle";
import type { RestoreCard } from "./commands/init.js";
import { restoreFaceBody, type FaceBundleRestored } from "./face-bundle-restore.js";

/** The names the reader refuses under, beside the restore's own (`RESTORE_REFUSALS`), which pass through untouched. */
export const CARD_REFUSALS = ["card-malformed", "face-unnamed", "card-another-face"] as const;
export type CardRefusal = (typeof CARD_REFUSALS)[number];

/** A reader that refuses before any entry moves. */
export class CardRestoreRefused extends Error {
  override readonly name = "CardRestoreRefused";
  constructor(readonly reason: CardRefusal, message: string) { super(message); }
}
const refuse = (reason: CardRefusal, message: string): never => { throw new CardRestoreRefused(reason, message); };

/** The face the card should bring back, as the person names it: its first root's public key, its prefix, or both. */
export interface FaceNamed { readonly verifyingKey?: string; readonly prefix?: string }

const bare = (s: string): string => s.trim().toLowerCase().replace(/^0x/, "");

/** One typed card and the face it should bring back, at the free handle-index `as`. */
export interface CardAsk { readonly code: string; readonly face: FaceNamed; readonly as: number }

/** The face `named` as the card grows it, or a refusal by name. */
async function faceOnCard(code: string, named: FaceNamed): Promise<FaceFromCard> {
  let cardSeed: Uint8Array;
  try { cardSeed = coldKeySeedFromCode(code); }
  catch (err) { return refuse("card-malformed", `the code reads as no card (${(err as Error).message}). Nothing moved.`); }
  const face = await findFaceOnCard(cardSeed, named).finally(() => cardSeed.fill(0));
  return face ?? refuse("card-another-face", "this card grows no face under that name: another card grew it, or the name carries a slip. Nothing moved.");
}

/** The two keys a restore takes off the card for the face its key history names. The caller zero-fills the circle key. */
export async function restoreCardFor(code: string, prefix: string): Promise<RestoreCard> {
  const face = await faceOnCard(code, { prefix });
  face.root.seed.fill(0); face.recovery.seed.fill(0);
  return { recovery: face.recovery.verifyingKey, circle: face.circle.seed, mark: face.mark };
}

/**
 * Build the body the restore lands from the typed card, at `as`. Refuses by name before it builds: a code that reads as no
 * card, no face named, and a card that grows no such face. The root seed rests in the returned body (the restore lands it);
 * the caller hands the body to `restoreFaceBody` and drops it.
 */
export async function buildCardBody(args: CardAsk): Promise<FaceBundleBody> {
  if (!Number.isSafeInteger(args.as) || args.as < 0) refuse("face-unnamed", "the target index reads as no handle-index. Nothing moved.");
  const named = {
    ...(args.face.verifyingKey !== undefined ? { verifyingKey: bare(args.face.verifyingKey) } : {}),
    ...(args.face.prefix !== undefined ? { prefix: args.face.prefix.trim() } : {}),
  };
  if (Object.keys(named).length === 0) refuse("face-unnamed", "name the face the card should bring back, by its first root's public key or by its prefix: one card grows many faces, and its code names none. Nothing moved.");
  const face = await faceOnCard(args.code, named);
  try {
    const { verifyingKey } = face.root;
    const inception = faceInception(face);
    return {
      root: { signingKey: hex(face.root.seed), verifyingKey },
      rosterLine: { handleIndex: args.as, verifyingKey },
      anchors: { signerDid: `0x${verifyingKey}`, personaKelPrefix: inception.prefix },
      kel: [inception],
      names: {}, faceProofKeys: [], handleBook: { records: [] }, recoveryContactSet: null, addressSecret: bare(face.name),
      personaGroup: null,
    };
  } finally { for (const key of [face.root, face.recovery, face.circle]) key.seed.fill(0); }
}

/**
 * Restore one face from its card. The reader builds the body and hands it to the one restore, which runs every
 * check a bundle's body passes, commits one pending entry and lands the root, its roster line and the re-admit under
 * this vessel's own veil, at a new seat. The restore's own refusals pass through (`RestoreRefused`), a rotation
 * away from the root on the board among them (`root-superseded`).
 */
export async function restoreFaceFromCard(args: CardAsk & {
  readonly withRepo: <T>(act: (repo: Repo) => Promise<T>) => Promise<T>;
}): Promise<FaceBundleRestored> {
  const body = await buildCardBody(args), card = await restoreCardFor(args.code, body.anchors.personaKelPrefix);
  try { return await restoreFaceBody({ body, as: args.as, card, withRepo: args.withRepo }); }
  finally { card.circle.fill(0); }
}
