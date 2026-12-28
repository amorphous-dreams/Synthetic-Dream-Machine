/**
 * keeper-acts: how a vessel asks its keeper to act as a lit face.
 *
 * The keeper holds the face's seed and the vessel asks by named act (`named-act`), across the one session every other keeper ask
 * rides (`keeper-serve`). A node's vessel and a browser's vessel worker both ask through here.
 *
 * THE RECORD AND THE ANSWER CROSS AS JSON TEXT. Text keeps the key order an image may read, and the wire's own byte marks
 * (`packBytes`) never meet a record's words.
 *
 * NO CLOCK ENDS AN ASK. It waits until the keeper answers or the session drops, and `awaited` names each one that still waits.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/keeper-acts
 */
import { FaceAtomMissing } from "./face-atom-custody.js";
import type { FaceActs, NamedAct } from "./named-act.js";

/** The keeper's operation: `{ face, act, record }`, the face by its PersonaGroup and the record as JSON text. */
export const FACE_ENACTS = "face.enacts";

export interface KeeperActs {
  /** One lit face's acts, answered at the keeper. */
  of(group: string): FaceActs;
  /** The acts the keeper has not answered yet, by name; null where none waits. */
  awaited(): string | null;
}

/** The asks over one session door. `ask` sends one operation and settles with its answer, its refusal, or the session's end. */
export function keeperActs(ask: (op: string, args: Record<string, unknown>) => Promise<unknown>): KeeperActs {
  const waiting = new Set<{ readonly act: string }>();
  return {
    of: (group) => ({
      enacts: async ({ act, record }: NamedAct) => {
        const mine = { act };
        waiting.add(mine);
        try {
          const answer = await ask(FACE_ENACTS, { face: group, act, record: JSON.stringify(record ?? null) });
          if (typeof answer !== "string") throw new Error(`face-act-unanswered: ${act} came back from the keeper with no word`);
          return JSON.parse(answer) as unknown;
        } catch (error) {
          // A refusal crosses by its name; the class an asker reads stands again here, naming the face it asked for.
          throw (error as Error | null)?.name === "FaceAtomMissing" ? new FaceAtomMissing(group) : error;
        } finally { waiting.delete(mine); }
      },
    }),
    awaited: () => (waiting.size === 0 ? null : `keeper-unanswered: ${[...waiting].map((w) => w.act).join(", ")}`),
  };
}
