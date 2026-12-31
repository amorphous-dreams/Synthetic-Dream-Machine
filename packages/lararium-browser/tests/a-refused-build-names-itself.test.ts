/** A page the keeper refused hears the keeper's own words; only a place nobody unlocked reads as locked. */
import { expect, test } from "vitest";
import { BrowserCustodyRefused } from "../src/browser-custody.js";
import { seatKeeper, type KeeperSeat } from "../src/keeper-seat.js";

test("a build the keeper refused never reads as a locked place", () => {
  let refused: string | null = null;
  const unseat = seatKeeper("lararium-a", { refusal: () => refused } as KeeperSeat);
  const says = (reading: "sealed-locked" | "tree-unreadable", store = "lararium-a"): string => new BrowserCustodyRefused(reading, store).message;
  expect(says("sealed-locked")).toContain("unlock it with its passphrase first");
  refused = "pulama-image-unadmitted: the bundle abc stands unadmitted here";
  expect(says("sealed-locked")).toContain(`the keeper refused this vessel: ${refused}`);
  expect(says("sealed-locked")).not.toContain("unlock it");
  expect([says("tree-unreadable"), says("sealed-locked", "lararium-b")].some((line) => line.includes("the keeper refused")), "another reading and another store keep their own words").toBe(false);
  unseat();
});
