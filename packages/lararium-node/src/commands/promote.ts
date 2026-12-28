/** The store holder runs promotion records against the face's pinned board and local stores. */
import { wardRootSigner } from "../ward-signer.js";
import type { WardCredential } from "../ward-credential.js";
import type { Repo } from "@automerge/automerge-repo";
import { faceRecordsOf } from "@lararium/mesh/face-reading";
import { kahuaActRecords, kahuaPlaneUrl, readKahuaStage } from "@lararium/mesh/kahua-stage";
import { promoteBoardRecords, promotePlaneUrl, readPromoteBoard, writePromoteAct, landPromoteAct } from "@lararium/mesh/promote-board";
import { promoteBoardDoor } from "@lararium/mesh/promote-board-door";
import { promoteCommand, type PromoteCommandRequest } from "@lararium/mesh/promote-command";
import { promotions } from "@lararium/mesh/promote-door";
import { promoteWikiItems } from "@lararium/mesh/promote-wiki-items";
import { PromoteRefused } from "@lararium/mesh/promote";
import { DAEMON_WIKI_SLUG, HERM_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import { cosignPortWitness } from "@lararium/mesh/ward-cosign-gate";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { loadFaceFold, nodeWardCosignPortOf, IntentRefused, type FaceFold } from "./intent.js";
import { makeCatalogAccessor } from "@lararium/tw5";
import { nodePromoteCas, nodePromoteStores } from "../promoted-store.js";
import { vesselHeldHomes } from "../held-git.js";

export async function runPromoteVerb(opts: {
  repo: Repo; catalogUrl?: string; face?: number; action: PromoteCommandRequest["action"];
  args: Readonly<Record<string, unknown>>; casDir: string; restartWiki?: (wiki: string) => Promise<void>;
  /** The place's daemon document, which names the herm's working layer. */
  place?: () => Promise<LarDoc | null | undefined>;
  /** The face's ward route for this act: a herm commit and a kāpae-lower sign under it alone (seat-harness#/the-ward). */
  ward?: WardCredential;
}): Promise<Record<string, unknown>> {
  // The fold alone: the co-sign gate loads the intents plane at the act, and a one-device face lowers without one.
  let loaded: FaceFold;
  try { loaded = await loadFaceFold(opts.repo, opts.catalogUrl, { index: opts.face }); }
  catch (e) { if (e instanceof IntentRefused) throw new PromoteRefused("face-log-unreadable", e.message); throw e; }
  const { group, index, face, personaPlane, signer } = loaded;
  if (!personaPlane) throw new PromoteRefused("face-log-unreadable", "the catalog names no persona plane for the face");
  const projection = face.project(faceRecordsOf([personaPlane.doc()], group), group);
  if (!projection.founded || projection.fork) throw new PromoteRefused("face-log-unreadable", "the face's signed log does not fold");
  const url = promotePlaneUrl(projection, group);
  if (!url) throw new PromoteRefused("promote-unpinned", "the face pins no promotion board");
  const handle = await opts.repo.find<LarDoc>(url as never);
  const catalog = await makeCatalogAccessor(opts.repo, opts.catalogUrl!).handle();
  const boardFace = { group, grant: (key: string) => face.currentSigner(key), device: (key: string) => projection.devices.includes(key) };
  const foldFace = { group, grant: (key: string) => face.currentSigner(key), signedAt: (epoch: number, key: string) => face.signsAt(epoch, key) };
  const board = { records: async () => promoteBoardRecords(handle.doc(), group), land: async (act: Parameters<typeof writePromoteAct>[1]) => {
    await landPromoteAct(handle, act); await opts.repo.flush();
  } };
  const boardDoor = promoteBoardDoor({ group, face: boardFace, atom: signer, epoch: () => face.lineage[face.lineage.length - 1]!.epoch,
    rootSigner: () => wardRootSigner(index, opts.ward, "a kāpae-lower"),
    board, projection: () => projection, cosign: () => nodeWardCosignPortOf(opts.repo, loaded) });
  // A local process names its own hand; the session gate refuses declared seat hands before custody reads.
  const who = { kind: "hand" as const, id: signer.key };
  const promotionsFor = (wiki: string) => promotions({ wiki, ...nodePromoteStores(group), who,
    items: async () => {
      if (wiki !== DAEMON_WIKI_SLUG) return promoteWikiItems({ repo: opts.repo, catalog: () => catalog.doc(), place: opts.place ?? (async () => { throw new PromoteRefused("place-unread", `this door holds no place document, and it names ${wiki}'s working layer`); }) })(wiki);
      const stageUrl = kahuaPlaneUrl(projection, group);
      if (!stageUrl) return [];
      const stage = await opts.repo.find<LarDoc>(stageUrl as never);
      return readKahuaStage(kahuaActRecords(stage.doc(), group), foldFace).list()
        .flatMap(item => item.heads.map(head => ({ title: head.title, text: head.text, fields: head.fields, revision: head.cid, origin: head.origin })));
    },
    // The board reads under the co-sign witness: on a face of two devices, a lower stands only beside its spent co-sign.
    board: async () => readPromoteBoard(await board.records(), { ...boardFace, ward: cosignPortWitness(await nodeWardCosignPortOf(opts.repo, loaded)) }), cas: nodePromoteCas(vesselHeldHomes(opts.casDir), signer.key, group),
    // THE WARD: a herm commit signs its record as the face root, opened fresh under this act's route; boot reads the grant.
    wardSigner: () => wardRootSigner(index, opts.ward, `a commit in ${wiki}`), face: { grant: (key: string) => face.currentSigner(key) },
    // THE DROP FLOOR (road L23): a bound record that leaves the ledger lands as a drop on the board, where no custody write reaches.
    landDrops: (tombstones) => boardDoor.drop(tombstones), owner: signer.key,
  });
  const value = (key: string) => typeof opts.args[key] === "string" ? opts.args[key] as string : undefined;
  const wiki = value("recipe") ?? HERM_WIKI_SLUG;
  const digest = value("digest"), why = value("why"), decision = value("decision");
  const result = await promoteCommand({ action: opts.action, recipe: wiki, ...(digest !== undefined && { digest }), ...(why !== undefined && { why }), ...(decision !== undefined && { decision }) }, { who, promotionsFor, boardDoor });
  if (opts.restartWiki && (opts.action === "commit" || opts.action === "drop" || (opts.action === "orphan" && value("decision") === "drop"))) {
    try { await opts.restartWiki(wiki); }
    catch (e) { return { ...result, restart: "failed", reason: e instanceof Error ? e.message : String(e) }; }
  }
  return { ...result };
}
