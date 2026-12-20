/**
 * seat-hand — THE AI SEAT ACTS INSIDE THE LIT SET (the lit set's custody rule, sealed-store#/the-lit-set).
 *
 * Every call the MCP seat sends over the UDS (`lares_mcp.py` -> `lares_uds.py`) carries the seat kind `seat: "ai"` on its
 * request line, and every session it opens rides the `seat` hand. The vessel reads that MARK, never the absence of a session.
 * EACH SESSION WEARS ONE FACE INSIDE THE LIT SET (the faces the holder names open: under a pūlama, the set it lights this
 * vessel): a call so marked (or a `seat` session) may name any lit face, and one naming a face outside the set refuses
 * `face-dark`, naming the set (`wearInside`, `@lararium/mesh/lit-faces`), and a set that reads empty or doubled refuses
 * by its own reading. Where custody names no set (it rests shut, or the door holds no reader), the worn face alone passes
 * and another refuses `face-hand-refused`. A call that names none acts as the worn face, as `face.resolve` answers it. The
 * operator's own hand (the CLI's seed, import, share and vault doors) carries no seat kind and may name any open face.
 *
 * READING ANOTHER FACE STANDS APART FROM ACTING AS IT (operator ruling 2026-11-20, state/decisions "the cross-face reach"). A
 * face named by `face`, `handleIndex` or a session's ref names the face a call ACTS AS, and the rule above holds it. A tiddler
 * door or meme verb naming another face as its `target` VISITS that face while the call keeps the face it wears
 * (`crossFaceTargetAtDoor`): a read or render reaches a LIT target with no lei, a pet name resolving to its ordinal here; a bag
 * naming a PRIVATE layer refuses first, before any name resolves (`cross-face-private`); a write naming another face refuses
 * (`cross-face-write-refused`: a put leaves its record through the address of the face's own realm, under its pet name, `<realm>:lar:///x`). Whether the target stands lit, the
 * target's own face actor answers (`face-lifecycle` `admitVisit`, at the door's `gateFor`): a shut target refuses `face-not-open`.
 * "The face the call wears" names the SESSION's own face on a session (never the mount), and the mount on the one-shot line,
 * which presents the worn face alone. The rule binds every hand, the operator's included: a target names a visit, never a wear.
 *
 * F7'S STANDING RULING HOLDS: on one machine, for the catfood, authority rides BY DESIGNATION. The seat kind is a designation
 * the seat's own client writes, not a proof: a process that writes the operator's line instead reads as the operator's hand.
 * It keeps an honest seat inside its lane; it does not stand against a hostile process on the same machine.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */

import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import { litFacesOf, wearInside } from "@lararium/mesh/lit-faces";
import { bagUri } from "@lararium/mesh/lar-uris";
import { CROSS_FACE_PRIVATE, CROSS_FACE_READ_VERBS, CROSS_FACE_TARGET_VERBS, crossFacePrivateRefusal } from "@lararium/mesh/cross-face-reach";

/** The seat kinds a request line names. */
export type SeatKind = "ai";

/** The seat kind a UDS request line names, or null (the operator's hand). Only the exact designation reads as one. */
export function seatKindOf(frame: unknown): SeatKind | null {
  return frame !== null && typeof frame === "object" && (frame as Record<string, unknown>)["seat"] === "ai" ? "ai" : null;
}

/** The face an argument bag names (`face` or `handleIndex`, a whole number or `h<N>`), or null where it names none. */
export function namedFaceOf(args: unknown): number | null {
  if (args === null || typeof args !== "object") return null;
  for (const key of ["face", "handleIndex"]) {
    const v = (args as Record<string, unknown>)[key];
    if (typeof v === "number" && Number.isSafeInteger(v) && v >= 0) return v;
    if (typeof v === "string" && /^h?(0|[1-9]\d*)$/.test(v)) return Number(v.replace(/^h/, ""));
  }
  return null;
}

/** The face a session's `faceRef` names by ordinal (`h<N>`), or null for a ref that names none that way. */
export function faceRefOrdinal(faceRef: unknown): number | null {
  return typeof faceRef === "string" && /^h(0|[1-9]\d*)$/.test(faceRef) ? Number(faceRef.slice(1)) : null;
}

/**
 * The refusal an AI seat's call meets, or null. A seat (by its kind, or by the `seat` hand) naming a face outside the lit set
 * refuses `face-dark`, naming the set; a set that reads empty or doubled refuses by its own reading (`lit-faces-empty`,
 * `lit-faces-duplicate`). Where custody names no set (`lit` null), naming a face other than the worn one refuses
 * `face-hand-refused`. A call naming no face passes (it acts as the worn face), and so does the operator's hand.
 */
export function seatFaceRefusal(input: { readonly seat: SeatKind | null; readonly named: number | null; readonly worn: number | null; readonly lit?: readonly number[] | null }): string | null {
  if (input.seat === null || input.named === null) return null;
  if (input.lit !== null && input.lit !== undefined) {
    const set = litFacesOf(input.lit);
    if (!set.ok) return set.message;
    const wear = wearInside(set.faces, input.named, input.worn);
    return wear.ok ? null : wear.message;
  }
  if (input.worn !== null && input.named === input.worn) return null;
  return `face-hand-refused: the AI seat acts as the worn face${input.worn !== null ? ` (h${input.worn})` : ""} alone, and this call names h${input.named}; only the operator's own hand (\`lares bag share\`) names another face. To READ another lit face, name it as the call's \`target\``;
}

/** The class a seat refusal names (`face-dark`, `lit-faces-empty`, `face-hand-refused`): the text before its first colon. */
export function seatRefusalClass(refusal: string): string {
  const at = refusal.indexOf(":");
  return at < 0 ? refusal : refusal.slice(0, at);
}

