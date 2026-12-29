/**
 * face-label — the ONE shape and decision of a face's LABEL (operator ruling 2026-11-11: "faces name themselves at
 * creation"): the pet-name a face relation wears, kept in plaintext beside the face's private mirrors so a reader that
 * outlives the sealed records (a seed after a re-founding, an export, an adoption by pet-name) names the face from the label
 * alone.
 *
 * Every vessel writes the same record through its own substrate, behind one port (`FaceLabelShelf`): the node's
 * `<root>/config/face-labels/<F>.json` (`@lararium/node` `face-labels.ts`), the browser's origin-private file system under
 * the same relative path (`@lararium/browser` `browser-face-labels.ts`). The bytes, the validation and the
 * write-or-not decision live here alone, so a face founded on either device leaves the same label.
 *
 * Platform-blind: no node: imports, no DOM.
 */

/** The folder the labels rest in: the node's `<root>/config/face-labels`, the browser's origin-private root. */
export const FACE_LABELS_DIR = "face-labels";
export const FACE_LABEL_SCHEMA = "lar-face-label";
export const FACE_BASES_SCHEMA = "lar-face-bases";

/** One label: the pet-name a face relation wore when it last stood or a door last read it, and the PersonaGroup it wore
 *  (`group`, where the vessel read one; `persona list` prints no group id, so a re-founding's admit reads it here). */
export interface FaceLabel {
  readonly schema: typeof FACE_LABEL_SCHEMA;
  readonly relation: string;
  readonly petname: string;
  readonly handleIndex: number;
  readonly group?: string;
}

/** What a writer hands in: the face's relation (null before its log names one) and its pet-name (absent where unnamed). */
export interface FaceLabelInput {
  readonly relation: string | null;
  readonly petname: string | null | undefined;
  readonly handleIndex: number;
  /** The PersonaGroup the face wears, where the writer holds it; absent keeps the group a standing label already names. */
  readonly group?: string | null;
}

const RELATION = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Whether `relation` spells a face relation (a v4 UUID, lower hex). */
export function isFaceLabelRelation(relation: unknown): relation is string {
  return typeof relation === "string" && RELATION.test(relation);
}

/** `<F>.json`: the label's file name under the labels folder. */
export function faceLabelFileName(relation: string): string {
  if (!isFaceLabelRelation(relation)) throw new Error(`face label: invalid relation ${JSON.stringify(relation)}`);
  return `${relation}.json`;
}

/** `<F>.bases.json`: the bases sidecar's file name under the labels folder. */
export function faceBasesFileName(relation: string): string {
  if (!isFaceLabelRelation(relation)) throw new Error(`face bases: invalid relation ${JSON.stringify(relation)}`);
  return `${relation}.bases.json`;
}

/** The label a face's facts name, or null where they name none (no relation, no pet-name). */
export function faceLabelOf(face: FaceLabelInput): FaceLabel | null {
  if (!isFaceLabelRelation(face.relation) || typeof face.petname !== "string" || face.petname.trim() === "" || !Number.isSafeInteger(face.handleIndex)) return null;
  const group = typeof face.group === "string" && face.group.trim() !== "" ? face.group : undefined;
  return { schema: FACE_LABEL_SCHEMA, relation: face.relation, petname: face.petname, handleIndex: face.handleIndex, ...(group !== undefined ? { group } : {}) };
}

/** A label's bytes as every substrate rests them. */
export function faceLabelBytes(label: FaceLabel): string {
  return `${JSON.stringify({ schema: label.schema, relation: label.relation, petname: label.petname, handleIndex: label.handleIndex, ...(label.group !== undefined ? { group: label.group } : {}) }, null, 2)}\n`;
}

/** The label some bytes name for `relation`, or null where they name none (unparseable, another relation, no pet-name). */
export function parseFaceLabel(bytes: string | null | undefined, relation: string): FaceLabel | null {
  if (typeof bytes !== "string") return null;
  let raw: unknown;
  try { raw = JSON.parse(bytes); } catch { return null; }
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r["schema"] !== FACE_LABEL_SCHEMA || r["relation"] !== relation || typeof r["petname"] !== "string" || r["petname"].trim() === ""
    || !Number.isSafeInteger(r["handleIndex"])) return null;
  const group = typeof r["group"] === "string" && r["group"].trim() !== "" ? r["group"] : undefined;
  return { schema: FACE_LABEL_SCHEMA, relation, petname: r["petname"], handleIndex: r["handleIndex"] as number, ...(group !== undefined ? { group } : {}) };
}

/**
 * THE DECISION: the label to write, or null where nothing moves. A face naming no label writes none; a standing label that
 * already says the same takes no write (a replay lands nothing); one naming another pet-name or ordinal takes the present.
 */
export function faceLabelToWrite(standing: FaceLabel | null, face: FaceLabelInput): FaceLabel | null {
  const named = faceLabelOf(face);
  if (named === null) return null;
  // A writer that holds no group keeps the group the standing label already names.
  const label = named.group === undefined && standing?.group !== undefined ? { ...named, group: standing.group } : named;
  if (standing !== null && standing.petname === label.petname && standing.handleIndex === label.handleIndex && standing.group === label.group) return null;
  return label;
}

