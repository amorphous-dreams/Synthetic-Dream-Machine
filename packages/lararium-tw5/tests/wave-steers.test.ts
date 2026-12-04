/**
 * wave-steers — the waves' one control act (lar:///engine.wave.steers) folds into a msg landing addressed to a repository branch;
 * a word outside the seven (hold and resume burned: a hand steps in by taking the wave lock), a head control with no branch, or a `to` that names no repository branch refuses with its cure.
 */
import { describe, expect, test } from "vitest";

import { MSG_CALL_SEATS, WAVE_CONTROLS, WAVE_STEERS_ADDRESS } from "../src/msg-verbs.js";

const REPO = "github.com/amorphous-dreams/Synthetic-Dream-Machine@develop";
const fold = (args: Record<string, unknown>): Record<string, unknown> => {
  const seat = MSG_CALL_SEATS[WAVE_STEERS_ADDRESS]!;
  expect(seat.verb).toBe("msg");
  return seat.fold!(args);
};

describe("engine.wave.steers", () => {
  test("a control lands as a msg to the repository branch, its note naming the word and the head", () => {
    expect(fold({ stream: "lares-alpha#00001", to: REPO, control: "take" })).toEqual({ stream: "lares-alpha#00001", to: REPO, note: "control take" });
    expect(fold({ stream: "skein#1", to: REPO, control: "bounce", branch: "spirit/x" })).toEqual({ stream: "skein#1", to: REPO, note: "control bounce spirit/x", about: "spirit/x" });
    expect(WAVE_CONTROLS).toEqual(["take", "finish", "alone", "bounce", "raise", "hold-raise", "release-raise"]);
  });

  test("refusals name their cure: an unknown word, a head control with no branch, a to that names no repository branch", () => {
    expect(() => fold({ stream: "skein#1", to: REPO, control: "explode" })).toThrow(/names no wave control/);
    expect(() => fold({ stream: "skein#1", to: REPO, control: "hold" })).toThrow(/names no wave control.*takes the wave.s own lock/);
    expect(() => fold({ stream: "skein#1", to: REPO, control: "resume" })).toThrow(/names no wave control/);
    expect(() => fold({ stream: "skein#1", to: REPO, control: "finish" })).toThrow(/names the head's branch/);
    expect(() => fold({ stream: "skein#1", to: "lares-alpha#00001", control: "take" })).toThrow(/reads no repository branch/);
    try { fold({ stream: "skein#1", to: REPO, control: "alone" }); } catch (e) { expect((e as { reason?: string }).reason).toBe("wave-control-branch"); }
  });
});
