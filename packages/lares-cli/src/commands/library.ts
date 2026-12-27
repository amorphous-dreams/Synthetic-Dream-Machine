/**
 * `lares library {list | show | acquire | move | verify | index | path}` — the ACQUIRED shelves of the library realm.
 *
 * Bodies a human did not author — books, corpora, a captured page — rest on the library realm's shelves instead
 * of in a tracked SDM tree. `bags/` carries what an operator AUTHORS and round-trips; an acquired book has no
 * author here and no parse∘render fixed point, so it rests where the realm pool's git keeps it and the house's
 * keep road backs it up (lar:///ha.ka.ba/memory/rulings/library-rests-as-a-realm).
 *
 *     <root>/realms/library/shelves/<custody>/<content>/<name>                            a body, under its own name
 *     <root>/realms/library/catalogues/<custody>/<content>.json                           the shelf's catalogue, a TiddlyWiki plugin
 *     <root>/realms/library/bags/library/ha.ka.ba/lares/library/<custody>/<content>.mem   the shelf's page, naming that catalogue
 *
 * Readable (a real filename, `cat`-able), auditable (its catalogue entry carries the SHA-256 digest, origin and
 * licence), and fetched by the file's pet-name or by its cid.
 *
 *   list                          the shelves, and what each holds
 * A shelf (`<shelf>` below) reads `<custody>/<content>`: `oracles/e-jing`, `glyphs/game-icons`.
 *
 *   show <shelf>                  one shelf's bodies, with anchors
 *   acquire <file> to=<shelf>     take a body in (MOVES by default — moving is the point; keep=true copies)
 *   acquire <folder> to=<shelf>   take a folder in as one wave: `a/b.svg` lands as `a-b.svg`; `manifest=<json>` names the bodies
 *                                 that enter, each with its own origin and licence
 *   move <shelf> [to=<shelf>] [body=<name> as=<new-name>]  move a shelf or rename one body
 *   verify [<shelf>]              re-digest the BYTES against each index line
 *   index [<shelf>] [out=<p>]     tend every shelf the realm holds (no kind), then carry each shelf's catalogue and page through the door;
 *                                 with a kind, write that shelf's catalogue and page from its own lines, `manifest=<json>` adding what it tells of each body; `out=` writes the
 *                                 catalogue to a path and leaves the realm alone
 *   path <shelf>[/<name>|/<cid>]  resolve `library:<…>` for a caller that needs a path
 *
 * A reference NAMES, it never paths: `library:oracles/doa/hexagram-01.mem` travels, a directory does not.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/content-resolution
 */

