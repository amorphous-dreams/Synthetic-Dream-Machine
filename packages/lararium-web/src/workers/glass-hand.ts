/**
 * glass-hand — one hand act the daemon wiki raised at the glass, run to its end
 * (rulings/2026-12-10-hand-acts-at-terminal-or-glass).
 *
 * THE ASK RISES FROM A TIDDLER: a daemon surface `<$button>` writes a verb summon with the `lares-dispatch` marker and its
 * `arg-<name>` fields; the vessel reads the summon as a hand act (`handActOf`, the one hand table) and hands it here instead of
 * placing it. The road runs in order, and each step lands as the act's `$:/temp/lares/hand/<act>` tiddler through the island's
 * `hand-state` verb, which the glass pane paints as an alert:
 *
 *   asking    the glass that gestured raises a `hand` ask; its ceremony window takes the person's password on its own surface,
 *             and the keeper proves it and mints ONE pass for this act. No tiddler and no wiki store ever holds the password.
 *   running   the keeper spent the pass on this act (`hand.spend`); only then does the act run, as the face that pressed
 *             and with `tab` as the hand it was read from.
 *   landed    the act answered done.
 *   refused   a step refused by name (`code`): no glass gestured, a wrong password, an unknown pass, the act's own refusal.
 *   declined  the person closed the ceremony window unanswered; nothing ran.
 *
 * Pure over its deps: the host hands the glass's pass road, the keeper's spend and the act's own run.
 */
import { IslandVerbRefused } from "@lararium/mesh/island-verb-ask";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { ConsoleRefused } from "../console-verbs.js";
import { PlaceCardRefused } from "./place-card.js";

/** One hand act a daemon surface summon named: the verb and args as the wiki wrote them, and the act the hand table reads. */
export interface GlassHandAsk { readonly verb: string; readonly args: Record<string, unknown>; readonly act: string }

/** What the host hands the road. */
export interface GlassHandDeps {
  /** The glass that gestured, wearing the lit face: its pass road (ceremony ask → keeper proof → one pass); null where none. */
  readonly glass: { readonly pass: (act: string) => Promise<{ readonly pass: string; readonly act: string }> } | null;
  /** Spend the pass on this act at the keeper, once. */
  readonly spend: (pass: string, act: string) => Promise<unknown>;
  /** Show where the act stands on the pages of the face that pressed. */
  readonly paint: (args: Record<string, unknown>) => void;
  /** Run the act as the face that pressed, once its password stood proven. */
  readonly run: (verb: string, args: Record<string, unknown>) => Promise<unknown>;
}

/** The refusal name an error carries: a console refusal's, an island's reason, a keeper's reading, else the generic one. */
export function handRefusalCodeOf(err: unknown): string {
  return err instanceof ConsoleRefused ? err.refusal
    : err instanceof PlaceCardRefused ? err.refusal === "card-declined" ? "hand-declined" : err.refusal
    : err instanceof IslandVerbRefused ? err.reason ?? "hand-act-refused"
    : isVerbRefusal(err) ? err.reason ?? "hand-act-refused"
    : typeof (err as { reading?: unknown } | null)?.reading === "string" ? (err as { reading: string }).reading : "hand-act-refused";
}

/** The painter of one act's `$:/temp/lares/hand/<act>` tiddler, on each page of the face that pressed (`page-panels`). */
export function handStatePainter(paint: GlassHandDeps["paint"], act: string) {
  const state = (to: string, text: string, code?: string): void => { paint({ act, state: to, text, ...(code ? { code } : {}) }); };
  const refused = (err: unknown): void => {
    const code = handRefusalCodeOf(err);
    state(code === "hand-declined" ? "declined" : "refused", err instanceof Error ? err.message : String(err), code);
  };
  return { state, refused };
}

/** Run one act a face's own card stands behind: `run` asks for the card itself, and answers the words the act ends on. */
export async function runCardHand({ act }: GlassHandAsk, deps: { readonly run: (() => Promise<string>) | null; readonly paint: GlassHandDeps["paint"] }): Promise<void> {
  const { state, refused } = handStatePainter(deps.paint, act);
  if (deps.run === null) { refused(new ConsoleRefused("hand-no-glass", `no page wearing this face pressed ${act}, so no ceremony window can take the card`)); return; }
  state("asking", "This waits on your face's card, in the ceremony window.");
  try { state("landed", await deps.run()); } catch (err) { refused(err); }
}

/** Run one glass hand act to its end; every outcome lands as the act's state tiddler, so this never throws. */
export async function runGlassHand(ask: GlassHandAsk, deps: GlassHandDeps): Promise<void> {
  const { act } = ask;
  const { state, refused } = handStatePainter(deps.paint, act);
  if (deps.glass === null) { refused(new ConsoleRefused("hand-no-glass", `no glass wearing this face gestured ${act}, so no ceremony window can take the password`)); return; }
  state("asking", `${act} waits on your passphrase in the ceremony window; it runs this act alone`);
  try {
    const pass = await deps.glass.pass(act);
    await deps.spend(pass.pass, act);
    state("running", `${act} runs: the keeper spent its pass`);
    await deps.run(ask.verb, ask.args);
    state("landed", `${act} landed`);
  } catch (err) { refused(err); }
}
