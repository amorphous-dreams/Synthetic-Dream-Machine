/**
 * nexus-seal-rotate-anchor — the rotate lands its ROLL ANCHOR before it writes the new charter head, and a
 * roll whose anchor cannot land writes NOTHING.
 *
 * Proven, over a real persona vault + the charter doc on disk:
 *   · a lawful rotate lands the anchor on the board FIRST: at the moment the anchor lands, the charter on disk
 *     still stands at the closing head; afterwards the board holds the anchor that opens the new head;
 *   · an anchor that cannot be signed, or does not count (the `nexus-roll-anchor` door entry refusing with
 *     `NexusContractError`), refuses the rotate and leaves the charter byte-identical;
 *   · CONTROL: any other fault in the anchor step throws through, and still writes no head;
 *   · RED: on a running vessel with no face open, the roll splits by authority: the carriage anchor (the place's
 *     act) lands, the realm edge step (a face's act) answers `no-face-open` by name, and the head lands whole. The
 *     running vessel stands in at the two seams the command reaches it by: `face.resolve` answers what its custody
 *     door answers (`orNone` → null, else a refusal), and a face entry that names no face refuses as the vessel's store
 *     door does when it resolves none.
 *
 * The anchor step runs the real door entry (`storeVerb("nexus-roll-anchor", …)`, direct-held since no vessel
 * stands in this test) unless a test injects a fault in its place. The entry itself — not the module-level
 * `runNexusRollAnchor` it wraps — is where `nexus-seal.ts` now reaches it (the store's one door,
 * `store-door-verbs.ts`), so the fault rides the same seam the rotate itself calls through.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { afterEach, beforeEach, describe, test, expect, vi } from "vitest";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const anchorStep = vi.hoisted(() => ({
  fault: null as null | (() => Error),
  /** Answers the anchor step as landed while landing nothing: the head it lets through stands with no anchor. */
  skipLanding: false,
  charterDepthAtAnchor: [] as number[],
}));

/** A running vessel with no face open, as the command meets it: entries and acts it routes, by name. */
const faceless = vi.hoisted(() => ({ up: false, entries: [] as string[] }));

/** A face that rests locked: at the session preflight, or only once the edge step reaches it (it locked after). */
const locking = vi.hoisted(() => ({ atPreflight: null as number | null, atEdge: false, proved: [] as number[] }));

/** The retire step faults once the charter has moved: the closing head's keys stay held, and the roll still stands. */
const retiring = vi.hoisted(() => ({ faultNext: false, calls: 0 }));
vi.mock("../src/sealed-records.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sealed-records.js")>();
  return {
    ...real,
    retireSeats: async (...args: Parameters<typeof real.retireSeats>) => {
      retiring.calls += 1;
      if (retiring.faultNext) { retiring.faultNext = false; throw new Error("the seat entries at /secret/entries read torn"); }
      return real.retireSeats(...args);
    },
  };
});

vi.mock("../src/sealed-act-door.js", async () => {
  const real = await import("./support/node-holder-door.js");
  return {
    ...real,
    sealedAct: async (act: string, args: Record<string, unknown> = {}) => {
      if (faceless.up && act === "face.resolve") {
        if (args["orNone"] === true) return { face: null };
        const { SealedActRefused } = await import("@lararium/node");
        throw new SealedActRefused("act-refused", "this vessel holds no face open");
      }
      return real.sealedAct(act as never, args);
    },
  };
});

