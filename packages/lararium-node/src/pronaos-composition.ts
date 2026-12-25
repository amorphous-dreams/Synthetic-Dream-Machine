/**
 * Node's explicit Pronaos composition seam.
 *
 * Configuration names a prepared Web root and one finite build receipt, and may
 * name one mirror list. The helper never discovers a build directory; the
 * projection builder receives only those named paths and the already-resolved
 * genesis directory.
 *
 * The composition reads no standing and no archive. A lararium at its waking
 * floor composes the same Pronaos, and answers the same arrival descriptor, as
 * a raised hearth (waking-floor#/the-arrival-page: liveness ⊥ readiness).
 */

import type { Server } from "node:http";
import type { HttpFaceDispatcher } from "./http-face-dispatcher.js";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { validatePronaosArtifactRecord, type PronaosArtifactRecord } from "@lararium/mesh/pronaos";
import {
  type ArrivalMirror,
  type PronaosReadMount,
  mountPronaosReadFace,
} from "./pronaos-adapter.js";
import { buildPronaosProjection, prepareArrival, readPreparedArrival, writePreparedArrival, type PreparedArrivalReceipt, type PronaosProjectionInputs } from "./pronaos-projection.js";
import { assertWaystoneCustody, type OriginStanding } from "./lan-address.js";

const WEB_ROOT = "LAR_PRONAOS_WEB_ROOT";
const ARTIFACT_RECORD = "LAR_PRONAOS_ARTIFACT_RECORD";
const MIRRORS = "LAR_PRONAOS_MIRRORS";
const PREPARED_ROOT = "LAR_PRONAOS_PREPARED_ROOT";

export interface PronaosCompositionConfig {
  readonly webArtifactRoot: string;
  readonly artifactRecordPath: string;
  /** Optional path to a JSON array of `{ cid, origin }` mirrors the descriptor lists. */
  readonly mirrorsPath?: string;
  /** Optional folder, outside the build, where the last re-projected arrival page rests with its receipt. */
  readonly preparedArrivalRoot?: string;
}

export interface PronaosComposition {
  /** The projection serving now; a re-projection replaces it. */
  readonly projection: ReturnType<typeof buildPronaosProjection>;
  readonly mount: PronaosReadMount;
  /**
   * RE-PROJECT THE ARRIVAL PAGE, LIVE: `render` receives the built entry's route and returns the shell tiddler's render. The
   * prepared bytes rest with their receipt first, then the mount serves them; a house that sleeps and wakes serves the same
   * bytes from that rest. A composition with no prepared folder declared refuses by name.
   */
  reproject(render: (entry: string) => string, renderedFrom: string): PreparedArrivalReceipt;
  dispose(): void;
}

/** Parse only the two explicit environment inputs; no filesystem work occurs here. */
export function parsePronaosCompositionConfig(
  env: Readonly<Record<string, unknown>>,
): PronaosCompositionConfig | null {
  const webRoot = env[WEB_ROOT];
  const recordPath = env[ARTIFACT_RECORD];
  const mirrorsPath = env[MIRRORS];
  if (webRoot === undefined && recordPath === undefined) {
    if (mirrorsPath !== undefined) throw new Error(`[pronaos-composition] ${MIRRORS} names mirrors of a Pronaos that ${WEB_ROOT} and ${ARTIFACT_RECORD} do not compose`);
    return null;
  }
  if (webRoot === undefined || recordPath === undefined) {
    throw new Error(`[pronaos-composition] ${WEB_ROOT} and ${ARTIFACT_RECORD} must be supplied together`);
  }
  if (typeof webRoot !== "string" || webRoot.length === 0 || webRoot.trim() !== webRoot) {
    throw new Error(`[pronaos-composition] ${WEB_ROOT} requires a non-empty exact path`);
  }
  if (typeof recordPath !== "string" || recordPath.length === 0 || recordPath.trim() !== recordPath) {
    throw new Error(`[pronaos-composition] ${ARTIFACT_RECORD} requires a non-empty exact path`);
  }
  if (mirrorsPath !== undefined && (typeof mirrorsPath !== "string" || mirrorsPath.length === 0 || mirrorsPath.trim() !== mirrorsPath)) {
    throw new Error(`[pronaos-composition] ${MIRRORS} requires a non-empty exact path`);
  }
  const preparedRoot = env[PREPARED_ROOT];
  if (preparedRoot !== undefined && (typeof preparedRoot !== "string" || preparedRoot.length === 0 || preparedRoot.trim() !== preparedRoot)) {
    throw new Error(`[pronaos-composition] ${PREPARED_ROOT} requires a non-empty exact path`);
  }
  return {
    webArtifactRoot: webRoot, artifactRecordPath: recordPath,
    ...(mirrorsPath !== undefined ? { mirrorsPath: mirrorsPath as string } : {}),
    ...(preparedRoot !== undefined ? { preparedArrivalRoot: preparedRoot as string } : {}),
  };
}

function readMirrors(pathname: string): readonly ArrivalMirror[] {
  let parsed: unknown;
  try { parsed = JSON.parse(readFileSync(pathname, "utf8")); }
  catch (error) { throw new Error(`[pronaos-composition] mirror list cannot be read: ${error instanceof Error ? error.message : String(error)}`); }
  if (!Array.isArray(parsed) || parsed.some((entry) =>
    !entry || typeof entry !== "object" || typeof (entry as ArrivalMirror).cid !== "string" || typeof (entry as ArrivalMirror).origin !== "string")) {
    throw new Error("[pronaos-composition] mirror list must be a JSON array of { cid, origin } strings");
  }
  return (parsed as ArrivalMirror[]).map(({ cid, origin }) => ({ cid, origin }));
}

