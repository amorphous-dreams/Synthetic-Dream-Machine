/**
 * face-devices: what a face's devices tell each other about themselves, in the face's own sealed record (`selvesRecordOf`).
 *
 * Two things rest there. A NAME a person gave a device, so a lost one gets named as people speak of it, never by its key. And the
 * face's CLOSED CIRCLE KEY as the card's last act left it: every device, and the next backup, wakes that key where it closed last.
 * The archive opens under the card's circle key alone, so the record tells a thief nothing the thief's own copy did not.
 *
 * ANY DEVICE OF THE FACE MAY WRITE HERE, a stolen one too until it stands aside. So neither thing decides anything: a name only
 * finds a key, and an archive that opens under no card gets passed by for the one the device's own anchors keep.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/face-devices
 */
import type { CircleFile } from "./anchor-store.js";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { PERSONA_NAMESPACE } from "./lar-uris.js";
import { storedLarRecord } from "./stored-record.js";
import { ownEntry } from "./stored-value.js";

const DEVICE_NAMES = `${PERSONA_NAMESPACE}/devices/`;
const CIRCLE_FILE = `${PERSONA_NAMESPACE}/closed-persona-group`;
const KEY = /^[0-9a-f]{64}$/;
const NAME_LENGTH = 60;

/** A device's name as a person may give it, or null: one short line, and never the shape of a key. */
export function readDeviceName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, " ");
  return name.length > 0 && name.length <= NAME_LENGTH && !/\p{C}/u.test(name) && !KEY.test(name.toLowerCase().replace(/^0x/, "")) ? name : null;
}

/** Each named device by its key. */
export function deviceNamesOf(doc: LarDoc | undefined): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  for (const [title, record] of Object.entries(doc?.tiddlers ?? {})) {
    const key = title.startsWith(DEVICE_NAMES) ? title.slice(DEVICE_NAMES.length) : "", name = KEY.test(key) ? readDeviceName(tiddlerText(record) ?? "") : null;
    if (name !== null) out.set(key, name);
  }
  return out;
}
export function writeDeviceName(draft: LarDoc, key: string, name: string): void {
  draft.tiddlers[DEVICE_NAMES + key] = storedLarRecord(DEVICE_NAMES + key, { text: name }, key);
}

/** The circle key as the card's last act closed it, or null where none rests here. */
export function closedCircleOf(doc: LarDoc | undefined): CircleFile | null {
  const text = tiddlerText(ownEntry(doc?.tiddlers ?? {}, CIRCLE_FILE));
  if (text === null) return null;
  try {
    const raw = JSON.parse(text) as Partial<CircleFile> | null;
    return typeof raw?.key === "string" && typeof raw.archive === "string" ? { key: raw.key, archive: raw.archive } : null;
  } catch { return null; }
}
export function writeClosedCircle(draft: LarDoc, { key, archive }: CircleFile): void {
  draft.tiddlers[CIRCLE_FILE] = storedLarRecord(CIRCLE_FILE, { text: JSON.stringify({ key, archive }) }, key);
}

/** The devices a person's word may mean: the one key it spells, or every device that carries the name, letter case aside. */
export function devicesNamed(word: string, names: ReadonlyMap<string, string>): readonly string[] {
  const key = word.trim().toLowerCase().replace(/^0x/, "");
  if (KEY.test(key)) return [key];
  const name = readDeviceName(word)?.toLowerCase();
  return [...names].filter(([, held]) => held.toLowerCase() === name).map(([at]) => at);
}
