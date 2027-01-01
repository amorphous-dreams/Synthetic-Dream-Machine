import {
  PromoteRefused, promoteClass, promoteRuns, promoteDigest, promoteEdgeKey, promotePreloadBytes,
  ledgerCommit, ledgerUnpromote, ledgerDecideOrphan, reconcilePromotions, verifyPromotionEntries, isWardBoundWiki, signPromotionWard,
  type PromoteWho, type PromotionLedger, type PromotionTombstone, type PromotionWardFace,
} from "./promote.js";
import { kapaeNoteArrival, kapaeBootSet, kapaeStanding, type KapaeLocal } from "./promote-kapae.js";
import { promoteDropKey, type PromoteBoardReading } from "./promote-board.js";

export type PromoteItem = { title: string; text: string; fields: Readonly<Record<string, string>>; revision: string; origin: { seat: string; device: string; session: string } };
/**
 * A device-local entry. `update` is the ONE atomic read-compute-write: the store's own hold (a custody holder, a keystore lock) runs `fn`
 * over the standing value and writes what it answers, so two commits never lose each other. A store without it takes the door's
 * serial queue (one chain per store object), which serves one process holding one store.
 */
export type Store<T> = { read(): Promise<T>; write(value: T): Promise<void>; update?(fn: (standing: T) => T): Promise<T> };
const chains = new WeakMap<object, Promise<unknown>>();
export async function mutate<T>(store: Store<T>, fn: (standing: T) => T): Promise<T> {
  if (store.update) return store.update(fn);
  const turn = (chains.get(store) ?? Promise.resolve()).then(async () => { const next = fn(await store.read()); await store.write(next); return next; });
  chains.set(store, turn.catch(() => undefined));
  return turn;
}
export type PromotionPorts = {
  wiki: string; ledger: Store<PromotionLedger>; local: Store<KapaeLocal>;
  items(): Promise<readonly PromoteItem[]>; board(): Promise<PromoteBoardReading>;
  /**
   * The promoted code's CAS. `release`, where given, hears the whole digest set the ledger names after each turn (a commit, a
   * supersession, an unpromote, an orphan's drop), so the body home lets go each body the ledger stopped pinning (RELEASE FOLLOWS
   * THE PIN, `held-git.ts`).
   */
  cas: { put(digest: string, bytes: Uint8Array): void | Promise<void>; pin(digest: string): void | Promise<void>; release?(live: readonly string[]): unknown };
  who: PromoteWho;
  /**
   * THE WARD (seat-harness#/the-ward). A commit in the ward-bound wiki (the herm) signs its entry as the face
   * root through `wardSigner`, which opens the root under a fresh ward unlock for this act; absent, such a commit refuses
   * `ward-needs-fresh-unlock`. Boot reads each bound entry's signature against `face`'s grant; absent, every bound entry voids.
   */
  wardSigner?: () => Promise<{ readonly key: string; sign(bytes: Uint8Array): Promise<string> }>;
  face?: PromotionWardFace;
  /**
   * THE DROP FLOOR (road `L23`). Every bound entry that leaves the ledger (a drop, an orphan dropped, an entry a newer commit replaced)
   * lands as a drop on the face-private board, signed by this device's atom (a brake, so it fails safe), because the ledger's own
   * tombstone rests in a custody entry a writer of unlocked custody can strip. Absent or failing, a bound drop still leaves the ledger
   * and that verb refuses `promote-floor-unlanded` after it; a tombstone an earlier verb owed lands best-effort at the next verb and at
   * boot, and never makes an unrelated verb throw.
   */
  landDrops?: (tombstones: readonly PromotionTombstone[]) => Promise<unknown>;
  /**
   * THE OWNER: this device's atom key, the ledger a ward signature binds (`promotionWardBytes`) and the signer whose drops floor it.
   * Absent, a bound commit refuses `promote-owner-absent` and every bound entry voids `ward-floor-unread` at boot.
   */
  owner?: string;
};

