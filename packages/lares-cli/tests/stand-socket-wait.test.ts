/**
 * stand-socket-wait — `vessel stand` waits for the verb socket on the node's own events.
 *
 * The socket answers, the node attests `fatal:` or `uds error:` (its log), or the child exits: each ends the wait the
 * moment a change event lets the wait read it. No clock rides the wait: a node that stays quiet leaves it open (unknown
 * means wait), and each re-read follows one change event. The rig below stands in for the event source: every `changed()`
 * is one event, and it moves the scripted node one step.
 */
import { describe, test, expect } from "vitest";
import { awaitBootPhase, awaitVerbSocket, bootStage, BOOT_MILESTONES } from "../src/stand-socket-wait.js";

/** A node log naming the milestones in order, one `[lararium] phase → <name>` line each. */
const phases = (...names: string[]): string => names.map((n) => `[lararium] phase → ${n}\n`).join("");

/** A scripted node: `step` counts the change events heard so far, and each reading is a function of it. */
function rig(over: { alive?: (step: number) => boolean; log?: (step: number) => string; exited?: (step: number) => boolean } = {}) {
  let step = 0;
  return {
    steps: () => step,
    changed: async () => { step += 1; },
    alive: async () => (over.alive ?? (() => false))(step),
    readAttestation: () => (over.log ?? (() => ""))(step),
    childExited: () => (over.exited ?? (() => false))(step),
  };
}

describe("awaitVerbSocket", () => {
  test("RED: the child exits -> the wait ends at once as `exited`, with no event awaited", async () => {
    const r = rig({ exited: () => true });
    expect(await awaitVerbSocket(r)).toEqual({ outcome: "exited", refusal: null });
    expect(r.steps()).toBe(0);
  });

  test("CONTROL: a node advancing through the socket-stage milestones holds the wait open, however many events, until the socket answers", async () => {
    const after = ["tw5-booted", "live", "daemon-ea", "verb-seat"];
    const r = rig({
      alive: (step) => step >= 500,
      log: (step) => phases("vessel-ready", ...after.slice(0, Math.floor(step / 100))),
    });
    const out = await awaitVerbSocket(r);
    expect(out.outcome).toBe("up");
    expect(r.steps()).toBe(500);
  });

  test("a late fatal ends the wait as `fault`; a uds error names its refusal", async () => {
    expect((await awaitVerbSocket(rig({ log: () => "fatal: boom" }))).outcome).toBe("fault");
    expect(await awaitVerbSocket(rig({ log: () => "uds error: EINVAL path" }))).toEqual({ outcome: "refused", refusal: "EINVAL path" });
  });

});

describe("awaitBootPhase", () => {
  test("RED: a child that exits early resolves at once as `exited`", async () => {
    const r = rig({ exited: () => true });
    expect(await awaitBootPhase(r)).toBe("exited");
    expect(r.steps()).toBe(0);
  });
  test("CONTROL: a ready line resolves `ready`; a fatal line resolves `fault`", async () => {
    expect(await awaitBootPhase(rig({ log: () => "boot\nvessel-ready" }))).toBe("ready");
    expect(await awaitBootPhase(rig({ log: () => "fatal: nope" }))).toBe("fault");
  });
  test("CONTROL: a boot advancing through its milestones holds the wait through every event until ready", async () => {
    const order = ["boot", "repo-open", "catalog-ready", "island-ready", "corpus-ready", "wiki-ready", "vessel-ready"];
    const r = rig({
      // one later milestone every 35 events, each line beside a changing counter: vessel-ready at event 210
      log: (step) => order.slice(0, 1 + Math.floor(step / 35)).map((n, i) => `[lararium] replay ${i * 97}\n[lararium] phase → ${n}\n`).join(""),
    });
    expect(await awaitBootPhase(r)).toBe("ready");
    expect(r.steps()).toBe(210);
  });
  test("CONTROL: a herm skipping the wiki half still reaches ready (boot → catalog-ready → vessel-ready)", async () => {
    const r = rig({
      log: (step) => step >= 60 ? phases("boot", "repo-open", "catalog-ready", "vessel-ready")
        : step >= 40 ? phases("boot", "repo-open", "catalog-ready")
        : step >= 20 ? phases("boot", "repo-open") : phases("boot"),
    });
    expect(await awaitBootPhase(r)).toBe("ready");
  });
  test("a repeated milestone, a regress or a name outside the order holds no verdict: only the ready line ends the wait", async () => {
    const back = ["boot", "repo-open"];
    for (const log of [
      (step: number) => step >= 100 ? "vessel-ready" : phases(...Array.from({ length: 1 + step }, () => "catalog-ready")),
      (step: number) => step >= 100 ? "vessel-ready" : phases("corpus-ready", ...Array.from({ length: step }, (_, i) => back[i % 2]!)),
      (step: number) => step >= 100 ? "vessel-ready" : phases("boot", ...Array.from({ length: step }, (_, i) => `retry-${i}`)),
      (step: number) => step >= 100 ? "vessel-ready" : "replaying\n".repeat(1 + step),
    ]) {
      const r = rig({ log });
      expect(await awaitBootPhase(r)).toBe("ready");
      expect(r.steps()).toBe(100);
    }
  });
});

describe("bootStage", () => {
  test("reads the furthest milestone in emission order, from either composer's prefix", () => {
    expect(bootStage("")).toBe(-1);
    expect(bootStage("[herm] phase → catalog-ready\n[herm] phase → boot\n")).toBe(BOOT_MILESTONES.indexOf("catalog-ready"));
    // the emission places corpus-ready before wiki-ready (open-phases), whatever the type declares
    expect(bootStage(phases("corpus-ready"))).toBeLessThan(bootStage(phases("wiki-ready")));
    expect(bootStage("[lararium] phase → retry-3\nretry 41\n")).toBe(-1);
    // every milestone name reads, the digit in tw5-booted too
    for (const [i, name] of BOOT_MILESTONES.entries()) expect(bootStage(phases(name))).toBe(i);
  });
  test("a boot step's own wait lines and a later composition's fold line name no milestone and move no stage", () => {
    const waits = [
      "[boot] face-catalog: awaits the face's sealed catalog, which hydrates through the daemon island's holder once its keyhive stands",
      "[boot] face-catalog: still awaits the face's sealed catalog, which hydrates through the daemon island's holder once its keyhive stands (2 pacing figure(s) of 10000ms)",
      "[boot] face-catalog: stood in 15012ms (41 entry(s))",
      "[boot] island-working: failed after 40ms (holder-locked)",
      "[lararium] composition 2 of pid 7: a custody unlock, a lock or a mount's close stood a fresh composition over the same store, so its pid and phase lines print again; catalog, oracle, daemon read as an earlier composition printed them",
    ].map((l) => `${l}\n`).join("");
    expect(bootStage(waits)).toBe(-1);
    // Between two milestones they renew nothing: the furthest milestone alone reads.
    expect(bootStage(`${phases("catalog-ready")}${waits}`)).toBe(BOOT_MILESTONES.indexOf("catalog-ready"));
    expect(bootStage(`${phases("catalog-ready")}${waits}${phases("island-ready")}`)).toBe(BOOT_MILESTONES.indexOf("island-ready"));
  });
});
