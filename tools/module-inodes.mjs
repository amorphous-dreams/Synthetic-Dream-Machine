// A lane's module farms share no inode with another tree. A regular file under node_modules carrying a link whose name lies
// outside these farms (a hardlink import from the pnpm store, the main checkout or another lane) lets a write in one tree
// reach every tree that links it, past any wall that fences only paths. Provision refuses one; the test door and the lead and build launch refuse
// one too, so the wall never rests on how a tree was installed. One walk, lstat only, no link followed.
import { existsSync, lstatSync, readdirSync, openSync, closeSync, constants as FS } from 'node:fs';
import { join } from 'node:path';

/** Module farms a workspace install writes, relative to `root`: the root, every top-level workspace dir, every package. */
export function moduleFarms(root) {
  const dirs = base => existsSync(base) ? readdirSync(base, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules').map(e => e.name) : [];
  return ['node_modules', ...dirs(root).filter(d => d !== 'packages').map(d => `${d}/node_modules`), ...dirs(join(root, 'packages')).map(d => `packages/${d}/node_modules`)]
    .filter(rel => existsSync(join(root, rel)) && lstatSync(join(root, rel)).isDirectory());
}

/** The bench volume's pnpm store: the install's own `pnpm_config_store_dir`, else the forge's bench-volume path. */
export function benchStore(env = process.env) {
  return env.pnpm_config_store_dir?.trim() || '/forge/benches/.pnpm-store';
}

/** Every file inode the store holds (`dev:ino`), by one lstat walk that follows no link; an absent store holds none. */
function storeInodes(store) {
  const inodes = new Set();
  const walk = (dir) => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) { const st = lstatSync(path); inodes.add(`${st.dev}:${st.ino}`); }
    }
  };
  walk(store);
  return inodes;
}

/**
 * Walk each farm once (`farms`: `{ rel, dir }`, where `dir` is any readable path to it, a `/proc/self/fd/N` handle included)
 * and return `{ count, sample }`: the regular files with a link outside the farms, named relative to the tree. An inode whose
 * names all turn up in this walk (a postinstall linking its binary to a second path) stays the tree's own. A file whose inode the bench
 * store holds reads as the store's own (the install hardlinks from it by design) and never counts; `store: null` names none.
 */
export function sharedModuleFiles(farms, sampleSize = 5, { beforeDescend = () => {}, store = benchStore() } = {}) {
  const linked = new Map(); // `dev:ino` of a multiply-linked file -> its link count and the names the farms hold
  let held = null; // the store's inodes, read once, and only when a linked file asks
  const inStore = (st) => store && (held ??= storeInodes(store)).has(`${st.dev}:${st.ino}`);
  const directoryFlags = FS.O_RDONLY | FS.O_DIRECTORY | FS.O_NOFOLLOW;
  const walk = (dir, rel) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) { beforeDescend(path); const fd = openSync(path, directoryFlags); try { walk(`/proc/self/fd/${fd}`, `${rel}/${entry.name}`); } finally { closeSync(fd); } }
      else if (entry.isFile()) {
        const st = lstatSync(path);
        if (st.nlink < 2 || inStore(st)) continue;
        const key = `${st.dev}:${st.ino}`;
        if (!linked.has(key)) linked.set(key, { nlink: st.nlink, names: [] });
        linked.get(key).names.push(`${rel}/${entry.name}`);
      }
    }
  };
  for (const { rel, dir } of farms) walk(dir, rel);
  const foreign = [...linked.values()].filter((file) => file.names.length < file.nlink).flatMap((file) => file.names);
  return { count: foreign.length, sample: foreign.slice(0, sampleSize) };
}

/** The refusal a tree's shared module inodes earn, by name; null when every module file holds its own inode. */
export function sharedInodeRefusal({ count, sample }) {
  if (count === 0) return null;
  return `${count} node_modules file(s) share an inode with another tree (a hardlink import): ${sample.join(', ')}${count > sample.length ? ', ...' : ''}; re-provision the tree (copy install) before any seat enters it`;
}

/** The whole question for a tree on disk: null, or the refusal naming its shared module files. */
export function treeSharedInodes(root) {
  return sharedInodeRefusal(sharedModuleFiles(moduleFarms(root).map(rel => ({ rel, dir: join(root, rel) }))));
}