vi.mock("../src/store-door.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/store-door.js")>();
  return {
    ...real,
    proveFaceSession: async (face: number) => {
      locking.proved.push(face);
      if (locking.atPreflight === face) throw new real.RoutedVerbRefused(`local session refused: face-locked`, "face-locked");
    },
    storeVerb: async (
      verb: Parameters<typeof real.storeVerb>[0], args: Parameters<typeof real.storeVerb>[1],
      Refusal?: Parameters<typeof real.storeVerb>[2],
    ) => {
      if (faceless.up) {
        faceless.entries.push(verb);
        const { STORE_DOOR_FACE_VERBS, SealedActRefused } = await import("@lararium/node");
        if (STORE_DOOR_FACE_VERBS.has(verb) && args["face"] === undefined) throw new SealedActRefused("act-refused", "this vessel holds no face open");
      }
      if (verb === "nexus-roll-anchor-edge" && locking.atEdge) throw new real.RoutedVerbRefused("local session refused: face-locked", "face-locked");
      if (verb === "nexus-roll-anchor") {
        const { readNexusDoc } = await import("@lararium/node");
        const { larSealHome } = await import("../src/env.js");
        anchorStep.charterDepthAtAnchor.push(readNexusDoc(larSealHome())?.sealLineage?.length ?? 0);
        if (anchorStep.fault) throw anchorStep.fault();
        if (anchorStep.skipLanding) return { output: { anchorCid: "00".repeat(32), parents: [] }, via: "direct" as const };
      }
      return real.storeVerb(verb, args, Refusal);
    },
  };
});

import { larSealHome } from "../src/env.js";
import {
  generateOrLoadPersonaGroupRoot, makeNodePersonaPetnameStore, makeNodePersonaDeclarationStore, readNexusDoc,
  nexusCharterDocPath, NexusContractError,
} from "@lararium/node";
import { renameOwnPersona } from "@lararium/mesh/persona-petname";
import { declarePersonaHandle, standForKahuSeat } from "@lararium/mesh/persona-declare";
import { sealLineageHead } from "@lararium/mesh/nexus-seal-seed";
import { seatScratchCustody, type ScratchCustody } from "./support/scratch-custody.js";
import { sealRite, type SealRite } from "./seal-rite-fixture.js";
import { setMountedFace } from "@lararium/node";

// The house wears face 0, as `lares wear 0` leaves it: every seal step acts as the worn face (rulings/the-worn-face-is-the-default-reach).
beforeEach(() => { setMountedFace(0); });
afterEach(() => { setMountedFace(undefined); });

// The room each test and hook takes, stated where the file loads: a founding derives a key and every seat seals a
// entry, so a case here runs for seconds. A timeout stated inside a hook reaches no case the runner already collected.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const KAHU = ["Kahu Alpha", "Kahu Beta", "Kahu Gamma"];

