/**
 * circle-founding — a cold key founds a circle of devices, closes, and wakes for three acts alone.
 *
 * A Keyhive group keeps its founder for good. So the key that founds a circle stands apart from every device: a device holds
 * `edit`, invites the next one, and ends nobody's seat. The cold key wakes again to end a lost device's seat (`endSeat`) or a guest's
 * (`endGuest`), and to seat a new device where every other one is gone (`seatFromCard`). A face's first circle grows its key from the person's card; a
 * circle at another person's Nexus draws one by chance (`nexus-home`). Both close and wake here.
 *
 * THE ARCHIVE IT CLOSES ON BELONGS IN THE FACE'S BACKUP, BESIDE THE EVENTS IT MISSED. The key's seed alone seats a new device that
 * opens nothing. With the archive, the new device opens every word sealed under a key the woken one has heard of; so the key hears
 * first and seats after. A word sealed past the backup may rest under a later key: a peer alone never opens it for the new
 * device, and the card woken again beside that peer does.
 * The archive rests sealed under the cold key's own seed, so the file opens beside the card and nowhere else.
 */
import { bareId } from "./bare-id.js";
import { Hive, memoryRest, type HivePower } from "./hive.js";
import type { HiveDoor } from "./hive-port.js";

/** What a device holds of a circle's cold key: the key's public name, and the archive sealed under its seed. */
export interface ClosedCircle { readonly key: string; readonly archive: Uint8Array }
/** A closed cold key, and the public events it missed since it closed (`eventsFor(key)` of any device it seated). */
export interface CircleOnFile extends ClosedCircle { readonly missed: readonly Uint8Array[] }
export interface FoundedCircle { readonly groupId: string; readonly closed: ClosedCircle }

/** Wake a cold key for one act, and close it again on what it holds after. The caller zero-fills `seed`. */
async function wake<T>(seed: Uint8Array, file: CircleOnFile | null, act: (cold: Hive) => Promise<T>): Promise<{ did: T; closed: ClosedCircle }> {
  const rest = memoryRest(file?.archive ?? null), cold = await Hive.open({ seed: async () => seed.slice(), rest });
  try {
    if (file && bareId(file.key) !== cold.id) throw new Error("circle-another-card: this card grows another circle key than the one the file names");
    if (file) await cold.hear(file.missed);
    const did = await act(cold);
    return { did, closed: { key: cold.id, archive: rest.held()! } };
  } finally { await cold.close(); }
}

/** Found the circle for `device`, which hears the founding before this answers. */
export async function foundCircle(seed: Uint8Array, device: Hive): Promise<FoundedCircle> {
  const { did, closed } = await wake(seed, null, async (cold) => {
    await cold.meet(await device.card()); await device.meet(await cold.card());
    const circle = await cold.circleBorn(device.id);
    await device.hear(await cold.eventsFor(device.id));
    return circle;
  });
  return { groupId: did, closed };
}

/** Seat a device in a standing circle by its card, the cold key and the file: no other device answers, and no peer need stand near. The events seat it. */
export async function seatFromCard(seed: Uint8Array, file: CircleOnFile, circle: string, card: Uint8Array): Promise<{ readonly events: readonly Uint8Array[]; readonly closed: ClosedCircle }> {
  const { did, closed } = await wake(seed, file, async (cold) => {
    const device = await cold.meet(card);
    if (!(await cold.seats(circle)).has(device)) await cold.seat(circle, device, "edit");
    return cold.eventsFor(device);
  });
  return { events: did, closed };
}

/** A guest's seat on a store the circle holds. */
export interface GuestSeat { readonly store: string; readonly guest: string; readonly power: HivePower }
/** A device's ending: what each device that stays needs to hear, and each guest the lost one had seated, who leaves with it. */
export interface SeatEnding { readonly news: ReadonlyMap<string, readonly Uint8Array[]>; readonly went: readonly GuestSeat[]; readonly closed: ClosedCircle }

/**
 * End one device's seat by the cold key and the file. Whoever it invited into the circle stays. `news` holds what each device that
 * stays needs to hear: until it does, it seals to the lost one still. The same act run again finds the seat gone and answers the same news.
 *
 * A GUEST THE LOST DEVICE SEATED LEAVES WITH IT, since a seat falls with the one that gave it. `went` names each; one named in
 * `keeping` takes a seat from the circle's own key first and stays. NOTHING LANDS UNTIL SOMEBODY HEARS `news` AND KEEPS `closed`, so
 * an act may run this once to ask whom to keep, drop the answer, and run it again.
 */
