/**
 * face-record-door — the vessel reads and writes a lit face's daemon-wiki record through the island's record doors.
 *
 *   D1  a read asks `tiddler-get` on `recipe: "default"` and hands the record's text on.
 *   D2  RED: a door that throws refuses `face-record-unread`; the read never answers as an absent record.
 *   D3  RED: an answer that names no record refuses `face-record-unread`.
 *   D4  CONTROL: an answer that says no record stands reads as absent.
 *   D5  RED: a read placed before the island answers places no ask until the island's word, and no clock ends the wait.
 *   D6  a write asks `tiddler-put`; a door that throws refuses `face-record-unwritten`.
 */
import { describe, expect, test, vi } from "vitest";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { HOLD_LIST_TITLE, readHoldList } from "../src/hold-list.js";
import { faceRecordDoor, FACE_RECORD_UNREAD, FACE_RECORD_UNWRITTEN } from "../src/face-record-door.js";

const now = async (): Promise<void> => {};
const reasonOf = async (run: Promise<unknown>): Promise<string | null> => {
  try { await run; return null; } catch (e: unknown) { return isVerbRefusal(e) ? e.reason : `other: ${String(e)}`; }
};

describe("the face record door", () => {
  test("D1: a read asks tiddler-get on the daemon wiki and hands the record's text on", async () => {
    const asked: Array<{ verb: string; args: Record<string, unknown> }> = [];
    const door = faceRecordDoor(async (verb, args) => { asked.push({ verb, args }); return { tiddler: { fields: { title: HOLD_LIST_TITLE, text: "[[notes]] [[yard]]" } } }; }, now);
    expect(readHoldList(await door.read(HOLD_LIST_TITLE))).toEqual(["notes", "yard"]);
    expect(asked).toEqual([{ verb: "tiddler-get", args: { recipe: "default", title: HOLD_LIST_TITLE, aperture: "arc" } }]);
  });

  test("D2 RED: a door that throws refuses by name and never reads as an empty record", async () => {
    const door = faceRecordDoor(async () => { throw new Error("daemon-restarting: the island re-opens"); }, now);
    const read = door.read(HOLD_LIST_TITLE);
    expect(await reasonOf(read)).toBe(FACE_RECORD_UNREAD);
    await expect(read).rejects.toThrow(/daemon-restarting: the island re-opens/);
  });

  test("D3 RED: an answer that names no record refuses by name", async () => {
    for (const answer of [undefined, null, {}, { tiddler: undefined }, { tiddler: "text" }, { tiddler: {} }]) {
      const door = faceRecordDoor(async () => answer, now);
      expect(await reasonOf(door.read(HOLD_LIST_TITLE)), JSON.stringify(answer)).toBe(FACE_RECORD_UNREAD);
    }
  });

  test("D4 CONTROL: an answer that says no record stands reads as absent, and a record with no text reads blank", async () => {
    expect(await faceRecordDoor(async () => ({ tiddler: null }), now).read(HOLD_LIST_TITLE)).toBeNull();
    expect(await faceRecordDoor(async () => ({ tiddler: { fields: { title: HOLD_LIST_TITLE } } }), now).read(HOLD_LIST_TITLE))
      .toEqual({ tiddler: { title: HOLD_LIST_TITLE, text: "" } });
  });

  test("D5 RED: a read placed before the island answers waits on the island's word, with no timer armed", async () => {
    vi.useFakeTimers();
    try {
      let answers!: () => void;
      const ready = new Promise<void>((resolve) => { answers = resolve; });
      let asked = 0;
      const door = faceRecordDoor(async () => { asked++; return { tiddler: { fields: { text: "[[notes]]" } } }; }, () => ready);
      let settled: unknown = "waiting";
      const read = door.read(HOLD_LIST_TITLE).then((r) => { settled = r; }, (e) => { settled = e; });
      await vi.advanceTimersByTimeAsync(3_600_000);
      expect(vi.getTimerCount(), "the wait armed a clock").toBe(0);
      expect(asked, "the ask left before the island answered").toBe(0);
      expect(settled).toBe("waiting");
      answers();
      await read;
      expect(asked).toBe(1);
      expect(readHoldList(settled as never)).toEqual(["notes"]);
    } finally { vi.useRealTimers(); }
  });

  test("D5b: an island that never answers verbs refuses the read by name", async () => {
    const door = faceRecordDoor(async () => ({ tiddler: null }), async () => { throw new Error("the daemon island faulted before its ea"); });
    expect(await reasonOf(door.read(HOLD_LIST_TITLE))).toBe(FACE_RECORD_UNREAD);
  });

  test("D6: a write asks tiddler-put, and a door that throws refuses by name", async () => {
    const asked: Array<{ verb: string; args: Record<string, unknown> }> = [];
    await faceRecordDoor(async (verb, args) => { asked.push({ verb, args }); return {}; }, now).write(HOLD_LIST_TITLE, "[[notes]]");
    expect(asked).toEqual([{ verb: "tiddler-put", args: { recipe: "default", title: HOLD_LIST_TITLE, text: "[[notes]]" } }]);
    expect(await reasonOf(faceRecordDoor(async () => { throw new Error("cap-denied"); }, now).write(HOLD_LIST_TITLE, ""))).toBe(FACE_RECORD_UNWRITTEN);
  });
});
