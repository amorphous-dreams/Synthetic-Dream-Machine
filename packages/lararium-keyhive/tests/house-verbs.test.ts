/**
 * house-verbs — one share, stood on either table: it waits for every light before it counts the lit faces, and the island that holds
 * the named wikis' engines hears of it once it landed, so the next ask composes over the seat the landing left.
 *
 * Which face an ask runs as, and what the island refuses ahead of the vessel, reads in the node suite
 * (`content-mounted-only`). What a landing writes reads in `share-apply.test.ts`.
 */
import { expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { VESSEL_STATE_HOME } from "@lararium/mesh/vessel-state";
import { MemoryTiddlerStore, VerbTable, type VerbContext } from "@lararium/tw5";
import { forwardHouseVerbs, movesASeat, standHouseVerbs, type HouseVerbPorts } from "../src/house-verbs.js";

const state = new CompositeStore();
state.addLayer({ bagId: VESSEL_STATE_HOME, store: new MemoryTiddlerStore(VESSEL_STATE_HOME), writable: true, defaultWritable: true });
const asked = { invocation: { requestId: "r1", action: "share-apply", args: {} }, asker: "cli", cap: async () => ({ ok: true }) } as unknown as VerbContext;

test("RED a share waits for every light, lands, and only then tells the engines' island — CONTROL: a listing waits on nothing", async () => {
  const steps: string[] = [], registry = new VerbTable();
  const auth = { placeVerifyingKey: "aa".repeat(32), registerBags: [] };
  standHouseVerbs(registry, {
    ctx: { vesselState: state }, auth, siblings: () => new Map(), stands: () => true,
    bindings: { callingFace: () => auth, seatWatchOf: () => ({ during: async (run: () => Promise<unknown>) => { steps.push("lands"); return run(); } }) },
    facesSettled: async () => { steps.push("lit"); }, answered: async (verb: string) => { steps.push(`answered ${verb}`); },
    post: () => {}, left: () => {}, asks: () => async () => ({}), onStop: () => {},
  } as unknown as HouseVerbPorts);
  await registry.get("share-list")!({}, asked);
  expect(steps.splice(0)).toEqual(["answered share-list"]);
  await registry.get("share-apply")!({ faces: [] }, asked);
  expect(steps).toEqual(["lit", "lands", "answered share-apply"]);
});

test("RED the same share handed to the vessel: this island's lights end first, and its engines hear once the vessel answered", async () => {
  const steps: string[] = [], registry = new VerbTable();
  forwardHouseVerbs(registry, {
    house: async (verb) => { steps.push(`vessel ${verb}`); return { ok: true }; },
    facesSettled: async () => { steps.push("lit"); }, answered: async (verb) => { steps.push(`answered ${verb}`); },
  });
  await registry.get("share-apply")!({ faces: [] }, asked);
  expect(steps).toEqual(["lit", "vessel share-apply", "answered share-apply"]);
});

test("a leave closes the named wikis' engines where it moved a seat, and a listing or a wish already met closes none", () => {
  expect(["left", "back", "already-left", "not-left"].filter((status) => movesASeat("leave-wiki", { status }))).toEqual(["left", "back"]);
  expect(movesASeat("leave-wiki", { left: [] })).toBe(false);
  expect([movesASeat("share-apply", {}), movesASeat("retire-wiki", { status: "retired" }), movesASeat("retire-wiki", { status: "kept" }), movesASeat("share-list", {})]).toEqual([true, true, false, false]);
});
