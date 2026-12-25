/**
 * THE PROJECTOR'S WIRING: `start` subscribes to the wiki's change events, opens the reconcile queue, hears each mirrored
 * bag's own store, and marks every root a mount scan finds (each mirror's own records, kāpae tombstones,
 * orphan flags and folders); `stop` ends the settle waits and drains the queue.
 * Heleuma ha: see lararium/mesh/disk-projector-start.
 */

import { isEffectRecordUri } from "@lararium/mesh/effect-record";
import { isFragmentTitle, looseUnder } from "@lararium/mesh/family";
import { CoalesceSeat } from "@lararium/mesh/nalu";
import { yieldToHost } from "@lararium/mesh/host-task";
import type { LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { wikiFamilyView } from "@lararium/tw5";
import type { TW5Engine } from "@lararium/tw5";
import type { ProjectorCore } from "./core.js";
import { mountsBag } from "./bases.js";
import { rootOf } from "./entries.js";
import type { OrphanWiki } from "./entries.js";
import { orphanFolderRoots } from "./orphans.js";
import { ownRecordMirrors } from "./reconcile.js";
import { movedSinceSettled, overFloorRoots } from "./settled.js";
import { vanished } from "./pending.js";
import type { BagMirrorConfig } from "../bag-paths.js";
import { wakeWaiters, reconcileWatched } from "./watches.js";

/** A look the scan asks: the next start scans again, so a stop may let it go (`shedLooks`). A change heard is no look: it stays owed. */
const LOOK = { repeats: true } as const;

/**
 * Subscribe to TW5 wiki change events and begin projecting.
 *
 * Architecture law (TW5 VM Primacy): only the IslandAdaptor subscribes
 * to Automerge stores. The disk projector subscribes to TW5 wiki change
 * events — the same surface that drives in-browser render. Bag provenance
 * reaches TW5 as the `$origin-bag` the nalu engine stamps from each change's
 * envelope; the projector reads it from the TW5 tiddler directly. `bag` is the
 * author's field and names nothing here.
 *
 * Returns an async unsubscribe that completes the running reconcile.
 */
export function start(core: ProjectorCore, tw5: TW5Engine): () => Promise<void> {
  core._tw5 = tw5;
  const wiki = tw5.$tw.wiki;
  // Group routing: a section's change belongs to its carrier root, which its title names (`root#/a/b` → `root`).
  const familyView = wikiFamilyView(wiki as never);
  // THE FRAGMENT TITLES BY ROOT, held as the wiki moves, so a look for loose titles reads one family and never the whole wiki.
  const placeFragment = (title: string): void => {
    if (!isFragmentTitle(title)) return;
    const root = rootOf(title), held = core.fragments.get(root);
    if (wiki.getTiddler(title) !== undefined) { if (held) held.add(title); else core.fragments.set(root, new Set([title])); }
    else if (held?.delete(title) && held.size === 0) core.fragments.delete(root);
  };

  // LEVEL-TRIGGERED (K8s reconciliation prior-art): every change is a NUDGE to
  // reconcile this carrier root against the CURRENT settled VM state — never an edge that
  // licenses a destructive action off a transient view. A MOVE's source-tombstone and
  // destination-add mark one root. Reconcile reads settled VM state, so the last owner is visible;
  // a mark during that read sets dirty and causes one more read when it completes.
  const gate = new CoalesceSeat<string>({
    run: (rootUri, signal) => reconcileWatched(core, rootUri, signal),
    yieldPort: yieldToHost,
    report: (error, rootUri) => console.error("[projector] reconcile failed", rootUri, error),
    now: () => performance.now(),
    ...(core.wave ? { wave: core.wave } : {}),
  });
  core.gate = gate;
  // NO FORM CUT. Every changed title reaches the gate — a `lar:` URI, `My Notes`, `$:/config/Foo`
  // alike. A `!title.startsWith("lar:")` filter here withheld a tiddler by the SHAPE OF ITS NAME,
  // which is the move canon already refused for hostful URIs, and it stood against the sync law:
  // what is allowed to sync by NOT sitting in a volatile layer shall sync, and what syncs into a
  // MIRRORED bag shall land on disk. THE RESIDENCY BAR IS THE ONLY BAR, and it lives one step
  // down in `reconcile`: a title whose `$origin-bag` names no mirror drops there. That covers the
  // volatile plane (never persisted, so never stamped), `$:/state/`, `$:/temp/`, `$:/boot/` and
  // drafts (the in-wiki cascade routes them to unmirrored bags), and `$:/core` (named withholding).
  // Each title change is one queue mark and a `getTiddler` + one field read — the reconcile is
  // level-triggered and idempotent, so a nudge that resolves to no mirror costs exactly that.
  const handler = (changes: Record<string, unknown>) => {
    core.measure.changeEvents++;
    core.measure.lastChangeAt = performance.now();
    core.measure.holdsSinceChange = 0;
    core.measure.wroteSinceChange = false;
    const roots = new Set<string>();
    for (const title of Object.keys(changes)) {
      const root = rootOf(title);
      roots.add(root);
      placeFragment(title);
      // A call that came or went moves a section between its carrier and its own file: the root's next reconcile looks (`reconcileOrphans`).
      if (core.fragments.has(root) || isFragmentTitle(title)) core.orphanSuspects.add(root);
    }
    for (const rootUri of roots) gate.mark(rootUri);
    wakeWaiters(core, roots);
  };
  wiki.addEventListener?.("change", handler);
  core.drawnBy = core.renderDigest?.() ?? null;
  const ownUnsubs: Array<() => void> = [];
  // A START LOOKS AT WHAT MOVED (`settled.ts`): where the folder's own git names the heads a bag's files settled at, this start
  // looks at the titles its document moved since, the carriers the floor half answers, and the files that left disk. A bag no commit
  // vouches for gets the whole look below. Each bag is asked once, as it is first heard.
  const settled = new Map<BagMirrorConfig, readonly string[] | null>(), floorLooks: Promise<void>[] = [];
  const movedIn = (mirror: BagMirrorConfig): readonly string[] | null => {
    let moved = settled.get(mirror);
    if (moved === undefined) {
      settled.set(mirror, moved = movedSinceSettled(core, mirror));
      if (moved !== null) {
        const roots = new Set(moved.map(rootOf));
        for (const root of roots) gate.mark(root, LOOK);
        floorLooks.push(overFloorRoots(core, mirror.bagId).then((half) => {
          for (const root of half) { roots.add(root); gate.mark(root, LOOK); }
          console.log(`[projector] start: ${mirror.bagId} settled at its last close; ${roots.size} carrier(s) get a look`);
        }));
      }
    }
    return moved;
  };
  // EACH ORDINARY MIRROR READS ITS OWN BAG TOO. The resolved view hides a record a higher layer shadows, and a record
  // whose change notice never reached the view (a crash between its sealed write and the notification) stands in the
  // bag alone; enumerating the bag's own titles, and hearing its own changes, marks every such carrier root. A bag that joins
  // the composition later is heard from its join (`hearBags`).
  const heard = new Set<BagMirrorConfig>(), shadowed = new Set<BagMirrorConfig>();
  core.hearBags = () => {
    const scans: Promise<void>[] = [core.ownScan];
    for (const mirror of ownRecordMirrors(core)) {
      if (heard.has(mirror)) continue;
      heard.add(mirror);
      const store = core.bagStore!(mirror.bagId)!;
      ownUnsubs.push(store.subscribe((change) => gate.mark(rootOf(change.title))));
      if (movedIn(mirror) !== null) continue;
      scans.push(store.listVisible().then((titles) => {
        for (const title of titles) gate.mark(rootOf(title), LOOK);
      }));
    }
    // A KĀPAE STANDING IN A MIRROR'S BAG WRITES ITS SHADOW AS THE BAG IS HEARD. `listVisible` hides a tombstone, and a mirror root that
    // stood up after the kāpae rose (a face's planes moving to `faces/<pet name>/`, a re-pour into a fresh root) never heard
    // the change that wrote the shadow, so the bag's own tombstones mark their roots: each settles its shadow where it sites.
    for (const mirror of core.mirrors) {
      const store = core.bagStore?.(mirror.bagId) as (LarTiddlerStore & { listTombstoned?: () => string[] }) | null | undefined;
      if (shadowed.has(mirror) || !store) continue;
      shadowed.add(mirror);
      if (typeof store.listTombstoned !== "function" || movedIn(mirror) !== null) continue;
      for (const title of store.listTombstoned()) if (!isEffectRecordUri(title)) gate.mark(rootOf(title), LOOK);
    }
    core.ownScan = Promise.all([...scans, ...floorLooks.splice(0)]).then(() => {});
  };
  core.hearBags();
  // The scan follows subscription in this synchronous turn. The gate starts in a microtask and
  // yields between roots, so a mounted seed receives a complete, paced projection pass.
  // Every title, system titles included: the residency bar below is the only bar (`getTiddlers`
  // answers non-system titles alone).
  const titles = (wiki as unknown as { allTitles?: () => string[] }).allTitles?.() ?? [];
  const roots = new Set<string>();
  for (const title of titles) roots.add(rootOf(title));
  for (const rootUri of roots) {
    const fields = wiki.getTiddler?.(rootUri)?.fields as Record<string, unknown> | undefined;
    const bagId = fields?.["$origin-bag"];
    if (typeof bagId === "string" && core.mirrors.some((mirror) => mirror.bagId === bagId && movedIn(mirror) === null)) gate.mark(rootUri, LOOK);
  }
  // AN UNSETTLED BAG'S OWN BASES GET THE WHOLE LOOK TOO: a root the view answers from another bag, whose file still rests in this
  // mirror, stands in neither scan above.
  const unsettledBags = new Set(core.mirrors.filter((mirror) => mountsBag(core, mirror.bagId) && movedIn(mirror) === null).map((mirror) => mirror.bagId));
  if ([...settled.values()].some((moved) => moved !== null)) for (const uri of vanished(core)) gate.mark(uri, LOOK);
  if (unsettledBags.size > 0) for (const { bagId, uri } of core.syncedTree.entries()) if (unsettledBags.has(bagId) && roots.has(uri)) gate.mark(uri, LOOK);
  core.ownScan = Promise.all([core.ownScan, ...floorLooks.splice(0)]).then(() => {});
  // A START LOOKS FOR LOOSE TITLES ONCE, and at every folder a mirror still holds, so a section called again while nothing watched
  // gives its file back.
  if (typeof (wiki as { allTitles?: unknown }).allTitles === "function") for (const title of (wiki as unknown as OrphanWiki).allTitles()) placeFragment(title);
  for (const [rootUri, titles] of core.fragments) if (looseUnder(familyView, rootUri, titles).length > 0) { core.orphanSuspects.add(rootUri); gate.mark(rootUri); }
  for (const rootUri of orphanFolderRoots(core)) { core.orphanSuspects.add(rootUri); gate.mark(rootUri); }
  return async () => { wiki.removeEventListener?.("change", handler); for (const unsub of ownUnsubs) unsub(); await core.ownScan; await core.stop(); };
}

/**
 * THE STOP TAKES NO NEW WORK, THEN TELLS THE RUNNING RECONCILE TO END. The gate's settle drops every queued root, admits no
 * mark, and aborts the signal each running reconcile holds; the stop waits on that telling and on no clock. The signal rides
 * the reconcile into each flush, which reads it after every await and before any settle, write or unlink. A reconcile that
 * still never observes it (it sits at an await the signal cannot reach: a seal or a store standing down beneath it, the
 * joint) is left behind by the gate and named here: its record rests in the store, and the next start marks every root of
 * each mirror again, so the mirror catches up there. Answers the roots the cancellation left running (empty where each
 * ended itself).
 */
export async function stop(core: ProjectorCore, warn: (line: string) => void = console.warn): Promise<string[]> {
  core.stopping = true;
  wakeWaiters(core);
  const gate = core.gate;
  let left: string[] = [];
  if (gate) {
    left = await gate.settle();
    if (left.length > 0) {
      warn(`[projector] stop: ${left.length} reconcile(s) cancelled mid-run (${left.slice(0, 3).join(", ")}${left.length > 3 ? ", …" : ""}); the stop goes on, each record rests in the store, and the next start projects it`);
    }
  }
  core.writing.clear();
  return left;
}
