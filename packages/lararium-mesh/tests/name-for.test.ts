/** name-for — one word to show for a key: my own word, else the maker's where it stands free, else the word beside, else a short key. */
import { describe, expect, test } from "vitest";
import { nameFor, shortKey } from "../src/name-for.js";

const KEY = "automerge:2akvofn9mXyZ", none = new Set<string>();

describe("nameFor", () => {
  test("my own word wins, even over a word another thing shows: I chose it", () => {
    expect(nameFor({ key: KEY, nickname: "notes", petname: "maras", taken: none, beside: "mara-notes" })).toBe("maras");
    expect(nameFor({ key: KEY, nickname: "notes", petname: "notes", taken: new Set(["notes"]), beside: "mara-notes" })).toBe("notes");
  });
  test("the maker's word shows where nothing else holds it, and gives way where something does", () => {
    expect(nameFor({ key: KEY, nickname: "notes", taken: none, beside: "mara-notes" })).toBe("notes");
    expect(nameFor({ key: KEY, nickname: "notes", taken: new Set(["notes"]), beside: "mara-notes" })).toBe("mara-notes");
  });
  test("with every word taken or blank the head of the key shows, never a scheme", () => {
    expect(nameFor({ key: KEY, nickname: "notes", taken: new Set(["notes", "mara-notes"]), beside: "mara-notes" })).toBe("2akvofn9");
    expect(nameFor({ key: KEY, nickname: "notes", taken: new Set(["notes"]) })).toBe("2akvofn9");
    expect(nameFor({ key: KEY, nickname: " ", petname: "", taken: none, beside: null })).toBe("2akvofn9");
    expect(shortKey("0xABCDEF0123456")).toBe("ABCDEF01");
  });
  test("a word book reads as the taken words as it stands", () => {
    expect(nameFor({ key: KEY, nickname: "notes", taken: new Map([["notes", 1]]), beside: "mara-notes" })).toBe("mara-notes");
  });
});
