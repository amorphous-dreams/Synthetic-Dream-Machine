#!/usr/bin/env node
/**
 * porch-keeper: THE HERM PORCH'S STANDING KEEPER (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/lanai). kilo writes `place` onto
 * an owed stream and launches nothing; this keeper, on the host, answers each stream asking a body (`subscribable: om`, breathing
 * `ask`) at the herm lanai (or naming no place, the default summon place) by starting one doors-only body under its own witness (`witnessBody`),
 * and lands the breath ON THE STREAM through the house's door (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle).
 * It stands on the forge's own `shoreKeeper`: the kernel's file events on the shore's streams pace it, an answer that did not land
 * stays owed until the shore shows it, and no clock decides. One ask is taken once per `asked` moment.
 *
 * THE PORCH SPEAKS ISLANDS (lar:///ha.ka.ba/memory/rulings/who-at-island): its shore projects one space (a wiki), and the island
 * that space answers to rides each line it speaks (`lar://<island>/…`), so the body reads its stream there; the answer lands in
 * that island's space. Island petnames ride vessel-local today (the forge holds no island key yet): the island names its space.
 *
 *   LAR_ROOT=<house> node tools/porch-keeper.mjs [shore=<dir>] [island=<petname>]
 *     shore: one space's projection (default both: the herm's `realms/herm/wikis/herm`, where a summons naming no wiki rests and the
 *     Agathodaemon-Sprite places it, and the forge's `realms/forge/wikis/forge`, whose streams and raise proposals rest there);
 *     island: the island that one shore holds (default its `wikis/<slug>` segment, else `forge`). An unnamed house root refuses.
 *   LAR_ROOT=<house> node tools/porch-keeper.mjs stand
 *     THE PORCH STANDS BESIDE EACH RAISE (lar:///ha.ka.ba/memory/rulings/the-lanai-stands-beside-the-house): the raise's own tail
 *     (tools/lares-container.d/raise.sh `stand_porch`, no shim verb) runs this act on the host. It stops the keeper the house's
 *     owner record names (where it still lives), then starts ONE keeper, detached, on the released CLI tree `cli/current` resolves
 *     to now (its `lares` rides `LARES_BIN`), its output in the run room's log.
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
import { closeRooms, porchKeeper, porchShores, wakesMoved } from './agathodaemon-lanai.mjs';
import { PORCH_LOG, PORCH_OWNER, claimPorch, guardKeeper, porchRun, porchStanding, restandOwed, standOwed, standPorch, stopPorch } from './agathodaemon-stand.mjs';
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

/**
 * THE RAISE HAND STANDS BESIDE THE PORCH (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise): the keeper stands on the host, outside
 * the vessel, so it answers Vulcan's raise proposal too (tools/vulcan-raise.mjs). A shore event on the streams or on Vulcan's
 * shrine wakes one raise reconcile; no clock decides.
 */
export const raiseWakes = filename => wakesMoved(filename) || raiseMoved(filename);
/** The checkout the keeper's own file rests in: the host checkout the raise hand reads its trunk and forge closure from. */
export const keeperCheckout = (keeper = fileURLToPath(import.meta.url)) => resolve(keeper, '..', '..');

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
  const root = (process.env.LAR_ROOT ?? '').trim();
  if (root === '') { console.error('porch: HouseRootUnnamed: name the house root: LAR_ROOT=<house> node tools/porch-keeper.mjs'); process.exitCode = 2; }
  // The keeper's pid on stdout where one stands by the kernel's word, else nothing: the shims' `down` names it (never the pid file alone).
  else if (process.argv[2] === 'standing') { const at = porchStanding(resolve(root)); if (at.state === 'standing') console.log(at.pid); }
  // `rite down` stops the keeper first, so no raise starts under it.
  else if (process.argv[2] === 'stop') await stopPorch({ house: resolve(root) });
  else if (process.argv[2] === 'stand') {
    const r = await standPorch({ house: resolve(root) });
    if (r.deferred) console.error(`porch: keeper ${r.pid} runs this very raise, so it stands through it; it stands again on the new release once the raise has answered`);
    else if (r.dark) { console.error(`porch: dark (${r.dark}); its log rests at ${join(porchRun(resolve(root)), PORCH_LOG)}`); process.exitCode = 1; }
    else console.error(`porch: ${r.gone ? `keeper ${r.gone} read dark (gone); ` : ''}the keeper stands beside the raise (pid ${r.pid}${r.replaced ? `, replacing ${r.replaced}` : ''}; ${r.release ? `release ${r.release}` : 'no release cut: the host lares'}); its log rests at ${join(porchRun(resolve(root)), PORCH_LOG)}`);
  }
  else {
    const house = resolve(root), shores = porchShores(house, args);
    // THE ROOT SITES THE SHORE, NEVER THE DOOR: on the host, `lares` reaches the vessel's door with no house root named, and a
    // named root sends it looking for a host-run daemon (live, 2026-12-16: the answer put found no socket). The keeper reads the
    // root once for its shore and room; its answers and its bodies take the host CLI's own road to the door.
    delete process.env.LAR_ROOT;
    const keepers = shores.map(at => ({ ...at, keeper: porchKeeper({ ...at, house }), watcher: null }));
    const hands = hostHands({ checkout: keeperCheckout(), runDir: porchRun(house), house });
    const raise = raiseKeeper({ ...hands, yields: () => standOwed(house) });
    const raiseOnce = raiseHand({ reconcile: raise.reconcile, put: hands.put, after: () => restandOwed(house) });
    // THE CLAIM FOLLOWS THE WATCH: a keeper that will not stand never claims, so no stand reads it as standing.
    // Each shore wakes its own keeper; Vulcan's proposal rests on the forge's alone, and one shore still unprojected darkens no other.
    for (const at of keepers) {
      try { at.watcher = watchFolders(at.shore, (_event, filename) => { const moved = String(filename ?? ''); if (wakesMoved(moved)) void at.keeper.reconcile(); if (raiseWakes(moved)) raiseOnce(); }); }
      catch (error) { console.error(`porch: the shore ${at.shore} took no watch (${error.message}); stand the keeper again once the ${at.island} wiki projects there`); }
    }
    const standing = keepers.filter(at => at.watcher !== null);
    if (standing.length === 0) process.exitCode = 2;
    const claim = standing.length > 0 && claimPorch(house, { release: (process.env.PORCH_RELEASE ?? '').trim() || null });
    const held = claim?.ok === true;
    if (held) guardKeeper(house);
    else if (claim) { for (const at of standing) at.watcher.close(); console.error(`porch: porch-keeper-stands: keeper ${claim.held.pid} holds this house's porch (${join(porchRun(house), PORCH_OWNER)}); one keeper per house, and the next raise replaces it`); process.exitCode = 2; }
    if (held) { for (const at of standing) console.log(`porch: standing over ${at.shore} (island ${at.island})`); startLook({ house, checkout: keeperCheckout() }); raiseOnce(); await closeRooms(house, standing); await Promise.all(standing.map(at => at.keeper.reconcile())); }
  }
}
