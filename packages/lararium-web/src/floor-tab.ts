/**
 * The 2026-11-06 ruling gives every tab a live session. A lock chooses one owner per store; a follower opens its own session
 * over a brokered port. The broker hands ports and carries no vessel traffic. When the owner's tab goes, a surviving tab takes
 * the lock and stands as owner.
 */
import type { PageLifeFeed } from "@lararium/browser/page";
import type { BrokerToPage, PageToBroker } from "./ceremony-protocol.js";

export interface FloorTabEnv {
  readonly locks: Pick<LockManager, "request">;
  readonly lockName: string;
  readonly tabSession: string;
  readonly broker: {
    post(msg: PageToBroker, transfer?: Transferable[]): void;
    listen(listener: (msg: BrokerToPage, ports: readonly MessagePort[]) => void): () => void;
    /** Another broker serves the page from here on: it knows no claim made before it came. */
    renewed(listener: () => void): void;
  };
  readonly pageLife: PageLifeFeed;
  lead(): { mintPort(wantId: string, tabSession: string): Promise<MessagePort | null> };
  follow(port: MessagePort): void;
  /** Another tab holds the store, and this one waits for its port. */
  waits?(): void;
}

export function standFloorTab(env: FloorTabEnv) {
  let role: "asking" | "owner" | "claiming" | "follower" | "aside" = "asking";
  let letGo = (): void => {};
  let door: ReturnType<FloorTabEnv["lead"]> | null = null;
  env.broker.listen((msg, ports) => {
    if (msg.t === "vessel:want" && role === "owner" && door) {
      void door.mintPort(msg.claimId, msg.tabSession).then((port) => {
        if (port) env.broker.post({ t: "vessel:offer", claimId: msg.claimId }, [port]);
      });
    } else if (msg.t === "vessel:port" && role === "claiming" && msg.tabSession === env.tabSession && ports[0]) {
      role = "follower";
      env.follow(ports[0]);
    } else if (msg.t === "vessel:absent") console.warn("[floor-tab] vessel:absent", msg);
  });
  const claim = (): void => env.broker.post({ t: "vessel:claim", tabSession: env.tabSession });
  // THE WAITING TAB SAYS ITS CLAIM AGAIN, and the owner's offer follows from it: the claimant alone knows that it still waits.
  env.broker.renewed(() => { if (role === "claiming") claim(); });
  env.pageLife((life) => {
    if (life === "pagehide" && role === "claiming") env.broker.post({ t: "vessel:withdraw", tabSession: env.tabSession });
  });
  /** The lock grants: this tab owns the store and holds it for the page's life. A claim still pending withdraws first. */
  const own = async (): Promise<void> => {
    if (role === "claiming") env.broker.post({ t: "vessel:withdraw", tabSession: env.tabSession });
    role = "owner";
    const held = new Promise<void>((resolve) => { letGo = resolve; });
    door = env.lead();
    await held;
  };
  // FLOOR-TAB SUCCESSION: a tab that finds the lock held claims, then queues behind the owner; when the owner's tab goes, its
  // lock releases and the survivor stands as owner (its own vessel worker, its own unlock). One owner per store, always.
  const ask = (): void => {
    role = "asking";
    void env.locks.request(env.lockName, { ifAvailable: true }, async (lock) => {
      if (lock) return own();
      role = "claiming";
      claim();
      env.waits?.();
      void env.locks.request(env.lockName, own);
    });
  };
  ask();
  return {
    role: () => role,
    /** A LEADER WITH NO VESSEL HOLDS NOBODY BACK: it lets the store go, the next tab in the queue leads, and it asks no more by itself. */
    stepAside(): void { if (role !== "owner") return; role = "aside"; door = null; letGo(); },
    /** The person asks a tab that stepped aside to try once more. */
    ask(): void { if (role === "aside") ask(); },
  };
}
