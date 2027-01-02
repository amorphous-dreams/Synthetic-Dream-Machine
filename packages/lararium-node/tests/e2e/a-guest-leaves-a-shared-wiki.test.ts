/**
 * a-guest-leaves-a-shared-wiki: ANA SHARES TWO WIKIS WITH BEN, on one real vessel that holds both faces, each asking by the terminal's own road.
 *
 *   G1  Ben saves a word of his own in the garden, leaves it, and it stays off his list through every later landing, which tells Ana nothing
 *   G2  Ben comes back: the next landing hands the garden over, with his word under it
 *   G3  Ana ends both shares: the orchard, where Ben saved nothing, leaves his list; the garden stays, says its share ended, and opens on his word alone
 *   G4  Ana writes his line back into the file and it seats nobody; she names him, and her pages and his word read together
 *   G5  Ana cannot retire a wiki she shares; once she ends the share and retires it, Ben stands as in G3
 *   G6  Ana shares a wiki before she writes a word in it: Ben opens it, and her first word reaches him there
 *   G7  Ana lets Ben write in a wiki nobody wrote in: his word stands first, and she reads it
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

describe("a guest leaves a shared wiki, and an owner ends its share", () => {
  let two: TwoFaces;
  const call: TwoFaces["call"] = (params, verb) => two.call(params, verb), place: TwoFaces["place"] = (verb, args) => two.place(verb, args), wear = (face: number): Promise<void> => two.wear(face);
  beforeAll(async () => { two = await standTwoFaces(); });
  afterAll(async () => { await two?.close(); });

  type Listed = { slug: string; word?: string; handed?: true; ended?: true };
  const ANA = 0, BEN = 1, keys: string[] = [];
  const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const line = JSON.parse(await place(verb, args)) as { status: string; results?: { summary?: { output?: Record<string, unknown> } }; output?: Record<string, unknown>; errorMessage?: string };
    if (line.status !== "done") throw new Error(line.errorMessage ?? JSON.stringify(line).slice(0, 800));
    return line.results?.summary?.output ?? line.output ?? {};
  };
  /** The shared wikis on Ben's list, by the word Ana made each under. */
  const bensList = async (): Promise<Record<string, Listed>> => {
    await wear(BEN);
    return Object.fromEntries(((await ask("list-wikis", {}))["wikis"] as Listed[]).filter((one) => one.word !== undefined).map((one) => [one.word!, one]));
  };
  const land = async (more: Record<string, unknown> = {}): Promise<Record<string, unknown>> => {
    await wear(ANA);
    return ask("share-apply", { faces: [ANA, BEN].map((handleIndex) => ({ handleIndex, petname: ["ana", "ben"][handleIndex], key: keys[handleIndex] })), ...more });
  };
  const share = async (slug: string, write = ""): Promise<void> => { await wear(ANA); await ask("share-set", { slug, kind: "wiki", owner: keys[ANA], read: keys[BEN], write, handle: slug }); };
  const end = async (slug: string): Promise<void> => {
    expect(await land({ unshare: [`${keys[ANA]}/${slug}`] })).toMatchObject({ revoked: 1 });
    await ask("share-set", { slug, owner: keys[ANA], remove: true });
  };
  const reads = async (face: number, wiki: string, page: string): Promise<string> => { await wear(face); return call({ title: `lar://${wiki}/#${page}` }); };
  const writes = async (face: number, wiki: string, page: string, text: string): Promise<void> => {
    await wear(face);
    const put = await call({ title: `lar://${wiki}/#${page}`, text }, "put");
    expect(put, put.slice(0, 900)).toContain('"status":"done"');
  };

  test("SETUP Ana makes two wikis and shares both; Ben reads her page and saves one of his own", async () => {
    for (const [face, slug] of [[ANA, "garden"], [ANA, "orchard"], [BEN, "shed"]] as const) { await wear(face); await ask("init-wiki", { slug }); keys[face] = String((await ask("share-list", { slug }))["maker"]); }
    await writes(ANA, "garden", "Rose", "ana grows a rose");
    await share("garden"); await share("orchard");
    expect(await land()).toMatchObject({ granted: 2, pending: 0 });
    expect(Object.keys(await bensList()).sort()).toEqual(["garden", "orchard"]);
    expect(await reads(BEN, "garden", "Rose")).toContain("ana grows a rose");
    await writes(BEN, "garden", "Snail", "ben met a snail");
    expect(await reads(ANA, "garden", "Snail"), "a reader's word rests with the reader").not.toContain("ben met a snail");
  });

  test("G1 RED: Ben cannot retire the garden, leaves it instead, and no later landing brings it back or says so", async () => {
    await wear(BEN);
    await expect(ask("retire-wiki", { slug: "garden" })).rejects.toThrow(/not-the-owner:.*lares wiki leave garden/);
    const quiet = await land();
    await wear(BEN);
    expect(await ask("leave-wiki", { slug: "garden" })).toMatchObject({ word: "garden", status: "left", ownWords: true });
    expect(await ask("leave-wiki", { slug: "garden" })).toMatchObject({ status: "already-left" });
    expect(Object.keys(await bensList())).toEqual(["orchard"]);
    expect(await land(), "Ana's landing answers as it did before he left").toEqual(quiet);
    expect(Object.keys(await bensList())).toEqual(["orchard"]);
    expect((await ask("leave-wiki", { list: true }))["left"]).toMatchObject([{ word: "garden" }]);
    // The same act by its card, as `lares wiki leave` and an AI's `act` place it: the page draws the answer.
    expect(await call({ slug: "garden" }, "wiki leave")).toContain("garden had left your list before; nothing moved");
    expect(await call({ list: "true" }, "lar:///engine.wiki.leaves")).toContain("wikis this face left (1):");
    expect(await reads(ANA, "garden", "Rose")).toContain("ana grows a rose");
  });

  test("G2 RED: Ben comes back, and the next landing lays his word over Ana's garden", async () => {
    await wear(BEN);
    expect(await call({ slug: "garden", back: "true" }, "wiki leave")).toContain("garden stands on your list again, open on your own words");
    expect(await land()).toMatchObject({ granted: 2 });
    expect((await bensList())["garden"]).toMatchObject({ handed: true });
    expect((await bensList())["garden"]!.ended).toBeUndefined();
    expect(await reads(BEN, "garden", "Rose")).toContain("ana grows a rose");
    expect(await reads(BEN, "garden", "Snail")).toContain("ben met a snail");
  });

  /** What Ben meets once no share of the garden stands. */
  const onHisOwnWords = async (): Promise<void> => {
    expect((await bensList())["garden"]).toMatchObject({ handed: true, ended: true });
    expect(await reads(BEN, "garden", "Snail")).toContain("ben met a snail");
    expect(await reads(BEN, "garden", "Rose")).not.toContain("ana grows a rose");
    expect(await call({}, "wiki status"), "the list says whose share ended").toMatch(/garden \([^)]* ended the share; your own words stay\)/);
  };

  test("G3 RED: Ana ends both shares: the orchard leaves Ben's list, and the garden opens on his word alone", async () => {
    await end("garden"); await end("orchard");
    await writes(ANA, "garden", "Lily", "ana grows a lily");
    expect(Object.keys(await bensList())).toEqual(["garden"]);
    await onHisOwnWords();
    await writes(BEN, "garden", "Slug", "ben met a slug");
    expect(await reads(BEN, "garden", "Slug")).toContain("ben met a slug");
    expect(await reads(ANA, "garden", "Rose"), "Ana's garden stands whole").toContain("ana grows a rose");
  });

  test("G4 Ana shares the garden again, and Ben reads her pages beside his own", async () => {
    await share("garden");
    const named = { slug: `${keys[ANA]}/garden`, grantee: BEN };
    expect(await land(), "a line in the file lifts no ending").toMatchObject({ granted: 0, endedElsewhere: [named] });
    expect((await bensList())["garden"]!.ended).toBe(true);
    await land({ afresh: [named] });
    await writes(ANA, "garden", "Fern", "ana grows a fern");
    expect((await bensList())["garden"]!.ended).toBeUndefined();
    expect(await reads(BEN, "garden", "Snail")).toContain("ben met a snail");
    expect(await reads(BEN, "garden", "Slug")).toContain("ben met a slug");
    expect(await reads(BEN, "garden", "Rose")).toContain("ana grows a rose");
  });

  test("G5 Ana ends the share and retires her garden: Ben keeps his own words and reads nothing of hers", async () => {
    await wear(ANA);
    const id = ((await ask("list-wikis", {}))["wikis"] as Array<{ slug: string; called?: string }>).find((one) => one.called === "garden")!.slug;
    await expect(ask("retire-wiki", { slug: id, force: true, count: 1 })).rejects.toThrow(/wiki-shared/);
    await end("garden");
    await writes(ANA, "garden", "Oak", "ana grows an oak");
    await wear(ANA);
    expect(await ask("retire-wiki", { slug: id, force: true, count: 4 })).toMatchObject({ status: "retired" });
    await onHisOwnWords();
    expect(await reads(BEN, "garden", "Slug")).toContain("ben met a slug");
  });

  test("G6 RED: Ana shares a wiki before its first word, and Ben, who opened it, reads that word once she writes", async () => {
    await wear(ANA); await ask("init-wiki", { slug: "meadow" });
    await share("meadow"); expect(await land()).toMatchObject({ pending: 0 });
    expect(Object.keys(await bensList())).toContain("meadow");
    const before = await reads(BEN, "meadow", "Clover");
    expect(before, "nothing stands there yet").not.toContain("ana sows clover");
    await writes(ANA, "meadow", "Clover", "ana sows clover");
    const after = await reads(BEN, "meadow", "Clover");
    expect(after).toContain("ana sows clover");
  });

  test("G7 RED: Ana shares a wiki nobody wrote in, and Ben, who may write, lays its first word", async () => {
    await wear(ANA); await ask("init-wiki", { slug: "glade" });
    await share("glade", keys[BEN]); expect(await land()).toMatchObject({ pending: 0 });
    await writes(BEN, "glade", "Fern", "ben plants a fern");
    expect(await reads(ANA, "glade", "Fern"), "his first word rests where she reads").toContain("ben plants a fern");
  });
});
