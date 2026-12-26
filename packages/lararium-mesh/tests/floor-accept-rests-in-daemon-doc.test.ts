/**
 * floor-accept-rests-in-daemon-doc — the place's floor accept rests in its OWN daemon document, beside the floor's registry
 * (residency-tiers#/floor-accept): it titles under `<daemon bag>/floor/accept/`, a record written there survives the
 * document's reload and the mount reads it back (one title per Nexus, rewritten in place), the registry files no document
 * off it, and the daemon wiki's composite answers it under the daemon bag. A faceless place needs no secret home to accept.
 */
import * as A from "@automerge/automerge";
import { describe, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { FLOOR_PIN_KIND } from "../src/wire-names.js";
import { FLOOR_ACCEPT_PREFIX, FLOOR_FOLLOWED_PREFIX, floorCidToMount, floorPinTitle, writeFloorPin, writeFloorFollowed } from "../src/floor-pin.js";
import { DAEMON_BAG_ID, SECRET_HOME_ID } from "../src/lar-uris.js";
import { FLOOR_REGISTRY_ROOT, deviceDaemonDocs } from "../src/device-daemon-docs.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const NEXUS = "a".repeat(64);
const accept = (release: string, manifest: string) => ({ kind: FLOOR_PIN_KIND, nexus: NEXUS, release, manifest, took: [] as string[] });

describe("the floor accept rests in the place's daemon document", () => {
  test("RED: the accept and the follow record title beside the floor's registry, never under the secret home", () => {
    expect(FLOOR_ACCEPT_PREFIX.startsWith(FLOOR_REGISTRY_ROOT)).toBe(true);
    expect(FLOOR_FOLLOWED_PREFIX.startsWith(FLOOR_REGISTRY_ROOT)).toBe(true);
    expect(FLOOR_ACCEPT_PREFIX.startsWith(`${DAEMON_BAG_ID}/`)).toBe(true);
    expect(FLOOR_ACCEPT_PREFIX.startsWith(`${SECRET_HOME_ID}/`)).toBe(false);
  });

  test("RED: an accept written into the daemon document survives a reload and the mount reads it; a second accept rewrites the one record", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const daemon = await repo.create<LarDoc>(emptyLarDoc());
    daemon.change((d) => { writeFloorPin(d, accept("1".repeat(64), "2".repeat(64))); });
    daemon.change((d) => { writeFloorPin(d, accept("3".repeat(64), "4".repeat(64))); });
    const reloaded = A.load<LarDoc>(A.save(daemon.doc()!));
    expect(Object.keys(reloaded.tiddlers).filter((t) => t.startsWith(FLOOR_ACCEPT_PREFIX))).toEqual([floorPinTitle(NEXUS)]);
    expect(floorCidToMount({ daemonDoc: reloaded, pick: { nexus: NEXUS }, genesis: "0".repeat(64) })).toEqual({ cid: "4".repeat(64), source: "accept" });
    await repo.shutdown();
  });

  test("CONTROL: the floor's registry files no document off an accept or a follow record (each names no document id)", () => {
    const doc = emptyLarDoc();
    writeFloorPin(doc, accept("1".repeat(64), "2".repeat(64)));
    writeFloorFollowed(doc, NEXUS, "5".repeat(64), "staged");
    const docs = deviceDaemonDocs();
    expect(docs.readFloor(doc)).toBe(false);
    expect(docs.ids()).toEqual([]);
  });
});
