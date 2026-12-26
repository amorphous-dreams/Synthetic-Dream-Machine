/**
 * hat-turn — A WEAR: the worn hat comes off, then the next one goes on, over one standing vessel.
 *
 * THE ORDER HOLDS THE LAW. The worn hat's reach ends before anything else moves, and no peer reads through an ended reach. Its saves seal
 * while its own session still stands, and it comes off whole, so the pointer names none. Only then does the next hat dress. No
 * moment serves one hat's documents under another's proof.
 *
 * A DRESS THAT FAILS LEAVES THE VESSEL ON THE HERM ALONE: what it stood comes off again by the same road, and the answer names why.
 * The next turn starts from there. A hat that will not come off throws `HatStuck`: the caller stands the whole vessel again.
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
export interface HatTurnPorts<H> {
  /** End every road by which another peer reads through the worn hat. */
  readonly endReach: () => Promise<void>;
  /** Seal what the hat owes and take it off: the pointer names none once this settles. Nothing worn: nothing to do. */
  readonly undress: () => Promise<void>;
  /** Move the pointer to `hat`, open what it owns, then open its reach. */
  readonly dress: (hat: H) => Promise<void>;
  /** Stand with no hat, the herm alone. Runs only once the pointer names none. */
  readonly bare: () => Promise<void>;
  readonly worn: () => string | null;
}

export type HatTurnAnswer = { readonly turned: true } | { readonly turned: false; readonly refused: string };

/** A hat that did not come off whole: no dress may follow it here. */
export class HatStuck extends Error {
  constructor(cause: unknown) {
    super(`the worn hat did not come off whole: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    this.name = "HatStuck";
  }
}

/** One turn at a time; null takes the hat off and wears none. */
export function hatTurn<H>(ports: HatTurnPorts<H>): (hat: H | null) => Promise<HatTurnAnswer> {
  let tail: Promise<unknown> = Promise.resolve();
  let stuck: HatStuck | null = null;
  const off = async (): Promise<void> => {
    if (stuck !== null) throw stuck;
    try {
      await ports.endReach();
      await ports.undress();
      if (ports.worn() !== null) throw new Error("the pointer still names it");
    } catch (error) { throw (stuck = new HatStuck(error)); }
  };
  const bare = async (): Promise<void> => {
    try { await ports.bare(); } catch (error) { throw (stuck = new HatStuck(error)); }
  };
  const turn = async (hat: H | null): Promise<HatTurnAnswer> => {
    await off();
    if (hat === null) { await bare(); return { turned: true }; }
    try { await ports.dress(hat); return { turned: true }; }
    catch (error) {
      await off();
      await bare();
      return { turned: false, refused: error instanceof Error ? error.message : String(error) };
    }
  };
  return (hat) => {
    const run = tail.then(() => turn(hat));
    tail = run.catch(() => undefined);
    return run;
  };
}
