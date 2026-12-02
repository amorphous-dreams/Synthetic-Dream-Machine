/** A journal approves evidence, never a moving name. Every family checks again at its own atomic write. */
import { lstatSync } from "node:fs";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { digestsEqual } from "@lararium/mesh/agile-digest";
import type { ProjectorCore } from "./core.js";
import type { PendingRemoval } from "./pending.js";
import { _leavePending } from "./pending.js";
import { recordsRenderOf } from "./agreement.js";
import { beneathOf } from "./removals.js";

export async function settlementReason(core: ProjectorCore, row: PendingRemoval, beneath: readonly string[]): Promise<string> {
  if (!row.base) return "base-unread";
  if (!row.base.observed) return "observation-unread";
  if (!digestsEqual(row.base.observed, row.base.disk)) return "disk-changed";
  if (beneath.includes("an unread layer")) return "lower-unread";
  if (beneath.length) return "lower-holder";
  if (!absent(`${row.path}.meta`)) return "disk-sidecar-present";
  const render = await recordsRenderOf(core, row.bagId, row.uri);
  if (!render) return "records-unread";
  if (!digestsEqual(render.hash, row.base.records)) return "records-moved";
  return "deletion-unobserved";
}

const evidence = (row: PendingRemoval) => JSON.stringify([row.bagId, row.uri, row.path, row.base && [row.base.path, row.base.disk, row.base.records, row.base.observed, row.base.doc, [...(row.base.heads ?? [])].sort()]]);
// lstat also notices a broken symlink. An unread path never counts as absent.
function absent(path: string): boolean {
  try { lstatSync(path); return false; } catch (error) { return (error as NodeJS.ErrnoException).code === "ENOENT"; }
}
export async function settleRemoval(core: ProjectorCore, row: PendingRemoval, unobserved: boolean) {
  const refused = (refusal: string, why: string) => ({ ok: false as const, refusal, why });
  if (!core.removeCarrierGuarded) return refused("settlement-guard-unavailable", "this projector holds no guarded family door");
  if (!unobserved) return refused("deletion-unobserved", "the keeper must name settle=unobserved beside yes; a last observation proves no unwatched interval");
  try {
    await core.removeCarrierGuarded(row.uri, row.bagId, async () => {
      const check = () => {
        const live = core.pendingRemovals().find(r => r.bagId === row.bagId && r.uri === row.uri);
        if (!live || evidence(live) !== evidence(row) || !absent(row.path) || !absent(`${row.path}.meta`)) {
          throw new VerbRefusal("settlement-evidence-moved", "pending membership, path, base, observation or disk moved since approval");
        }
      };
      check();
      const live = core.pendingRemovals().find(r => r.bagId === row.bagId && r.uri === row.uri)!;
      const reason = await settlementReason(core, live, await beneathOf(core, row.bagId, row.uri));
      if (reason !== "deletion-unobserved") throw new VerbRefusal(`settlement-${reason}`, `${row.uri} stays pending: ${reason}`);
      check();
      return check;
    });
    _leavePending(core, row.bagId, row.uri);
    return { ok: true as const, status: "applied" };
  } catch (error) {
    return refused(error instanceof VerbRefusal ? error.reason : "settlement-refused", error instanceof Error ? error.message : String(error));
  }
}
