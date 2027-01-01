/**
 * The floor holds one record index per PUBLIC house-canon bag (`houseCanonSlugs` over the checkout's tracked `bags/<slug>` dirs: the
 * system canon `lararium` always; every other holding but the Nexus's public board `crossroads`, and only where the
 * bag's own `meta.mem` declares `cap-tier = "public"`, `floorCarriesTier`), each cut from the tracked carriers alone, history-free
 * and read-only under every recipe, every record's envelope resting by its CID. A bag declared under `public` (the referee's `contract` bag) never rides the public floor. Non-carrier `.md`, `.md.meta` and `.txt` files
 * stay outside it. The bake reads the checkout it builds from (`repoRoot`), never a house root.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { carrierFiles, declaresCarrier, forgetCarrierFiles, rootMetaFields, deserializeCarrier } from "@lararium/tw5";
import { verdict } from "@lararium/memetic-frame";
import { kaheaTitles } from "@lararium/tw5/affordance-lines";
import { carrierBaseRelPath, isPrivateProjectionSlug } from "./bag-paths.js";
import { checkoutTracking } from "./checkout-carriers.js";
import {
  cutFloor,
  floorCarriesTier,
  floorDoorCids,
  FLOOR_DOOR_TAG,
  floorIndexBlobId,
  floorManifestBytes,
  floorWithDoorsAlone,
  floorWithDoorsFrom,
  readFloorIndex,
  readFloorManifest,
  FLOOR_REQUIRED_SLUGS,
  type FloorBagCut,
  type FloorBlob,
  type FloorCut,
} from "@lararium/mesh/floor-manifest";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { houseCanonSlugs } from "@lararium/mesh/kahu-canon-reach";
import { ownEntry } from "@lararium/mesh/stored-value";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { floorIndexEntryOf, openIndexedEnvelope } from "@lararium/mesh/floor-bag";
import { readBagManifest } from "./bag-declare.js";
import { genesisCasDir, readGenesisSeed } from "./genesis-artifact.js";

/** The house-canon slugs a checkout's floor keys: the tracked `bags/` dirs a bake sees, read through `houseCanonSlugs`, each kept
 *  only where its own `meta.mem` declares a tier the floor carries (a bag that declares none reads `veil` and stays off). */
