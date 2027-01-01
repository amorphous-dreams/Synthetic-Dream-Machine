/** AN ID IN A CALL'S ADDRESS: the call runs in a wiki's own thread, where no face stands, so the thread asks the house about that one id. */
import { beforeAll, describe, expect, test } from "vitest";
import { makeGrantAsker, serveGranted } from "../src/wiki-granted-verbs.js";
import { wikiGrantOf } from "../src/wiki-grant.js";
import { callRig, rig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const GET = "lar:///engine.record.reads", MUM = "bf7c7adfb525", STRANGER = "0123456789ab", PAGE = "ha.ka.ba/soup", NOTES = `id-${"a".repeat(26)}`;

describe.skipIf(wikiSkip)(`an id asks the house${skipNote}`, () => {
  let herm: Awaited<ReturnType<typeof rig>>;
  beforeAll(async () => { herm = await rig({ as: "herm" }); const c = await callRig({ cards: [], wikis: { herm } }); await c.seatCanon(herm, GET); });

  const ask = async (title: string) => {
    const crossed: { verb: string; args: Record<string, unknown> }[] = [];
    const grant = await wikiGrantOf({ ground: { wiki: "herm", gate: "lar:///ha.ka.ba/bags/lararium", stack: ["lar:///ha.ka.ba/bags/lararium", "lar:///ha.ka.ba/bags/daemon"] }, place: { key: "place", cap: async () => ({ ok: true }) } as const,
      face: { group: "gecko", under: "reach", locked: false, presenter: "gecko", cap: async () => ({ ok: true }) } });
    const run = async ({ verb, args }: { verb: string; args: Record<string, unknown> }) => {
      crossed.push({ verb, args });
      if (verb === "where-leads") return { ids: args["wiki"] === "my-notes" ? [NOTES] : [] };
      return verb === "who-signs" ? { name: args["id"] === MUM ? "mum" : null } : { visit: true, title: PAGE, text: "mum's soup", fields: {} };
    };
    const args = { verb: GET, params: { title }, surface: "mcp", here: "herm" };
    const visits = { self: 0, lit: { mum: 1 }, dark: ["aunt"] };
    const said = await serveGranted({ recipe: { wikiSlug: "herm" }, wikiUri: "herm", tw5: herm.engine, composite: herm.composite } as never,
      { ...makeGrantAsker(() => {}), standing: async () => "stands", run: run as never }, "call", args, { ...grant, ask: { act: { action: "call", requestId: "r" }, call: "c1", visits } } as never, { requestId: "r", args } as never)
      .then(() => "answered", (fault: Error) => fault.message);
    return { said, crossed };
  };

  test("the open face that signs by it answers, and a pet name asks nothing", async () => {
    const byId = await ask(`lar://${MUM}@daemon/${PAGE}`), byName = await ask(`lar://mum@daemon/${PAGE}`);
    expect(byId.crossed[0]).toEqual({ verb: "who-signs", args: { id: MUM, wiki: "daemon" } });
    expect(byId.crossed.slice(1), "one ask, then the very read the name makes").toEqual(byName.crossed);
    expect(byName.crossed.length, byName.said).toBeGreaterThan(0);
    expect(byName.crossed[0]!.args).toMatchObject({ target: "h1" });
  });

  test("an id nobody open signs by reads as unknown, and the refusal names no face", async () => {
    const { said, crossed } = await ask(`lar://${STRANGER}@daemon/${PAGE}`);
    expect(crossed.map(({ verb }) => verb)).toEqual(["who-signs"]);
    expect(said).toContain("address-who-unknown");
    expect(said).not.toMatch(/mum|aunt/);
  });

  test("a word of the asker's own book leads to its wiki, and the thread hears that one id", async () => {
    const { crossed, said } = await ask(`lar://my-notes/${PAGE}`);
    expect(crossed[0], said).toEqual({ verb: "where-leads", args: { wiki: "my-notes" } });
    expect(crossed.slice(1).map(({ args }) => args)).toEqual(expect.arrayContaining([expect.objectContaining({ recipe: NOTES })]));
  });
  test("a word nobody wears refuses, listing what this thread lists today", async () => {
    const { said } = await ask(`lar://orchard/${PAGE}`);
    expect(said).toContain("address-out-of-reach"); expect(said).not.toContain("my-notes");
  });
});
