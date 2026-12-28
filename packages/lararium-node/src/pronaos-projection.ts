/**
 * Build the Pronaos projection from two explicitly named artifact
 * roots. This is a preparation step only; mounting remains the caller's
 * separate composition act.
 *
 * The web root contributes only index.html and the explicitly supplied Vite
 * asset routes. The genesis root contributes seed.json and the seed-derived
 * CAS files. No directory scan can widen this projection.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, join, sep } from "node:path";
import { genesisCasManifestFromSeed, type GenesisSeed } from "@lararium/mesh/genesis-doc";
import { FLOOR_INDEX_MIME, floorIndexEnvelopeCids } from "@lararium/mesh/floor-manifest";
import { validatePronaosArtifactRecord, type PronaosArtifactRecord } from "@lararium/mesh/pronaos";
import {
  pronaosRouteInventoryForProjection,
  type PronaosFile,
  type PronaosProjection,
} from "./pronaos-adapter.js";

const WORKER_ASSET = /(?:^|\/)(?:daemon|wiki)\.worker[-.][A-Za-z0-9._-]+$/;
const CID = /^[0-9a-f]{64}$/;

function fail(message: string): never {
  throw new Error(`[pronaos-projection] ${message}`);
}

function rootOf(label: string, value: string): string {
  if (!isAbsolute(value)) fail(`${label} must be an absolute path`);
  if (!existsSync(value) || !statSync(value).isDirectory()) fail(`${label} is not a directory: ${value}`);
  return realpathSync(value);
}

function exactFile(root: string, relativePath: string, label: string): Uint8Array {
  const target = join(root, relativePath);
  const targetReal = existsSync(target) ? realpathSync(target) : "";
  const within = targetReal === root || targetReal.startsWith(`${root}${sep}`);
  if (!targetReal || !within || !statSync(targetReal).isFile()) fail(`${label} is absent or escapes its declared root`);
  return new Uint8Array(readFileSync(targetReal));
}

function file(bytes: Uint8Array, contentType: string): PronaosFile {
  return { bytes, contentType };
}

function jsonObject(bytes: Uint8Array, label: string): Record<string, unknown> {
  let parsed: unknown;
  try { parsed = JSON.parse(new TextDecoder().decode(bytes)); }
  catch { fail(`${label} is not valid JSON`); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) fail(`${label} must be a JSON object`);
  return parsed as Record<string, unknown>;
}

function seedCids(seedBytes: Uint8Array): { readonly cids: readonly string[]; readonly indexes: readonly string[] } {
  const seed = jsonObject(seedBytes, "seed.json");
  let manifest;
  try {
    manifest = genesisCasManifestFromSeed(seed as unknown as GenesisSeed);
  } catch (error) {
    fail(`genesis seed derivation failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  const cids = manifest.blobs.map((entry: { readonly cid: string }) => {
    const cid = entry.cid;
    if (!CID.test(cid)) fail(`seed names a noncanonical CID: ${String(cid)}`);
    return cid;
  });
  if (new Set(cids).size !== cids.length) fail("seed-derived inventory names a duplicate CID");
  const indexes = manifest.blobs.filter((entry: { readonly mimeType?: string }) => entry.mimeType === FLOOR_INDEX_MIME).map((entry: { readonly cid: string }) => entry.cid);
  return { cids, indexes };
}

/**
 * Read the exact prepared Pronaos. This function intentionally returns
 * bytes and route names only; it does not install an HTTP listener.
 */
export interface PronaosProjectionInputs {
  /** Absolute root of the prepared @lararium/web artifact. */
  readonly webArtifactRoot: string;
  /** Absolute root of the prepared seed/CAS bundle. */
  readonly genesisBundleRoot: string;
  /** Exact Vite artifact receipt produced by the Web build. */
  readonly artifactRecord: PronaosArtifactRecord;
  /** The last arrival page a hand re-projected from the shell tiddler, with its receipt; absent, the build's own index serves. */
  readonly preparedArrival?: PreparedArrival;
}

/** The format word a prepared arrival's receipt carries. */
export const PREPARED_ARRIVAL_FORMAT = "lararium-pronaos-prepared-arrival";

