/**
 * store-door.test.ts — M1 and H2 of the door-warden golden-path pass, plus H1's own-decision socket close.
 *
 * Proven:
 *   · M1: a verb routed through a standing-but-not-yet-serving ("parked") vessel waits with no budget: no clock ends the
 *     wait, a person's interrupt does, and it names the request id to read back.
 *   · M1 CONTROL: the verb settling wins the race outright, naming nothing.
 *   · H1: the instant the wait ends on a person's interrupt, `throughStoreDoor` aborts the still-open verb socket itself
 *     (`invokeLocal`'s `signal`), so no socket stays open mute for a wait nobody is still holding.
 *   · H2: `pokeSealHomeRefold` reaches the standing vessel's door (`seal-home-refold`) exactly when one
 *     stands, and is a complete no-op (no connection attempted at all) when none does — nothing to poke, no
 *     wasted `ownedStore` act for a no-op entry.
 */
import { describe, expect, it, vi } from "vitest";
import { VesselUnavailable, VESSEL_LOCKED, PLACE_FACELESS } from "@lararium/mesh/answer-home";

vi.mock("../src/local-connector.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/local-connector.js")>();
  return { ...actual, udsAlive: vi.fn(), whoHolds: vi.fn(), udsSocketPresent: vi.fn(() => true), invokeLocal: vi.fn() };
});
vi.mock("../src/custody-door.js", () => ({ vesselStanding: vi.fn(async () => ({ reading: "vessel", unlocked: true, composing: false })) }));
vi.mock("../src/env.js", () => ({ vesselDid: vi.fn(async () => "did:test"), larSealHome: vi.fn(() => "/tmp/unused-seal") }));

import { udsAlive, whoHolds, invokeLocal } from "../src/local-connector.js";
import { vesselStanding } from "../src/custody-door.js";
import { throughStoreDoor, pokeSealHomeRefold, StoreDoorInterrupted, storeVerb, storeFailure, VesselLocked, VesselComposing } from "../src/store-door.js";

describe("throughStoreDoor — a holder-reading wait on a parked vessel, ended by an event (M1, H1)", () => {
  it("a verb parked behind a boot that never serves waits through every probe; a person's interrupt ends it, and ITS OWN SOCKET IS ABORTED (H1)", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    let probes = 0;
    vi.mocked(whoHolds).mockImplementation(async () => { probes += 1; return { phase: "parked", holder: "vessel", message: "a vessel (pid 4242) holds the store at /tmp/x" }; });
    let aborted = false;
    vi.mocked(invokeLocal).mockImplementation((_verb, _args, _by, opts) => new Promise((_resolve, reject) => {
      // The never-settling "parked" shape, EXCEPT it honours an abort exactly as the real socket-backed `invokeLocal` does.
      opts?.signal?.addEventListener("abort", () => { aborted = true; reject(new Error("aborted")); }, { once: true });
    }));
    const interrupt = new AbortController();
    const door = throughStoreDoor({ verb: "nexus-kapae", args: {}, direct: async () => ({}), holderAlive: () => true, interrupt: interrupt.signal, interactive: true });
    const settled = door.then(() => "settled", () => "refused");
    await vi.waitFor(() => expect(probes).toBeGreaterThan(2), { timeout: 4000 });   // the door kept reading its holder and never gave up
    expect(aborted).toBe(false);
    interrupt.abort();                                            // the person's own event
    await expect(door).rejects.toBeInstanceOf(StoreDoorInterrupted);
    expect(await settled).toBe("refused");
    expect(aborted).toBe(true);           // H1 — the decision closed the socket; nothing kept it open mute
  });

  it("CONTROL: a verb that settles promptly wins the race outright, naming no holder, with no abort ever fired", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(null);   // nothing answers — irrelevant once the verb settles first
    let aborted = false;
    vi.mocked(invokeLocal).mockImplementation((_verb, _args, _by, opts) => {
      opts?.signal?.addEventListener("abort", () => { aborted = true; }, { once: true });
      return Promise.resolve({ status: "done", requestId: "r1" });
    });

    const r = await throughStoreDoor({ verb: "nexus-kapae", args: {}, direct: async () => ({}) });
    expect(r.via).toBe("daemon");
    expect(aborted).toBe(false);
  });
});

describe("pokeSealHomeRefold — poke only when a vessel stands (H2)", () => {
  it("does nothing at all when no vessel answers — no verb attempted", async () => {
    vi.mocked(udsAlive).mockResolvedValue(false);
    vi.mocked(invokeLocal).mockClear();
    await pokeSealHomeRefold();
    expect(invokeLocal).not.toHaveBeenCalled();
  });

  it("reaches the standing vessel's `seal-home-refold` entry when one answers", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue({ phase: "serving", holder: "vessel", message: "" });
    vi.mocked(invokeLocal).mockClear();
    vi.mocked(invokeLocal).mockResolvedValue({ status: "done", requestId: "r2", results: {} });
    await pokeSealHomeRefold();
    expect(invokeLocal).toHaveBeenCalledWith("seal-home-refold", {}, "did:test", expect.anything());
  });
});

