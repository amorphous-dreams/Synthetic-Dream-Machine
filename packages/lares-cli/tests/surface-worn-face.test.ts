/**
 * surface-worn-face — `lares surface open` and `surface face` act as the WORN face (rulings/the-worn-face-is-the-default-reach).
 *
 * Several faces may stand open while one stands worn (the daemon mount, `lares wear N`); the door reads the worn face
 * (`face.resolve` with `worn`), never the bare one-open-face resolution that refuses whenever several stand open. A door
 * that already answered as a face (a spirit's burn) passes that index, and no resolution runs.
 */
import { afterEach, describe, expect, test, vi } from "vitest";

const seam = vi.hoisted(() => ({ calls: [] as Array<[string, Record<string, unknown>]> }));
vi.mock("../src/sealed-act-door.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/sealed-act-door.js")>();
  return { ...actual, sealedAct: vi.fn(async (act: string, args: Record<string, unknown>) => { seam.calls.push([act, args]); return { face: 0 }; }) };
});
vi.mock("@lararium/mesh/persona-petname", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lararium/mesh/persona-petname")>();
  return { ...actual, ownPersonaPetname: vi.fn(async () => "Heron Lantern"), };
});

import { LIVE_SURFACE_DOORS } from "../src/commands/surface.js";
afterEach(() => { seam.calls.length = 0; });

describe("the face `lares surface` acts as", () => {
  test("★ the door asks the vessel for the WORN face ★", async () => {
    expect(await LIVE_SURFACE_DOORS.face()).toEqual({ index: 0, petname: "Heron Lantern" });
    expect(seam.calls).toEqual([["face.resolve", { worn: true }]]);
  });

  test("a face a door already answered as rides as answered and asks no resolution", async () => {
    expect((await LIVE_SURFACE_DOORS.face(2)).index).toBe(2);
    expect(seam.calls).toEqual([]);
  });
});