export function genesisFloorSlugs(repoRoot: string): string[] {
  let held: string[] = [];
  try {
    held = readdirSync(join(repoRoot, "bags"), { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith(".") && !isPrivateProjectionSlug(e.name)).map((e) => e.name);
  } catch { /* a checkout with no bags/ keys the system canon alone (each index then empty) */ }
  return houseCanonSlugs(held).filter((slug) => FLOOR_REQUIRED_SLUGS.includes(slug) || floorCarriesTier(readBagManifest(join(repoRoot, "bags", slug), slug).tier));
}

type Items = Record<string, { tiddler: { title: string; [key: string]: unknown } }>;

/** The floor's carrier paths under the keyed bags, as the tracked walk names them (each bag's root `meta.mem` stays out). */
function floorCarrierPaths(repoRoot: string, slugs: readonly string[]): string[] {
  return carrierFiles(repoRoot, "bags").filter((path) => inFloorBags(path, slugs));
}
const inFloorBags = (path: string, slugs: readonly string[]): boolean => slugs.some((slug) => path.startsWith(`bags/${slug}/`) && path !== `bags/${slug}/meta.mem`);

/**
 * The canon pages saved under the floor's bags that git tracks nowhere: no cut reads them until somebody adds them. The census's own
 * reading of untracked files answers (`checkoutTracking`), and a checkout git cannot read throws its words.
 */
export function untrackedCanonPages(repoRoot: string): string[] {
  const read = checkoutTracking(() => null)(join(repoRoot, "bags"));
  if (read === null) return [];
  if ("why" in read) throw new Error(read.why);
  const slugs = genesisFloorSlugs(repoRoot);
  return read.untracked.map((file) => relative(repoRoot, file).split(sep).join("/")).filter((path) => {
    if (!path.endsWith(".mem") || !inFloorBags(path, slugs)) return false;
    try { return declaresCarrier(readFileSync(join(repoRoot, path), "utf8")) !== null; } catch { return false; }
  });
}

/** A file's bytes by their sha-256, native: one read hashes the whole canon. */
const digestOf = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

/** One carrier as its bytes read: the title it declares and its records, frozen, since every later cut hands them out again. */
interface CarrierReading { readonly digest: string; readonly title: string; readonly records: readonly (Record<string, unknown> & { title: string })[] }

/**
 * EACH CARRIER'S LAST READING, by its path on disk. The bytes decide a reading, so an unmoved file answers from here and a re-cut
 * parses only what moved. A refused carrier rests nothing here and refuses again, and a file that left the canon leaves here too.
 */
const READINGS = new Map<string, CarrierReading>();

/** What one read of the checkout's canon captured: the entries by bag, and the carrier paths it read with each one's byte digest. */
export interface CheckoutCanon {
  readonly slugs: string[];
  readonly bags: Record<string, Items>;
  /** Every carrier path the read took entries from, sorted. */
  readonly paths: readonly string[];
  /** Each read path's sha-256 over the bytes the entries came from. */
  readonly digests: Readonly<Record<string, string>>;
}

/**
 * THE CHECKOUT'S CANON AS ENTRIES, by public house-canon slug (`genesisFloorSlugs`): each carrier under `bags/<slug>/` read once,
 * framed and deserialized as ingest reads it, every record it declares one entry. One title rides one bag: a title two bags carry
 * refuses by name. The release bake (`cutGenesisFloor`) and the house's per-record floor (`cutCheckoutFloor`) both read here.
 *
 * `fresh` walks the tracked tree anew (the walk caches per process; a house that re-cuts on each hint asks fresh). `known` names
 * the carrier paths the last published cut read (floor-design §18 G8): a known path that still stands on disk yet
 * declares no carrier (an unframed or emptied file) refuses the read by path, so its entries never vanish silently; a known path gone
 * from disk withdraws its entries.
 */
export function readCheckoutCanon(repoRoot: string, opts: { readonly fresh?: boolean; readonly known?: readonly string[] } = {}): CheckoutCanon {
  if (opts.fresh) forgetCarrierFiles(repoRoot);
  const slugs = genesisFloorSlugs(repoRoot);
  const bags: Record<string, Items> = Object.fromEntries(slugs.map((slug) => [slug, {}]));
  const titles: Record<string, Set<string>> = Object.fromEntries(slugs.map((slug) => [slug, new Set<string>()]));
  const walked = floorCarrierPaths(repoRoot, slugs);
  const declared = new Set(walked);
  for (const path of opts.known ?? []) {
    if (!declared.has(path) && existsSync(join(repoRoot, path))) {
      throw new Error(`[genesis-floor] known carrier no longer declares ${path}: frame it again or remove the file`);
    }
  }
  const paths: string[] = [];
  const digests: Record<string, string> = {};
  for (const path of walked) {
    const bag = slugs.find((slug) => path.startsWith(`bags/${slug}/`))!;
    let bytes: Uint8Array;
    try { bytes = new Uint8Array(readFileSync(join(repoRoot, path))); }
    catch (error) { throw new Error(`[genesis-floor] carrier read refused ${path}: ${String(error)}`); }
    const digest = digestOf(bytes);
    const at = join(repoRoot, path);
    const held = READINGS.get(at);
    const take = (reading: CarrierReading): void => {
      titles[bag]!.add(reading.title);
      for (const item of reading.records) { titles[bag]!.add(item.title); bags[bag]![item.title] = { tiddler: item }; }
    };
    if (held?.digest === digest) { paths.push(path); digests[path] = digest; take(held); continue; }
    const text = new TextDecoder().decode(bytes);
    if (!declaresCarrier(text)) {
      // The walk named it a carrier; bytes read now that declare none mean the file moved mid-read or lost its frame.
      if (opts.known) throw new Error(`[genesis-floor] carrier ${path} no longer declares itself as the cut reads it`);
      continue;
    }
    paths.push(path);
    digests[path] = digest;
    const declaredTitle = rootMetaFields(text).title;
    if (typeof declaredTitle !== "string" || !declaredTitle) throw new Error(`[genesis-floor] carrier title absent ${path}`);
    const relative = path.slice(`bags/${bag}/`.length).replace(/\.(?:mem|tid)$/, "");
    const pathTitle = `lar:///${relative}`;   // the path under the bag spells the uri-path, root first
    const mapped = carrierBaseRelPath(declaredTitle);
    if (declaredTitle !== pathTitle || mapped !== relative) {
      throw new Error(`[genesis-floor] carrier title/path disagreement ${path}: declared ${declaredTitle}, expected ${pathTitle}`);
    }
    // The frame decides as ingest decides (`verdict`): a torn frame refuses the cut, by path.
    const frame = verdict(text);
    if (frame.kind === "torn") throw new Error(`[genesis-floor] carrier frame torn ${path}: ${frame.faults.map((f) => String((f as { code?: string }).code ?? f)).join(", ")}`);
    let reading;
    try { reading = deserializeCarrier(text, { title: declaredTitle }); }
    catch (error) { throw new Error(`[genesis-floor] carrier deserialize refused ${path}: ${String(error)}`); }
    const fresh: CarrierReading = { digest, title: declaredTitle, records: reading.records.map((fields) => Object.freeze(fields as Record<string, unknown> & { title: string })) };
    READINGS.set(at, fresh);
    take(fresh);
  }
  const read = new Set(paths.map((path) => join(repoRoot, path)));
  for (const at of READINGS.keys()) if (at.startsWith(join(repoRoot, "bags/")) && !read.has(at)) READINGS.delete(at);
  // ONE TITLE, ONE BAG: the floor stacks its bags as peers, so a title two bags carry would read by stack order alone.
  const owner = new Map<string, string>();
  for (const slug of slugs) for (const title of titles[slug]!) {
    const other = owner.get(title);
    if (other !== undefined) throw new Error(`[genesis-floor] title ${title} rides both bags/${other} and bags/${slug}`);
    owner.set(title, slug);
  }
  return { slugs, bags, paths: paths.sort(), digests };
}

/**
 * THE ENVELOPE CID THE CHECKOUT CUT GIVES ONE RECORD (the settle door's `cid`): `title`'s entry as `readCheckoutCanon` reads it out
 * of one carrier's text, hashed through the floor's one envelope function (`floorIndexEntryOf`, "one hash, one bytes"). Null
 * where the text declares no carrier or no record under `title`; a torn frame throws, as the cut does.
 */
export function carrierRecordCid(text: string, title: string): string | null {
  const declaredTitle = declaresCarrier(text) ? rootMetaFields(text).title : null;
  if (typeof declaredTitle !== "string" || !declaredTitle) return null;
  const frame = verdict(text);
  if (frame.kind === "torn") throw new Error(`[genesis-floor] carrier frame torn: ${frame.faults.map((f) => String((f as { code?: string }).code ?? f)).join(", ")}`);
  const fields = deserializeCarrier(text, { title: declaredTitle }).records.find((r) => (r as { title?: unknown }).title === title);
  return fields ? floorIndexEntryOf({ tiddler: fields as LarTiddlerRecord["tiddler"] }).cid : null;
}

/**
 * WHETHER THE CHECKOUT STILL STANDS AS ONE READ CAPTURED IT (floor-design §18 G8): the tracked walk, taken anew, names the same
 * carrier paths and each still hashes to the bytes the entries came from. A hint can land between a read and its publication; this
 * second look catches every move the cut never saw. It promises no git transaction: a paused pull may still read stable.
 */
export function checkoutCanonStands(repoRoot: string, read: Pick<CheckoutCanon, "slugs" | "paths" | "digests">): boolean {
  forgetCarrierFiles(repoRoot);
  const now = floorCarrierPaths(repoRoot, read.slugs).sort();
  if (now.length !== read.paths.length || now.some((path, i) => path !== read.paths[i])) return false;
  return now.every((path) => {
    try { return digestOf(readFileSync(join(repoRoot, path))) === read.digests[path]; } catch { return false; }
  });
}

/** The release bake's cut: the checkout's canon through the one floor assembly (`cutFloor`), the bake's code fields stamped on. `doorsAlone` ships each door with what its card calls into itself, and leaves every other body to canon. */
export function cutGenesisFloor(opts: { repoRoot: string; engine: string; plugins: string; doorsAlone?: boolean }): FloorCut {
  const { cut, calls } = treeDoors(opts);
  return opts.doorsAlone ? floorWithDoorsAlone(cut, calls) : cut;
}

/** The tree's own doors: its whole cut, and the memes those doors' cards call into themselves by `kahea`, to any depth. A `loulou` names a page and pulls nothing. */
export interface TreeDoors { readonly cut: FloorCut; readonly calls: ReadonlySet<string> }
export function treeDoors(opts: { repoRoot: string; engine: string; plugins: string }): TreeDoors {
  const { bags } = readCheckoutCanon(opts.repoRoot), texts = new Map<string, string[]>(), rootOf = (title: string): string => title.split("#", 1)[0]!, ask: string[] = [];
  for (const items of Object.values(bags)) for (const [title, { tiddler }] of Object.entries(items)) {
    const root = rootOf(title);
    texts.set(root, [...texts.get(root) ?? [], String(tiddler["text"] ?? "")]);
    if (title === root && [tiddler["tags"]].flat().includes(FLOOR_DOOR_TAG)) ask.push(root);
  }
  const calls = new Set<string>();
  for (let root = ask.pop(); root !== undefined; root = ask.pop()) {
    for (const called of (texts.get(root) ?? []).flatMap(kaheaTitles).map(rootOf)) if (texts.has(called) && !calls.has(called)) { calls.add(called); ask.push(called); }
  }
  return { cut: cutFloor({ bags: bags as unknown as Record<string, Record<string, LarTiddlerRecord>>, engine: opts.engine, plugins: opts.plugins }), calls };
}

/** What a carry refuses: a genesis dir that stands no floor to carry, or a floor entry whose bytes fail their name. */
function uncarried(reason: string): Error {
  return new Error(`[genesis-floor] genesis-floor-uncarried: ${reason}`);
}

/** Each record the checkout's canon cuts today, by CID. */
export function checkoutCanonCids(repoRoot: string): ReadonlySet<string> {
  return new Set(Object.values(readCheckoutCanon(repoRoot).bags).flatMap((items) => Object.values(items).map((item) => floorIndexEntryOf(item as LarTiddlerRecord).cid)));
}

/** The canon that ships beside a seed: whether it still cuts a page, and where a page that moved on gets read. */
export interface CanonBeside { readonly cuts: ReadonlySet<string>; readonly bodyOf: (cid: string) => Uint8Array | null }

/**
 * THE FLOOR RIDES RELEASES. A develop bake carries the floor the standing seed names, byte for byte: each `floor-<slug>.index`
 * reads off `<genesisDir>/cas/<cid>` and must hash to the CID its manifest names, and every envelope resting there opens by its own
 * CID and matches its entry; no carrier gets read. A page the release left out stays out and its index still names it, while a door's
 * page that rests nowhere refuses (`floorDoorCids`). Only the manifest's code fields move, re-stamped with the engine and plugins
 * offering this bake packs, so the records stand as the last release cut them (`cutGenesisFloor`, the release bake). A genesis dir
 * that stands no floor refuses: a release bake cuts the first one.
 *
 * A DOOR MOVES WITH ITS CODE. `doors` holds the tree's own cut, and every card that opens a door comes from there with each meme it calls
 * into itself (`treeDoors`, `floorWithDoorsFrom`), so a verb never meets a card written for another engine.
 *
 * SEED AND CANON TOGETHER HOLD EVERY PAGE. A house with no history reads each page the seed leaves out from the `canon` beside it. Once
 * canon moves past the release, a page's older words come from nowhere there, so the seed takes that page back in; where nobody holds
 * it, the bake refuses. A page canon cuts again leaves the seed.
 */
export function carryGenesisFloor(opts: { genesisDir: string; engine: string; plugins: string; canon?: CanonBeside; doors?: TreeDoors }): FloorCut {
  const seed = readGenesisSeed(opts.genesisDir);
  const manifestEntry = seed ? ownEntry(seed.blobs, "floor-manifest") : undefined;
  if (!seed || !manifestEntry || manifestEntry.kind !== "floor") {
    throw uncarried(`${opts.genesisDir} stands no seed naming a floor-manifest entry; a release bake cuts the floor from canon (pnpm --filter @lararium/node build:genesis-release)`);
  }
  const casDir = genesisCasDir(opts.genesisDir);
  const read = (id: string, cid: string): Uint8Array => {
    let bytes: Uint8Array;
    try { bytes = new Uint8Array(readFileSync(join(casDir, cid))); }
    catch { throw uncarried(`${id} names ${cid} and ${casDir} holds no such member`); }
    if (sha256HexBytesSync(bytes) !== cid) throw uncarried(`${id} bytes at ${join(casDir, cid)} fail their CID`);
    return bytes;
  };
  const standing = readFloorManifest(read("floor-manifest", manifestEntry.sha256));
  if ("refusal" in standing) throw uncarried(`floor-manifest reads unread (${standing.refusal}: ${standing.reason})`);
  const bags: Record<string, FloorBagCut> = {};
  for (const [slug, cid] of Object.entries(standing.manifest.records)) {
    const id = floorIndexBlobId(slug);
    if (ownEntry(seed.blobs, id)?.sha256 !== cid) throw uncarried(`floor-manifest names ${id} ${cid} and the seed's ${id} entry names another`);
    const bytes = read(id, cid);
    const index = readFloorIndex(bytes, cid);
    if ("refusal" in index) throw uncarried(`${id} reads unread (${index.refusal}: ${index.reason})`);
    const doors = floorDoorCids(index.index), envelopes: FloorBlob[] = [];
    for (const [title, entry] of Object.entries(index.index)) {
      const rests = existsSync(join(casDir, entry.cid));
      if (!doors.has(entry.cid) && (opts.canon ? opts.canon.cuts.has(entry.cid) : !rests)) continue;
      const moved = !rests && !doors.has(entry.cid) ? opts.canon?.bodyOf(entry.cid) ?? null : null;
      if (!rests && !doors.has(entry.cid) && !moved) throw uncarried(`${id} ${title} moved on since the release and no git history here holds its older words (${entry.cid}); bake in a checkout with its whole history`);
      const envelope = moved ?? read(`${id} ${title}`, entry.cid);
      try { openIndexedEnvelope(envelope, title, entry); }
      catch (error) { throw uncarried(`${id} ${title}: ${error instanceof Error ? error.message : String(error)}`); }
      envelopes.push({ cid: entry.cid, bytes: envelope });
    }
    bags[slug] = { index: { cid, bytes }, envelopes, entries: Object.keys(index.index).length };
  }
  const manifest = { ...standing.manifest, engine: opts.engine, plugins: opts.plugins };
  const manifestBytes = floorManifestBytes(manifest);
  const carried: FloorCut = { manifest, manifestBytes, manifestCid: sha256HexBytesSync(manifestBytes), bags, entries: Object.fromEntries(Object.entries(bags).map(([slug, bag]) => [slug, bag.entries])) };
  return opts.doors ? floorWithDoorsFrom(carried, opts.doors.cut, opts.doors.calls) : carried;
}
