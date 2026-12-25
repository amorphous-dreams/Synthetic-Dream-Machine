/**
 * face-turn — the wear ladder: turns the worn face among the lit faces, and restores the prior mount on refusal.
 *
 * One decision for every vessel. A seat supplies the ports (its custody holder, its pūlama's lit set, its mount doors, its
 * composition, its shore) and never the logic, so the node and the browser refuse in one order with one set of words.
 */
import { faceWho } from "./face-who.js";

/** The composition's standing after a recompose: `refused` names why the sovereign composition fell to the floor instead. */
export interface FaceTurnStanding {
  readonly standing: string;
  readonly refused?: string;
}

/** The shore's flush, read for the wear: the seat's own reading `S` rides the answer whole. */
export interface FaceTurnShoreRead<S> {
  readonly reading: S;
  /** True where every island answered and none left a carrier unwritten. */
  readonly whole: boolean;
  /** One log line per island. */
  readonly lines: readonly string[];
  /** The lines of the islands that did not answer or left a carrier unwritten. */
  readonly strands: readonly string[];
  /** The faces whose carriers stayed unwritten, the worn face standing in for a carrier that names none. */
  readonly stuck: (worn: number | null) => readonly number[];
}

/** The mount doors: the worn face, and the mount exactly as it stands (`M`) for a rollback that restores it whole. */
export interface FaceTurnMount<M> {
  readonly worn: () => number | undefined;
  readonly read: () => M;
  readonly set: (face: number) => void;
  readonly restore: (mount: M) => void;
  /** NO MOUNT: the vessel stands at the floor. */
  readonly clear: () => void;
  /** Whether an opening chose the mount (a lock of that face slides it on) rather than a wear naming it. */
  readonly byOpening: () => boolean;
  readonly setByOpening: (value: boolean) => void;
}

export interface FaceTurnPorts<S, M> {
  readonly isUnlocked: () => boolean;
  readonly faceStanding: (ordinal: number) => Promise<{ readonly unlocked: boolean } | null>;
  /** THE LIT SET under a pūlama; absent where no pūlama holds this vessel's custody. */
  readonly litSet?: () => readonly number[];
  /** Tell the pūlama the worn face; absent with no pūlama. */
  readonly tellWorn?: (face: number) => Promise<unknown>;
  readonly mount: FaceTurnMount<M>;
  /** Stand the vessel under the mount as it reads now: a node turns its worn hat in place (`hat-turn`), a vessel without that road composes again. */
  readonly recompose: () => Promise<FaceTurnStanding>;
  /** Flush every shore while the face the wear leaves still stands mounted; absent or undefined where no shore stands. */
  readonly shoreFlush?: () => Promise<FaceTurnShoreRead<S> | undefined>;
  /** The refusal's words where a refused face holds saves in memory that this recompose would drop, else null. */
  readonly heldSaves: (act: string) => string | null;
  readonly standing: () => string;
  readonly onLog: (line: string) => void;
}

export type FaceTurnAnswer<S> =
  | ({ readonly op: "wear"; readonly face: number; readonly held: boolean; readonly already?: true; readonly switchRefused?: string; readonly wornAgain?: number; readonly shore?: S } & Partial<FaceTurnStanding>)
  | { readonly op: "wear"; readonly status: "error"; readonly errorMessage: string; readonly refusal: { readonly reason: string; readonly lit?: readonly number[]; readonly shore?: S } };

/**
 * WEAR CHOOSES THE FACE; UNLOCK OPENED IT. The face must stand open already (under a pūlama, LIT there: a face the pūlama holds
 * dark refuses `face-dark` by name, and `lares pulama light N` lights it from the operator's route); the mount
 * moves first, so the sovereign gate reads it, and the composition stands again with NO ward credential: a wear carries no ward
 * act, so a face that would need a fresh certificate at a new scope waits for an act that carries its own route. A wear whose
 * composition refuses wears the face it left, and the vessel key stays held either way: wear never opened it.
 *
 * Under a pūlama, a wear that stands (or finds the face worn already) tells the pūlama the ordinal, which it keeps in
 * memory and hands back to this vessel's next session. The wear answers without waiting on the tell, so a pūlama that
 * never answers holds no custody act behind it; a tell the pūlama refuses names itself and leaves the wear standing.
 *
 * A WEAR THAT TURNS THE FACE FLUSHES EVERY SHORE FIRST (`shoreFlush`), while the face it leaves still stands mounted. Where
 * the flush leaves a carrier unwritten, or an island gives no answer, the wear refuses `shore-unwritten` and names each one:
 * those records rest in the store, and their mirrors stay behind until the face goes worn again. The same frame carrying
 * `yes: true` turns anyway. Either answer carries the flush's reading (`shore`).
 */
