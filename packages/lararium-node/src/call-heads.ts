/**
 * call-heads — wait until this replica holds the heads one call's changes reached (`call-touches`). An island's change
 * crosses its sync leg before the vessel's Repo holds it; a door that flushed before the arrival would read a write that
 * never reached this rest as sealed.
 *
 * NO CLOCK DECIDES ABSENCE (causal-island law): each document's wait ends when its handle's change brings the heads, or when
 * `ended` fires (the leg that would carry them went: the island restarted, the engine fell). The documents still short of
 * their heads at that event answer owed by name; an island still syncing keeps the door waiting.
 *
 * A document its island rests itself (`rest-door`) never reaches this replica: the vessel's count of the saves it took of that
 * document answers, once none still writes.
 */
import { hasHeads, type AutomergeDoc } from "@lararium/mesh/automerge";
import type { CallTouches } from "@lararium/mesh/call-touches";
import { restDoorOf } from "@lararium/mesh/rest-door";

interface HeadsHandle { isReady(): boolean; doc(): unknown; on(event: "change", fn: () => void): unknown; off(event: "change", fn: () => void): unknown }

/** Subscribes to the event that says the heads will not arrive (the carrying leg went); returns the unsubscribe. */
export type HeadsEnded = (fire: () => void) => () => void;

const holds = (handle: HeadsHandle | undefined, heads: readonly string[]): boolean => {
  if (handle === undefined || !handle.isReady()) return false;
  try {
    const doc = handle.doc() as AutomergeDoc<unknown>;
    return hasHeads(doc, [...heads]);
  } catch { return false; }
};

export async function awaitCallHeads(repo: { readonly handles: Record<string, unknown> }, touches: CallTouches, ended: HeadsEnded = () => () => {}): Promise<string[]> {
  const door = restDoorOf(repo as never);
  const waits = (Object.entries(touches) as Array<[string, readonly string[]]>).map(([id, heads]) => new Promise<string | null>((resolve) => {
    const handle = repo.handles[id] as HeadsHandle | undefined;
    // A DOCUMENT ITS ISLAND RESTS ITSELF holds no replica here: the vessel's own count of its saves answers. It reads owed by
    // name where the store refused the last save, where its island went before handing its bytes over, and where no living
    // island says its copy holds the heads the call reached.
    if (handle === undefined && door !== null) {
      let stopEnded: () => void = () => {};
      let done = false;
      const finish = (owed: boolean): void => { if (!done) { done = true; stopEnded(); resolve(owed ? id : null); } };
      void door.rests(id, heads.length > 0 ? { heads } : {}).then((saves) => finish(!saves.held || saves.failed !== null || saves.gone || saves.vouched === false), () => finish(true));
      stopEnded = ended(() => finish(true));
      return;
    }
    if (holds(handle, heads)) { resolve(null); return; }
    if (handle === undefined) { resolve(id); return; }
    let stopEnded: () => void = () => {};
    const finish = (): void => { handle.off("change", check); stopEnded(); resolve(holds(handle, heads) ? null : id); };
    const check = (): void => { if (holds(handle, heads)) finish(); };
    handle.on("change", check);
    stopEnded = ended(finish);
  }));
  return (await Promise.all(waits)).filter((id): id is string => id !== null);
}
