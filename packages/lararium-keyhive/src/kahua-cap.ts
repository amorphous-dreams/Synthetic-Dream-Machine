/**
 * kahua-cap — the lōkahi cap: whether a presenter of the face CAN lift onto the face's kahua stage.
 *
 * The stage bag (`KAHUA_BAG`) belongs to the face that wears it: every device seated in the face's circle writes there, and a
 * stranger, or a face that stands shut, holds no door to answer from. The cap answers CAN; the operator's signed lift answers
 * CHOSE (`kahua-stage`), and a held cap never stands in for that choice. The read writes nothing.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage#/caps
 */
import { KAHUA_BAG } from "@lararium/mesh/wiki-recipe";
import { type CapabilityVerifyArgs, type CapabilityVerifyResult } from "@lararium/mesh/capability";

export async function answerKahuaCap(input: {
  /** The island's verifier; null where the island wears no lit face. */
  readonly verify: ((args: CapabilityVerifyArgs) => Promise<CapabilityVerifyResult>) | null;
  readonly presenter: string;
}): Promise<{ readonly held: boolean; readonly reason?: string }> {
  if (!input.verify) return { held: false, reason: "the island wears no lit face, so nobody holds the stage" };
  const proof = await input.verify({ presenter: input.presenter, bagUrl: KAHUA_BAG, access: "edit" });
  return proof.ok ? { held: true } : { held: false, reason: proof.reason ?? "no seat" };
}
