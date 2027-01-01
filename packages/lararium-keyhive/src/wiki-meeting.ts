/**
 * wiki-meeting: wikis one person made on two devices apart go on as one (`joinAtMeeting`), run by the daemon through its face's hive door.
 *
 * A MEETING RUNS AT EACH MOVE of the face's catalog, its book or its locks, one at a time; moves heard while one runs ask for one
 * more. A device hears those three in any order, and each run reads all of them, so the last move finds what the earlier ones owed.
 *
 * THE LOCKS SAY WHO READS A WIKI. A share's file stays on the device that wrote it, and a seat on a lock reaches every device of the
 * face. A wiki counts as shared while any lock on a layer of it seats somebody outside the face's own circle.
 *
 * THE SEALED STORE STAYS BEHIND THE DOOR (`hive-port`): the daemon names which layer feeds which, and no record crosses to it.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import type { DocHandle } from "@lararium/mesh/automerge-repo";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { wikiLayers } from "@lararium/mesh/layer-address";
import { joinAtMeeting } from "@lararium/tw5";
import type { FaceBook } from "./face-book.js";
import type { FaceHome } from "./face-home.js";
import { bareId } from "./bare-id.js";
import type { HiveDoor } from "./hive-port.js";

/** What a meeting asks of its face's hive. */
export type MeetingDoor = Pick<HiveDoor, "id" | "seats" | "locks" | "holds" | "feeds" | "unfeeds" | "onSeatsMoved">;

export interface WikiMeetingPorts {
  readonly catalog: DocHandle<LarDoc>;
  readonly book: FaceBook;
  readonly home: Pick<FaceHome, "begins" | "stand">;
  readonly door: MeetingDoor;
  /** The circle this face's devices sit in. */
  readonly circle: string;
  /** A fresh copy of the face's private name; each call spends one. */
  readonly privateName: () => Uint8Array;
  readonly fault: (error: unknown) => void;
}

const KINDS = ["canon", "working", "personal"] as const;

/** Whether anybody outside `circle` sits on a lock of one of these documents. A document nobody here holds yet seats nobody. */
export async function readByOthers(door: Pick<MeetingDoor, "id" | "seats" | "locks" | "holds">, circle: string, urls: readonly string[]): Promise<boolean> {
  const own = bareId(circle), devices = await door.seats(own).catch(() => new Map<string, unknown>());
  for (const url of urls) {
    const at = documentIdOfUrl(url)!;
    if (!await door.holds(at)) continue;
    for (const lock of await door.locks(at)) for (const who of (await door.seats(lock)).keys()) if (who !== own && who !== door.id && !devices.has(who)) return true;
  }
  return false;
}

/** Stand the meeting over one lit face; answers the act that runs it now and the one that stops it. */
export async function standWikiMeeting({ catalog, book, home, door, circle, privateName, fault }: WikiMeetingPorts): Promise<{ tend(): Promise<void>; stop(): void }> {
  const address = (id: string, kind: (typeof KINDS)[number]): string => wikiLayers(privateName(), id)[kind];
  let stopped = false, running: Promise<void> | null = null, owed = false;
  const tend = (): Promise<void> => {
    owed = true;
    return running ??= (async () => {
      try { while (owed && !stopped) { owed = false; await book.meeting((held) => joinAtMeeting(ports, held)); } } finally { running = null; }
    })();
  };
  const moved = (): void => { if (!stopped) void tend().catch(fault); };
  const ports = {
    catalog, address, stop: (out: string) => { void door.unfeeds(out).catch(fault); },
    feed: async (out: string, on: string) => {
      const to = documentIdOfUrl(on)!;
      await home.begins(to); await door.feeds(out, on);
      if (!await door.holds(to)) await home.stand(to, emptyLarDoc());
    },
    shared: (id: string) => readByOthers(door, circle, KINDS.map((kind) => address(id, kind))),
  };
  catalog.on("change", moved);
  const leaveSeats = door.onSeatsMoved(moved), leaveBook = await book.watch(moved);
  return { tend, stop: () => { stopped = true; catalog.off("change", moved); leaveSeats(); leaveBook(); } };
}
