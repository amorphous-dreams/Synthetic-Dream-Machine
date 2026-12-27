/**
 * THE ORPHAN FOLDER (disk-projection#/the-orphan-folder): slot records whose chain reaches no standing root project as
 * plain record files under `<root-stem>#/`, the wiki raises the root's orphan flag, and a root that returns takes
 * its slots back.
 * Heleuma ha: see lararium/mesh/disk-projector-orphans.
 */

import { mkdirSync, unlinkSync, existsSync, readFileSync, readdirSync, rmdirSync } from "fs";
import { dirname, relative as relativePath, resolve as resolvePath } from "path";
import { digestsEqual } from "@lararium/mesh/agile-digest";
import { carrierHash } from "@lararium/mesh/crypto";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { isFragmentTitle, looseUnder, ORPHAN_FOLDER_SUFFIX, type FamilyView } from "@lararium/mesh/family";
import { surfaceOrphanAlert, wikiFamilyView } from "@lararium/tw5";
import { confineMirrorWrite, carrierBaseRelPath } from "../bag-paths.js";
import type { BagMirrorConfig } from "../bag-paths.js";
import { bagNow } from "./reconcile.js";
import type { ProjectorCore } from "./core.js";
import { safeReadEquals } from "./entries.js";
import type { OrphanWiki } from "./entries.js";
import { orphanRecordFile, orphanRelPath } from "./orphan-files.js";
import { ownBaseAt, pin, forgetAt, mountsBag } from "./bases.js";
import { bytesAt, stillHolds } from "./write.js";
import { neverOnDisk } from "./reconcile.js";
import { uniquifyBase } from "./siting.js";

/**
 * Every section under one root that no page's file carries. A `.mem` carrier writes the sections it calls inside itself, so only its
 * loose ones remain. Any other page's file holds its own text alone, so each section under it owes a file, called or not.
 */
export function unfiledUnder(view: FamilyView, root: string, among: Iterable<string>): string[] {
  const at = view.read(root);
  const carries = at === undefined || at["type"] === CARRIER_TYPE;
  return looseUnder(carries ? view : { ...view, read: (title) => (title === root ? undefined : view.read(title)) }, root, among);
}

/** Every mirror an orphan folder may rest in: each over a bag this composition mounts. */
export function orphanMirrors(core: ProjectorCore): readonly BagMirrorConfig[] {
  return core.mirrors.filter((mirror) => mountsBag(core, mirror.bagId));
}

/** Every root whose orphan folder a mirror holds on disk: `<stem>#/` names `lar:///<stem>`. */
export function orphanFolderRoots(core: ProjectorCore): string[] {
  const roots = new Set<string>();
  const walk = (dir: string, rel: string): void => {
    let entries: import("fs").Dirent[];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const at = rel === "" ? entry.name : `${rel}/${entry.name}`;
      if (entry.name.endsWith(ORPHAN_FOLDER_SUFFIX)) roots.add(`lar:///${at.slice(0, at.length - ORPHAN_FOLDER_SUFFIX.length)}`);
      else walk(`${dir}/${entry.name}`, at);
    }
  };
  for (const mirror of orphanMirrors(core)) walk(resolvePath(mirror.mirrorRoot), "");
  return [...roots];
}

/** Every file beneath an orphan folder, absolute. */
export function orphanFilesIn(dir: string): string[] {
  const out: string[] = [];
  let entries: import("fs").Dirent[];
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const entry of entries) {
    if (entry.isDirectory()) out.push(...orphanFilesIn(`${dir}/${entry.name}`));
    else out.push(`${dir}/${entry.name}`);
  }
  return out;
}

/** Remove a directory and each emptied directory above it, up to and including `top`. A directory that holds anything stays. */
export function pruneEmptyDirs(dir: string, top: string): void {
  let cur = dir;
  for (;;) {
    try { rmdirSync(cur); } catch { return; }
    if (cur === top) return;
    cur = dirname(cur);
    if (!cur.startsWith(top)) return;
  }
}

/**
 * A LOOSE TITLE KEEPS ITS OWN FILE. A `<root>#/…` title no text calls (a bench fact, a section whose root left) stands as a plain tiddler,
 * and rests as a plain record file under `<root-stem>#/`, in the mirror of the bag that holds it. Once a `.mem` carrier calls it the
 * carrier renders it, and its file here leaves. A page of any other kind renders no section, so a called one keeps its file.
 *
 * The pass runs where a title under the root moved (`orphanSuspects`), where the root reads absent, or where a mirror holds the folder.
 *
 * A FILE HERE LEAVES ONLY WHERE ITS BYTES STAND AS THE PROJECTOR LEFT THEM: the base pinned at its path
 * vouches for it. A file a hand edited or added stays, as every unlink in this projector reads first.
 */
