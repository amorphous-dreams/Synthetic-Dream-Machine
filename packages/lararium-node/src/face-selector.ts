/**
 * face-selector — which face a command acts as. Never a silent `h0`.
 *
 * THE WORN FACE SETS THE DEFAULT REACH (lar:///ha.ka.ba/memory/rulings/the-worn-face-is-the-default-reach): a command that
 * names no face acts as the ONE face standing open, and with several open, as the face the operator WEARS (`lares wear N`, the
 * mounted face). Several open and none worn refuses by name (`none-worn`), so an act never lands on whichever face stands first.
 * A face a caller names (an act ON that face's own keys or custody) wins; under `worn` it answers only while it stands open.
 */
import { unlockedFaceOrdinals } from "./custody-seat.js";
import { mountedFaceOrdinal } from "./node-vessel-identity.js";

export class FaceNotNamed extends Error {
  /** The refusal's class, for the one log line: `none-held` · `none-worn` · `name-one` · `face-not-open` · `face-record-other-face`. */
  readonly klass: string;
  constructor(message: string, klass = "name-one") { super(message); this.klass = klass; }
}

/** A seat named a face that stands shut on this vessel. */
export class FaceNotOpen extends FaceNotNamed {
  constructor(message: string) { super(message, "face-not-open"); }
}

export async function resolveFace(named?: number, opts: { readonly worn?: boolean } = {}): Promise<number> {
  if (named !== undefined && opts.worn !== true) return named;
  const open = await unlockedFaceOrdinals();   // a locked custody refuses here, by its own name
  if (named !== undefined) {
    if (open.includes(named)) return named;
    throw new FaceNotOpen(`face-not-open: the face h${named} does not stand open on this vessel${open.length > 0 ? ` (open: ${open.map((i) => `h${i}`).join(", ")})` : ""}: open it with \`lares pulama light ${named}\`, or name an open face`);
  }
  if (open.length === 1) return open[0]!;
  if (open.length === 0) throw new FaceNotNamed("this vessel holds no face: found one with `lares persona new`", "none-held");
  const mounted = mountedFaceOrdinal();
  if (mounted !== undefined && open.includes(mounted)) return mounted;
  throw new FaceNotNamed(`this vessel stands faces ${open.map((i) => `h${i}`).join(", ")} open and wears none of them: wear one (\`lares wear N\`)`, "none-worn");
}

/**
 * A face record's arguments bound to the session's face: every face-naming key (`face`, `handleIndex`) set to `ordinal`, or
 * null where a key names another face. A record reads its face by whichever key it takes, so both name the one face.
 */
export function faceVerbArgs(args: Readonly<Record<string, unknown>>, ordinal: number): Record<string, unknown> | null {
  for (const key of ["face", "handleIndex"] as const) if (args[key] !== undefined && args[key] !== ordinal) return null;
  return { ...args, face: ordinal, handleIndex: ordinal };
}
