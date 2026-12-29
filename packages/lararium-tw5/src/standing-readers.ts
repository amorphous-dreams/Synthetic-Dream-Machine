/**
 * standing-readers — A LOAD MOVES NOTHING, SO A MODULE THAT ACTS ON CHANGES READS WHAT STANDS BY A DIRECT CALL.
 *
 * TiddlyWiki boots holding the seed (`island-seed.ts`) and tells no `change` for it. A startup module that also owes work to records
 * standing at the load (the reaction router's stored summons, kilo's passes) stands its reader here, and the engine's host calls each
 * once, in the order the modules started. The call comes after the boot returns: the seed lands inside the boot's writable marker,
 * ahead of the modules that start behind it.
 *
 * ONE HAND FOR A WIKI. Two tabs of one face run two engines over one wiki's documents, and work owed once per wiki (kilo's passes, a
 * summons saved as a page) belongs to one of them. The engine whose host names a `soleHand` boots with the hand elsewhere: both modules
 * keep still. Once the host gives the hand, the readers run, so what the last hand left undone gets read here. What a person presses or
 * types in a tab answers in that tab, hand or no hand. An engine that stands alone names no `soleHand`.
 */
const HAND = "handElsewhere";
const SEAT = "standing";

type Lares = Record<string, unknown>;

/** Stand one reader; TiddlyWiki's startup order orders the calls. */
export function standReader(lares: Lares, read: () => void): void {
  ((lares[SEAT] ??= []) as Array<() => void>).push(read);
}

/** Call every reader one engine's modules stood, once. */
export function readStanding(tw: object): void {
  for (const read of ((tw as { lares?: Lares }).lares?.[SEAT] as ReadonlyArray<() => void> | undefined) ?? []) read();
}

/** True while another engine does this wiki's once-only work. */
export const handElsewhere = (lares: Lares | undefined): boolean => lares?.[HAND] === true;

/** Before the boot: this engine waits for the hand. */
export function leaveHand(tw: object): void {
  ((tw as { lares?: Lares }).lares ??= {})[HAND] = true;
}

/** The hand arrives: this engine reads what stands and answers each change from here on. */
export function takeHand(tw: object): void {
  delete (tw as { lares?: Lares }).lares?.[HAND];
  readStanding(tw);
}
