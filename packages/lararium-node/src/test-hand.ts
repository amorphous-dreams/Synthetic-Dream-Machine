/**
 * test-hand — the hand a HARNESS lends a house it staged, so a walk reaches the acts a person's hand alone runs.
 *
 * The verb socket reads its peer through the kernel's socket table (`uds-peer`). Where no table reads (a container with no `ss`),
 * every peer reads `unknown` and each hand act refuses `hand-unattested`, so a staged house there could never share a page, sign
 * a release or retire a wiki. A harness that loads `tools/test-ward-route.mjs` ahead of the vessel seats its published test route
 * here, and the vessel reads such a peer as a hand.
 *
 * THREE READINGS HOLD IT INSIDE A STAGED HOUSE, asked again at each peer that reads `unknown`:
 *
 *   the marker   the root this vessel serves carries `.lar-test-scratch`.
 *   the route    the seated route OPENS this house's own serving tree. A marker alone proves nothing, since any process of the same
 *                user could write one; a house somebody lives in opens under no published route, so there the reading stays `unknown`.
 *   the peer     only `unknown` turns. A peer that reads `ai`, or a line that marks its own seat, refuses in a staged house as it
 *                does in a lived-in one; an unmarked AI whose peer reads nothing takes the loan, inside that throwaway house alone.
 *
 * A GREEN WALK HERE PROVES NO REFUSAL. Where no socket table reads, this loan hides who asked, so nothing that passes under it shows
 * an AI turned away: `tests/uds-peer-bind.test.ts` holds that proof, on a host whose `ss` reads.
 *
 * The product seats no route: nothing under any package's `src/` calls `seatTestHand`.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/uds-peer
 */
import { createHash } from "node:crypto";
import type { Socket } from "node:net";
import type { Credential } from "@lararium/mesh/keyslot-door";
import type { CustodyIo } from "@lararium/mesh/sealed-writer";
import { openServingTree } from "./custody-session.js";
import { isTestScratchRoot } from "./test-scratch-notice.js";
import { peerKindOf, type PeerKind } from "./uds-peer.js";
import { skSlotsPath, type CustodyHomes } from "./vault-carriers.js";

let seated: readonly Credential[] | null = null;

/** Seat the harness's published test route for this process, or clear it. */
export function seatTestHand(route: readonly Credential[] | null): void { seated = route; }

/** The house a vessel serves: its root, and the custody its own holder reads. */
export interface StagedHouse { readonly rootDir: string; readonly io: CustodyIo; readonly homes: CustodyHomes }

/**
 * The peer reader a staged vessel hands its verb socket, or null where no harness seated a route or the root carries no marker:
 * the socket then reads `peerKindOf` bare.
 */
export function testHandReader(house: StagedHouse, read: (sock: Socket) => Promise<PeerKind> = peerKindOf): ((sock: Socket) => Promise<PeerKind>) | null {
  const route = seated;
  if (route === null || !isTestScratchRoot(house.rootDir)) return null;
  // One derivation per standing tree: a tree whose bytes moved (a new route, a second founding) proves itself again.
  let proved: { readonly tree: string; readonly opens: Promise<boolean> } | null = null;
  const opensThisHouse = async (): Promise<boolean> => {
    const bytes = await house.io.read(skSlotsPath(house.homes.identity));
    if (bytes === null) return false;
    const tree = createHash("sha256").update(bytes).digest("hex");
    if (proved?.tree !== tree) proved = { tree, opens: routeOpens(house, route) };
    return proved.opens;
  };
  return async (sock) => {
    const kind = await read(sock).catch((): PeerKind => "unknown");
    if (kind !== "unknown" || !isTestScratchRoot(house.rootDir)) return kind;
    return await opensThisHouse().catch(() => false) ? "hand" : "unknown";
  };
}

/** Whether the route opens the serving tree. The opened key zeroes here: this reading asks whether, and keeps nothing. */
async function routeOpens(house: StagedHouse, credentials: readonly Credential[]): Promise<boolean> {
  const opened = await openServingTree({ io: house.io, homes: house.homes, credentials });
  if (opened.reading !== "opens") return false;
  opened.sk.fill(0);
  return true;
}

/** What a vessel with a lent hand says aloud at its start. */
export const TEST_HAND_NOTICE = "[lararium] TEST HAND — a harness lends this staged vessel a person's hand: where the socket cannot read who asks, a hand act runs while the published test route opens this house. Never a vessel anyone keeps.";
