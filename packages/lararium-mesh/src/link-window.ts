/**
 * link-window: how much one end of a link may have on its way before the other end says it took some.
 *
 * A socket hands frames over as fast as they come, and a browser's socket cannot pause. So the SENDER waits: it lets frames out
 * while what stands untaken fits {@link LINK_WINDOW}, and queues the rest. The receiving end takes a frame once it has worked it,
 * and says how much it took each time a quarter of the window gathers. A receiver that worked everything leaves less than a
 * quarter unsaid, so the sender always has room again, and no clock decides anything.
 *
 * A frame weighs its bytes and {@link FRAME_COST}, so ten thousand tiny frames count for what they cost.
 *
 * A far end that sends past the window breaks the talk, and the link ends.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/link-window
 */

/** The most weight on its way at once: under both sockets' own bounds (`ws-dial-socket`, `face-gate-server`). */
export const LINK_WINDOW = 1024 * 1024;
/** What one frame weighs beside its bytes. */
export const FRAME_COST = 256;
export const frameWeight = (frame: { readonly length: number }): number => frame.length + FRAME_COST;

export interface LinkWindowPorts {
  /** Put one frame on the wire. */
  readonly put: (frame: Uint8Array) => void;
  /** Tell the far end how much weight this end took. */
  readonly took: (weight: number) => void;
}

export class LinkWindow {
  readonly #queue: Uint8Array[] = [];
  readonly #waiters: (() => void)[] = [];
  #out = 0;
  #in = 0;
  #unsaid = 0;
  #shut = false;
  constructor(private readonly ports: LinkWindowPorts) {}

  /** Send a frame, now or once the far end took enough. Frames leave in the order they came. */
  send(frame: Uint8Array): void { if (this.#shut) return; this.#queue.push(frame); this.#flow(); }

  /** Settles once every frame handed over has left, or the link ended. A sender with much to give waits here between waves. */
  room(): Promise<void> {
    return this.#shut || this.#queue.length === 0 ? Promise.resolve() : new Promise((resolve) => { this.#waiters.push(resolve); });
  }

  /** The far end says it took this much. */
  taken(weight: unknown): void {
    if (typeof weight !== "number" || !Number.isSafeInteger(weight) || weight <= 0 || weight > this.#out) throw new Error("link-window: the far end took what never left");
    this.#out -= weight;
    this.#flow();
  }

  /** A frame came. Answers what to call once it is worked; throws where the far end sent past the window. */
  came(frame: Uint8Array): () => void {
    const weight = frameWeight(frame);
    this.#in += weight;
    if (this.#in > LINK_WINDOW) throw new LinkFlooded();
    return () => {
      this.#unsaid += weight;
      if (this.#shut || this.#unsaid < LINK_WINDOW / 4) return;
      const said = this.#unsaid;
      this.#unsaid = 0; this.#in -= said;
      this.ports.took(said);
    };
  }

  shut(): void { this.#shut = true; this.#queue.length = 0; for (const wake of this.#waiters.splice(0)) wake(); }

  #flow(): void {
    while (this.#queue.length > 0) {
      const weight = frameWeight(this.#queue[0]!);
      if (this.#out + weight > LINK_WINDOW) return;
      this.#out += weight;
      this.ports.put(this.#queue.shift()!);
    }
    for (const wake of this.#waiters.splice(0)) wake();
  }
}

export class LinkFlooded extends Error {
  override readonly name = "LinkFlooded";
  constructor() { super("link-flooded: the far end sent past the window"); }
}
