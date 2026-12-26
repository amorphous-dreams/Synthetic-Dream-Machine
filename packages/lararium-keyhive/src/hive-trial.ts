/**
 * hive-trial — what a face's hive would keep if it stood again clean, read and never landed.
 *
 * A key Document lives where a resting record names it. The trial takes every id the resting records carry, asks the standing
 * hive which of them name a Document it holds, stands the clean hive beside it (`cleanHive`), and opens in both every seal
 * at rest that a key Document guards: each lockbox (its box names the Document) and each chunk (its shelf names the bag). The
 * clean hive leaves as the trial ends, and nothing rests.
 */
import { SECRET_HOME_ID } from "@lararium/mesh/lar-uris";
import { cleanHive } from "./clean-hive.js";
import type { KeyhiveProvider } from "./keyhive-provider.js";
import { readLockboxBox } from "./keyhive-lockbox.js";

const ID = /(?<![0-9a-f])(?:0x)?([0-9a-f]{64})(?![0-9a-f])/gi;

/** Every 32-byte id these texts carry, bare. */
export function idsNamed(texts: Iterable<string>): Set<string> {
  const ids = new Set<string>();
  for (const text of texts) for (const match of text.matchAll(ID)) ids.add(match[1]!.toLowerCase());
  return ids;
}

/**
 * The text of every tiddler in every document this Repo holds, the cap events aside: an event's own record names the Document
 * it acts on, so counting it would keep each Document alive by the log that made it.
 */
export function* restingTexts(repo: { readonly handles: Readonly<Record<string, { isReady(): boolean; doc(): unknown }>> }): Generator<string> {
  for (const handle of Object.values(repo.handles)) {
    const doc = handle.isReady() ? handle.doc() as Record<string, unknown> | undefined : undefined;
    if (!doc) continue;
    // Blob bytes name no Document, and one body can outweigh every record.
    const { tiddlers, blobs: _bodies, ...rest } = doc;
    yield JSON.stringify(rest);
    for (const [title, record] of Object.entries((tiddlers ?? {}) as Record<string, unknown>)) if (!title.startsWith(`${SECRET_HOME_ID}/cap/`)) yield title + "\n" + JSON.stringify(record);
  }
}

export interface HiveTrial {
  readonly documents: { readonly held: number; readonly living: number };
  readonly events: { readonly read: number; readonly kept: number };
  readonly archiveBytes: { readonly held: number; readonly clean: number };
  /** Seals at rest: how many the trial met, how many the standing hive opens, and each of those the clean one does not. */
  readonly seals: { readonly met: number; readonly opened: number; readonly lost: readonly string[] };
}

export async function trialHive({ old, seed, events, named, groups, boxes }: {
  readonly old: KeyhiveProvider;
  readonly seed: Uint8Array;
  readonly events: readonly Uint8Array[];
  readonly named: Iterable<string>;
  readonly groups: readonly string[];
  /** Each lockbox at rest, by the name it rests under. */
  readonly boxes: readonly { readonly name: string; readonly box: unknown }[];
}): Promise<HiveTrial> {
  const wraps = boxes.map(({ name, box }) => ({ name, read: readLockboxBox(box) }));
  // A box names its Document in sealed bytes, never in a record's text.
  const ids = new Set([...named, ...wraps.flatMap(({ read }) => read === null ? [] : [read.docIdHex.replace(/^0x/, "")])]);
  const documents: string[] = [];
  for (const id of ids) if (await old.documentMembers(id).catch(() => null) !== null) documents.push(id);
  const clean = await cleanHive({ old, seed, events, documents, groups });
  try {
    const opens = async (hive: KeyhiveProvider, id: string, bytes: Uint8Array): Promise<boolean> => {
      try { await hive.unwrapFromDocument(id, bytes); return true; } catch { return false; }
    };
    let met = 0, opened = 0;
    const lost: string[] = [];
    const weigh = async (name: string, id: string, bytes: Uint8Array): Promise<void> => {
      met += 1;
      if (!(await opens(old, id, bytes))) return;
      opened += 1;
      if (!(await opens(clean.hive, id, bytes))) lost.push(name);
    };
    for (const { name, read } of wraps) if (read !== null) await weigh(`lockbox ${name}`, read.docIdHex, read.ciphertext);
    for (const { bag, docIdHex, refHex, ciphertext } of await old.chunksAtRest()) await weigh(`chunk ${refHex.slice(0, 12)}… of ${bag}`, docIdHex, ciphertext);
    return {
      documents: { held: (await old.holds()).documents, living: (await clean.hive.holds()).documents },
      events: { read: events.length, kept: clean.took },
      archiveBytes: { held: (await old.exportArchive()).byteLength, clean: (await clean.hive.exportArchive()).byteLength },
      seals: { met, opened, lost },
    };
  } finally { await clean.hive.dispose(); }
}