describe("pokeSealHomeRefold says what the refold did, one word per outcome", () => {
  const entryAnswers = (output: Record<string, unknown>) => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(null);
    vi.mocked(invokeLocal).mockResolvedValue({ status: "done", requestId: "r", results: { summary: { ok: true, output: { verb: "seal-home-refold", ...output } } } });
  };

  it("★ a refold that ran and failed names itself `failed`, never the `none` of a vessel that does not stand ★", async () => {
    entryAnswers({ attempted: true, refolded: false });
    expect(await pokeSealHomeRefold()).toBe("failed");
  });

  it("a poke the vessel never answered reads `failed`: nothing says the refold ran", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(null);
    vi.mocked(invokeLocal).mockRejectedValue(new Error("a synthetic transport fault"));
    expect(await pokeSealHomeRefold()).toBe("failed");
  });

  it("CONTROL: done, pending, and the two honest `none`s keep their words", async () => {
    entryAnswers({ attempted: true, refolded: true });
    expect(await pokeSealHomeRefold()).toBe("done");
    entryAnswers({ attempted: true, refolded: "pending" });
    expect(await pokeSealHomeRefold()).toBe("pending");
    entryAnswers({ attempted: false, refolded: false });         // the entry ran where no live reading stands to refold
    expect(await pokeSealHomeRefold()).toBe("none");
    vi.mocked(udsAlive).mockResolvedValue(false);               // no vessel stands
    expect(await pokeSealHomeRefold()).toBe("none");
  });
});

describe("storeVerb — a locked vessel refuses by name before the door parks (L7)", () => {
  it("RED: a vessel that stands locked refuses `persona-new` as vessel-locked and no verb reaches the socket", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(vesselStanding).mockResolvedValue({ reading: "vessel", unlocked: false, composing: false });
    vi.mocked(invokeLocal).mockClear();
    vi.mocked(invokeLocal).mockImplementation(() => new Promise(() => { /* the parked line: never answers */ }));
    const err = await storeVerb("persona-new", { handleIndex: 1 }).then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(VesselLocked);
    expect((err as Error).message).toBe("the vessel stands locked: `lares wear`");
    expect(storeFailure(err).code).toBe("vessel-locked");
    expect(invokeLocal).not.toHaveBeenCalled();
  });

  it("RED (CLI refused unlock): a direct-holder entry whose control document could not open names the refusal, never a bare error", () => {
    const locked = storeFailure(new VesselUnavailable("the vessel's key did not open: custody locked", VESSEL_LOCKED));
    expect(locked.code).toBe(VESSEL_LOCKED);
    expect(locked.hint).toMatch(/lares wear/);
    expect(storeFailure(new VesselUnavailable("no face", PLACE_FACELESS)).code).toBe(PLACE_FACELESS);
  });

  it("CONTROL: an unlocked vessel carries the entry through the door", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(null);
    vi.mocked(vesselStanding).mockResolvedValue({ reading: "vessel", unlocked: true, composing: false });
    vi.mocked(invokeLocal).mockClear();
    vi.mocked(invokeLocal).mockResolvedValue({ status: "done", requestId: "r9", results: { summary: { ok: true, output: { verb: "persona-new", alreadyStood: false } } } });
    const r = await storeVerb("persona-new", { handleIndex: 1 });
    expect(r.via).toBe("daemon");
    expect(invokeLocal).toHaveBeenCalled();
  });

  it("CONTROL: an entry of the place (a herm's carry) keeps its way through a locked vessel", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(null);
    vi.mocked(vesselStanding).mockResolvedValue({ reading: "vessel", unlocked: false, composing: false });
    vi.mocked(invokeLocal).mockClear();
    vi.mocked(invokeLocal).mockResolvedValue({ status: "done", requestId: "r8", results: { summary: { ok: true, output: { verb: "nexus-offering-inspect" } } } });
    const r = await storeVerb("nexus-offering-inspect", { offeringCid: "x" });
    expect(r.via).toBe("daemon");
    expect(invokeLocal).toHaveBeenCalled();
  });

  it("a face entry refuses a locked vessel by name as persona-new does", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(vesselStanding).mockResolvedValue({ reading: "vessel", unlocked: false, composing: false });
    await expect(storeVerb("persona-lease", { handleIndex: 0 })).rejects.toBeInstanceOf(VesselLocked);
  });

  it("CONTROL: with no vessel standing the custody door is never asked", async () => {
    vi.mocked(udsAlive).mockResolvedValue(false);
    vi.mocked(vesselStanding).mockClear();
    await storeVerb("persona-new", { handleIndex: 1 }).catch(() => { /* the direct run needs a store; only the ask matters */ });
    expect(vesselStanding).not.toHaveBeenCalled();
  });
});

describe("storeVerb — a composing vessel refuses by name, and the probe runs once (L7)", () => {
  it("RED: a vessel that holds its key and still recomposes refuses persona-new as vessel-composing, no verb sent", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(vesselStanding).mockResolvedValue({ reading: "vessel", unlocked: true, composing: true });
    vi.mocked(invokeLocal).mockClear();
    const err = await storeVerb("persona-new", { handleIndex: 1 }).then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(VesselComposing);
    expect(storeFailure(err).code).toBe("vessel-composing");
    expect(invokeLocal).not.toHaveBeenCalled();
  });

  it("CONTROL: a reading the caller already took rides down, and the door never probes a second time", async () => {
    vi.mocked(udsAlive).mockResolvedValue(true);
    vi.mocked(whoHolds).mockResolvedValue(null);
    vi.mocked(vesselStanding).mockClear();
    vi.mocked(invokeLocal).mockResolvedValue({ status: "done", requestId: "r7", results: { summary: { ok: true, output: { verb: "persona-new" } } } });
    await storeVerb("persona-new", { handleIndex: 1 }, undefined, { reading: "vessel", unlocked: true, composing: false });
    expect(vesselStanding).not.toHaveBeenCalled();
  });
});
