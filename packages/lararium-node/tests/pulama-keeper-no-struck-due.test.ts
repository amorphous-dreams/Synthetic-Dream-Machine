/**
 * pulama-keeper-no-struck-due — THE FIFTY-LINK LAW BURNS (operator ruling, 2026-12-19): "Just remove the 50 internal limit, stability
 * over security (I can always unstrung a lei if the house goes really sideways)". The keeper exports no struck-fire count and no
 * links-remain narration; the kukulu lei carries every successor while it holds returns, and unstringing it stays the brake.
 */
import { describe, expect, test } from "vitest";
import * as keeper from "../src/pulama-keeper.js";

describe("RED the keeper carries no scheduled struck fire", () => {
  test("no count, no links-remain line, and a long handed run still reads lei-ready", () => {
    expect(keeper).not.toHaveProperty("KEEPER_STRUCK_EVERY");
    expect(keeper).not.toHaveProperty("keeperLinksRemain");
    expect(keeper).not.toHaveProperty("keeperRemainLine");
    const fold = { v: 500, tip: "t", pairs: [{ tessera: "x", v: 500, begun: "b", landed: "l", par: true, vest: true }], successor: null, fork: false, forkCommits: [], vested: null } as const;
    expect(keeper.keeperLeiReady(fold, true, null)).toBe(true);
  });
});
