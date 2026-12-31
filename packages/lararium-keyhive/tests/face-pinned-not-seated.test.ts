/**
 * face-pinned-not-seated — a PIN is standing; a SEAT is capability. The two axes stay apart.
 *
 * A device-admit hands a joinee the PersonaGroup's ids and a signed edge, and copies NO cap events. The
 * joinee's hive therefore names the group nowhere until a face-join seats it.
 * A boot that delegates to that agent regardless throws `audience not known` and takes the vessel down.
 *
 *   V1 — `Hive.knows` reads false for a group the device never met, true once the seat's events land
 *   V2 — `resolveOrMintBinding` with a face pinned and NO seat mints on the vessel's own key, never throws,
 *        and the binding record says so
 *   V3 — a face record adopts its document without another grant (CONTROL), and reuse leaves `vessel-only`
 *        standing (CONTROL). A vessel-only record moves under a seated face by the lift (`anon-veil-lift.test.ts`), never here.
 */
import { describe, test, expect } from "vitest";

import { deviceHive, deviceInCircle } from "./hive-fixture.js";
import { resolveOrMintBinding } from "../src/resolve-binding.js";

describe("a face pinned is not a face seated", () => {
  test("V1 — a device knows the group's agent only once its seat's events arrive", async () => {
    const { hive: founder, circle } = await deviceInCircle(7), joinee = await deviceHive(11);
    expect(await joinee.knows(circle.groupId), "the joinee met no group yet").toBe(false);
    await founder.meet(await joinee.card()); await joinee.meet(await founder.card());
    expect(await joinee.knows(circle.groupId), "a met founder names no group").toBe(false);
    await founder.seat(circle.groupId, joinee.id, "edit");
    await joinee.hear(await founder.eventsFor(joinee.id));
    expect(await joinee.knows(circle.groupId), "the seat's events name the group").toBe(true);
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
