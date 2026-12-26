/**
 * herm-landings — THE VESSEL'S THREE HERM LANDINGS SHARE ONE WRITE DOOR (stage.loads.under-its-peak).
 *
 * The restand proposal, the lei board and the load bill each land a record in the herm wiki. Record verbs ride the daemon
 * island for every wiki, routed by `recipe`; a wiki island's own verb road answers `no handler for "tiddler-put"`. So each
 * landing takes `hermPut(ask, HERM_WIKI_SLUG)`: the daemon's `tiddler-put` carrying `recipe: "herm"`. The vessel hands its
 * daemon ask here once and wires the three doors this answers; a test drives the same doors with a recording ask.
 */
import { hermPut, type DaemonAsk } from "@lararium/mesh/load-bill";
import type { leiBoardVerb } from "@lararium/mesh/pulama-board";
import type { restandProposalVerb } from "@lararium/mesh/floor-pin";
import { HERM_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";

export interface HermLandings {
  /** The door `proposeRestand` writes the restand proposal through. */
  readonly restand: (v: ReturnType<typeof restandProposalVerb>) => Promise<unknown>;
  /** The door each lei act's face board lands through (the store doors' `leiBoard`). */
  readonly leiBoard: (v: ReturnType<typeof leiBoardVerb>) => Promise<unknown>;
  /** The door the load bill book binds (`loadBill.bind`). */
  readonly loadBill: ReturnType<typeof hermPut>;
}

/** The herm's three landing doors over the daemon island's ask: each puts through the daemon, naming the herm's recipe. */
export function hermLandings(ask: DaemonAsk): HermLandings {
  const door = hermPut(ask, HERM_WIKI_SLUG);
  return { restand: door, leiBoard: door, loadBill: door };
}
