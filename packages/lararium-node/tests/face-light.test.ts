import { describe, expect, test, vi } from "vitest";
import { faceLives, type FaceLifeEffects } from "@lararium/mesh/face-lifecycle";
import { adoptFirstLit, composeRefusalHearing, faceLight, openingNewer, settleFaceSaves, type FaceLightPorts } from "../src/face-light.js";

const settle = async (): Promise<void> => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

/** A vessel's lit set over a scripted custody: h0 stands lit, any other face lights by hand, and every drain gets answered by hand. */
function vessel(opts: { served?: number[]; open?: Set<number>; standing?: FaceLightPorts["faceStanding"]; ordinalOf?: FaceLightPorts["ordinalOf"] } = {}) {
  const served = opts.served ?? [0, 1];
  const open = opts.open ?? new Set(served);
  const drains = new Map<number, { resolve: () => void; reject: (e: unknown) => void }>();
  const events: string[] = [];
  let lend!: ReturnType<typeof faceLight>;
  const effects: FaceLifeEffects = {
    light: async (ordinal) => ({ atomKey: `k${ordinal}`, custody: null }),
    drainSaves: (ordinal) => new Promise<void>((resolve, reject) => { events.push(`drain h${ordinal}`); drains.set(ordinal, { resolve, reject }); }),
    dropWorker: async () => {},
    teardownHost: (ordinal) => { events.push(`teardown h${ordinal}`); },
    recompose: async () => {},
    onDark: (ordinal) => { events.push(`dark h${ordinal}`); },
    log: () => {},
  };
  const lives = faceLives(effects, { nonce: "boot" });
  lives.adopt(0, { atomKey: "k0", custody: "p:1" });
  const faceClosed = vi.fn(async (custodyId: string) => { events.push(`face.closed ${custodyId}`); });
  const lightFace = vi.fn(async (ordinal: number) => { await lives.light(ordinal); });
  const ports: FaceLightPorts = {
    faceLife: lives,
    served: async () => served.filter((o) => open.has(o)),
    closingAtSource: () => [],
    custodyIdOf: (ordinal) => `f${ordinal}`,
    custodyOpeningNow: () => null,
    faceStanding: opts.standing ?? (async (face) => {
      const ordinal = "ordinal" in face ? face.ordinal : Number(face.custodyId.slice(1));
      return { ordinal, custodyId: `f${ordinal}`, unlocked: open.has(ordinal) };
    }),
    ...(opts.ordinalOf ? { ordinalOf: opts.ordinalOf } : {}),
    faceClosed, lightFace, log: () => {},
  };
  lend = faceLight(ports);
  return { lives, lend, drains, events, open, faceClosed, lightFace };
}

describe("the island's refusal of a manifest face reaches that face's own life", () => {
  const STALE = "FaceHoldsNoPrekeySecret: [daemon-keyhive] it holds none";
  test("the hearing maps the island's atom key (any case, with or without 0x) to the ordinal the open composed, under the opening it composed", async () => {
    const v = vessel({ served: [0, 1, 2] });
    v.lives.adopt(1, { atomKey: "0xAbCd01", custody: null });
    v.lives.adopt(2, { atomKey: "ef02", custody: null });
    const hear = composeRefusalHearing([
      { ordinal: 1, atomKey: "0xAbCd01", opening: v.lives.opening(1)! },
      { ordinal: 2, atomKey: "ef02", opening: v.lives.opening(2)! },
    ], v.lives);
    hear("abcd01", STALE);
    expect(v.lives.refusedLights()).toEqual([{ ordinal: 1, cause: STALE }]);
    expect(v.lives.state(2).kind, "another face of the same open keeps standing").toBe("lit");
    hear("0xEF02", STALE);
    expect(v.lives.refusedLights().map((r) => r.ordinal)).toEqual([1, 2]);
  });
  test("CONTROLS: a key the open never composed changes nothing; a refusal from an open whose face has since lit anew names a life that left", async () => {
    const v = vessel({ served: [0, 1] });
    v.lives.adopt(1, { atomKey: "k1", custody: null });
    const stale = composeRefusalHearing([{ ordinal: 1, atomKey: "k1", opening: v.lives.opening(1)! }], v.lives);
    composeRefusalHearing([{ ordinal: 1, atomKey: "k1", opening: v.lives.opening(1)! }], v.lives)("someone-else", STALE);
    expect(v.lives.state(1).kind).toBe("lit");
    const closed = v.lives.close(1, "lock");
    v.drains.get(1)!.resolve(); await closed; await settle();
    await v.lives.light(1);
    stale("k1", STALE);
    expect(v.lives.state(1).kind, "the new life keeps its island entry").toBe("lit");
    expect(v.lives.refusedLights()).toEqual([]);
  });
});

