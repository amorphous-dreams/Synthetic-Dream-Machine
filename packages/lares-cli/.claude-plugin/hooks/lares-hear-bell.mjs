/*
 * lares-hear-bell — THE BELL SAYS THAT SOMETHING MOVED, THE HOUSE SAYS WHAT (lar:///ha.ka.ba/memory/forge/owed/main-familiars-hear-the-house).
 * A main session no launcher started carries no `LARES_SUMMONED`; its title names its stream (`<pet>:familiar[@<host>]/<a.b.c>`).
 * Such a session hears by the one road every summoned body hears by, the house's doors. A door read costs seconds, and a session
 * makes over a thousand calls a day, so this bell first reads the shrine's projected files (about 2 ms): unmoved since the last
 * hearing, the hook asks nothing. No word is ever taken off those files; they hold one layer, and the house composes.
 *
 * A bell the house did not answer stays owed, and the next prompt asks again, never every call between. Where no file holds the
 * shrine (a home that projects nothing), each prompt asks.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const TITLE = /^(?:lar:\/\/)?([a-z0-9][a-z0-9-]{0,62}):familiar(?:@[^\s/]+)?\/([a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+)$/;

/** The stream mark a familiar's session title names, in the launch's own shape, or null. */
export function familiarMark(title) {
  const m = TITLE.exec(String(title ?? "").trim());
  return m === null ? null : `${m[1]}@lar:///ha.ka.ba/shrine/spirit/${m[1]}/${m[2]}`;
}

const entriesOf = (dir) => { try { return readdirSync(dir, { withFileTypes: true }); } catch { return []; } };

/** One digest over every file that holds a pet's shrine, in every face's daemon wiki under the house root; null where none does. */
export function shrineDigest(root, pet) {
  const hash = createHash("sha256");
  let files = 0;
  const add = (path) => { try { hash.update(`${path}\0`).update(readFileSync(path)).update("\0"); files += 1; } catch { /* a file mid-write rings at the next look */ } };
  const under = (dir) => {
    for (const e of entriesOf(dir).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (e.isDirectory()) under(join(dir, e.name));
      else if (!e.name.endsWith(".tmp")) add(join(dir, e.name));
    }
  };
  for (const face of entriesOf(join(root, "faces")).map((e) => e.name).sort()) {
    const spirits = join(root, "faces", face, "wikis", "daemon", "ha.ka.ba", "shrine", "spirit");
    add(join(spirits, `${pet}.mem`));
    under(join(spirits, pet));
  }
  return files === 0 ? null : hash.digest("hex");
}

/** What a session's bell last held: the digest the house answered for, and whether a later one still waits for its answer. */
export function readBell(path) {
  try {
    const b = JSON.parse(readFileSync(path, "utf8"));
    return { answered: typeof b?.answered === "string" ? b.answered : null, owed: b?.owed === true };
  } catch { return { answered: null, owed: false }; }
}

/** Whether this call asks the house. Pure. */
export function rings(bell, digest, event) {
  if (digest === null || bell.owed) return event === "UserPromptSubmit";
  return digest !== bell.answered;
}

/** Keep what the house did with a ring: its digest once answered, or the ring still owed. */
export function keepBell(path, bell, digest, answered) {
  const temp = `${path}.${process.pid}.tmp`;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(temp, JSON.stringify(answered ? { answered: digest, owed: false } : { ...bell, owed: true }));
  renameSync(temp, path);
}