export async function reconcileOrphans(core: ProjectorCore, rootUri: string, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return;
  const wiki = core._tw5?.$tw.wiki as unknown as OrphanWiki | undefined;
  if (!wiki || typeof wiki.allTitles !== "function" || typeof wiki.addTiddler !== "function" || isFragmentTitle(rootUri)) return;
  const stem = carrierBaseRelPath(rootUri);
  const folders = new Map<BagMirrorConfig, string>();
  if (stem !== null) {
    for (const mirror of orphanMirrors(core)) {
      const gate = confineMirrorWrite(mirror.mirrorRoot, stem + ORPHAN_FOLDER_SUFFIX, mirror.allowBagsRootFiles);
      if (gate.ok) folders.set(mirror, gate.path);
    }
  }
  const suspect = core.orphanSuspects.delete(rootUri);
  const held = [...folders.values()].some((path) => existsSync(path));
  if (wiki.getTiddler(rootUri) !== undefined && !suspect && !held) return;

  const orphans = unfiledUnder(wikiFamilyView(wiki as never), rootUri, core.fragments.get(rootUri) ?? []);
  // Under a standing root a loose title stands by choice; with no root above, its page left, and a person gets told.
  surfaceOrphanAlert(wiki as never, rootUri, wiki.getTiddler(rootUri) === undefined ? orphans : []);

  for (const [mirror, folder] of folders) {
    if (signal?.aborted) return;
    const wanted = new Map<string, { body: string; key: string }>();
    const reserved = new Set<string>();
    for (const title of orphans) {
      if (signal?.aborted) return;
      const tiddler = wiki.getTiddler(title);
      if (!tiddler || await bagNow(core, title) !== mirror.bagId) continue;
      if (await neverOnDisk(core, mirror, title, tiddler.fields)) continue;
      if (signal?.aborted) return;
      const strings = tiddler.getFieldStrings?.() ?? Object.fromEntries(Object.entries(tiddler.fields).map(([k, v]) => [k, String(v)]));
      const file = orphanRecordFile(strings);
      const base = `${stem}${ORPHAN_FOLDER_SUFFIX}/${orphanRelPath(rootUri, title)}`;
      const sited = uniquifyBase(mirror, base, file.ext, false, title, reserved);
      if ("reason" in sited) { core.onRefusal?.({ bagId: mirror.bagId, uri: title, reason: sited.reason }); continue; }
      const rel = sited.base;
      const gate = confineMirrorWrite(mirror.mirrorRoot, rel + file.ext, mirror.allowBagsRootFiles);
      if (!gate.ok) {
        console.error(`[disk-ward] orphan write refused (${mirror.bagId} <- ${title}): ${gate.reason}`);
        core.onRefusal?.({ bagId: mirror.bagId, uri: title, reason: gate.reason });
        continue;
      }
      // The base names the section itself, so the ingest leg reads its edits under that title.
      reserved.add(gate.path.toLowerCase());
      wanted.set(gate.path, { body: file.body, key: title });
    }
    for (const [path, { body, key }] of wanted) {
      if (signal?.aborted) return;
      const hash = carrierHash(body);
      const was = bytesAt(path);
      if (safeReadEquals(path, body)) { pin(core, mirror.bagId, key, path, hash); continue; }
      // A file a hand left at this path stays: the base alone vouches for bytes the projector may replace.
      if (existsSync(path)) {
        const base = ownBaseAt(core, mirror.bagId, key, path);
        let standing: string | null = null;
        try { standing = readFileSync(path, "utf-8"); } catch { standing = null; }
        if (base === null || standing === null || !digestsEqual(carrierHash(standing), base.disk)) continue;
      }
      core.writing.add(key);
      try {
        mkdirSync(dirname(path), { recursive: true });
        if (await core.atomicWrite(path, body, () => !signal?.aborted && stillHolds(path, was))) pin(core, mirror.bagId, key, path, hash);
      } finally { core.writing.delete(key); }
    }
    if (!existsSync(folder)) continue;
    for (const path of orphanFilesIn(folder)) {
      if (signal?.aborted) return;
      if (wanted.has(path)) continue;
      const rel = relativePath(resolvePath(mirror.mirrorRoot), path).split("\\").join("/");
      const key = core.syncedTree.uriAt(path, mirror.bagId) ?? `lar:///${rel.replace(/\.[^/.]+$/, "")}`;
      const base = ownBaseAt(core, mirror.bagId, key, path);
      let standing: string | null = null;
      try { standing = readFileSync(path, "utf-8"); } catch { standing = null; }
      if (base === null || standing === null || !digestsEqual(carrierHash(standing), base.disk)) continue;
      core.writing.add(key);
      try { unlinkSync(path); } catch { /* best-effort — a hand can clean up */ } finally { core.writing.delete(key); }
      forgetAt(core, mirror.bagId, key, path);
      pruneEmptyDirs(dirname(path), folder);
    }
    pruneEmptyDirs(folder, folder);
  }
}
