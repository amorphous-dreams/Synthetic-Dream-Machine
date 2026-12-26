/**
 * wire-vessel-rig — what stands beneath the browser vessel's admit boundary for a boot under test.
 *
 * `openBrowserVessel` runs for real over the page's IndexedDB and WebCrypto. The keyhive admit ceremony
 * (`runApplyAdmitPayload`) stands faked beneath it, in the test files that import this rig. The opener halts itself at the
 * catalog phase, after the crossing is decided.
 */
import { generateAutomergeUrl } from "@automerge/automerge-repo";
import type { CarriedAdmitPayload } from "@lararium/keyhive";
import type { HearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import type { BrowserVesselOptions } from "../src/open-browser-vessel.js";

/** What the faked seams observed during the boot under test. */
export const observed = {
  /** Every input the vessel passed to `hearthCrossingOf`. */
  crossingInputs: [] as Array<Record<string, unknown>>,
};

export function resetObserved(): void {
  observed.crossingInputs.length = 0;
}

/** The refusal the rig raises to stop the opener once the crossing stands. */
export class BootHalted extends Error {
  constructor() { super("wire-vessel-rig: boot halted at the catalog phase"); this.name = "BootHalted"; }
}

const hex = (seed: string): string => seed.repeat(32).slice(0, 64);

/** A carried admit whose island resolves to the hearth's own gate key (`anchor`). */
export function admitNaming(hearthGatePubKey: string, hearthCanonDocs: Record<string, string>, personaGroupId: string = hex("a1")): CarriedAdmitPayload {
  return {
    hearthGatePubKey, hearthIslandKind: "anchor", hearthIslandScope: hearthGatePubKey,
    hearthCanonDocs,
    personaGroupId, meshCabalDocIdHex: hex("a3"),
    signerDid: "did:key:z6MkWireRig", personaKelPrefix: "EWireRigPrefix",
    // The rig's edge carries the fields the sealed anchor commits to (root, device, hearth, epoch); no ceremony signs it.
    deviceEdge: { signed: true, personaRootDid: `0x${hex("a5")}`, deviceVerifyingKey: hex("a7"), hearthTrueName: "wire-rig-hearth", boundEpoch: "0" },
    personaActs: [], edgeFrontier: { records: [], snapshots: [] },
  } as unknown as CarriedAdmitPayload;
}

/**
 * The result a faked admit ceremony returns: fresh document urls and a card, no ceremony run, and a REAL Archive minted from the
 * admit's own atom seed. The opener proves the Archive against the face's atom before it rests (requireArchiveOf, the identity
 * seal of 0effd0948), so four placeholder bytes refuse in keyhive's decoder; the seal stays, and the fake carries what a real
 * ceremony returns. The provider loads at call time, so a test that mocks `@lararium/keyhive` reads its own module, no cycle.
 */
export async function fakeAdmitResult(input?: { readonly atomSeed?: Uint8Array; readonly payload?: { readonly deviceEdge?: unknown } }): Promise<Record<string, unknown>> {
  if (!input?.atomSeed) throw new Error("wire-vessel-rig: fakeAdmitResult mints the Archive from the admit's atomSeed; pass the admit input");
  const { KeyhiveProvider, InMemoryEventStore } = await import("@lararium/keyhive");
  const provider = new KeyhiveProvider();
  await provider.init({ seed: Uint8Array.from(input.atomSeed), eventStore: new InMemoryEventStore() });
  const archive = await provider.exportArchiveAfterTheCard();
  await provider.dispose();
  return {
    // The complete edge the ceremony returns; the faked ceremony carries the payload's own.
    ...(input?.payload?.deviceEdge ? { deviceEdge: input.payload.deviceEdge } : {}),
    identitiesUrl: generateAutomergeUrl(), circlesUrl: generateAutomergeUrl(), sessionsUrl: generateAutomergeUrl(), intentsUrl: generateAutomergeUrl(),
    daemonUrl: generateAutomergeUrl(), personaUrl: generateAutomergeUrl(), personaBagId: "persona-wire-rig",
    contactCardB64: btoa("wire rig"), hearthDaemonUrl: null,
    archive,
  };
}

/**
 * The three inputs the sealed relay dial waits on, as the rig hands them: an index that holds, for any key, a pin whose
 * signing key is `gateKey` (the gate the crossing pins), a Nexus, and a presentation. The relay url names no host, so no
 * gate answers; they let the vessel stand its home dials.
 */
function heldRelayDial(gateKey: string, nexus: string): NonNullable<BrowserVesselOptions["relayDial"]> {
  return {
    pins: { get: () => ({ tier: "sovereign", signingKey: gateKey }), put: () => false } as unknown as HearthPinIndex,
    nexus,
    presentation: {} as never,
  };
}

/** Options for a boot that dials the gate `pinnedGateKey` names after admission (none: no relay), at the Nexus `nexus`
 *  names; the store name is unique per boot. */
export function bootOptions(admit: CarriedAdmitPayload, pinnedGateKey: string | null, nexus: string = "ab".repeat(16)): BrowserVesselOptions {
  return {
    idbName: `wire-rig-${crypto.randomUUID()}`,
    admit,
    ...(pinnedGateKey ? { relayUrl: "ws://wire-rig.invalid/ws", relayDial: heldRelayDial(pinnedGateKey, nexus) } : {}),
    onPhase: (phase: string) => { if (phase === "catalog-ready") throw new BootHalted(); },
  } as BrowserVesselOptions;
}
