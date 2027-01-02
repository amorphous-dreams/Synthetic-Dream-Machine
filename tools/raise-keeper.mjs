#!/usr/bin/env node
/**
 * raise-keeper: VULCAN'S HAND ON THE HOST (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise). A raise replaces the containers it stands, so
 * the hand that runs one stands outside them all: this keeper answers Vulcan's raise proposal (tools/vulcan-raise.mjs) and, once after
 * each raise, looks at the page that stands (tools/raise-look.mjs). Reading helpers stand elsewhere, in the stack's own `agathodaemon`
 * service (tools/agathodaemon-hand.mjs). The kernel's file events on the forge's shore pace it, and no clock decides.
 *
 *   LAR_ROOT=<house> node tools/raise-keeper.mjs            stand over the forge's shore; an unnamed house root refuses
 *   LAR_ROOT=<house> node tools/raise-keeper.mjs stand      what each raise's own tail runs (tools/lares-container.d/raise.sh `stand_raises`, no
 *     shim verb): it stops the keeper the house's owner record names (where it still lives), then starts ONE, detached, on the released
 *     CLI tree `cli/current` resolves to now (its `lares` rides `LARES_BIN`), its output in the run room's log.
 *
 * THE RAISE NEVER ENDS THE KEEPER THAT RUNS IT (raise-leaves-halves-begun): where the rite runs under this keeper's own raise hand, that
 * tail stands inside the keeper's own child, and stopping the keeper there would end the hand before the rite lands its halves. The
 * rite carries the hand's pid (`PORCH_RAISING`); a stand that reads the standing keeper's own pid there stops nothing and leaves
 * `run/porch/stand.owed`, and the keeper runs the stand itself once that ONE raise has answered (`yields`): a head that landed
 * meanwhile waits for the keeper that follows, so steady landings never hold an old keeper on the code it first loaded.
 *
 * ONE KEEPER PER HOUSE, BY THE FORGE'S OWNER LAW (`ownerRecord`: pid, start tick, host): a keeper claims `<house>/run/porch/keeper.owner`
 * as it starts, and refuses where the record names another keeper the kernel still holds. Its yin rides the next raise: the stand
 * replaces the owner record and truncates the log, and a dead keeper reads dark by its start tick, never by a clock.
 */
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { watchFolders } from '../packages/lararium-node/src/folder-watch.ts';
import { RAISE } from '../packages/lararium-tw5/src/raise/raise-proposal.ts';
import { porchShores, wakesMoved } from './agathodaemon-lanai.mjs';
import { PORCH_LOG, PORCH_OWNER, claimKeeper, guardKeeper, porchRun, keeperStanding, restandOwed, standOwed, standKeeper, stopKeeper } from './raise-stand.mjs';
import { startLook } from './raise-look.mjs';
import { refusedOn, whyOf } from './refused-on.mjs';
import { hostHands } from './vulcan-hands.mjs';
import { raiseKeeper, raiseMoved } from './vulcan-raise.mjs';

/** The raise hand as a shore event wakes it: a reconcile that rejects lands on the raise record, and the next whole one clears it. */
export function raiseHand({ reconcile, put, after, say = line => console.error(`vulcan-raise: ${line}`) }) {
  let refused = false;
  const once = async () => {
    await reconcile();
    if (refused) { await put(RAISE, { refused: '' }); refused = false; }
  };
  return () => once()
    .catch(error => { refused = true; return refusedOn(fields => put(RAISE, fields), 'raise-reconcile-broke', error, say); })
    .then(after)
    .catch(error => say(`the owed stand did not start (${whyOf(error)})`));
}

/** A shore event on the streams or on Vulcan's shrine wakes one raise reconcile; no clock decides. */
export const raiseWakes = filename => wakesMoved(filename) || raiseMoved(filename);
/** The checkout the keeper's own file rests in: the host checkout the raise hand reads its trunk and forge closure from. */
export const keeperCheckout = (keeper = fileURLToPath(import.meta.url)) => resolve(keeper, '..', '..');

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = (process.env.LAR_ROOT ?? '').trim();
  if (root === '') { console.error('raises: HouseRootUnnamed: name the house root: LAR_ROOT=<house> node tools/raise-keeper.mjs'); process.exitCode = 2; }
  // The keeper's pid on stdout where one stands by the kernel's word, else nothing: the shims' `down` names it (never the pid file alone).
  else if (process.argv[2] === 'standing') { const at = keeperStanding(resolve(root)); if (at.state === 'standing') console.log(at.pid); }
  // `rite down` stops the keeper first, so no raise starts under it.
  else if (process.argv[2] === 'stop') await stopKeeper({ house: resolve(root) });
  else if (process.argv[2] === 'stand') {
    const r = await standKeeper({ house: resolve(root) });
    if (r.deferred) console.error(`raises: keeper ${r.pid} runs this very raise, so it stands through it; it stands again on the new release once the raise has answered`);
    else if (r.dark) { console.error(`raises: dark (${r.dark}); its log rests at ${join(porchRun(resolve(root)), PORCH_LOG)}`); process.exitCode = 1; }
    else console.error(`raises: ${r.gone ? `keeper ${r.gone} read dark (gone); ` : ''}the keeper stands beside the raise (pid ${r.pid}${r.replaced ? `, replacing ${r.replaced}` : ''}; ${r.release ? `release ${r.release}` : 'no release cut: the host lares'}); its log rests at ${join(porchRun(resolve(root)), PORCH_LOG)}`);
  }
  else {
    const house = resolve(root), { shore } = porchShores(house).at(-1); // Vulcan's proposal rests on the forge's shore alone
    // THE ROOT SITES THE SHORE, NEVER THE DOOR: on the host, `lares` reaches the vessel's door with no house root named, and a
    // named root sends it looking for a host-run daemon (live, 2026-12-16: the answer put found no socket). The keeper reads the
    // root once for its shore and room; its answers take the host CLI's own road to the door.
    delete process.env.LAR_ROOT;
    const hands = hostHands({ checkout: keeperCheckout(), runDir: porchRun(house), house });
    const raise = raiseKeeper({ ...hands, yields: () => standOwed(house) });
    const raiseOnce = raiseHand({ reconcile: raise.reconcile, put: hands.put, after: () => restandOwed(house) });
    // THE CLAIM FOLLOWS THE WATCH: a keeper that will not stand never claims, so no stand reads it as standing.
    let watcher = null;
    try { watcher = watchFolders(shore, (_event, filename) => { if (raiseWakes(String(filename ?? ''))) raiseOnce(); }); }
    catch (error) { console.error(`raises: the shore ${shore} took no watch (${error.message}); stand the keeper again once the forge wiki projects there`); process.exitCode = 2; }
    const claim = watcher && claimKeeper(house, { release: (process.env.PORCH_RELEASE ?? '').trim() || null });
    if (claim?.ok) { guardKeeper(house); console.log(`raises: standing over ${shore}`); startLook({ house, checkout: keeperCheckout() }); raiseOnce(); }
    else if (claim) { watcher.close(); console.error(`raises: raise-keeper-stands: keeper ${claim.held.pid} holds this house's raises (${join(porchRun(house), PORCH_OWNER)}); one keeper per house, and the next raise replaces it`); process.exitCode = 2; }
  }
}
