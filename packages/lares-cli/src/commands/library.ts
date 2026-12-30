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
 *   index [<shelf>] [out=<p>]     tend every shelf the realm holds (no kind): pin each line a commit carries, name the rest;
 *                                 with a kind, write that shelf's catalogue and page from its own lines (a standing table turns
 *                                 into a catalogue here), `manifest=<json>` adding what it tells of each body; `out=` writes the
 *                                 catalogue to a path and leaves the realm alone
 *   path <shelf>[/<name>|/<cid>]  resolve `library:<…>` for a caller that needs a path
 *
 * A reference NAMES, it never paths: `library:oracles/doa/hexagram-01.mem` travels, a directory does not.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/content-resolution
 */

import {
  LibraryRefusal, larLibraryRoot, libraryShelfDir, acquireIntoLibrary, acquireAllIntoLibrary, folderBodies, readFolderManifest, moveShelf, resolveLibraryRef,
  listShelves, listShelf, verifyShelf, writeLibraryIndex, tendLibrary, libraryCataloguePath, libraryIndexPath,
} from "@lararium/node";
import { LIBRARY_REF_PREFIX, catalogueCidOf, cataloguePath, libraryIndexTitle, libraryRef, renderIndexPage } from "@lararium/mesh/library-tier";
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
import { houseAsk, type HouseAsk } from "../house-door.js";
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
      case "move":
        await requireLibraryDoor();
        return libraryMove(args);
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

