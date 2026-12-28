/**
 * family-at — a meme's family, or one page, as its layer held it at the version a writer read. A writer whose words began there lands
 * there, and the store merges them with whatever moved since: a put that names its base, and a file whose page moved beside it.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/island-adaptor
 */
import { fieldStringsOf } from "@lararium/mesh/carrier-form";
import type { TiddlerFields } from "./deserializer.js";
import type { MemeSink } from "./place-meme.js";

/** A store record's fields as strings, as TiddlyWiki writes them, read with no engine (the host's residency stamp left out). */
export function stringsOf(held: Record<string, unknown>): Record<string, string> {
  const fields = fieldStringsOf(held);
  return fields;
}

/**
 * A FAMILY AT AN EARLIER VERSION: every read answers as the layer held the title at `heads`, and a landing carries only the
 * records that differ from that version, written there. A section another hand moved since stays as it stands, a section both
 * moved raises the store's own parallel draft, and nothing here compares two hands' words.
 */
export function familyAt(sink: MemeSink, heads: readonly string[], landing?: (moves: readonly TiddlerFields[]) => void | Promise<void>): MemeSink {
  const at = (title: string): Promise<Record<string, unknown> | null> => stoodFor(sink, title, heads);
  const same = async (fields: TiddlerFields): Promise<boolean> => {
    const stood = await at(String(fields.title));
    if (stood === null) return false;
    const was = stringsOf(stood), now = stringsOf(fields as Record<string, unknown>);
    return Object.keys({ ...was, ...now }).every((name) => was[name] === now[name]);
  };
  const now = sink.headsNow?.() ?? null;
  return {
    ...sink,
    // A title the layer took since reads as the layers beneath hold it, absent where none does; one it never held reads as it stands.
    read: async (title) => {
      const stood = await at(title);
      if (stood !== null) return stood as TiddlerFields;
      return now !== null && sink.readAt?.(title, now) ? undefined : sink.read(title);
    },
    landFamily: async (records, leaving, message) => {
      const kept = await Promise.all(records.map(same)), moves = records.filter((_, i) => !kept[i]);
      await landing?.(moves);
      // A CUT SECTION GOES TO ABSENT where no lower layer holds it, and the store hands back words its cutter never saw. A kāpae rises only
      // over a lower copy, and such words rest beneath it.
      const lower = await Promise.all(leaving.map((title) => sink.beneath?.(title) ?? true)), retracts = leaving.filter((_, i) => !lower[i]);
      if (sink.landFamily) return sink.landFamily(moves, leaving, message, heads, retracts);
      for (const fields of moves) await sink.land(fields, heads, message);
      for (const title of leaving) await sink.tombstone(title, message, heads);
    },
  };
}

/** What a reader at `heads` saw of a title: the layer's own copy there, else the copy the layers beneath hold. */
export const stoodFor = async (sink: Pick<MemeSink, "readAt" | "below">, title: string, heads: readonly string[]): Promise<Record<string, unknown> | null> =>
  sink.readAt?.(title, heads) ?? await sink.below?.(title) ?? null;
