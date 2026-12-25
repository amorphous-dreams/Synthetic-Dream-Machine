/**
 * lit-faces — the set of faces a pūlama lights one vessel, and the one face a session wears inside it.
 *
 * The operator meets ONE face word, LIT: the human lights a face at the pūlama (or locks it dark), and a session WEARS one lit
 * face. Inside, the set a session spans (its lit set: every face founded at the pūlama, or the faces a kūkulu's rite began) and the
 * lit faces within it stay pure reads here: no IO, no custody, no host. The node's pūlama scope, guard and seat bind it (a seat
 * reads the lit faces as its set), and a browser tab binds it over its own PersonaGroup memberships.
 *
 *   litFacesOf(raw)           a wire value parses into the canonical set (sorted by ordinal), or refuses by class
 *   inLitSet(set, ordinal)    membership by ordinal
 *   servedOf(set, lit)        partial lighting: the faces in the set that stand lit serve, the dark ones wait by name
 *   wearInside(set, named, w) the face a session wears: the named face if in the set, else the worn face if in it, else the sole one
 *   renderLitFaces(set)       `engineer@daemon, referee@daemon`, for refusal messages
 *
 * NO SET NEVER MEANS EVERY FACE. An empty or missing set refuses `lit-faces-empty`; a lit set always names its faces.
 *
 */
import { faceWho } from "./face-who.js";

/** One lit face: its ordinal, and its custody id where the admission records carry one (`AdmittedFace {custodyId, ordinal}`). */
export interface LitFaceId { readonly ordinal: number; readonly custodyId?: string }

declare const litFacesBrand: unique symbol;
/** The canonical lit set: non-empty, sorted by ordinal, no ordinal or custodyId twice. Only `litFacesOf` makes one. */
export type LitFaces = readonly LitFaceId[] & { readonly [litFacesBrand]: true };

/** The classes a wire value refuses by. */
export type LitFacesRefusal = "lit-faces-empty" | "lit-faces-duplicate" | "lit-faces-malformed";
export type LitFacesParse = { readonly ok: true; readonly faces: LitFaces } | { readonly ok: false; readonly refusal: LitFacesRefusal; readonly message: string };

/** The classes a session's wear refuses by. */
export type WearRefusal = "face-dark" | "face-not-named";
export type WearInside = { readonly ok: true; readonly face: LitFaceId } | { readonly ok: false; readonly refusal: WearRefusal; readonly message: string };

const isOrdinal = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const refuse = (refusal: LitFacesRefusal, message: string): LitFacesParse => ({ ok: false, refusal, message: `${refusal}: ${message}` });

function memberOf(v: unknown): LitFaceId | null {
  if (isOrdinal(v)) return { ordinal: v };
  if (v === null || typeof v !== "object" || Array.isArray(v)) return null;
  const { ordinal, custodyId } = v as Record<string, unknown>;
  if (!isOrdinal(ordinal)) return null;
  if (custodyId === undefined) return { ordinal };
  return typeof custodyId === "string" && custodyId.length > 0 ? { custodyId, ordinal } : null;
}

/** Parse a wire value (an array of ordinals, or of `{ordinal, custodyId?}`) into the canonical lit set, or name its refusal. */
export function litFacesOf(raw: unknown): LitFacesParse {
  if (raw === null || raw === undefined || (Array.isArray(raw) && raw.length === 0)) return refuse("lit-faces-empty", "a lit set names at least one face");
  if (!Array.isArray(raw)) return refuse("lit-faces-malformed", "a lit set reads as an array of face ordinals");
  const faces: LitFaceId[] = [];
  for (const v of raw) {
    const face = memberOf(v);
    if (face === null) return refuse("lit-faces-malformed", "each lit face reads as a whole ordinal, or {ordinal, custodyId} with a non-empty custodyId");
    faces.push(face);
  }
  const ordinals = new Set<number>(), custodyIds = new Set<string>();
  for (const f of faces) {
    if (ordinals.has(f.ordinal)) return refuse("lit-faces-duplicate", `${faceWho(f.ordinal)} stands twice in the set`);
    ordinals.add(f.ordinal);
    if (f.custodyId === undefined) continue;
    if (custodyIds.has(f.custodyId)) return refuse("lit-faces-duplicate", `one custodyId stands under two ordinals`);
    custodyIds.add(f.custodyId);
  }
  faces.sort((a, b) => a.ordinal - b.ordinal);
  return { ok: true, faces: Object.freeze(faces) as unknown as LitFaces };
}

/** The canonical wire form: each face with its keys in fixed order (`custodyId` before `ordinal`), sorted by ordinal. */
export function litFacesWire(set: LitFaces): readonly LitFaceId[] {
  return set.map(f => (f.custodyId === undefined ? { ordinal: f.ordinal } : { custodyId: f.custodyId, ordinal: f.ordinal }));
}

/** Whether the set holds the face at this ordinal. */
export function inLitSet(set: LitFaces, ordinal: number): boolean {
  return set.some(f => f.ordinal === ordinal);
}

/** The set as refusal messages name it: `h0, h2`. */
export function renderLitFaces(set: readonly LitFaceId[]): string {
  return set.map(f => faceWho(f.ordinal)).join(", ");
}

/** Partial lighting: the faces that stand lit serve, the faces still dark wait by name. Lit faces outside the set drop. */
export function servedOf(set: LitFaces, lit: readonly number[]): { readonly served: readonly LitFaceId[]; readonly waiting: readonly LitFaceId[] } {
  const on = new Set(lit);
  return { served: set.filter(f => on.has(f.ordinal)), waiting: set.filter(f => !on.has(f.ordinal)) };
}

/**
 * The face a session wears inside the set (a seat reads the lit faces as it). A named face passes where the set holds it and refuses `face-dark`
 * otherwise. With no face named: the worn face (the daemon mount) where the set holds it, else the set's sole face, else
 * `face-not-named`. Each refusal names the lit set.
 */
export function wearInside(set: LitFaces, named: number | null, worn: number | null): WearInside {
  const litNames = renderLitFaces(set);
  if (named !== null) {
    const face = set.find(f => f.ordinal === named);
    return face !== undefined ? { ok: true, face }
      : { ok: false, refusal: "face-dark", message: `face-dark: this call names ${faceWho(named)}, and this vessel serves ${litNames} lit alone` };
  }
  const wornFace = worn === null ? undefined : set.find(f => f.ordinal === worn);
  if (wornFace !== undefined) return { ok: true, face: wornFace };
  if (set.length === 1) return { ok: true, face: set[0]! };
  return { ok: false, refusal: "face-not-named", message: `face-not-named: this vessel serves ${litNames}; name the face this session wears (\`face=N\`)` };
}