/** What a prepared arrival vows: its own bytes' hash, the build it stands over, the entry it loads, and its source. */
export interface PreparedArrivalReceipt {
  readonly format: typeof PREPARED_ARRIVAL_FORMAT;
  /** SHA-256 (hex) of the prepared index bytes. */
  readonly sha256: string;
  /** SHA-256 (hex) of the build's own `/` line: a prepared arrival serves only over the build it was rendered against. */
  readonly base: string;
  /** The built entry script the prepared page loads, a route the build's receipt lists. */
  readonly entry: string;
  /** The address of the template the bytes rendered from. */
  readonly renderedFrom: string;
}

export interface PreparedArrival {
  readonly indexBytes: Uint8Array;
  readonly receipt: PreparedArrivalReceipt;
}

const sha256Hex = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const ENTRY_SCRIPT = /<script\b[^>]*\btype="module"[^>]*\bsrc="(\/assets\/[A-Za-z0-9._-]+)"[^>]*>/;

/** The built entry script an index page loads: the one module script whose source rests under `/assets/`. */
export function arrivalEntryOf(indexHtml: string): string {
  const found = ENTRY_SCRIPT.exec(indexHtml);
  if (!found) fail("the built index names no module entry under /assets/");
  return found[1]!;
}

/**
 * Prepare an arrival page from a render of the shell tiddler. `render` receives the built entry's route and returns the
 * page; the prepared bytes must load that entry through one script, and may name no asset the build's receipt leaves out.
 */
export function prepareArrival(args: {
  readonly artifactRecord: PronaosArtifactRecord;
  /** The build's own index bytes, as the receipt's `/` line hashes them. */
  readonly builtIndex: Uint8Array;
  readonly render: (entry: string) => string;
  readonly renderedFrom: string;
}): PreparedArrival {
  validatePronaosArtifactRecord(args.artifactRecord);
  const entries = new Map(args.artifactRecord.routes.map((entry) => [entry.path, entry]));
  const root = entries.get("/");
  if (!root) fail("artifact record must name /");
  if (sha256Hex(args.builtIndex) !== root.sha256) fail("web index does not match artifact receipt");
  const entry = arrivalEntryOf(new TextDecoder().decode(args.builtIndex));
  const html = args.render(entry);
  if (typeof html !== "string" || !/^<!doctype html>/i.test(html.trimStart())) fail("the shell rendered no html document");
  const scripts = html.match(/<script\b/g) ?? [];
  if (scripts.length !== 1 || arrivalEntryOf(html) !== entry) fail("the rendered shell must load the built entry through one script");
  for (const referenced of html.matchAll(/\/assets\/([A-Za-z0-9._-]+)/g)) {
    if (!entries.has(`/assets/${referenced[1]}`)) fail(`the rendered shell references an unlisted asset: /assets/${referenced[1]}`);
  }
  const indexBytes = new TextEncoder().encode(html);
  return { indexBytes, receipt: { format: PREPARED_ARRIVAL_FORMAT, sha256: sha256Hex(indexBytes), base: root.sha256, entry, renderedFrom: args.renderedFrom } };
}

const PREPARED_INDEX = "index.html";
const PREPARED_RECEIPT = "arrival-receipt.json";
const PREPARED_POINTER = "current";

/**
 * Rest a prepared arrival in its own folder, outside the build. The pair lands whole in a folder named by the bytes' own hash,
 * gets read back and checked there, and only then does ONE rename move the `current` pointer onto it. A crash at any point
 * leaves the pointer on a whole pair: the pointer's pair serves until the rename lands, and the arriving pair from then on.
 */
export function writePreparedArrival(root: string, prepared: PreparedArrival): void {
  if (!isAbsolute(root)) fail("preparedArrivalRoot needs an absolute path");
  mkdirSync(root, { recursive: true });
  const dir = rootOf("preparedArrivalRoot", root);
  if (!CID.test(prepared.receipt.sha256) || sha256Hex(prepared.indexBytes) !== prepared.receipt.sha256) fail("prepared arrival does not match its receipt");
  const pair = join(dir, prepared.receipt.sha256);
  const pointer = join(dir, PREPARED_POINTER);
  // THE SAME PAGE AGAIN: the pointer already names a pair that reads whole with these bytes, so nothing gets written. A live
  // pair never gets rewritten in place, where a crash mid-write would tear the pair the pointer serves.
  if (existsSync(pointer) && readFileSync(pointer, "utf8").trim() === prepared.receipt.sha256) {
    try { if (JSON.stringify(readPreparedPair(pair).receipt) === JSON.stringify(prepared.receipt)) return; }
    catch { /* a torn live pair heals below, through a fresh folder and the pointer */ }
    // A live pair that does not read whole (or carries another receipt): the pointer steps off it first, then the pair lands anew.
    rmSync(pointer, { force: true });
    rmSync(pair, { recursive: true, force: true });
  }
  mkdirSync(pair, { recursive: true });
  writeFileSync(join(pair, PREPARED_INDEX), prepared.indexBytes);
  writeFileSync(join(pair, PREPARED_RECEIPT), JSON.stringify(prepared.receipt, null, 2) + "\n");
  readPreparedPair(pair);
  const temp = join(dir, `.${PREPARED_POINTER}.${process.pid}.tmp`);
  writeFileSync(temp, prepared.receipt.sha256 + "\n");
  renameSync(temp, pointer);
  // Older pairs leave once the pointer moved; one that stays behind harms nothing.
  try {
    for (const name of readdirSync(dir)) if (name !== prepared.receipt.sha256 && CID.test(name)) rmSync(join(dir, name), { recursive: true, force: true });
  } catch { /* a pair that would not leave rests unread */ }
}

