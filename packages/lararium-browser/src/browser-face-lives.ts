/**
 * browser-face-lives — the browser vessel's lit set: one mesh `faceLives` actor per sibling face, beside the face the boot wears.
 *
 * The node's shape (`open-node-vessel.ts`, `faceLife`), seated on what a browser holds. A sibling lights through its own proof
 * (`prove`, the mesh `joinedFaceAuth` over the browser's ports) and the daemon island's `lightFace`; it drops through the actor's
 * close, which tells the island (`dropFace`). The island's every open carries the lit siblings in its manifest (`joinedFaces`),
 * so a restart re-lights them from the entries their lights proved, held in memory, and nothing replays a seed (the holder runs
 * `faces: "manifest"`). The open answers the actors through `recomposed`, naming the faces it composed with.
 *
 * THE KEEPER'S CLOSE REACHES EVERY LIT FACE (B2c): each light reads its face's custody id (`custodyIdOf`, the face tree's), and
 * `closing` closes each lit sibling under the custody id the keeper names, through its actor, before the keeper locks the key.
 * EACH LIT SIBLING SEALS UNDER ITS OWN SESSION (B2b, `seal`): its light seats its own session in the vessel's one book before the
 * island lights it, its close drains its saves before its worker drops, and its teardown unseats it.
 */
