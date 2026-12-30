/**
 * ONE FILE, ONE PAGE: a file of several pages changes nothing by standing in a folder, whatever the bag holds. It waits by name, and a
 * person's own import carries it across. A lone page answers by the title its file states.
 */

import { houseSkins, vendoredCore } from "../../lararium-tw5/tests/test-wiki.js";
import { describe, test, expect, beforeAll } from "vitest";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { VerbContext } from "@lararium/tw5";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import type { CapabilityAccess, CapabilityVerifyResult } from "@lararium/mesh/capability";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { VerbTable } from "../../lararium-tw5/src/verb-dispatcher.js";
import { registerActionReactors, makeTw5Deserializer } from "../../lararium-tw5/src/action-handler.js";
import { kahuHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";
import { TW5Engine } from "../../lararium-tw5/src/tw5-vm.js";
import { TW5_CORE_DIR, TW5_CORE_SCRIPT_FILENAME } from "../../lararium-tw5/src/generated-tw5-version.js";

/** The suite stands as a Kahu hand (a counted admission AND a sentinel membership), so its bag takes the wave seated as canon or not. */
const KAHU = await kahuHand();

const CORE = path.join(TW5_CORE_DIR, TW5_CORE_SCRIPT_FILENAME);
/**
 * The vendored TW5 core is a GITIGNORED BUILD ARTIFACT, so a fresh clone — and CI's `test` job, which runs
 * `pnpm -r test` with no build step — sees it absent. An anonymous `skipIf` there drops this suite at exit 0,
 * indistinguishable from a green run. The skip now NAMES itself and its cure in the reporter line, following
 * `lararium-node/tests/blob-sovereignty.test.ts:35-44`.
 */
const coreBlobSkip = existsSync(CORE)
  ? false
  : `TW5 core blob absent at ${CORE} — run: pnpm --filter @lararium/tw5 build:tw5-vendor`;
const URI  = "lar:///ha.ka.ba/lares/api/native/bundle";
const BAG  = "lar:///ha.ka.ba/bags/sdm";
const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

const allowCap = async (_a: CapabilityAccess, _b: string): Promise<CapabilityVerifyResult> => ({ ok: true });
function ctx(composite: CompositeStore, args: Record<string, unknown>): VerbContext {
  const invocation: Verb = {
    requestId: "req-pack-1", title: "lar:///lararium.local.vm/verbs/req-pack-1",
    action: "INGEST", args, targets: [], batchMode: "best-effort",
    status: "pending", requestedBy: "operator-test", requestedAt: "2026-07-17T00:00:00Z",
  };
  return { daemon: composite, invocation, cap: allowCap };
}
function makeComposite(): CompositeStore {
  const c = new CompositeStore();
  c.addLayer({ bagId: BAG, store: new MemoryTiddlerStore(), writable: true });
  return c;
}
function jsonArgs(members: Array<Record<string, string>>): Record<string, unknown> {
  const text = JSON.stringify(members);
  return {
    "source-uri": "file:///staged/bundle.json", "to-bag": BAG, "change-id": "chg-pack-1",
    carriers: [{ uri: URI, text, diskHash: sha(text), syncedHash: null, ext: ".json" }],
  };
}
async function runIngest(composite: CompositeStore, engine: TW5Engine, a: Record<string, unknown>) {
  const table = new VerbTable();
  registerActionReactors(table, { kahuReach: KAHU, composite, tw5: makeTw5Deserializer(engine) });
  const result = await table.get("INGEST")!(a, ctx(composite, a)) as Record<string, unknown>;
  return (result["carriers"] as Array<Record<string, unknown>>)[0]!;
}
async function liveTitle(composite: CompositeStore, title: string) {
  return (await composite.resolveAll(title)).some((e) => e.bagId === BAG && !e.record.meta?.["tombstone"]);
}

describe.skipIf(coreBlobSkip)(`a file of several pages waits by name${coreBlobSkip ? ` [SKIPPED: ${coreBlobSkip}]` : ""}`, () => {
  let engine: TW5Engine;
  beforeAll(async () => {
    engine = new TW5Engine();
    await engine.boot(vendoredCore(), houseSkins());
  });

  test("an older bundle from another machine changes no standing page, brings none in, and deletes none", async () => {
    const composite = makeComposite();
    const store = composite.writableStoreForBag(BAG)!;
    for (const [title, text] of [["Alpha", "newer words"], ["Beta", "kept"]]) await store.put({ tiddler: { title: title!, text: text! }, meta: {} } as never, {} as never);
    const answer = await runIngest(composite, engine, jsonArgs([{ title: "Alpha", text: "older words" }, { title: "Gamma", text: "a page this house let go" }]));
    expect(answer).toMatchObject({ decision: "refuse" });
    expect(String(answer["warnings"])).toContain("holds 2 pages: import it");
    expect((await store.get("Alpha"))?.tiddler["text"]).toBe("newer words");
    expect((await store.get("Beta"))?.tiddler["text"]).toBe("kept");
    expect(await liveTitle(composite, "Gamma")).toBe(false);
  });

  test("a lone page the scan heard under another title says both, and lands nothing", async () => {
    const composite = makeComposite();
    const answer = await runIngest(composite, engine, jsonArgs([{ title: "Groceries", text: "poi" }]));
    expect(answer).toMatchObject({ decision: "refuse" });
    expect(String(answer["warnings"])).toContain("states the title Groceries");
    expect(await liveTitle(composite, "Groceries")).toBe(false);
  });
});
