/**
 * ONE DID SPELLING — the vessel mints its DID from its verifying key through the one law
 * (`didFromVerifyingKey`: "0x" + the bare 32-byte hex), and `requireLarDid` refuses every other spelling: a `did:web:` stub, a
 * bare verifying key.
 */
import { describe, test, expect } from "vitest";
import { didFromVerifyingKey, isLarDid, requireLarDid } from "../src/index.js";

const VERIFYING_KEY = "ab".repeat(32);

describe("★ the vessel DID carries ONE spelling across every host ★", () => {
  test("the minter and the shape law agree", () => {
    const did = didFromVerifyingKey(VERIFYING_KEY);
    expect(did).toBe(`0x${VERIFYING_KEY}`);
    expect(isLarDid(did)).toBe(true);
  });

  test("★ a second spelling refuses loud: a did:web stub, a bare key, an uppercase hex ★", () => {
    for (const stray of ["did:web:elyncia.app/vessels/host%3Agarden", VERIFYING_KEY, `0x${VERIFYING_KEY.toUpperCase()}`, "0xdid", ""]) {
      expect(isLarDid(stray), stray).toBe(false);
      expect(() => requireLarDid(stray, "a reader"), stray).toThrow(/one spelling|0x/);
    }
  });
});