/**
 * THE PORT a substrate binds: one shelf of named plaintext files, the labels folder. `read` answers a file's text or
 * null; `write` rests it whole (a substrate writes atomically where it can).
 */
export interface FaceLabelShelf {
  read(name: string): Promise<string | null>;
  write(name: string, bytes: string): Promise<void>;
}

/** The label a shelf holds for `relation`, or null. */
export async function readFaceLabelFrom(shelf: FaceLabelShelf, relation: string): Promise<FaceLabel | null> {
  if (!isFaceLabelRelation(relation)) return null;
  return parseFaceLabel(await shelf.read(faceLabelFileName(relation)).catch(() => null), relation);
}

/**
 * Write one face's label through a shelf, deciding by `faceLabelToWrite`. Never throws: a label serves as an aid, and no
 * standing face fails over it. Answers whether it wrote.
 */
export async function writeFaceLabelTo(shelf: FaceLabelShelf, face: FaceLabelInput): Promise<boolean> {
  try {
    if (!isFaceLabelRelation(face.relation)) return false;
    const label = faceLabelToWrite(await readFaceLabelFrom(shelf, face.relation), face);
    if (label === null) return false;
    await shelf.write(faceLabelFileName(label.relation), faceLabelBytes(label));
    return true;
  } catch { return false; }
}

/** The relation a label file's name carries (`<F>.json`), or null for a bases sidecar or any other name. */
export function faceLabelRelationOfFile(name: string): string | null {
  if (!name.endsWith(".json") || name.endsWith(".bases.json")) return null;
  const relation = name.slice(0, -".json".length);
  return isFaceLabelRelation(relation) ? relation : null;
}

/** A lit face as a daemon island knows it: its ordinal and relation. */
/** A lit face as its island holds it; `keyId` the short id of its key, where the island reads one. */
export interface LitFaceOrdinal { readonly handleIndex: number; readonly relation: string | null; readonly keyId?: string }

/** The space a face's daemon wiki answers to. */
const DAEMON_SPACE = "default";

/**
 * EACH LIT FACE'S REALM, BOUND TO ITS DAEMON WIKI (lar:///ha.ka.ba/memory/rulings/a-realm-always-holds-its-own-wiki), off the label
 * shelf every vessel keeps: the caller's own pet name bound to its daemon wiki (`own`) and its ordinal (`self`), each other lit face's
 * pet name bound to its ordinal (`lit`, a realm and a who@ that fold to a visit), and the pet names the shelf holds for faces that
 * stand shut (`dark`, which refuse `face-not-open`). A face's label answers by its relation, or by its ordinal where the island
 * knows no relation, and only where the label carries that same ordinal. Where the island cannot tell which face calls (`caller`
 * null), nothing maps. A lit face no label names yet stands in `arriving`: its log or its name still travels here from another device. The node reads its shelf off disk, the browser off its origin-private file system; both decide here.
 */
export function faceRealmsOfLabels(shelf: readonly FaceLabel[], faces: { readonly caller: LitFaceOrdinal | null; readonly others: readonly LitFaceOrdinal[] }): { readonly own: Record<string, string>; readonly self: number | null; readonly lit: Record<string, number>; readonly dark: string[]; readonly arriving?: readonly number[]; readonly keyed?: (keyId: string) => string | null } {
  const own: Record<string, string> = {};
  const lit: Record<string, number> = {};
  const dark: string[] = [], arriving: number[] = [];
  if (faces.caller === null) return { own, self: null, lit, dark };
  const petnameOf = (face: LitFaceOrdinal): string | null => {
    const label = face.relation !== null ? shelf.find((l) => l.relation === face.relation) : shelf.find((l) => l.handleIndex === face.handleIndex);
    return label !== undefined && label.handleIndex === face.handleIndex ? label.petname : null;
  };
  const mine = petnameOf(faces.caller);
  if (mine !== null) own[mine] = DAEMON_SPACE;
  for (const face of faces.others) {
    const name = petnameOf(face);
    if (name === null) arriving.push(face.handleIndex);
    else if (name !== mine) lit[name] = face.handleIndex;
  }
  // A face the house holds that no lit face wears stands shut; a former instance of a lit face's pet name never counts.
  for (const label of shelf) {
    if (label.petname !== mine && !(label.petname in lit) && !dark.includes(label.petname)) dark.push(label.petname);
  }
  const all = [faces.caller, ...faces.others];
  const keyed = (keyId: string): string | null => { const face = all.find((f) => f.keyId === keyId); return face === undefined ? null : petnameOf(face); };
  return { own, self: faces.caller.handleIndex, lit, dark, ...(arriving.length > 0 ? { arriving } : {}), ...(all.some((f) => f.keyId !== undefined) ? { keyed } : {}) };
}
