/**
 * a-shared-wiki-stacks-its-makers-bag: ANA AND BEN EACH MAKE A `cooking`, and Ana's `feast` reads from hers, on one real vessel that holds both faces.
 *
 *   B1  Ana shares the feast alone: the landing names the bag that stays home, and Ben's feast holds a gap there, never his own cooking
 *   B2  Ana shares `cooking` too: Ben's feast reads her recipes, his own cooking keeps his, and his save in the feast stays his
 *   B3  Ben's own cooking keeps the word where he stacks it himself
 *   B4  Ana ends the bag's share: the gap returns, and Ben's own cooking still never fills it
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const BAG = "lar:///ha.ka.ba/bags/cooking";

describe("a shared wiki stacks its maker's bag, never the reader's own of the same word", () => {
  let two: TwoFaces;
  beforeAll(async () => { two = await standTwoFaces(); });
  afterAll(async () => { await two?.close(); });

  const ANA = 0, BEN = 1, keys: string[] = [];
  const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const line = JSON.parse(await two.place(verb, args)) as { status: string; results?: { summary?: { output?: Record<string, unknown> } }; output?: Record<string, unknown>; errorMessage?: string };
    if (line.status !== "done") throw new Error(line.errorMessage ?? JSON.stringify(line).slice(0, 800));
    return line.results?.summary?.output ?? line.output ?? {};
  };
  /** A wiki stacks a bag as the terminal asks it: the house reads both names first, then the act runs on what they lead to. */
  const stacks = async (slug: string, bag: string): Promise<Record<string, unknown>> => {
    const heard = (await ask("call", { words: ["wiki", "add-bag"], params: { slug, "bag-uri": bag }, surface: "cli", bind: true }))["params"] as Record<string, string>;
    return ask("add-bag", { slug: heard["slug"], bagUrl: heard["bag-uri"] });
  };
  const land = async (more: Record<string, unknown> = {}): Promise<Record<string, unknown>> => {
    await two.wear(ANA);
    return ask("share-apply", { faces: [ANA, BEN].map((handleIndex) => ({ handleIndex, petname: ["ana", "ben"][handleIndex], key: keys[handleIndex] })), ...more });
  };
  const share = async (slug: string, kind: "wiki" | "bag"): Promise<Record<string, unknown>> => {
    await two.wear(ANA);
    await ask("share-set", { slug, kind, owner: keys[ANA], read: keys[BEN], write: "", handle: slug });
    return land();
  };
  const reads = async (face: number, wiki: string, page: string): Promise<string> => { await two.wear(face); return two.call({ title: `lar://${wiki}/#${page}` }); };
  const writes = async (face: number, wiki: string, page: string, text: string, more: Record<string, unknown> = {}): Promise<string> => {
    await two.wear(face);
    const put = await two.call({ title: `lar://${wiki}/#${page}`, text, ...more }, "put");
    expect(put, put.slice(0, 900)).toContain('"status":"done"');
    return put;
  };
  const soon = (read: () => Promise<string>) => expect.poll(read, { timeout: 30_000, interval: 500 });

  test("SETUP each face makes a cooking and writes one page into its bag; Ana's feast stacks hers", async () => {
    for (const face of [ANA, BEN]) { await two.wear(face); await ask("init-wiki", { slug: "cooking" }); keys[face] = String((await ask("share-list", { slug: "cooking" }))["maker"]); }
    await writes(ANA, "cooking", "Soup", "ana's soup", { bag: BAG, because: "canon-copy-up" });
    await writes(BEN, "cooking", "Soup", "ben's soup", { bag: BAG, because: "canon-copy-up" });
    await two.wear(ANA);
    await ask("init-wiki", { slug: "feast" });
    expect(await stacks("feast", BAG)).toMatchObject({ status: "added", bagUrl: expect.stringMatching(/\/bags\/id-[a-z2-7]{26}$/) });
    await writes(ANA, "feast", "Table", "ana lays the table");
    await soon(() => reads(ANA, "feast", "Soup")).toContain("ana's soup");
  });

  test("B1 RED: the feast shared alone names the bag that stays home, and Ben's feast never reads his own there", async () => {
    expect(await share("feast", "wiki")).toMatchObject({ pending: 0, stayHome: [{ slug: "feast", bag: "cooking", grantee: BEN }] });
    expect(await reads(BEN, "feast", "Table")).toContain("ana lays the table");
    const soup = await reads(BEN, "feast", "Soup");
    expect(soup).not.toContain("ben's soup");
    expect(soup).not.toContain("ana's soup");
    await two.wear(BEN);
    expect(await reads(BEN, "cooking", "Soup"), "his own word means his own").toContain("ben's soup");
  });

  test("B2 RED: once Ana shares the bag, Ben's feast reads her recipes, his cooking keeps his, and his save stays with him", async () => {
    const landed = await share("cooking", "bag");
    expect(landed["stayHome"]).toBeUndefined();
    expect(landed).toMatchObject({ pending: 0 });
    await soon(() => reads(BEN, "feast", "Soup")).toContain("ana's soup");
    expect(await reads(BEN, "cooking", "Soup")).toContain("ben's soup");
    await writes(BEN, "feast", "Soup", "ben salts the soup");
    expect(await reads(BEN, "feast", "Soup")).toContain("ben salts the soup");
    expect(await reads(ANA, "feast", "Soup")).toContain("ana's soup");
    expect(await reads(ANA, "cooking", "Soup")).toContain("ana's soup");
    expect(await reads(BEN, "cooking", "Soup")).toContain("ben's soup");
  });

  test("B3 CONTROL: a wiki Ben makes and stacks `cooking` in reads his own", async () => {
    await two.wear(BEN);
    await ask("init-wiki", { slug: "picnic" });
    expect(await stacks("picnic", BAG)).toMatchObject({ status: "added" });
    await soon(() => reads(BEN, "picnic", "Soup")).toContain("ben's soup");
  });

  test("B4 RED: Ana ends the bag's share, and the gap returns", async () => {
    expect(await land({ unshare: [`${keys[ANA]}/cooking`] })).toMatchObject({ revoked: 1 });
    await ask("share-set", { slug: "cooking", owner: keys[ANA], remove: true });
    await writes(ANA, "cooking", "Bread", "ana's bread", { bag: BAG, because: "canon-copy-up" });
    await two.wear(BEN);
    const bread = await reads(BEN, "feast", "Bread");
    expect(bread).not.toContain("ana's bread");
    expect(await reads(BEN, "feast", "Soup"), "his own word over it stays his").toContain("ben salts the soup");
    expect(await reads(BEN, "cooking", "Soup")).toContain("ben's soup");
  });
});
