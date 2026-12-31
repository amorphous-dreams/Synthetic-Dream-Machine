/**
 * face-abroad-seats: how the devices of one face take their seats at another person's Nexus, over the face's own record (`face-abroad`).
 *
 * EACH DEVICE SAYS ITS CARD AND STANDS WHERE IT SITS. A device's home there reads the record for news, and stands on the first circle
 * it sits in. One that sits in none waits for a sibling, and founds a circle only where its person accepts.
 *
 * ANY DEVICE THAT SITS THERE SEATS THE NEXT. It asks the face's first circle who still counts as a device, so a device whose seat
 * ended at home gets none abroad. Two devices that each accepted while apart founded a circle each: once they meet, each seats the
 * other, both sit in both, and the first by name speaks for the face on every device.
 *
 * THE CARD ENDS A SEAT ABROAD AS IT DOES AT HOME. It opens the circle's cold key, which hears what the record and this home know,
 * ends the seat and closes. The record then holds the key as it closed, the news for each home that stays, and no word of the lost
 * device. That last write lands whole, so a run cut before it runs again.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-abroad-seats
 */
import type { LarDoc } from "@lararium/mesh/base-doc";
import { closeCircleSeed, dropDeviceAbroad, openCircleSeed, sayCircleAbroad, sayDeviceAbroad, sayNewsAbroad, type FaceAbroad, type NewsAbroad } from "@lararium/mesh/face-abroad";
import { base64ToBytes, bytesToBase64 } from "@lararium/mesh/keeper-wire";
import type { Hive } from "./hive.js";
import { endSeat, seatFromCard, type CircleOnFile, type ClosedCircle } from "./circle-founding.js";
import { circlesSat, foundNexusCircle, NexusSeatWaits, type HomeAbroad } from "./nexus-home.js";

export interface AbroadPorts {
  readonly nexus:  string;
  /** This device's own key in the face. */
  readonly device: string;
  readonly record: { read(): FaceAbroad; say(write: (draft: LarDoc) => void): Promise<void> };
  /** The devices the face's first circle seats now. */
  readonly mine:   () => Promise<ReadonlySet<string>>;
  /** Stand this device's home at the Nexus (`RepoHomes.nexusHome`); null where nobody here keeps the face. */
  readonly stand:  (circle: (hive: Hive) => Promise<string>) => Promise<HomeAbroad | null>;
}

const heard = new WeakMap<Hive, Set<string>>();
/** Hear what the record holds for this home, each word once. */
export async function hearNewsAbroad({ record }: AbroadPorts, hive: Hive): Promise<void> {
  const known = heard.get(hive) ?? new Set<string>();
  heard.set(hive, known);
  for (const { home, events } of record.read().news) {
    const said = events.join();
    if (home !== hive.id || known.has(said)) continue;
    await hive.hear(events.map(base64ToBytes)); known.add(said);
  }
}

/**
 * Stand this device's home. It says its card, hears its news and stands on the first circle it sits in. `founds` names the public half
 * of the card's circle key, and a home that sits in none founds one; without it the home waits (`NexusSeatWaits`).
 */
export async function standSeatAbroad(ports: AbroadPorts, founds?: { readonly cardKey: string | undefined }): Promise<HomeAbroad | null> {
  const { nexus, device, record } = ports;
  for (;;) {
    let asked = false;
    try {
      return await ports.stand(async (hive) => {
        asked = true;
        if (record.read().devices.get(device)?.home !== hive.id) { const card = bytesToBase64(await hive.card()); await record.say((draft) => { sayDeviceAbroad(draft, nexus, device, { home: hive.id, card }); }); }
        await hearNewsAbroad(ports, hive);
        const [sat] = await circlesSat(hive, record.read().circles.keys());
        if (sat !== undefined) return sat;
        if (!founds) throw new NexusSeatWaits(nexus);
        const { circle, cold } = await foundNexusCircle(hive);
        try {
          const seed = founds.cardKey === undefined ? "" : closeCircleSeed(cold.seed, founds.cardKey, nexus, circle);
          await record.say((draft) => { sayCircleAbroad(draft, nexus, circle, { key: cold.key, archive: bytesToBase64(cold.archive), seed }); });
        } finally { cold.seed.fill(0); }
        return circle;
      });
    } catch (error) {
      if (!founds || asked || !(error instanceof NexusSeatWaits)) throw error;   // a stand already under way waited; this one founds
    }
  }
}

