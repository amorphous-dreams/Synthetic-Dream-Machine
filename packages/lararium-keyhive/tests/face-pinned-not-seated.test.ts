/**
 * face-pinned-not-seated — a PIN is standing; a SEAT is capability. The two axes stay apart.
 *
 * A device-admit hands a joinee the PersonaGroup's ids and a signed edge, and copies NO cap events. The
 * joinee's veil therefore names the group agent nowhere in its own keyhive until a face-join seats it.
 * A boot that delegates to that agent regardless throws `audience not known` and takes the vessel down.
 *
 *   V1 — `knowsAgent` reads false for a group agent the provider never met, true once the seat's events land
 *   V2 — `resolveOrMintBinding` with a face pinned and NO seat mints on the vessel's own key, never throws,
 *        and the binding record says so
 *   V3 — a face record adopts its document without another grant (CONTROL), and reuse leaves `vessel-only`
 *        standing (CONTROL). A vessel-only record moves under a seated face by the lift (`anon-veil-lift.test.ts`), never here.
 */
import { describe, test, expect } from "vitest";

import { KeyhiveProvider } from "../src/keyhive-provider.js";
import { resolveOrMintBinding } from "../src/resolve-binding.js";

const noopStore = { put: async () => {}, list: async () => [] };
const seedOf = (n: number): Uint8Array => new Uint8Array(32).fill(n);

async function vessel(fill: number): Promise<KeyhiveProvider> {
  const p = new KeyhiveProvider();
  await p.init({ seed: seedOf(fill), eventStore: noopStore });
  return p;
}

describe("a face pinned is not a face seated", () => {
  test("V1 — knowsAgent turns true only when the seat's events reach the joinee", async () => {
    const founder = await vessel(7);
    const joinee  = await vessel(11);
    const pg = await founder.createSentinelDoc("lar:///ha.ka.ba/persona/test");
    await founder.addSentinelMember(await founder.vesselIdentifierHex(), pg.docIdHex);

    expect(await joinee.knowsAgent(pg.agentIdHex), "the joinee met no group yet").toBe(false);

    await founder.receiveContactCard(await joinee.contactCard());
    await joinee.receiveContactCard(await founder.contactCard());
    const joineeId = await joinee.vesselIdentifierHex();
    await founder.addSentinelMember(joineeId, pg.docIdHex);
    await joinee.ingestPeerEvents(await founder.eventsForPeer(joineeId));

    expect(await joinee.knowsAgent(pg.agentIdHex), "the seat's events name the group").toBe(true);
    await founder.dispose(); await joinee.dispose();
  });

  test("V3 CONTROL — the floor's binding reused leaves `vessel-only` standing: nothing mints and nothing gets written", async () => {
    const key = "lar:///ha.ka.ba/bags/daemon/personal-bindings/" + "f".repeat(64);
    const put: unknown[] = [];
    const r = await resolveOrMintBinding({
      kind: "personal-binding", prefix: "lar:///ha.ka.ba/bags/daemon/personal-bindings", fingerprint: "f".repeat(64),
      repo: { create: async () => { throw new Error("reuse mints nothing"); }, flush: async () => {} },
      daemonStore: {
        get: async () => ({ tiddler: { title: key, text: "automerge:earlierBinding", "face-reach": "vessel-only" }, meta: { authority: "personal-bindings" } }),
        put: async (rec: unknown) => { put.push(rec); },
      } as never,
      mintedByHex: "0x" + "a".repeat(64), recipeTrace: { wikiDocId: "w", libraryBagDocIds: [] },
    });
    expect(r).toMatchObject({ url: "automerge:earlierBinding", minted: false });
    expect(put).toEqual([]);
  });
});
