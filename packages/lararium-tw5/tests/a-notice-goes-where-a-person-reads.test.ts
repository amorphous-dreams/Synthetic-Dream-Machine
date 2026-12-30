/**
 * a-notice-goes-where-a-person-reads — THE VESSEL'S NOTICES REACH A PAGE: a vessel that names where its people read a wiki lays the
 * notice there and wakes no island for it; each kind stands at a title of its own; and a page that reads the wiki through a port sees it.
 */
import { describe, expect, test } from "vitest";
import { deterministicDocUrl } from "@lararium/mesh/deterministic-doc";
import { makeVesselResidency, type VesselAlertVerbOpts, type VesselResidencyHooks } from "../src/vessel-residency-wiring.js";
import { islandSays, localFilter } from "../src/record-port-projection.js";
import { systemAlertTitle } from "../src/wiki-behavior.js";

const url = (): string => deterministicDocUrl("a-notice-goes");
type Tell = (wiki: string, message: string, cause?: string, kind?: string, instance?: { key?: string }) => void;

function rig(hooks: Partial<VesselResidencyHooks>, island = false) {
  const woke: string[] = [], took: string[] = [], parked: [string, VesselAlertVerbOpts][] = [];
  let tell: Tell = () => {};
  const pool = { has: (id: string) => island && id === "garden", knowsSpec: () => true, keptSpec: () => null, keptWikis: () => [], onSpecKept: () => () => {}, onPortsHeld: () => () => {}, registerSpec: () => {}, replaceSpec: async () => {},
    ensureWiki: async (id: string) => { woke.push(id); throw new Error("no engine here"); }, unmountWiki: async () => {}, forgetSpec: async () => {}, placeWikiVerb: async (id: string) => { took.push(id); return {}; } };
  const daemon = { resolveBinding: async () => ({ personalUrl: null, workingUrl: url() }), onEvictRequest: () => {}, onResidencyOp: () => {}, onGrantedVerb: () => {}, onWikiSeatsMoved: () => {}, onWikiAlert: (fn: Tell) => { tell = fn; }, daemonHandle: {} };
  makeVesselResidency(() => pool as never, { wikiActivationCap: 4, wikiHoldBudget: 3 }, { onUndeliverableAlert: (wiki, v) => { parked.push([wiki, v]); }, ...hooks })
    .wireToPool({ daemon: daemon as never, pool: pool as never, coreHash: "c0", islandUrl: url(), catalogHandle: { doc: () => ({ tiddlers: {} }), url: url() } as never });
  return { woke, took, parked, tell: (...said: Parameters<Tell>) => tell(...said) };
}

describe("a vessel's notice", () => {
  test("RED: it goes where the vessel says a person reads, wakes no island for it, and carries its kind", async () => {
    const laid: [string, VesselAlertVerbOpts][] = [];
    const r = rig({ deliverAlert: async (wiki, v) => { laid.push([wiki, v]); } });
    r.tell("garden", "a file refused", "ward", "disk-ward", { key: "ab12cd34" });
    await expect.poll(() => laid.length).toBe(1);
    expect(laid[0]![1].args).toMatchObject({ message: "a file refused", kind: "disk-ward", key: "ab12cd34" });
    expect([r.woke.includes("garden"), r.parked]).toEqual([false, []]);
  });

  test("RED: where nobody reads, it parks whole and wakes nothing; CONTROL: a wiki that runs takes it in its own live island", async () => {
    for (const hooks of [{ deliverAlert: async () => { throw new Error("no page shows garden"); } }, {}]) {
      const r = rig(hooks);
      r.tell("garden", "a file refused", "ward", "disk-ward");
      await expect.poll(() => r.parked.map(([wiki, v]) => [wiki, v.args["message"]])).toEqual([["garden", "a file refused"]]);
      expect(r.woke.includes("garden")).toBe(false);
    }
    const awake = rig({}, true);
    awake.tell("garden", "a file refused", "ward", "disk-ward");
    await expect.poll(() => awake.took).toEqual(["garden"]);
    expect(awake.parked).toEqual([]);
  });

  test("RED: a reboot notice waits for nobody, since opening the wiki is that reboot; CONTROL: a wiki that runs hears it", async () => {
    const r = rig({});
    r.tell("garden", "bag added"); r.tell("garden", "bag added", "add-bag", "reboot-pending"); r.tell("garden", "a file refused", "ward", "disk-ward");
    await expect.poll(() => r.parked.map(([, v]) => v.args["message"])).toEqual(["a file refused"]);
    const awake = rig({}, true);
    awake.tell("garden", "bag added");
    await expect.poll(() => awake.took).toEqual(["garden"]);
  });

  test("RED: every title the vessel speaks under crosses a port; CONTROL: other temporary titles stay home", () => {
    for (const title of [systemAlertTitle("reboot-pending"), systemAlertTitle("disk-ward", "ab12cd34"), systemAlertTitle("face-seated")]) {
      expect([title, islandSays(title)]).toEqual([title, true]);
    }
    for (const title of ["$:/temp/lares/alert/unrouted-save/Soup", "$:/temp/lares/alert/housekeeping", "$:/temp/search"]) expect([title, islandSays(title), localFilter(title)]).toEqual([title, false, true]);
  });
});
