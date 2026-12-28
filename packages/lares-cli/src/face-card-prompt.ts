/**
 * face-card-prompt — THE CARD A PERSON'S FACES GROW FROM, at the terminal (`@lararium/mesh/face-card`).
 *
 * One cold seed on one paper card grows every face: its root, its recovery key, its circle key and its private name. A
 * founding of persona zero draws a fresh seed, prints the card through the one cold-card printer and reads it back before any
 * key of the face lands. Every later face asks for that card, and so does a founding that stopped after its root landed.
 *
 * The seed rests in this process for the length of one command and nowhere else: `dropFaceCard` zero-fills it.
 */
import { ATTEMPT_BUDGET, attemptWarning } from "@lararium/mesh/attempt-budget";
import { ColdKeyCardError, coldKeyCode, coldKeySeedFromCode, mintColdKey, openCardSheets } from "@lararium/mesh/cold-key-card";
import { faceFromCard, type FaceCardAsk } from "@lararium/mesh/face-card";
import { faceCardSeated, seatFaceCard } from "@lararium/node";
import { promptSecret } from "./prompt-secret.js";
import { requireTty } from "./custody-prompt.js";
import type { ParsedArgs } from "./parse-args.js";

// The card reader loads at the ask: a test's setup file loads the founding's module graph before that test's own mocks.
const cardReader = () => import("./cold-card-readback.js");

const CARD_NAME = "your face card";
const PURPOSE = "every face of yours grows from this card; type it back to add a face or to bring one back";

/** Read the person's card code, typed hidden on a terminal. */
export async function readFaceCardCode(verb: string): Promise<string> {
  requireTty(verb);
  const first = (await promptSecret("type one recovery sheet or the whole card: ")).trim();
  if (/^[a-z ]+$/i.test(first) && first.includes(" ")) {
    const second = await promptSecret("type one more recovery sheet: ");
    const seed = openCardSheets(second.trim() ? [first, second] : [first]);
    try { return coldKeyCode(seed); } finally { seed.fill(0); }
  }
  return (await cardReader()).readCardLines(CARD_NAME, first);
}

/** A typed code that never read as a card: nothing was written. */
export class FaceCardUnread extends Error {
  override readonly name = "FaceCardUnread";
}

/** Read the person's card to its seed, up to the attempt budget. The caller zero-fills it. */
export async function readFaceCard(verb: string): Promise<Uint8Array> {
  for (let tries = 1; ; tries++) {
    try { return coldKeySeedFromCode(await readFaceCardCode(verb)); }
    catch (err) {
      if (!(err instanceof ColdKeyCardError)) throw err;
      if (tries >= ATTEMPT_BUDGET) throw new FaceCardUnread(`${err.message}; nothing was written`);
      process.stderr.write(`  ${err.message}. ${attemptWarning(ATTEMPT_BUDGET - tries, "read-back")}\n`);
    }
  }
}

/** The card this command holds, minted or typed once and serving each face the command founds. */
let held: Uint8Array | null = null;
/** Whether this module seated the ceremony, rather than a harness. */
let seated = false;
/** End the command's card: the seed zero-fills and the ceremony this module seated leaves. */
export function dropFaceCard(): void {
  held?.fill(0);
  held = null;
  afterEarlierRun = false;
  if (seated) { seatFaceCard(null); seated = false; }
}

/** Whether this founding runs where an earlier run already began: that run may have printed papers no key stands behind. */
let afterEarlierRun = false;
export function noteEarlierRun(stands: boolean): void { afterEarlierRun = stands; }

/**
 * A PAPER THAT OPENS NOTHING GETS NAMED BEFORE ITS REPLACEMENT PRINTS. A paper prints and reads back before its key lands, so a
 * run that stopped between the two left a paper no key answers. Two papers in one drawer look alike; these words part them.
 */
export function sayPaperReplaced(args: ParsedArgs, paper: string, keep = ""): void {
  if (!afterEarlierRun || args.flags["json"] === true) return;
  process.stdout.write(`An earlier run began here. If it gave you ${paper}, throw that one away: it opens nothing, and the one that prints next takes its place.\n${keep}`);
}

/** Mint a card, print it and read it back. The printed facts land in `printed` for the command's own answer. */
async function showNewCard(args: ParsedArgs, printed: Array<Record<string, string>>): Promise<Uint8Array> {
  sayPaperReplaced(args, "a face card or recovery sheets", "To use the ones you already wrote down, stop here (Ctrl-C) and run the same command again with card=true.\n");
  const cold = await mintColdKey();
  try {
    printed.push(...await (await cardReader()).readBack(args, [{ chair: CARD_NAME, purpose: PURPOSE, seed: new Uint8Array(cold.seed), digest: cold.digest }], 0, "", args.flags["whole-card"] !== true));
    return new Uint8Array(cold.seed);
  } finally { cold.seed.fill(0); }
}

/** The ceremony one command seats: persona zero's fresh founding mints a card unless the person brings one (`card=true`). */
export function faceCardAsk(verb: string, args: ParsedArgs, printed: Array<Record<string, string>> = []): FaceCardAsk {
  return async ({ index, stands }) => {
    held ??= index === 0 && !stands && args.flags["card"] !== true ? await showNewCard(args, printed) : await readFaceCard(verb);
    return faceFromCard(held, index);
  };
}

/** Seat the ceremony for this command, unless a harness seated its own. */
export function seatFaceCardPrompt(verb: string, args: ParsedArgs, printed?: Array<Record<string, string>>): void {
  if (faceCardSeated()) return;
  seatFaceCard(faceCardAsk(verb, args, printed));
  seated = true;
}
