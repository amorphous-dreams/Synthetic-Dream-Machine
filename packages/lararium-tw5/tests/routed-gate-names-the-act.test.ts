/**
 * routed-gate-names-the-act.test — THE ROUTED GATE NAMES THE ACT IT CLEARS (work/edit-not-publish).
 *
 * The household realm edits house canon and the Kahu shapes it, so the act-named ask (`verifier.kahuReach`) decides by the act a
 * routed envelope carries. A `wiki-act` carries its real verb inside (`args.verb`); the gate named the envelope's own action, so a
 * routed DROP read as an edit. The gate now hands the inner verb, and asks the outer bag by the act too.
 */
import { describe, test, expect } from "vitest";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import { BAG_IDS } from "@lararium/mesh/lar-uris";
import { type CapabilityVerifier } from "@lararium/mesh/capability";
import { gateRoutedVerb } from "../src/verb-local-dispatch.js";

const verb = (action: string, args: Record<string, unknown>): Verb => ({ requestId: "r", title: "t", action, args, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-12-03" } as unknown as Verb);

function recording(): { verifier: CapabilityVerifier; acts: string[] } {
  const acts: string[] = [];
  return { acts, verifier: { verify: async () => ({ ok: true }), kahuReach: async (bag, act) => { acts.push(`${act} ${bag}`); } } };
}

describe("the routed gate names the act it clears (work/edit-not-publish)", () => {
  test("RED: a wiki-act's inner verb reaches the act-named ask, never the envelope's name", async () => {
    const { verifier, acts } = recording();
    await gateRoutedVerb(verb("wiki-act", { wiki: "lararium", verb: "DROP", args: { bag: BAG_IDS.lararium } }), verifier, "did:key:h1", true);
    expect(acts).toEqual([`DROP ${BAG_IDS.lararium}`]);
  });

  test("RED: a flat verb's own house canon bag meets the act-named ask by its act", async () => {
    const { verifier, acts } = recording();
    await gateRoutedVerb(verb("DROP", { bag: BAG_IDS.lararium }), verifier, "did:key:h1", true);
    expect(acts).toEqual([`DROP ${BAG_IDS.lararium}`]);
  });
});
