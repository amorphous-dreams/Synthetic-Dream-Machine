/**
 * vessel-waits — the roads the vessel worker seats on its one wait board (`@lararium/mesh/nalu` waits.ts). Each road reads one
 * kind of standing wait the person may end and keeps that kind's own end behind the board's door: a teardown step ends as one
 * that would not come down (the store lock stays held), the daemon island disposes (a standing teardown answers unacked, a
 * late answer lands nowhere), a seat grant answers `seat-grant-abandoned`, a hung dial cancels and dials once. The wiki islands' road stands in the pool itself
 * (`waitRoad`). The console's `vessel end <wait>` and the glass's waits list read the same board.
 */
import type { EndableWait } from "@lararium/mesh/nalu";

/** The step a teardown waits on, with its blocker and its end, as `guarded-boot` hands it. */
export interface TeardownWait { readonly what: string; readonly waitsOn: string | null; readonly end: () => void }

/** The daemon island as the boot hands it: what it stands waiting on, and its hard stop. */
export interface DaemonIslandWaits { waits(): string | null; dispose(why?: string): void }

/** THE TEARDOWN'S ROAD: the one step a failed boot's (or a closing vessel's) teardown waits on stands as `teardown`. */
export function teardownRoad(read: () => TeardownWait | null): () => EndableWait[] {
  return () => {
    const wait = read();
    return wait ? [{
      wait: "teardown",
      waitsOn: `the teardown's step ${wait.what}`,
      blocker: wait.waitsOn,
      ends: "the step reads as one that would not come down: the store stays locked and the boot refuses by name; reload the page to stand again",
      end: () => { wait.end(); return { step: wait.what }; },
    }] : [];
  };
}

/** THE DAEMON ISLAND'S ROAD: while it waits on its wake, an ask or its teardown, it stands as `island`. */
export function daemonIslandRoad(read: () => DaemonIslandWaits | null): () => EndableWait[] {
  return () => {
    const island = read();
    const waitsOn = island?.waits() ?? null;
    return island && waitsOn ? [{
      wait: "island",
      // the daemon names its own waits whole ("the island's wake (its ea)", "2 asks of the island (…)")
      waitsOn,
      blocker: null,
      ends: "every wait ends by name, owed writes rest unsaved (never flushed); reload the page to stand again",
      end: (why: string) => { island.dispose(why); return { disposed: "daemon island" }; },
    }] : [];
  };
}

/** THE SEAT GRANTS' ROAD: each grant waiting on the face's intent door stands as `seat/<n>`, the host's own name for it. */
export function seatGrantRoad(read: () => Iterable<readonly [string, AbortController]>): () => EndableWait[] {
  return () => [...read()].map(([name, abandon]) => ({
    wait: `seat/${name}`,
    waitsOn: "the seat grant's wait on the face's intent door",
    blocker: null,
    ends: "the grant answers seat-grant-abandoned by name",
    end: () => { abandon.abort(); return { answered: "seat-grant-abandoned" }; },
  }));
}

/** THE DIAL'S ROAD: a dial that hangs (the crossing reads connecting) stands as `dial`; its end cancels that dial and dials once. */
export function dialRoad(read: () => { readonly connecting: boolean; readonly redial: () => void } | null): () => EndableWait[] {
  return () => {
    const dial = read();
    return dial?.connecting ? [{
      wait: "dial",
      waitsOn: "the relay dial, connecting",
      blocker: null,
      ends: "that dial cancels and the vessel dials once more; no clock lapses it",
      end: () => { dial.redial(); return { redialed: true }; },
    }] : [];
  };
}

/** A wear in flight, as the host's wear seat hands it: the face it turns to, the face it leaves, and its end. */
export interface WearWait { readonly to: string; readonly from: string | null; readonly end: (why: string) => void }

/** THE WEAR'S ROAD: while a wear's recompose lights the vessel under another face it stands as `wear`; its end rolls the wear
 *  back to the face it left once the light in flight settles (a light never aborts mid-way). */
export function wearRoad(read: () => WearWait | null): () => EndableWait[] {
  return () => {
    const wear = read();
    return wear ? [{
      wait: "wear",
      waitsOn: `the vessel lighting again wearing ${wear.to}`,
      blocker: null,
      ends: `the wear rolls back: once the light in flight settles, the vessel stands again wearing ${wear.from ?? "no face"}`,
      end: (why: string) => { wear.end(why); return { rollsBackTo: wear.from }; },
    }] : [];
  };
}
