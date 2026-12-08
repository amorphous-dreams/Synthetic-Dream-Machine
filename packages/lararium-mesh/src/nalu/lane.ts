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
