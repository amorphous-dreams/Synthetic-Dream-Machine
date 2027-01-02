/**
 * pour-mount — A POUR BORROWS THE MOUNT, NEVER THE READER'S HERE. `lares up` pours each lit face by wearing it in turn
 * (`face-pours`), and a blank address reads as the worn face, so a write that named no place landed in whichever face the pour
 * had reached (lar:///ha.ka.ba/kina/a-warm-up-write-wears-the-keeps-face). The pour's wear names the face it returns to
 * (`returns`), and until that face wears again a write naming no place refuses `mount-pours`: the CLI's outbox reads that word
 * as "not yet", keeps the write, and lands it in the face that returned.
 *
 * The mark reads only while the face it was laid for still wears the mount, so a wear that refused, a lock or a slide leaves
 * none behind. It rests in session memory beside the mount. DAM: no clock, no IO.
 */
import { faceWho } from "@lararium/mesh/face-who";
import { callInnerVerbOf } from "@lararium/mesh/call-inner-verb";
import { qualifiedLarOf } from "@lararium/mesh/realm-prefix";
import { mountedFaceOrdinal } from "./node-vessel-identity.js";

let mark: { readonly face: number; readonly returns: number } | null = null;

/** Run a wear under its mark: a pour's wear (`returns` names another face) lays it first; any other wear that took the mount lifts it. */
export async function wearMarked<T>(face: number, returns: number | undefined, wear: () => Promise<T>): Promise<T> {
  const pours = returns !== undefined && returns !== face;
  if (pours) mark = { face, returns };
  const out = await wear();
  if (!pours && mountedFaceOrdinal() === face) mark = null;
  return out;
}

/** The face a pour returns the mount to, or null where the mount stands by the operator's own wear. */
export const pourReturnsTo = (): number | null => (mark !== null && mountedFaceOrdinal() === mark.face ? mark.returns : null);

/** The writes that land where the reader stands, so a borrowed face would take them: a record, a msg, a cast, a wiki's founding, leaving and sharing, a circle. */
const LANDS_HERE: ReadonlySet<string> = new Set(["tiddler-put", "tiddler-delete", "tiddler-rename", "msg", "oracle-cast", "init-wiki", "place-make", "place-turn", "retire-wiki", "leave-wiki", "share-set", "share-apply", "circle-add", "circle-remove"]);

/** Whether a call's own words name a place: an address with a realm, a seat or a wiki in it, another face, or a wiki by recipe. */
function namesPlace(params: Readonly<Record<string, unknown>>): boolean {
  if (typeof params["recipe"] === "string" && params["recipe"] !== "" && params["recipe"] !== "default") return true;
  const lar = typeof params["title"] === "string" ? qualifiedLarOf(params["title"]) : null;
  return lar !== null && (lar.owner !== null || lar.who !== null || (lar.slug !== null && lar.slug !== "default"));
}

/**
 * The refusal a call on the borrowed mount meets, or null where it may run. A record write meets it, and so does a call whose word
 * no gate can read as a read (`callInnerVerbOf` answers the envelope); the named reads and every other verb keep their path.
 */
export function pourRefusal(verb: string, args: Readonly<Record<string, unknown>> | undefined, returns: number | null): string | null {
  if (returns === null) return null;
  const inner = callInnerVerbOf(verb, args);
  if (inner !== "call" && !LANDS_HERE.has(inner)) return null;
  const params = verb === "call" ? args?.["params"] : args;
  if (params !== null && typeof params === "object" && !Array.isArray(params) && namesPlace(params as Record<string, unknown>)) return null;
  return `mount-pours: the stand pours another face and returns to ${faceWho(returns)}, so a call that names no place would run in the face the pour borrowed; nothing ran. Ask again once ${faceWho(returns)} wears, or name the place in the address (lar://<face>@/<path>)`;
}
