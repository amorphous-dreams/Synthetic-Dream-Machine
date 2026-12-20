/* lares-hear-disk — THE EAR READS ONLY DISK (lar:///ha.ka.ba/kina/the-ear-waits-on-the-house): each wiki's projected `.tid`/`.mem` files, no child
 * spawned; the cursor rests in `<root>/run/ear/`, written by rename after the block is composed. */
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const entriesOf = (dir) => { try { return readdirSync(dir, { withFileTypes: true }); } catch { return []; } };

function tidOf(path) {
  try {
    const raw = readFileSync(path, "utf8");
    const cut = raw.indexOf("\n\n");
    const fields = {};
    for (const line of (cut < 0 ? raw : raw.slice(0, cut)).split("\n")) { const i = line.indexOf(":"); if (i > 0) fields[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
    return { ...fields, text: cut < 0 ? "" : raw.slice(cut + 2) };
  } catch { return null; }
}

const tidsUnder = (dir) => entriesOf(dir).flatMap((e) => (e.isDirectory() ? tidsUnder(join(dir, e.name)) : e.name.endsWith(".tid") ? [tidOf(join(dir, e.name))] : []));

const wikisOf = (root, recipe) => ["faces", "realms"].flatMap((k) => entriesOf(join(root, k)).map((e) => join(root, k, e.name, "wikis", recipe ?? "daemon")));

export function diskDoors(root) {
  if (root === null) return { read: () => null, write() {} };
  const cursor = (title) => join(root, "run", "ear", `${title.replace(/[^a-z0-9-]+/gi, "_")}.json`);
  const rel = (title) => title.replace(/^lar:\/\/[^/]*\//, "");
  return {
    read(filter, recipe) {
      const wikis = wikisOf(root, recipe);
      const out = {};
      const take = (r) => { if (r !== null && typeof r.title === "string") out[r.title] = r; };
      for (const [, kind, arg] of filter.matchAll(/\[(\[|prefix\[|field:msg-to\[)([^\]]*)\]/g)) {
        if (kind === "[") {
          try { out[arg] = { title: arg, text: readFileSync(cursor(arg), "utf8") }; } catch { /* no cursor file: a record */ }
          for (const w of wikis) {
            take(tidOf(join(w, `${rel(arg)}.tid`)));
            try { out[arg] = { title: arg, text: readFileSync(join(w, `${rel(arg)}.mem`), "utf8") }; } catch { /* a record, not a .mem */ }
          }
        } else if (kind === "prefix[") {
          for (const w of wikis) tidsUnder(join(w, rel(arg))).forEach(take);
        } else {
          const pet = /shrine\/spirit\/([a-z0-9-]+)/.exec(arg)?.[1] ?? arg;
          for (const w of wikis) tidsUnder(join(w, "ha.ka.ba", "shrine", "spirit", pet)).filter((r) => r?.["msg-to"] === arg).forEach(take);
        }
      }
      return out;
    },
    write(title, text) {
      const path = cursor(title);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(`${path}.${process.pid}.tmp`, text);
      renameSync(`${path}.${process.pid}.tmp`, path);
    },
  };
}
