/** The founding's hand act and the boot's read of the face's engine vota. */
import type { Repo } from "@automerge/automerge-repo";
import { buildIntent, buildOutcome, faceRosterForIntents } from "@lararium/mesh/intent-issue";
import { intentEntryRecordsOfGroup, intentId, landIntent, readIntentEntry } from "@lararium/mesh/intent-entry";
import { intentAdmissionRecordsOfGroup } from "@lararium/mesh/intent-admission";
import { readEngineBlessings, readIntentPlane } from "@lararium/mesh/intent-read";
import { docAtRest } from "@lararium/keyhive/repo-homes";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { type FaceFold, facePlaneUrl, loadFaceFold, loadFacePlane } from "./commands/intent.js";

function viewOf(fold: FaceFold, plane: LarDoc | undefined) {
  const records = intentEntryRecordsOfGroup(plane, fold.group);
  const view = readIntentPlane({ group: fold.group, records, admissions: intentAdmissionRecordsOfGroup(plane, fold.group),
    face: faceRosterForIntents(fold.projection, fold.face.lineage), standing: fold.standing,
    heldFrontiers: fold.heldFrontiers(), verbs: fold.verbs });
  return { records, view };
}

/** Called only inside the founding hand act; repeat writes the same signed entries. */
export async function landFoundingEngineBlessing(repo: Repo, charter: string, cid: string): Promise<void> {
  const fold = await loadFaceFold(repo, undefined, { index: 0 }, { foundingBootstrap: true }), plane = await loadFacePlane(fold);
  const { records, view } = viewOf(fold, plane.doc());
  // A later founding replay must not turn a changed engine into a second first blessing.
  const known = new Set(view.intents.filter((entry) => entry.verb === "engine-bless").map((entry) => entry.cid));
  for (const raw of records) {
    const entry = readIntentEntry(raw, { group: fold.group, authorize: () => true });
    if (!entry.ok || !known.has(entry.cid)) continue;
    const args = entry.entry.body.args as { parent?: unknown; cid?: unknown } | null;
    if (args?.parent === charter && (args.cid !== cid || entry.entry.signer !== fold.signer.key)) return;
  }
  const intent = await buildIntent({ group: fold.group, signer: fold.signer, verb: "engine-bless", args: { cid, parent: charter },
    nonce: "", audience: { mode: "pinned", atom: fold.signer.key }, verbs: fold.verbs });
  const outcome = await buildOutcome({ group: fold.group, signer: fold.signer, cause: intentId(intent.body as never), result: { status: "done" } });
  await landIntent(plane, intent, outcome);
  await repo.flush();
}

/** A report, so it reads what rests and holds no face's plane open. A locked or otherwise unread face stays unknown; absence never masquerades as a failed blessing. */
export async function engineBlessingLine(repo: Repo, catalogUrl: string, charter: string | null, cid: string): Promise<string | null> {
  if (!charter) return null;
  try {
    const fold = await loadFaceFold(repo, catalogUrl, { index: 0 }, { glance: true }), plane = await docAtRest(repo, await facePlaneUrl(fold));
    if (plane === null) throw new Error("intent-plane-unregistered");
    const { records, view } = viewOf(fold, plane);
    const lineage = readEngineBlessings(view, records, fold.group, charter);
    if (view.intents.some((entry) => entry.verb === "engine-bless" && entry.status === "unknown-frontier"))
      return `[engine-bless] running ${cid}; lineage unread here (authority awaits)`;
    return `[engine-bless] running ${cid}; pin ${lineage.engines.includes(cid) ? "matches a blessed engine" : "has no matching blessing"}; lineage heads ${lineage.heads.join(", ") || "none"}`;
  } catch (error) {
    return `[engine-bless] running ${cid}; lineage unread here (${error instanceof Error ? error.message : String(error)})`;
  }
}
