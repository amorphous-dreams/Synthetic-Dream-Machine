/**
 * SITING: where a carrier's file stands in one mirror. A `$:/config/FileSystemPaths` rule, else the loci law, else TW5's
 * flattened default through the free-or-mine uniquifier; and the files a carrier's siting already holds.
 * Heleuma ha: see lararium/mesh/disk-projector-siting.
 */

import { existsSync, readdirSync } from "fs";
import { basename, dirname, extname, join, relative, resolve } from "path";
import type { CarrierFile } from "@lararium/tw5";
import { confineMirrorWrite, carrierBaseRelPath } from "../bag-paths.js";
import type { BagMirrorConfig } from "../bag-paths.js";
import type { ProjectorCore } from "./core.js";
import { basedHomes, fileKey } from "./bases.js";
import { sitedKey } from "./entries.js";
import { carrierDiskFiles, projectedFileTitle } from "./disk-files.js";

/**
 * Resolve a carrier's confined on-disk file(s) within ONE mirror — the
 * native-aware shore globs the actual `<stem><ext>` (+ `.meta`) so a
 * `.tid`/`.md`/`.json` carrier resolves its real files (the ruling: the
 * extension varies); the memetic fallback resolves the single `.mem` path.
 * Returns null to SKIP (unresolvable name, or a ward refusal already surfaced);
 * an empty array means the name resolved but no file sits on disk.
 */
export function mirrorCarrierFiles(core: ProjectorCore, mirror: BagMirrorConfig, uri: string): string[] | null {
  const base = core.sited.get(sitedKey(mirror.bagId, uri)) ?? carrierBaseRelPath(uri);
  if (!base) return null;
  const gate = confineMirrorWrite(mirror.mirrorRoot, base, mirror.allowBagsRootFiles);
  if (!gate.ok) {
    console.error(`[disk-ward] unlink refused (${mirror.bagId}): ${gate.reason}`);
    core.onRefusal?.({ bagId: mirror.bagId, uri, reason: gate.reason });
    return null;
  }
  return carrierDiskFiles(gate.path);
}

/** The carrier files standing at one extension-less mirror-relative base, or null where the ward refuses it. */
export function mirrorCarrierFilesAt(mirror: BagMirrorConfig, base: string): string[] | null {
  const gate = confineMirrorWrite(mirror.mirrorRoot, base, mirror.allowBagsRootFiles);
  return gate.ok ? carrierDiskFiles(gate.path) : null;
}

/**
 * THE UNIQUIFIER — TW5's `title`, `title_1`, `title_2` … walk (filesystem.js:382-390), with its
 * one memory-bound step replaced.
 *
 * TW5 breaks its loop on `oldPath == fullPath`, where `oldPath` comes from `$tw.boot.files` — the
 * in-memory title→path assignment its process holds for life. This projector holds none, so the
 * break condition reads off the DISK instead: a candidate is free when nothing sits there, and
 * MINE when what sits there names this very title (`projectedFileTitle`). Same walk, same
 * assignment, and it survives a restart because the evidence never left the filesystem.
 *
 * The loose-section pass also reserves candidates before its writes land. Where the format proves nothing, this REFUSES rather than clobber a stranger's bytes or grow a
 * `_1` per boot. Applied ONLY to the flattened default — a ruled path and a loci path both keep
 * exactly the siting they had (the loci path is injective by construction, and a `.mem` carries
 * no `title:` to read back, so uniquifying there could only misfire).
 */
export function uniquifyBase(
  mirror: BagMirrorConfig,
  base: string,
  ext: string,
  hasMeta: boolean,
  title: string,
  reserved: ReadonlySet<string> = new Set(),
): { readonly base: string } | { readonly reason: string } {
  for (let count = 0; count < 1000; count++) {
    const candidate = count === 0 ? base : `${base}_${count}`;
    const gate = confineMirrorWrite(mirror.mirrorRoot, candidate + ext, mirror.allowBagsRootFiles);
    if (!gate.ok) return { reason: gate.reason };
    if (reserved.has(gate.path.toLowerCase())) continue;
    let actual = gate.path;
    try {
      const name = readdirSync(dirname(gate.path)).find((n) => n.toLowerCase() === basename(gate.path).toLowerCase());
      if (name !== undefined) actual = join(dirname(gate.path), name);
    } catch { /* absent directory */ }
    const owner = projectedFileTitle(actual, ext, hasMeta);
    if (owner === null || owner === title) return { base: candidate };   // free, or already mine
    if (owner === undefined) {
      return { reason: `${candidate}${ext} is occupied and its format proves no ownership — refusing to clobber or to grow a copy per boot (${title})` };
    }
  }
  return { reason: `no free-or-mine path for "${title}" within 1000 tries at ${base}${ext}` };
}

