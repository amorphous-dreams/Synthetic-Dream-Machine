/**
 * recovery-share-store — the DEVICE recovery share, one COLD entry per face, sealed under the vessel key.
 *
 * The device share holds one share of a persona root. It rests as its own entry in the identity home
 * (`recovery-device-share-h<N>.bin`, one per handle-index, so one face's quorum never rebuilds another's root) and
 * opens for one act: the split that mints it, and the quorum that assembles it. Its plaintext zero-fills when the
 * act settles.
 *
 * WHY only the device share rests here: the recorded-code share leaves as words the person writes down, and the
 * escrow share leaves to a peer. Only the device share stays on THIS device, and it dies with the device, so it
 * never serves as the recovery path (recovery rides the recorded code and the escrow). This store serves
 * normal-life quorum assembly.
 *
 * A SHARE LANDS ONCE PER GENERATION. A write over a standing share of the same generation (`recoveryEpoch`) or a
 * later one refuses `RecoveryShareStands`: a second split would hand out two new off-device shares and orphan the
 * ones a person already holds. The same share written again changes nothing; a LATER generation replaces the entry.
 *
 * A ENTRY READS WHOLE OR REFUSES. A share with nothing at its path reads as none landed. An entry that stands and does
 * not open under the key the seat holds (another key's seal, a torn file, bare bytes, another shape) refuses by
 * name at the read AND at the write, so no split lands over a share it could not read: a wrong key seals nothing
 * here. The one sealed writer carries every write (sidecar, re-open, compare, rename).
 */

import { join } from "node:path";
import type { RecoveryShare, CustodianTag } from "@lararium/mesh/recovery-share";
import type { RecoveryShareStore } from "@lararium/mesh/recovery-keel-core";
import { CustodyRecordUnavailable } from "./custody-holder.js";
import { updateColdCustodyRecord } from "./custody-seat.js";
import { larIdentityDir } from "./vessel-paths.js";

/** The device share's entry for one face, as the carrier table spells it. */
export function deviceShareFile(handleIndex = 0): string {
  return `recovery-device-share-h${handleIndex}.bin`;
}

/** The device share's path for one face. */
export function deviceSharePath(handleIndex = 0): string {
  return join(larIdentityDir(), deviceShareFile(handleIndex));
}

interface StoredShare {
  readonly x: number;
  readonly ys: number[];
  readonly custodian: CustodianTag;
  readonly recoveryEpoch: number;
}

const CUSTODIANS: ReadonlySet<string> = new Set(["device", "recorded-code", "escrow-peer", "custodian"]);

/** Read a share off an entry's plaintext; any other shape refuses `malformed`. */
function parseShare(bytes: Uint8Array, file: string): RecoveryShare {
  const malformed = (): CustodyRecordUnavailable => new CustodyRecordUnavailable("identity", file, "malformed");
  let j: Partial<StoredShare>;
  try { j = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as Partial<StoredShare>; } catch { throw malformed(); }
  if (!j || typeof j !== "object" || !Number.isSafeInteger(j.x) || !Array.isArray(j.ys) || j.ys.length === 0
      || !j.ys.every((y) => Number.isInteger(y) && y >= 0 && y <= 255)
      || typeof j.custodian !== "string" || !CUSTODIANS.has(j.custodian) || !Number.isSafeInteger(j.recoveryEpoch)) {
    throw malformed();
  }
  return { bytes: { x: j.x as number, ys: new Uint8Array(j.ys) }, custodian: j.custodian as CustodianTag, recoveryEpoch: j.recoveryEpoch as number };
}

/** A device share that would land over a standing one of its own generation or a later one. */
export class RecoveryShareStands extends Error {
  override readonly name = "RecoveryShareStands";
  constructor(readonly handleIndex: number, readonly standing: number, readonly arriving: number) {
    super(`a device recovery share of generation ${standing} stands for h${handleIndex}; a share of generation ${arriving} replaces nothing — a second split would orphan the off-device shares already handed out`);
  }
}

/**
 * Seal the device share for one face. The write reads the standing entry first, under one custody holder: an entry
 * that stands and does not open refuses before anything lands, a standing share of this generation or a later
 * one refuses `RecoveryShareStands`, and the same share again writes nothing.
 */
export async function persistRecoveryDeviceShare(share: RecoveryShare, handleIndex = 0): Promise<void> {
  const file = deviceShareFile(handleIndex);
  const stored: StoredShare = { x: share.bytes.x, ys: [...share.bytes.ys], custodian: share.custodian, recoveryEpoch: share.recoveryEpoch };
  await updateColdCustodyRecord("identity", file, (standing) => {
    if (standing !== null) {
      const held = parseShare(standing, file);                         // an entry of another shape refuses the write too
      const same = held.bytes.x === share.bytes.x && held.custodian === share.custodian && held.recoveryEpoch === share.recoveryEpoch
        && held.bytes.ys.length === share.bytes.ys.length && held.bytes.ys.every((y, i) => y === share.bytes.ys[i]);
      held.bytes.ys.fill(0);
      if (same) return { plaintext: null, value: undefined };
      if (share.recoveryEpoch <= held.recoveryEpoch) throw new RecoveryShareStands(handleIndex, held.recoveryEpoch, share.recoveryEpoch);
    }
    return { plaintext: new TextEncoder().encode(JSON.stringify(stored)), value: undefined };
  });
}

/** The device share for one face, or null when none has landed. An entry that stands and does not open refuses by name. */
export async function loadRecoveryDeviceShare(handleIndex = 0): Promise<RecoveryShare | null> {
  const file = deviceShareFile(handleIndex);
  return updateColdCustodyRecord("identity", file, (standing) => ({ plaintext: null, value: standing === null ? null : parseShare(standing, file) }));
}

/** The node's device-share store, as the persona vault carries it. */
export const nodeRecoveryShareStore: RecoveryShareStore = {
  load: (handleIndex) => loadRecoveryDeviceShare(handleIndex),
  save: (handleIndex, share) => persistRecoveryDeviceShare(share, handleIndex),
};
