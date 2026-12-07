import { describe, expect, test } from "vitest";
import { GENERATED, isGenerated } from "../src/generated-paths.js";

describe("the paths the build writes", () => {
  test("genesis, the plugin packs and the mesh memes read build-written; source reads not", () => {
    expect(GENERATED.length).toBeGreaterThan(0);
    for (const p of ["genesis/cas/abc", "genesis/unbaked.json", "packages/lararium-tw5/plugins/lares-lararium.json", "bags/lararium/ha.ka.ba/lararium/mesh/x.mem"]) expect(isGenerated(p), p).toBe(true);
    for (const p of ["packages/lares-cli/src/x.ts", "tools/forge-reap.mjs"]) expect(isGenerated(p), p).toBe(false);
  });
});
