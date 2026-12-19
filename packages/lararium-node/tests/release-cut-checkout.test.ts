import { heldEntries, heldRef } from "../src/held-git.js";
import { afterEach, describe, expect, test, vi } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

let files: string[] = [];
vi.mock("@lararium/tw5", async (original) => ({ ...await original<typeof import("@lararium/tw5")>(), carrierFiles: () => [...files] }));
import { frameCarrier } from "@lararium/memetic-frame";
import { cutGenesisFloor } from "../src/genesis-floor.js";
import { cutCheckoutFloor, readCheckoutFloorMember } from "../src/checkout-floor.js";
import { runFloorCutOver } from "../src/commands/floor-cut.js";
import { readVerifiedCasBlobFromFs, writeCasEntriesFs } from "../src/node-cas.js";
import { floorCutMembers } from "@lararium/mesh/floor-manifest";
import { resolveFloorWhole } from "@lararium/mesh/floor-offering";
import { PLUGIN, releaseFloor } from "../../lararium-mesh/tests/release-floor-fixture.js";

/** A fixture carrier framed by the house's own frame hand (`frameCarrier`), never canon bytes read off the checkout. */
const carrierOf = (uri: string, body: string): string => frameCarrier({ head: { uri }, body: ["```toml meta", `title = "${uri}"`, 'type  = "text/memetic-wikitext+tiddlywiki"', "```", "", "<<~ ahu slot=`#/head`>>", "", body, "", "<<~/ahu>>"].join("\n") });
const carrier = carrierOf("lar:///ha.ka.ba/lares/ref/RFC-2119", "A reference meme.");
const dirs: string[] = [];
afterEach(() => { files = []; for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "release-checkout-")); dirs.push(root);
  const repoRoot = join(root, "checkout"), casDir = join(root, "release-cas");
  const path = "bags/lares/ha.ka.ba/lares/ref/RFC-2119.mem";
  mkdirSync(dirname(join(repoRoot, path)), { recursive: true });
  writeFileSync(join(repoRoot, path), carrier); files = [path];
  const prior = releaseFloor("prior");
  writeCasEntriesFs([...prior.cas].map(([cid, bytes]) => ({ cid, bytes })), casDir);
  const code = { engine: prior.manifest.engine, plugins: prior.manifest.plugins };
  const realmRoot = join(root, "realms", "library");
  const opts = { repoRoot, casDir, realmRoot, out: join(root, "release.json"), prior: async () => prior.manifestCid, genesisEngine: () => code.engine };
  return { root, repoRoot, casDir, realmRoot, path, code, opts };
}

describe("release cut shares the build and boot envelope", () => {
  test("build, boot and steward release cut produce identical manifests and all members", async () => {
    const f = fixture();
    const baked = cutGenesisFloor({ repoRoot: f.repoRoot, ...f.code });
    const floorDir = join(f.root, "house/cache/floor");
    const boot = cutCheckoutFloor({ repoRoot: f.repoRoot, floorDir, ...f.code });
    const release = await runFloorCutOver(f.opts);
    expect(release.manifestCid).toBe(baked.manifestCid);
    expect(release.manifestCid).toBe(boot.manifestCid);
    expect(new Uint8Array(readFileSync(f.opts.out))).toEqual(baked.manifestBytes);
    const members = floorCutMembers(baked);
    for (const member of [...members.mount, ...members.envelopes]) {
      expect(readVerifiedCasBlobFromFs(member.cid, f.casDir)).toEqual(member.bytes);
      expect(heldEntries(f.realmRoot, heldRef("staging", release.manifestCid)).has(member.cid)).toBe(true);
      expect(readCheckoutFloorMember(floorDir, member.cid)).toEqual(member.bytes);
    }
    expect(await resolveFloorWhole(release.manifestCid, async (cid) => readVerifiedCasBlobFromFs(cid, f.casDir), { required: [PLUGIN] })).toHaveProperty("offering");
    expect(release).toMatchObject({ cut: ["lararium", "lares"], moved: ["lararium", "lares"] });
  });

  test("a changed authored field moves its envelope; changing only engine leaves record members identical", async () => {
    const f = fixture();
    const before = cutGenesisFloor({ repoRoot: f.repoRoot, ...f.code });
    writeFileSync(join(f.repoRoot, f.path), carrier.replace("A reference meme.", "A changed reference meme."));
    const changed = cutGenesisFloor({ repoRoot: f.repoRoot, ...f.code });
    expect(changed.manifestCid).not.toBe(before.manifestCid);
    expect(changed.bags.lares!.envelopes.map((b) => b.cid)).not.toEqual(before.bags.lares!.envelopes.map((b) => b.cid));
    const recoded = cutGenesisFloor({ repoRoot: f.repoRoot, ...f.code, engine: "other-engine" });
    expect(recoded.manifestCid).not.toBe(changed.manifestCid);
    expect(floorCutMembers(recoded).envelopes).toEqual(floorCutMembers(changed).envelopes);
    expect((await runFloorCutOver(f.opts)).manifestCid).toBe(changed.manifestCid);
  });

  test("a torn checkout refuses before writing the output; an unavailable or foreign-engine prior refuses by name", async () => {
    const f = fixture();
    await expect(runFloorCutOver({ ...f.opts, prior: async () => "0".repeat(64) })).rejects.toMatchObject({ refusal: "floor-cut-refused" });
    await expect(runFloorCutOver({ ...f.opts, genesisEngine: () => "foreign-engine" })).rejects.toMatchObject({ refusal: "floor-engine-unoffered" });
    writeFileSync(join(f.repoRoot, f.path), carrier.replace("<<^ code=`&#x0004;`", "<<^ code=`&#x0003;`"));
    await expect(runFloorCutOver(f.opts)).rejects.toMatchObject({ refusal: "floor-cut-refused" });
    expect(existsSync(f.opts.out)).toBe(false);
  });
});
