/**
 * household-seat-names-its-source.test — THE VESSEL'S SEAT NAMES THE CHECKOUT IT FOLLOWS, AND HANDS IT TO EVERY ISLAND (work/canon-live).
 *
 * The daemon island's action reactors carry no disk grant list, so a household's checkout wave into house canon (the checkout
 * watch, `vessel lay`) clears there only where the seat names the canon source the holding rests under (`houseCanonSource`).
 *
 * RED: a canon source standing in a checkout seats as a household with that source; one standing in no checkout seats none.
 */
import { describe, test, expect, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { houseCanonIsHousehold, houseCanonSource, houseCanonSlugsSeated, seatHouseCanon } from "@lararium/mesh/kahu-canon-reach";
import { seatHouseCanonFromCheckout } from "../src/kahu-realm.js";

const before = houseCanonSlugsSeated();
const dirs: string[] = [];
afterEach(() => { seatHouseCanon(before); for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

function house(checkout: boolean): string {
  const root = mkdtempSync(join(tmpdir(), "household-seat-"));
  dirs.push(root);
  mkdirSync(join(root, "bags", "lares"), { recursive: true });
  if (checkout) writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
  return join(root, "bags");
}

describe("the household seat names the checkout it follows (work/canon-live)", () => {
  test("RED: a canon source in a checkout seats a household naming that source", () => {
    const bags = house(true);
    seatHouseCanonFromCheckout(bags);
    expect(houseCanonIsHousehold()).toBe(true);
    expect(houseCanonSource()).toBe(resolve(bags));
  });

  test("CONTROL: a canon source in no checkout seats a shared tier naming no source", () => {
    seatHouseCanonFromCheckout(house(false));
    expect(houseCanonIsHousehold()).toBe(false);
    expect(houseCanonSource()).toBeNull();
  });
});