/** Seat each device of the face that waits, in every circle this home sits in. */
export async function seatSiblingsAbroad({ nexus, device, record, mine }: AbroadPorts, { hive, backend }: HomeAbroad): Promise<void> {
  const { circles, devices, news } = record.read(), face = await mine(), said: NewsAbroad[] = [];
  for (const circle of await circlesSat(hive, circles.keys())) for (const [other, { home, card }] of devices) {
    if (other === device || !face.has(other)) continue;
    const seated = (await hive.seats(circle)).has(home);
    if (seated && news.some((one) => one.home === home && one.circle === circle)) continue;
    if (!seated) { if (await hive.meet(base64ToBytes(card)) !== home) continue; await hive.seat(circle, home, "edit"); }
    said.push({ home, circle, events: (await hive.eventsFor(home)).map(bytesToBase64) });
  }
  if (said.length === 0) return;
  await record.say((draft) => { for (const one of said) sayNewsAbroad(draft, nexus, one); });
  await backend.news();
}

/** Say in the record what each cold key missed since it closed, so a backup that carries the record wakes the key on every word sealed until now. */
export async function sayMissedAbroad({ nexus, record }: AbroadPorts, { hive }: HomeAbroad): Promise<void> {
  const { circles } = record.read(), said: NewsAbroad[] = [];
  for (const circle of await circlesSat(hive, circles.keys())) { const { key } = circles.get(circle)!; said.push({ home: key, circle, events: (await hive.eventsFor(key)).map(bytesToBase64) }); }
  await record.say((draft) => { for (const one of said) sayNewsAbroad(draft, nexus, one); });
}

/** The card opened none of a circle's cold key: another card closed it, or no card did. */
export class CircleAbroadShut extends Error {
  constructor(nexus: string) { super(`circle-abroad-shut: this card opens no key to the face's circle at ${nexus}`); this.name = "CircleAbroadShut"; }
}

/** Wake each circle's cold key by the card, with everything the record and this home know of it. */
async function byCard(ports: AbroadPorts, cardSeed: Uint8Array, home: HomeAbroad | null, act: (at: { readonly circle: string; readonly seed: Uint8Array; readonly file: CircleOnFile }) => Promise<void>): Promise<void> {
  const { circles, news } = ports.record.read();
  for (const [circle, { key, archive, seed: closed }] of circles) {
    const seed = closed === "" ? null : openCircleSeed(closed, cardSeed, ports.nexus, circle);
    if (seed === null) throw new CircleAbroadShut(ports.nexus);
    try {
      const missed = [...news.filter((one) => one.circle === circle).flatMap(({ events }) => events.map(base64ToBytes)), ...home ? await home.hive.eventsFor(key) : []];
      await act({ circle, seed, file: { key, archive: base64ToBytes(archive), missed } });
    } finally { seed.fill(0); }
  }
}

/** Seat a new device's home by the card, where no other device answers. The record holds its news, so its next stand finds the seat. */
export async function seatAbroadByCard(ports: AbroadPorts, cardSeed: Uint8Array): Promise<void> {
  const { nexus, record, device } = ports, card = record.read().devices.get(device);
  if (!card) return;
  await byCard(ports, cardSeed, null, async (at) => {
    const { events, closed } = await seatFromCard(at.seed, at.file, at.circle, base64ToBytes(card.card)), { seed } = record.read().circles.get(at.circle)!;
    await record.say((draft) => {
      sayCircleAbroad(draft, nexus, at.circle, { key: closed.key, archive: bytesToBase64(closed.archive), seed });
      sayNewsAbroad(draft, nexus, { home: card.home, circle: at.circle, events: events.map(bytesToBase64) });
    });
  });
}

/** End a lost device's seat by the card, in every circle the face keeps at this Nexus. Answers whether one stood. */
export async function endSeatAbroad(ports: AbroadPorts, cardSeed: Uint8Array, home: HomeAbroad | null, lost: string): Promise<boolean> {
  const { nexus, record } = ports, gone = record.read().devices.get(lost)?.home;
  if (gone === undefined) return false;
  const ends: { readonly circle: string; readonly closed: ClosedCircle; readonly news: ReadonlyMap<string, readonly Uint8Array[]> }[] = [];
  await byCard(ports, cardSeed, home, async (at) => { ends.push({ circle: at.circle, ...await endSeat(at.seed, at.file, at.circle, gone) }); });
  if (home) { await home.hive.hear(ends.flatMap(({ news }) => [...news.values()].flat())); await home.backend.news(); }
  await record.say((draft) => {
    for (const { circle, closed, news } of ends) {
      const { seed } = record.read().circles.get(circle)!;
      sayCircleAbroad(draft, nexus, circle, { key: closed.key, archive: bytesToBase64(closed.archive), seed });
      for (const [who, events] of news) sayNewsAbroad(draft, nexus, { home: who, circle, events: events.map(bytesToBase64) });
    }
    dropDeviceAbroad(draft, nexus, lost);
  });
  return true;
}
