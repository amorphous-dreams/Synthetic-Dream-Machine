/**
 * face-index — THE FLOOR INDEX OF FACES: the one F entry that names the faces a node can unlock before any face opens.
 *
 * It rests in the identity home in the clear, in local face order. Each entry is a face (`custodyId`, the PersonaGroup's
 * digest or null while a founding stands, the founding ask's digest or null once the group stands) or a tombstone, so a
 * removed face never moves another face's ordinal. The `custodyId` is the face custody id: a random 16-byte id minted with
 * the face's slot tree, the immutable owner in every D carrier context, and the name of the face's own directory.
 *
 * ── THE ACCEPTED LEAK, AND ONLY IT ──────────────────────────────────────────────────────────────
 * The count of faces (tombstones included), each group's digest, each founding ask's digest and each random directory
 * name. The reader refuses any other field, so no name, handle, prefix, label or key byte can ride the index.
 *
 * ── THE INDEX ROUTES AND NEVER DECIDES ──────────────────────────────────────────────────────────
 * It is unauthenticated. After a face unlocks, the face's own D `face-owner` entry names its custodyId and group; the holder
 * compares both with the index entry and refuses by name on a mismatch before it seats anything (`custody-holder`).
 *
 * Contract: lar:///ha.ka.ba/lares/docs/pono/k15-custody-step-zero#/the-floor-index
 */
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CustodyIo } from "@lararium/mesh/sealed-writer";

export const FACE_INDEX_FILE = "face-index.json";
export const FACES_DIR = "faces";
export const FACE_TREE_FILE = "fk-slots.bin";
/** The face's WARD tree: it wraps the ward key the face root seed rests under, over that face's human routes (seat-harness#/the-ward). */
export const WARD_TREE_FILE = "ward-slots.bin";

const CUSTODY_ID = /^[0-9a-f]{32}$/;
const DIGEST = /^[0-9a-f]{64}$/;

export type FaceIndexEntry =
  | { readonly custodyId: string; readonly group: string | null; readonly ask: string | null }
  /** A place nobody fills; `into` names the face that took over the one which left it. */
  | { readonly tombstone: true; readonly into?: string };
/** The mark only the person's card reads (`faceCardMark`), in the face's own folder: it leaves with the face. */
export const CARD_MARK_FILE = "card-mark";
export interface FaceIndex { readonly faces: readonly FaceIndexEntry[] }

/** An index that reads torn or carries a field the contract does not allow. */
export class FaceIndexRefused extends Error {
  override readonly name = "FaceIndexRefused";
  constructor(why: string) { super(`face-index: ${why}`); }
}

export const faceIndexPath = (identityDir: string): string => join(identityDir, FACE_INDEX_FILE);
export const faceDir = (identityDir: string, custodyId: string): string => join(identityDir, FACES_DIR, custodyId);
export const faceTreePath = (identityDir: string, custodyId: string): string => join(faceDir(identityDir, custodyId), FACE_TREE_FILE);
export const wardTreePath = (identityDir: string, custodyId: string): string => join(faceDir(identityDir, custodyId), WARD_TREE_FILE);

export const cardMarkPath = (identityDir: string, custodyId: string): string => join(faceDir(identityDir, custodyId), CARD_MARK_FILE);
/** The card mark of every face here but the one at `except`, locked or open. A face that never grew from a card here keeps none. */
export function readCardMarksSync(identityDir: string, except?: number): string[] {
  return readFaceIndexSync(identityDir).faces.flatMap((face, ordinal) => {
    if (!("custodyId" in face) || ordinal === except) return [];
    try { return [readFileSync(cardMarkPath(identityDir, face.custodyId), "utf8").trim()]; }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  });
}

