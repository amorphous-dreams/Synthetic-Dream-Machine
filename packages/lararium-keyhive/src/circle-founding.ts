/**
 * circle-founding — the card's circle key founds a face's circle of devices, closes, and wakes for two acts alone.
 *
 * A Keyhive group keeps its founder for good. So the key that founds a circle stands on the person's card, apart from every
 * device: a device holds `edit`, invites the next one, and ends nobody's seat. The circle key wakes again to end a lost device's
 * seat (`endSeat`), and to seat a new device where every other one is gone (`seatFromCard`).
 *
 * THE ARCHIVE IT CLOSES ON BELONGS IN THE FACE'S BACKUP, BESIDE THE EVENTS IT MISSED. The key's seed alone seats a new device that
 * opens nothing. With the archive, the new device opens every word sealed under a key the woken one has heard of; so the key hears
 * first and seats after. A word sealed past the backup may rest under a later key: a peer alone never opens it for the new
 * device, and the card woken again beside that peer does.
 * The archive rests sealed under the circle key's own seed, so the file opens beside the card and nowhere else.
 */
import { hiveRestKey, openHiveArchive, sealHiveArchive } from "@lararium/mesh/hive-rest";
import { InMemoryEventStore } from "./event-store.js";
import { KeyhiveProvider } from "./keyhive-provider.js";

/** What a device holds of its face's circle key: the key's public name, and the archive sealed under its seed. */
export interface ClosedCircle { readonly key: string; readonly archive: Uint8Array }
/** A closed circle key, and the public events it missed since it closed (`eventsFor(key)` of any device it seated). */
export interface CircleOnFile extends ClosedCircle { readonly missed: readonly Uint8Array[] }
export interface FoundedCircle { readonly groupId: string; readonly closed: ClosedCircle }

/** Wake the circle key for one act, and close it again on what it holds after. The caller zero-fills `circleSeed`. */
async function wake<T>(circleSeed: Uint8Array, file: CircleOnFile | null, act: (cold: KeyhiveProvider) => Promise<T>): Promise<{ did: T; closed: ClosedCircle }> {
  const cold = new KeyhiveProvider(), rest = hiveRestKey(circleSeed);
  try {
    await cold.init({ seed: circleSeed, eventStore: new InMemoryEventStore(), ...(file ? { archiveBytes: openHiveArchive(rest, file.archive) } : {}) });
    const key = await cold.vesselIdentifierHex();
    if (file && file.key !== key) throw new Error("circle-another-card: this card grows another circle key than the one the file names");
    if (file) await cold.ingestPeerEvents([...file.missed]);
    const did = await act(cold);
    return { did, closed: { key, archive: sealHiveArchive(rest, await cold.exportArchive()) } };
  } finally { rest.fill(0); await cold.dispose(); }
}

/** Seat `device` in `groupId` at `edit`, and hand it everything the circle key holds for it. */
async function seat(cold: KeyhiveProvider, device: KeyhiveProvider, groupId: string): Promise<void> {
  const it = await device.vesselIdentifierHex();
  await cold.addGroupMember(it, groupId);
  await device.ingestPeerEvents(await cold.eventsForPeer(it));
}
async function meet(cold: KeyhiveProvider, device: KeyhiveProvider): Promise<void> {
  await cold.receiveContactCard(await device.contactCard());
  await device.receiveContactCard(await cold.contactCard());
}

/** Found the circle for `device`, which hears the founding before this answers. */
export async function foundCircle(circleSeed: Uint8Array, device: KeyhiveProvider): Promise<FoundedCircle> {
  const { did, closed } = await wake(circleSeed, null, async (cold) => {
    await meet(cold, device);
    const { groupId } = await cold.createGroup();
    await seat(cold, device, groupId);
    return groupId;
  });
  return { groupId: did, closed };
}

/** Seat a new device in a standing circle by the card and the file: no other device answers, and no peer need stand near. */
export async function seatFromCard(circleSeed: Uint8Array, file: CircleOnFile, groupId: string, device: KeyhiveProvider): Promise<ClosedCircle> {
  return (await wake(circleSeed, file, async (cold) => { await meet(cold, device); await seat(cold, device, groupId); })).closed;
}

/** End one device's seat by the card and the file. `events` go to every device that stays: until they hear them, they seal to the lost one still. */
export async function endSeat(circleSeed: Uint8Array, file: CircleOnFile, groupId: string, lost: string, stays: readonly string[]): Promise<{ how: "revoked" | "gone" | "no-authority"; closed: ClosedCircle; events: ReadonlyMap<string, readonly Uint8Array[]> }> {
  const { did, closed } = await wake(circleSeed, file, async (cold) => {
    const { how } = await cold.revokeGroupSeat(lost, groupId), events = new Map<string, readonly Uint8Array[]>();
    for (const one of stays) events.set(one, await cold.eventsForPeer(one));
    return { how, events };
  });
  return { ...did, closed };
}
