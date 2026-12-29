/**
 * custody-door-frame — carries one framed custody request and its answer.
 * heleuma="ha" module-ref="lar:///ha.ka.ba/lares/cli/source/custody-door" role="code-meme: carries custody frames and readiness" source-file="packages/lares-cli/src/custody-door-frame.ts"
 */
import type { Credential, SlotSpec } from "@lararium/mesh/keyslot-door";
import type { WardCardKeys } from "@lararium/node";
import { udsSocketPath } from "./local-connector.js";
import { askLine } from "./vessel-ask.js";

export type CustodyFrame =
  | { readonly op: "unlock"; readonly credentials: readonly Credential[]; readonly face?: number; readonly all?: boolean }
  /** An unlock at a vessel whose custody a pūlama holds: it carries no credential, and the vessel asks its pūlama again. */
  | { readonly op: "unlock" }
  | { readonly op: "lock"; readonly face?: number }
  /** A proof that a person holds a route of this vessel, over its held key: opens nothing new, names its opener by index. */
  | { readonly op: "prove"; readonly credentials: readonly Credential[] }
  /** Wear face `face`, one already standing open: no route rides it. It names the face, `seat: "ai"` where an AI seat sent it,
   *  and `yes: true` where it turns over records the shore's flush left unwritten (`yes=true`). */
  | { readonly op: "wear"; readonly face: number; readonly seat?: "ai"; readonly yes?: true; readonly settle?: true; readonly returns?: number }
  | { readonly op: "custody" }
  /** The census of saves the vessel holds in memory, read before a stop: no credential, answered at once. */
  | { readonly op: "census" }
  /** The document census: every document the stores hold and who names it, read-only (`vessel census docs=true`). */
  | { readonly op: "doc-census" }
  /** The shore's flush over every island the composition holds (`lares shore flush`): no credential; it places no record. */
  | { readonly op: "shore-flush" }
  /** One act of the sealed-act table and its typed arguments; nothing rides beside them. */
  | { readonly op: "act"; readonly act: string; readonly args: Readonly<Record<string, unknown>> }
  /** One face's backup cut: the vessel's own route, the face's handle-index and the bundle key (64 lower hex). */
  | { readonly op: "backup"; readonly credentials: readonly Credential[]; readonly face: number; readonly key: string }
  /** One face's backup cut UNDER A PŪLAMA: no route and no key (the face's route proved at the pūlama, which seals the bundle). */
  | { readonly op: "backup"; readonly credentials: readonly []; readonly face: number }
  /** Recard one face served here and dark for want of a prekey secret: the vessel's own route and the face's handle-index. */
  | { readonly op: "recard"; readonly credentials: readonly Credential[]; readonly face: number }
  /** The human route the next new face this vessel founds will bind (passphrase pins; one use). */
  | { readonly op: "face-route"; readonly slots: readonly SlotSpec[]; readonly purpose: "persona-new" | "bundle.restore" | "fleet-join-request"; readonly argsDigest: string;
      /** Under `persona-new`, what the founding takes from the person's card: this face's root and its recovery key's public half. */
      readonly card?: { readonly rootSeed: string; readonly rootKey: string; readonly recoveryKey: string; readonly circleSeed: string; readonly name: string } }
  /** One ward act's route: the vessel parks it under a one-use ticket the verb names (seat-harness#/the-ward). */
  | { readonly op: "ward"; readonly credentials: readonly Credential[]; readonly verb: string; readonly argsDigest: string }
  /** The same one-use ticket for an act the face's CARD stands behind: the two keys this process grew off it, never its words. */
  | { readonly op: "ward"; readonly card: WardCardKeys; readonly verb: string; readonly argsDigest: string };

/** The daemon's answer, as the door spells it (`custody-frames` in the node package). */
export type CustodyDoorAnswer = Record<string, unknown> & { readonly op?: string };

/**
 * Send one custody frame to the vessel standing on this store. Resolves its answer, or `null` when no vessel
 * answers (no socket, a refused connect, a closed line with no answer). An unlock waits as long as the vessel
 * takes to compose again: nothing here times it out. The frame rides the one dial every call takes (vessel-dial.ts).
 */
export async function sendCustodyFrame(frame: CustodyFrame, dataDir?: string | null, signal?: AbortSignal): Promise<CustodyDoorAnswer | null> {
  const asked = await askLine(udsSocketPath(dataDir), frame, signal);
  // A caller that stops waiting hangs up (the asker destroys its socket); a line lost, refused or bad reads as no answer.
  // A hang-up mid-line still gives the bytes that came: the first line of what arrived.
  const line = asked.kind === "line" ? asked.line : asked.kind === "closed" ? asked.partial : "";
  if (!line) return null;
  try { return JSON.parse(line) as CustodyDoorAnswer; } catch { return null; }
}
