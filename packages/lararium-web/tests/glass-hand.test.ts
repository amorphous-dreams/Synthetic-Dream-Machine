/**
 * glass-hand — a hand act the daemon wiki raised from a tiddler runs through the keeper's pass, and its state lands as tiddlers
 * (rulings/2026-12-10-hand-acts-at-terminal-or-glass; the glass takes pono TW5 treatments: the wiki asks, the keeper's ceremony
 * window takes the password, the wiki reads the outcome).
 *
 *   GH1 the whole road: `asking`, the pass, the spend, `running`; the act crosses with `asker: "tab"` alone after the spend, and
 *       its done answer lands `landed`. No state carries the password.
 *   GH2 no glass gestured: `refused` with `hand-no-glass`, and the act never crosses.
 *   GH3 a wrong password (the keeper's `no-slot-opens`) and a declined window: `refused` / `declined` by name; nothing spends,
 *       nothing crosses.
 *   GH4 the island refuses the act: `refused` with the island's own reason.
 *
 * Meme: lar:///ha.ka.ba/lararium/web/glass-hand
 */
import { expect, test } from "vitest";
import { answerStore, answerRingOf } from "@lararium/mesh/answer-home";
import { OUTCOME_URI_PREFIX, VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { runGlassHand, type GlassHandDeps } from "../src/workers/glass-hand.js";
import { ConsoleRefused } from "../src/console-verbs.js";

const PASSWORD = "never a tiddler";
const ASK = { verb: "retire-wiki", args: { slug: "notes" }, act: "retire-wiki" };

/** A daemon stand-in: it records each placed verb and answers the act as `island` says. */
function daemonOf(island: (o: { verb: string; requestId: string }) => { status: "done" | "error"; refusal?: string } | null = () => ({ status: "done" })) {
  const answers = answerStore();
  const placed: Record<string, unknown>[] = [];
  const daemon: GlassHandDeps["daemon"] = {
    answers,
    placeVerb: (o) => {
      placed.push(o as unknown as Record<string, unknown>);
      if (o.verb === "hand-state") return;
      const out = island(o);
      if (out === null) return;
      queueMicrotask(() => answerRingOf(answers).put({ tiddler: {
        title: `${OUTCOME_URI_PREFIX}${o.requestId}`, status: out.status,
        results: JSON.stringify({ [VERB_RESULT_KEY]: { output: { retired: true } } }),
        ...(out.status === "error" ? { "error-message": "the island refused", ...(out.refusal ? { refusal: out.refusal } : {}) } : {}),
      } }));
    },
  };
  const states = () => placed.filter((p) => p["verb"] === "hand-state").map((p) => (p["args"] as Record<string, string>));
  const acts = () => placed.filter((p) => p["verb"] !== "hand-state");
  return { daemon, placed, states, acts };
}

test("GH1 the act crosses with tab booked only after the keeper spent its pass, and lands", async () => {
  const d = daemonOf();
  const order: string[] = [];
  await runGlassHand(ASK, {
    glass: { pass: async (act) => { order.push(`pass:${act}`); return { pass: "p1", act }; } },
    spend: async (pass, act) => { order.push(`spend:${pass}:${act}`); expect(d.acts()).toHaveLength(0); },
    daemon: d.daemon,
  });
  expect(order).toEqual(["pass:retire-wiki", "spend:p1:retire-wiki"]);
  expect(d.states().map((s) => s["state"])).toEqual(["asking", "running", "landed"]);
  expect(d.acts()).toHaveLength(1);
  expect(d.acts()[0]).toMatchObject({ origin: "channel", verb: "retire-wiki", args: { slug: "notes" }, asker: "tab" });
  expect(JSON.stringify(d.placed)).not.toContain(PASSWORD);
});

test("GH2 no glass gestured: refused by name, nothing crosses", async () => {
  const d = daemonOf();
  await runGlassHand(ASK, { glass: null, spend: async () => { throw new Error("no spend"); }, daemon: d.daemon });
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
    await runGlassHand(ASK, { glass: { pass: async () => { throw err; } }, spend: async () => { spent++; }, daemon: d.daemon });
    expect(d.states().map((s) => [s["state"], s["code"]])).toEqual([["asking", undefined], [state, code]]);
    expect(spent).toBe(0);
    expect(d.acts()).toHaveLength(0);
  }
});

test("GH4 the island's refusal lands as the act's refused state, by its own reason", async () => {
  const d = daemonOf(() => ({ status: "error", refusal: "retire-needs-hand" }));
  await runGlassHand(ASK, { glass: { pass: async (act) => ({ pass: "p", act }) }, spend: async () => null, daemon: d.daemon });
  expect(d.states().at(-1)).toMatchObject({ state: "refused", code: "retire-needs-hand" });
});
