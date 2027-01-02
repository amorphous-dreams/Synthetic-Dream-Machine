/**
 * lit-face-home-wiki — EACH FACE OPENS ITS OWN HOME WIKI AND HOLDS ITS OWN WIKIS AS IT GETS WORN.
 *
 * A face's home preference (`$:/config/lares/home/wiki`, research/pin-mu#S2) and its hold list rest in that face's own daemon wiki's
 * working layer. The vessel reads both under that face's key once a wear lands, so a wear never opens another face's home.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-slices (slice 5b)
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { HOME_WIKI_TITLE, homeWikiFilter } from "@lararium/tw5";
import { HOLD_LIST_TITLE, holdListFilter } from "@lararium/mesh/hold-list";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

const ANA = 0, BEN = 1;
const asked = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
  const answer = JSON.parse(await two.place(verb, args)) as { results?: { summary?: { output?: Record<string, unknown> } }; output?: Record<string, unknown> };
  const output = answer.results?.summary?.output ?? answer.output;
  if (output === undefined) throw new Error(`${verb} answered ${JSON.stringify(answer).slice(0, 400)}`);
  return output;
};
const keeps = async (title: string, text: string): Promise<void> => { expect(await two.call({ title, text, create: true }, "put"), `the face keeps ${title}`).toContain('"status":"done"'); };
const wears = async (face: number): Promise<string> => { await two.wear(face); await two.vessel.homeWikiSettled(); return two.vessel.activeWikiId; };
const held = async (face: number): Promise<unknown> => (await asked("wiki-active", { face }))["held"];

test("a wear opens the home of the face worn, by its id or by its word, and an unreadable home moves nothing", async () => {
  expect(await wears(ANA), "no preference stands yet").toBe("lararium");
  const home = String((await asked("init-wiki", { slug: "ana-home" }))["slug"]);
  await keeps(HOME_WIKI_TITLE, homeWikiFilter(home));
  await wears(BEN);
  const other = String((await asked("init-wiki", { slug: "ben-home" }))["slug"]);
  await keeps(HOME_WIKI_TITLE, homeWikiFilter("ben-home"));
  expect(await wears(ANA), "her home, by its id").toBe(home);
  expect(two.vessel.activeWikiSource).toBe("home-preference");
  expect(await wears(BEN), "his home, by the word he calls it").toBe(other);
  const moved = await two.call({ title: HOME_WIKI_TITLE, text: homeWikiFilter("no-such-home") }, "put");
  expect(moved).toContain('"status":"done"');
  expect(await two.call({ title: HOME_WIKI_TITLE }), moved).toContain("no-such-home");
  await wears(ANA);
  expect(await wears(BEN), "a home nobody made moves nothing").toBe(home);
});

test("each face holds its own wikis, and a face that closes frees them", async () => {
  await wears(ANA);
  const kept = String((await asked("init-wiki", { slug: "ana-holds" }))["slug"]);
  await keeps(HOLD_LIST_TITLE, holdListFilter([kept]));
  await wears(BEN); await wears(ANA);
  expect(await held(ANA), "her list seats her hold as she gets worn").toEqual([kept]);
  expect(await held(BEN), "and names none of it to him").toEqual([]);
  const emptied = await two.call({ title: HOLD_LIST_TITLE, text: "" }, "put");
  expect(emptied).toContain('"status":"done"');
  await wears(BEN);
  await two.vessel.dropFace(ANA); two.vessel.releaseFace(ANA);
  await wears(ANA);
  expect(await held(ANA), "her close freed it").toEqual([]);
});

/** The command's own road: the card runs in a wiki's island and asks the house under the house's name for the act (`wiki-hold`). */
test("RED: a hold asked by its card answers the face that wears, and a release lets it go", async () => {
  await wears(ANA);
  const wiki = String((await asked("init-wiki", { slug: "ana-keeps-by-card" }))["slug"]);
  const by = (act: string): Promise<string> => two.call({ slug: wiki }, act);
  const answer = await by("lar:///engine.wiki.holds");
  expect(answer, answer).not.toContain("hold-floor-refused");
  expect(await held(ANA), answer).toContain(wiki);
  expect(await held(BEN), "no other face holds it").toEqual([]);
  const left = await by("lar:///engine.wiki.releases");
  expect(await held(ANA), left).not.toContain(wiki);
});
