/**
 * hat-approvals — ONE LIT FACE'S APPROVALS, WHOLE: its wiring over its own board, ledger and layers, and the panel its presses reach.
 *
 * A vessel stands one per lit face. Nothing in here asks which face answers the outside: a press that named its face already met the
 * right panel. The host hands in everything that touches it: the stores, the signers, which islands run awake, and the road that lays the
 * panel's snapshot in the face's own wiki.
 *
 * The node and the browser load this one module. DAM: no clock, no IO of its own.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import type { AutomergeUrl } from "@automerge/automerge-repo";
import type { LarDoc } from "./base-doc.js";
import { hatPromoteWiring, type HatPromoteOptions, type HatPromoteWiring } from "./hat-readers.js";
import { landPromoteAct, promoteBoardRecords } from "./promote-board.js";
import { promoteBoardDoor, type PromoteBoardDoorPorts } from "./promote-board-door.js";
import { promotions } from "./promote-door.js";
import { promoteMainVerbs } from "./promote-main-verbs.js";
import { promotePanelApi } from "./promote-panel-api.js";
import { cosignPortWitness } from "./ward-cosign-gate.js";
import { hatOfWikiId, hatSlugOf } from "./wiki-recipe.js";

export interface HatApprovalsOptions extends Omit<HatPromoteOptions, "boardUrl" | "ward" | "onArrive"> {
  /** The board the face's founding act pins. */
  readonly boardUrl: string;
  /** The face's signed log as it stood proved. */
  readonly projection: PromoteBoardDoorPorts["projection"];
  /** The face's co-sign port, read at each act and each read of a board that holds one. */
  readonly cosign: PromoteBoardDoorPorts["cosign"];
  /** The face's root as one act's signer. `act` says in words what it signs; `ward` carries the host's own route, which nothing here reads. */
  readonly rootSigner: (act: string, ward?: unknown) => Promise<{ readonly key: string; sign(bytes: Uint8Array): Promise<string> }>;
  /** Every island of this vessel that runs awake, by its whole id. */
  readonly awake: () => readonly string[];
  /** Lay the panel's snapshot in the face's own wiki. */
  readonly push: (data: string) => void | Promise<void>;
  /** Have a wiki load what its ledger now names; the wiring's own restart where the host names no other road. */
  readonly reload?: (wiki: string) => Promise<unknown>;
}

export interface HatApprovals {
  readonly wiring: HatPromoteWiring;
  /** The verbs this face's own presses run. */
  readonly verbs: ReturnType<typeof promoteMainVerbs>;
  /** Push what the board stirred; `whole` carries a person's own refresh, which always lists. A quiet panel pushes nothing, so a boot wakes no wiki to say nothing. */
  readonly refresh: (whole?: boolean) => Promise<void>;
}

export async function hatApprovals(o: HatApprovalsOptions): Promise<HatApprovals> {
  const { repo, group, atom, hearth } = o, grant = (key: string): boolean => o.grant()?.(key) ?? false;
  const wiring = hatPromoteWiring({ ...o, ward: async () => cosignPortWitness(await o.cosign()), onArrive: () => refresh() });
  const handle = await repo.find<LarDoc>(o.boardUrl as AutomergeUrl);
  const boardDoor = promoteBoardDoor({ group, face: { group, grant, device: (key) => o.devices.has(key) }, atom, epoch: o.epoch,
    rootSigner: (ward) => o.rootSigner("a kāpae-lower", ward),
    board: { records: async () => promoteBoardRecords(handle.doc(), group), land: async (act) => { await landPromoteAct(handle, act); await repo.flush(); } },
    // THE CO-SIGN GATE: where the face holds two devices, a lower waits on a second one's answer (seat-harness#/the-hand-store-slices).
    projection: o.projection, cosign: o.cosign });
  // A process names its own hand; this device's press carries the person's gesture.
  const who = { kind: "hand" as const, id: atom.key };
  const api = promotePanelApi({ who, boardDoor, reload: o.reload ?? ((wiki) => Promise.resolve(wiring.restart(wiki))),
    // Each face approves into the wikis it runs awake here, its daemon wiki first.
    wikis: async () => [...new Set(["daemon", ...o.awake().filter((id) => hatOfWikiId(id) === hearth).map((id) => hatSlugOf(id) ?? id)])],
    promotionsFor: (wiki, ward) => promotions({ wiki, ...o.stores, who, items: () => wiring.itemsOf(wiki), board: wiring.board, cas: o.cas,
      wardSigner: () => o.rootSigner(`a commit in ${wiki}`, ward), face: { grant },
      // THE DROP FLOOR (road L23): a bound record that leaves the ledger lands as a drop on the board, where no custody record reaches.
      landDrops: (tombstones) => boardDoor.drop(tombstones), owner: atom.key }),
  });
  const push = async (data: string): Promise<void> => { await o.push(data); };
  const refresh = async (whole = false): Promise<void> => {
    const news = await api.news(whole);
    if (news) await push(JSON.stringify(news));
  };
  return { wiring, verbs: promoteMainVerbs({ api, push }), refresh };
}
