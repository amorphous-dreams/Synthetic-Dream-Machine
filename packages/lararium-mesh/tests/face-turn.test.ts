import { describe, expect, test } from "vitest";
import { faceTurnLadder, type FaceTurnPorts, type FaceTurnShoreRead, type FaceTurnStanding } from "../src/face-turn.js";

type Shore = { readonly tag: string };
type Mount = { readonly raw: number | undefined };

/** A vessel over in-memory ports: `open` names the faces standing unlocked, `lit` the pūlama's lit set (absent: no pūlama). */
function vessel(opts: {
  open?: readonly number[]; lit?: readonly number[]; worn?: number; unlocked?: boolean; held?: string | null;
  shore?: FaceTurnShoreRead<Shore>; recompose?: (worn: number | undefined) => FaceTurnStanding;
} = {}) {
  const logs: string[] = [];
  const told: number[] = [];
  const composed: Array<number | undefined> = [];
  const order: string[] = [];
  let raw: number | undefined = opts.worn ?? 0;
  let byOpening = true;
  const open = new Set(opts.open ?? [0, 1, 2]);
  const ports: FaceTurnPorts<Shore, Mount> = {
    isUnlocked: () => opts.unlocked ?? true,
    faceStanding: async (o) => (o > 9 ? null : { unlocked: open.has(o) }),
    ...(opts.lit ? { litSet: () => opts.lit!, tellWorn: async (face: number) => { told.push(face); } } : {}),
    mount: {
      worn: () => raw, read: () => ({ raw }), set: (f) => { raw = f; }, restore: (m) => { raw = m.raw; }, clear: () => { raw = undefined; },
      byOpening: () => byOpening, setByOpening: (v) => { byOpening = v; },
    },
    recompose: async () => { composed.push(raw); order.push("recompose"); return opts.recompose?.(raw) ?? { standing: `sovereign h${raw}` }; },
    ...(opts.shore ? { shoreFlush: async () => { order.push("shore"); return opts.shore; } } : {}),
    heldSaves: (act) => (opts.held ? `${act} would drop them: ${opts.held}` : null),
    standing: () => `sovereign h${raw}`,
    onLog: (line) => { logs.push(line); },
  };
  return { wear: faceTurnLadder(ports), logs, told, composed, order, worn: () => raw, byOpening: () => byOpening };
}

const reason = (a: unknown): string | undefined => (a as { refusal?: { reason: string } }).refusal?.reason;
const unwritten: FaceTurnShoreRead<Shore> = { reading: { tag: "stuck" }, whole: false, lines: ["island daemon left one"], strands: ["island daemon left one"], stuck: (w) => (w === null ? [] : [w]) };

describe("the wear ladder refuses in one order", () => {
  test("custody-locked comes first, before any face reads", async () => {
    const v = vessel({ unlocked: false, lit: [0] });
    expect(reason(await v.wear(5))).toBe("custody-locked");
  });
  test("face-dark names the lit list under a pūlama, ahead of face-not-open", async () => {
    const v = vessel({ lit: [2, 0], open: [0, 2] });
    const answer = await v.wear(1);
    expect(reason(answer)).toBe("face-dark");
    expect((answer as { refusal: { lit?: readonly number[] } }).refusal.lit).toEqual([0, 2]);
    expect((answer as { errorMessage: string }).errorMessage).toBe("the pūlama holds h1 dark (lit: h0, h2): `lares pulama light 1` lights it from your route");
  });
  test("face-not-open with no pūlama: a shut face and a face that stands nowhere read apart", async () => {
    const v = vessel({ open: [0] });
    expect((await v.wear(1) as { errorMessage: string }).errorMessage).toBe("face h1 stands shut: `lares pulama light 1` lights it from your route, then wear it");
    expect((await v.wear(12) as { errorMessage: string }).errorMessage).toBe("no face h12 stands on this vessel");
  });
  test("the face already worn answers already, names the mount by choice and tells the pūlama", async () => {
    const v = vessel({ lit: [0, 1] });
    expect(await v.wear(0)).toEqual({ op: "wear", face: 0, held: true, already: true, standing: "sovereign h0" });
    expect(v.byOpening()).toBe(false);
    expect(v.told).toEqual([0]);
    expect(v.composed).toEqual([]);
  });
  test("saves-held refuses before the shore flushes, and yes never turns it", async () => {
    const v = vessel({ held: "h2 holds 3", shore: unwritten });
    expect(reason(await v.wear(1, true))).toBe("saves-held");
    expect(v.order).toEqual([]);
  });
  test("shore-unwritten refuses with the reading; yes turns past it, the flush running before the recompose", async () => {
    const v = vessel({ shore: unwritten });
    const refused = await v.wear(1);
    expect(reason(refused)).toBe("shore-unwritten");
    expect((refused as { errorMessage: string }).errorMessage).toContain("left records unwritten on h0 (island daemon left one)");
    expect(v.worn()).toBe(0);
    const turned = await v.wear(1, true);
    expect(turned).toMatchObject({ op: "wear", face: 1, held: true, standing: "sovereign h1", shore: { tag: "stuck" } });
    expect(v.order).toEqual(["shore", "shore", "recompose"]);
  });
});

describe("the wear ladder turns and rolls back", () => {
  test("ROTATION over lit {0,1,2}: h0 -> h2 -> h1, each wear told to the pūlama; a dark face refuses with the lit list", async () => {
    const v = vessel({ lit: [0, 1, 2] });
    expect(await v.wear(2)).toMatchObject({ face: 2, standing: "sovereign h2" });
    expect(await v.wear(1)).toMatchObject({ face: 1, standing: "sovereign h1" });
    expect(v.told).toEqual([2, 1]);
    expect(v.composed).toEqual([2, 1]);
    const dark = await v.wear(3);
    expect(reason(dark)).toBe("face-dark");
    expect((dark as { refusal: { lit?: readonly number[] } }).refusal.lit).toEqual([0, 1, 2]);
    expect(v.worn()).toBe(1);
  });
  test("a refused composition wears the face it left again, restoring the mount and its opening flag exactly", async () => {
    const v = vessel({ recompose: (w) => (w === 1 ? { standing: "floor", refused: "h1 gate refused" } : { standing: `sovereign h${w}` }) });
    const answer = await v.wear(1);
    expect(answer).toMatchObject({ op: "wear", face: 1, switchRefused: "h1 gate refused", wornAgain: 0, standing: "sovereign h0" });
    expect(v.worn()).toBe(0);
    expect(v.byOpening()).toBe(true);
  });
  test("a second refusal clears the mount: the vessel stands at the floor, every key held", async () => {
    const v = vessel({ recompose: (w) => (w === undefined ? { standing: "floor" } : { standing: "floor", refused: `h${w} refused` }) });
    const answer = await v.wear(1);
    expect(answer).toMatchObject({ face: 1, standing: "floor", switchRefused: "h1 refused" });
    expect(v.worn()).toBeUndefined();
    expect(v.composed).toEqual([1, 0, undefined]);
    expect(v.logs.at(-1)).toBe("the composition wearing h1 did not stand, nor h0 again; the vessel stands at the floor, every key held");
  });
  test("a recompose that throws restores the mount before the fault reaches the caller", async () => {
    const v = vessel({ recompose: () => { throw new Error("island fell"); } });
    await expect(v.wear(2)).rejects.toThrow("island fell");
    expect(v.worn()).toBe(0);
    expect(v.byOpening()).toBe(true);
  });
});