describe("a face's waiting saves at its teardown", () => {
  const rest = () => {
    const waiting = new Map([["doc-a", 1], ["doc-b", 2], ["doc-c", 0]]);
    const forgot: string[][] = [], kept: string[][] = [];
    return { waiting, forgot, kept, ports: {
      keep: (ids: readonly string[]) => { kept.push([...ids]); return ids.reduce((n, id) => n + (waiting.get(id) ?? 0), 0); },
      forget: (ids: readonly string[]) => { forgot.push([...ids]); let n = 0; for (const id of ids) { n += waiting.get(id) ?? 0; waiting.delete(id); } return n; },
    } };
  };
  test("RED: a REFUSED face's waiting saves stay held: nothing forgets them, and the count names what waits for its next light", () => {
    const r = rest();
    expect(settleFaceSaves(["doc-a", "doc-b", "doc-c"], "refused", r.ports)).toEqual({ dropped: 0, held: 3 });
    expect(r.forgot, "no save of a refused face leaves memory").toEqual([]);
    expect(r.kept, "the rest keeps them, recording each document's own actor before it leaves the cache").toEqual([["doc-a", "doc-b", "doc-c"]]);
    expect(r.waiting.get("doc-b")).toBe(2);
  });
  test("CONTROL: a face that CLOSED (its drain answered) forgets what its documents still carry, as it did", () => {
    const r = rest();
    expect(settleFaceSaves(["doc-a", "doc-b", "doc-c"], undefined, r.ports)).toEqual({ dropped: 3, held: 0 });
    expect(r.forgot).toEqual([["doc-a", "doc-b", "doc-c"]]);
    expect(r.kept).toEqual([]);
  });
});

describe("the light watch", () => {
  test("a pūlama's close drains the face's saves under its session, then the vessel answers face.closed", async () => {
    const v = vessel();
    const closing = v.lend.closing("f0", "p:1");
    await settle();
    expect(v.events, "no face.closed before the drain").toEqual(["drain h0"]);
    v.drains.get(0)!.resolve();
    await closing;
    expect(v.events).toEqual(["drain h0", "teardown h0", "dark h0", "face.closed f0"]);
  });

  test("a face whose drain faults answers no face.closed over unsealed saves", async () => {
    const v = vessel();
    const closing = v.lend.closing("f0", "p:1");
    await settle();
    v.drains.get(0)!.reject(new Error("seal refused"));
    await expect(closing).rejects.toThrow("seal refused");
    expect(v.faceClosed).not.toHaveBeenCalled();
  });

  test("a forced lock: the lit set no longer serves the face, so the next sweep closes it through its actor", async () => {
    const v = vessel();
    v.open.delete(0);
    await v.lend.sweep();
    expect(v.events).toEqual(["drain h0"]);
    v.drains.get(0)!.resolve(); await settle();
    expect(v.lives.state(0).kind).toBe("dark");
  });

  test("a served face its pūlama names closing lights not on the dark's replay, by the custody id kept past its dark", async () => {
    const v = vessel({ served: [0, 1] });
    const ports = { closing: ["f1"] };
    const lives = v.lives;
    await lives.light(1);
    const lend = faceLight({
      faceLife: lives, served: async () => [0, 1], closingAtSource: () => ports.closing,
      custodyIdOf: (o) => `f${o}`, custodyOpeningNow: () => null,
      faceStanding: async () => null, lightFace: v.lightFace, log: () => {},
    });
    const closing = lives.close(1, "the pūlama closes it");
    v.drains.get(1)!.resolve(); await closing; await settle();
    v.lightFace.mockClear();
    await lend.sweep();
    expect(v.lightFace).not.toHaveBeenCalled();
    ports.closing = [];
    await lend.sweep();
    expect(v.lightFace).toHaveBeenCalledWith(1);
  });
  test("F2: a pūlama's close whose custody read faults answers nothing; a face named by its kept custody id needs no read", async () => {
    const faulted = vessel({ standing: async () => { throw new Error("the pūlama channel dropped"); } });
    await expect(faulted.lend.closing("f0", "p:1")).rejects.toThrow("the pūlama channel dropped");
    expect(faulted.faceClosed, "no face.closed for a face this vessel could not name").not.toHaveBeenCalled();
    const kept = vessel({ standing: async () => { throw new Error("never read"); }, ordinalOf: (custodyId) => custodyId === "f0" ? 0 : undefined });
    const closing = kept.lend.closing("f0", "p:1");
    await settle();
    kept.drains.get(0)!.resolve();
    await closing;
    expect(kept.faceClosed).toHaveBeenCalledWith("f0", "p:1");
  });

  test("F4: a close naming an opening before the one the face lives under answers nothing and closes nothing; one naming a later opening closes the older life whole before it answers", async () => {
    const v = vessel();
    await settle();
    expect(v.lives.custodyOf(0)).toBe("p:1");
    await v.lend.closing("f0", "p:0");
    expect(v.lives.state(0).kind, "a stale close leaves the newer life standing").toBe("lit");
    expect(v.faceClosed, "and no key locks under it").not.toHaveBeenCalled();
    const closing = v.lend.closing("f0", "p:2");
    await settle();
    expect(v.events).toContain("drain h0");
    v.drains.get(0)!.resolve();
    await closing;
    expect(v.lives.state(0).kind).toBe("dark");
    expect(v.faceClosed).toHaveBeenCalledWith("f0", "p:2");
    expect(openingNewer("boot:3", "boot:2")).toBe(true);
    expect(openingNewer("boot:2", "boot:3")).toBe(false);
    expect(openingNewer("a:3", "b:2"), "two holders' openings never order").toBe(false);
  });

  test("F3: the island's first open adopts a sibling before its custody read lands, so a pūlama's close in that gap closes it", async () => {
    const v = vessel();
    let custody!: (c: string | null) => void;
    const adopting = adoptFirstLit(v.lives, 1, "k1", () => new Promise((r) => { custody = r; }));
    expect(v.lives.state(1).kind, "lit before the read answers").toBe("lit");
    const closing = v.lend.closing("f1", "p:1");
    await settle();
    expect(v.events).toContain("drain h1");
    custody("p:1");
    await adopting;
    v.drains.get(1)!.resolve();
    await closing;
    expect(v.faceClosed).toHaveBeenCalledWith("f1", "p:1");
  });
});
