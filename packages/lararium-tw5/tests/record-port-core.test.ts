import { describe, expect, it, test, vi } from "vitest";
import { createPortLog, createTxLedger, transactionDigest, validateTx, type PortRecord } from "../src/record-port-log.js";
import { applyLoad, load, localFilter, projectRecord, shapeId } from "../src/record-port-projection.js";
import { PresenceTracker, type PresenceMessage } from "../src/record-port-presence.js";
import { gateInvoke } from "../src/record-port-invoke-gate.js";

const shape = { width: "full" as const, localFilter: ["local"], fields: ["text", "tags"] };
const record = (title: string, text = title): PortRecord => ({ title, fields: { text } });

describe("record port log", () => {
  test("in-flight-window-full reads 128 genuinely unanswered writes; CONTROL: an answered slot admits the next", () => {
    const ledger = createTxLedger();
    for (let index = 0; index < 128; index++) ledger.begin(`held-${index}`, ["bag"], `digest-${index}`);
    expect(() => ledger.begin("overflow", ["bag"], "digest-overflow")).toThrow("in-flight-window-full");
    ledger.recordApplied("held-0", "bag");
    ledger.answer("held-0");
    expect(ledger.begin("overflow", ["bag"], "digest-overflow").pending).toEqual(["bag"]);
  });
  test("txid-payload-mismatch binds ordered canonical payload; CONTROL: reordered field keys resume", () => {
    const ledger = createPortLog({ bootNonce: "boot", lagByteBudget: 1000 }).ledger;
    const original = transactionDigest([
      { title: "A", fields: { text: "one" } }, { title: "B", fields: { text: "two", tags: "x" }, bag: "second" },
    ]);
    ledger.begin("tx", ["(default)", "second"], original);
    ledger.recordApplied("tx", "(default)");
    ledger.answer("tx", ["second"]);
    const changed = transactionDigest([
      { title: "A", fields: { text: "one" } }, { title: "B", fields: { text: "changed", tags: "x" }, bag: "second" },
    ]);
    expect(() => ledger.begin("tx", ["(default)", "second"], changed)).toThrow("txid-payload-mismatch");
    const canonical = transactionDigest([
      { title: "A", fields: { text: "one" } }, { title: "B", fields: { tags: "x", text: "two" }, bag: "second" },
    ]);
    expect(canonical).toBe(original);
    expect(ledger.begin("tx", ["(default)", "second"], canonical).pending).toEqual(["second"]);
  });
  test("canonical shape hash drives log cursors; CONTROL: same shape resumes", () => {
    const log = createPortLog({ bootNonce: "boot", lagByteBudget: 1000 });
    expect(log.cursorOf(shape, 0)).toBe(`boot.${shapeId(shape)}.0`);
    expect(log.changesSince(log.cursorOf(shape, 0), shape)).toMatchObject({ entries: [] });
  });
  test("port-write-refused-whole; CONTROL: a bounded batch passes validation", () => {
    const log = createPortLog({ bootNonce: "boot", lagByteBudget: 10000 });
    expect(log.appendValidated([record("too-big", "x".repeat(100))], ["tx"], { maxRecordBytes: 80, maxBatchBytes: 200 })).toEqual({ refused: "record-too-large" });
    expect(log.appendValidated([record("a", "x".repeat(30)), record("b", "x".repeat(30))], ["tx"], { maxRecordBytes: 100, maxBatchBytes: 80 })).toEqual({ refused: "batch-too-large" });
    expect(log.headSeq).toBe(0);
    expect(validateTx([record("small")], { maxRecordBytes: 100, maxBatchBytes: 100 })).toEqual({ accepted: true });
    expect(log.appendValidated([record("small")], ["tx"], { maxRecordBytes: 100, maxBatchBytes: 100 })).toMatchObject({ accepted: true, seq: 1 });
  });

  test("port-write-partial-resumes; CONTROL: an applied family stays applied", () => {
    const log = createPortLog({ bootNonce: "boot", lagByteBudget: 10000 });
    log.ledger.begin("tx", ["a", "b"], "payload-ab");
    log.ledger.recordApplied("tx", "a");
    expect(log.ledger.answer("tx", ["b"])).toEqual({ txId: "tx", status: "partial", applied: ["a"], failed: ["b"] });
    expect(log.ledger.begin("tx", ["a", "b"], "payload-ab").pending).toEqual(["b"]);
    log.ledger.recordApplied("tx", "b");
    expect(log.ledger.answer("tx").status).toBe("applied");
    expect(log.ledger.begin("tx", ["a", "b"], "payload-ab").pending).toEqual([]);
  });

  test("ledger-discard-releases-unapplied-slot; CONTROL: applied family remains resumable", () => {
    const ledger = createPortLog({ bootNonce: "boot", lagByteBudget: 10000 }).ledger;
    ledger.begin("refused", ["a"], "payload-refused");
    expect(ledger.discard("refused")).toBe(true);
    expect(ledger.has("refused")).toBe(false);
    ledger.begin("partial", ["a", "b"], "payload-partial");
    ledger.recordApplied("partial", "a");
    expect(ledger.discard("partial")).toBe(false);
    expect(ledger.begin("partial", ["a", "b"], "payload-partial").pending).toEqual(["b"]);
  });

  test("port-partial-visible-by-txid; CONTROL: one family appends contiguous entry sequences", () => {
    const log = createPortLog({ bootNonce: "boot", lagByteBudget: 10000 });
    log.append([record("a"), record("b")], ["tx"]);
    log.append([record("c")], ["tx"]);
    const result = log.changesSince(log.cursorOf(shape, 0), shape);
    expect("entries" in result && result.entries.map((entry) => [entry.seq, entry.causedBy])).toEqual([[1, ["tx"]], [2, ["tx"]], [3, ["tx"]]]);
  });

  test("port-snapshot-base-is-stable; CONTROL: no change gives a complete plain snapshot", () => {
    const log = createPortLog({ bootNonce: "boot", retainEntries: 1, lagByteBudget: 10000 });
    log.append([record("a"), record("b")], []);
    const snap = log.openSnapshot(shape, [{ ...record("a"), seq: 1 }, { ...record("b"), seq: 2 }], 1000);
    expect(snap.baseSeq).toBe(2);
    expect(snap.chunks.flatMap((chunk) => chunk.records.map((r) => r.title))).toEqual(["a", "b"]);
    log.append([record("c")], []);
    expect(log.floorSeq).toBeLessThanOrEqual(2);
    log.finishSnapshot(snap.snapshotId);
    expect(log.floorSeq).toBe(2);
  });

  test("port-snapshot-changed-record-arrives-once; CONTROL: unchanged record stays in transfer", () => {
    const log = createPortLog({ bootNonce: "boot", lagByteBudget: 10000 });
    log.append([record("changed"), record("steady")], []);
    const snap = log.openSnapshot(shape, [{ ...record("changed"), seq: 1 }, { ...record("steady"), seq: 2 }], 1000);
    log.append([record("changed", "new")], []);
    expect(snap.chunks.flatMap((chunk) => chunk.records.map((r) => r.title))).toEqual(["steady"]);
    const delta = log.changesSince(log.cursorOf(shape, snap.baseSeq), shape);
    expect("entries" in delta && delta.entries.map((r) => r.title)).toEqual(["changed"]);
  });

  test("concurrent snapshot pins protect each open; CONTROL: finishing both permits compaction", () => {
    const log = createPortLog({ bootNonce: "boot", retainEntries: 1, lagByteBudget: 10000 });
    log.append([record("a")], []);
    const first = log.openSnapshot(shape, [{ ...record("a"), seq: 1 }], 1000);
    const second = log.openSnapshot(shape, [{ ...record("a"), seq: 1 }], 1000);
    log.append([record("b"), record("c")], []);
    log.finishSnapshot(first.snapshotId);
    expect(log.floorSeq).toBe(1);
    log.finishSnapshot(second.snapshotId);
    expect(log.floorSeq).toBe(2);
  });

  test("port-cursor-reset-on-expiry; CONTROL: cursor inside retention resumes", () => {
    const log = createPortLog({ bootNonce: "new", retainEntries: 1, lagByteBudget: 10000 });
    log.append([record("a"), record("b")], []);
    expect(log.changesSince(log.cursorOf(shape, 0), shape)).toMatchObject({ reset: { reason: "compacted" } });
    expect(log.changesSince("old." + log.shapeId(shape) + ".1", shape)).toMatchObject({ reset: { reason: "island-restarted" } });
    expect(log.changesSince(log.cursorOf(shape, 1), shape)).toMatchObject({ entries: [{ title: "b", seq: 2 }] });
  });

  test("port-tombstone-then-compaction-resets; CONTROL: tombstone in range arrives as delete", () => {
    const log = createPortLog({ bootNonce: "boot", retainEntries: 1, lagByteBudget: 10000 });
    log.append([{ title: "gone", fields: {}, deleted: true }], []);
    expect(log.changesSince(log.cursorOf(shape, 0), shape)).toMatchObject({ entries: [{ title: "gone", deleted: true, seq: 1 }] });
    log.append([record("next")], []);
    expect(log.changesSince(log.cursorOf(shape, 0), shape)).toMatchObject({ reset: { reason: "compacted" } });
  });

  test("lagged reset; CONTROL: small backlog delivers changes", () => {
    const log = createPortLog({ bootNonce: "boot", lagByteBudget: 90 });
    const cursor = log.cursorOf(shape, 0);
    log.append([record("a")], []);
    expect(log.changesSince(cursor, shape)).toHaveProperty("entries");
    log.append([record("b", "x".repeat(100))], []);
    expect(log.changesSince(cursor, shape)).toMatchObject({ reset: { reason: "lagged" } });
  });
});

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
  it("port-presence-close", () => {
    const t = new PresenceTracker(); t.update("a-port", a); t.close("a-port");
    expect(t.snapshotFor("new")).toEqual([]);
  });
  it("port-presence-transport-gone", () => {
    const t = new PresenceTracker(); t.update("a-port", a); t.transportGone("a-port");
    expect(t.snapshotFor("new")).toEqual([]);
  });
  it("port-presence-supersede", () => {
    const t = new PresenceTracker(); t.update("old", a); t.supersede("a", "new");
    expect(t.snapshotFor("new")).toEqual([]);
    expect(t.update("new", { ...a, beat: 1 })).toBe(true);
    expect(t.update("old", { ...a, beat: 2 })).toBe(false);
  });
  it("port-presence-retired-id-reopens; CONTROL: retirement rejects stale presence until open", () => {
    const t = new PresenceTracker();
    t.update("old", a);
    t.supersede("a", "new");
    expect(t.update("old", { ...a, beat: 2 })).toBe(false);
    t.close("new");
    t.open("old");
    expect(t.update("old", { ...a, beat: 3 })).toBe(true);
    expect(t.snapshotFor("peer")).toEqual([{ ...a, beat: 3 }]);
  });
  it("a dropped superseded port releases its retired marker; CONTROL: a live retired port stays blocked", () => {
    const t = new PresenceTracker();
    t.update("old", a);
    t.supersede("a", "new");
    expect(t.update("old", { ...a, beat: 2 })).toBe(false);
    const retired = (t as unknown as { retiredPorts: Set<string> }).retiredPorts;
    expect(retired.has("old")).toBe(true);
    t.close("old");
    expect(retired.size).toBe(0);
    expect(t.update("old", { ...a, beat: 3 })).toBe(true);
  });
  it("port-presence-reconnect-full-set", () => {
    const t = new PresenceTracker(); t.update("a-port", a); t.update("b-port", b);
    expect(t.snapshotFor("new")).toEqual([a, b]);
    expect(t.update("a-port", { ...a, beat: 0 })).toBe(false);
  });
  it("port-presence-gone-fans-out", () => {
    const t = new PresenceTracker(); const x: PresenceMessage[] = []; const y: PresenceMessage[] = [];
    t.subscribe(message => x.push(message)); t.subscribe(message => y.push(message));
    t.update("a-port", a); t.close("a-port");
    expect(x.at(-1)).toEqual({ actorKey: "a", gone: true });
    expect(y.at(-1)).toEqual({ actorKey: "a", gone: true });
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
  const record = { title: "Ordinary", seq: 7, fields: { text: "body", tags: ["x"], modified: "m", type: "text/plain", caption: "c", custom: "yes" } };
  it("port-skinny-then-load", () => {
    const skinny = projectRecord(record, { width: "skinny" });
    expect(skinny.fields).not.toHaveProperty("text");
    expect(skinny.omitted).toContain("text");
    expect(applyLoad(skinny, load(record, ["text"])).fields.text).toBe("body");
  });
  it("port-storylist-stays-local with ordinary and full-width controls", () => {
    expect(localFilter("$:/StoryList")).toBe(true);
    expect(localFilter("$:/HistoryList")).toBe(true);
    for (const root of ["state", "temp", "status"]) expect(localFilter(`$:/${root}/x`)).toBe(true);
    expect(localFilter("$:/info/browser/x")).toBe(true);
    expect(localFilter("Ordinary")).toBe(false);
    expect(projectRecord(record, { width: "full" }).fields).toEqual(record.fields);
  });
  it("port-skinny-omitted-vs-deleted", () => {
    const skinny = projectRecord(record, { width: "skinny" });
    expect(skinny.omitted).toContain("custom");
    expect(skinny.omitted).not.toContain("deletedField");
    expect(skinny.fields).not.toHaveProperty("deletedField");
  });
  it("port-load-stale-never-overwrites", () => {
    const held = projectRecord({ ...record, seq: 8, fields: { text: "new" } }, { width: "full" });
    expect(applyLoad(held, load(record, ["text"]))).toBe(held);
  });
  it("shapeId changes with width and localFilter", () => {
    const full = shapeId({ width: "full", localFilter: ["a"] });
    expect(full).not.toBe(shapeId({ width: "skinny", localFilter: ["a"] }));
    expect(full).not.toBe(shapeId({ width: "full", localFilter: ["b"] }));
    expect(full).toBe(shapeId({ localFilter: ["a"], width: "full" }));
  });
});

