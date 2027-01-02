#!/usr/bin/env node
/**
 * agathodaemon-hand: THE HOUSE'S DOOR FOR READING HELPERS, a service of the stack (docker-compose.surface.yml `agathodaemon`). It
 * answers each stream asking a body at the herm lanai by starting that body under its own witness, and closes the rooms nobody lives in
 * (agathodaemon-lanai.mjs). Docker brings it back after a restart of the machine; it holds no Docker right, no ssh key and no forge.
 *
 *   LAR_ROOT=<house> node tools/agathodaemon-hand.mjs          stand at the herm's and the forge's shores
 *   LAR_ROOT=<house> node tools/agathodaemon-hand.mjs bodies   the living rooms, comma-joined, or `-` (the raise asks inside it)
 *
 * NEW CODE, SAME PROCESS: a raise sends SIGHUP, and the hand runs its file again in place (`execve`). Its pid stands, so each witness and
 * body beneath it works on. Only a container replaced ends a body, and the raise holds that while a room lives (raise-plan.mjs).
 *
 * A SHORE NOT YET PROJECTED DARKENS NO OTHER: the hand watches the realm's folder until the wiki's own folder stands in it.
 */
import { existsSync, watch, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { watchFolders } from '../packages/lararium-node/src/folder-watch.ts';
import { closeRooms, porchKeeper, porchShores, wakesMoved } from './agathodaemon-lanai.mjs';
import { livingRooms, witnessBody } from './porch-launch.mjs';

const SELF = fileURLToPath(import.meta.url);

/** Hear one shore: its own tree where it stands, else the nearest folder above it until the shore appears. Answers a `close`. */
export function hearShore(shore, heard, { floor, say = line => console.error(`agathodaemon: ${line}`) } = {}) {
  let held = null, closed = false;
  const arm = () => {
    if (closed) return;
    held?.close(); held = null;
    if (existsSync(shore)) {
      held = watchFolders(shore, (_event, name) => { if (wakesMoved(String(name ?? ''))) heard(); });
      heard();
      return;
    }
    let at = resolve(shore, '..');
    while (!existsSync(at) && at !== floor) at = resolve(at, '..');
    // The watch stands before the read again, so a folder laid between the two gets heard.
    held = watch(at, arm);
    say(`${shore} stands nowhere yet; its first page wakes this hand`);
    if (existsSync(shore) || (at !== resolve(shore, '..') && existsSync(join(at, shore.slice(at.length + 1).split('/')[0])))) queueMicrotask(arm);
  };
  arm();
  return { close: () => { closed = true; held?.close(); } };
}

/** A body this hand starts stands inside the service's container, and its launch says so. */
const inRoom = (ask, at) => witnessBody({ ...ask, contained: true }, at);

/** Stand at every shore: each lost room closes first, then each open ask gets its body. `carried` holds, by shore, what this hand took before
 *  its code turned; `carry()` answers the same word, so a page that still reads `ask` (the house down, its put in the tray) wakes nobody twice. */
export async function standHand(house, { shores = porchShores(house), keep = porchKeeper, hear = hearShore, close = closeRooms, carried = {} } = {}) {
  await close(house, shores);
  const keepers = shores.map(at => [at.shore, keep({ ...at, house, launch: inRoom, carried: carried[at.shore] })]);
  const watches = keepers.map(([shore, keeper]) => hear(shore, () => void keeper.reconcile(), { floor: house }));
  return { watches, carry: () => Object.fromEntries(keepers.map(([shore, { taken, owed }]) => [shore, { taken: [...taken], owed: [...owed] }])) };
}

// The image reaches this file through a link (`/app/tools`), so the two names meet as real paths.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(SELF)) {
  const root = (process.env.LAR_ROOT ?? '').trim();
  if (root === '') { console.error('agathodaemon: HouseRootUnnamed: name the house root: LAR_ROOT=<house>'); process.exitCode = 2; }
  else if (process.argv[2] === 'bodies') console.log((await livingRooms(resolve(root))).join(',') || '-');
  else {
    const house = resolve(root);
    const word = process.argv[2]?.startsWith('carried=') ? process.argv[2].slice('carried='.length) : '{}';
    let stood = null;
    process.on('SIGHUP', () => {
      console.log('agathodaemon: takes its code again; every helper works on');
      process.execve(process.execPath, [process.execPath, SELF, `carried=${stood ? JSON.stringify(stood.carry()) : word}`], process.env);
    });
    // Words a sleeping house could not take rest in this service's own tray; a stand pours them.
    void import('../packages/lares-cli/dist/src/outbox-live.js').then(live => live.pourBeforeCall()).catch(error => console.error(`agathodaemon: the tray waits (${error?.message ?? error})`));
    stood = await standHand(house, { carried: JSON.parse(word) });
    console.log(`agathodaemon: stands at ${porchShores(house).map(at => at.shore).join(' and ')}`);
  }
}
