/**
 * lit-face-projections — EVERY LIT FACE PROJECTS ITS OWN WRITES (course item sibling-writes-wait-unprojected).
 *
 * The daemon island projects the worn face's records through the projector its boot mounts. A sibling that stands lit beside it
 * writes into its OWN documents, through its own engine (`face-engine`); without a projector of its own those writes rested in
 * the vessel alone until the face was worn again. This seat keeps one projection per lit face, mounted by the shore (keyhive
 * stays fs-blind: the node entry mounts the projector over the face's engine, under the mirror grants the vessel named for that
 * face alone):
 *
 *   · a face lights carrying its own grants → its projection mounts over its own engine;
 *   · a face that carries no grant (no pet name, no folder), or whose engine composes none (a shut face) → nothing mounts;
 *   · a face drops → its projection stops, before its engine closes;
 *   · a light again over a face whose projection stands keeps the one that stands.
 *
 * A mount that faults never holds the face's light: the fault names itself and the face stands unprojected.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { yieldToHost } from "@lararium/mesh/host-task";
import type { FaceEngine } from "@lararium/tw5";
import type { IslandMsg_Manifest } from "@lararium/mesh/island-protocol";

/** What a lit face's projection reads off its light: its handle index and the grants the vessel named for it. */
export interface LitFaceProjectionEntry {
  readonly handleIndex?: number;
  readonly diskMirrors?: IslandMsg_Manifest["diskMirrors"];
  /** The face's atom on this device: its key names the hearth on the drafts the projection stands. */
  readonly atom?: { readonly key: string };
}

/** The shore's mount: one projector over the face's own engine, or undefined where none mounts. */
export type LitFaceProjectionMount = (
  face: LitFaceProjectionEntry & { readonly handleIndex: number },
  engine: Pick<FaceEngine, "tw5" | "composite">,
) => (() => Promise<void>) | undefined | Promise<(() => Promise<void>) | undefined>;

export interface LitFaceProjections {
  /** Mount the face's projection, keyed by its bare atom key; resolves once the mount stood or declined. */
  light(key: string, face: LitFaceProjectionEntry): Promise<void>;
  /** Stop the face's projection, if one stands. */
  drop(key: string): Promise<void>;
  /** THE ENGINE REBUILDS (`faceEngines`' hooks): the face's projector stops before the engine it stood on closes; the face stays lit. */
  rebuilding(handleIndex: number): Promise<void>;
  /** The rebuilt engine composed: the face's projection mounts again over it. */
  rebuilt(handleIndex: number): Promise<void>;
  /** The faces whose projection stands now, by bare atom key. */
  standing(): readonly string[];
}

type Stop = () => Promise<void>;
interface Seat { readonly face: LitFaceProjectionEntry & { readonly handleIndex: number }; mounting: Promise<Stop | undefined>; rebuilding: boolean; awaitingEngine: boolean }

export function litFaceProjections(ports: {
  readonly mount: LitFaceProjectionMount;
  /** The face's own engine (`face-engine`), or null where none composes. */
  readonly engine: (handleIndex: number) => Promise<Pick<FaceEngine, "tw5" | "composite"> | null>;
  /** THE DOORS OPEN FIRST: a projection's engine boots on the island's one thread, so it waits on this event (the daemon stands awake); absent, it boots at once. */
  readonly awake?: Promise<void>;
  readonly log?: (line: string) => void;
}): LitFaceProjections {
  const log = ports.log ?? (() => {});
  /** Each face's mount by its key: the seat names this light's own mount, so a drop during it reads as a drop. */
  const held = new Map<string, Seat>();
  /** ONE ENGINE AT A TIME: each boots on the island's one thread, so the next waits for it and for a host turn, where a waiting call is served. */
  let boots: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(boot: () => Promise<T>): Promise<T> => {
    const turn = boots.then(boot);
    boots = turn.then(() => {}, () => {}).then(yieldToHost);
    return turn;
  };
  const keyOf = (handleIndex: number): string | undefined => { for (const [key, seat] of held) if (seat.face.handleIndex === handleIndex) return key; return undefined; };
  const light = async (key: string, entry: LitFaceProjectionEntry): Promise<void> => {
    const standing = held.get(key);
    if (standing !== undefined) { await standing.mounting; return; }
    const handleIndex = entry.handleIndex;
    if (typeof handleIndex !== "number" || !entry.diskMirrors?.length) return;
    const face = { ...entry, handleIndex };
    const seat: Seat = { face, mounting: Promise.resolve(undefined), rebuilding: false, awaitingEngine: true };
    held.set(key, seat);
    seat.mounting = (async () => {
      if (ports.awake) await ports.awake;
      // A face that dropped before its turn composes no engine.
      const engine = await inTurn(async () => (held.get(key) === seat ? await ports.engine(handleIndex) : undefined));
      if (engine === undefined) return undefined;
      seat.awaitingEngine = false;
      if (engine === null) { log(`face h${handleIndex} composes no engine; it projects nothing`); return undefined; }
      // A drop that came while the engine composed leaves nothing to mount.
      if (held.get(key) !== seat || seat.rebuilding) return undefined;
      return await ports.mount(face, engine);
    })().catch((error: unknown) => {
      log(`face h${handleIndex}'s projection did not mount: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    });
    const stop = await seat.mounting;
    // A rebuild lit the face again meanwhile: this light stands once that one does.
    if (held.get(key) !== seat) { await held.get(key)?.mounting; return; }
    if (stop === undefined && !seat.rebuilding) held.delete(key);
    else if (stop !== undefined) log(`face h${handleIndex} projects its own writes under its own root`);
  };
  return {
    light,
    drop: async (key) => {
      const seat = held.get(key);
      if (seat === undefined) return;
      held.delete(key);
      const stop = await seat.mounting;
      await stop?.();
    },
    rebuilding: async (handleIndex) => {
      const key = keyOf(handleIndex);
      if (key === undefined) return;
      const seat = held.get(key)!;
      seat.rebuilding = true;
      // The engine lookup itself can trigger this hook. Waiting for that mount would wait on this hook.
      if (seat.awaitingEngine) return;
      const stop = await seat.mounting;
      seat.mounting = Promise.resolve(undefined);
      await stop?.();
      log(`face h${handleIndex}'s engine rebuilds; its projector let go of the engine it stood on`);
    },
    rebuilt: async (handleIndex) => {
      const key = keyOf(handleIndex);
      if (key === undefined) return;
      const seat = held.get(key)!;
      if (!seat.rebuilding) return;
      held.delete(key);
      await light(key, seat.face);
    },
    standing: () => [...held.keys()],
  };
}
