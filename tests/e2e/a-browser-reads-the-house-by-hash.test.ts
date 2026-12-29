/**
 * A BROWSER READS A BODY FROM A REAL HOUSE BY ITS HASH. One staged hearth stands over its own floor, and the browser's own shore
 * (`browserCidShore`) asks its `/cas` door over HTTP, as a tab does for a body its store lacks. The painting in a tab stands in
 * lararium-web/tests/e2e/pictures.e2e.test.ts, over a stand-in for this door.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { browserCidShore } from "../../packages/lararium-browser/src/browser-cid-shore.js";
import { openStaged, type LarInstance } from "../harness/instance.js";

let house: LarInstance;
beforeAll(async () => { house = await openStaged({ tag: "browser-reads-cas" }); });
afterAll(async () => { await house?.stop(); });

test("a body the released floor names reaches the browser whole, lands once under its hash, and an unknown hash answers nothing", async () => {
  const origin = `http://127.0.0.1:${house.port}`, shelf = join(house.root, "genesis", "cas"), landed = new Map<string, Uint8Array>();
  const read = browserCidShore({ origin, readLocal: async (cid) => landed.get(cid) ?? null, land: async (cid, bytes) => { landed.set(cid, bytes); } });
  // The door serves only what a public record names, so the floor's own bodies stand in for a page's.
  let named = "";
  for (const cid of readdirSync(shelf)) if ((await fetch(`${origin}/cas/${cid}`)).status === 200) { named = cid; break; }
  expect(named, "the house serves a body of its released floor").toMatch(/^[0-9a-f]{64}$/);
  const came = await read(named);
  expect(createHash("sha256").update(came!).digest("hex")).toBe(named);
  expect(Buffer.from(came!).equals(readFileSync(join(shelf, named)))).toBe(true);
  expect([...landed.keys()]).toEqual([named]);
  const nobody = "0".repeat(64);
  expect(await read(nobody)).toBeNull();
  expect([...landed.keys()]).toEqual([named]);
});
