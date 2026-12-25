import { expect, test } from "vitest";
import { getAllChanges } from "@automerge/automerge";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { MemoryTiddlerStore } from "@lararium/tw5";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { SECRET_HOME_ID } from "@lararium/mesh/secret-home";
import { DaemonEventStore } from "../src/daemon-event-store.js";

test("cap events land and replay through the explicitly held secret store", async () => {
  const secretStore = new MemoryTiddlerStore();
  const store = new DaemonEventStore({ secretStore, secretRest: { assertSealed: async () => true }, face: "face-a" });
  await store.put({ hash: "event-a", variant: "DELEGATED", bytes: new Uint8Array([1, 2, 3]) });
  expect((await secretStore.listVisible())).toHaveLength(1);
  expect((await store.list()).map((r) => [...r.bytes])).toEqual([[1, 2, 3]]);
});

test("cap event custody refuses by name when no secret store stands", async () => {
  const store = new DaemonEventStore({ face: "face-a" } as never);
  await expect(store.put({ hash: "event-a", variant: "DELEGATED", bytes: new Uint8Array([1]) }))
    .rejects.toThrow("secret-home-unavailable");
  await expect(store.list()).rejects.toThrow("secret-home-unavailable");
  const unproved = new DaemonEventStore({ secretStore: new MemoryTiddlerStore(), face: "face-a" });
  await expect(unproved.put({ hash: "event-a", variant: "DELEGATED", bytes: new Uint8Array([1]) }))
    .rejects.toThrow("secret-home-unavailable");
  const unsafeStore = new MemoryTiddlerStore();
  const refused = new DaemonEventStore({ secretStore: unsafeStore, secretRest: { assertSealed: async () => false }, face: "face-a" });
  await expect(refused.list()).rejects.toThrow("secret-home-unavailable");
  await expect(refused.put({ hash: "event-a", variant: "DELEGATED", bytes: new Uint8Array([1]) }))
    .rejects.toThrow("secret-home-unavailable");
  expect(await unsafeStore.listVisible()).toEqual([]);
});

test("RED: the events one keyhive operation fires land in the secret home as one change, each once", async () => {
  const handle = makeIslandRepo({ syncPort: new MessageChannel().port1 }).create<LarDoc>(emptyLarDoc());
  const store = new DaemonEventStore({ secretStore: new AutomergeDocStore(handle, SECRET_HOME_ID), secretRest: { assertSealed: async () => true }, face: "face-a" });
  const changes = (): number => getAllChanges(handle.doc()!).length;
  const event = (n: number) => ({ hash: `event-${n}`, variant: "DELEGATED", bytes: new Uint8Array([n]) });
  const before = changes();
  // The provider's handler fires once per event inside one operation, and awaits none of them.
  await Promise.all(Array.from({ length: 40 }, (_, n) => store.put(event(n))));
  expect(changes() - before).toBe(1);
  expect((await store.list()).map((r) => r.bytes[0])).toEqual(Array.from({ length: 40 }, (_, n) => n));
  // A later operation that fires events already at rest beside new ones writes the new ones alone, again in one change.
  await Promise.all([store.put(event(3)), store.put(event(40)), store.put(event(40)), store.put(event(41))]);
  expect(changes() - before).toBe(2);
  expect(await store.list()).toHaveLength(42);
  await Promise.all([store.put(event(1)), store.put(event(41))]);
  expect(changes() - before, "events at rest write nothing").toBe(2);
});