describe("lares nexus seal rotate — the anchor lands before the head, or nothing lands", () => {
  let root: string;
  let prior: string | undefined;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "lares-rotate-anchor-"));
    prior = process.env["LAR_ROOT"];
    process.env["LAR_ROOT"] = root;
    anchorStep.fault = null;
    anchorStep.skipLanding = false;
    anchorStep.charterDepthAtAnchor = [];
    faceless.up = false;
    faceless.entries = [];
    locking.atPreflight = null;
    locking.atEdge = false;
    locking.proved = [];
    retiring.faultNext = false;
    retiring.calls = 0;
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    if (prior === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = prior;
    // A storage-backed Repo arms a trailing save on materialize; let it land before the dir goes.
    await new Promise((r) => setTimeout(r, 200));
    rmSync(root, { recursive: true, force: true });
  });
  // The seat reads the persona roster under the vessel key, so each test stands on a founded custody.
  // A founding derives a key from its route and every seat seals an entry, so a test here takes seconds under a
  // loaded suite: the room below belongs to that work, and no assertion reads a clock.
  let custody: ScratchCustody;
  beforeEach(async () => { vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 }); custody = await seatScratchCustody(); });
  afterEach(async () => { await custody.drop(); });
  // One rite per charter: the helper alone spells how a seat or a rotate arms the head it writes.
  let rite: SealRite;
  beforeEach(() => { rite = sealRite(); });

  /** Three personas stand for chairs; the genesis seats them armed for the same set. */
  async function seatedGenesis(): Promise<string[]> {
    const petnames = await makeNodePersonaPetnameStore();
    const declarations = await makeNodePersonaDeclarationStore();
    const keys: string[] = [];
    for (let i = 0; i < KAHU.length; i++) {
      const rt = await generateOrLoadPersonaGroupRoot(i);
      await renameOwnPersona(petnames, i, `compartment-${i}`);
      await declarePersonaHandle(declarations, i, KAHU[i]!);
      await standForKahuSeat(declarations, i, true);
      keys.push(rt.verifyingKey);
    }
    expect((await rite.seat()).code).toBe(0);
    return keys;
  }

  test("★ a lawful rotate lands the anchor while the charter still stands at the closing head ★", async () => {
    await seatedGenesis();
    const genesis = sealLineageHead(readNexusDoc(larSealHome()))!;

    const r = await rite.rotate();
    expect(r.code).toBe(0);
    expect(anchorStep.charterDepthAtAnchor).toEqual([1]);          // the anchor step ran against the closing head
    const head = sealLineageHead(readNexusDoc(larSealHome()))!;
    expect(head.predecessors).toEqual([genesis.epochCid]);
    const data = r.out["data"] as { rollAnchor: { cid: string; parents: number } | null; sealEpochCid: string };
    expect(data.rollAnchor, "the rotate wrote a head with no anchor").not.toBeNull();
    expect(data.sealEpochCid).toBe(head.epochCid);
    // A roll answers no keyring reading: nothing mints beside a charter epoch.
    expect(Object.keys(r.out["data"] as Record<string, unknown>)).not.toContain("keyring");
  });

  test("★ an anchor that cannot be signed or does not count leaves the charter UNWRITTEN ★", async () => {
    await seatedGenesis();
    const path = nexusCharterDocPath(larSealHome());
    const before = readFileSync(path);

    anchorStep.fault = () => new NexusContractError("refusing to write: the roll anchor does not count under the new roster (fail-closed).");
    const r = await rite.rotate();
    expect(r.code).not.toBe(0);
    expect(anchorStep.charterDepthAtAnchor).toEqual([1]);          // the step was reached …
    expect(readFileSync(path).equals(before)).toBe(true);           // … and the charter never moved
    expect(readNexusDoc(larSealHome())!.sealLineage!.length).toBe(1);

    // THE SAME ROLL RUN AGAIN LANDS: the refusal left nothing behind that a second run trips on.
    anchorStep.fault = null;
    const again = await rite.rotate();
    expect(again.code).toBe(0);
    expect(readNexusDoc(larSealHome())!.sealLineage!.length).toBe(2);
  });

  test("CONTROL — a fault of any other kind throws through the anchor step and still writes no head", async () => {
    await seatedGenesis();
    const path = nexusCharterDocPath(larSealHome());
    const before = readFileSync(path);

    anchorStep.fault = () => new Error("the board store faulted");
    const r = await rite.rotate();
    expect(r.code).not.toBe(0);
    expect(readFileSync(path).equals(before)).toBe(true);
  });

  test("★ a roll waits on its prior anchor: a rotate over an anchorless head refuses by name and writes nothing ★", async () => {
    await seatedGenesis();
    const path = nexusCharterDocPath(larSealHome());

    // CONTROL: the single-vault rotate anchors inside itself, so a second rotate over that head opens.
    expect((await rite.rotate()).code).toBe(0);
    expect(readNexusDoc(larSealHome())!.sealLineage!.length).toBe(2);
    expect((await rite.rotate()).code).toBe(0);
    expect(readNexusDoc(larSealHome())!.sealLineage!.length).toBe(3);

    // RED: a head whose roll landed no anchor (the step answered, nothing reached the board) blocks the next roll.
    anchorStep.skipLanding = true;
    expect((await rite.rotate()).code).toBe(0);
    anchorStep.skipLanding = false;
    const depth = readNexusDoc(larSealHome())!.sealLineage!.length;
    const before = readFileSync(path);
    const r = await rite.rotate();
    expect(r.code).not.toBe(0);
    expect(JSON.stringify(r.out)).toMatch(/prior-roll-unanchored/);
    expect(readFileSync(path).equals(before)).toBe(true);
    expect(readNexusDoc(larSealHome())!.sealLineage!.length).toBe(depth);
  });

  test("RED — a running vessel with no face open rolls whole: the place's carriage anchor lands, and the edge step answers no-face-open", async () => {
    await seatedGenesis();
    faceless.up = true;
    const r = await rite.rotate();
    expect(r.code, JSON.stringify(r.out)).toBe(0);
    expect(anchorStep.charterDepthAtAnchor).toEqual([1]);                  // the carriage anchor ran at the closing head …
    const data = r.out["data"] as { rollAnchor: unknown; edgeAnchor: unknown; chainDepth: number };
    expect(data.rollAnchor).not.toBeNull();                                  // … and landed
    expect(data.edgeAnchor).toEqual({ outcome: "no-face-open" });            // the face step named why it wrote nothing
    expect(data.chainDepth).toBe(2);                                         // no half roll: the head landed
    expect(readNexusDoc(larSealHome())!.sealLineage!.length).toBe(2);
    expect(faceless.entries).not.toContain("nexus-roll-anchor-edge");           // no face entry ran without a face
  });
  test("RED — the worn face whose session cannot open refuses the whole roll by the vessel's name before any card reads, and nothing is written", async () => {
    await seatedGenesis();
    const path = nexusCharterDocPath(larSealHome());
    const before = readFileSync(path);
    locking.atPreflight = 0;
    const r = await rite.rotate();
    expect(r.code).not.toBe(0);
    expect((r.out["error"] as { code: string }).code).toBe("face-locked");
    expect(anchorStep.charterDepthAtAnchor).toEqual([]);                    // no anchor step ran
    expect(readFileSync(path).equals(before)).toBe(true);                    // the charter never moved
    // CONTROL: the same roll with an open face proves its session and lands.
    locking.atPreflight = null;
    const again = await rite.rotate();
    expect(again.code, JSON.stringify(again.out)).toBe(0);
    expect(locking.proved).toEqual([0, 0]);                                  // the worn face tried, then proved
  });

  test("RED — a face that locks after the preflight costs the edge anchors alone: the charter lands, the closing keys retire, and the edge reads owed by name", async () => {
    await seatedGenesis();
    locking.atEdge = true;
    const r = await rite.rotate();
    expect(r.code, JSON.stringify(r.out)).toBe(0);
    const data = r.out["data"] as { rollAnchor: unknown; edgeAnchor: unknown; chainDepth: number; retiredSeatKeys: number };
    expect(data.rollAnchor).not.toBeNull();
    expect(data.edgeAnchor).toEqual({ outcome: "owed", face: 0, reason: "face-locked" });
    expect(data.chainDepth).toBe(2);
    expect(readNexusDoc(larSealHome())!.sealLineage!.length).toBe(2);
    expect(data.retiredSeatKeys).toBeGreaterThan(0);
  });

  test("RED — a retire that throws after the charter moved still runs the edge step and the emit, and names the fault: the roll stands", async () => {
    await seatedGenesis();
    retiring.faultNext = true;
    const r = await rite.rotate();
    expect(retiring.faultNext, "the retire step ran and faulted").toBe(false);
    expect(r.code, JSON.stringify(r.out)).toBe(0);
    const data = r.out["data"] as { edgeAnchor: { outcome: string }; chainDepth: number; retiredSeatKeys: number; retireFault: string | null };
    expect(data.chainDepth).toBe(2);
    expect(readNexusDoc(larSealHome())!.sealLineage!.length).toBe(2);
    expect(data.edgeAnchor.outcome, "the edge step still ran").toBe("anchored");
    expect(data.retiredSeatKeys).toBe(0);
    expect(data.retireFault, "the fault reads by name").toBe("retire-faulted");
    expect(JSON.stringify(r.out).includes("/secret/entries"), "the fault's text names no path").toBe(false);
    // CONTROL: the next roll's retire runs clean and reports no fault.
    const again = await rite.rotate();
    expect(again.code, JSON.stringify(again.out)).toBe(0);
    expect((again.out["data"] as { retireFault: string | null }).retireFault).toBeNull();
  });
});