export async function endSeat(seed: Uint8Array, file: CircleOnFile, circle: string, lost: string, keeping: readonly string[] = []): Promise<SeatEnding> {
  const { did, closed } = await wake(seed, file, async (cold) => {
    const seats = await cold.seats(circle), stays = [...seats.keys()].filter((who) => who !== bareId(lost) && who !== cold.id), news = new Map<string, readonly Uint8Array[]>();
    const guests = async (): Promise<GuestSeat[]> => {
      const all: GuestSeat[] = [];
      for (const store of await cold.stores()) if (await cold.power(store, cold.id) === "admin") for (const [guest, power] of await cold.seats(store)) if (guest !== bareId(circle) && guest !== cold.id && !seats.has(guest)) all.push({ store, guest, power });
      return all;
    };
    let went: GuestSeat[] = [];
    if (seats.has(bareId(lost))) {
      const before = await guests(), kept = new Set(keeping.map(bareId));
      for (const one of before) if (kept.has(one.guest)) await cold.seat(one.store, one.guest, one.power);
      await cold.unseat(circle, lost, stays);
      const after = new Set((await guests()).map(({ store, guest }) => `${store}/${guest}`));
      went = before.filter(({ store, guest }) => !after.has(`${store}/${guest}`));
    }
    for (const who of stays) news.set(who, await cold.eventsFor(who));
    return { news, went };
  });
  return { ...did, closed };
}

/** One guest's ending: what each person left needs to hear, and whose seats went along, since a seat falls with the one that gave it. */
export interface GuestEnded { readonly news: ReadonlyMap<string, readonly Uint8Array[]>; readonly went: readonly string[]; readonly closed: ClosedCircle }

/**
 * End a guest's seat on each of `stores` by the cold key and the file. A device holds `edit`, so it ends no seat another device gave;
 * the circle's cold key holds `admin` on every store the circle holds. Somebody the guest let in leaves too, unless `keeping` names them.
 *
 * IT TAKES EFFECT WHERE IT GETS HEARD, AND NOWHERE SOONER: a device that sleeps through it goes on sealing to the guest until `news`
 * reaches it. The same act run again finds the seat gone and answers the same news.
 */
export async function endGuest(seed: Uint8Array, file: CircleOnFile, circle: string, stores: readonly string[], guest: string, keeping: readonly string[] = []): Promise<GuestEnded> {
  const { did, closed } = await wake(seed, file, async (cold) => {
    const devices = [...(await cold.seats(circle)).keys()], lost = bareId(guest), circleId = bareId(circle);
    if (lost === circleId || devices.includes(lost)) throw new Error("guest-is-a-device: this key sits in the face's own circle; end that device's seat instead");
    for (const store of stores) if (await cold.power(store, cold.id) !== "admin") throw new Error("circle-holds-no-store: this card's circle holds no admin on that store, so nothing ended");
    const stands = new Set(devices), went = new Set<string>();
    for (const store of stores) {
      const before = [...(await cold.seats(store)).keys()];
      if (before.includes(lost)) await cold.unseat(store, lost, keeping);
      const after = [...(await cold.seats(store)).keys()];
      for (const who of before) if (who !== lost && !after.includes(who)) went.add(who);
      for (const who of after) stands.add(who);
    }
    const news = new Map<string, readonly Uint8Array[]>();
    for (const who of stands) if (who !== cold.id && who !== circleId) news.set(who, await cold.eventsFor(who));
    return { news, went: [...went] };
  });
  return { ...did, closed };
}

/**
 * Whether one circle answers to a cold key, as a hive that heard the circle reads it: the founder alone holds `admin` there, and a device
 * holds `edit`. One card typed at two devices founds two circles under one cold key, so this says "both halves answer to one hand".
 * A circle this hive never heard of answers no.
 */
export async function answersToColdKey(hive: Pick<HiveDoor, "knows" | "seats">, circle: string, coldKey: string): Promise<boolean> {
  return await hive.knows(circle) && (await hive.seats(circle)).get(bareId(coldKey)) === "admin";
}