/** Ask the library wiki before any shelf or source moves; no write takes the outbox road. */
async function requireLibraryDoor(): Promise<HouseAsk> {
  try {
    const ask = await houseAsk();
    if (ask !== null) {
      const read = readVerbOutcome(await ask("tiddler-get", { recipe: "library", title: "lar:///ha.ka.ba/lares/library" }));
      if (read.ok) return ask;
      throw new LibraryRefusal("library-house-down", `the library door refused the standing check: ${read.error ?? "no answer"}`);
    }
  } catch (err) {
    if (err instanceof LibraryRefusal) throw err;
    throw new LibraryRefusal("library-house-down", `the library door did not answer: ${err instanceof Error ? err.message : String(err)}`);
  }
  throw new LibraryRefusal("library-house-down", "the library door did not answer; stand the house before moving a shelf");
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
  const expectedFields = { ...fields, "lar-library-page-digest": sha256HexBytesSync(Buffer.from(text, "utf8")), type: "text/memetic-wikitext+tiddlywiki" };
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

function libraryMove(args: ParsedArgs): number {
  const from = kindArg(args, "move");
  const body = args.options["body"];
  const as = args.options["as"];
  const to = (args.options["to"] ?? "").trim().toLowerCase() || (as !== undefined && body ? from : "");
  if (!to) throw new LibraryUsageError("move wants to=<custody>/<content>, or body=<name> as=<new-name>");
  if (as !== undefined && !body) throw new LibraryUsageError("as=<new-name> wants body=<name>");
  const out = moveShelf(from, to, body ? [body] : undefined, as);
  emit(args, {
    ok: true, data: { ...out, ref: libraryRef(to) },
    human: () => console.log(`MOVED ${out.bodies.length} ${out.bodies.length === 1 ? "body" : "bodies"} ${libraryRef(from)} → ${libraryRef(to)}; commits ${out.commits.map((c) => c.slice(0, 12)).join(", ")}`),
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

async function publishCataloguePage(ask: HouseAsk, kind: string, previous: string | null): Promise<"moved" | "held"> {
  const page = pageFromCatalogue(kind);
  if (page === null) throw new LibraryRefusal("library-catalogue-absent", `${kind}: the catalogue did not stand after the shelf write`);
  const entries = listShelf(kind);
  const fields = { kind, entries: String(entries.length), bytes: String(entries.reduce((total, entry) => total + entry.size, 0)) };
  const moved = await landLibraryPage(ask, kind, page, previous, fields);
  await waitForPageProjection(ask, kind);
  commitProjectedPage(kind);
  return moved;
}

/** Follow the shore's settle word until the landed page projects. */
async function waitForPageProjection(ask: HouseAsk, kind: string): Promise<void> {
  const catalogue = libraryCataloguePath(kind), page = libraryIndexPath(kind), title = libraryIndexTitle(kind);
  const expected = sha256HexBytesSync(readFileSync(catalogue));
  const projected = (): boolean => existsSync(page) && catalogueCidOf(readFileSync(page, "utf8")) === expected;
  if (!projected()) {
    const read = readVerbOutcome(await ask("tiddler-get", { recipe: "library", title, meme: true, aperture: "arc" }));
    const hash = (read.output["meme"] as { canonicalHash?: unknown } | undefined)?.canonicalHash;
    if (!read.ok || typeof hash !== "string" || hash === "") throw new LibraryRefusal("library-projection-unread", `${title}: the record's rendered hash did not answer`);
    const settle = await askSettle((args) => askIsland("wiki:library", args, "", (verb, params) => ask(verb, params)), LIBRARY_BAG, [{ uri: title, records: hash }]);
    if (!settle.settled || !settle.shore || !settle.mirrored || settle.settledCount !== 1) throw new LibraryRefusal("library-projection-pending", `${title}: the projector did not settle this page: ${settle.why ?? settle.refusal ?? "no settled page"}`);
  }
  if (sha256HexBytesSync(readFileSync(catalogue)) !== expected) throw new LibraryRefusal("library-catalogue-moved", `${kind}: the catalogue changed while its page projected; read it again`);
  if (!projected()) throw new LibraryRefusal("library-projection-differs", `${kind}: the projected page does not name the catalogue`);
}

/** Commit only the projected page and its catalogue once the projection answers. */
function commitProjectedPage(kind: string): void {
  const realm = larLibraryRoot();
  const catalogue = libraryCataloguePath(kind);
  const paths = [catalogue, `${catalogue}.meta`, libraryIndexPath(kind)].map((path) => relative(realm, path));
  const git = (...args: string[]) => spawnSync("git", ["-C", realm, ...args], { encoding: "utf8" });
  const status = git("status", "--porcelain=v1", "--untracked-files=all", "--", ...paths);
  if (status.status !== 0) throw new LibraryRefusal("library-commit-refused", `the library realm could not read its index status: ${(status.stderr || status.error?.message || "no answer").trim()}`);
  if (status.stdout.trim() === "") return;
  const staged = git("diff", "--cached", "--quiet", "--", ...paths);
  const unstaged = git("diff", "--quiet", "--", ...paths);
  if (staged.status === null || unstaged.status === null || staged.status > 1 || unstaged.status > 1) throw new LibraryRefusal("library-commit-refused", "the library realm could not compare the staged index");
  if (staged.status !== 0 && unstaged.status !== 0) throw new LibraryRefusal("library-index-staged", `${kind}: the index has different staged and unstaged words; both stay as they stood`);
  const added = git("add", "--", ...paths);
  if (added.status !== 0) throw new LibraryRefusal("library-commit-refused", `the library realm refused its index: ${(added.stderr || added.error?.message || "no answer").trim()}`);
  const committed = git("commit", "-q", "-m", `lar:///library.index.settles/${kind} — the projected page names its catalogue`, "--", ...paths);
  if (committed.status !== 0) throw new LibraryRefusal("library-commit-refused", `the library realm refused its index commit: ${(committed.stderr || committed.stdout || committed.error?.message || "no answer").trim()}`);
}

function pageFromCatalogue(kind: string): string | null {
  const path = libraryCataloguePath(kind);
  if (!existsSync(path)) return null;
  return renderIndexPage(kind, niUriSha256FromHex(sha256HexBytesSync(readFileSync(path))));
}

async function libraryIndex(args: ParsedArgs, ask: HouseAsk): Promise<number> {
  if (!(args.positional[1] ?? "").trim()) return await libraryTend(args, ask);
  const kind = kindArg(args, "index");
  const manifest = args.options["manifest"];
  const previous = pageFromCatalogue(kind);
  const options = { ...(manifest ? { manifest: readFolderManifest(manifest) } : {}) };
  let expected: string | null = null;
  if (args.options["out"] === undefined) {
    const scratch = mkdtempSync(join(tmpdir(), "lares-library-index-"));
    try {
      const preview = writeLibraryIndex(kind, { ...options, out: join(scratch, "catalogue.json") });
      expected = renderIndexPage(kind, niUriSha256FromHex(sha256HexBytesSync(readFileSync(preview))));
      await checkLibraryPage(ask, kind, expected, previous);
    } finally { rmSync(scratch, { recursive: true, force: true }); }
  }
  const path = writeLibraryIndex(kind, { ...options, out: args.options["out"], writePage: false });
  const page = args.options["out"] === undefined ? pageFromCatalogue(kind) : null;
  if (page !== expected) throw new LibraryRefusal("library-catalogue-moved", `${kind}: the catalogue changed after its preview; read it again`);
  const entries = listShelf(kind);
  const fields = { kind, entries: String(entries.length), bytes: String(entries.reduce((total, entry) => total + entry.size, 0)) };
  const moved = page === null ? null : await landLibraryPage(ask, kind, page, previous, fields);
  if (page !== null) { await waitForPageProjection(ask, kind); commitProjectedPage(kind); }
  emit(args, {
    ok: true, data: { kind, path, entries: entries.length, ...(moved === null ? {} : { page: moved }) },
    human: () => console.log(`the ${kind} catalogue rests at ${path}${moved === null ? "" : `; page ${moved}`}`),
  });
  return 0;
}

/**
 * `lares library index` with no kind: THE TEND WALK, the same one each vessel stand runs. It scans every shelf the realm holds
 * (each shelf folder and each index carrier, read off the disk; no kind rides in code), pins each line a commit
 * carries, commits each body its line names and no commit held, and carries each catalogue page through the library door.
 */
async function libraryTend(args: ParsedArgs, ask: HouseAsk): Promise<number> {
  if (args.options["out"]) throw new LibraryUsageError("`library index out=<p>` wants a shelf kind; the tend writes each index in the realm");
  if (args.options["manifest"]) throw new LibraryUsageError("`library index manifest=<json>` wants a shelf kind; a manifest tells of one shelf's bodies");
  const previous = new Map(listShelves().map((kind) => [kind, pageFromCatalogue(kind)]));
  const reading = tendLibrary({ writeCatalogues: true });
  const pages: Array<{ kind: string; page: "moved" | "held" }> = [];
  for (const shelf of reading.kinds) {
    if (pageFromCatalogue(shelf.kind) !== null && !shelf.broken.some((entry) => entry.name === cataloguePath(shelf.kind))) {
      pages.push({ kind: shelf.kind, page: await publishCataloguePage(ask, shelf.kind, previous.get(shelf.kind) ?? null) });
    }
  }
  const refused = reading.kinds.length === 0 && reading.why !== undefined;
  emit(args, {
    ok: !refused,
    ...(refused ? { error: { code: "error", message: reading.why! } } : {}),
    data: { ...reading, pages },
    human: () => {
      if (reading.why) console.log(reading.why);
      console.log(`tended ${reading.kinds.length} shel${reading.kinds.length === 1 ? "f" : "ves"}${reading.committed ? `; the realm committed ${reading.committed.slice(0, 12)}` : "; nothing moved"}`);
      for (const p of pages) console.log(`  ${libraryRef(p.kind)}: page ${p.page}`);
      for (const k of reading.kinds) {
        const named = ([["pinned", k.pinned], ["bodied", k.bodied], ["projected", k.projected], ["drift", k.drift], ["unindexed", k.unindexed], ["orphans", k.orphans], ["unpinned", k.unpinned]] as const)
          .filter(([, l]) => l.length > 0).map(([w, l]) => `${w} ${l.join(", ")}`);
        for (const b of k.broken) named.push(`broken ${b.name}: ${b.why}`);
        if (named.length > 0) console.log(`  ${libraryRef(k.kind)}: ${named.join(" · ")}`);
      }
    },
  });
  return refused ? exitFor("error") : 0;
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