function readArtifactRecord(pathname: string): PronaosArtifactRecord {
  let parsed: unknown;
  try { parsed = JSON.parse(readFileSync(pathname, "utf8")); }
  catch (error) { throw new Error(`[pronaos-composition] artifact record cannot be read: ${error instanceof Error ? error.message : String(error)}`); }
  validatePronaosArtifactRecord(parsed as PronaosArtifactRecord);
  return parsed as PronaosArtifactRecord;
}

/**
 * The boot notice for a lararium that composed no shore: its Web origin answers no page until both
 * declarations stand (the Founding Walk, W4: a hearth stood with its origin declared answered `GET /` with
 * 404 and logged nothing of the shore). A herm composes none by law and gets no notice; a composed shore
 * gets none.
 */
export function pronaosShoreBootNotice(standing: OriginStanding, pronaos: PronaosComposition | null, testScratch = false): string | null {
  if (testScratch) return null;
  if (standing === "herm" || pronaos !== null) return null;
  return `⚠ NO PRONAOS SHORE — this lararium declares no prepared Web root, so its Web origin answers no page (GET / reads 404): set ${WEB_ROOT}=<the built lararium-web/dist> and ${ARTIFACT_RECORD}=<its pronaos-artifact.json> (the product image names both; a desk build writes the record at .pronaos-build/pronaos-artifact.json).`;
}

/**
 * Compose the prepared Pronaos onto an existing Node HTTP server.
 * A missing pair leaves the current Node faces untouched. Only a lararium mounts it: a herm handed any
 * `LAR_PRONAOS_*` input refuses with the waystone message, and a herm without one composes nothing.
 */
export function composePronaosFromEnv(args: {
  readonly httpServer: Server;
  readonly genesisDir: string;
  readonly standing: OriginStanding;
  readonly dispatcher?: HttpFaceDispatcher;
  readonly env?: Readonly<Record<string, unknown>>;
  /** Every origin the house answers on; the descriptor refuses a mirror standing on any of them. */
  readonly houseOrigins?: readonly string[];
}): PronaosComposition | null {
  const env = args.env ?? process.env;
  if (args.standing === "herm") {
    assertWaystoneCustody("herm", {}, Object.fromEntries(
      Object.entries(env).map(([key, value]) => [key, value === undefined ? undefined : String(value)]),
    ));
    return null;
  }
  const config = parsePronaosCompositionConfig(env);
  if (!config) return null;
  const artifactRecord = readArtifactRecord(config.artifactRecordPath);
  const base: PronaosProjectionInputs = {
    webArtifactRoot: config.webArtifactRoot,
    genesisBundleRoot: args.genesisDir,
    artifactRecord,
  };
  const arrival = {
    houseOrigins: args.houseOrigins ?? [],
    ...(config.mirrorsPath ? { mirrors: readMirrors(config.mirrorsPath) } : {}),
  };
  // THE LAST PREPARED ARRIVAL: a sleeping house wakes serving the page a hand last re-projected, read from its own rest.
  // NOTHING ABOUT THAT REST FAILS THE WAKE: a rest that does not read whole, a prepared page the projection refuses, or one
  // the mount refuses (a mirror list that names the build's own `/` bytes, which the prepared page replaces) each leave a
  // warning, and the build's own page serves.
  let serving: ReturnType<typeof buildPronaosProjection> | null = null;
  let mount: PronaosReadMount | null = null;
  if (config.preparedArrivalRoot && existsSync(config.preparedArrivalRoot)) {
    try {
      const rested = readPreparedArrival(config.preparedArrivalRoot);
      if (rested) {
        const prepared = buildPronaosProjection({ ...base, preparedArrival: rested });
        mount = mountPronaosReadFace(args.httpServer, prepared, args.dispatcher, arrival);
        serving = prepared;
      }
    } catch (error) {
      console.warn(`[pronaos-composition] the prepared arrival does not serve, so the build's own page does: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (!mount || !serving) {
    serving = buildPronaosProjection(base);
    mount = mountPronaosReadFace(args.httpServer, serving, args.dispatcher, arrival);
  }
  const face = mount;
  return {
    get projection() { return serving!; },
    mount: face,
    reproject: (render, renderedFrom) => {
      if (!config.preparedArrivalRoot) throw new Error(`[pronaos-composition] PreparedRootUndeclared: ${PREPARED_ROOT} names no folder, so a re-projected arrival has nowhere to rest`);
      const builtIndex = new Uint8Array(readFileSync(join(config.webArtifactRoot, "index.html")));
      const prepared = prepareArrival({ artifactRecord, builtIndex, render, renderedFrom });
      // ORDER: every step that can refuse runs before a byte rests. The projection builds and the mount readies its handler
      // (both check the page whole); then the pair rests and its pointer moves by one rename; then the commit, which cannot
      // refuse, serves it. A refused render leaves the last page serving and resting.
      const next = buildPronaosProjection({ ...base, preparedArrival: prepared });
      const commit = face.ready(next);
      writePreparedArrival(config.preparedArrivalRoot, prepared);
      commit();
      serving = next;
      return prepared.receipt;
    },
    dispose: () => face.dispose(),
  };
}
