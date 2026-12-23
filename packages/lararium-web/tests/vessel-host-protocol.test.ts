/**
 * vessel-host-protocol — THE VESSEL READS THE HELLO'S PROTOCOL BEFORE IT STANDS ANYTHING (the Pono Browser, wave W2; story T-X3).
 *
 * A follower tab's port reaches the owner tab's vessel worker, and a deploy can leave the two on different builds. The host
 * reads the hello's `protocol` against its own (`vessel-protocol.ts`) ahead of every other act.
 *
 *   VP1 RED      a hello naming another protocol hears `ended{stage: open, refusal: protocol-skew}` whose words carry the cure,
 *                and no greeting; the opener never ran, so no house stood over the store.
 *   VP2 RED      a hello naming no protocol refuses the same way.
 *   VP3 CONTROL  two tabs of one build on one store both hear a greeting that names this build's protocol, and neither
 *                hears a refusal.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift
 */
import { describe, expect, test } from "vitest";
import { PROTOCOL_SKEW, VESSEL_PROTOCOL } from "../src/vessel-protocol.js";
import { fakeVessel, hostOver, until } from "./vessel-host.rig.js";

const SLOW = 300_000;

describe("the vessel refuses a hello from another build by name, before any house stands", () => {
  const other = `sha256-${"0".repeat(64)}`;
  test.each([
    ["VP1 RED a hello naming another protocol", other, other.slice(0, 15)],
    ["VP2 RED a hello naming no protocol", undefined, "names no protocol"],
  ])("%s hears protocol-skew with its cure, no greeting, and the opener never ran", async (_case, protocol, named) => {
    let opens = 0;
    const t = hostOver(`host-protocol-${crypto.randomUUID()}`, async () => { opens++; throw new Error("no house stands here"); })({ hello: { protocol } });
    await until("the refusal", () => t.all("ended").length > 0);
    const ended = t.all("ended")[0]!;
    expect(ended).toMatchObject({ stage: "open", refusal: PROTOCOL_SKEW });
    expect(ended.why).toContain(named);
    expect(ended.why).toContain(VESSEL_PROTOCOL.slice(0, 15));
    expect(ended.why, "the refusal names its cure").toMatch(/Reload or close the other tabs of this site, then reload this one/);
    expect(t.all("greeting"), "a refused hello opens no session").toEqual([]);
    expect(opens, "no vessel opened for a refused hello").toBe(0);
  }, SLOW);

  test("VP3 CONTROL two tabs of one build on one store both hear a greeting naming this build's protocol, and neither refuses", async () => {
    const sit = hostOver(`host-protocol-${crypto.randomUUID()}`, fakeVessel());
    const tabs = [sit(), sit()];
    await until("both greetings", () => tabs.every((t) => t.all("greeting").length > 0));
    for (const t of tabs) {
      expect(t.all("greeting")[0]!.protocol).toBe(VESSEL_PROTOCOL);
      expect(t.all("ended"), "one build never refuses itself").toEqual([]);
    }
  }, SLOW);
});
