/**
 * place-held-verifier — the herm's three layers rest in the place's own floor documents, granted by the vessel
 * under every face and under none, so no Keyhive registers it and a face's provider answers `bag not registered`. The door then
 * refused every `recipe=herm` write (herm-logs: floor runs fell dark, herm-eyes' gauges found no home).
 *
 * Proven: a face lit on this vessel clears each of them for read and admin, where the inner verifier would refuse.
 * CONTROLS: a presenter no lit face names reaches the inner verifier; every other bag, a face's draft of the crossroads
 * among them, reaches the inner verifier; the Kahu predicate rides through unchanged.
 */
import { describe, test, expect } from "vitest";
import { type CapabilityVerifier } from "@lararium/mesh/capability";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { placeHeldVerifier, PLACE_HELD_BAGS } from "../src/face-bag-door.js";

const refusing: CapabilityVerifier = {
  verify: async ({ bagUrl }) => ({ ok: false, kind: "bag-not-registered", bagUrl, reason: `bag not registered: ${bagUrl}` }),
  kahuReach: async () => undefined,
};
const lit = new Set(["did:key:zlit"]);
const gate = placeHeldVerifier(refusing, { lit: (presenter) => lit.has(presenter) });
const ask = (presenter: string, bagUrl: string, access: "read" | "admin") => gate.verify({ presenter, bagUrl, access });

describe("a place-held layer clears for a face lit on this vessel", () => {
  test.each([["herm", "working"], ["herm", "draft"], ["herm", "personal"], ["crossroads", "working"]] as const)("%s/%s clears for a lit face, to read and to administer", async (slug, kind) => {
    for (const access of ["read", "admin"] as const) expect(await ask("did:key:zlit", wikiSlotUri(slug, kind), access)).toMatchObject({ ok: true });
  });

  test("CONTROLS: a stranger, another wiki's working layer and a face's draft of the crossroads reach the inner verifier", async () => {
    expect(await ask("did:key:zstranger", wikiSlotUri("herm", "working"), "admin")).toMatchObject({ ok: false, kind: "bag-not-registered" });
    expect(await ask("did:key:zlit", wikiSlotUri("garden", "working"), "admin")).toMatchObject({ ok: false, kind: "bag-not-registered" });
    expect(await ask("did:key:zlit", wikiSlotUri("crossroads", "draft"), "admin")).toMatchObject({ ok: false, kind: "bag-not-registered" });
  });

  test("CONTROL: the Kahu predicate rides through", () => {
    expect(gate.kahuReach).toBe(refusing.kahuReach);
  });
});

test("a layer the place holds never joins a face's own bags, so no PersonaGroup comes to own it", async () => {
  const { facesOwnBag } = await import("../src/operator-daemon-behavior.js");
  expect([...PLACE_HELD_BAGS, "lar:///ha.ka.ba/wikis/daemon/working", "lar:///ha.ka.ba/wikis/garden/working"].filter(facesOwnBag))
    .toEqual(["lar:///ha.ka.ba/wikis/daemon/working", "lar:///ha.ka.ba/wikis/garden/working"]);
});
