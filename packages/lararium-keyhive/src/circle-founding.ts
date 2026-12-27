/**
 * circle-founding — the card's circle key founds a face's circle of devices, seats the first device, and closes.
 *
 * A Keyhive group keeps its founder for good. So the key that founds a circle stands on the person's card, apart from every
 * device: a device holds `edit`, invites the next one, and ends nobody's seat. The circle key wakes again for two acts alone, to
 * end a lost device's seat, and to seat a new device where every other one is gone.
 *
 * THE ARCHIVE IT CLOSES ON BELONGS IN THE FACE'S BACKUP. The key's seed alone seats a new device that opens nothing; with this
 * archive the new device opens every word (`tests/hive.test.ts`, "every device gone"). It rests sealed under the circle key's own
 * seed, so the file opens beside the card and nowhere else.
 */
import { hiveRestKey, sealHiveArchive } from "@lararium/mesh/hive-rest";
import { InMemoryEventStore } from "./event-store.js";
import { KeyhiveProvider } from "./keyhive-provider.js";

export interface FoundedCircle {
  readonly groupId: string;
  /** The circle key's archive, sealed under its own seed. */
  readonly archive: Uint8Array;
}

/** Found the circle for `device`, which hears the founding before this answers. The caller zero-fills `circleSeed`. */
export async function foundCircle(circleSeed: Uint8Array, device: KeyhiveProvider): Promise<FoundedCircle> {
  const cold = new KeyhiveProvider(), rest = hiveRestKey(circleSeed);
  try {
    await cold.init({ seed: circleSeed, eventStore: new InMemoryEventStore() });
    await cold.receiveContactCard(await device.contactCard());
    await device.receiveContactCard(await cold.contactCard());
    const first = await device.vesselIdentifierHex(), { groupId } = await cold.createGroup();
    await cold.addGroupMember(first, groupId);
    await device.ingestPeerEvents(await cold.eventsForPeer(first));
    return { groupId, archive: sealHiveArchive(rest, await cold.exportArchive()) };
  } finally { rest.fill(0); await cold.dispose(); }
}
