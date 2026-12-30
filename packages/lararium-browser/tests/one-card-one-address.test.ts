/**
 * one-card-one-address — two clean browsers a person founds from one face card rest the same address
 * secret, so both compute the same address for each layer. CONTROL: another card grows another secret.
 */
import { afterEach, expect, test } from "vitest";
import { hex } from "@lararium/mesh/crypto";
import { faceFromCard, type FaceCardAsk } from "@lararium/mesh/face-card";
import { readBrowserFaceAddressSecret } from "../src/browser-face-atom.js";
import { faceOfVessel } from "../src/browser-vessel-identity.js";
import { openBrowserVessel } from "../src/open-browser-vessel.js";
import { FIXTURE_WARD_PASSPHRASE } from "./browser-custody-fixture.js";
import { vesselOptions } from "./vessel-options.js";
import { BootHalted } from "./wire-vessel-rig.js";

const opened: string[] = [];
afterEach(async () => {
  for (const name of opened.splice(0)) await new Promise<void>((resolve) => { const r = indexedDB.deleteDatabase(name); r.onsuccess = r.onerror = r.onblocked = () => resolve(); });
});

const cardOf = (n: number): Uint8Array => new Uint8Array(32).fill(n);

/** Found one face in a clean browser from card `n`, and read the address secret it rests. */
async function secretFrom(n: number): Promise<string> {
  const idbName = `lares:test-one-card:${crypto.randomUUID()}`; opened.push(idbName);
  const faceCard: FaceCardAsk = ({ index }) => faceFromCard(cardOf(n), index);
  await expect(openBrowserVessel(vesselOptions({
    idbName, foundFace: true, faceCard, faceName: "gecko", askCustody: async () => ({ kind: "passphrase", passphrase: FIXTURE_WARD_PASSPHRASE }), askWardRoute: async () => FIXTURE_WARD_PASSPHRASE,
    onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); },
  }))).rejects.toBeInstanceOf(BootHalted);
  // A first face goes on as it is made, so the vessel wears it here.
  const secret = await readBrowserFaceAddressSecret(idbName, faceOfVessel(idbName)!);
  return hex(secret!);
}

test("one card founds one address secret in every clean browser, the private name the card grows", async () => {
  const [first, second, other] = [await secretFrom(1), await secretFrom(1), await secretFrom(2)];
  expect(second).toBe(first);
  expect(`0x${first}`).toBe((await faceFromCard(cardOf(1), 0)).name);
  expect(other).not.toBe(first);
});
