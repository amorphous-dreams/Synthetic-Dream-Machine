/**
 * Repo helpers shared between VM openers.
 *
 * `waitHandle` reaches here from mesh, where one implementation serves both vessels — which is what lets
 * the keel's shared strategy hold the requested identity until its source answers. A permitted
 * private-source absence alone allows a fresh document; late shared content keeps its own identity.
 *
 * The tideline-class boot resolver (resolveBootDoc / StillJoining) lives in @lararium/mesh too, so the
 * vessel keel (open-vessel-core) can reach it — mesh cannot import this node package. Re-exported here
 * for the node-side callers that import it from this module.
 */

export { resolveBootDoc, isStillJoining } from "@lararium/mesh/boot-resolver";
export type { Tideline, StillJoining } from "@lararium/mesh/boot-resolver";
export type { MeshScale } from "@lararium/mesh/lar-uris";

export { waitHandle, seatSealedRest } from "@lararium/mesh/wait-handle-door";