import {
  LibraryRefusal, larLibraryRoot, libraryShelfDir, acquireIntoLibrary, acquireAllIntoLibrary, folderBodies, readFolderManifest, moveShelf, resolveLibraryRef, shelfLeft,
  listShelves, listShelf, verifyShelf, writeLibraryIndex, tendLibrary, libraryCataloguePath, libraryIndexPath, type WriteIndexOptions,
} from "@lararium/node";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { LIBRARY_REF_PREFIX, catalogueCidOf, libraryIndexTitle, libraryRef, renderIndexPage } from "@lararium/mesh/library-tier";
import { niUriSha256FromHex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { join, relative } from "node:path";
import { emit, exitFor, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import { tableCovers } from "../verb-table.js";
import { LIBRARY_VERBS } from "../door-verbs.js";
import { doorRoad, houseAsk, type HouseAsk } from "../house-door.js";
import { readFault, readRefusal } from "../house-reading.js";
import { newChangeId } from "@lararium/mesh/residency-actions";
import { readVerbOutcome } from "../verb-result.js";
import { askIsland, askSettle } from "../shore-core.js";

class LibraryUsageError extends Error {}

function usage(args: ParsedArgs, typed?: string): number {
  return refuseUsage(args, "library", helpLines("library"), typed ? `unknown sub-verb "${typed}"` : undefined);
}


export async function cmdLibrary(args: ParsedArgs): Promise<number> {
  const verb = args.positional[0];
  try {
    const v = verb as (typeof LIBRARY_VERBS)[number];
    switch (v) {
      case "list":    return libraryList(args);
      case "show":    return libraryShow(args);
      case "acquire": {
        const ask = await requireLibraryDoor();
        return await libraryAcquire(args, ask);
      }
      case "move": {
        const ask = await requireLibraryDoor();
        return await libraryMove(args, ask);
      }
      case "verify":  return libraryVerify(args);
      case "index": {
        const ask = await requireLibraryDoor();
        return await libraryIndex(args, ask);
      }
      case "path":    return libraryPath(args);
      default:        tableCovers(v); return usage(args, verb);
    }
  } catch (err) {
    const msg  = err instanceof Error ? err.message : String(err);
    const code = err instanceof LibraryUsageError ? "usage" : err instanceof LibraryRefusal ? err.code : "error";
    emit(args, { ok: false, error: { code, message: msg }, human: () => console.error(`lares library ${verb ?? ""}: ${msg}`) });
    return exitFor(code);
  }
}

/**
 * Ask the library wiki before any shelf or source moves; no write takes the outbox road. `library-house-down` says one thing, that the
 * house sleeps: a house that answered keeps its own code, and a fault nobody can place reads `library-house-unread`.
 */
async function requireLibraryDoor(): Promise<HouseAsk> {
  let read;
  try {
    const ask = await houseAsk();
    if (ask === null) throw new LibraryRefusal("library-house-down", `${askedHouse()} answers no call; nothing moved`);
    read = readVerbOutcome(await ask("tiddler-get", { recipe: "library", title: "lar:///ha.ka.ba/lares/library" }));
    if (read.ok) return ask;
  } catch (err) {
    if (err instanceof LibraryRefusal) throw err;
    const words = err instanceof Error ? err.message : String(err);
    throw new LibraryRefusal(readFault(err) === "asleep" ? "library-house-down" : "library-house-unread", `${askedHouse()}: ${words}; nothing moved`);
  }
  const words = read.error ?? "the house gave no reason";
  const asleep = readRefusal(words, read.named) === "asleep";
  throw new LibraryRefusal(asleep ? "library-house-down" : read.named ?? "library-door-refused", `${askedHouse()}: ${words}; nothing moved`);
}

/** The house this process asked, in words: a root a shell exports names a house on this disk, and the container house then goes unasked. */
function askedHouse(): string {
  const root = (process.env["LAR_ROOT"] ?? "").trim();
  if (root !== "") return `the house at LAR_ROOT=${root} (this shell names that root, so no container house was asked; unset LAR_ROOT to ask the container's)`;
  const input = doorRoad.input();
  return input === null ? "no house: LAR_ROOT names none and no container house stands configured, so the ask" : `the container house at ${input.house}`;
}

const LIBRARY_BAG = "lar:///ha.ka.ba/bags/library";
const LIBRARY_WORKING = "lar:///ha.ka.ba/wikis/library/working";

/** Read and compare both layers before the catalogue or page moves. */
async function checkLibraryPage(ask: HouseAsk, kind: string, text: string, previous: string | null): Promise<{ title: string; bag: string | null; bagFields: Record<string, unknown>; working: string | null; call: (verb: string, args: Record<string, unknown>) => Promise<Record<string, unknown>> }> {
  const title = libraryIndexTitle(kind);
  const call = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const out = readVerbOutcome(await ask(verb, args));
    if (!out.ok) throw new LibraryRefusal(out.named ?? "library-door-refused", `${title}: ${out.error ?? "the library door refused"}`);
    return out.output;
  };
  const words = (out: Record<string, unknown>): string | null => {
    const t = out["tiddler"] as { fields?: { text?: unknown } } | null | undefined;
    return t === null || t === undefined ? null : typeof t.fields?.text === "string" ? t.fields.text : "";
  };
  const bagAnswer = await call("tiddler-get", { recipe: "library", bag: LIBRARY_BAG, title });
  const bag = words(bagAnswer);
  const bagFields = ((bagAnswer["tiddler"] as { fields?: Record<string, unknown> } | null | undefined)?.fields ?? {});
  const working = words(await call("tiddler-get", { recipe: "library", bag: LIBRARY_WORKING, title }));
  const lastWritten = bag !== null && bagFields["lar-library-page-digest"] === sha256HexBytesSync(Buffer.from(bag, "utf8"));
  if (bag !== null && bag !== text && bag !== previous && !lastWritten) {
    throw new LibraryRefusal("library-page-conflict", `${title}: the library bag holds other words; the page stays untouched`);
  }
  if (working !== null && working !== text) {
    throw new LibraryRefusal("library-page-working", `${title}: the working layer holds other words; the page stays untouched`);
  }
  return { title, bag, bagFields, working, call };
}

/** Put one page through the wiki and carry it into its library bag. */
export async function landLibraryPage(ask: HouseAsk, kind: string, text: string, previous: string | null, fields: Readonly<Record<string, string>> = {}): Promise<"moved" | "held"> {
  const { title, bag, bagFields, working, call } = await checkLibraryPage(ask, kind, text, previous);
  const expectedFields = { ...fields, "lar-library-page-digest": sha256HexBytesSync(Buffer.from(text, "utf8")), type: CARRIER_TYPE };
  const fieldsMatch = Object.entries(expectedFields).every(([name, value]) => String(bagFields[name] ?? "") === value);
  if (bag === text && working === null && fieldsMatch) return "held";
  if (working === null) {
    const put = await call("tiddler-put", { recipe: "library", title, text, fields: expectedFields });
    if (put["decision"] !== "put" && put["decision"] !== "noop") {
      throw new LibraryRefusal("library-page-refused", `${title}: the put answered ${String(put["decision"] ?? "without a decision")}`);
    }
  }
  await call("wiki-act", { wiki: "library", verb: "MOVE", args: { title, "from-bag": LIBRARY_WORKING, "to-bag": LIBRARY_BAG, "change-id": newChangeId() } });
  const readWords = (out: Record<string, unknown>): string | null => {
    const t = out["tiddler"] as { fields?: { text?: unknown } } | null | undefined;
    return t === null || t === undefined ? null : typeof t.fields?.text === "string" ? t.fields.text : "";
  };
  const landedAnswer = await call("tiddler-get", { recipe: "library", bag: LIBRARY_BAG, title });
  const landed = readWords(landedAnswer);
  const landedFields = ((landedAnswer["tiddler"] as { fields?: Record<string, unknown> } | null | undefined)?.fields ?? {});
  const left = readWords(await call("tiddler-get", { recipe: "library", bag: LIBRARY_WORKING, title }));
  if (landed !== text || left !== null || !Object.entries(expectedFields).every(([name, value]) => String(landedFields[name] ?? "") === value)) throw new LibraryRefusal("library-page-unsettled", `${title}: the bag and working layer did not read back the requested move`);
  return "moved";
}

function kindArg(args: ParsedArgs, verb: string): string {
  const raw = (args.positional[1] ?? "").trim().toLowerCase();
  if (!raw) throw new LibraryUsageError(`\`library ${verb}\` wants a shelf kind`);
  return raw;
}

function libraryList(args: ParsedArgs): number {
  const home = larLibraryRoot();
  const shelves = listShelves().map((kind) => {
    const entries = listShelf(kind);
    return { kind, entries: entries.length, bytes: entries.reduce((n, e) => n + e.size, 0), ref: libraryRef(kind) };
  });
  emit(args, {
    ok: true, data: { home, shelves },
    human: () => {
      if (shelves.length === 0) { console.log(`the library realm holds no shelf (${home})`); return; }
      console.log(`library realm at ${home}:`);
      for (const r of shelves) console.log(`  ${r.ref.padEnd(28)} ${String(r.entries).padStart(4)} bodies  ${(r.bytes / 1024 / 1024).toFixed(1)} MiB`);
    },
  });
  return 0;
}

function libraryShow(args: ParsedArgs): number {
  const kind = kindArg(args, "show");
  const entries = listShelf(kind);
  if (entries.length === 0 && !existsSync(libraryShelfDir(kind))) {
    throw new LibraryUsageError(`no shelf "${kind}" in the library realm`);
  }
  emit(args, {
    ok: true, data: { kind, ref: libraryRef(kind), dir: libraryShelfDir(kind), entries },
    human: () => {
      console.log(`${libraryRef(kind)}  →  ${libraryShelfDir(kind)}`);
      for (const e of entries) {
        console.log(`  ${e.name}`);
        console.log(`    ${(e.size / 1024).toFixed(0)} KiB · ${e.mediaType} · ${e.integrity}`);
        console.log(`    rests: ${e.rests ? `${e.rests.realm}@${e.rests.commit}:${e.rests.path} (git serves it)` : `unpinned — \`lares library index\` tends every shelf and pins it`}`);
        console.log(`    origin: ${e.origin ?? "(unrecorded — a survey should say so out loud)"}`);
        if (e.licence) console.log(`    licence: ${e.licence}`);
        for (const [field, value] of Object.entries(e.fields ?? {})) console.log(`    ${field}: ${value}`);
      }
    },
  });
  return 0;
}

async function libraryAcquire(args: ParsedArgs, ask: HouseAsk): Promise<number> {
  const file = args.positional[1];
  const to   = (args.options["to"] ?? "").trim().toLowerCase();
  if (!file) throw new LibraryUsageError("acquire wants a file or a folder");
  if (!to)   throw new LibraryUsageError("acquire wants a shelf: to=<custody>/<content>");
  if (!existsSync(file)) throw new LibraryUsageError(`no such file: ${file}`);

  const licence = args.options["licence"] ?? args.options["license"];
  const opts = {
    kind: to,
    ...(args.options["origin"] ? { origin: args.options["origin"] } : {}),
    ...(licence ? { licence } : {}),
    keep: true,
    writePage: false,
  };
  const keep = args.flags["keep"] === true;
  const previous = pageFromCatalogue(to);
  const manifest = args.options["manifest"];
  if (statSync(file).isDirectory()) return await acquireFolder(args, file, manifest, opts, keep, ask, previous);
  if (manifest) throw new LibraryUsageError("manifest= names the bodies of a folder, and this source names one file");
  const out = acquireIntoLibrary(file, opts);
  const page = await publishCataloguePage(ask, to, previous);
  if (!keep) removeSources([{ path: file, target: out.path, cid: out.meta.cid }]);
  emit(args, {
    ok: true, data: { ...out, moved: !keep, page, ref: libraryRef(to, out.meta.name) },
    human: () => {
      console.log(`${out.held ? "HELD (the same bytes already rest under this name)" : "ACQUIRED"} → ${libraryRef(to, out.meta.name)}`);
      console.log(`  ${(out.meta.size / 1024).toFixed(0)} KiB · cid ${out.meta.cid}`);
      console.log(`  anchor: ${out.meta.integrity}`);
      console.log(`  path:   ${out.path}`);
      console.log(keep ? `  keep=true: the source stands where it was.` : `  the source left its old home — which is the point.`);
      console.log(`  page ${page}`);
    },
  });
  return 0;
}

/** `lares library acquire <folder>`: every body in one wave, one commit; what the manifest names none of stays out, and is named. */
async function acquireFolder(args: ParsedArgs, folder: string, manifest: string | undefined, opts: Parameters<typeof acquireAllIntoLibrary>[1], keep: boolean, ask: HouseAsk, previous: string | null): Promise<number> {
  const { bodies, unnamed } = folderBodies(folder, manifest ? readFolderManifest(manifest) : undefined);
  if (bodies.length === 0) throw new LibraryUsageError(`${folder} holds no body to acquire`);
  const out = acquireAllIntoLibrary(bodies, opts);
  const page = await publishCataloguePage(ask, opts.kind, previous);
  if (!keep) removeSources(bodies.map((body) => {
    const entry = out.find((one) => one.meta.name === body.name)!;
    return { path: body.path, target: entry.path, cid: entry.meta.cid };
  }));
  const held = out.filter((o) => o.held).length, bytes = out.reduce((n, o) => n + o.meta.size, 0);
  const commits = [...new Set(out.map((o) => o.meta.rests!.commit))];
  emit(args, {
    ok: true, data: { ref: libraryRef(opts.kind), acquired: out.length - held, held, bytes, commits, unnamed, moved: !keep, page },
    human: () => {
      console.log(`ACQUIRED ${out.length - held} bodies → ${libraryRef(opts.kind)}${held > 0 ? ` (${held} already stood)` : ""}`);
      console.log(`  ${(bytes / 1024 / 1024).toFixed(1)} MiB · ${commits.length === 1 ? `commit ${commits[0]}` : `${commits.length} commits`}`);
      if (unnamed.length > 0) console.log(`  the manifest names ${unnamed.length} of the folder's files nowhere, and they stayed: ${unnamed.slice(0, 8).join(", ")}${unnamed.length > 8 ? ", … (json=true lists each)" : ""}`);
      console.log(keep ? "  keep=true: the sources keep their old home." : "  the sources left their old home, as a move means them to.");
      console.log(`  page ${page}`);
    },
  });
  return 0;
}

async function libraryMove(args: ParsedArgs, ask: HouseAsk): Promise<number> {
  const from = kindArg(args, "move");
  const body = args.options["body"];
  const as = args.options["as"];
  const to = (args.options["to"] ?? "").trim().toLowerCase() || (as !== undefined && body ? from : "");
  if (!to) throw new LibraryUsageError("move wants to=<custody>/<content>, or body=<name> as=<new-name>");
  if (as !== undefined && !body) throw new LibraryUsageError("as=<new-name> wants body=<name>");
  // BOTH PAGES ANSWER BEFORE A BODY MOVES: a page another hand holds stops the act here, with every byte where it stood.
  const kinds = [...new Set([to, from])];
  const previous = new Map(kinds.map((kind) => [kind, pageFromCatalogue(kind)]));
  for (const kind of kinds) {
    const words = previous.get(kind) ?? null;
    const { title, working } = await checkLibraryPage(ask, kind, words ?? "", words);
    if (working !== null) throw new LibraryRefusal("library-page-working", `${title}: the working layer holds words of its own; nothing moved`);
  }
  const out = moveShelf(from, to, body ? [body] : undefined, as, { writePage: false });
  const pages: Record<string, PageLanding> = {};
  let commit: string | null;
  try {
    for (const kind of kinds) {
      pages[kind] = shelfLeft(kind) ? await retirePage(ask, kind, previous.get(kind) ?? null)
        : pageFromCatalogue(kind) === null ? "held" : await landShelfPage(ask, kind, previous.get(kind) ?? null);
    }
    commit = commitIndexes(kinds, `lar:///library.moves.a-shelf/${to}/index — each moved line pins the commit that holds its new path`);
  } catch (err) {
    const words = err instanceof Error ? err.message : String(err);
    throw new LibraryRefusal(err instanceof LibraryRefusal ? err.code : "library-house-unread", `${words}; the bodies stand committed at ${out.commits[0]!.slice(0, 12)}, and \`lares library index\` finishes the pages`);
  }
  const commits = [...out.commits, ...(commit === null ? [] : [commit])];
  emit(args, {
    ok: true, data: { ...out, commits, pages, ref: libraryRef(to) },
    human: () => {
      console.log(`MOVED ${out.bodies.length} ${out.bodies.length === 1 ? "body" : "bodies"} ${libraryRef(from)} → ${libraryRef(to)}; commits ${commits.map((c) => c.slice(0, 12)).join(", ")}`);
      for (const [kind, page] of Object.entries(pages)) console.log(`  page ${libraryRef(kind)}: ${page}`);
    },
  });
  return 0;
}

function libraryVerify(args: ParsedArgs): number {
  const only = (args.positional[1] ?? "").trim().toLowerCase();
  const targets = only ? [only] : listShelves();
  const verdicts = targets.flatMap((k) => verifyShelf(k));
  const bad = verdicts.filter((v) => !v.ok);
  emit(args, {
    ok: bad.length === 0,
    ...(bad.length > 0 ? { error: { code: "error", message: `${bad.length} bodies failed to verify` } } : {}),
    data: { checked: verdicts.length, failed: bad.length, verdicts },
    human: () => {
      console.log(`verified ${verdicts.length} bodies across ${targets.length} shel${targets.length === 1 ? "f" : "ves"}`);
      for (const v of bad) console.log(`  ✗ ${libraryRef(v.kind, v.name)}: ${v.why}`);
      if (bad.length === 0) console.log("  every body's bytes digest to the anchor its index line carries.");
    },
  });
  return bad.length === 0 ? 0 : exitFor("error");
}

/** Keep changed sources where their hand left them after the door answered. */
function removeSources(sources: readonly { path: string; target: string; cid: string }[]): void {
  for (const source of sources) {
    if (existsSync(source.path) && realpathSync(source.path) === realpathSync(source.target)) {
      throw new LibraryRefusal("library-source-is-shelf", `${source.path}: the source already names the shelf body; it stays where it stands`);
    }
    if (!existsSync(source.path) || sha256HexBytesSync(readFileSync(source.path)) !== source.cid) {
      throw new LibraryRefusal("library-source-changed", `${source.path}: the source changed while the page moved; it stays where it stands`);
    }
  }
  for (const source of sources) rmSync(source.path);
}

/** What a page's landing did: its words moved, they already stood, or its record left the bag with the shelf. */
type PageLanding = "moved" | "held" | "removed" | "hidden";

/** Land the page a shelf's standing catalogue names, and wait until the house has drawn its file. */
async function landShelfPage(ask: HouseAsk, kind: string, previous: string | null): Promise<"moved" | "held"> {
  const page = pageFromCatalogue(kind);
  if (page === null) throw new LibraryRefusal("library-catalogue-absent", `${kind}: the catalogue did not stand after the shelf write`);
  const entries = listShelf(kind);
  const fields = { kind, entries: String(entries.length), bytes: String(entries.reduce((total, entry) => total + entry.size, 0)) };
  const landed = await landLibraryPage(ask, kind, page, previous, fields);
  await waitForPageProjection(ask, kind);
  return landed;
}

async function publishCataloguePage(ask: HouseAsk, kind: string, previous: string | null): Promise<"moved" | "held"> {
  const landed = await landShelfPage(ask, kind, previous);
  commitProjectedPage(kind);
  return landed;
}

/** One ask of the library island's shore. */
const askLibraryShore = (ask: HouseAsk) => (args: Readonly<Record<string, unknown>>) => askIsland("wiki:library", args, "", (verb, params) => ask(verb, params));

/**
 * TAKE A LEFT SHELF'S PAGE OUT OF THE BAG. The delete names the one bag that holds it (`because: "custody"`), so the record leaves that bag's
 * store and nothing stays behind; the house raises a tombstone only where a layer beneath holds the title (`hidden`). The
 * island's own look then drops the file.
 */
async function retirePage(ask: HouseAsk, kind: string, previous: string | null): Promise<"removed" | "hidden"> {
  const { title, bag, working, call } = await checkLibraryPage(ask, kind, previous ?? "", previous);
  if (working !== null) throw new LibraryRefusal("library-page-working", `${title}: the working layer holds words of its own; the page stays untouched`);
  let hidden = false;
  if (bag !== null) {
    const gone = await call("tiddler-delete", { recipe: "library", bag: LIBRARY_BAG, title, because: "custody", family: true });
    if (gone["decision"] !== "removed" && gone["decision"] !== "absent") {
      throw new LibraryRefusal(typeof gone["refusal"] === "string" ? gone["refusal"] : "library-page-refused", `${title}: ${String(gone["why"] ?? "the delete answered no decision")}`);
    }
    hidden = Array.isArray(gone["tombstoned"]) && gone["tombstoned"].length > 0;
    const left = await call("tiddler-get", { recipe: "library", bag: LIBRARY_BAG, title });
    if (left["tiddler"] !== null && left["tiddler"] !== undefined) throw new LibraryRefusal("library-page-unsettled", `${title}: the bag still holds the page after its delete`);
  }
  if (existsSync(libraryIndexPath(kind))) {
    const looked = await askLibraryShore(ask)({ op: "sense", uris: [title] });
    if (!looked.ok || existsSync(libraryIndexPath(kind))) throw new LibraryRefusal("library-projection-pending", `${title}: its record left the bag and its file still stands: ${looked.why ?? "the projector kept it"}`);
  }
  return hidden ? "hidden" : "removed";
}

/** Follow the shore's settle word until the page's file holds what the house draws; a held page settles too, since a hand may commit it next. */
async function waitForPageProjection(ask: HouseAsk, kind: string): Promise<void> {
  const catalogue = libraryCataloguePath(kind), page = libraryIndexPath(kind), title = libraryIndexTitle(kind);
  const expected = sha256HexBytesSync(readFileSync(catalogue));
  const read = readVerbOutcome(await ask("tiddler-get", { recipe: "library", title, meme: true, aperture: "arc" }));
  const hash = read.ok ? (read.output["meme"] as { canonicalHash?: unknown } | undefined)?.canonicalHash : undefined;
  if (typeof hash !== "string" || hash === "") throw new LibraryRefusal("library-projection-unread", `${title}: the record's rendered hash did not answer`);
  const settle = await askSettle(askLibraryShore(ask), LIBRARY_BAG, [{ uri: title, records: hash }]);
  if (!settle.settled || !settle.shore || !settle.mirrored || settle.settledCount !== 1) throw new LibraryRefusal("library-projection-pending", `${title}: the projector did not settle this page: ${settle.why ?? settle.refusal ?? "no settled page"}`);
  if (sha256HexBytesSync(readFileSync(catalogue)) !== expected) throw new LibraryRefusal("library-catalogue-moved", `${kind}: the catalogue changed while its page projected; read it again`);
  if (!existsSync(page) || catalogueCidOf(readFileSync(page, "utf8")) !== expected) throw new LibraryRefusal("library-projection-differs", `${kind}: the projected page does not name the catalogue`);
}

/** Commit only the projected page and its catalogue once the projection answers. */
function commitProjectedPage(kind: string): void {
  commitIndexes([kind], `lar:///library.index.settles/${kind} — the projected page names its catalogue`);
}

/** Commit the named shelves' index files alone, a file that left among them; answers the commit, or null where git already holds them. */
function commitIndexes(kinds: readonly string[], message: string): string | null {
  const realm = larLibraryRoot(), names = kinds.join(", ");
  const git = (...args: string[]) => spawnSync("git", ["-C", realm, ...args], { encoding: "utf8" });
  // A path neither git nor the disk holds names nothing to commit.
  const paths = kinds.flatMap((kind) => [libraryCataloguePath(kind), `${libraryCataloguePath(kind)}.meta`, libraryIndexPath(kind)])
    .filter((path) => existsSync(path) || git("ls-files", "--", relative(realm, path)).stdout.trim() !== "").map((path) => relative(realm, path));
  if (paths.length === 0) return null;
  const status = git("status", "--porcelain=v1", "--untracked-files=all", "--", ...paths);
  if (status.status !== 0) throw new LibraryRefusal("library-commit-refused", `the library realm could not read its index status: ${(status.stderr || status.error?.message || "no answer").trim()}`);
  if (status.stdout.trim() === "") return null;
  const staged = git("diff", "--cached", "--quiet", "--", ...paths);
  const unstaged = git("diff", "--quiet", "--", ...paths);
  if (staged.status === null || unstaged.status === null || staged.status > 1 || unstaged.status > 1) throw new LibraryRefusal("library-commit-refused", "the library realm could not compare the staged index");
  if (staged.status !== 0 && unstaged.status !== 0) throw new LibraryRefusal("library-index-staged", `${names}: the index has different staged and unstaged words; both stay as they stood`);
  const added = git("add", "-A", "--", ...paths);
  if (added.status !== 0) throw new LibraryRefusal("library-commit-refused", `the library realm refused its index: ${(added.stderr || added.error?.message || "no answer").trim()}`);
  const committed = git("commit", "-q", "-m", message, "--", ...paths);
  if (committed.status !== 0) throw new LibraryRefusal("library-commit-refused", `the library realm refused its index commit: ${(committed.stderr || committed.stdout || committed.error?.message || "no answer").trim()}`);
  return git("rev-parse", "HEAD").stdout.trim();
}

function pageFromCatalogue(kind: string): string | null {
  const path = libraryCataloguePath(kind);
  if (!existsSync(path)) return null;
  return renderIndexPage(kind, niUriSha256FromHex(sha256HexBytesSync(readFileSync(path))));
}

/** The words the page standing on disk was drawn from: its own anchor names them, with no catalogue beside it. */
function pageFromFile(kind: string): string | null {
  const path = libraryIndexPath(kind), cid = existsSync(path) ? catalogueCidOf(readFileSync(path, "utf8")) : null;
  return cid === null ? null : renderIndexPage(kind, niUriSha256FromHex(cid));
}

async function libraryIndex(args: ParsedArgs, ask: HouseAsk): Promise<number> {
  if (!(args.positional[1] ?? "").trim()) return await libraryTend(args, ask);
  const kind = kindArg(args, "index");
  const manifest = args.options["manifest"], out = args.options["out"];
  const options = manifest ? { manifest: readFolderManifest(manifest) } : {};
  const page = out === undefined ? await indexShelf(ask, kind, options) : null;
  const path = out === undefined ? libraryCataloguePath(kind) : writeLibraryIndex(kind, { ...options, out });
  emit(args, {
    ok: true, data: { kind, path, entries: listShelf(kind).length, ...(page === null ? {} : { page }) },
    human: () => console.log(`the ${kind} catalogue rests at ${path}${page === null ? "" : `; page ${page}`}`),
  });
  return 0;
}

/** Write one shelf's catalogue from its own lines and carry its page through the door; the page answers for itself before the catalogue moves. */
async function indexShelf(ask: HouseAsk, kind: string, options: Pick<WriteIndexOptions, "manifest"> = {}): Promise<"moved" | "held"> {
  const previous = pageFromCatalogue(kind);
  const scratch = mkdtempSync(join(tmpdir(), "lares-library-index-"));
  let expected: string;
  try {
    const preview = writeLibraryIndex(kind, { ...options, out: join(scratch, "catalogue.json") });
    expected = renderIndexPage(kind, niUriSha256FromHex(sha256HexBytesSync(readFileSync(preview))));
    await checkLibraryPage(ask, kind, expected, previous);
  } finally { rmSync(scratch, { recursive: true, force: true }); }
  writeLibraryIndex(kind, { ...options, writePage: false });
  if (pageFromCatalogue(kind) !== expected) throw new LibraryRefusal("library-catalogue-moved", `${kind}: the catalogue changed after its preview; read it again`);
  return await publishCataloguePage(ask, kind, previous);
}

/**
 * `lares library index` with no kind: the tend walk each vessel stand runs, then every shelf's index through the door. The walk scans every
 * shelf the realm holds (each shelf folder and each index carrier, read off the disk; no kind rides in code), commits each body its
 * line names and no commit held, and names whatever no act may decide alone. Each shelf then takes the named index's own road, and a
 * shelf that left takes its page's record out of the bag. One shelf that refuses keeps its code and stops no other.
 */
async function libraryTend(args: ParsedArgs, ask: HouseAsk): Promise<number> {
  if (args.options["out"]) throw new LibraryUsageError("`library index out=<p>` wants a shelf kind; the tend writes each index in the realm");
  if (args.options["manifest"]) throw new LibraryUsageError("`library index manifest=<json>` wants a shelf kind; a manifest tells of one shelf's bodies");
  const { why, ...reading } = tendLibrary();
  // The walk that stopped names no shelf and owes none: its reason answers for the whole act.
  const stopped = reading.kinds.length === 0 && reading.owed.length === 0 && why !== undefined;
  const pages: Record<string, PageLanding> = {};
  const refused: { kind: string; code: string; why: string }[] = [];
  for (const kind of stopped ? [] : listShelves()) {
    try {
      if (shelfLeft(kind)) {
        pages[kind] = await retirePage(ask, kind, pageFromFile(kind));
        commitIndexes([kind], `lar:///library.index.settles/${kind} — the page leaves with its shelf`);
      } else if (listShelf(kind).length > 0) pages[kind] = await indexShelf(ask, kind);
    } catch (err) {
      if (!(err instanceof LibraryRefusal)) throw err;
      refused.push({ kind, code: err.code, why: err.message });
    }
  }
  const moved = Object.values(pages).filter((page) => page !== "held").length;
  const error = stopped ? { code: "error", message: why! } : refused[0] ? { code: refused[0].code, message: refused.map((r) => `${libraryRef(r.kind)}: ${r.why}`).join("; ") } : null;
  emit(args, {
    ok: error === null,
    ...(error === null ? {} : { error }),
    data: { ...reading, pages, refused },
    human: () => {
      if (stopped) console.log(why);
      console.log(`tended ${reading.kinds.length} shel${reading.kinds.length === 1 ? "f" : "ves"}${reading.committed ? `; the realm committed ${reading.committed.slice(0, 12)}` : ""}; ${moved === 0 ? "no page moved" : `${moved} page${moved === 1 ? "" : "s"} moved`}`);
      for (const k of reading.kinds) {
        const named = ([["pinned", k.pinned], ["bodied", k.bodied], ["projected", k.projected], ["drift", k.drift], ["unindexed", k.unindexed], ["orphans", k.orphans], ["unpinned", k.unpinned]] as const)
          .filter(([, l]) => l.length > 0).map(([w, l]) => `${w} ${l.join(", ")}`);
        for (const b of k.broken) named.push(`broken ${b.name}: ${b.why}`);
        if (named.length > 0) console.log(`  ${libraryRef(k.kind)}: ${named.join(" · ")}`);
      }
      for (const [kind, page] of Object.entries(pages)) if (page !== "held") console.log(`  ${libraryRef(kind)}: page ${page}`);
      for (const r of refused) console.log(`  ✗ ${libraryRef(r.kind)}: ${r.code}: ${r.why}`);
    },
  });
  return error === null ? 0 : exitFor(error.code);
}

function libraryPath(args: ParsedArgs): number {
  const raw = (args.positional[1] ?? "").trim();
  if (!raw) throw new LibraryUsageError("`library path` wants <custody>/<content>, or a body behind it by /<name> or /<cid>");
  const ref = raw.startsWith(LIBRARY_REF_PREFIX) ? raw : `${LIBRARY_REF_PREFIX}${raw}`;
  const path = resolveLibraryRef(ref);
  if (path === null) throw new LibraryUsageError(`${ref} names no shelf or body a shelf may hold`);
  emit(args, { ok: true, data: { ref, path }, human: () => console.log(path) });
  return 0;
}
