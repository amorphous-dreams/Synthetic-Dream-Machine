import { expect, test } from "vitest";
import { SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { toLarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { DaemonEventStore } from "../src/daemon-event-store.js";

test("cap events belong only to their face", async () => {
  const entries = new Map<string, any>();
  const daemon = {
    get: async (title: string) => entries.get(title),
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
  expect((await a.list()).map(r => [...r.bytes])).toEqual([[1]]);
  expect((await b.list()).map(r => [...r.bytes])).toEqual([[2]]);
});
