import { describe, expect, it } from "vitest";
import { fnv32, fnv32Hex } from "../src/small-hash.js";

function oldFNV32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const samples = [
  "",
  "a",
  "A longer string that exercises the FNV-1a loop over many character codes.",
  "ʻōlelo",
  "🌊",
];

describe("small FNV-1a hash", () => {
  it("matches the established loop for numeric and padded hexadecimal answers", () => {
    for (const text of samples) {
      expect(fnv32(text)).toBe(oldFNV32(text));
      expect(fnv32Hex(text)).toBe(oldFNV32(text).toString(16).padStart(8, "0"));
    }
  });

  it("pins the empty and single-character answers", () => {
    expect(fnv32Hex("")).toBe("811c9dc5");
    expect(fnv32Hex("a")).toBe("e40c292c");
  });
});
