/**
 * place-acts: a whole place gets made, moved and renamed by its address, and the realm leads.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { expect, test } from "vitest";
import { idsCalled, linksOf, nameThing, type PageToSave, type PlaceBook } from "@lararium/mesh/place-book";
import { mintFace } from "@lararium/mesh/thing-id";
import { realmOf, standIn, turnThing } from "@lararium/mesh/stands-in";
import { makeThing } from "@lararium/mesh/wiki-by-word";
import { makePlace, turnPlace, type Place, type PlaceActs } from "../src/place-acts.js";

/** One face's book, with the addresses read off it as the house reads them: what stands at a realm and a wiki, or nothing. */
const house = () => {
  const mine = nameThing({ ...mintFace(), word: "mine", names: "face" }), held = new Map<string, PageToSave>([[mine.title, mine]]);
  const book: PlaceBook = { titles: () => held.keys(), page: (title) => held.get(title) };
  const keep = (page: PageToSave | null): void => { if (page) held.set(page.title, page); };
  const called = (names: string) => new Map(linksOf(book).filter((link) => link.names === names).map((link) => [link.id, link.word]));
  const acts: PlaceActs = {
    make: async (word, names = "wiki", realm) => { const made = makeThing(book, names, word, realm); if ("page" in made) keep(made.page); return made; },
    stand: async (id, realm) => { keep(standIn(book, id, realm)); return { realm }; },
    turn: async (id, to) => { const page = turnThing(book, id, to); keep(page); return { id, moved: page !== null }; },
    realms: async () => called("realm"), words: async () => new Map([...called("realm"), ...called("wiki")]),
    standing: async () => new Map([...called("wiki").keys()].map((id) => { const at = realmOf(book, id); return [id, "several" in at ? at.several : at.realm === null ? [] : [at.realm]]; })),
  };
  const at = (realm: string, wiki = ""): Place => {
    const owner = idsCalled(called("realm"), realm)[0] ?? null;
    if (wiki === "" || wiki === realm) return { realm, wiki, id: owner };
    return { realm, wiki, id: owner === null ? null : idsCalled(called("wiki"), wiki).find((id) => { const stands = realmOf(book, id); return "realm" in stands && stands.realm === owner; }) ?? null };
  };
  const init = async ({ slug, realm }: Record<string, unknown>) => {
    const stood = held.size;
    const owner = idsCalled(called("realm"), String(realm))[0] ?? (await acts.make(String(realm), "realm") as { id: string }).id, made = await acts.make(String(slug), "wiki", owner);
    return { slug: (made as { id: string }).id, status: held.size > stood ? "minted" : "already-exists" };
  };
  return { acts, at, init, realms: () => [...called("realm").values()].sort(), make: (realm: string, wiki = "") => makePlace(acts, at(realm, wiki), init), turn: (from: Place, to: Place) => turnPlace(acts, from, to) };
};

test("a blank wiki founds the realm with its home; its own word after the slashes means the same place", async () => {
  const { make, at, realms } = house();
  expect(await make("garden")).toMatchObject({ status: "minted", decision: "put", place: "garden:lar:///" }); expect(at("garden").id).toBe(at("garden", "garden").id);
  expect(realms()).toEqual(["garden"]);
});
test("a place made twice answers with the one that stands, so a making cut short can finish", async () => {
  const { make, at, realms } = house(); await make("garden"); await make("garden", "notes"); const stands = [at("garden").id, at("garden", "notes").id];
  for (const wiki of ["", "garden", "notes"]) expect(await make("garden", wiki), wiki).toMatchObject({ status: "already-exists", decision: "noop" });
  expect([at("garden").id, at("garden", "notes").id]).toEqual(stands); expect(realms()).toEqual(["garden"]);
});
test("RED: a place made beside another face's of the same word says so, with the address of the other; one that stood already says nothing", async () => {
  const { acts, at, init } = house(), made = () => makePlace(acts, { ...at("notes"), beside: ["steward:lar://notes/"] }, init);
  expect(await made()).toMatchObject({ decision: "put", note: "steward:lar://notes/ goes by this word too; yours stands beside it" });
  expect(await made()).not.toHaveProperty("note");
});
test("a wiki gets made in a realm that stands; an unknown realm refuses, founds nothing and offers the line that would", async () => {
  const { make, at, realms } = house(); await make("garden");
  expect(await make("garden", "notes")).toMatchObject({ place: "garden:lar://notes/" }); expect(at("garden", "notes").id).not.toBeNull();
  await expect(make("gardne", "notes")).rejects.toMatchObject({ reason: "realm-unnamed", message: expect.stringContaining("put title=gardne:lar:/// create=true") });
  expect(realms()).toEqual(["garden"]);
});
test("one word names a wiki apart in each realm", async () => {
  const { make, at } = house(); await make("garden"); await make("work"); await make("garden", "notes"); await make("work", "notes");
  expect(at("work", "notes").id).not.toBe(at("garden", "notes").id);
});
test("an address with no realm in front makes nothing, and answers a whole line for each realm and for a new one", async () => {
  const { make, realms } = house(); await make("garden"); await make("work");
  await expect(make("", "notes")).rejects.toMatchObject({ reason: "realm-unchosen", message: expect.stringMatching(/garden:lar:\/\/notes\/ .*work:lar:\/\/notes\/ .*notes:lar:\/\/\/ /) });
  expect(realms()).toEqual(["garden", "work"]);
});
test("a wiki moves and takes a new word in one act, and keeps its id", async () => {
  const { make, turn, at } = house(); await make("garden"); await make("work"); await make("garden", "notes"); const id = at("garden", "notes").id;
  expect(await turn(at("garden", "notes"), at("work", "todo"))).toMatchObject({ id, status: "moved", decision: "renamed", place: "work:lar://todo/" });
  expect(await turn(at("work", "todo"), at("work", "todo"))).toMatchObject({ id, decision: "noop" });
  expect(at("work", "todo").id).toBe(id); expect(at("garden", "notes").id).toBeNull();
  await expect(turn(at("work", "todo"), at("play", "todo"))).rejects.toMatchObject({ reason: "realm-unnamed" });
});
test("a realm takes a new word, and its wikis stay with it", async () => {
  const { make, turn, at } = house(); await make("garden"); await make("garden", "notes"); const [realm, notes] = [at("garden").id, at("garden", "notes").id];
  await turn(at("garden"), at("yard")); expect(at("yard").id).toBe(realm); expect(at("yard", "notes").id).toBe(notes); expect(at("garden").id).toBeNull();
});
test("nothing turns onto a place that stands, a realm never turns into a wiki, and nothing moves from an empty place", async () => {
  const { make, turn, at } = house(); await make("garden"); await make("work"); await make("garden", "notes"); await make("work", "notes");
  await expect(turn(at("garden", "notes"), at("work", "notes"))).rejects.toMatchObject({ reason: "exists" }); await expect(turn(at("garden"), at("work"))).rejects.toMatchObject({ reason: "exists" });
  await expect(turn(at("garden"), at("work", "shed"))).rejects.toMatchObject({ reason: "place-kinds-crossed" }); await expect(turn(at("garden", "notes"), at("shed"))).rejects.toMatchObject({ reason: "place-kinds-crossed" });
  await expect(turn(at("garden", "shed"), at("work", "shed"))).rejects.toMatchObject({ reason: "no-such-place" });
  await expect(turn(at("garden"), at("herm"))).rejects.toMatchObject({ reason: "realm-word-kept" });
});
