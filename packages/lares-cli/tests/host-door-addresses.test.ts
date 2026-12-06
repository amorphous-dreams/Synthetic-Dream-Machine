import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HOST_DOOR_ADDRESSES, BARE_ADDRESS, POOL_COMMITS, HOUSE_ANSWERS } from "../src/host-door-addresses.js";

describe("host door addresses", () => {
  it("lists every address the bin seats as a host door", () => {
    const bin = readFileSync(new URL("../src/bin/lares.ts", import.meta.url), "utf8");
    const seated = [...bin.matchAll(/seatHostDoor\(([A-Z_]+),/g)].map((m) => m[1]);
    const byName: Record<string, string> = { BARE_ADDRESS, POOL_COMMITS, HOUSE_ANSWERS };
    expect(seated.length).toBeGreaterThan(0);
    for (const name of seated) expect(HOST_DOOR_ADDRESSES).toContain(byName[name!]);
  });
  it("the shim sends a listed head past the fast record road", () => {
    const shim = readFileSync(new URL("../bin/lares.mjs", import.meta.url), "utf8");
    expect(shim).toMatch(/HOST_DOOR_ADDRESSES\.includes\(head\)/);
    expect(shim).toMatch(/!hostDoor/);
  });
});
