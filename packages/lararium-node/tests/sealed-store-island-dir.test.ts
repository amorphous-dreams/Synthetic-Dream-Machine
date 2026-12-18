/**
 * sealed-store-island-dir — the daemon island's rest grant names where its holder rests, apart from every document.
 *
 * Custody follows the keys: the vessel keeps the documents, and the island keeps its keys and what they seal. A node
 * vessel grants its daemon island its own storage root (`manifest.rest`), and the holder's `sealed/`, `cad/` and `replica/cas/`
 * stand beneath it, named in one place (`islandRestTiers`). `sealed/` and `cad/` answer the island alone; `replica/cas/` stays
 * the one cleartext tier (the replica-fated cache), where a body the vessel staged reads back to the island.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store
 */
import { describe, expect, test } from "vitest";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { islandRestDirOf, islandRestTiers, nodeSealedStoreShore } from "../src/sealed-store-island.js";
import { writeCasEntriesFs } from "../src/node-cas.js";

describe("the island's rest grant", () => {
  test("a grant on disk names its directory", () => {
    expect(islandRestDirOf({ rest: { type: "nodefs", dir: "/root/vessel" } })).toBe("/root/vessel");
  });

  test("an island granted no rest on disk names none", () => {
    expect(islandRestDirOf({})).toBeNull();
    expect(islandRestDirOf({ rest: { type: "idb" } })).toBeNull();
    expect(islandRestDirOf({ rest: { type: "nodefs", dir: "" } })).toBeNull();
  });

  test("the shore rests the holder's tiers beneath the grant, and only there", async () => {
    const root = mkdtempSync(join(tmpdir(), "island-rest-grant-"));
    try {
      const shore = nodeSealedStoreShore(islandRestDirOf({ rest: { type: "nodefs", dir: root } })!);
      const cid = await shore.staged.write(new TextEncoder().encode("a staged body"));
      await shore.chunks!.put("ab", "cd", new Uint8Array([1, 2, 3]));
      expect(existsSync(join(root, "replica", "cas", cid))).toBe(true);
      expect(existsSync(join(root, "sealed", "keyhive-chunks", "ab", "cd"))).toBe(true);
      for (const name of readdirSync(root)) expect(["sealed", "cad", "replica"]).toContain(name);
      // The held set the vessel's door names: the cad tier's addresses alone, never the cleartext tier's.
      expect(await shore.held!()).toEqual([]);
      const address = `blake3:${"ab".repeat(32)}`;
      await shore.values.write(address as never, new Uint8Array([9]));
      expect(await shore.held!()).toEqual([address]);
      expect(islandRestTiers(root)).toEqual({ sealed: join(root, "sealed"), cad: join(root, "cad"), cas: join(root, "replica", "cas") });
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  test("a body the vessel stages into replica/cas/ reads back through the island's staged tier: one cleartext tier", async () => {
    const root = mkdtempSync(join(tmpdir(), "island-rest-hearth-"));
    try {
      const body = new TextEncoder().encode("rested before the grant");
      const cid = sha256HexBytesSync(body);
      writeCasEntriesFs([{ cid, bytes: body }], join(root, "replica", "cas"));
      const shore = nodeSealedStoreShore(islandRestDirOf({ rest: { type: "nodefs", dir: root } })!);
      expect(Buffer.from((await shore.staged.read(cid))!).toString()).toBe("rested before the grant");
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});
