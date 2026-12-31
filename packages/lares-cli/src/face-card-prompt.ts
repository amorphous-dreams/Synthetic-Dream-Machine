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
import { cardServesHere, faceForFounding, faceWords, findFaceOnCard, type FaceCardAsk, type FaceFromCard, type FaceStandingHere } from "@lararium/mesh/face-card";
import { faceCardSeated, listAnchoredPersonas, listCardMarks, listFaceOrdinals, loadIdentityAnchors, seatFaceCard } from "@lararium/node";
import { promptSecret } from "./prompt-secret.js";
import { askYesNo, requireTty } from "./custody-prompt.js";
import type { ParsedArgs } from "./parse-args.js";

// The card reader loads at the ask: a test's setup file loads the founding's module graph before that test's own mocks.
const cardReader = () => import("./cold-card-readback.js");

const CARD_NAME = "your face card";
const PURPOSE = "every face of yours grows from this card; type it back to add a face, or to bring one back by the name you first gave it";

/** How this process reads a face card, whichever act asks: hidden on a terminal, as the whole card or two of its three sheets. A test installs its own. */
let reader: (verb: string) => Promise<string> = typedCardCode;
export function setFaceCardPrompt(read: (verb: string) => Promise<string>, says: (question: string) => Promise<boolean> = async () => true): void { reader = read; answers = says; }
/** How a person answers whether a face's words match their paper. */
let answers: (question: string) => Promise<boolean> = askYesNo;
export const readFaceCardCode = (verb: string): Promise<string> => reader(verb);

async function typedCardCode(verb: string): Promise<string> {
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
      process.stderr.write(`  ${err.message}. ${attemptWarning(ATTEMPT_BUDGET - tries, "read-back", ATTEMPT_BUDGET, "card line")}\n`);
    }
  }
}

/** Each face this house can read, and how many rest locked: a locked face keeps its anchors shut with it. */
async function standingFaces(): Promise<{ readonly faces: readonly FaceStandingHere[]; readonly locked: number }> {
  const read = await listAnchoredPersonas(), faces = (await Promise.all(read.map((index) => loadIdentityAnchors(index)))).filter((face) => face !== null);
  return { faces, locked: listFaceOrdinals().filter((index) => !read.includes(index)).length };
}

/**
 * Read the card a face standing here grew from. A true card that grew none of them (the paper of a try that never finished) asks again,
 * up to the attempt budget: a face grown from it would leave with that paper. Where every face rests locked nothing can compare, and the
 * person hears so before the card serves. The caller zero-fills the seed.
 */
async function readOwnFaceCard(verb: string): Promise<Uint8Array> {
  const { faces, locked } = await standingFaces();
  if (faces.length === 0 && locked > 0) process.stderr.write("  Every face of this house rests locked, so nobody can check this card against them. Type the card your other faces grew from.\n");
  for (let tries = 1; ; tries++) {
    const seed = await readFaceCard(verb);
    if (await cardServesHere(seed, faces)) return seed;
    seed.fill(0);
    if (tries >= ATTEMPT_BUDGET) throw new FaceCardUnread("card-another-face: this card grew none of the faces standing here; nothing was written");
    process.stderr.write(`  This card grew none of the faces standing here. ${attemptWarning(ATTEMPT_BUDGET - tries, "read-back", ATTEMPT_BUDGET)}\n`);
  }
}

/**
 * Run one act with the face `prefix` names, grown off the card a person types here. The card's words and its seed stay in this
 * process, and every key grown off it zero-fills as the act settles. A card that grew another face refuses before the act runs.
 */
export async function withFaceOnCard<T>(verb: string, prefix: string, act: (face: FaceFromCard) => Promise<T>): Promise<T> {
  const cardSeed = await readFaceCard(verb), face = await findFaceOnCard(cardSeed, { prefix }).finally(() => cardSeed.fill(0));
  if (face === null) throw new FaceCardUnread("card-another-face: this card grew another face than the one you named; nothing moved");
  try { return await act(face); } finally { for (const key of [face.root, face.recovery, face.circle]) key.seed.fill(0); }
}

/** The card this command holds, minted or typed once and serving each face the command founds. */
let held: Uint8Array | null = null;
/** Whether this command minted the card it holds, so no face can have grown from it before. */
let minted = false;
/** Whether this module seated the ceremony, rather than a harness. */
let seated = false;
/** End the command's card: the seed zero-fills and the ceremony this module seated leaves. */
export function dropFaceCard(): void {
  held?.fill(0);
  held = null;
  minted = false;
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

/**
 * Show a later face's own words before any key of it lands. A card minted in this command grew no face before, so the words only get
 * written down; a card typed here may bring a face back, and only the person's paper can say which.
 */
async function sayFaceWords(args: ParsedArgs, name: string, face: FaceFromCard): Promise<void> {
  const words = faceWords(face), out = args.flags["json"] === true ? process.stderr : process.stdout;
  out.write(`\n  ${name}: ${words}\n  Write this name and its three words on your face card's paper. They find this face again, even after you rename it.\n`);
  if (minted) return;
  out.write("  If you had this face before, your paper shows these same words. Other words mean you typed the name another way, and a new, empty face would stand here.\n  Does another device of yours still hold this face? Then answer no, and join from that device: a face brought back beside it writes apart from it, and neither hears the other.\n");
  // One sentence for every house: it never tells whether a locked face rests here.
  out.write("  This house compares only faces that stand open. Where one you keep locked could hold this same face, open it first.\n");
  if (await answers("  Go on with this face?")) return;
  for (const key of [face.root, face.recovery, face.circle]) key.seed.fill(0);
  throw new FaceCardUnread("face-words-declined: you turned this face back; nothing was written. Run it again with the name on your paper");
}

/** The ceremony one command seats: persona zero's fresh founding mints a card unless the person brings one (`card=true`). */
export function faceCardAsk(verb: string, args: ParsedArgs, printed: Array<Record<string, string>> = []): FaceCardAsk {
  return async ({ index, stands, name, root }) => {
    if (held === null) minted = index === 0 && !stands && args.flags["card"] !== true;
    if (held === null && index === 0 && !stands && !minted) process.stderr.write("  This card brings back the FIRST face you ever made with it, whatever name you give now. If your paper shows another name first, stop here (Ctrl-C) and use that one; then bring each other face back by its own first name.\n");
    held ??= index === 0 && !stands && args.flags["card"] !== true ? await showNewCard(args, printed) : await readOwnFaceCard(verb);
    const face = await faceForFounding(held, { index, ...(name === undefined ? {} : { name }), ...(root === undefined ? {} : { root }) }, (await standingFaces()).faces, listCardMarks(index));
    if (index > 0 && root === undefined) await sayFaceWords(args, name ?? "", face);
    return face;
  };
}

/** Seat the ceremony for this command, unless a harness seated its own. */
export function seatFaceCardPrompt(verb: string, args: ParsedArgs, printed?: Array<Record<string, string>>): void {
  if (faceCardSeated()) return;
  seatFaceCard(faceCardAsk(verb, args, printed));
  seated = true;
}
