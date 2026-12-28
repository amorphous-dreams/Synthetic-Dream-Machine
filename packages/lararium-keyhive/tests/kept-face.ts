/** A lit face as a vessel reaches it behind its keeper: the real session server over the real wire, with one seed at rest behind it. */
import { serveKeeper, type KeeperHolder } from "@lararium/mesh/keeper-serve";
import { keeperActs, type KeeperActs } from "@lararium/mesh/keeper-acts";
import { KEEPER_PROTOCOL, keeperChannelPair, unpackRefusal, type RecordReading } from "@lararium/mesh/keeper-wire";
import { litFacesOf } from "@lararium/mesh/lit-faces";
import { keptFaceActs } from "../src/face-acts.js";

export interface KeptFace { readonly group: string; readonly seed: Uint8Array }
/** `lit` names the faces the session serves, by their place in `faces`; every face where unnamed. `read` stands in for the keeper's own read of a seed. */
export async function keptFaces(faces: readonly KeptFace[], at: { readonly lit?: readonly number[]; readonly read?: (reading: () => RecordReading) => Promise<RecordReading> } = {}):
  Promise<KeeperActs & { readonly lines: { readonly fromVessel: string[]; readonly fromPulama: string[] }; drop(): void }> {
  const custodyId = (n: number): string => `custody-${n}`;
  const handed: Uint8Array[] = [];
  const holder = {
    isUnlocked: () => true, attemptsLeft: () => 5, openedSlot: () => null, unlockedFaces: () => faces.map((_, n) => custodyId(n)),
    isHome: () => true, hearthLife: () => null, isLife: () => false, faceIds: () => faces.map((_, n) => custodyId(n)),
    faceAtom: (group: string) => ({ home: "h", file: group }),
    classify: (_home: string, file: string) => ({ kind: "face", cold: false, record: "atom", selector: { group: file } }),
    faceStanding: async (face: { group?: string }) => {
      const ordinal = faces.findIndex((f) => f.group === face.group);
      return ordinal < 0 ? null : { ordinal, custodyId: custodyId(ordinal), group: faces[ordinal]!.group, ask: null, unlocked: true };
    },
    readRecord: (_home: string, file: string) => {
      const reading = (): RecordReading => {
        const kept = faces.find((f) => f.group === file);
        if (!kept) return { reading: "absent" };
        const plaintext = kept.seed.slice(); handed.push(plaintext);
        return { reading: "opens", plaintext };
      };
      return at.read ? at.read(reading) : Promise.resolve(reading());
    },
    lock: async () => {},
  } as unknown as KeeperHolder;
  const lit = litFacesOf([...(at.lit ?? faces.keys())]);
  if (!lit.ok) throw new Error(lit.message);
  const server = serveKeeper({ holder, acts: keptFaceActs, derives: [], gate: { admit: async () => ({ ok: true, scope: { faces: lit.faces, coldReads: [] } }) } });
  const { vessel, pulama, lines } = keeperChannelPair();
  server.accept(pulama);
  const waiting = new Map<number, { done(v: unknown): void; refuse(e: Error): void }>();
  let next = 0, stands!: () => void;
  const stood = new Promise<void>((done) => { stands = done; });
  vessel.onFrame((f) => {
    if (f.t === "session") stands();
    if (f.t !== "res") return;
    const held = waiting.get(f["id"] as number)!; waiting.delete(f["id"] as number);
    if (f["ok"] === true) held.done(f["v"]); else held.refuse(unpackRefusal(f["err"]));
  });
  vessel.onClose(() => { for (const { refuse } of waiting.values()) refuse(new Error("the keeper's session dropped")); });
  vessel.send({ t: "hello", protocol: KEEPER_PROTOCOL, offer: {} });
  await stood;
  const acts = keeperActs((op, a) => new Promise((done, refuse) => { const id = next++; waiting.set(id, { done, refuse }); vessel.send({ t: "req", id, op, a }); }));
  return { ...acts, lines, drop: () => vessel.close() };
}
