/**
 * a-new-face-grows-its-own-keys — a face made beside a worn one grows from its own name, never from the worn face's root.
 *
 * The vessel goes on wearing its face while it makes another. A making asks for the root an earlier, torn run left, and only a
 * half-made face holds one: the worn face's root there would grow the worn face a second time, under a new pet name.
 */
import { Repo } from "@automerge/automerge-repo";
import { expect, test } from "vitest";
import { makeBrowserFace, type FaceMakingSeat } from "../src/browser-face-making.js";
import { browserPersonaRootHeld, readBrowserPersonaRootKey, wearFaceOfVessel } from "../src/browser-vessel-identity.js";
import { openBrowserVessel, readBrowserVesselFaces, type BrowserBootstrap } from "../src/open-browser-vessel.js";
import { bindSyntheticBrowserCustodySlot, fixtureWardDialog } from "./browser-custody-fixture.js";
import { testCardAsk } from "./test-face-card.js";
import { vesselOptions } from "./vessel-options.js";
import { BootHalted } from "./wire-vessel-rig.js";

test("RED the card hears of no earlier root while another face stands worn; CONTROL: the worn face does hold a root", async () => {
  const idbName = `own-keys-${crypto.randomUUID()}`;
  await bindSyntheticBrowserCustodySlot(idbName);
  await expect(openBrowserVessel(vesselOptions({
    idbName, foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog,
    onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); },
  }))).rejects.toBeInstanceOf(BootHalted);
  const [gecko] = await readBrowserVesselFaces(idbName) as [string];
  wearFaceOfVessel(idbName, gecko);
  expect([await browserPersonaRootHeld(idbName), typeof await readBrowserPersonaRootKey(idbName)]).toEqual([true, "string"]);

  const heard: unknown[] = [];
  const never = async (): Promise<never> => { throw new Error("the making stops at its card"); };
  const seat: FaceMakingSeat = {
    idbName, repo: new Repo({}), vesselVerifyingKey: "ab".repeat(32), nexusPubkey: "ab".repeat(32), lightHome: never, wardRouteFor: never, wardBindRouteFor: never,
    faceCard: async (ask) => { heard.push(ask); throw new Error("the card stays in its drawer"); },
  };
  await expect(makeBrowserFace(seat, { first: false, name: "moth", floor: {} as BrowserBootstrap, lay: async () => {} })).rejects.toThrow("the card stays in its drawer");
  expect(heard).toEqual([{ index: 1, stands: false, name: "moth" }]);
});
