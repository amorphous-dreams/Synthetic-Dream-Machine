/** A PRESS ON THE HERM'S DOOR FOR ANOTHER WIKI: the herm holds the command, and the wiki the address names does the work. */
import { describe, expect, test } from "vitest";
import { makeGrantAsker, serveGranted } from "../src/wiki-granted-verbs.js";
import { wikiGrantOf } from "../src/wiki-grant.js";
import { callRig, rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///face.spirit.breathes";

describe.skipIf(wikiSkip)(`the herm's own door${skipNote}`, () => {
  test("RED: a note pressed on a face's own page finds its card in the herm, and the act runs in that face's daemon wiki", async () => {
    const herm = await rig({ as: "herm" }), c = await callRig({ cards: [], wikis: { herm } });
    await c.seatCanon(herm, CARD);
    const face = { key: "place", cap: async () => ({ ok: true }) } as const;
    const grant = await wikiGrantOf({ ground: { wiki: "herm", gate: "lar:///ha.ka.ba/bags/lararium", stack: ["lar:///ha.ka.ba/bags/lararium", "lar:///ha.ka.ba/bags/daemon"] }, place: face,
      face: { group: "gecko", under: "reach", locked: false, presenter: "gecko", cap: async () => ({ ok: true }) } });
    const crossed: { verb: string; args: Record<string, unknown> }[] = [];
    const run = async ({ verb, args }: { verb: string; args: Record<string, unknown> }) => { crossed.push({ verb, args }); return { wrote: ["lar:///ha.ka.ba/shrine/daemon/0123456789ab/ah/00000000"], messages: [], human: "stands" }; };
    const press = { verb: CARD, params: { title: "lar://daemon/ha.ka.ba/shrine/daemon", words: "A question on my own page?" }, surface: "tw5", here: "herm" };
    const answer = await serveGranted({ recipe: { wikiSlug: "herm" }, wikiUri: "herm", tw5: herm.engine, composite: herm.composite } as never,
      { ...makeGrantAsker(() => {}), standing: async () => "stands", run: run as never }, "call", press, { ...grant, ask: { act: { action: "call", requestId: "r" }, call: "c1" } }, { requestId: "r", args: press } as never);
    expect(crossed[0]).toMatchObject({ verb: "carrier-act", args: { recipe: "default", act: `${CARD}#/act` } });
    expect(answer["wrote"]).toHaveLength(1);
  });
});
