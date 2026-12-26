/** An open board's address says by itself that it was computed as one, so any thread of any vessel can tell it from a private document. */
import { expect, test } from "vitest";
import { parseAutomergeUrl, type AutomergeUrl } from "@automerge/automerge-repo";
import { hex } from "../src/crypto.js";
import { canonOfferDocUrl, crossroadsDocUrl, hostingDocUrl, isOpenGround, realmAnnounceDocUrl } from "../src/deterministic-doc.js";
import { floorGenesisDocUrl } from "../src/genesis-doc.js";

const addressOf = (url: AutomergeUrl): string => hex(parseAutomergeUrl(url).binaryDocumentId as Uint8Array).padEnd(64, "0");
const nexus = "ab".repeat(32);

test("every board reads as open ground; a private, a random and an altered address do not", () => {
  for (const url of [crossroadsDocUrl(nexus), realmAnnounceDocUrl(nexus), canonOfferDocUrl(nexus), hostingDocUrl(nexus, "cd".repeat(32))]) {
    const address = addressOf(url);
    expect(isOpenGround(address)).toBe(true);
    expect(isOpenGround(`${address[0] === "0" ? "1" : "0"}${address.slice(1)}`), "one changed digit").toBe(false);
  }
  expect(isOpenGround(addressOf(floorGenesisDocUrl()))).toBe(false);
  for (let n = 0; n < 1000; n += 1) expect(isOpenGround(hex(crypto.getRandomValues(new Uint8Array(16))).padEnd(64, "0"))).toBe(false);
});
