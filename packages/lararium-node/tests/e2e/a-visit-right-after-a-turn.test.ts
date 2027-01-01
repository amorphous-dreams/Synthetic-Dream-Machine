/**
 * a-visit-right-after-a-turn: ANA CHANGES FACES AND READS BEN'S PAGE AT ONCE, on one real vessel that holds both faces' keys.
 *
 *   T1  RED: a turn after Ben saved in a wiki Ana shares with him moves the pointer alone: no file waits, so the seat stays
 *   T2  RED: the seat turns to Ana, and a read of Ben's page placed in that same moment waits for his light and answers
 *   T3  a face whose key this vessel locked still refuses a read as locked, and a put there still rests until it lights
 *   T4  the key opens again, and a read placed in that same moment waits for the light
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const ANA = 0, BEN = 1;
const PAGE = "ha.ka.ba/probe/ben-writes", DAEMON_PAGE = "ha.ka.ba/memory/ben-keeps";

describe("a read of another face's page right after a turn", () => {
  let two: TwoFaces;
  const keys: string[] = [];
  beforeAll(async () => { two = await standTwoFaces(); });
  afterAll(async () => { await two?.close(); });

  const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const line = JSON.parse(await two.place(verb, args)) as { status: string; results?: { summary?: { output?: Record<string, unknown> } }; output?: Record<string, unknown>; errorMessage?: string };
    if (line.status !== "done") throw new Error(line.errorMessage ?? JSON.stringify(line).slice(0, 800));
    return line.results?.summary?.output ?? line.output ?? {};
  };
  const puts = async (title: string, text: string): Promise<void> => { const put = await two.call({ title, text }, "put"); expect(put, put.slice(0, 900)).toContain('"status":"done"'); };
  /** Both faces lit, `face` at the seat. */
  const seats = async (face: number): Promise<void> => {
    await two.wear(face);
    await ask("circle-list", {});
    expect(two.vessel.mountOrdinal()).toBe(face);
    await expect.poll(() => two.vessel.composedOrdinals(), { timeout: 60_000 }).toEqual([1 - face]);
  };

  test("SETUP Ana makes notes and shares it with Ben, and each keeps a page", async () => {
    await two.wear(ANA);
    await ask("init-wiki", { slug: "notes" });
    keys[ANA] = String((await ask("share-list", { slug: "notes" }))["maker"]);
    await two.wear(BEN);
    await ask("init-wiki", { slug: "bens" });
    keys[BEN] = String((await ask("share-list", { slug: "bens" }))["maker"]);
    await puts(`lar:///${DAEMON_PAGE}`, "ben keeps this");
    await two.wear(ANA);
    await ask("share-set", { slug: "notes", kind: "wiki", owner: keys[ANA], read: keys[BEN], write: keys[BEN], handle: "notes" });
    expect(await ask("share-apply", { faces: [ANA, BEN].map((handleIndex) => ({ handleIndex, petname: ["ana", "ben"][handleIndex], key: keys[handleIndex] })) })).toMatchObject({ pending: 0 });
  });

  test("T1 RED: Ben saves in the shared wiki, and Ana's turn moves the pointer alone", async () => {
    await seats(BEN);
    await puts(`lar://notes/${PAGE}`, "ben writes in ana's notes");
    const restarts = two.vessel.daemonIslandState().restarts;
    for (let n = 0; n < 3; n += 1) {
      await two.wear(ANA);
      expect(await two.call({ title: `ben:lar:///${DAEMON_PAGE}` })).toContain("ben keeps this");
      await new Promise((r) => setTimeout(r, 4_000));
      expect([two.vessel.wornOrdinal(), two.vessel.mountOrdinal()], "nothing on the disk waited for the seat").toEqual([ANA, BEN]);
      await two.wear(BEN);
    }
    expect(two.vessel.daemonIslandState().restarts).toBe(restarts);
  });

  test("T2 RED: a read placed as the seat turns waits for the other face's light", async () => {
    for (const [face, title, words] of [[ANA, `ben:lar:///${DAEMON_PAGE}`, "ben keeps this"], [BEN, `ana:lar://notes/${PAGE}`, "ben writes in ana's notes"], [ANA, `lar://ben@/${DAEMON_PAGE}`, "ben keeps this"]] as const) {
      await seats(1 - face);
      await two.wear(face);
      await two.seat();
      const read = await two.call({ title });
      expect(read, read.slice(0, 900)).toContain(words);
    }
  });

  test("T3 a locked face still says so, and a put there rests", async () => {
    await seats(ANA);
    await two.vessel.dropFace(BEN);
    await two.dropKey(BEN);
    expect(await two.call({ title: `ben:lar:///${DAEMON_PAGE}` })).toContain('"reason":"face-not-open"');
    const left = await two.call({ title: "ben:lar:///ha.ka.ba/memory/ana-leaves", text: "ana leaves this" }, "put");
    expect(left, left.slice(0, 900)).toContain('"owed":true');
  });

  test("T4 the key opens again, and a read placed in that same moment waits for the light and answers", async () => {
    two.vessel.releaseFace(BEN);
    await two.openKeys();
    const read = await two.call({ title: `ben:lar:///${DAEMON_PAGE}` });
    expect(read, read.slice(0, 900)).toContain("ben keeps this");
    await expect.poll(() => two.call({ title: "ben:lar:///ha.ka.ba/memory/ana-leaves" }), { timeout: 30_000, interval: 500 }).toContain("ana leaves this");
  });
});
