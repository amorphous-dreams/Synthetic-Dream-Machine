/**
 * face-card-restore: one face comes back from its card alone. The card reader (`@lararium/keyhive/face-card-read`) builds the body, and the
 * one restore lands it.
 *
 * Node-main only: a worker never imports this module.
 * Canon: lar:///ha.ka.ba/lararium/mesh/custody#/the-restore
 */
import type { Repo } from "@automerge/automerge-repo";
import { buildCardBody, restoreCardFor, type CardAsk } from "@lararium/keyhive/face-card-read";
import { restoreFaceBody, type FaceBundleRestored } from "./face-bundle-restore.js";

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
