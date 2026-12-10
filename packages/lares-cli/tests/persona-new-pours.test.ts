/**
 * PERSONA NEW POURS ITS FACE (reorg, the founding law, ruled 2026-12-09): a face born on a standing vessel wears ONCE with
 * `settle: true`, so the vessel answers after its pool catch-up ran every leaf of `faces/<pet name>/` through INGEST, then the
 * face worn before wears again. The pour's idempotence rests on the INGEST verb (founding-ingest-idempotent, tw5): a second
 * catch-up over the same tree lands nothing and adds no heads.
 */
import { describe, test, expect } from "vitest";
import { pourFoundedFace } from "../src/commands/persona.js";

type Frame = Record<string, unknown>;
const fakeDoor = (answers: (frame: Frame) => Frame | null) => {
  const sent: Frame[] = [];
  const send = async (frame: Frame): Promise<Frame | null> => { sent.push(frame); return answers(frame); };
  return { sent, send: send as never };
};

describe("persona new pours its face, then wears the prior face again", () => {
  test("RED: a settle wear onto the new face, then a plain wear back onto the face worn before", async () => {
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 0 } : { op: "wear", face: f["face"], held: true });
    expect(await pourFoundedFace(2, door.send)).toEqual({ poured: true, wornAgain: 0 });
    expect(door.sent).toEqual([{ op: "census" }, { op: "wear", face: 2, yes: true, settle: true }, { op: "wear", face: 0, yes: true }]);
  });

  test("CONTROL: a refused wear pours nothing and moves no mount back", async () => {
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 0 } : { op: "wear", status: "error", errorMessage: "face-not-open" });
    expect(await pourFoundedFace(1, door.send)).toEqual({ poured: false, why: "face-not-open" });
    expect(door.sent.filter((f) => f["op"] === "wear")).toHaveLength(1);
  });

  test("CONTROL: the face already worn pours in place and wears nothing again", async () => {
    const door = fakeDoor((f) => f["op"] === "census" ? { op: "census", worn: 1 } : { op: "wear", face: 1, held: true, already: true });
    expect(await pourFoundedFace(1, door.send)).toEqual({ poured: true });
    expect(door.sent.filter((f) => f["op"] === "wear")).toHaveLength(1);
  });
});