/** A visit's answer at the door: the args the call carries on (the target resolved to its ordinal), or the refusal. */
export type CrossFaceAtDoor =
  | { readonly ok: true; readonly args: Record<string, unknown> | undefined }
  | { readonly ok: false; readonly refusal: string; readonly message: string };

/**
 * THE DOOR RESOLVES A VISIT. A tiddler door or meme verb (`CROSS_FACE_TARGET_VERBS`) naming a `target` face, by ordinal
 * (`1`, `"h1"`) or by the pet name the vessel holds for it: a bag naming a PRIVATE layer refuses `cross-face-private` first,
 * before any name resolves; a target naming the face the call wears reads as none (the target leaves the args); a write naming
 * another face refuses `cross-face-write-refused`; a pet name no face holds refuses `target-unknown`, and one two faces hold `target-ambiguous`. PET
 * NAMES MATCH CASE FOLDED (`Mara` and `mara` name one face; two faces whose names fold alike refuse `target-ambiguous`), and a
 * word spelled as an ordinal (`1`, `h1`) that some face also holds as its pet name refuses `target-ambiguous`, so no name poses
 * as another face's ordinal. A read naming another face passes with `target` as its ordinal, and the door's `gateFor` admits it
 * on that face's actor (one owner of whether a face stands lit, and of its close); any other verb passes untouched. `worn`
 * names the face the call wears: the mount on the one-shot line, the session's own face on a session.
 */
export async function crossFaceTargetAtDoor(input: {
  readonly verb: string;
  readonly args: Record<string, unknown> | undefined;
  readonly worn: number | null;
  readonly petnames?: () => Promise<ReadonlyArray<readonly [number, string]>>;
}): Promise<CrossFaceAtDoor> {
  // THE DOOR READS THE INNER VERB: a `call` names its target among its params, under the verb its word names
  // (`callInnerVerbOf`); the door judges that verb and those params, and the call carries the params it answers.
  const params = input.args?.["params"];
  const inner = callInnerVerbOf(input.verb, input.args);
  if (inner !== input.verb && params !== null && typeof params === "object" && !Array.isArray(params)) {
    const read = await crossFaceTargetAtDoor({ ...input, verb: inner, args: params as Record<string, unknown> });
    if (!read.ok || read.args === params) return read.ok ? { ok: true, args: input.args } : read;
    // A call's params ride as words: the ordinal the door resolved rides as its `h<N>` spelling.
    const bound = read.args ?? {};
    return { ok: true, args: { ...input.args, params: typeof bound["target"] === "number" ? { ...bound, target: `h${bound["target"]}` } : bound } };
  }
  const { verb } = input;
  const raw = input.args?.["target"];
  if (input.args === undefined || raw === undefined || !CROSS_FACE_TARGET_VERBS.has(verb)) return { ok: true, args: input.args };
  const args: Record<string, unknown> = input.args;
  const refuse = (refusal: string, why: string): CrossFaceAtDoor => ({ ok: false, refusal, message: `${refusal}: ${verb} — ${why}` });
  // PRIVATE FIRST, before any name resolves: a call that names a target and a private bag refuses whatever the target names.
  if (typeof args["bag"] === "string") {
    const bag = /^lar:/i.test(args["bag"]) ? args["bag"] : bagUri(args["bag"]);
    const refusal = crossFacePrivateRefusal(bag);
    if (refusal !== null) return { ok: false, refusal: CROSS_FACE_PRIVATE, message: `${refusal}; ${verb} moved nothing` };
  }
  const fold = (name: string): string => name.trim().toLowerCase();
  const holders = async (word: string): Promise<number[]> =>
    (await input.petnames?.().catch(() => []) ?? []).filter(([, name]) => fold(name) === fold(word)).map(([face]) => face);
  let target: number | null = null;
  if (typeof raw === "number" && Number.isSafeInteger(raw) && raw >= 0) target = raw;
  else if (typeof raw === "string" && /^h?(0|[1-9]\d*)$/i.test(raw.trim())) {
    // A word spelled as an ordinal names that ordinal, unless some face also holds it as a pet name: then it names neither.
    const posing = await holders(raw);
    if (posing.length > 0) return refuse("target-ambiguous", `${JSON.stringify(raw)} reads as a handle index and as the pet name of ${posing.map((f) => `h${f}`).join(", ")}; rename that face, or name the face by another spelling of its index`);
    target = Number(raw.trim().replace(/^h/i, ""));
  } else if (typeof raw === "string" && raw.trim() !== "") {
    const named = await holders(raw);
    if (named.length === 0) return refuse("target-unknown", `no face of this vessel answers to the pet name ${JSON.stringify(raw)}; name it by its handle index (\`h<N>\`)`);
    if (named.length > 1) return refuse("target-ambiguous", `${named.length} faces answer to the pet name ${JSON.stringify(raw)}, case folded (${named.map((f) => `h${f}`).join(", ")}); name one by its handle index`);
    target = named[0]!;
  } else return refuse("target-unknown", `the target ${JSON.stringify(raw)} names no face`);
  if (target === input.worn) {
    const { target: _worn, ...rest } = args;
    return { ok: true, args: rest };
  }
  if (!CROSS_FACE_READ_VERBS.has(verb)) {
    return refuse("cross-face-write-refused", `it names face h${target} while the call wears ${input.worn === null ? "no face" : `h${input.worn}`}; a seat reads and renders another lit face, and a write through a target flag stays with the face the call wears, so nothing moved; a put names the face's own realm, under its pet name, in its address (\`<realm>:lar:///<path>\`) and leaves the record in that face's working layer at once, and a delete or any other write there needs that face worn (\`lares wear <n>\`)`);
  }
  return { ok: true, args: { ...args, target } };
}