export function promotions(ports: PromotionPorts) {
  const { wiki } = ports;
  const tombKey = (t: PromotionTombstone) => promoteDropKey(t.wiki, t.digest, t.seq);
  /**
   * The brake runs first: the ledger drops the entry, then every tombstone it holds lands on the board (the board door skips what it
   * already names). Only a tombstone THIS verb wrote refuses by name when its floor cannot land; one an earlier verb owed waits for the
   * next verb or boot, so a failed board write never makes an unrelated verb throw after its ledger write.
   */
  const floored = async (before: PromotionLedger, next: PromotionLedger): Promise<void> => {
    const tombstones = next.dropped ?? [];
    if (tombstones.length === 0) return;
    const was = new Set((before.dropped ?? []).map(tombKey)), fresh = tombstones.filter((t) => !was.has(tombKey(t)));
    try {
      if (!ports.landDrops) throw new Error("no board door lands the floor here");
      await ports.landDrops(tombstones);
    } catch (e) {
      if (fresh.length > 0) throw new PromoteRefused("promote-floor-unlanded", `the ledger dropped the bound entry; its board floor did not land (${e instanceof Error ? e.message : String(e)}); the next verb or boot lands it`);
    }
  };
  /** One atomic ledger turn that also hands back the ledger it turned from; the CAS then releases what the turned ledger stopped naming. */
  const turn = async (fn: (standing: PromotionLedger) => PromotionLedger): Promise<{ before: PromotionLedger; next: PromotionLedger }> => {
    let before: PromotionLedger = { seq: 0, entries: [] };
    const next = await mutate(ports.ledger, (standing) => { before = standing; return fn(standing); });
    await ports.cas.release?.(next.entries.map((entry) => entry.digest));
    return { before, next };
  };
  const own = (ledger: PromotionLedger) => ledger.entries.filter(entry => entry.wiki === wiki);
  const states = (entries: ReturnType<typeof own>, items: readonly PromoteItem[]) => reconcilePromotions(entries, (_wiki, title) => {
    const item = items.find(i => i.title === title); return item ? promoteDigest(item) : null;
  });
  const shadows = (edges: ReadonlySet<string>) => [...edges].filter(e => e.startsWith(`${wiki}\n`)).sort();
  return {
    /**
     * Whether the panel has nothing to show of this wiki but code it simply runs. The ledger and the board answer that, both small; only
     * the herm, where code waits for a hand, reads its pages for it.
     */
    async quiet(): Promise<boolean> {
      const [ledger, board] = await Promise.all([ports.ledger.read(), ports.board()]);
      if (own(ledger).length > 0 || [...board.shadowed(wiki)].length > 0) return false;
      return !isWardBoundWiki(wiki) || (await ports.items()).every((item) => promoteClass(item).length === 0);
    },
    async list() {
      const [ledger, items, board] = await Promise.all([ports.ledger.read(), ports.items(), ports.board()]);
      const ownEntries = own(ledger), shadowed = board.shadowed(wiki), prepared = board.prepared(wiki);
      const entries = states(ownEntries, items).map(({ entry, state, head }) => {
        let classes: ReturnType<typeof promoteClass> = [];
        try {
          const fields: unknown = JSON.parse(entry.bytes);
          if (fields && typeof fields === "object" && !Array.isArray(fields) && Object.values(fields).every(value => typeof value === "string")) classes = promoteClass({ title: entry.title, text: "", fields: fields as Record<string, string> });
        } catch { /* A malformed entry carries no readable classes. */ }
        return { wiki, digest: entry.digest, title: entry.title, revision: entry.revision, state, ...(head === undefined ? {} : { head }), classes, shadowed: shadowed.has(entry.digest) };
      });
      const waiting = items.flatMap(item => {
        const classes = promoteClass(item), digest = promoteDigest(item);
        if (!classes.length || ownEntries.some(entry => entry.digest === digest)) return [];
        const prep = prepared.find(p => p.digest === digest);
        return [{ title: item.title, digest, revision: item.revision, classes, origin: item.origin, ...(prep ? { prepared: prep } : {}) }];
      });
      // ONLY THE HERM HOLDS CODE BACK (memory-stage#/promote): there a tiddler waits for a hand. In every other wiki the same tiddler runs, so it
      // reads as running, and a hand may set it aside.
      const held = isWardBoundWiki(wiki), running = held ? [] : waiting.filter((item) => items.some((one) => one.title === item.title && promoteRuns(one)))
        .map((item) => ({ ...item, shadowed: shadowed.has(item.digest) }));
      return { entries, waiting: held ? waiting : [], running, shadowed: [...shadowed].sort() };
    },
    async promote({ digest }: { digest: string }) {
      if (ports.who.kind !== "hand") throw new PromoteRefused("promote-needs-hand", "a hand must decide");
      const item = (await ports.items()).find(i => promoteDigest(i) === digest);
      if (!item) throw new PromoteRefused("promote-unknown", "no item carries the digest");
      // Refuse before any CAS byte lands; the bytes ride under their digest, so a repeat costs nothing; the ledger takes the entry atomically.
      // A BOUND COMMIT STEPS PAST ITS OWN EDGE'S DROPS: a ledger a custody write reset would hand it a seq this device's drop of the
      // same (wiki, digest) names, and the ward's signature over it would read as the dropped one. Only that edge's drops move it, so
      // no drop of another edge, however far its seq, moves the ledger. No owner or no board read, no bound commit.
      let dropped: ReadonlySet<string> = new Set();
      if (isWardBoundWiki(wiki)) {
        if (!ports.owner) throw new PromoteRefused("promote-owner-absent", `a commit in ${wiki} binds its device's atom into the ward signature, and none rides this door`);
        try { dropped = (await ports.board()).droppedBy(ports.owner); }
        catch (e) { throw new PromoteRefused("promote-floor-unread", `a commit in ${wiki} reads this device's drops first, and the board did not read (${e instanceof Error ? e.message : String(e)})`); }
      }
      const atFloor = (l: PromotionLedger): PromotionLedger => {
        let seq = l.seq;
        while (dropped.has(promoteDropKey(wiki, digest, seq + 1))) seq += 1;
        return seq === l.seq ? l : { ...l, seq };
      };
      const standing = atFloor(await ports.ledger.read());
      ledgerCommit(standing, { wiki, digest, item, revision: item.revision }, ports.who);
      // A BOUND COMMIT SIGNS ITS OWN ENTRY: the face root, opened under the ward for this act, over (wiki, digest, the seq it lands at).
      let wardSig: Awaited<ReturnType<typeof signPromotionWard>> | undefined;
      if (isWardBoundWiki(wiki)) {
        if (!ports.wardSigner) throw new PromoteRefused("ward-needs-fresh-unlock", `a commit in ${wiki} is a ward act: it signs under a fresh unlock of the face's ward, and none rides this act`);
        let signer: Awaited<ReturnType<NonNullable<PromotionPorts["wardSigner"]>>>;
        try { signer = await ports.wardSigner(); }
        catch (e) { const m = e instanceof Error ? e.message : String(e); throw new PromoteRefused(/^ward-[a-z-]+/.exec(m)?.[0] ?? "ward-needs-fresh-unlock", m); }
        wardSig = await signPromotionWard({ wiki, digest, seq: standing.seq + 1, owner: ports.owner! }, signer);
      }
      await ports.cas.put(digest, promotePreloadBytes(item)); await ports.cas.pin(digest);
      const { before, next: ledger } = await turn((now) => {
        // The signature names the seq it was made for: a ledger that moved meanwhile refuses, and the hand commits again.
        if (wardSig && atFloor(now).seq !== standing.seq) throw new PromoteRefused("promote-ledger-moved", "the ledger moved while the ward signed; commit again");
        return ledgerCommit(atFloor(now), { wiki, digest, item, revision: item.revision, ...(wardSig ? { wardSig } : {}) }, ports.who);
      });
      await floored(before, ledger);
      return ledger.entries[ledger.entries.length - 1]!;
    },
    async unpromote({ digest }: { digest: string }) { const { before, next } = await turn((standing) => ledgerUnpromote(standing, { wiki, digest }, ports.who)); await floored(before, next); },
    async decideOrphan({ digest, decision }: { digest: string; decision: "keep" | "drop" }) { const { before, next } = await turn((standing) => ledgerDecideOrphan(standing, { wiki, digest }, decision, ports.who)); await floored(before, next); },
    async boot() {
      const [ledger, local] = await Promise.all([ports.ledger.read(), ports.local.read()]);
      let edges: ReadonlySet<string>, readings: ReturnType<typeof states> = [];
      let board: PromoteBoardReading | null;
      let itemsError: unknown = null;
      try { board = await ports.board(); } catch { board = null; }
      if (board) {
        let standingEdges: ReadonlySet<string> = new Set();
        await mutate(ports.local, (standing) => { standingEdges = kapaeStanding(standing, board); return kapaeNoteArrival(standing, standingEdges, new Set()).local; });
        edges = standingEdges;
        // The enumeration serves the hand's reconciliation report ONLY: a rejection never reaches the runnable entries below (ledger verify
        // and the brake decide those), and rides out by name for the caller to report. A wiki with no approval has nothing to reconcile, and
        // its pages stay unread: they may weigh tens of megabytes.
        const entries = own(ledger);
        if (entries.length > 0) try { readings = states(entries, await ports.items()); } catch (error) { itemsError = error; }
      } else { edges = kapaeBootSet(local, null); }
      // THE DROP FLOOR: this device's drops on the board void a replayed bound entry whatever the ledger's plaintext says; no board or no
      // owner, no bound entry runs.
      const owner = ports.owner;
      const floor = board && owner ? { owner, dropped: () => board!.droppedBy(owner) } : null;
      const { verified, voided } = verifyPromotionEntries(own(ledger), ports.face, ledger, floor);
      // A TOMBSTONE AN EARLIER VERB OWED lands now, best-effort: boot never waits on it, and the promise rides out for a witness.
      const owed = ledger.dropped ?? [];
      const floorLanded: Promise<void> = owed.length > 0 && ports.landDrops ? ports.landDrops(owed).then(() => undefined, () => undefined) : Promise.resolve();
      const runnable = verified.filter(entry => !edges.has(promoteEdgeKey(wiki, entry.digest)));
      for (const entry of runnable) { await ports.cas.put(entry.digest, new TextEncoder().encode(entry.bytes)); await ports.cas.pin(entry.digest); }
      return { floorLanded, itemsError, pluginCids: runnable.map(entry => entry.digest), voided, orphans: readings.filter(r => r.state === "orphaned").map(r => r.entry.digest), updateWaits: readings.filter(r => r.state === "update-waits").map(r => r.entry.digest), shadowed: shadows(edges) };
    },
  };
}
