import { describe, expect, it, vi } from "vitest";
import { load, localFilter, portBatches, projectRecord } from "../src/record-port-projection.js";
import { PresenceTracker } from "../src/record-port-presence.js";
import { gateInvoke } from "../src/record-port-invoke-gate.js";

describe("clockless presence", () => {
  const a = { actorKey: "a", beat: 1, state: "here" };
  const b = { actorKey: "b", beat: 1, state: "here" };
  it("port-presence-expires on a single remaining peer's beat", () => {
    const tracker = new PresenceTracker(2);
    tracker.update("a-port", a); tracker.update("b-port", b);
    tracker.update("b-port", { ...b, beat: 2 });
    tracker.update("b-port", { ...b, beat: 3 });
    expect(tracker.snapshotFor("new").map(p => p.actorKey)).toEqual(["b"]);
  });
  it("port-presence-reconnect-full-set", () => {
    const t = new PresenceTracker(); t.update("a-port", a); t.update("b-port", b);
    expect(t.snapshotFor("new")).toEqual([a, b]);
    expect(t.update("a-port", { ...a, beat: 0 })).toBe(false);
  });
  it("control: refresh inside window keeps entry", () => {
    const t = new PresenceTracker(2); t.update("a-port", a); t.update("a-port", { ...a, beat: 2 });
    t.update("b-port", b);
    expect(t.snapshotFor("new").map(p => p.actorKey)).toContain("a");
  });
  it("as of the last round: no spontaneous lapse", () => {
    const t = new PresenceTracker(1); t.update("a-port", a);
    expect(t.snapshotFor("new")).toEqual([a]);
    t.update("b-port", b);
    expect(t.snapshotFor("new")).toContainEqual(a);
    t.update("b-port", { ...b, beat: 2 });
    expect(t.snapshotFor("new")).not.toContainEqual(a);
  });
});

describe("record projection", () => {
  const record = { title: "Ordinary", fields: { text: "body", tags: ["x"], modified: "m", type: "text/plain", caption: "c", custom: "yes" } };
  it("port-skinny-then-load", () => {
    const skinny = projectRecord(record, { width: "skinny" });
    expect(skinny.fields).not.toHaveProperty("text");
    expect(skinny.omitted).toContain("text");
    expect([load(record, ["text"]).fields, load(record).fields]).toEqual([{ text: "body" }, record.fields]);
  });
  it("port-storylist-stays-local with ordinary and full-width controls", () => {
    expect(localFilter("$:/StoryList")).toBe(true);
    expect(localFilter("$:/HistoryList")).toBe(true);
    for (const root of ["state", "temp", "status"]) expect(localFilter(`$:/${root}/x`)).toBe(true);
    expect(localFilter("$:/info/browser/x")).toBe(true);
    expect(localFilter("Ordinary")).toBe(false);
    expect(projectRecord(record, { width: "full" }).fields).toEqual(record.fields);
  });
  it("a message carries what one reader takes: batches cut by weight and by count, in order, and a record past the weight goes alone", () => {
    expect(portBatches(["a".repeat(40), "b".repeat(40), "c".repeat(400), "d"], 100).map((batch) => batch.map((text) => text[0]))).toEqual([["a", "b"], ["c"], ["d"]]);
    expect(portBatches(Array.from({ length: 5000 }, (_, i) => i), 1e6).map((batch) => batch.length)).toEqual([4096, 904]);
    expect(portBatches([], 100)).toEqual([]);
  });
  it("port-skinny-omitted-vs-deleted", () => {
    const skinny = projectRecord(record, { width: "skinny" });
    expect(skinny.omitted).toContain("custom");
    expect(skinny.omitted).not.toContain("deletedField");
    expect(skinny.fields).not.toHaveProperty("deletedField");
  });
});

describe("invoke gate", () => {
  const req = { provenFace: {}, renderCursor: "r1", affordanceId: "a0" };
  const invokeActions = vi.fn(() => "ran");
  const currentRenderCursor = () => "r1";
  it("control: default composition refuses no-authority", () => {
    expect(gateInvoke(req, { currentRenderCursor, invokeActions })).toEqual({ invoked: false, reason: "no-authority" });
    expect(gateInvoke({ renderCursor: "r1", affordanceId: "a0" }, { currentRenderCursor, invokeActions })).toEqual({ invoked: false, reason: "no-authority" });
  });
  it("non-admin never learns freshness", () => {
    const cursor = vi.fn(() => "new");
    expect(gateInvoke({ ...req, renderCursor: "old" }, { authority: () => ({ allowed: false, reason: "no-authority" }), currentRenderCursor: cursor, invokeActions })).toEqual({ invoked: false, reason: "no-authority" });
    expect(cursor).not.toHaveBeenCalled();
  });
  it("bare requestedBy cannot supply a proven face", () => {
    expect(gateInvoke({ renderCursor: "r1", affordanceId: "a0" }, { authority: () => ({ allowed: true }), currentRenderCursor, invokeActions })).toEqual({ invoked: false, reason: "no-proven-face" });
  });
});
