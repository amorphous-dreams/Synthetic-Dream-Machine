/**
 * realm-feed slot values — one reader for two kinds of board.
 *
 * On a vessel's own bag the bag answers for its writer, so a slot holds a bare epoch. On a board many hands write, a slot carries its
 * writer's seal beside the epoch.
 */
import { describe, it, expect } from "vitest";
import {
  realmFeedSlotValue, readRealmFeedSlot, cabalRealmMaintenanceProvenance,
} from "../src/cabal-realm-clock.js";
import { realmFeedSlotUri } from "../src/cabal-realm.js";

const REALM = "0x" + "cd".repeat(32);
const A = "0x" + "a1".repeat(32);
const B = "0x" + "b2".repeat(32);

describe("realm-feed slot values — one fold, two spellings", () => {
  it("★ an unsealed roll writes a BARE integer ★", () => {
    expect(realmFeedSlotValue({ epoch: 4 })).toBe("4");
  });

  it("★ a sealed roll carries its signature ★", () => {
    const v = realmFeedSlotValue({ epoch: 4, sig: "ab".repeat(32) });
    expect(readRealmFeedSlot(v)).toEqual({ epoch: 4, sig: "ab".repeat(32) });
  });

  it("★ both forms round-trip ★", () => {
    for (const value of [{ epoch: 0 }, { epoch: 7 }, { epoch: 7, sig: "ff" }]) {
      expect(readRealmFeedSlot(realmFeedSlotValue(value))).toEqual(value);
    }
  });

  it("★ a malformed slot reads null — one bad entry never costs the whole fold ★", () => {
    // "" and "0x10" are the load-bearing ones: a Number() cast reads them as 0 and 16, so an empty
    // slot would fold as a maintainer at genesis and a non-decimal value would count as an epoch.
    for (const bad of ["", "   ", "0x10", "not-a-number", "{", '{"epoch":"four"}', '{"sig":"ab"}']) {
      expect(readRealmFeedSlot(bad)).toBeNull();
    }
  });

  it("★ an empty seal reads as UNSEALED, never as a seal ★", () => {
    // A slot claiming a signature it does not carry must not look sealed to a later gate.
    expect(readRealmFeedSlot('{"epoch":3,"sig":""}')).toEqual({ epoch: 3 });
  });

  it("★ the clock folds a MIXED board — sealed beside bare ★", () => {
    const board = new Map([
      [realmFeedSlotUri(REALM, A), realmFeedSlotValue({ epoch: 2 })],
      [realmFeedSlotUri(REALM, B), realmFeedSlotValue({ epoch: 5, sig: "cc".repeat(32) })],
    ]);
    const p = cabalRealmMaintenanceProvenance(REALM, board);
    expect(p.maintainerCount).toBe(2);
    expect(p.effectiveEpoch).toBe(5);
  });

  it("★ a malformed slot does not drop its NEIGHBOURS ★", () => {
    const board = new Map([
      [realmFeedSlotUri(REALM, A), "garbage"],
      [realmFeedSlotUri(REALM, B), "3"],
    ]);
    const p = cabalRealmMaintenanceProvenance(REALM, board);
    expect(p.maintainers.map((m) => m.writerId)).toEqual([B]);
  });
});
