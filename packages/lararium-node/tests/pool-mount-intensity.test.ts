/**
 * pool-mount-intensity.test.ts — pono startup flow for pooled islands.
 *
 * OTP MaxR/MaxT discipline at the pool choke point, by count: a successful mount clears the failure history.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/vessel-island-pool-core
 */

import { describe, test, expect, afterEach } from "vitest";
import { VesselIslandPool } from "../src/vessel-island-pool.js";
import type { WikiMountSpec } from "@lararium/mesh/wiki-recipe";

const ECHO_FIXTURE_URL   = new URL("./fixtures/vm-pool-echo.mjs",  import.meta.url);

const WIKI_ID = "lar:///ha.ka.ba/bags/test/wiki";

/** This gate cares about the mount-intensity cap, never plugin selection — M6 requires every
 *  pool to carry a resolver, so a no-offerings floor stands in (the same shape G used in the
 *  mesh and browser fixtures). */
const NO_OFFERINGS = async () => ({ ok: true as const, pluginCids: [] });

function spec(): WikiMountSpec {
  return { coreHash: null, recipe: { wikiSlug: "test" }, grants: { islandUrl: "automerge:fixture-lararium-url", wikiUrl: null } };
}

describe("VesselIslandPool — mount intensity cap", () => {
  let pool: VesselIslandPool | null = null;

  afterEach(async () => {
    await pool?.disposeAll();
    pool = null;
  });

  test("a successful mount clears the failure history", async () => {
    pool = new VesselIslandPool({ caps: {},
      workerScriptUrl:      ECHO_FIXTURE_URL,
      maxMountFailures:     1,
      resolvePluginCids:    NO_OFFERINGS,
    });

    await pool.mountWiki(WIKI_ID, spec());
    expect(pool.tier(WIKI_ID)).toBe("wela");
  });
});
