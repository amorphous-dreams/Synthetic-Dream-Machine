import { expect, test } from "vitest";
import { SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { toLarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { DaemonEventStore } from "../src/daemon-event-store.js";

test("cap events belong only to their face", async () => {
  const entries = new Map<string, any>();
  const opened: string[] = [];
  const daemon = {
    get: async (title: string) => { opened.push(title); return entries.get(title); },
    listVisible: async () => [...entries.keys()],
    put: async (record: any) => { entries.set(record.tiddler.title, record); },
  } as never;
  const secretRest = { assertSealed: async () => true };
  const a = new DaemonEventStore({ secretStore: daemon, secretRest, face: "group-a" });
  const b = new DaemonEventStore({ secretStore: daemon, secretRest, face: "group-b" });
  await a.put({ hash: "same", variant: "DELEGATED", bytes: new Uint8Array([1]) });
  await b.put({ hash: "same", variant: "DELEGATED", bytes: new Uint8Array([2]) });
  const title = `${SECRET_HOME_ID}/cap/unscoped`;
  entries.set(title, toLarTiddlerRecord({ title, hash: "unscoped", variant: "DELEGATED", text: "Aw==" }, { authority: "test" }));
  opened.length = 0;
  expect((await a.list()).map(r => [...r.bytes])).toEqual([[1]]);
  // ANOTHER FACE'S EVENTS STAY UNOPENED: the listing opens its own event and the one title that names no face.
  expect(opened).toHaveLength(2);
  expect((await b.list()).map(r => [...r.bytes])).toEqual([[2]]);
});
