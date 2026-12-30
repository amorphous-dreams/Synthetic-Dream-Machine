/**
 * help-from-seed — THE HELP A NEWCOMER READS BEFORE A HOUSE STANDS. Every copy of lares ships the seed a founding opens: the wiki
 * engine, the house's plugins and its canon. Where no house answers, this opens a bare wiki out of that seed, lays the acts' own
 * pages in it, and renders the same span through the same templates. It keeps no second text, writes nothing and founds nothing.
 *
 * THE SEED MAY TRAIL THE CODE, since its pages date from the last release, so each answer names the canon it read.
 */
import { bootSetPluginCids } from "@lararium/mesh/cas";
import { FLOOR_MANIFEST_BLOB_ID, resolveFloor } from "@lararium/mesh/floor-manifest";
import { GENESIS_SEED_FORMAT, type GenesisSeed } from "@lararium/mesh/genesis-doc";
import { repoRoot } from "@lararium/mesh/node";
import { TW5Engine, casBlobPreloads } from "@lararium/tw5";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Rendered } from "./command-help.js";

let wiki: Promise<{ readonly engine: TW5Engine; readonly canon: string } | null> | null = null;

async function openSeed(): Promise<{ readonly engine: TW5Engine; readonly canon: string } | null> {
  // The tree this code runs from carries the seed; no house root stands yet to name another.
  const at = join(repoRoot, "genesis"), cas = join(at, "cas");
  if (!existsSync(join(at, "seed.json"))) return null;
  const seed = JSON.parse(readFileSync(join(at, "seed.json"), "utf8")) as GenesisSeed;
  if (seed.format !== GENESIS_SEED_FORMAT) return null;
  const blobs = Object.values(seed.blobs), core = blobs.find((b) => b.id === "tiddlywikicore"), canon = blobs.find((b) => b.id === FLOOR_MANIFEST_BLOB_ID)?.sha256;
  if (!core || !canon) return null;
  const bytes = (cid: string): Uint8Array | null => (existsSync(join(cas, cid)) ? new Uint8Array(readFileSync(join(cas, cid))) : null);
  const engineBytes = bytes(core.sha256);
  if (engineBytes === null) return null;
  // A seed holds every act's pages whole and leaves the rest of canon to travel later, so the pages it lacks stay out.
  const floor = await resolveFloor(canon, async (cid) => bytes(cid), { partial: true });
  if ("refusal" in floor) return null;
  const engine = new TW5Engine();
  await engine.boot({ bytes: engineBytes, sha256: core.sha256 }, bootSetPluginCids(seed.blobs).flatMap((cid) => { const blob = bytes(cid); return blob === null ? [] : casBlobPreloads(blob, cid); }));
  for (const records of Object.values(floor.entries)) for (const record of Object.values(records)) engine.setTiddler(record.tiddler as never);
  return { engine, canon };
}

/** Render one span from the shipped seed, its canon named beneath; null where this copy ships no seed that opens. */
export async function renderFromSeed(span: string): Promise<Rendered | null> {
  const opened = await (wiki ??= openSeed());
  if (opened === null) return null;
  const text = opened.engine.wiki.renderText("text/plain", "text/vnd.tiddlywiki", span).replace(/\s+$/, "");
  return { ok: true, text: text === "" ? "" : `${text}\n\nNo house answers here, so these words come from the pages this copy of lares ships with (canon ${opened.canon.slice(0, 12)}).` };
}
