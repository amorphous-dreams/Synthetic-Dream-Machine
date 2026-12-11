/**
 * browser-invite-seed — the invite a person carries in (pulama-browser K5 slice 3). REDS:
 *   · a seed record naming a Nexus AID, a floor manifest CID and a bundle digest reads as its three roots;
 *   · a text that reads as a link (a URL, a query string, a fragment) refuses `invite-seed-url`: an invite never rides a URL;
 *   · CONTROLS: no JSON, another schema, a short CID, a Nexus outside the AID shape refuse `invite-seed-malformed`.
 */
import { describe, expect, test } from "vitest";
import { INVITE_SEED_SCHEMA, readInviteSeed } from "../src/browser-invite-seed.js";

const NEXUS = `nexus-${"1".repeat(64)}`, FLOOR = "f".repeat(64), BUNDLE = "b".repeat(64);
const seed = (over: Record<string, unknown> = {}): string => JSON.stringify({ schema: INVITE_SEED_SCHEMA, nexus: NEXUS, floor: FLOOR, bundle: BUNDLE, ...over });

describe("readInviteSeed", () => {
  test("a seed record reads as its Nexus, floor pin and bundle", () => {
    expect(readInviteSeed(`\n${seed()}\n`)).toEqual({ nexus: NEXUS, floor: FLOOR, bundle: BUNDLE });
  });
  test("a link refuses by name: an invite never rides a URL, query string or fragment", () => {
    for (const text of [`https://elyncia.app/?invite=${encodeURIComponent(seed())}`, `?invite=${seed()}`, `#invite=${seed()}`, "web+lar://invite"]) {
      expect(readInviteSeed(text)).toMatchObject({ refusal: "invite-seed-url" });
    }
  });
  test("CONTROLS: a record that names no invite refuses malformed", () => {
    expect(readInviteSeed("not json")).toMatchObject({ refusal: "invite-seed-malformed" });
    expect(readInviteSeed(seed({ schema: "lararium-floor-card" }))).toMatchObject({ refusal: "invite-seed-malformed" });
    expect(readInviteSeed(seed({ floor: "abc" }))).toMatchObject({ refusal: "invite-seed-malformed" });
    expect(readInviteSeed(seed({ bundle: null }))).toMatchObject({ refusal: "invite-seed-malformed" });
    expect(readInviteSeed(seed({ nexus: "1".repeat(64) }))).toMatchObject({ refusal: "invite-seed-malformed" });
  });
});
