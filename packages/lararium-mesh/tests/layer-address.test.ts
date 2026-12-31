import { expect, test } from "vitest";
import { faceFromCard } from "../src/face-card.js";
import { hexToBytes } from "../src/crypto.js";
import { parseAutomergeUrl } from "@automerge/automerge-repo";
import { LayerAddressRefused, canonDocUrl, layerDocUrl, wikiAddressKey, wikiLayers } from "../src/layer-address.js";

const nameOf = async (card: number, face: number, generation = 0): Promise<Uint8Array> =>
  hexToBytes((await faceFromCard(new Uint8Array(32).fill(card), face, generation)).name.slice(2));

test("two devices of one face reach one address, and the face's rotated keys leave it standing", async () => {
  const [laptop, phone, rotated] = [await nameOf(7, 0), await nameOf(7, 0), await nameOf(7, 0, 3)];
  const at = (name: Uint8Array) => layerDocUrl(wikiAddressKey(name, "garden"), "personal");
  expect(at(phone)).toBe(at(laptop));
  expect(at(rotated)).toBe(at(laptop));
  expect(parseAutomergeUrl(at(laptop)).binaryDocumentId.length).toBe(32);
});

test("another face, another wiki and another layer each stand at an address of their own", async () => {
  const name = await nameOf(7, 0), all = [
    layerDocUrl(wikiAddressKey(name, "garden"), "personal"), layerDocUrl(wikiAddressKey(name, "garden"), "working"),
    layerDocUrl(wikiAddressKey(name, "forge"), "personal"), layerDocUrl(wikiAddressKey(await nameOf(7, 1), "garden"), "personal"),
  ];
  expect(new Set(all).size).toBe(all.length);
});

test("a guest who holds one wiki's key and guesses with it reaches no other wiki", async () => {
  const name = await nameOf(7, 0), handed = wikiAddressKey(name, "garden");
  const others = ["personal", "working"].map((layer) => layerDocUrl(wikiAddressKey(name, "forge"), layer));
  for (const guess of [handed, wikiAddressKey(handed, "forge")]) for (const layer of ["personal", "working"]) expect(others).not.toContain(layerDocUrl(guess, layer));
});

test("a short key and a blank name refuse", () => {
  expect(() => wikiAddressKey(new Uint8Array(16), "garden")).toThrow(LayerAddressRefused);
  expect(() => layerDocUrl(new Uint8Array(32), "")).toThrow(LayerAddressRefused);
});

test("a wiki's canon stands apart from its layers, and a later canon stands where the one it follows computes it", async () => {
  const [laptop, phone] = [wikiAddressKey(await nameOf(7, 0), "garden"), wikiAddressKey(await nameOf(7, 0), "garden")];
  const first = canonDocUrl(laptop), second = canonDocUrl(laptop, first), third = canonDocUrl(laptop, second);
  expect([canonDocUrl(phone), canonDocUrl(phone, first), canonDocUrl(phone, second)]).toEqual([first, second, third]);
  expect(canonDocUrl(phone, `${first}#heads`), "the heads a url carries name no other document").toBe(second);
  expect(new Set([first, second, third, ...["working", "personal"].map((layer) => layerDocUrl(laptop, layer))]).size).toBe(5);
  expect(() => canonDocUrl(laptop, "a wiki's name")).toThrow(LayerAddressRefused);
});

test("one road answers every layer at the address each step computes, whatever the word, and wipes the name it was handed", async () => {
  const name = await nameOf(7, 0), before = canonDocUrl(wikiAddressKey(name, "garden"));
  for (const word of ["daemon", "herm", "crossroads", "forge", "kahu", "library", "sensorium", "Garden", "a.dotted.word", "two words", "ʻāina", "bags/none"]) {
    const key = wikiAddressKey(name, word);
    for (const followed of [undefined, before]) {
      const spent = name.slice();
      expect(wikiLayers(spent, word, followed), word).toEqual({ canon: canonDocUrl(key, followed), working: layerDocUrl(key, "working"), personal: layerDocUrl(key, "personal") });
      expect(spent.every((byte) => byte === 0), "the copy leaves blank").toBe(true);
    }
  }
  const refused = name.slice();
  expect(() => wikiLayers(refused, "")).toThrow(LayerAddressRefused);
  expect(refused.every((byte) => byte === 0), "a refusal wipes it too").toBe(true);
  expect(wikiLayers(name.slice(), "garden").working, "a word's capitals still name another wiki").not.toBe(wikiLayers(name.slice(), "Garden").working);
});