import { faceLives, type FaceLit, type FaceLives } from "@lararium/mesh/face-lifecycle";
import type { JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import { hearthName } from "@lararium/mesh/hearth-roster";
import type { HatIslands } from "@lararium/tw5";

export interface BrowserFaceLivesSeat {
  /** The PersonaGroup the boot wears: its provider stands in the daemon manifest, never through an actor. */
  readonly mountedGroup: string | null;
  /** The face index's ordinal for a PersonaGroup this browser holds custody for, or null. */
  readonly ordinalOf: (group: string) => Promise<number | null>;
  /** Prove one sibling for a light: its gate input, or null where it stands shut or proves nothing. `live()` reads the light current. */
  readonly prove: (ordinal: number, live: () => boolean) => Promise<JoinedFaceAuth | null>;
  /** The daemon island as it stands now (the holder's facade). */
  readonly island: () => { lightFace(entry: JoinedFaceAuth): Promise<void>; dropFace(atomKey: string): Promise<void> };
  /** Each lit sibling's own daemon wiki island (`HatIslands`), once the pool stands. */
  readonly hats: () => HatIslands | undefined;
  /** Drop the worn face's provider from the island (its own lock's drop). */
  readonly dropMounted: () => Promise<void>;
  /** The custody id the keeper names a face's tree by (its two-phase close names it), or null where none stands. */
  readonly custodyIdOf: (group: string) => Promise<string | null>;
  /** Compose the island again (the holder's restart). */
  readonly restart: (reason: string) => Promise<unknown>;
  /** B2b ~ EACH LIT SIBLING SEALS UNDER ITS OWN SESSION: seat the proved sibling's own session (its place session in the one
   *  book) before the island lights it; drain its saves before its worker drops; unseat it at its teardown. */
  readonly seal?: {
    seat(entry: JoinedFaceAuth, live: () => boolean): Promise<void>;
    drain(group: string, ordinal: number): Promise<void>;
    unseat(group: string, why: string): Promise<void>;
  };
  readonly nonce: string;
  readonly log: (line: string) => void;
}

export interface BrowserFaceLives {
  /** The provider door (K19): the worn face answers `manifest`; any other face lights through its actor. */
  readonly provider: { lit(face: string): Promise<unknown>; drop(face: string, why: string): Promise<unknown> };
  /** The lit siblings' entries for the island's open; the set it names is the one `recomposed` answers. */
  joinedFaces(): JoinedFaceAuth[];
  /** The island stood again with the faces the last `joinedFaces` read named. */
  recomposed(): void;
  /** The PersonaGroups whose sibling actor reads lit now (the worn face rides the manifest, never this list). */
  litGroups(): string[];
  /** THE KEEPER NAMES A FACE CLOSING (its custody id): each lit sibling under it closes through its actor; answers at CLOSED. */
  closing(custodyId: string): Promise<void>;
  /** Close every sibling (the vessel's stand-down). */
  closeAll(reason: string): Promise<unknown>;
  readonly life: FaceLives;
}

export function browserFaceLives(seat: BrowserFaceLivesSeat): BrowserFaceLives {
  /** Each lit sibling's proved entry, from its light to its teardown: the island's next open composes from these alone. */
  const entries = new Map<number, JoinedFaceAuth>();
  let composedWith: ReadonlySet<number> = new Set();
  const life = faceLives({
    light: async (ordinal, _opening, live): Promise<FaceLit> => {
      const proved = await seat.prove(ordinal, live);
      if (!proved) throw new Error(`face h${ordinal} stands shut, or proves nothing here`);
      if (!live()) throw new Error(`face h${ordinal} closed while it lit`);
      const custody = await seat.custodyIdOf(proved.personaGroupId);
      // A light that faults takes down what it seated: no half-lit face stays among the hats.
      const undo = async (error: unknown): Promise<never> => { await seat.seal?.unseat(proved.personaGroupId, "its light did not finish"); throw error; };
      try { await seat.seal?.seat(proved, live); } catch (error) { return await undo(error); }
      // The hat reads lit here before its own door drains in the daemon island, so no word left for it meets a shut face.
      const hat = hearthName(proved.atom.key);
      seat.hats()?.stand(hat);
      try { await seat.island().lightFace(proved); }
      catch (error) { void seat.hats()?.rest(hat).catch(() => {}); return await undo(error); }
      entries.set(ordinal, proved);
      // A browser writes no folder, so the hat's island wakes at its first call.
      await seat.hats()?.light(hat, { holds: false });
      return { atomKey: proved.atom.key, custody };
    },
    // The hat's own island closes first: what it still holds becomes saves the drain seals.
    drainSaves: async (ordinal) => { const entry = entries.get(ordinal); if (!entry) return; await seat.hats()?.rest(hearthName(entry.atom.key)); await seat.seal?.drain(entry.personaGroupId, ordinal); },
    dropWorker: (_ordinal, atomKey) => seat.island().dropFace(atomKey),
    teardownHost: (ordinal, _opening, why) => {
      const entry = entries.get(ordinal);
      entries.delete(ordinal);
      return entry ? seat.seal?.unseat(entry.personaGroupId, typeof why === "string" ? why : "the face closes") : undefined;
    },
    recompose: async (reason) => { await seat.restart(reason); },
    log: seat.log,
  }, { nonce: seat.nonce });
  const ordinalOrRefuse = async (face: string): Promise<number> => {
    const ordinal = await seat.ordinalOf(face);
    if (ordinal === null) throw new Error(`face-not-held: this browser holds no custody for ${face}; join it here first`);
    return ordinal;
  };
  return {
    life,
    provider: {
      lit: async (face) => {
        if (face === seat.mountedGroup) return "manifest";
        const ordinal = await ordinalOrRefuse(face);
        if (await life.light(ordinal) === "refused") {
          throw new Error(`face-not-lit: face h${ordinal} did not light (${life.refusedCause(ordinal) ?? "its light refused"})`);
        }
        return "lit";
      },
      drop: async (face, why) => {
        if (face === seat.mountedGroup) { await seat.dropMounted(); return; }
        const ordinal = await seat.ordinalOf(face);
        if (ordinal !== null) await life.close(ordinal, why);
      },
    },
    joinedFaces: () => {
      const lit = life.lit().filter((ordinal) => entries.has(ordinal));
      composedWith = new Set(lit);
      return lit.map((ordinal) => entries.get(ordinal)!);
    },
    recomposed: () => life.recomposed(composedWith),
    litGroups: () => life.lit().flatMap((ordinal) => { const entry = entries.get(ordinal); return entry ? [entry.personaGroupId] : []; }),
    closing: async (custodyId) => {
      const under = life.lit().filter((ordinal) => life.custodyOf(ordinal) === custodyId);
      await Promise.all(under.map((ordinal) => life.close(ordinal, "the keeper closes it", { custody: custodyId })));
    },
    closeAll: (reason) => life.closeAll(reason),
  };
}
