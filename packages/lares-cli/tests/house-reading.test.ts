/** house-reading — does the house sleep, did it refuse, or can nobody tell: one reader every door asks. */
import { describe, expect, it } from "vitest";
import { readFault, readRefusal } from "../src/house-reading.js";
import { callPourAnswer } from "../src/outbox.js";
import { replayAnswer } from "../src/outbox-live.js";
import { OutcomeUnknown, UdsUnreachable } from "../src/local-connector.js";
import { SessionRefused } from "../src/session-connector.js";
import { DaemonUnreachable } from "../src/verb-call.js";
import { VesselKeyAbsent } from "../src/env.js";

describe("an outbox letter meets a house that does not stand yet", () => {
  it("a waking vessel holds no refusal: the letter waits", () => {
    expect(callPourAnswer({ ok: false, error: "vessel-waking: the house wakes and its early door holds no answer for this ask" }).state).toBe("waiting");
  });
});

describe("one reader: asleep, refused and unknown stay apart", () => {
  const session = (refusal: string) => new SessionRefused(refusal);
  it.each([
    [new DaemonUnreachable("/s"), "asleep"], [new UdsUnreachable("gone"), "asleep"], [new VesselKeyAbsent("no key"), "asleep"],
    [Object.assign(new Error("connect"), { code: "ECONNREFUSED" }), "asleep"], [session("recomposing"), "asleep"],
    [session("face-locked"), "refused"], [new OutcomeUnknown("put", "r"), "unknown"], [new Error("ENOENT: no vessel"), "unknown"], ["daemon-unreachable", "unknown"],
  ])("%s reads %s", (fault, read) => { expect(readFault(fault)).toBe(read); });

  it("a wiki unreached may be seating or absent: the letter waits, and nothing calls it refused", () => {
    expect(readRefusal("wiki-unreached: put")).toBe("unknown");
    expect(callPourAnswer({ ok: false, error: "wiki-unreached: put" }).state).toBe("waiting");
    expect(callPourAnswer({ ok: false, error: "cap-denied: no" }).state).toBe("refused");
  });

  it("a locked house judged nothing: the letter waits for the unlock", () => {
    expect(callPourAnswer({ ok: false, error: "vessel-locked: run `lares wear`" }).state).toBe("waiting");
    expect(replayAnswer(5, `${JSON.stringify({ ok: false, error: { code: "verb-error", message: "vessel-locked: run `lares wear`" } })}\n`, "").state).toBe("waiting");
  });
});

describe("a replayed line reads its exit and envelope, never its prose", () => {
  const envelope = (error: Record<string, unknown>) => `${JSON.stringify({ ok: false, error })}\n`;
  it.each([
    [1, "TypeError: daemon-unreachable is only words here", "owed"],
    [3, envelope({ code: "daemon-unreachable", message: "no lares daemon", dark: true }), "silent"],
    [6, envelope({ code: "queued", message: "queued" }), "silent"],
    [6, envelope({ code: "owed", message: "owed: the write landed" }), "owed"],
    // RED: a breath the house holds whole for a locked face leaves the tray, so no later pour leaves it there twice.
    [6, envelope({ code: "owed-at-home", message: "owed: the home face has the write queued under votum-1" }), "landed"],
    [3, envelope({ code: "wiki-unreached", message: "wiki-unreached: put" }), "waiting"],
    [5, envelope({ code: "cap-denied", message: "cap-denied: no" }), "refused"],
    [0, "", "landed"],
  ])("exit %s %s", (exit, stdout, state) => { expect(replayAnswer(exit, stdout, stdout).state).toBe(state); });
});
