/**
 * recovery-keel (node) — the root split + recover-readmit flows, wired to node shores.
 *
 * The recovery FLOWS live in @lararium/mesh (recovery-keel-core) — platform-blind, over the crypto
 * primitives already in mesh. THIS adapter binds them to the one node-only edge the core cannot hold:
 *   · the KEYHIVE re-admit edge-signer (`runReadmitEdge`) — injected because keyhive DEPENDS ON mesh, so
 *     mesh importing keyhive would cycle; the core reconstructs the branded root and hands it here.
 *
 * The lone-citizen truth stands unchanged: a founding split is 2-of-3 {device, recorded-code, escrow-peer};
 * a drowned device (its share gone) recovers from {recorded-code, escrow}. Neither party recovers alone —
 * the recovery quorum IS the impersonation quorum (recovery-share enforces it at the TYPE wall).
 */

import type { ReadmissionSecret } from "@lararium/mesh/recovery-share";
import {
  reconstructAndReadmit as coreReconstructAndReadmit,
} from "@lararium/mesh/recovery-keel-core";
import { type RecoveryShare } from "@lararium/mesh/recovery-share";
import { runReadmitEdge, type ReadmitEdgeInput } from "@lararium/keyhive";
import type { DeviceAdmitPayload } from "@lararium/keyhive";

// splitRootAtFounding + FoundingShares are pure crypto flow — re-exported straight from the core.
export { splitRootAtFounding, type FoundingShares } from "@lararium/mesh/recovery-keel-core";

/**
 * Reconstruct the root from a recovery quorum (≥ 2 distinct custodians) and re-admit a fresh device. Binds
 * the keyhive edge-signer to the core flow: the core reconstructs the branded ReadmissionSecret, this
 * wrapper signs the re-admit edge with it, and the core zeroizes it the instant this returns. The device-
 * share is ABSENT after device loss; recovery rides {recorded-code, escrow}.
 *
 * `readmit.boundEpoch` is REQUIRED (`ReadmitEdgeInput`, keyhive `recovery-core.ts`) — a readmit is never a
 * founding, so there is no honest 0 to float to. NO CALLER LIVES HERE YET that reads the daemon doc, so a
 * future CLI door (a `device-readmit` verb or similar, not yet a door) wiring this MUST read the PersonaGroup's live
 * lease epoch itself before calling — the exact composition `device-admit.ts`'s `runDeviceAdmit` already
 * runs at its admit door: `leaseEpochPrefix(personaGroupId)` → filter the daemon doc's tiddler map to
 * that prefix → `signedLeaseEpoch(leaseSlotValues)`. That door does not exist today (this file has no
 * live CLI consumer — `reconstructAndReadmit` is presently exercised only by `recovery-keel.test.ts`); this
 * comment is the wiring's future caller's reminder, not a restatement of a read this file performs.
 */
export async function reconstructAndReadmit(
  quorumShares: readonly RecoveryShare[],
  readmit: Omit<ReadmitEdgeInput, "reconstructedRoot">,
): Promise<DeviceAdmitPayload> {
  return coreReconstructAndReadmit(
    quorumShares,
    readmit,
    (reconstructedRoot: ReadmissionSecret, r) => runReadmitEdge({ ...r, reconstructedRoot }),
  );
}
