/**
 * face-turn — chooses an open face and restores the prior mount on refusal.
 * heleuma="ha" module-ref="lar:///ha.ka.ba/lararium/node/source/face-turn" role="code-meme: turns and restores the worn face" source-file="packages/lararium-node/src/face-turn.ts"
 */
import { clearDaemonMount, daemonMountState, mountedFaceOrdinal, restoreDaemonMount, setMountedFace } from "./node-vessel-identity.js";
import { shoreFlushLines, shoreStuckFaces } from "./shore-verb.js";
import type { CustodyAnswer, CustodyFrameDeps, CustodyStanding } from "./custody-frames.js";
import { heldSavesRefusal } from "./custody-frames.js";

export function faceTurn(deps: CustodyFrameDeps, getMountByOpening: () => boolean, setMountByOpening: (value: boolean) => void): (face: number, yes?: boolean) => Promise<CustodyAnswer> {
  const { holder } = deps;
  /**
   * WEAR CHOOSES THE FACE; UNLOCK OPENED IT. The face must stand open already (under a pūlama, LIT there: a face the pūlama holds
   * dark refuses `face-dark` by name, and `lares pulama light N` lights it from the operator's route); the mount
   * moves first, so the sovereign gate reads it, and the composition stands again with NO ward credential: a wear is no ward
   * act, so a face that would need a fresh certificate at a new scope waits for an act that carries its own route. A wear whose
   * composition refuses wears the face it left, and the node key stays held either way: wear never opened it.
   *
   * Under a pūlama, a wear that stands (or finds the face worn already) tells the pūlama the ordinal, which it keeps in
   * memory and hands back to this vessel's next session. The wear answers without waiting on the tell, so a pūlama that
   * never answers holds no custody act behind it; a tell the pūlama refuses names itself and leaves the wear standing.
   *
   * A WEAR THAT TURNS THE FACE FLUSHES EVERY SHORE FIRST (`shoreFlush`), while the face it leaves still stands mounted. Where
   * the flush leaves a carrier unwritten, or an island gives no answer, the wear refuses `shore-unwritten` and names each one:
   * those records rest in the store, and their mirrors stay behind until the face is worn again. The same frame carrying
   * `yes: true` turns anyway. Either answer carries the flush's reading (`shore`).
   */
  return async (face: number, yes = false): Promise<CustodyAnswer> => {
    const tellWorn = (): void => {
      if (!deps.pulama) return;
      deps.pulama.tellWorn(face).catch((e: unknown) => deps.onLog(`wear h${face}: the pūlama did not keep the worn face (${(e as { reading?: unknown }).reading ?? (e instanceof Error ? e.name : "refused")}); a restart wears the lowest face served`));
    };
    const refuse = (reason: string, errorMessage: string, extra: object = {}): CustodyAnswer => {
      deps.onLog(`wear h${face}: refused (${reason})`);
      return { op: "wear", status: "error", errorMessage, refusal: { reason, ...extra } };
    };
    if (!holder.isUnlocked()) return refuse("custody-locked", "this vessel holds no key: the CLI's `lares wear` dials its pūlama first; this wear frame opens nothing");
    const at = await holder.faceStanding({ ordinal: face });
    // UNDER A PŪLAMA A FACE STANDS LIT OR DARK THERE, and only a lit one wears: the session's faces that the pūlama holds open.
    if (deps.pulama && (!deps.pulama.litSet().includes(face) || at === null || !at.unlocked)) {
      const lit: number[] = [];
      for (const o of [...deps.pulama.litSet()].sort((x, y) => x - y)) if ((await holder.faceStanding({ ordinal: o }))?.unlocked === true) lit.push(o);
      return refuse("face-dark", `the pūlama holds h${face} dark${lit.length > 0 ? ` (lit: ${lit.map((o) => `h${o}`).join(", ")})` : ", and no face lit"}: \`lares pulama light ${face}\` lights it from your route`, { lit });
    }
    if (at === null || !at.unlocked) {
      return refuse("face-not-open", at === null
        ? `no face h${face} stands on this vessel`
        : `face h${face} stands shut: \`lares pulama light ${face}\` lights it from your route, then wear it`);
    }
    const before = mountedFaceOrdinal();
    // A wear that names the face already worn names it by choice: the mount reads as named, and a lock of that face never slides it on as an opening's mount slides.
    if (before === face) { setMountByOpening(false); tellWorn(); return { op: "wear", face, held: true, already: true, standing: deps.standing() }; }
    // THE WEAR COMPOSES AGAIN, and the composition it leaves takes a refused face's saves held in memory alone with it: it
    // refuses first, by name, and no word turns it; `yes` speaks for the shore's flush and nothing else.
    const overSaves = heldSavesRefusal(deps.refusedHolds?.() ?? [], deps.pulama !== undefined, `wearing h${face} composes the vessel again, which`);
    if (overSaves !== null) return refuse("saves-held", overSaves);
    // THE ROLLBACK RESTORES THE MOUNT EXACTLY: a named face, the default rule, or NO MOUNT (never the default rule in NO MOUNT's place).
    const shore = (await deps.shoreFlush?.()) ?? undefined;
    if (shore !== undefined) {
      for (const line of shoreFlushLines(shore)) deps.onLog(`wear h${face}: ${line}`);
      if (!shore.whole && !yes) {
        const strands = shoreFlushLines(shore).filter((_, i) => { const part = shore.islands[i]!; return !part.answered || part.unwrittenCount > 0; });
        const stuck = shoreStuckFaces(shore, before ?? null);
        const where = stuck.length > 0 ? `on ${stuck.map((f) => `h${f}`).join(", ")}` : "on an island that did not answer";
        return refuse("shore-unwritten", `the shore's flush left records unwritten ${where} (${strands.join(" · ")}); they rest in the store, and their mirrors stay behind until a flush writes them (\`lares shore flush\`): wear again with yes=true to turn anyway`, { shore });
      }
    }
    const priorMount = daemonMountState();
    const byOpeningBefore = getMountByOpening();
    setMountedFace(face);
    setMountByOpening(false);
    deps.onLog(`wear: h${face} worn${before !== undefined ? ` (h${before} before)` : ""}; composing again`);
    let stood: CustodyStanding;
    // A RECOMPOSE THAT THROWS puts the mount back on the face it left before the fault names itself to the caller.
    try { stood = await deps.recompose(true); }
    catch (e) { restoreDaemonMount(priorMount); setMountByOpening(byOpeningBefore); throw e; }
    const read = shore !== undefined ? { shore } : {};
    if (stood.refused === undefined) { tellWorn(); return { op: "wear", face, held: true, ...stood, ...read }; }
    restoreDaemonMount(priorMount);
    setMountByOpening(byOpeningBefore);
    const back = await deps.recompose(true);
    if (back.refused !== undefined) {
      // A SECOND REFUSAL DROPS NO KEY: a wear opened no key, so the vessel stands at the floor with every key it held (NO MOUNT),
      // and the answer says so.
      clearDaemonMount();
      const floor = await deps.recompose(true);
      deps.onLog(`the composition wearing h${face} did not stand, nor ${before !== undefined ? `h${before} again` : "the mount before it"}; the vessel stands at the floor, every key held`);
      return { op: "wear", face, held: true, ...floor, switchRefused: stood.refused, ...read };
    }
    deps.onLog(`the composition wearing h${face} did not stand; ${before !== undefined ? `h${before} worn again` : "no face named"}, the node key held`);
    return { op: "wear", face, held: true, ...back, switchRefused: stood.refused, ...(before !== undefined ? { wornAgain: before } : {}), ...read };
  };

}
