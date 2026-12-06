import { describe, expect, it } from "vitest";
import { HOST_DOOR_ADDRESSES, BARE_ADDRESS, POOL_COMMITS, HOUSE_ANSWERS } from "../src/host-door-addresses.js";

describe("host door addresses", () => {
  it("lists the three addresses the bin seats as host doors, each a lar: bearing", () => {
    expect([...HOST_DOOR_ADDRESSES].sort()).toEqual([BARE_ADDRESS, POOL_COMMITS, HOUSE_ANSWERS].sort());
    for (const a of HOST_DOOR_ADDRESSES) expect(a).toMatch(/^lar:\/\/\/[a-z-]+\.[a-z-]+\.[a-z-]+$/);
  });
});
