/** THE TYPED FOLLOW OVER A REAL NAMES BOOK: one page, the signed card beside it, and what each answer says. */
import { expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { hexToBytes } from "@lararium/mesh/crypto";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { HANDLE_ANNOUNCE_PREFIX, writeHandleAnnounce } from "@lararium/mesh/handle-announce";
import { signHandleCard, type HandleCard } from "@lararium/mesh/handle-card";
import { handleKeyDigestOf, mintHandleInception } from "@lararium/mesh/handle-kel";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { writePersonaKelEvent } from "@lararium/mesh/persona-kel-board";
import { NAMES_BOOK } from "@lararium/mesh/place-book";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { realKel } from "../../lararium-mesh/tests/kel-fixture.js";
import { bookOfFace, openFaceBook } from "../src/face-book.js";
import { faceHomeOver } from "../src/face-home.js";
import { makePeopleVerbs } from "../src/people-verbs.js";
import { memoryRepo } from "./memory-repo.js";

const NAME = "5a".repeat(32), name = () => hexToBytes(NAME), NOBODY = `handle-${"d".repeat(64)}`;
async function stood(opened = true) {
  const repo = memoryRepo(), begun = new Set<string>(), home = faceHomeOver(repo, { begins: (id) => { begun.add(id); }, holds: async (id) => begun.has(id) });
  if (opened) await openFaceBook(home, name);
  const book = bookOfFace(home, name), boards: LarDoc[] = [], verbs = makePeopleVerbs({ bookOf: () => book, boards: async () => boards });
  const ask = async (verb: keyof typeof verbs, args: Record<string, unknown>) => { try { return await verbs[verb](args, {} as never) as Record<string, unknown>; } catch (error) { return { refused: (error as { reason?: string }).reason ?? String(error) }; } };
  let store: AutomergeDocStore | undefined;
  const layer = async () => { await book.words(); const at = await repo.find<LarDoc>(wikiLayers(name(), DAEMON_WIKI_SLUG).personal); store ??= new AutomergeDocStore(at); return at; };
  const pages = async () => (await layer()).doc()!.tiddlers;
  return { ask, boards, pages, layer, cards: async () => Object.keys(await pages()).filter((title) => title.startsWith(HANDLE_ANNOUNCE_PREFIX)).length };
}
/** Two devices of one face trade what each wrote, and each open layer joins what a page made apart alone says. */
const meet = async (...devices: Awaited<ReturnType<typeof stood>>[]): Promise<void> => {
  const layers = await Promise.all(devices.map((one) => one.layer()));
  for (const _ of [1, 2]) { for (const at of layers) for (const other of layers) if (at !== other) at.merge(other); await new Promise((next) => setImmediate(next)); }
};
/** Ben's card, signed by his name's first key, and his own key history on a board of its own. */
async function ben() {
  const seed = (n: number) => new Uint8Array(32).fill(n), pub = (n: number) => ed25519VerifyingKeyFromSeed(seed(n));
  const { chain: history } = await realKel([await pub(40)]), chain = [mintHandleInception(`0x${await pub(1)}`, history[0]!.prefix, "cd".repeat(32), handleKeyDigestOf(`0x${await pub(2)}`))];
  const card = await signHandleCard({ nym: chain[0]!.prefix, chain, glamour: "Kiln", parents: [], standing: null, fleetProof: null }, ed25519SignerFromSeed(seed(1)));
  const board = (...cards: HandleCard[]): LarDoc => { const doc = emptyLarDoc(); for (const one of cards) writeHandleAnnounce(doc, one); for (const event of history) writePersonaKelEvent(doc, event); return doc; };
  return { card, board };
}

test("a follow off the board writes one page and rests the proof, and with the board gone the word still reads", async () => {
  const ana = await stood(), { card, board } = await ben(); ana.boards.push(board(card));
  expect(await ana.ask("circle-add", { nym: card.nym, petname: "Benny" })).toEqual({ verb: "circle-add", circle: "following", nym: card.nym, added: true, heard: "stands", word: "Kiln", federated: false });
  ana.boards.length = 0;
  expect(await ana.ask("circle-list", { circle: "Following" })).toMatchObject({ members: [card.nym], people: [{ nym: card.nym, petname: "Benny", word: "Kiln" }] });
  expect([await ana.cards(), await ana.ask("circle-add", { nym: card.nym })]).toMatchObject([1, { added: false }]);
  // One person's keys by name: my own copy answers with no board left, and somebody nobody met answers none.
  expect([await ana.ask("circle-list", { nym: card.nym }), await ana.ask("circle-list", { nym: NOBODY })]).toMatchObject([{ nym: card.nym, chain: card.chain }, { chain: null }]);
});
test("somebody nobody has heard from rests, a late false card refuses, and the true one then speaks", async () => {
  const ana = await stood(), { card, board } = await ben();
  expect(await ana.ask("circle-add", { nym: card.nym })).toMatchObject({ added: true, heard: "unheard" });
  for (const bad of [{ ...card, sig: "00".repeat(64) }, { ...card, nym: NOBODY }, { nym: card.nym }]) expect(await ana.ask("circle-add", { nym: card.nym, circle: "family", card: bad })).toEqual({ refused: "card-rejected" });
  expect([await ana.cards(), await ana.ask("circle-list", { circle: "family" })]).toMatchObject([0, { members: [] }]);
  const early = await ana.ask("circle-add", { nym: card.nym, circle: "family", card });
  expect(early).toMatchObject({ added: true }); expect(await ana.cards()).toBe(1);
  ana.boards.push(board());
  expect(await ana.ask("circle-list", { circle: "family" })).toMatchObject({ people: [{ nym: card.nym, word: "Kiln" }] });
});
test("lifting a block names where they stand again, and each wrong ask refuses by its own name", async () => {
  const ana = await stood();
  for (const circle of ["following", "family", "blocked"]) await ana.ask("circle-add", { nym: NOBODY, circle });
  expect(await ana.ask("circle-list", { circle: "family" })).toMatchObject({ members: [] });
  expect(await ana.ask("circle-remove", { nym: NOBODY, circle: "blocked" })).toMatchObject({ removed: true, stands: ["following", "family"] });
  expect([await ana.ask("circle-add", { nym: "ben" }), await ana.ask("circle-remove", { nym: NOBODY, circle: "chess" }), await (await stood(false)).ask("circle-list", {})])
    .toEqual([{ refused: "no-such-person" }, { refused: "no-such-circle" }, { refused: "not-here-yet" }]);
  expect(Object.keys(await ana.pages()).filter((title) => title.startsWith(`${NAMES_BOOK}handle-`))).toHaveLength(1);
});
test("two devices of one face tag one friend apart, on a page that stands on both and on one each made alone, and nobody's circle or word gets lost", async () => {
  for (const before of [true, false]) {
    const laptop = await stood(), phone = await stood(false);
    await meet(laptop, phone);
    if (before) { await laptop.ask("circle-add", { nym: NOBODY }); await meet(laptop, phone); }
    await laptop.ask("circle-add", { nym: NOBODY, circle: "muted" }); await phone.ask("circle-add", { nym: NOBODY, circle: "blocked", petname: "Dee" });
    await meet(laptop, phone);
    for (const device of [laptop, phone]) {
      await expect.poll(() => device.ask("circle-list", { circle: "blocked" }), { message: `stood before: ${before}` }).toMatchObject({ people: [{ nym: NOBODY, petname: "Dee" }] });
      expect(await device.ask("circle-remove", { nym: NOBODY, circle: "blocked" }), `stood before: ${before}`).toMatchObject({ stands: before ? ["following", "muted"] : ["muted"] });
    }
  }
});