export function faceTurnLadder<S, M>(ports: FaceTurnPorts<S, M>): (face: number, yes?: boolean) => Promise<FaceTurnAnswer<S>> {
  const { mount } = ports;
  return async (face: number, yes = false): Promise<FaceTurnAnswer<S>> => {
    const tellWorn = (): void => {
      if (!ports.tellWorn) return;
      ports.tellWorn(face).catch((e: unknown) => ports.onLog(`wear ${faceWho(face)}: the pūlama did not keep the worn face (${(e as { reading?: unknown }).reading ?? (e instanceof Error ? e.name : "refused")}); a restart wears the lowest face served`));
    };
    const refuse = (reason: string, errorMessage: string, extra: { readonly lit?: readonly number[]; readonly shore?: S } = {}): FaceTurnAnswer<S> => {
      ports.onLog(`wear ${faceWho(face)}: refused (${reason})`);
      return { op: "wear", status: "error", errorMessage, refusal: { reason, ...extra } };
    };
    if (!ports.isUnlocked()) return refuse("custody-locked", "this vessel holds no key: the CLI's `lares wear` dials its pūlama first; this wear frame opens nothing");
    const at = await ports.faceStanding(face);
    // UNDER A PŪLAMA A FACE STANDS LIT OR DARK THERE, and only a lit one wears: the session's faces that the pūlama holds open.
    if (ports.litSet && (!ports.litSet().includes(face) || at === null || !at.unlocked)) {
      const lit: number[] = [];
      for (const o of [...ports.litSet()].sort((x, y) => x - y)) if ((await ports.faceStanding(o))?.unlocked === true) lit.push(o);
      return refuse("face-dark", `the pūlama holds ${faceWho(face)} dark${lit.length > 0 ? ` (lit: ${lit.map((o) => faceWho(o)).join(", ")})` : ", and no face lit"}: \`lares pulama light ${face}\` lights it from your route`, { lit });
    }
    if (at === null || !at.unlocked) {
      return refuse("face-not-open", at === null
        ? `no face ${faceWho(face)} stands on this vessel`
        : `face ${faceWho(face)} stands shut: \`lares pulama light ${face}\` lights it from your route, then wear it`);
    }
    const before = mount.worn();
    // A wear that names the face already worn names it by choice: the mount reads as named, and a lock of that face never slides it on as an opening's mount slides.
    if (before === face) { mount.setByOpening(false); tellWorn(); return { op: "wear", face, held: true, already: true, standing: ports.standing() }; }
    // THE WEAR COMPOSES AGAIN, and the composition it leaves takes a refused face's saves held in memory alone with it: it
    // refuses first, by name, and no word turns it; `yes` speaks for the shore's flush and nothing else.
    const overSaves = ports.heldSaves(`wearing ${faceWho(face)} composes the vessel again, which`);
    if (overSaves !== null) return refuse("saves-held", overSaves);
    // THE ROLLBACK RESTORES THE MOUNT EXACTLY: a named face, the default rule, or NO MOUNT (never the default rule in NO MOUNT's place).
    const flushed = (await ports.shoreFlush?.()) ?? undefined;
    if (flushed !== undefined) {
      for (const line of flushed.lines) ports.onLog(`wear ${faceWho(face)}: ${line}`);
      if (!flushed.whole && !yes) {
        const stuck = flushed.stuck(before ?? null);
        const where = stuck.length > 0 ? `on ${stuck.map((f) => faceWho(f)).join(", ")}` : "on an island that did not answer";
        return refuse("shore-unwritten", `the shore's flush left records unwritten ${where} (${flushed.strands.join(" · ")}); they rest in the store, and their mirrors stay behind until a flush writes them (\`lares shore flush\`): wear again with yes=true to turn anyway`, { shore: flushed.reading });
      }
    }
    const priorMount = mount.read();
    const byOpeningBefore = mount.byOpening();
    mount.set(face);
    mount.setByOpening(false);
    ports.onLog(`wear: ${faceWho(face)} worn${before !== undefined ? ` (${faceWho(before)} before)` : ""}`);
    let stood: FaceTurnStanding;
    // A RECOMPOSE THAT THROWS puts the mount back on the face it left before the fault names itself to the caller.
    try { stood = await ports.recompose(); }
    catch (e) { mount.restore(priorMount); mount.setByOpening(byOpeningBefore); throw e; }
    const read = flushed !== undefined ? { shore: flushed.reading } : {};
    if (stood.refused === undefined) { tellWorn(); return { op: "wear", face, held: true, ...stood, ...read }; }
    mount.restore(priorMount);
    mount.setByOpening(byOpeningBefore);
    const back = await ports.recompose();
    if (back.refused !== undefined) {
      // A SECOND REFUSAL DROPS NO KEY: a wear opened no key, so the vessel stands at the floor with every key it held (NO MOUNT),
      // and the answer says so.
      mount.clear();
      const floor = await ports.recompose();
      ports.onLog(`the composition wearing ${faceWho(face)} did not stand, nor ${before !== undefined ? `${faceWho(before)} again` : "the mount before it"}; the vessel stands at the floor, every key held`);
      return { op: "wear", face, held: true, ...floor, switchRefused: stood.refused, ...read };
    }
    ports.onLog(`the composition wearing ${faceWho(face)} did not stand; ${before !== undefined ? `${faceWho(before)} worn again` : "no face named"}, the node key held`);
    return { op: "wear", face, held: true, ...back, switchRefused: stood.refused, ...(before !== undefined ? { wornAgain: before } : {}), ...read };
  };
}
