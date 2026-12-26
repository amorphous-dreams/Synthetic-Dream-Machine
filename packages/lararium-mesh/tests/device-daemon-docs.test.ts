/**
 * device-daemon-docs — which documents this device holds for which owner. A group's slot answers to that group while it stands
 * lit, a face's canon to its relation; the floor's registry rests in the daemon document; a later entry never re-files a document.
 */
import { VESSEL_STATE_HOME } from "../src/vessel-state.js";
import { describe, expect, test } from "vitest";
import { ANSWER_HOME_ID, DAEMON_BAG_ID, daemonFaceCanonBag, deviceDaemonDocs, floorDaemonSlotTitle, floorLiftedTitle, floorOnlyDocIds, isFloorRegistryTitle, makeVesselOnlyDocs, floorSlotOf, floorSlotTitle, emptyLarDoc, storedLarRecord, wikiSlotUri, type LarDoc, type LitDeviceFaces } from "../src/index.js";

const WORKING = wikiSlotUri("daemon", "working");
const G1 = "group-one", G2 = "group-two";
const F1 = "11111111-1111-4111-8111-111111111111";
const one = (group: string, relation: string | null = null) => ({ group, relation, face: null });

function control(entries: Record<string, string>): LarDoc {
  const doc = emptyLarDoc();
  for (const [title, id] of Object.entries(entries)) doc.tiddlers[title] = storedLarRecord(title, { text: `automerge:${id}` }, "test");
  return doc as LarDoc;
}
const slot = (group: string, kind = "working") => `${VESSEL_STATE_HOME}/daemon-slot/${kind}/${encodeURIComponent(group)}`;
/** The place's daemon document, carrying floor tiddlers. */
const daemon = control;

describe("a device daemon document files under its owner", () => {
  test("a group's slot and a face's canon answer only while their owner stands lit, and the first owner keeps them", () => {
    const docs = deviceDaemonDocs();
    docs.announced(WORKING, "g1-doc");
    expect(docs.docsOf(WORKING, [one(G1)]), "announced, not yet named").toEqual([]);
    docs.readState(control({ [slot(G1)]: "g1-doc", [slot(G2)]: "g2-doc", [`${VESSEL_STATE_HOME}/daemon-canon/${F1}`]: "canon-1" }));
    const both: LitDeviceFaces = [one(G1, F1), one(G2)];
    expect(docs.docsOf(WORKING, both).sort()).toEqual(["g1-doc", "g2-doc"]);
    expect(docs.docsOf(WORKING, [one(G2)])).toEqual(["g2-doc"]);
    expect(docs.docsOf(daemonFaceCanonBag(F1), both)).toEqual(["canon-1"]);
    expect(docs.readState(control({ [slot(G2, "draft")]: "g1-doc" }))).toBe(false);
    expect(docs.readFloor(daemon({ [floorDaemonSlotTitle("working")]: "g1-doc" }))).toBe(false);
    expect(docs.docsOf(WORKING, [one(G1)])).toEqual(["g1-doc"]);
  });
  test("V1b: a floor-slot tiddler reads its wiki and kind back, and a torn title names none", () => {
    expect(floorSlotOf(floorSlotTitle("my wiki/β", "working"))).toEqual({ slug: "my wiki/β", kind: "working" });
    expect(floorSlotOf(`${DAEMON_BAG_ID}/floor/slot/garden`)).toBeNull();
    expect(floorSlotOf(floorDaemonSlotTitle("working"))).toBeNull();
    expect(floorSlotOf(`${ANSWER_HOME_ID}/floor-slot/garden/working`), "no answer tiddler names a floor slot").toBeNull();
    expect(isFloorRegistryTitle(floorSlotTitle("garden", "working")) && isFloorRegistryTitle(floorDaemonSlotTitle("draft"))).toBe(true);
    expect(floorSlotTitle("garden", "working").startsWith(`${DAEMON_BAG_ID}/`), "the registry rests in the daemon document").toBe(true);
  });
});

