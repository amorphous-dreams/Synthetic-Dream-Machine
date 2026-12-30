/**
 * a-failed-making-lets-its-key-go — a person whose second face failed to finish may type another passphrase, and it holds the whole face.
 *
 * A standing vessel never reaches its floor, so nothing there sweeps a founding's unnamed key. The making stands here whole, over its
 * own seat, and fails where it lights the face's home: after the tree binds, before the ceremony names it.
 */
import { Repo } from "@automerge/automerge-repo";
import { expect, test } from "vitest";
import type { CustodyAsk } from "../src/browser-boot-custody.js";
import { heldUnnamedFace } from "../src/browser-face-custody.js";
import { makeBrowserFace, type FaceMakingSeat } from "../src/browser-face-making.js";
import { generateOrLoadBrowserVesselIdentity } from "../src/browser-vessel-identity.js";
import type { BrowserBootstrap } from "../src/open-browser-vessel.js";
import { testCardAsk } from "./test-face-card.js";

test("RED a second face that fails before its name asks again on the next try, and holds no key between; CONTROL: both tries reach the light", async () => {
  const idbName = `lares:test-failed-making:${crypto.randomUUID()}`;
  await generateOrLoadBrowserVesselIdentity(idbName);
  const asked: string[] = [];
  const typed = ["the first words", "some other words"];
  let lights = 0;
  const never = async (): Promise<never> => { throw new Error("the first bind's own route carries the ward"); };
  const seat: FaceMakingSeat = {
    idbName, repo: new Repo({}), vesselVerifyingKey: "ab".repeat(32), nexusPubkey: "ab".repeat(32), faceCard: testCardAsk,
    lightHome: async () => { lights++; throw new Error("the light went out"); },
    askCustody: async (q: CustodyAsk) => { asked.push(q.kind); return { kind: "passphrase", passphrase: typed[asked.length - 1]! }; },
    wardRouteFor: never, wardBindRouteFor: never,
  };
  const make = () => makeBrowserFace(seat, { first: false, name: "gecko", floor: {} as BrowserBootstrap, lay: async () => {} });
  await expect(make()).rejects.toThrow("the light went out");
  expect(heldUnnamedFace(idbName), "no key stays behind the failed making").toBeNull();
  await expect(make()).rejects.toThrow("the light went out");
  expect(asked).toEqual(["bind-first", "bind-first"]);
  expect(lights).toBe(2);
});
