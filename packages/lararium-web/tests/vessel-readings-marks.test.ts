/**
 * vessel-readings-marks — the two marks a keeper waits on: the story river painted, or something faulted.
 * `painted()` answers the first of them; the phases tiddler keeps both.
 */
import { expect, test } from "vitest";
import { islandFaultPhase } from "@lararium/mesh/lararium-vessel";
import { PHASES_TITLE, makeVesselReadings } from "../src/page/vessel-readings.js";

function rig() {
  const store = new Map<string, Record<string, unknown>>();
  const engine = { wiki: { addTiddler: (t: unknown) => { const f = (t as { fields: Record<string, unknown> }).fields; store.set(String(f["title"]), f); } }, Tiddler: class { constructor(readonly fields: Record<string, unknown>) {} }, written: () => [...store.values()] };
  const readings = makeVesselReadings(() => 7);
  const phases = () => JSON.parse(String(store.get(PHASES_TITLE)?.["text"] ?? "[]")) as Array<Record<string, unknown>>;
  return { readings, engine, phases };
}
const phase = (p: string) => ({ kind: "phase", phase: p }) as never;

test("RED: the paint marks once in the phases tiddler and settles the promise with { painted: true }", async () => {
  const r = rig();
  r.readings.hear(phase("live"));
  r.readings.seat(r.engine as never);
  r.readings.paint();
  r.readings.paint();
  expect(r.phases()).toEqual([{ p: "live", ms: 7 }, { p: "painted", ms: 7 }]);
  expect(await r.readings.painted()).toEqual({ painted: true });
});

test("RED: an island's fault marks the wiki and the error's first line, and settles the promise with { fault }", async () => {
  const r = rig();
  r.readings.seat(r.engine as never);
  r.readings.hear(phase(islandFaultPhase("lar:///ha.ka.ba/wikis/herm", "manifest handler threw: TypeError: x.append is not a function\n  at render")));
  expect(r.phases()).toEqual([{ p: "fault", wiki: "lar:///ha.ka.ba/wikis/herm", error: "manifest handler threw: TypeError: x.append is not a function", ms: 7 }]);
  expect(await r.readings.painted()).toEqual({ fault: { wiki: "lar:///ha.ka.ba/wikis/herm", error: "manifest handler threw: TypeError: x.append is not a function" } });
  // A paint after the fault still marks; the promise keeps the word that landed first.
  r.readings.paint();
  expect(r.phases().map((p) => p["p"])).toEqual(["fault", "painted"]);
  expect(await r.readings.painted()).toHaveProperty("fault");
});

test("RED: the page's own wiki failing to stand, and a vessel that ends, each settle the promise with { fault }", async () => {
  const own = rig();
  own.readings.fault("lar:///ha.ka.ba/wikis/herm", "port-gone:island-down\nmore");
  expect(await own.readings.painted()).toEqual({ fault: { wiki: "lar:///ha.ka.ba/wikis/herm", error: "port-gone:island-down" } });
  const ended = rig();
  ended.readings.hear({ kind: "ended", stage: "seed", why: "no seed served" } as never);
  expect(await ended.readings.painted()).toEqual({ fault: { wiki: "vessel (seed)", error: "no seed served" } });
});

test("RED: the face reading says whether a face stands worn, and no tiddler carries its group id", () => {
  const r = rig();
  r.readings.seat(r.engine as never);
  const group = "c3".repeat(16);
  r.readings.hear({ kind: "status", status: { face: group } } as never);
  expect(r.readings.readings()).toEqual([{ k: "face", v: "worn" }]);
  expect(JSON.stringify(r.engine.written())).not.toContain(group);
});