/**
 * WHERE A PAGE'S FILE STANDS ALREADY, as TiddlyWiki keeps a page at the path it loaded from: the file an agreement names (one on disk ahead
 * of one a hand took away, whose absence asks its own question), else the place this session last sited or a wave found it at. The title's
 * own place leads where it stands among them.
 */
function standingBase(core: ProjectorCore, mirror: BagMirrorConfig, uri: string, own: string | null): string | null {
  const root = resolve(mirror.mirrorRoot);
  const bases = (homes: readonly string[]): string[] => homes.map((home) => relative(root, home)).map((rel) => rel.slice(0, rel.length - extname(rel).length)).sort();
  const homes = basedHomes(core, mirror, uri), standing = bases(homes.filter((home) => existsSync(home)));
  const named = standing.length > 0 ? standing : bases(homes);
  return named.find((base) => base === own) ?? named[0] ?? core.sited.get(sitedKey(mirror.bagId, uri)) ?? null;
}

/** A wave names the file it found a page in, ahead of the page's landing, so the first drawing goes to that file and founds no second one. */
export function foundAt(core: ProjectorCore, bagId: string, uri: string, file: string): boolean {
  for (const mirror of core.mirrors) {
    if (mirror.bagId !== bagId) continue;
    const rel = relative(resolve(mirror.mirrorRoot), resolve(file));
    const gate = confineMirrorWrite(mirror.mirrorRoot, rel, mirror.allowBagsRootFiles);
    if (!gate.ok) continue;
    if (!core.sited.has(sitedKey(bagId, uri))) {
      core.sited.set(sitedKey(bagId, uri), rel.slice(0, rel.length - extname(rel).length));
      core.found.add(fileKey(bagId, uri, gate.path));
    }
    return true;
  }
  return false;
}

/**
 * SITE ONE CARRIER in one mirror: the extension-less mirror-relative base its file takes, or null where nothing sites it
 * (a deliberate refusal inside the `lar:` family, or a flattened title the uniquifier refused, which speaks on the
 * refusal rail first).
 */
export function siteBase(core: ProjectorCore, mirror: BagMirrorConfig, file: CarrierFile, tiddlerUri: string): string | null {
  // Four sitings, one precedence, each reading off the shape of what the shore handed back:
  //   ① a `$:/config/FileSystemPaths` RULE (`relPath`) — the operator's own word, and the same
  //      word a stock server's filesystem adaptor obeys, so both doors site one file.
  //   ② the place its file STANDS at (`standingBase`), for every page but a meme, whose path alone names it.
  //   ③ the LOCI law — `lar:///w.w.w/…` at its uri-path. Injective, so it needs no uniquifier.
  //   ④ TW5's FLATTENED default (`defaultRelPath`) — the ONLY thing that sites a foreign title
  //      (`My Notes`, `$:/config/Foo`), which owns no uri-path. Two titles may flatten alike, so
  //      this one — and only this one — walks the free-or-mine uniquifier.
  const ruledBase = file.relPath !== undefined && file.relPath.endsWith(file.ext)
    ? file.relPath.slice(0, file.relPath.length - file.ext.length)
    : null;
  const own = carrierBaseRelPath(tiddlerUri);
  const stands = ruledBase !== null || file.ext === ".mem" || (own === null && tiddlerUri.startsWith("lar:")) ? null : standingBase(core, mirror, tiddlerUri, own);
  const base = ruledBase ?? stands ?? own;
  // The flatten reaches ONLY a name the address siting rule does not govern. Inside the `lar:` family a null
  // base is a DELIBERATE refusal (a fragment owns no file — its carrier root does; a bag manifest
  // belongs to the declare verb), never a name left un-sited for want of a path, so flattening one
  // would resurrect exactly what those refusals withhold.
  if (base === null && !tiddlerUri.startsWith("lar:")
      && file.defaultRelPath !== undefined && file.defaultRelPath.endsWith(file.ext)) {
    const flat = file.defaultRelPath.slice(0, file.defaultRelPath.length - file.ext.length);
    const sited = uniquifyBase(mirror, flat, file.ext, file.metaBody !== undefined, tiddlerUri);
    if ("reason" in sited) {
      console.error(`[disk-ward] siting refused (${mirror.bagId} <- ${tiddlerUri}): ${sited.reason}`);
      core.onRefusal?.({ bagId: mirror.bagId, uri: tiddlerUri, reason: sited.reason });
      return null;
    }
    return sited.base;
  }
  return base;
}