function readPreparedPair(pair: string): PreparedArrival {
  let receipt: PreparedArrivalReceipt;
  try { receipt = JSON.parse(readFileSync(join(pair, PREPARED_RECEIPT), "utf8")) as PreparedArrivalReceipt; }
  catch (error) { fail(`prepared arrival receipt refuses to read: ${error instanceof Error ? error.message : String(error)}`); }
  if (!receipt || receipt.format !== PREPARED_ARRIVAL_FORMAT || typeof receipt.sha256 !== "string" || typeof receipt.base !== "string" ||
      typeof receipt.entry !== "string" || typeof receipt.renderedFrom !== "string") fail("prepared arrival receipt lacks its shape");
  let indexBytes: Uint8Array;
  try { indexBytes = new Uint8Array(readFileSync(join(pair, PREPARED_INDEX))); }
  catch (error) { fail(`prepared arrival refuses to read: ${error instanceof Error ? error.message : String(error)}`); }
  if (sha256Hex(indexBytes) !== receipt.sha256) fail("prepared arrival does not match its receipt");
  return { indexBytes, receipt };
}

/** Read the pair the pointer names; null where no pointer rests. A pointer or pair that does not read whole refuses by name. */
export function readPreparedArrival(root: string): PreparedArrival | null {
  const dir = rootOf("preparedArrivalRoot", root);
  const pointer = join(dir, PREPARED_POINTER);
  if (!existsSync(pointer)) return null;
  const named = readFileSync(pointer, "utf8").trim();
  if (!CID.test(named)) fail("prepared arrival pointer names no pair");
  const prepared = readPreparedPair(join(dir, named));
  if (prepared.receipt.sha256 !== named) fail("prepared arrival does not match its pointer");
  return prepared;
}

