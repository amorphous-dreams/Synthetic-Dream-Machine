/**
 * glass-hand — a hand act the daemon wiki raised from a tiddler runs through the keeper's pass, and its state lands as tiddlers
 * (rulings/2026-12-10-hand-acts-at-terminal-or-glass; the glass takes pono TW5 treatments: the wiki asks, the keeper's ceremony
 * window takes the password, the wiki reads the outcome).
 *
 *   GH1 the whole road: `asking`, the pass, the spend, `running`; the act runs alone after the spend, and its answer
 *       lands `landed`. No state carries the password.
 *   GH2 no glass gestured: `refused` with `hand-no-glass`, and the act never crosses.
 *   GH3 a wrong password (the keeper's `no-slot-opens`) and a declined window: `refused` / `declined` by name; nothing spends,
 *       nothing crosses.
 *   GH4 the vessel refuses the act: `refused` by its own reason.
 *
 * Meme: lar:///ha.ka.ba/lararium/web/glass-hand
 */
import { expect, test } from "vitest";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { PlaceCardRefused } from "../src/workers/place-card.js";
import { runCardHand, runGlassHand, type GlassHandDeps } from "../src/workers/glass-hand.js";
import { ConsoleRefused } from "../src/console-verbs.js";

const PASSWORD = "never a tiddler";
const ASK = { verb: "retire-wiki", args: { slug: "notes" }, act: "retire-wiki" };

/** A vessel stand-in: it records each act it runs and answers it as `vessel` says. */
function daemonOf(vessel: () => Promise<unknown> = async () => ({ retired: true })) {
  const placed: Record<string, unknown>[] = [];
  const run: GlassHandDeps["run"] = (verb, args) => { placed.push({ verb, args }); return vessel(); };
  const painted: Record<string, string>[] = [];
  const paint: GlassHandDeps["paint"] = (args) => { painted.push(args as Record<string, string>); };
  return { daemon: { run, paint }, placed, painted, states: () => painted, acts: () => placed };
}

test("GH1 the act runs only after the keeper spent its pass, and lands", async () => {
  const d = daemonOf();
  const order: string[] = [];
  await runGlassHand(ASK, {
    glass: { pass: async (act) => { order.push(`pass:${act}`); return { pass: "p1", act }; } },
    spend: async (pass, act) => { order.push(`spend:${pass}:${act}`); expect(d.acts()).toHaveLength(0); },
    ...d.daemon,
  });
  expect(order).toEqual(["pass:retire-wiki", "spend:p1:retire-wiki"]);
  expect(d.states().map((s) => s["state"])).toEqual(["asking", "running", "landed"]);
  expect(d.acts()).toHaveLength(1);
  expect(d.acts()[0]).toEqual({ verb: "retire-wiki", args: { slug: "notes" } });
  expect(JSON.stringify([d.placed, d.painted])).not.toContain(PASSWORD);
});

test("GH2 no glass gestured: refused by name, nothing crosses", async () => {
  const d = daemonOf();
  await runGlassHand(ASK, { glass: null, spend: async () => { throw new Error("no spend"); }, ...d.daemon });
  expect(d.states()).toEqual([expect.objectContaining({ act: "retire-wiki", state: "refused", code: "hand-no-glass" })]);
  expect(d.acts()).toHaveLength(0);
});

test("GH3 a wrong password and a declined window run nothing", async () => {
  for (const [err, state, code] of [
    [new ConsoleRefused("no-slot-opens", "that passphrase opens no custody this browser holds"), "refused", "no-slot-opens"],
    [new ConsoleRefused("hand-declined", "the person declined retire-wiki; nothing ran"), "declined", "hand-declined"],
  ] as const) {
    const d = daemonOf();
    let spent = 0;
    await runGlassHand(ASK, { glass: { pass: async () => { throw err; } }, spend: async () => { spent++; }, ...d.daemon });
    expect(d.states().map((s) => [s["state"], s["code"]])).toEqual([["asking", undefined], [state, code]]);
    expect(spent).toBe(0);
    expect(d.acts()).toHaveLength(0);
  }
});

test("GH4 the act's refusal lands as the act's refused state, by its own reason", async () => {
  const d = daemonOf(async () => { throw new VerbRefusal("retire-needs-hand", "the wiki stays"); });
  await runGlassHand(ASK, { glass: { pass: async (act) => ({ pass: "p", act }) }, spend: async () => null, ...d.daemon });
  expect(d.states().at(-1)).toMatchObject({ state: "refused", code: "retire-needs-hand" });
});

test("GC1 RED an act the face's card stands behind takes no passphrase: it asks, runs, and ends on its own words", async () => {
  const states: Array<Record<string, unknown>> = [], paint = (args: Record<string, unknown>): void => { states.push(args); }, act = { verb: "edge-seat-end", act: "edge-seat-end", args: { device: "ab" } };
  await runCardHand(act, { run: async () => "That device holds no seat.", paint });
  expect(states.map((s) => s["state"])).toEqual(["asking", "landed"]);
  expect(states.at(-1)!["text"]).toBe("That device holds no seat.");
  await runCardHand(act, { run: async () => { throw new PlaceCardRefused("card-declined", "nothing landed"); }, paint });
  expect(states.at(-1)).toMatchObject({ state: "declined", code: "hand-declined" });
  await runCardHand(act, { run: async () => { throw new PlaceCardRefused("card-unread", "nothing landed"); }, paint });
  expect(states.at(-1)).toMatchObject({ state: "refused", code: "card-unread" });
  await runCardHand(act, { run: null, paint });
  expect(states.at(-1)).toMatchObject({ state: "refused", code: "hand-no-glass" });
});
