/** What one face's devices tell each other about their homes at another Nexus, and the cold key only the card wakes. */
import { expect, test } from "vitest";
import { ed25519 } from "@noble/curves/ed25519.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { hex } from "../src/crypto.js";
import { closeCircleSeed, dropDeviceAbroad, facesAbroad, openCircleSeed, sayAskAbroad, sayCircleAbroad, sayDeviceAbroad, sayNewsAbroad, sayPassAbroad, sayWayAbroad } from "../src/face-abroad.js";

const NEXUS = `nexus-${"ab".repeat(32)}`, OTHER = `nexus-${"cd".repeat(32)}`, CIRCLE = "b2".repeat(32), LATER = "c3".repeat(32), PHONE = "d4".repeat(32);

test("the record says where a face went, circles smallest name first, and a device that leaves takes its news along", () => {
  const doc = emptyLarDoc() as LarDoc;
  sayWayAbroad(doc, NEXUS, { charter: "the charter\nof two lines", consent: "{}" });
  sayWayAbroad(doc, NEXUS, { admit: "the admit" });
  for (const circle of [LATER, CIRCLE]) sayCircleAbroad(doc, NEXUS, circle, { key: "k", archive: "a", seed: "s" });
  sayDeviceAbroad(doc, NEXUS, PHONE, { home: "home", card: "card" });
  sayNewsAbroad(doc, NEXUS, { home: "home", circle: CIRCLE, events: ["one"] });
  sayAskAbroad(doc, NEXUS, PHONE, { asks: "a pass" });
  expect(facesAbroad(doc).get(NEXUS)!.passes.size).toBe(0);
  sayPassAbroad(doc, NEXUS, PHONE, { certificate: "c", grant: "g" });
  sayWayAbroad(doc, OTHER, { charter: "another" });
  const at = facesAbroad(doc).get(NEXUS)!;
  expect(at).toMatchObject({ charter: "the charter\nof two lines", consent: "{}", admit: "the admit", news: [{ home: "home", circle: CIRCLE, events: ["one"] }] });
  expect([...at.circles.keys()]).toEqual([CIRCLE, LATER]);
  expect(at.devices.get(PHONE)).toEqual({ home: "home", card: "card" });
  expect([at.asks.get(PHONE), at.passes.get(PHONE)]).toEqual([{ asks: "a pass" }, { certificate: "c", grant: "g" }]);
  dropDeviceAbroad(doc, NEXUS, PHONE);
  expect(facesAbroad(doc).get(NEXUS)).toMatchObject({ news: [], asks: new Map(), passes: new Map() });
  expect(facesAbroad(doc).get(NEXUS)!.devices.size).toBe(0);
  expect(facesAbroad(doc).get(OTHER)!.charter).toBe("another");
  expect(facesAbroad(undefined).size).toBe(0);
});

test("the card opens a circle's cold seed; another card, another circle and another Nexus open nothing", () => {
  const card = new Uint8Array(32).fill(7), seed = new Uint8Array(32).fill(9), closed = closeCircleSeed(seed, hex(ed25519.getPublicKey(card)), NEXUS, CIRCLE);
  expect(openCircleSeed(closed, card, NEXUS, CIRCLE)).toEqual(seed);
  expect(openCircleSeed(closed, new Uint8Array(32).fill(8), NEXUS, CIRCLE)).toBeNull();
  expect(openCircleSeed(closed, card, NEXUS, LATER)).toBeNull();
  expect(openCircleSeed(closed, card, OTHER, CIRCLE)).toBeNull();
});
