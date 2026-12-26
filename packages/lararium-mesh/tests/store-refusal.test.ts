/** A store that refuses a change reaches whoever asked for the write: the door rejects, and never answers as landed. */
import { describe, expect, test, vi } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { claimStagedFloor, landOnFloor, type FloorPin, type FloorPinHome } from "../src/floor-pin.js";
import { emptyLarDoc } from "../src/base-doc.js";
import { readLedgeredVouches } from "../src/edge-ledger.js";

/** Each shared document resolves to a handle whose change applies and whose store then refuses. */
vi.mock("../src/deterministic-doc.js", () => ({
  edgeLedgerDocUrl: () => "automerge:ledger",
  realmVouchBoardDocUrl: () => "automerge:vouches",
  materializeSharedLarDoc: async () => refusingHome(),
}));

const REFUSED = new Error("store-refused");
/** A daemon document whose change applies and whose store then refuses. */
function refusingHome(): FloorPinHome {
  const doc = emptyLarDoc();
  return { doc: () => doc, change: (fn) => { fn(doc); return Promise.reject(REFUSED); } };
}

describe("a refused store", () => {
  test("floor-pin: a floor write rejects, and a boot's claim never reads as claimed", async () => {
    const ports = { home: refusingHome(), floorKey: () => null };
    await expect(landOnFloor(ports, () => {})).rejects.toBe(REFUSED);
    const staged = { nexus: "n", manifest: "a".repeat(64), local: { state: "staged", base: "b".repeat(64), receipt: "c".repeat(64) } } as unknown as FloorPin;
    await expect(claimStagedFloor(ports, staged, "boot-1")).rejects.toBe(REFUSED);
  });

  test("edge-ledger: a read whose ledger write refuses rejects", async () => {
    await expect(readLedgeredVouches({ repo: {} as Repo, realm: "ab".repeat(32), vesselKey: "cd".repeat(32) })).rejects.toBe(REFUSED);
  });
});