/** Read the index's bytes strictly: only the contract's fields, in well-formed shapes. `null` reads as no faces. */
export function decodeFaceIndex(bytes: Uint8Array | null): FaceIndex {
  if (bytes === null) return { faces: [] };
  let parsed: unknown;
  try { parsed = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new FaceIndexRefused("the index does not parse"); }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new FaceIndexRefused("the index is not an object");
  const top = Object.keys(parsed as object);
  if (top.length !== 1 || top[0] !== "faces") throw new FaceIndexRefused("the index carries a field beyond the face list");
  const faces = (parsed as { faces: unknown }).faces;
  if (!Array.isArray(faces)) throw new FaceIndexRefused("the face list is not a list");
  return { faces: faces.map((raw, at): FaceIndexEntry => {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new FaceIndexRefused(`entry ${at} is not an object`);
    const keys = Object.keys(raw).sort().join(",");
    if (keys === "tombstone" || keys === "into,tombstone") {
      const { tombstone, into } = raw as { tombstone: unknown; into?: unknown };
      if (tombstone !== true || (into !== undefined && (typeof into !== "string" || !CUSTODY_ID.test(into)))) throw new FaceIndexRefused(`entry ${at} is a malformed tombstone`);
      return into === undefined ? { tombstone: true } : { tombstone: true, into: into as string };
    }
    if (keys !== "ask,custodyId,group") throw new FaceIndexRefused(`entry ${at} carries a field beyond custodyId, group and ask`);
    const { custodyId, group, ask } = raw as { custodyId: unknown; group: unknown; ask: unknown };
    if (typeof custodyId !== "string" || !CUSTODY_ID.test(custodyId)) throw new FaceIndexRefused(`entry ${at} names no face custody id`);
    for (const [name, v] of [["group", group], ["ask", ask]] as const) {
      if (v !== null && (typeof v !== "string" || !DIGEST.test(v))) throw new FaceIndexRefused(`entry ${at} ${name} is not a digest`);
    }
    return { custodyId, group: group as string | null, ask: ask as string | null };
  }) };
}

