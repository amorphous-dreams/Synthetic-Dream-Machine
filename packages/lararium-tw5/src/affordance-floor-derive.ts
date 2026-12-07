/**
 * affordance-floor-derive — kindle an engine from the genesis seed's own fire and derive the affordance floor, once per key.
 *
 * THE SAME FIRE EVERY VESSEL KINDLES ON: the seed (`genesis/seed.json`) names the TW5 core and both skins by CID, and each blob
 * reads off `genesis/cas/<cid>` only once its sha256 matches. Canon comes from where it rests: the checkout's `bags/` where a
 * checkout stands (its texts laid through the engine's own deserializer), else the lares bag's floor doc, by the CID the seed
 * names (`floor-lares`, its records set as the doc holds them), as in a vessel's image.
 *
 * Run with no argument, it writes the floor at its keyed path (`floorCachePath`) where none stands and prints that path.
 * `affordance-pack.ts` and the MCP seat run it on a miss.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { automergeLoad } from "@lararium/mesh/automerge";
import { ownEntry, plainEntries, type StoredTiddlers } from "@lararium/mesh/stored-value";
import { TW5Engine } from "./tw5-vm.js";
import { canonTexts, canonicalJson, deriveAffordanceFloor, ingestTexts } from "./affordance-derive.js";
import { floorCachePath, floorPlaces } from "./affordance-pack.js";

const CORE = "tiddlywikicore";
const SKINS = ["lar:///ha.ka.ba/lararium/plugins/lares/memetic-wikitext", "lar:///ha.ka.ba/lararium/plugins/lares/lararium"] as const;
const LARES_FLOOR = "floor-lares";

/** A bag floor's document: its records, read through the read door (`plainEntries`). */
interface FloorDoc { readonly tiddlers?: StoredTiddlers }

/** One blob the seed names, read off the CAS and held to its CID. */
function blobOf(genesis: string, seed: { blobs: Record<string, { sha256: string }> }, id: string): { bytes: Uint8Array; sha256: string } {
  const sha256 = ownEntry(seed.blobs, id)?.sha256;
  if (sha256 === undefined) throw new Error(`affordance-floor: the genesis seed names no ${id}`);
  const bytes = new Uint8Array(readFileSync(path.join(genesis, "cas", sha256)));
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw new Error(`affordance-floor: genesis/cas/${sha256} holds other bytes than its CID`);
  return { bytes, sha256 };
}

/** Kindle the engine on the seed's fire, lay canon where it rests, and derive. */
export async function deriveFloor(places: ReturnType<typeof floorPlaces> = floorPlaces()): Promise<string> {
  const seed = JSON.parse(readFileSync(path.join(places.genesis, "seed.json"), "utf8")) as { blobs: Record<string, { sha256: string }> };
  const engine = new TW5Engine();
  const skins = SKINS.map((id) => JSON.parse(new TextDecoder().decode(blobOf(places.genesis, seed, id).bytes)) as Record<string, unknown>);
  await engine.boot(blobOf(places.genesis, seed, CORE), skins);
  let bccs = new Map<string, string | null>();
  if (existsSync(places.bags)) bccs = ingestTexts(engine, canonTexts(places.bags));
  else {
    const doc = automergeLoad<FloorDoc>(blobOf(places.genesis, seed, LARES_FLOOR).bytes);
    for (const [, record] of plainEntries(doc.tiddlers)) engine.setTiddler(record.tiddler as Record<string, string | string[]>);
  }
  return canonicalJson(deriveAffordanceFloor(engine, bccs));
}

async function main(): Promise<number> {
  const at = floorCachePath();
  if (!existsSync(at)) {
    const bytes = await deriveFloor();
    mkdirSync(path.dirname(at), { recursive: true });
    const tmp = `${at}.${process.pid}.tmp`;
    writeFileSync(tmp, bytes, "utf8");
    renameSync(tmp, at);
  }
  process.stdout.write(`${at}\n`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code), (err) => { console.error("affordance-floor:", err instanceof Error ? err.message : err); process.exit(1); });
}
