/**
 * folder-watch — one watch per FOLDER, over a whole tree.
 *
 * Node's own recursive `fs.watch` holds one watch per file on Linux, and a file swapped in over another keeps the watch of the
 * bytes that left: after its first swap no later edit of that name gets heard. The house draws each file by a swap, so that watch
 * loses every file it draws. A folder's watch names each child that changes, however its bytes arrived, and holds one kernel watch
 * where a file watch holds one per file. The raise tools under `tools/` read this source as it stands, so it carries no syntax a
 * plain Node cannot strip.
 *
 * A FOLDER THAT WILL NOT OPEN CLOSES NO OTHER. Its parent still hears its permissions change, so the watch over the rest stands, and
 * once the folder opens it gets its own watch and each child in it gets named. Only the root itself, shut, faults.
 */
import { EventEmitter } from "node:events";
import { lstatSync, readdirSync, watch, type FSWatcher, type WatchListener } from "node:fs";
import { basename, join, relative, sep } from "node:path";

/** What a caller holds of a standing watch, `fs.watch`'s own or this one. */
export type TreeWatch = Pick<EventEmitter, "on" | "off"> & { close(): void };

/** A folder gone before its watch stood names no fault: its parent's watch tells of it. */
const gone = (e: unknown): boolean => ["ENOENT", "ENOTDIR"].includes((e as NodeJS.ErrnoException).code ?? "");

const shut = (e: unknown): boolean => ["EACCES", "EPERM"].includes((e as NodeJS.ErrnoException).code ?? "");

class FolderWatch extends EventEmitter {
  readonly #folders = new Map<string, FSWatcher>();

  readonly root: string;
  readonly heard: WatchListener<string>;
  readonly skips: (name: string) => boolean;

  constructor(root: string, heard: WatchListener<string>, skips: (name: string) => boolean) {
    super();
    this.root = root;
    this.heard = heard;
    this.skips = skips;
    try { lstatSync(root); this.#stand(root, false); } catch (e) { this.close(); throw e; }
  }

  /** Watch one folder and every folder beneath it. The watch stands BEFORE the read, so a child laid between the two gets named. */
  #stand(folder: string, speak: boolean): void {
    try {
      const watcher = watch(folder, (event, name) => { if (name !== null) this.#hear(folder, event, name); });
      watcher.on("error", (e) => this.emit("error", e));
      this.#folders.set(folder, watcher);
      for (const child of readdirSync(folder, { withFileTypes: true })) {
        if (this.skips(child.name)) continue;
        const at = join(folder, child.name);
        if (speak) this.heard("rename", relative(this.root, at));
        if (child.isDirectory()) this.#stand(at, speak);
      }
    } catch (e) {
      if (shut(e) && folder !== this.root) { this.#leave(folder); return; }
      if (!gone(e)) throw e;
    }
  }

  #hear(folder: string, event: "rename" | "change", name: string): void {
    if (!this.#folders.has(folder) || this.skips(name)) return;
    const at = join(folder, name);
    const stands = lstatSync(at, { throwIfNoEntry: false });
    // A folder that leaves tells its own name through its own watch; its parent names it at its true place.
    if (stands === undefined && name === basename(folder) && lstatSync(folder, { throwIfNoEntry: false }) === undefined) return;
    // The name may hold another folder now, so the watches that stood under it leave and the walk begins again.
    if (event === "rename" && this.#folders.has(at)) this.#leave(at);
    if (stands?.isDirectory()) {
      if (this.#folders.has(at)) return;
      try { this.#stand(at, true); } catch (e) { this.emit("error", e); }
    }
    this.heard(event, relative(this.root, at));
  }

  #leave(folder: string): void {
    for (const [at, watcher] of this.#folders) if (at === folder || at.startsWith(folder + sep)) { this.#folders.delete(at); watcher.close(); }
  }

  close(): void {
    const stood = this.#folders.size > 0;
    this.#leave(this.root);
    if (stood) this.emit("close");
  }
}

/** Watch `root` whole; `heard` takes each path relative to it. A name `skips` answers true for opens no watch and gets no word. */
export function watchFolders(root: string, heard: WatchListener<string>, skips: (name: string) => boolean = () => false): TreeWatch {
  return new FolderWatch(root, heard, skips);
}
