/** What one device's share lines ask of a lock that other devices of the face also move (`share-acts`). */
import { expect, test } from "vitest";
import { seatedElsewhere, shareActs, type LandedShares, type ShareAct } from "../src/share-acts.js";
import { shareEntryKey, type ShareEntry } from "../src/share-config.js";

const line = (slug: string, read: string, write = ""): ShareEntry => ({ slug, kind: "wiki", read, write, owner: "ana" });
const landed = (...lines: ShareEntry[]): LandedShares => new Map(lines.map((one) => [shareEntryKey(one), one]));
/** A lock two devices move, as the acts of each landing leave it. */
const lock = (seats: Map<string, string>, acts: readonly ShareAct[]): Map<string, string> => { for (const { who, does } of acts) if (does === "end") seats.delete(who); else seats.set(who, does); return seats; };

test("one device ends a guest, and the other wakes with its own unchanged line: the guest stays out", () => {
  const desktop = [line("notes", "ben")], seats = lock(new Map(), shareActs(desktop, landed()));
  expect([...seats]).toEqual([["ben", "read"]]);
  lock(seats, [{ share: "ana/notes", who: "ben", does: "end" }]);
  expect([...lock(seats, shareActs(desktop, landed(...desktop)))]).toEqual([]);
});

test("a device that never heard of a guest leaves them seated, and says another device seated them", () => {
  expect(shareActs([], landed())).toEqual([]);
  expect(seatedElsewhere(["ben"], undefined)).toEqual(["ben"]);
  expect(seatedElsewhere(["ben", "cy"], line("notes", "cy"))).toEqual(["ben"]);
  expect(seatedElsewhere(["kid"], line("notes", "*"))).toEqual([]);
});

test("a name a hand took out of the file ends that seat, and so does a whole line taken out", () => {
  expect(shareActs([line("notes", "cy")], landed(line("notes", "ben cy")))).toEqual([{ share: "ana/notes", who: "ben", does: "end" }]);
  expect(shareActs([], landed(line("notes", "ben")))).toEqual([{ share: "ana/notes", who: "ben", does: "end" }]);
});

test("a right that changed asks for the new one alone, and a name that came asks for its seat", () => {
  expect(shareActs([line("notes", "ben cy", "")], landed(line("notes", "", "ben")))).toEqual([{ share: "ana/notes", who: "ben", does: "read" }, { share: "ana/notes", who: "cy", does: "read" }]);
  expect(shareActs([line("notes", "*")], landed(line("notes", "")))).toEqual([{ share: "ana/notes", who: "*", does: "read" }]);
});

test("a file gone or torn ends nobody, and a device with no memory of a landing ends nobody", () => {
  expect(shareActs(null, landed(line("notes", "ben")))).toEqual([]);
  expect(shareActs([line("notes", "ben")], landed()).filter(({ does }) => does === "end")).toEqual([]);
});
