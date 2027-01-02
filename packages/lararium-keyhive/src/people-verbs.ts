/**
 * people-verbs — THE TYPED FOLLOW: `circle-add`, `circle-remove` and `circle-list` over the names book of the face that asks.
 *
 * A follow writes one page for the person, tagged with the circle (`people-book`), and rests beside it the signed cards their name stood on, off
 * the boards this house holds and any card the ask carried. Nothing reaches a board. A page's own checkbox writes the same tag with no verb.
 *
 * A CARRIED CARD THAT PROVES FALSE REFUSES WHOLE: nothing rests and nobody gets followed on the strength of it. One whose owner's key history
 * has not come rests beside the page and waits for it.
 *
 * A WORD OF MINE FOR SOMEBODY ENTERS AND NEVER COMES BACK in an act's answer, since an act's outcome rests in the clear; `circle-list` reads it out.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/membership-doctrine#/the-two-stacks
 */
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { HandleCard } from "@lararium/mesh/handle-card";
import { followIn, unfollowIn, type PeopleChange } from "@lararium/mesh/people-book";
import { carriedCopy, chainHeard, peopleHeard, proofOf } from "@lararium/mesh/people-heard";
import type { StoredLarRecord } from "@lararium/mesh/stored-value";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { VerbContext, VerbReactor } from "@lararium/tw5";
import type { FaceBook } from "./face-book.js";

export interface PeopleVerbPorts {
  /** The names book of the face that asks; null where no face stands. */
  readonly bookOf: (vctx: VerbContext) => FaceBook | null;
  /** The boards this house holds now: cards and owners' key histories. One that has not come counts as absent, and nothing waits for it. */
  readonly boards: () => Promise<readonly (LarDoc | null)[]>;
}

const WHY: Readonly<Record<Extract<PeopleChange, { refusal: string }>["refusal"], string>> = {
  "no-such-person": "that spells nobody's lasting id; it reads `handle-` and 64 letters and digits, whole",
  "no-such-circle": "no circle of yours goes by that word",
  "not-here-yet": "this face's book of names has not opened here yet: it travels from your other device, or waits in this face's folder; try again once it comes",
};
const said = (args: Readonly<Record<string, unknown>>, key: string): string => typeof args[key] === "string" ? args[key].trim() : "";

export function makePeopleVerbs(ports: PeopleVerbPorts): Readonly<Record<"circle-add" | "circle-remove" | "circle-list", VerbReactor>> {
  const book = (verb: string, vctx: VerbContext): FaceBook => {
    const held = ports.bookOf(vctx);
    if (held === null) throw new VerbRefusal("no-face", `no-face: ${verb}: no face stands here to hold a book of names`);
    return held;
  };
  const turned = (verb: string, change: PeopleChange): boolean => {
    if ("refusal" in change) throw new VerbRefusal(change.refusal, `${change.refusal}: ${verb}: ${WHY[change.refusal]}`);
    return change.moved;
  };
  return {
    "circle-add": async (args, vctx) => {
      const nym = said(args, "nym"), circle = said(args, "circle") || "following", petname = said(args, "petname"), copies = [...await ports.boards()];
      let carried: Readonly<Record<string, StoredLarRecord>> = {};
      if (typeof args["card"] === "object" && args["card"] !== null) {
        const copy = await carriedCopy(nym, args["card"] as HandleCard, copies);
        if (copy === null) throw new VerbRefusal("card-rejected", "card-rejected: circle-add: the carried card does not belong to this name, or proves false; nobody got followed");
        copies.unshift(copy); carried = copy.tiddlers;
      }
      const held = book("circle-add", vctx), proof = { ...carried, ...await proofOf(nym, copies) };
      const added = turned("circle-add", await held.turnPeople((mine) => followIn(mine, { nym, circle, ...(petname === "" ? {} : { petname }) }), proof));
      const [heard] = await peopleHeard([nym], copies);
      return { verb: "circle-add", circle, nym, added, heard: heard!.stands, ...("word" in heard! && heard.word !== undefined ? { word: heard.word } : {}), federated: false };
    },
    "circle-remove": async (args, vctx) => {
      const nym = said(args, "nym"), circle = said(args, "circle") || "following";
      const held = book("circle-remove", vctx), removed = turned("circle-remove", await held.turnPeople((mine) => unfollowIn(mine, { nym, circle })));
      // Lifting a block gives back every circle that lay beneath it, so the answer names where they stand now.
      const left = (await held.people() ?? []).filter(({ people }) => people.some((one) => one.nym === nym)).map((one) => one.circle);
      return { verb: "circle-remove", circle, nym, removed, stands: left, federated: false };
    },
    "circle-list": async (args, vctx) => {
      const held = book("circle-list", vctx), nym = said(args, "nym");
      // ONE PERSON'S KEYS, by name: the longest history that proves itself over my own copy and every board here; null for somebody nobody here met.
      if (nym !== "") return { verb: "circle-list", nym, chain: await chainHeard(nym, [...await ports.boards(), await held.copies()]), federated: false };
      const word = said(args, "circle"), circles = await held.people(word === "" ? undefined : word);
      if (circles === null) throw new VerbRefusal("not-here-yet", `not-here-yet: circle-list: ${WHY["not-here-yet"]}`);
      const everyone = [...new Set(circles.flatMap(({ people }) => people.map(({ nym }) => nym)))];
      const words = new Map((await peopleHeard(everyone, [...await ports.boards(), await held.copies()])).flatMap((one) => "word" in one && one.word !== undefined ? [[one.nym, one.word] as const] : []));
      const told = circles.map(({ circle, people }) => ({ circle, people: people.map((one) => ({ ...one, ...(words.has(one.nym) ? { word: words.get(one.nym)! } : {}) })) }));
      return word === "" ? { verb: "circle-list", circles: told, federated: false }
        : { verb: "circle-list", circle: word, members: [...new Set(told.flatMap(({ people }) => people.map(({ nym }) => nym)))].sort(), people: told.flatMap(({ people }) => people), federated: false };
    },
  };
}
