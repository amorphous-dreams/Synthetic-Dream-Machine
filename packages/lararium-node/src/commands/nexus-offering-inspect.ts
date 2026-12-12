/**
 * nexus-offering-inspect — inspect one exact immutable gift already carried by this Nexus.
 *
 * This is deliberately a read seam. It opens the deterministic publication board only when the
 * board already exists, verifies the signed offering, and reports the local CAS gradient. It does
 * not create a board, fetch bytes, consult Offering Antigen, install anything, or touch genesis.
 *
 * IT READS THROUGH THE STORE'S ONE HOLDER (`store-door-verbs`, record `nexus-offering-inspect`): the standing vessel's
 * own Repo, or the direct holder's (`ownedStore`). It opens no Repo of its own and shuts down none it was handed —
 * inside a standing vessel the Repo it reads is the one the vessel's peers and islands sync through.
 */

import type { Repo } from "@automerge/automerge-repo";
import { publicationDocUrl } from "@lararium/mesh/deterministic-doc";
import { inspectPluginOffering } from "@lararium/mesh/offering-inspection";
import { offeringAnnounceKey, type PluginOfferingAnnounce } from "@lararium/mesh/offering-announce";
import { PLUGIN_OFFERING_ANNOUNCE_DOMAIN } from "@lararium/mesh/domains";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { resolveBootDoc } from "@lararium/mesh/boot-resolver";
import { ownEntry } from "@lararium/mesh/stored-value";
import { tiddlerText } from "@lararium/mesh/base-doc";
import { type StoredLarRecord } from "@lararium/mesh/stored-value";
import { larDataDir } from "../vessel-paths.js";
import { casDirForStorage, readCasBlobFromFs } from "../node-cas.js";
import { loadVesselVerifyingKey } from "../node-vessel-identity.js";
import { nodeNexusIsland } from "../nexus-standing.js";

export class NexusOfferingInspectError extends Error {}

export interface NexusOfferingInspectOptions {
  readonly offeringCid: string;
  /** The store's one holder: the standing vessel's own Repo, or the direct holder's (`ownedStore`). */
  readonly repo: Repo;
  readonly storageDir?: string;
  readonly casDir?: string;
  readonly ownVesselKey?: string;
}

export interface NexusOfferingInspectResult {
  readonly offeringCid: string;
  readonly boardUrl: string;
  /** The read transport completed locally; this says nothing about semantic acceptance or adoption. */
  readonly transport: {
    readonly status: "complete";
    readonly source: "local-publication-board";
    readonly remoteFetch: false;
  };
  /** Signed descriptor inspection and byte materialization are observations, not a take decision. */
  readonly inspection: {
    readonly status: "verified";
    readonly byteStatus: "complete" | "partial" | "invalid";
    readonly adoption: "not-requested";
  };
  readonly verification: {
    readonly ok: boolean;
    readonly offeror?: string;
    readonly pluginsCid?: string;
    readonly blobCount?: number;
  };
  readonly bytes: {
    readonly held: readonly string[];
    readonly missing: readonly string[];
    readonly invalid: readonly string[];
  };
  /** The receiver has no wired Offering Antigen consultation in this cut. */
  readonly antigen: {
    readonly status: "unavailable";
    readonly reason: "not-configured";
  };
}

function parseAnnounce(raw: unknown, cid: string): PluginOfferingAnnounce {
  if (typeof raw !== "object" || raw === null) {
    throw new NexusOfferingInspectError(`offering ${cid} is malformed on the publication board`);
  }
  const text = tiddlerText(raw as StoredLarRecord);
  if (text === null) {
    throw new NexusOfferingInspectError(`offering ${cid} is malformed on the publication board`);
  }
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch {
    throw new NexusOfferingInspectError(`offering ${cid} is malformed on the publication board`);
  }
  if (typeof parsed !== "object" || parsed === null) {
    throw new NexusOfferingInspectError(`offering ${cid} is malformed on the publication board`);
  }
  const announce = parsed as Partial<PluginOfferingAnnounce>;
  if (
    announce.kind !== PLUGIN_OFFERING_ANNOUNCE_DOMAIN ||
    announce.offeringCid !== cid ||
    typeof announce.offering !== "object" ||
    announce.offering === null
  ) {
    throw new NexusOfferingInspectError(`offering ${cid} is malformed on the publication board`);
  }
  return announce as PluginOfferingAnnounce;
}

/** Inspect one locally carried offering; no missing board or byte is materialized or fetched. */
export async function runNexusInspectOffering(
  opts: NexusOfferingInspectOptions,
): Promise<NexusOfferingInspectResult> {
  if (!/^sha256:[0-9a-f]{64}$/.test(opts.offeringCid)) {
    throw new NexusOfferingInspectError(`malformed offering CID "${opts.offeringCid}"`);
  }
  const storageDir = opts.storageDir ?? larDataDir();
  const vesselKey = opts.ownVesselKey ?? await loadVesselVerifyingKey();
  const boardUrl = publicationDocUrl(nodeNexusIsland({ ownVesselKey: vesselKey }));
  const { repo } = opts;
  let board: { doc(): LarDoc | undefined };
  try {
    board = await resolveBootDoc<LarDoc>(repo, boardUrl, {
      tideline: "hearth-private", label: "board:publication",
    });
  } catch {
    throw new NexusOfferingInspectError(`offering ${opts.offeringCid} is not present on the local publication board`);
  }
  const record = ownEntry(board.doc()?.tiddlers, offeringAnnounceKey(opts.offeringCid));
  if (record === undefined) {
    throw new NexusOfferingInspectError(`offering ${opts.offeringCid} is not present on the local publication board`);
  }
  const announce = parseAnnounce(record, opts.offeringCid);
  const casDir = opts.casDir ?? casDirForStorage(storageDir);
  const observed = await inspectPluginOffering({
    offeringCid: opts.offeringCid,
    offering: announce.offering,
    read: (cid) => readCasBlobFromFs(cid, casDir),
  });
  if (!observed.verification.ok) {
    throw new NexusOfferingInspectError(`offering ${opts.offeringCid} refused: ${observed.verification.reason}`);
  }
  const byteStatus = observed.status === "corrupt"
    ? "invalid"
    : observed.status === "pending"
      ? "partial"
      : "complete";
  return {
    offeringCid: opts.offeringCid,
    boardUrl,
    transport: { status: "complete", source: "local-publication-board", remoteFetch: false },
    inspection: { status: "verified", byteStatus, adoption: "not-requested" },
    verification: observed.verification,
    bytes: { held: observed.bytes.held, missing: observed.bytes.pending, invalid: observed.bytes.corrupt },
    antigen: { status: "unavailable", reason: "not-configured" },
  };
}
