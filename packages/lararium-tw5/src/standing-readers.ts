/**
 * standing-readers — A LOAD MOVES NOTHING, SO A MODULE THAT ACTS ON CHANGES READS WHAT STANDS BY A DIRECT CALL.
 *
 * TiddlyWiki boots holding the seed (`island-seed.ts`) and tells no `change` for it. A startup module that also owes work to records
 * standing at the load (the reaction router's stored summons, kilo's passes) stands its reader here, and the engine's host calls each
 * once, in the order the modules started. The call comes after the boot returns: the seed lands inside the boot's writable marker,
 * ahead of the modules that start behind it.
 */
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
