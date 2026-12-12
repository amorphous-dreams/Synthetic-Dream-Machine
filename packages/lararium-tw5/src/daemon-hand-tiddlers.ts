/**
 * daemon-hand-tiddlers — the glass's hand acts, as the daemon wiki reads them
 * (rulings/2026-12-10-hand-acts-at-terminal-or-glass).
 *
 * A hand act at the glass rises from a tiddler: a `<$button>` writes a verb summon carrying the `lares-dispatch` marker and its
 * `arg-<name>` fields, as every daemon surface button does. The vessel reads that summon as a hand act (`handActOf`), raises the
 * keeper's ceremony window for the person's password, and runs the act only once the keeper spent the pass it minted. The
 * password never enters a tiddler or the wiki's store: the ceremony window takes it on its own surface, and the wiki only asks
 * and reads the outcome.
 *
 * THE OUTCOME READS AS ONE TIDDLER PER ACT, `$:/temp/lares/hand/<act>`, tagged `$:/tags/Alert` so the glass pane paints it as the
 * engine paints `$:/temp/lares/alert/refused/<kind>`: `state` names where the act stands (`asking` while the ceremony window
 * waits on the password, `running` once the keeper spent the pass, then `landed`, `refused` or `declined`), `code` names a
 * refusal, and `text` carries the words. The vessel pushes each state through the `hand-state` verb; the tiddler rests in the
 * volatile temp slot and syncs to no bag.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/daemon-hand-tiddlers
 */

import type { TW5Engine } from "./tw5-vm.js";
import type { VerbReactor } from "./verb-dispatcher.js";

/** Where each hand act's state rests: one volatile tiddler per act. */
export const HAND_STATE_PREFIX = "$:/temp/lares/hand/";

/** The states a glass hand act moves through, in order; the last three end it. */
export const HAND_STATES = ["asking", "running", "landed", "refused", "declined"] as const;
export type HandState = typeof HAND_STATES[number];

/**
 * makeHandStateReactor — the `hand-state` verb: the vessel pushes where one hand act stands and this writes its
 * `$:/temp/lares/hand/<act>` tiddler, tagged `$:/tags/Alert`, so the glass pane repaints. It carries the act's public words
 * alone (`act`, `state`, `code`, `text`); a password never reaches this road.
 */
export function makeHandStateReactor(tw5: TW5Engine): VerbReactor {
  return async (args) => {
    const act = typeof args["act"] === "string" ? args["act"] : "";
    const state = typeof args["state"] === "string" ? args["state"] : "";
    if (!act) throw new Error("args.act names the hand act the glass asked, and none came");
    if (!(HAND_STATES as readonly string[]).includes(state)) throw new Error(`args.state names none of ${HAND_STATES.join(", ")}`);
    const title = `${HAND_STATE_PREFIX}${act}`;
    tw5.setTiddler({
      title, act, state, tags: "$:/tags/Alert",
      component: "hand act",
      text: typeof args["text"] === "string" ? args["text"] : `${act}: ${state}`,
      ...(typeof args["code"] === "string" && args["code"] ? { code: args["code"] } : {}),
    });
    return { seeded: true, title };
  };
}
