/** residency-actions — an ACTION verb's args read whole or refuse: no half-named move reaches a bag. */
import { expect, test } from "vitest";
import { parseResidencyAction, writesBag } from "../src/residency-actions.js";

const read = (action: string, args: Record<string, unknown>) => parseResidencyAction({ action, args, requestId: "r", requestedBy: "person" } as never);
const transfer = { title: "T", "from-bag": "a", "to-bag": "b", "change-id": "c" }, load = { "source-uri": "s", "to-bag": "b", "change-id": "c" };
const layer = { "from-bag": "a", "to-bag": "b", "change-id": "c" }, moved = { fromBag: "a", toBag: "b", changeId: "c" };

test.each<[string, Record<string, unknown>, Record<string, unknown>]>([
  ["ADD", transfer, { title: "T", ...moved }], ["COPY", transfer, { title: "T", ...moved }], ["MOVE", transfer, { title: "T", ...moved }],
  ["MOVE", { ...transfer, shadow: true }, { title: "T", ...moved, shadow: true }], ["MOVE", layer, moved],
  ["CLEAR", { bag: "b" }, { bag: "b" }], ["DROP", { bag: "b" }, { bag: "b" }],
  ["CREATE", { bag: "b" }, { bag: "b", plane: "catalog" }], ["CREATE", { bag: "b", plane: "floor" }, { bag: "b", plane: "floor" }],
  ["LOAD", load, { sourceUri: "s", toBag: "b", changeId: "c" }],
])("%s %j reads whole, and refuses with any needed arg gone or empty", (verb, args, reads) => {
  expect(read(verb, args)).toEqual({ verb, requestId: "r", requestedBy: "person", ...reads });
  for (const key of Object.keys(args)) {
    if (key === "plane" || key === "shadow") continue;
    const { [key]: _gone, ...rest } = args;
    if (!(verb === "MOVE" && key === "title" && !("shadow" in args))) expect(read(verb, rest), `${key} gone`).toBeNull();
    expect(read(verb, { ...args, [key]: "" }), `${key} empty`).toBeNull();
  }
});

test.each<[string, Record<string, unknown>]>([
  ["echo", transfer], ["add", transfer], ["ADD", layer], ["ADD", { ...transfer, shadow: true }], ["MOVE", { ...transfer, shadow: "yes" }], ["DROP", { bag: 42 }],
])("%s %j refuses", (verb, args) => { expect(read(verb, args)).toBeNull(); });

test("a retired bag refuses each verb that writes into a standing bag, and no other", () => {
  expect(["ADD", "COPY", "MOVE", "CLEAR", "LOAD", "INGEST", "DROP", "CREATE"].filter(writesBag)).toEqual(["ADD", "COPY", "MOVE", "CLEAR", "LOAD", "INGEST"]);
});