export function buildPronaosProjection(
  inputs: PronaosProjectionInputs,
): PronaosProjection {
  const webRoot = rootOf("webArtifactRoot", inputs.webArtifactRoot);
  const genesisRoot = rootOf("genesisBundleRoot", inputs.genesisBundleRoot);
  if (webRoot === genesisRoot) fail("webArtifactRoot and genesisBundleRoot must remain explicit separate inputs");
  validatePronaosArtifactRecord(inputs.artifactRecord);
  const entries = new Map(inputs.artifactRecord.routes.map((entry) => [entry.path, entry]));
  const root = entries.get("/");
  if (!root) fail("artifact record must name /");
  const builtIndex = exactFile(webRoot, root.file, "web index");
  if (createHash("sha256").update(builtIndex).digest("hex") !== root.sha256) fail("web index does not match artifact receipt");
  // A PREPARED ARRIVAL SERVES ONLY OVER ITS OWN BUILD: one rendered against another build's index steps aside for this build's
  // own page, and one whose bytes miss its receipt refuses.
  const rested = inputs.preparedArrival && inputs.preparedArrival.receipt.base === root.sha256 ? inputs.preparedArrival : undefined;
  if (rested && sha256Hex(rested.indexBytes) !== rested.receipt.sha256) fail("prepared arrival does not match its receipt");
  const indexBytes = rested ? rested.indexBytes : builtIndex;
  const indexText = new TextDecoder().decode(indexBytes);
  if (rested && arrivalEntryOf(indexText) !== arrivalEntryOf(new TextDecoder().decode(builtIndex))) fail("prepared arrival loads another entry than the build's");
  const manifestEntry = entries.get("/manifest.webmanifest");
  const manifestBytes = manifestEntry ? exactFile(webRoot, manifestEntry.file, "manifest.webmanifest") : undefined;
  if (manifestEntry && createHash("sha256").update(manifestBytes!).digest("hex") !== manifestEntry.sha256) fail("manifest does not match artifact receipt");
  if (/href=["']\/manifest\.webmanifest["']/.test(indexText) && !manifestBytes) {
    fail("index.html references an absent manifest.webmanifest");
  }
  for (const referenced of indexText.matchAll(/\/assets\/([A-Za-z0-9._-]+)/g)) {
    const route = `/assets/${referenced[1]}`;
    if (!entries.has(route)) fail(`index.html references an unlisted asset: ${route}`);
  }
  // THE UNLOCK CEREMONY'S TWO FIXED ROUTES: its document and its port broker, each held to its receipt like the index.
  const fixedOf = (path: string, label: string): Uint8Array | undefined => {
    const entry = entries.get(path);
    if (!entry) return undefined;
    const bytes = exactFile(webRoot, entry.file, label);
    if (createHash("sha256").update(bytes).digest("hex") !== entry.sha256) fail(`${label} does not match artifact receipt`);
    return bytes;
  };
  const ceremonyBytes = fixedOf("/ceremony.html", "ceremony.html");
  const brokerBytes = fixedOf("/ceremony-broker.js", "ceremony-broker.js");
  // THE BUNDLE'S CLOSURE: the record the page re-hashes its code against before it hands its keeper an image.
  const closureBytes = fixedOf("/bundle-closure.json", "bundle-closure.json");
  if (ceremonyBytes) {
    for (const referenced of new TextDecoder().decode(ceremonyBytes).matchAll(/\/assets\/([A-Za-z0-9._-]+)/g)) {
      const route = `/assets/${referenced[1]}`;
      if (!entries.has(route)) fail(`ceremony.html references an unlisted asset: ${route}`);
    }
  }

  const assets = new Map<string, PronaosFile>();
  for (const entry of inputs.artifactRecord.routes) {
    if (!entry.path.startsWith("/assets/")) continue;
    const bytes = exactFile(webRoot, entry.file, `asset ${entry.path}`);
    const actual = createHash("sha256").update(bytes).digest("hex");
    if (actual !== entry.sha256) fail(`asset ${entry.path} does not match artifact receipt`);
    assets.set(entry.path, file(bytes, entry.contentType));
  }
  if (![...assets.keys()].some((route) => WORKER_ASSET.test(route))) fail("artifact record must name a prepared worker asset");

  const seedBytes = exactFile(genesisRoot, "seed.json", "seed.json");
  const { cids, indexes } = seedCids(seedBytes);
  const cas = new Map<string, PronaosFile>();
  const serve = (cid: string, what: string): void => {
    const bytes = exactFile(genesisRoot, `cas/${cid}`, `CAS ${cid}`);
    const actual = createHash("sha256").update(bytes).digest("hex");
    if (actual !== cid) fail(`CAS bytes do not match ${what} CID ${cid}`);
    cas.set(cid, file(bytes, "application/octet-stream"));
  };
  for (const cid of cids) serve(cid, "seed-derived inventory");
  // THE FLOOR'S ENVELOPES: each envelope a genesis record index names rides genesis/cas by its own CID, and the browser's
  // genesis fetch asks for it there (browser-genesis.ts), as the node CAS mirror copies it. A seed may ship its indexes without every page:
  // a page this folder lacks draws a 404 here, stays travelling in the browser, and the island that opens it asks the house's `/cas` door.
  for (const index of indexes) {
    for (const envelope of floorIndexEnvelopeCids(cas.get(index)!.bytes, index)) if (!cas.has(envelope) && existsSync(join(genesisRoot, "cas", envelope))) serve(envelope, "record-index envelope");
  }

  const prepared = {
    index: file(indexBytes, "text/html; charset=utf-8"),
    assets,
    ...(manifestBytes ? { manifest: file(manifestBytes, "application/manifest+json") } : {}),
    ...(ceremonyBytes ? { ceremony: file(ceremonyBytes, "text/html; charset=utf-8") } : {}),
    ...(brokerBytes ? { ceremonyBroker: file(brokerBytes, "application/javascript") } : {}),
    ...(closureBytes ? { bundleClosure: file(closureBytes, "application/json") } : {}),
    genesisSeed: file(seedBytes, "application/json"),
    cas,
  };
  return { ...prepared, routeInventory: pronaosRouteInventoryForProjection(prepared) };
}
