/**
 * face-devices-record: the face's record of its own devices, as this vessel's Repo holds it (`@lararium/mesh/face-devices`).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/face-devices
 */
import type { AutomergeUrl, DocHandle, Repo } from "./automerge-repo.js";
import type { CircleFile } from "./anchor-store.js";
import type { LarDoc } from "./base-doc.js";
import { materializeSharedLarDoc } from "./deterministic-doc.js";
import { closedCircleOf, writeClosedCircle } from "./face-devices.js";
import { landOn } from "./land-on.js";
import { selvesRecordOf } from "./persona-selves.js";

export const faceDevicesRecord = (repo: Repo, group: string): Promise<DocHandle<LarDoc>> =>
  materializeSharedLarDoc(repo, selvesRecordOf(group).url as AutomergeUrl, "selves-record");

/** Rest the circle key as an act just closed it, where every device of the face and the next backup find it. */
export async function keepClosedCircle(repo: Repo, group: string, closed: CircleFile): Promise<void> {
  const record = await faceDevicesRecord(repo, group);
  await landOn(record, (draft) => writeClosedCircle(draft, closed));
  await repo.flush([record.documentId]);
}

/**
 * The closed circle keys this device holds, the last act's first. The device's own anchors keep the one its founding or its join
 * handed it, so a record another device spoiled never leaves the card with nothing to wake. A record under another key counts for none.
 */
export async function closedCirclesOf(repo: Repo, group: string, anchored: CircleFile | undefined): Promise<readonly CircleFile[]> {
  const latest = closedCircleOf((await faceDevicesRecord(repo, group)).doc());
  return [latest, anchored].filter((file): file is CircleFile => !!file && (!anchored || file.key === anchored.key));
}
