/** A serial lane: order only. One act runs at a time, in call order, and a rejection never wedges the lane. */
export type SerialLane = <T>(act: () => T | PromiseLike<T>) => Promise<T>;

const noop = (): void => {};

export function serialLane(): SerialLane {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(act: () => T | PromiseLike<T>): Promise<T> => {
    const run = tail.then(act);
    tail = run.then(noop, noop);
    return run;
  };
}

/** One serial lane per key: acts on one key take turns, acts on two never wait on each other. A key leaves once its last act ends. */
export interface SerialLanes<K> {
  run<T>(key: K, act: () => T | PromiseLike<T>): Promise<T>;
  /** Ends once every act now standing has ended, on the named keys or on all. */
  settled(keys?: Iterable<K>): Promise<void>;
}

export function serialLanes<K>(): SerialLanes<K> {
  const tails = new Map<K, Promise<unknown>>();
  return {
    run(key, act) {
      const run = (tails.get(key) ?? Promise.resolve()).then(act);
      const tail = run.then(noop, noop);
      tails.set(key, tail);
      void tail.then(() => { if (tails.get(key) === tail) tails.delete(key); });
      return run;
    },
    async settled(keys) { await Promise.all([...(keys ?? tails.keys())].map((key) => tails.get(key))); },
  };
}