describe("a veil floor's wiki slot reaches the house's wiki islands; a daemon device slot never does", () => {
  test("RED V1c: floorWiki reads true for an announced or named floor wiki slot, false for every daemon slot and group document", () => {
    const docs = deviceDaemonDocs();
    const GARDEN = wikiSlotUri("garden", "working");
    docs.announced(GARDEN, "garden-floor");
    expect(docs.floorWiki("garden-floor"), "announced, not yet named").toBe(true);
    docs.readFloor(daemon({ [floorSlotTitle("garden", "working")]: "garden-floor", [floorDaemonSlotTitle("working")]: "daemon-floor" }));
    docs.readState(control({ [slot(G1)]: "group-doc" }));
    expect(docs.floorWiki("garden-floor")).toBe(true);
    expect(docs.floorWiki("daemon-floor"), "the daemon wiki's floor slot stays with the daemon island").toBe(false);
    expect(docs.floorWiki("group-doc")).toBe(false);
    expect(docs.floorWiki("unknown")).toBe(false);
  });

  test("the Lift releases a floor wiki's canon, and a stale floor tiddler never files it again", () => {
    const docs = deviceDaemonDocs();
    const tiddler = daemon({ [floorSlotTitle("tabs", "canon")]: "tabs-canon", [floorDaemonSlotTitle("working")]: "floor-memory" });
    docs.readFloor(tiddler);
    expect(docs.floorWiki("tabs-canon")).toBe(true);
    expect(docs.release("tabs-canon")).toBe("lar:///ha.ka.ba/bags/tabs");
    expect([docs.has("tabs-canon"), docs.floorWiki("tabs-canon")]).toEqual([false, false]);
    expect(docs.readFloor(tiddler)).toBe(false);
    expect(docs.announced("lar:///ha.ka.ba/bags/tabs", "tabs-canon")).toBe(false);
    for (const id of ["tabs-canon", "floor-memory", "unknown"]) expect(docs.release(id)).toBeNull();
  });
});

describe("the floor's registry stands with no control document", () => {
  test("floor documents stay vessel-only off the daemon document alone", () => {
    const tiddlers = daemon({ [floorSlotTitle("garden", "working")]: "garden-floor", [floorSlotTitle("tabs", "canon")]: "tabs-canon", [floorDaemonSlotTitle("working")]: "daemon-floor", [`${DAEMON_BAG_ID}/hearth/daemon-url`]: "not-a-floor-mount" });
    expect(floorOnlyDocIds(tiddlers)).toEqual(new Set(["garden-floor", "tabs-canon", "daemon-floor"]));
    const only = makeVesselOnlyDocs();
    expect(only.refresh(null, null)).toBe(false);
    expect(only.refreshFloor(tiddlers)).toBe(true);
    expect(["garden-floor", "tabs-canon", "daemon-floor", "not-a-floor-mount"].map((id) => only.has(id))).toEqual([true, true, true, false]);
    only.refresh(null, null);
    expect(only.has("garden-floor"), "a control read that names nothing drops no floor name").toBe(true);
    expect(only.refreshFloor(tiddlers)).toBe(false);
  });

  test("a floor document a face lifted keeps its reach until it burns", () => {
    const docs = deviceDaemonDocs();
    const lifted = daemon({ [floorLiftedTitle(G1, "garden-floor")]: "garden-floor", [floorLiftedTitle(G1, "memory-floor")]: "memory-floor", [floorLiftedTitle(G1, "bound-floor")]: "bound-floor" });
    const says = (id: string, slotName: string) => { (lifted.tiddlers[floorLiftedTitle(G1, id)] as unknown as { tiddler: Record<string, string> }).tiddler["floor-slot"] = slotName; };
    says("garden-floor", "garden/personal"); says("memory-floor", "daemon/working");
    expect(docs.readFloor(lifted)).toBe(true);
    expect([docs.floorWiki("garden-floor"), docs.floorWiki("memory-floor")], "a wiki island still reaches its own old layer").toEqual([true, false]);
    expect(docs.has("bound-floor")).toBe(false);
    expect(floorOnlyDocIds(lifted)).toEqual(new Set(["garden-floor", "memory-floor"]));
  });
});
