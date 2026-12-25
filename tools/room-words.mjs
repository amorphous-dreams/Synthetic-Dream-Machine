/**
 * A FINISHED ROOM HANDS ITS CONVERSATION OVER BEFORE IT BURNS. A lanai body writes its harness's session files inside its own room, the
 * only copy there, so the room's burn (`tools/porch-launch.mjs`) first copies them into the memory intake:
 *
 *   <house>/sensoriums/intake/<harness>/<room>/<the harness's own relative path>     bytes unchanged
 *   <house>/sensoriums/intake/<harness>/<room>/source.json                           written last: its presence says the room arrived whole
 *
 * Each file lands under a `.partial` name, renames, and reads back at its digest; a kept room is never written over, so a name that
 * stands takes a number behind it. Only session files cross: the sign-in link, the logs and the settings burn with the room. The words
 * stand raw and may hold a secret, so every folder opens to its owner alone, and the intake's reader does the scanning.
 */
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { copyFile, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

/** Where each harness keeps its session files under its config home. */
const HARNESS = { 'claude-cli': { name: 'claude', folder: 'projects' }, 'codex-cli': { name: 'codex', folder: 'sessions' } };
export const SOURCE_FILE = 'source.json';

const digest = async path => createHash('sha256').update(await readFile(path)).digest('hex');

/** Every file under `at`, as its path under the harness home: a transcript points at tool results kept beside it. A link never crosses. */
async function sessionFiles(home, at) {
  const found = [];
  for (const entry of await readdir(join(home, at), { withFileTypes: true }).catch(error => { if (error.code === 'ENOENT') return []; throw error; })) {
    const path = `${at}/${entry.name}`;
    if (entry.isDirectory()) found.push(...await sessionFiles(home, path));
    else if (entry.isFile()) found.push(path);
  }
  return found.sort();
}

/** The first free folder for this room: `<room>`, then `<room>-2` and on. `mkdir` alone claims it. */
async function claimRoom(parent, room) {
  await mkdir(parent, { recursive: true, mode: 0o700 });
  for (let n = 1; ; n++) {
    const at = join(parent, n === 1 ? room : `${room}-${n}`);
    try { await mkdir(at, { mode: 0o700 }); return at; } catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
}

/**
 * Copy one room's session files into the intake; answers where they stand, or null where the room holds none. A throw leaves no half
 * copy behind and the room untouched: the caller burns only after this returns.
 * `source`: `{ cap, stream, pet, model }`, what the launch knew.
 */
export async function keepWords(body, house, { cap, stream, pet = null, model = null }) {
  const harness = HARNESS[cap];
  if (!harness) throw new Error(`room-words: no session folder known for ${cap}`);
  const home = join(body, 'home'), room = basename(body), files = await sessionFiles(home, harness.folder);
  if (files.length === 0) return null;
  const at = await claimRoom(join(house, 'sensoriums', 'intake', harness.name), room);
  try {
    const digests = {};
    for (const path of files) {
      const kept = join(at, path), want = await digest(join(home, path));
      await mkdir(dirname(kept), { recursive: true, mode: 0o700 });
      await copyFile(join(home, path), `${kept}.partial`, constants.COPYFILE_EXCL);
      await rename(`${kept}.partial`, kept);
      if (await digest(kept) !== want) throw new Error(`room-words: ${path} reads other bytes than its room holds`);
      digests[path] = want;
    }
    // A subagent's file sits in a folder under its parent session, so the sessions read off the files no `subagents` folder holds.
    const sessions = files.filter(path => path.endsWith('.jsonl') && !path.includes('/subagents/')).map(path => basename(path, '.jsonl'));
    const source = { stream, pet, harness: harness.name, model, sessions, room, cwd: body, files: digests };
    await writeFile(join(at, `${SOURCE_FILE}.partial`), `${JSON.stringify(source, null, 2)}\n`, { mode: 0o600 });
    await rename(join(at, `${SOURCE_FILE}.partial`), join(at, SOURCE_FILE));
    return at;
  } catch (error) { await rm(at, { recursive: true, force: true }); throw error; }
}
