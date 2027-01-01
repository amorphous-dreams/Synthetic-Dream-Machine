/** Seal refusals reach the face-wiki alert rail; absent a home wiki the answer names none. */
import { describe, expect, test } from "vitest";

import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWardAlertReactor, HOME_WIKI_TITLE } from "../src/index.js";
import type { DaemonMsg_WikiAlert } from "@lararium/mesh/island-protocol";
import type { VerbContext } from "../src/verb-dispatcher.js";

/** The face's daemon wiki's working layer: the face's home preference rests here, where only that face reads it. */
const DAEMON_WORKING = wikiSlotUri("daemon", "working");
const workingLayers = new WeakMap<CompositeStore, MemoryTiddlerStore>();

/** The daemon bag under the face wiki working layer. */
async function daemonStore(): Promise<CompositeStore> {
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
  const working = new MemoryTiddlerStore(DAEMON_WORKING);
  composite.addLayer({ bagId: DAEMON_WORKING, store: working, writable: true });
  workingLayers.set(composite, working);
  return composite;
}

/** The face writes its home preference into its daemon wiki's working layer, by name, and the record rests there alone. */
async function putHomePreference(composite: CompositeStore, slug: string): Promise<void> {
  await composite.put({ tiddler: { title: HOME_WIKI_TITLE, text: `[[${slug}]]` } }, { kind: "lares-verb", requestId: "pin" }, { bag: DAEMON_WORKING });
  expect(await workingLayers.get(composite)!.get(HOME_WIKI_TITLE), "the home preference rests in the daemon's working layer").toBeTruthy();
}


describe("seal refusals reach the face-wiki alert", () => {
  test("where a person chose no home wiki, their own daemon wiki hears it", async () => {
    const composite = await daemonStore();
    const posted: DaemonMsg_WikiAlert[] = [];
    const out = await react(composite, (m) => posted.push(m));
    expect(out.alerted).toBe("daemon");
    expect(posted.map((m) => m.wikiSlug)).toEqual(["daemon"]);
  });
  test("the home wiki receives the seal refusal on the ward rail", async () => {
    const composite = await daemonStore();
    const posted: DaemonMsg_WikiAlert[] = [];
    await putHomePreference(composite, "home");
    const out = await react(composite, (m) => posted.push(m));
    expect(out.alerted).toBe("home");
    expect(posted).toHaveLength(1);
    expect(posted[0]).toMatchObject({ wikiSlug: "home", kind: "disk-ward" });
    expect(posted[0]?.message).toMatch(/archive-seal.*does not open it/);
  });
});

/** The archive-seal refusal, as the boot frame files it. */
async function react(
  composite: CompositeStore,
  post: (m: DaemonMsg_WikiAlert) => void,
): Promise<Record<string, unknown>> {
  const reactor = makeWardAlertReactor(composite, post, async (said) => said);
  return (await reactor({
    bagId:    DAEMON_BAG_ID,
    uri:      "lar:///ha.ka.ba/identity/keyhive-archive.bin",
    reason:   "the vessel key in hand does not open it",
    wardKind: "archive-seal",
  }, {} as VerbContext)) as Record<string, unknown>;
}
