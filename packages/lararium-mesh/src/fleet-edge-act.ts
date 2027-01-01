/**
 * fleet-edge-act: the face's root sets one of its devices aside, or takes it back, on the fleet's own board. One act for every shore.
 *
 * The act cites the heads of that edge's line as this vessel counts them. A raise registers into the root's next signed frontier (K17),
 * and the two land in one board change; a fleet whose board carries no signed genesis refuses before any byte lands. The act then reads
 * back through the counting fold, which keeps it in this vessel's own ledger and answers whether the shadow stands.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/kapae#/reach
 */
import type { Repo } from "./automerge-repo.js";
import { fleetEdgeBoardDocUrl } from "./deterministic-doc.js";
import { deviceEdgeId, fleetEdgeAuthority } from "./dyad.js";
import { edgeLineHeads, landEdgeKapae, signEdgeKapae, type EdgeKapae, type EdgeReading } from "./edge-kapae.js";
import { readLedgeredEdgeBoard, type LedgeredEdgeBoardRead } from "./edge-ledger.js";
import { fleetRaiseCids, landFleetFrontier, nextFleetFrontier } from "./fleet-frontier.js";
import type { HandLineage } from "./hand-lineage.js";

/** `parent-apart`: a named parent heads no line here. `lineage-unread`: no verified key history reads here. `never-founded`: the board carries no signed frontier. */
export class FleetEdgeRefused extends Error {
  override readonly name = "FleetEdgeRefused";
  constructor(readonly reason: "parent-apart" | "lineage-unread" | "never-founded", message: string) { super(message); }
}

interface FleetHere {
  readonly repo: Repo;
  /** The face's fleet root, 64 hex. */
  readonly fleetRoot: string;
  /** This device's own key in the face: it names the ledger. */
  readonly vesselKey: string;
}

/** Read the fleet's board through this vessel's ledger. */
export const readFleetBoard = ({ repo, fleetRoot, vesselKey }: FleetHere): Promise<LedgeredEdgeBoardRead> => readLedgeredEdgeBoard({
  repo, scope: fleetRoot, kind: "fleet", boardUrl: fleetEdgeBoardDocUrl(fleetRoot), label: "board:edge-kapae", vesselKey, authorityFor: fleetEdgeAuthority(fleetRoot),
});

/** Land one act by the fleet root over `edgeId`, and read it back. */
export async function landFleetEdgeAct(here: FleetHere, ask: {
  readonly edgeId: string; readonly raised: boolean;
  /** Explicit causal parents; absent, the line's own heads. */
  readonly parents?: readonly string[];
  readonly lineage: () => Promise<HandLineage | null>;
  readonly signer: string; readonly sign: (image: Uint8Array) => Promise<string>;
}): Promise<{ readonly act: EdgeKapae; readonly parents: readonly string[]; readonly reading: EdgeReading | undefined }> {
  const { fleetRoot, repo } = here, { edgeId, raised, signer, sign } = ask;
  const before = await readFleetBoard(here), heads = edgeLineHeads(before.counted.acts, edgeId, "holder");
  const parents = [...(ask.parents ?? heads)].sort();
  if (ask.parents?.some((p) => !heads.includes(p))) throw new FleetEdgeRefused("parent-apart", "refusing raw or non-frontier parent: parents name heads of this edge's own line, as this vessel counts them.");
  const act = await signEdgeKapae({ edgeId, raised, hand: "holder", parents }, [{ signer, sign }]);
  let registered: Awaited<ReturnType<typeof nextFleetFrontier>> = null;
  if (raised) {
    const lineage = await ask.lineage();
    if (!lineage) throw new FleetEdgeRefused("lineage-unread", "this vessel reads no verified persona-KEL lineage for that fleet root — a raise registers into the root's signed frontier, and none can sign without it.");
    registered = await nextFleetFrontier({ fleetRoot, board: before.handle.doc(), lineage, counted: [...fleetRaiseCids(before.counted.acts), act.actCid], signer: { key: fleetRoot, sign } });
    if (!registered) throw new FleetEdgeRefused("never-founded", "this fleet's board carries no verified signed frontier to extend — found the face first; nothing reached the board.");
  }
  await landEdgeKapae(before.handle, [act], (d) => { if (registered) landFleetFrontier(d, registered); });
  await repo.flush();
  const after = await readFleetBoard(here);
  await repo.flush();
  return { act, parents, reading: after.readings.get(edgeId) };
}

/** Whether a device of the fleet stands aside, by its key. */
export const asideIn = (read: LedgeredEdgeBoardRead, fleetRoot: string) => (device: string): boolean => read.readings.get(deviceEdgeId(fleetRoot, device))?.stands === true;
