/**
 * working-layer-records-off-disk — a verb's verdict entries wait in the answer store, so the working layer's disk mirror
 * never meets one.
 *
 * Placement decides residency: a verdict entry waits in the realm's answer store (`answer-home`, memory alone), which no
 * mirror names. The working layer holds only what its own writers put there, so a mounted
 * mirror projects the ordinary title and nothing else.
 */
import { vendoredCore } from "../../lararium-tw5/tests/test-wiki.js";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { answerStore } from "@lararium/mesh/answer-home";
import { concludeVerb, verdictEntryOf } from "@lararium/mesh/verb-tiddler";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { LarDiskProjector } from "./view-projector.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { makeWardAlertReactor } from "../../lararium-tw5/src/worker-data-verbs.js";
import type { VerbContext } from "../../lararium-tw5/src/verb-dispatcher.js";
import { TW5Engine } from "../../lararium-tw5/src/tw5-vm.js";

const WORKING = wikiSlotUri("daemon", "working");
let engine: TW5Engine;
let diskRoot = "";

beforeAll(async () => {
  engine = new TW5Engine();
  await engine.boot(vendoredCore());
});
afterEach(() => { if (diskRoot) { rmSync(diskRoot, { recursive: true, force: true }); diskRoot = ""; } });

const filesUnder = (dir: string): string[] => readdirSync(dir, { recursive: true, encoding: "utf8" });

describe("verdict entries never reach the working layer's disk mirror", () => {
  test("a verdict entry waits in the answer store and projects no file; an ordinary title projects", async () => {
    const working = new MemoryTiddlerStore(WORKING);
    const composite = new CompositeStore();
    composite.addLayer({ bagId: WORKING, store: working, writable: true, defaultWritable: true });
    const control = answerStore();
    const origin = { kind: "operator-import", sessionId: "records-off-disk" } as const;
    await control.put(verdictEntryOf(concludeVerb({ requestId: "r1", verb: "load", status: "done", cause: "c", batchMode: "best-effort" })), origin);
    await makeWardAlertReactor(composite, () => {}, async (said) => said)({ bagId: "mirror", uri: "lar:///ward/x", reason: "refused" }, {} as VerbContext);
    await composite.put({ tiddler: { title: "lar:///ha.ka.ba/t/daemon/ordinary", text: "an ordinary note" } }, origin);

    const answerTitles = await control.listVisible();
    const bookkeeping = answerTitles.filter((t) => t.includes("/outcomes/"));
    expect(bookkeeping.length, "the verdict entry did not land in the answer store").toBe(1);
    const titles = await working.listVisible();
    expect(titles, "a verdict entry reached the working layer").toEqual(["lar:///ha.ka.ba/t/daemon/ordinary"]);

    diskRoot = mkdtempSync(join(tmpdir(), "lar-records-off-disk-"));
    const tw = engine.$tw;
    for (const title of titles) {
      const rec = (await working.get(title)) as LarTiddlerRecord;
      tw.wiki.addTiddler(new tw.Tiddler({ ...(rec.tiddler as Record<string, string>), "rig-bag": WORKING }));
    }
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: WORKING, mirrorRoot: diskRoot }],
      carrierFileFn: async (uri) => ({ ext: ".mem", body: `body of ${uri}\n`, defaultRelPath: `${uri.slice("lar:///".length)}.mem` }),
    });
    const stop = projector.start(engine);
    await projector.idle();
    await stop();
    const files = filesUnder(diskRoot).filter((f) => f.endsWith(".mem"));
    expect(files, "a bookkeeping record reached the mirror").toEqual(["ha.ka.ba/t/daemon/ordinary.mem"]);
    expect(existsSync(join(diskRoot, "ha.ka.ba/t/daemon/ordinary.mem"))).toBe(true);
    for (const title of titles) tw.wiki.deleteTiddler(title);
  });
});
