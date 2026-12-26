/**
 * face-record-door — THE VESSEL READS AND WRITES A LIT FACE'S OWN DAEMON-WIKI RECORD THROUGH THE ISLAND'S RECORD DOORS.
 *
 * The daemon wiki's working document lives in the daemon island. The vessel's main thread holds no store over it: a
 * record the vessel needs from there (the face's hold list, its home-wiki preference) crosses as one `tiddler-get` or
 * `tiddler-put` on `recipe: "default"`, the same doors every other caller of that wiki takes.
 *
 * A READ WAITS ON THE ISLAND, NEVER ON A CLOCK. Each call first awaits `ready` (the island answers verbs), then places
 * its ask; the ask ends on the island's answer or on the island's own end.
 *
 * AN UNREAD RECORD REFUSES BY NAME. A door that throws, or answers a shape that names no record, refuses
 * `face-record-unread`; only an answer that says no record stands (`tiddler: null`) reads as absent. So a caller never
 * takes a failed read for an empty record.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/face-record-door
 */
import { VerbRefusal } from "./verb-refusal.js";

/** The one door ask: a verb and its arguments in, the verb's answer out (a refusal throws). */
export type FaceRecordAsk = (verb: string, args: Record<string, unknown>) => Promise<unknown>;

/** A record as the door read it: its title and text, in the shape the record readers take. */
export interface FaceRecord { readonly tiddler: { readonly title: string; readonly text: string } }

export interface FaceRecordDoor {
  /** The record at `title` in the face's daemon wiki; null where the wiki answers that none stands. Refuses `face-record-unread`. */
  read(title: string): Promise<FaceRecord | null>;
  /** Put `text` at `title` in the face's daemon wiki. Refuses `face-record-unwritten`. */
  write(title: string, text: string): Promise<void>;
}

export const FACE_RECORD_UNREAD = "face-record-unread";
export const FACE_RECORD_UNWRITTEN = "face-record-unwritten";

const causeOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export function faceRecordDoor(ask: FaceRecordAsk, ready: () => Promise<void>): FaceRecordDoor {
  return {
    async read(title) {
      let answer: unknown;
      try {
        await ready();
        answer = await ask("tiddler-get", { recipe: "default", title, aperture: "arc" });
      } catch (e: unknown) {
        throw new VerbRefusal(FACE_RECORD_UNREAD, `${FACE_RECORD_UNREAD}: the daemon wiki's "${title}" did not read (${causeOf(e)}); the record stays as it rests, so ask again once the daemon island answers`);
      }
      const tiddler = typeof answer === "object" && answer !== null && "tiddler" in answer ? (answer as { tiddler: unknown }).tiddler : undefined;
      if (tiddler === null) return null;
      const fields = typeof tiddler === "object" && tiddler !== null ? (tiddler as { fields?: unknown }).fields : undefined;
      if (typeof fields !== "object" || fields === null) {
        throw new VerbRefusal(FACE_RECORD_UNREAD, `${FACE_RECORD_UNREAD}: the daemon wiki answered "${title}" in a shape that names no record; nothing reads as absent on that answer`);
      }
      const text = (fields as { text?: unknown }).text;
      return { tiddler: { title, text: typeof text === "string" ? text : "" } };
    },
    async write(title, text) {
      try {
        await ready();
        await ask("tiddler-put", { recipe: "default", title, text });
      } catch (e: unknown) {
        throw new VerbRefusal(FACE_RECORD_UNWRITTEN, `${FACE_RECORD_UNWRITTEN}: the daemon wiki's "${title}" did not take the put (${causeOf(e)}); the record stays as it rested`);
      }
    },
  };
}