describe("invoke gate", () => {
  const req = { provenFace: {}, renderCursor: "r1", affordanceId: "a0" };
  const invokeActions = vi.fn(() => "ran");
  const currentRenderCursor = () => "r1";
  it("non-admin-invoke-refused", () => {
    invokeActions.mockClear();
    expect(gateInvoke(req, { authority: () => ({ allowed: false, reason: "no-authority" }), currentRenderCursor, invokeActions })).toEqual({ invoked: false, reason: "no-authority" });
    expect(invokeActions).not.toHaveBeenCalled();
  });
  it("ask-invoke-stale-cursor-refused", () => {
    expect(gateInvoke({ ...req, renderCursor: "old" }, { authority: () => ({ allowed: true }), currentRenderCursor, invokeActions })).toEqual({ invoked: false, reason: "stale-cursor" });
  });
  it("invoke-authority-rechecked-at-run", () => {
    let allowed = true;
    const authority = () => allowed ? { allowed: true as const } : { allowed: false as const, reason: "no-authority" };
    expect(gateInvoke(req, { authority, currentRenderCursor, invokeActions }).invoked).toBe(true);
    allowed = false;
    expect(gateInvoke(req, { authority, currentRenderCursor, invokeActions })).toEqual({ invoked: false, reason: "no-authority" });
  });
  it("control: admin invokes exactly once", () => {
    invokeActions.mockClear();
    expect(gateInvoke(req, { authority: () => ({ allowed: true }), currentRenderCursor, invokeActions })).toEqual({ invoked: true, value: "ran" });
    expect(invokeActions).toHaveBeenCalledTimes(1);
  });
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
