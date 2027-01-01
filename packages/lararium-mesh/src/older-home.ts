/**
 * older-home: one face that stands here in two homes, off one card, and the order in which the joined home takes the older one over.
 *
 * One card typed at two devices founds two circles. Once a device joined the other's circle, it holds the face twice: the home it founded
 * alone, whose words no other device opens, and the joined one. Every vessel meets that, so the order stands here once and each shore
 * hands in what it holds: its face list, its keys, its names.
 *
 * READ OFF WHAT STANDS, never off the join's own moment: two open faces off one card, of which one holds a join record. A vessel asks
 * as it stands, before any face lights, and a run that stops anywhere goes on at the next standing.
 *
 * THE ORDER CARRIES THE SAFETY. The addresses get compared before anything moves; the root crosses before the older half may leave; the
 * names turn before the joined face pours; and the older half leaves the face list last. A page that did not cross whole keeps it standing.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/older-home
 */

/** One face as it stands open here. `F` names it in the vessel's own list: a place on a terminal, a group in a browser. */
export interface OpenHome<F> {
  readonly face: F;
  readonly group: string;
  /** What the card grows alike on every device: the head of the face's own key history. A face that names none pairs with nobody. */
  readonly prefix: string | undefined;
  /** This vessel holds the record a join leaves. */
  readonly joined: boolean;
}
export interface TwoHomes<F> { readonly older: OpenHome<F>; readonly newer: OpenHome<F> }

/** The faces that stand open here twice: one founded here, one joined. */
export function facesInTwoHomes<F>(open: readonly OpenHome<F>[]): readonly TwoHomes<F>[] {
  return open.filter((one) => one.joined).flatMap((newer) => open.filter((one) => !one.joined && newer.prefix !== undefined && one.prefix === newer.prefix).map((older) => ({ older, newer })));
}

/** Both homes must compute one address for each page; a joined home that computes others would show none of what it took. */
export async function sameAddresses(one: string, other: string, secretOf: (group: string) => Promise<Uint8Array | null>): Promise<boolean> {
  const a = await secretOf(one), b = await secretOf(other);
  try { return a !== null && b !== null && a.length === b.length && a.every((byte, at) => byte === b[at]); } finally { a?.fill(0); b?.fill(0); }
}

/** What one home handed to the other (`vessel-hives`, `handOver`). */
export interface HomeHandedOver {
  /** The pages that read on in the joined home. */
  readonly handed: readonly string[];
  /** Pages whose words did not all cross. Where any stands, the older home stands on and the next run asks again. */
  readonly stuck: readonly { readonly document: string; readonly why: string }[];
  /** Wikis a friend lent the older half, which the friend must share with the joined face again. */
  readonly lent: readonly string[];
  /** This face's own pages that a guest read by a seat in the older home. */
  readonly guests: readonly string[];
}
export interface HomeTaken<F> extends HomeHandedOver {
  readonly older: F;
  readonly newer: F;
  /** The pet name the joined face wears now, where the older one wore any. */
  readonly called: string | null;
}

/** What a vessel hands in. Each act runs again safely. */
export interface OlderHomeShore<F> {
  open(): Promise<readonly OpenHome<F>[]>;
  secretOf(group: string): Promise<Uint8Array | null>;
  /** Lays the older half's root under the joined face, or throws where nobody typed what it rests behind. A joined face that holds it needs nothing. */
  rootCrosses(older: F, newer: F): Promise<void>;
  /** Lights one home, before the vessel's faces light; answers that home's key. */
  light(group: string): Promise<string>;
  handOver(olderKey: string, newerKey: string): Promise<HomeHandedOver>;
  darken(olderKey: string): Promise<void>;
  /** The joined face takes the older one's pet name, label and the note of who got worn last. Answers the pet name. */
  takesName(older: OpenHome<F>, newer: OpenHome<F>): Promise<string | null>;
  /** The older face leaves the face list; its files rest where they lie. */
  leaves(older: F, newer: F): Promise<void>;
}

/** Take every older home over. */
export async function takeOlderHomes<F>(shore: OlderHomeShore<F>): Promise<readonly HomeTaken<F>[]> {
  const taken: HomeTaken<F>[] = [];
  for (const { older, newer } of facesInTwoHomes(await shore.open())) {
    if (!await sameAddresses(older.group, newer.group, shore.secretOf)) throw new Error("older-home-apart: the two homes of this face compute different addresses, so nothing moved and both stand as they stood");
    await shore.rootCrosses(older.face, newer.face);
    const olderKey = await shore.light(older.group), ran = await shore.handOver(olderKey, await shore.light(newer.group));
    let called: string | null = null;
    if (ran.stuck.length === 0) {
      called = await shore.takesName(older, newer);
      await shore.leaves(older.face, newer.face);
    }
    await shore.darken(olderKey);
    taken.push({ older: older.face, newer: newer.face, called, handed: ran.handed, stuck: ran.stuck, lent: ran.lent, guests: ran.guests });
  }
  return taken;
}

/** What a person hears once a home got taken over, and what they still have to do. */
export function homeTakenWords(home: HomeTaken<unknown>): readonly string[] {
  const name = home.called ?? "this face", pages = (n: number): string => `${n} wiki layer${n === 1 ? "" : "s"}`;
  if (home.stuck.length > 0) return [`${name} stands here twice, and ${pages(home.stuck.length)} did not cross whole into the joined home; nothing left, and the next standing tries again. First: ${home.stuck[0]!.document}, ${home.stuck[0]!.why}`];
  return [
    `${name} stood here twice, once founded here and once joined; the joined home holds both now (${pages(home.handed.length)} crossed)`,
    ...home.lent.length === 0 ? [] : [`${pages(home.lent.length)} that somebody shared with the older home stayed behind: ask whoever keeps them to share with ${name} again`],
    ...home.guests.length === 0 ? [] : [`${pages(home.guests.length)} had guests in the older home: invite them again`],
  ];
}
