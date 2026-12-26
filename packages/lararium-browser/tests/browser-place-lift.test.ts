/**
 * browser-place-lift — a SELF-FOUNDED, unjoined browser face lifts at its own place while its custody stands unlocked
 * (the node's place session, ported): the founding armed a place KEL through the cold card, the face's atom certifies one
 * place session there, and the island signs under that session. A relock drops the lift; a
 * device joined to another's face stays at its floor.
 *
 *   P1  the decision: a self-founded, proved, unjoined face on a browser whose place stands lifts at its place; a face this
 *       browser holds no root of (joined to another's), a joined or presented face, an unproved face or a browser with no
 *       place stays put. CONTROL: the one reading that lifts.
 *   P2  RED: an unlocked self-founded browser mints its face's place session and lifts under it; the relock drops the signer.
 *   P3  a browser that armed no place KEL mints no place session (it refuses by name) and lifts nothing.
 *   (P4 burned 2026-11-28: it read the opener's source text, not its behaviour.)
 *   (P5 burned 2026-12-09: no custody write door stands; each face's veil rests in its island's custody.)
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store · lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift
 */
import { describe, expect, test } from "vitest";
import { composeVessel } from "@lararium/mesh/cap-compose";
import { islandFloorStack, islandLiftStack, larVesselOf } from "@lararium/mesh/lar-vessel";
import { browserSessionLift } from "../src/browser-island-caps.js";
import { browserLiftsAtPlace, mintBrowserPlaceSession } from "../src/browser-place-session.js";
import { browserFaceAtom } from "../src/browser-face-atom.js";
import { generateOrLoadBrowserVesselIdentity, loadBrowserPlaceKel } from "../src/browser-vessel-identity.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace } from "./browser-custody-fixture.js";

const GROUP = "b7f1c2a9d4e60381";

/** A fresh browser: its custody slot, the face's tree, its identity and (where `card`) the place KEL its founding armed. */
async function browser(card: boolean): Promise<{ idbName: string; atomKey: string }> {
  const idbName = `browser-place-lift-${crypto.randomUUID()}`;
  await bindSyntheticBrowserCustodySlot(idbName);
  await bindSyntheticFace(idbName, GROUP);
  // The card stand-in reads back true: the ceremony's own read-back runs in lararium-web's vessel host.
  await generateOrLoadBrowserVesselIdentity(idbName, undefined, card ? { placeFoundingCard: { readBack: async () => {} } } : {});
  const atom = await browserFaceAtom(idbName, GROUP);
  return { idbName, atomKey: atom.key };
}

describe("a self-founded browser face lifts at its own place", () => {
  test("P1 — the decision: only a self-founded, proved, unjoined face on a browser whose place stands lifts at its place", () => {
    const lifts = { presented: false, joined: false, rootHeld: true, seatKept: false, proved: true, placeStands: true };
    expect(browserLiftsAtPlace(lifts), "CONTROL: the self-founded face lifts").toBe(true);
    expect(browserLiftsAtPlace({ ...lifts, rootHeld: false }), "joined to another's face: no root here, stays at the floor").toBe(false);
    expect(browserLiftsAtPlace({ ...lifts, joined: true }), "a hearth's admit or dial: it lifts through its Nexus").toBe(false);
    expect(browserLiftsAtPlace({ ...lifts, presented: true }), "a Nexus presentation stands: that lift serves").toBe(false);
    expect(browserLiftsAtPlace({ ...lifts, proved: false }), "an unproved face lifts nothing").toBe(false);
    expect(browserLiftsAtPlace({ ...lifts, placeStands: false }), "no place KEL: nothing to present the atom to").toBe(false);
  });

  test("P1b — RED: a device joined to another's face that keeps its carried seat grant lifts at its own place, roadless", () => {
    // The root holder's seat grant admits the device (device-capabilities-2026#/device-seats ruling 7): with no road, no Nexus
    // presentation ever stands for it, so without its own place session nothing of the face rests and a reload loses it.
    const seated = { presented: false, joined: false, rootHeld: false, seatKept: true, proved: true, placeStands: true };
    expect(browserLiftsAtPlace(seated), "a kept seat grant lifts the joined face at this browser's place").toBe(true);
    expect(browserLiftsAtPlace({ ...seated, joined: true }), "the landing boot carries its admit: the grant still lifts it").toBe(true);
    expect(browserLiftsAtPlace({ ...seated, seatKept: false }), "CONTROL: joined, no seat grant yet: it stays at its floor").toBe(false);
    expect(browserLiftsAtPlace({ ...seated, presented: true }), "a Nexus presentation stands: that lift serves").toBe(false);
    expect(browserLiftsAtPlace({ ...seated, proved: false }), "an unproved face lifts nothing").toBe(false);
    expect(browserLiftsAtPlace({ ...seated, placeStands: false }), "no place KEL: nothing to present the atom to").toBe(false);
  });

  test("P2 — RED: an unlocked face lifts under a session its atom certified at the place, and the relock drops it", async () => {
    const { idbName, atomKey } = await browser(true);
    const kel = await loadBrowserPlaceKel(idbName);
    expect(kel?.ok, "the founding armed the place KEL").toBe(true);
    const minted = await mintBrowserPlaceSession({ idbName, personaGroup: GROUP, atomKey });
    if ("refusal" in minted) throw new Error(minted.refusal);
    expect(minted.session.chain).toEqual({ place: { atomKey, place: kel!.ok ? kel!.aid : "" } });

    const floor = larVesselOf(await composeVessel(islandFloorStack({ cas: async () => null })));
    const sl = browserSessionLift(minted.session);
    const lifted = await composeVessel(islandLiftStack(floor, sl.lift));
    expect(floor.liftedFace()).toBe(sl.subject);

    // THE RELOCK: the lift leaves the record and the signer drops.
    await lifted.dispose();
    minted.close();
    expect(floor.liftedFace()).toBeNull();
    expect(floor.record.sessionSign).toBeUndefined();
    expect(minted.session.signer.dropped).toBe(true);
  });

  test("P3 — a browser that armed no place KEL mints no place session", async () => {
    const { idbName, atomKey } = await browser(false);
    expect(await loadBrowserPlaceKel(idbName)).toBeNull();
    expect(await mintBrowserPlaceSession({ idbName, personaGroup: GROUP, atomKey })).toEqual({ refusal: "place-unfounded" });
  });
});