export function encodeFaceIndex(index: FaceIndex): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify({ faces: index.faces })}\n`);
}

export async function readFaceIndex(io: Pick<CustodyIo, "read">, identityDir: string): Promise<FaceIndex> {
  return decodeFaceIndex(await io.read(faceIndexPath(identityDir)));
}

/** The index as it stands on disk, read with no port (a scan that names files and opens nothing). */
export function readFaceIndexSync(identityDir: string): FaceIndex {
  try { return decodeFaceIndex(new Uint8Array(readFileSync(faceIndexPath(identityDir)))); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return { faces: [] }; throw error; }
}

/** Every distinct file name standing in any face's directory. */
export function faceFileNames(identityDir: string): string[] {
  return [...new Set(listFaceFiles(identityDir, readFaceIndexSync(identityDir)).map(([, name]) => name))].sort();
}

/**
 * Add a face to the index (the caller holds the custody claim): a fresh custodyId, with the founding ask or the group it stands under.
 * A face's handle index IS its ordinal. `ordinal` names where the face lands: past the end pads the positions between with
 * tombstones, and a position that stands (a face, or a retired tombstone) is never reused. Without `ordinal` the face takes the next position.
 *
 * THE ENTRY LANDS LAST. `land` writes the face's own files, after the checks here pass and before the index names the face: a
 * founding that stops partway leaves a folder no entry names, and the next run founds the face afresh. An entry that stood over
 * missing files would name a face nobody can open.
 */
export async function appendFaceEntry(
  io: Pick<CustodyIo, "read" | "write">, identityDir: string,
  naming: { readonly ask?: string | null; readonly group?: string | null; readonly ordinal?: number; readonly fillRetired?: boolean },
  land: (custodyId: string) => Promise<void> = async () => {},
): Promise<{ readonly ordinal: number; readonly custodyId: string }> {
  const index = await readFaceIndex(io, identityDir);
  const custodyId = randomBytes(16).toString("hex");
  const entry: FaceIndexEntry = { custodyId, group: naming.group ?? null, ask: naming.ask ?? null };
  // A face enters under a group digest or a founding ask; one founded AT a handle index may be RESERVED first, naming neither
  // (the root of persona zero rests before the seed charter whose AID the ask digests), and takes its ask when that stands.
  if (entry.group === null && entry.ask === null && naming.ordinal === undefined) throw new FaceIndexRefused("a face enters the index under a group digest or a founding ask, or at a handle index");
  if (index.faces.some((f) => "custodyId" in f && ((entry.group !== null && f.group === entry.group) || (entry.ask !== null && f.ask === entry.ask)))) {
    throw new FaceIndexRefused("a face already stands in the index under this group or ask");
  }
  const at = naming.ordinal ?? index.faces.length;
  if (!Number.isSafeInteger(at) || at < 0) throw new FaceIndexRefused("a face lands at a whole, non-negative ordinal");
  if (at < index.faces.length && naming.fillRetired === true && index.faces[at] && "tombstone" in index.faces[at]!) {
    const filled = index.faces.map((f, i): FaceIndexEntry => (i === at ? entry : f));
    await land(custodyId);
    await io.write(faceIndexPath(identityDir), encodeFaceIndex({ faces: filled }));
    return { ordinal: at, custodyId };
  }
  if (at < index.faces.length) {
    throw new FaceIndexRefused(index.faces[at] && "tombstone" in index.faces[at]! ? `handle index ${at} is retired and never reused` : `handle index ${at} already holds a face`);
  }
  const padded: FaceIndexEntry[] = [...index.faces];
  while (padded.length < at) padded.push({ tombstone: true });
  padded.push(entry);
  await land(custodyId);
  await io.write(faceIndexPath(identityDir), encodeFaceIndex({ faces: padded }));
  return { ordinal: at, custodyId };
}

/** Bind the group digest to a face the index names by custodyId. The founding ask stays on the entry until `retireFaceAsk`, so the ask entry can still be addressed while it moves. */
export async function bindFaceGroup(
  io: Pick<CustodyIo, "read" | "write">, identityDir: string, custodyId: string, groupDigest: string,
): Promise<void> {
  if (!DIGEST.test(groupDigest)) throw new FaceIndexRefused("a group binds by its digest");
  const index = await readFaceIndex(io, identityDir);
  const at = index.faces.findIndex((f) => "custodyId" in f && f.custodyId === custodyId);
  if (at < 0) throw new FaceIndexRefused("no face stands under this custody id");
  const entry = index.faces[at] as { custodyId: string; group: string | null; ask: string | null };
  if (entry.group !== null && entry.group !== groupDigest) throw new FaceIndexRefused("this face already stands under another group");
  if (entry.group === groupDigest) return;
  const faces = index.faces.map((f, i): FaceIndexEntry => (i === at ? { custodyId, group: groupDigest, ask: entry.ask } : f));
  await io.write(faceIndexPath(identityDir), encodeFaceIndex({ faces }));
}

/** A reserved face (no group, no ask) takes the founding ask whose digest could not stand before its first entry. */
export async function bindFaceAsk(
  io: Pick<CustodyIo, "read" | "write">, identityDir: string, custodyId: string, askDigest: string,
): Promise<void> {
  if (!DIGEST.test(askDigest)) throw new FaceIndexRefused("an ask binds by its digest");
  const index = await readFaceIndex(io, identityDir);
  const at = index.faces.findIndex((f) => "custodyId" in f && f.custodyId === custodyId);
  if (at < 0) throw new FaceIndexRefused("no face stands under this custody id");
  const entry = index.faces[at] as { custodyId: string; group: string | null; ask: string | null };
  if (entry.ask === askDigest) return;
  if (entry.ask !== null || entry.group !== null) throw new FaceIndexRefused("only a reserved face takes a founding ask");
  if (index.faces.some((f) => "custodyId" in f && f.ask === askDigest)) throw new FaceIndexRefused("a face already stands under this ask");
  const faces = index.faces.map((f, i): FaceIndexEntry => (i === at ? { custodyId, group: null, ask: askDigest } : f));
  await io.write(faceIndexPath(identityDir), encodeFaceIndex({ faces }));
}

/** The founding ask retires from a face's entry once the entries it addressed have moved under the group. */
export async function retireFaceAsk(io: Pick<CustodyIo, "read" | "write">, identityDir: string, custodyId: string): Promise<void> {
  const index = await readFaceIndex(io, identityDir);
  const at = index.faces.findIndex((f) => "custodyId" in f && f.custodyId === custodyId);
  if (at < 0) throw new FaceIndexRefused("no face stands under this custody id");
  const entry = index.faces[at] as { custodyId: string; group: string | null; ask: string | null };
  if (entry.ask === null) return;
  if (entry.group === null) throw new FaceIndexRefused("a face keeps its founding ask until its group binds");
  const faces = index.faces.map((f, i): FaceIndexEntry => (i === at ? { custodyId, group: entry.group, ask: null } : f));
  await io.write(faceIndexPath(identityDir), encodeFaceIndex({ faces }));
}

/** Every file name standing in the faces' directories, in index order: `[custodyId, name]` pairs. Opens nothing; a scan reads names alone. */
export function listFaceFiles(identityDir: string, index: FaceIndex): Array<readonly [string, string]> {
  const out: Array<readonly [string, string]> = [];
  for (const f of index.faces) {
    if (!("custodyId" in f)) continue;
    let names: string[];
    try { names = readdirSync(faceDir(identityDir, f.custodyId)); } catch { continue; }
    for (const name of names) out.push([f.custodyId, name] as const);
  }
  return out;
}

/**
 * Retire a face another took over: its entry becomes a tombstone that names the one which took it, and no other ordinal moves. A place
 * that named the leaving face names the new one from here on, so every left place leads to a face that stands in one step.
 */
export async function tombstoneFaceEntry(io: Pick<CustodyIo, "read" | "write">, identityDir: string, custodyId: string, into: string): Promise<void> {
  const index = await readFaceIndex(io, identityDir);
  if (into === custodyId || findFace(index, { custodyId }) === null || findFace(index, { custodyId: into }) === null) throw new FaceIndexRefused("a face leaves the index only for another that stands there");
  const faces = index.faces.map((f): FaceIndexEntry => ("custodyId" in f ? f.custodyId === custodyId : f.into === custodyId) ? { tombstone: true, into } : f);
  await io.write(faceIndexPath(identityDir), encodeFaceIndex({ faces }));
}

/** The place of the face this hearth began with: place 0, or the face that took over the one which began there. */
export function foundingPlaceOf(index: FaceIndex): number {
  const first = index.faces[0];
  return first && "tombstone" in first && first.into !== undefined ? findFace(index, { custodyId: first.into })?.ordinal ?? 0 : 0;
}

/** What the index says of a face: by custodyId, group digest, ask digest or ordinal. Null where it names none. */
export function findFace(index: FaceIndex, by: { readonly custodyId?: string; readonly group?: string; readonly ask?: string; readonly ordinal?: number }):
  { readonly ordinal: number; readonly custodyId: string; readonly group: string | null; readonly ask: string | null } | null {
  for (let ordinal = 0; ordinal < index.faces.length; ordinal++) {
    const f = index.faces[ordinal]!;
    if (!("custodyId" in f)) continue;
    if (by.ordinal !== undefined && by.ordinal !== ordinal) continue;
    if (by.custodyId !== undefined && by.custodyId !== f.custodyId) continue;
    if (by.group !== undefined && by.group !== f.group) continue;
    if (by.ask !== undefined && by.ask !== f.ask) continue;
    if (by.ordinal === undefined && by.custodyId === undefined && by.group === undefined && by.ask === undefined) continue;
    return { ordinal, custodyId: f.custodyId, group: f.group, ask: f.ask };
  }
  return null;
}

/** Where one file of a face rests: `faces/<custodyId>/<file>`, the face found by group or ask digest. A face the index does not name answers with a flat path under the identity home, where no file stands. Opens nothing. */
export function faceFilePathSync(identityDir: string, by: { readonly group?: string; readonly ask?: string; readonly ordinal?: number }, file: string): string {
  const found = findFace(readFaceIndexSync(identityDir), by);
  return found === null ? join(identityDir, file) : join(faceDir(identityDir, found.custodyId), file);
}
