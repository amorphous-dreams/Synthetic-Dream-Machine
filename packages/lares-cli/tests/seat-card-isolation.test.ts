/**
 * seat-card-isolation.test.ts — a CLI suite run keeps its own card: no test reads, stamps from or removes the seat card
 * of the bench it runs in.
 *
 * A bench holds one card at `<bench>/.lares/seat`, and every `lares` call walks up from its working directory to it.
 * A suite that drove a door from the bench's own cwd picked that card up and stamped `work=` onto its puts (meme-command
 * failed five ways), and a suite that clears a card could take the bench's own. The vitest setup file
 * `support/seat-card-sealed.ts` stands each worker in a scratch cwd with no card above it and no `LARES_SEAT_CARD` named.
 */
import { describe, expect, test } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cardPathOf, findSeat, seatHere, SEAT_CARD_ENV } from "../src/seat-card.js";

const here = dirname(fileURLToPath(import.meta.url));
/** The card of the bench this suite file lives in, where one stands: the bytes and mtime a run must leave alone. */
const benchCard = (() => {
  for (let dir = resolve(here); ; dir = dirname(dir)) {
    const at = cardPathOf(dir);
    if (existsSync(at)) return at;
    if (dirname(dir) === dir) return null;
  }
})();
const stand = (at: string | null) => (at === null ? null : { bytes: readFileSync(at, "utf8"), mtimeMs: statSync(at).mtimeMs });

describe("a CLI test run keeps its bench's seat card", () => {
  test("the worker's cwd walk finds no card, and no card is named by the environment", () => {
    expect(process.env[SEAT_CARD_ENV] ?? "").toBe("");
    expect(findSeat(process.cwd())).toBeNull();
    expect(seatHere(process.cwd())).toBeNull();
  });

  test("a door call from the worker's cwd stamps nobody and leaves the bench's card byte-identical", async () => {
    const before = stand(benchCard);
    const { seatStamp } = await import("../src/seat-card.js");
    expect(seatStamp(seatHere(process.cwd()), process.cwd())).toHaveProperty("nobody");
    expect(stand(benchCard)).toEqual(before);
  });
});
