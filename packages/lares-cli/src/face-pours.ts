/**
 * face-pours — EVERY LIT FACE POURS, AND EACH NAMES ITSELF (operator ruling 2026-12-13, lay-and-bundle-burn: the founding road
 * reads found -> cards -> up -> census). A face pours by wearing it once with `settle: true` (the vessel answers after every
 * wiki leaf under `faces/<pet name>/` and its realms' roots ran its catch-up through INGEST), and the face worn before wears
 * again. The pour runs idempotently: a second one over the same tree lands nothing.
 *
 * TWO ROADS CALL IT. `persona new N` pours the one face it names (`pourFoundedFace`); `up` pours every lit face once through
 * the shim's `lares wear pour=true` (`pourLitFaces`), which also writes each lit face's label off its SEALED pet-name where
 * none stands yet: a founding inside the keeper's container reads config through a read-only bind, so its own label writes
 * land nowhere, and the first stand names each face instead. The stand then rests on the face worn before, else face 0.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/founding-runbook#/found
 */
import { pourOutcomeOf, pourOwesSeats, pourVerdict, type PourVerdict } from "@lararium/node";
import { ownPersonaPetname } from "@lararium/mesh/persona-petname";
import { sendCustodyFrame } from "./custody-door.js";
import { LIVE_SHARE_DOORS, landShares } from "./share-doors.js";
import { labelFaceAtNaming, faceRelationAtDoor } from "./face-labels.js";
import { sealedPetnameStore } from "./sealed-records.js";
import { faceWho } from "@lararium/mesh/face-who";
import { handCodeOf } from "@lararium/mesh/hand-refusal";

/** The household landing a founding's pour replays: every face, every realm wiki no share entry narrows. */
async function landHouseholdShares(): Promise<unknown> {
  return landShares(LIVE_SHARE_DOORS, await LIVE_SHARE_DOORS.faces());
}

/** What the founding's pour did, read off the pour's own outcome: poured whole (its counts, and the face worn again), or why
 *  it did not (each leaf that failed, stood unheld or refused, by name). */
export type FoundingPour =
  | { readonly poured: true; readonly landed: number; readonly leaves: number; readonly outside: number; readonly roads?: PourVerdict["roads"]; readonly wornAgain?: number;
      /** The other faces' leaves wait for a person to land their shares (`share-needs-hand`): nothing of this face's own failed. */
      readonly waitsForHand?: true;
      /** Folders that wait for a wiki this face does not hold yet, by name (`pourVerdict`). */
      readonly waits?: readonly string[] }
  | { readonly poured: false; readonly why: string; readonly reasons?: readonly string[]; readonly landed?: number; readonly leaves?: number; readonly roads?: PourVerdict["roads"]; readonly wornAgain?: number };

/**
 * Wear face `index` once with `settle: true` (the vessel answers after every leaf's catch-up ran, with what each poured), then
 * wear again the face the census named worn before. The pour reads WHOLE only where its own outcome says so (`pourVerdict`):
 * a wear that refuses, a vessel that names no outcome, and a leaf that failed, stood unheld or refused each read as no pour,
 * by name, never as success off a watch that armed.
 */
export async function pourFoundedFace(index: number, send: typeof sendCustodyFrame = sendCustodyFrame, land: () => Promise<unknown> = landHouseholdShares): Promise<FoundingPour> {
  const census = await send({ op: "census" });
  const worn = typeof census?.["worn"] === "number" ? census["worn"] as number : null;
  // THE POUR NAMES THE FACE IT RETURNS TO, so the vessel holds a write that names no place until that face wears again (`pour-mount`).
  const returns = worn !== null && worn !== index ? { returns: worn } : {};
  const first = await send({ op: "wear", face: index, yes: true, settle: true, ...returns });
  if (first === null) return { poured: false, why: "the vessel stopped answering" };
  if (first["status"] === "error") return { poured: false, why: typeof first["errorMessage"] === "string" ? first["errorMessage"] : "the wear refused" };
  if (typeof first["switchRefused"] === "string") return { poured: false, why: first["switchRefused"] };
  // HOUSEHOLD SCOPE BY DEFAULT (operator ruling 2026-12-09): a realm leaf a sibling minted reads unheld or outside in the new
  // face's first pour. The household seats land under the face worn before, which owns the realm and stands lit beside the
  // new face's grant (a sibling's own realm never lights under the new face's wear), then the new face settles again: its
  // stand lifts the carried entries and its pour pours each such leaf as it stands now.
  const firstOutcome = pourOutcomeOf(first["pour"]);
  let there = first;
  const failures: string[] = [];
  let waitsForHand = false;
  const wearBack = async (): Promise<boolean> => {
    const back = await send({ op: "wear", face: worn!, yes: true });
    const why = back === null ? "the vessel stopped answering"
      : back["status"] === "error" ? String(back["errorMessage"] ?? "the wear refused")
      : typeof back["switchRefused"] === "string" ? back["switchRefused"] : null;
    if (why !== null) { failures.push(`restore ${faceWho(worn!)}: ${why}`); return false; }
    return true;
  };
  try {
    if (firstOutcome !== null && pourOwesSeats(firstOutcome)) {
      if (worn !== null && worn !== index && !await wearBack()) return { poured: false, why: failures.join("; ") };
      try {
        if (await land() === null) failures.push("household share landing: share-apply received no vessel answer");
      }
      catch (error) {
        // A SHARE IS A PERSON'S ACT: a stand no person's hand runs lands none, and this face's own pour stands as its first settle read it.
        const why = error instanceof Error ? error.message : String(error);
        // The act's own code and the gate's two (an AI on the branch, a peer nothing reads) say one thing here: no person's hand read behind it.
        if ([handCodeOf("share-apply"), "hand-act-only", "hand-unattested"].some((code) => why.startsWith(`${code}:`))) waitsForHand = true;
        else failures.push(`household share landing: ${why}`);
      }
      if (failures.length === 0 && !waitsForHand) {
        const again = await send({ op: "wear", face: index, yes: true, settle: true, ...returns });
        if (again === null) failures.push("settled wear after household share landing: the vessel stopped answering");
        else if (again["status"] === "error" || typeof again["switchRefused"] === "string") failures.push(`settled wear after household share landing: ${again["switchRefused"] ?? again["errorMessage"] ?? "the wear refused"}`);
        else there = again;
      }
    }
  } catch (error) {
    failures.push(`founding pour: ${error instanceof Error ? error.message : String(error)}`);
  }
  let wornAgain: number | undefined;
  if (worn !== null && worn !== index) {
    try { if (await wearBack()) wornAgain = worn; }
    catch (error) { failures.push(`restore ${faceWho(worn!)}: ${error instanceof Error ? error.message : String(error)}`); }
  }
  if (failures.length > 0) return { poured: false, why: failures.join("; "), reasons: failures, ...(wornAgain !== undefined ? { wornAgain } : {}) };
  const again = wornAgain !== undefined ? { wornAgain } : {};
  const outcome = pourOutcomeOf(there["pour"]);
  if (outcome === null) return { poured: false, why: "the vessel answered the settled wear with no pour outcome, so nothing vouches that the pool poured", ...again };
  const verdict = pourVerdict(outcome);
  return verdict.whole
    ? { poured: true, landed: verdict.landed, leaves: verdict.leaves, outside: verdict.outside, ...(verdict.roads !== undefined ? { roads: verdict.roads } : {}), ...again, ...(waitsForHand ? { waitsForHand } : {}), ...(verdict.waits !== undefined ? { waits: verdict.waits } : {}) }
    : { poured: false, why: verdict.why.join("; "), reasons: [...verdict.why, ...(verdict.waits ?? [])], landed: verdict.landed, leaves: verdict.leaves, ...(verdict.roads !== undefined ? { roads: verdict.roads } : {}), ...again };
}

/** What one lit face's stand pour did: its pour, and the pet-name and relation its label carries (null where none answered). */
export interface LitFacePour {
  readonly handleIndex: number;
  readonly petname: string | null;
  readonly relation: string | null;
  readonly pour: FoundingPour;
}

/** Every lit face's stand pour, the face the vessel rests on after it, and why it stopped where it stopped before any pour. */
export interface LitFacesPour {
  readonly rest: number | null;
  readonly faces: readonly LitFacePour[];
  readonly whole: boolean;
  readonly why?: string;
}

/** The doors a stand pour walks: the custody door, the household landing, and the label each face writes off its sealed name. */
export interface LitFaceDoors {
  readonly send: typeof sendCustodyFrame;
  readonly land: () => Promise<unknown>;
  readonly label: (handleIndex: number) => Promise<{ readonly petname: string | null; readonly relation: string | null }>;
}

/**
 * A FACE NAMES ITSELF OFF ITS SEALED PET-NAME: the founding sealed each face's name in its own record, so the label (relation ->
 * pet-name) lands from that name and the relation the face's stage answers, where the founding's own write landed nowhere. A
 * label that already says the same thing takes no write. Never throws: a face with no sealed name or no relation labels nothing.
 */
export async function labelFromSealedName(handleIndex: number, relationOf: (handleIndex: number) => Promise<string | null> = faceRelationAtDoor): Promise<{ readonly petname: string | null; readonly relation: string | null }> {
  let petname: string | null = null;
  try { petname = (await ownPersonaPetname(sealedPetnameStore(), handleIndex)) ?? null; } catch { petname = null; }
  if (petname === null) return { petname: null, relation: null };
  return { petname, relation: await labelFaceAtNaming({ handleIndex, petname }, relationOf) };
}

const LIVE_DOORS: LitFaceDoors = { send: sendCustodyFrame, land: landHouseholdShares, label: (n) => labelFromSealedName(n) };

/**
 * THE STAND POURS EVERY LIT FACE ONCE (`lares wear pour=true`, the step the shim's `up` runs once the vessel holds its key). The
 * census names the lit set and the face worn; the vessel RESTS on that worn face, else on face 0, else on the lowest lit face,
 * and a vessel wearing none wears its rest first, so each pour wears back onto it. Each other lit face pours in ascending
 * order, the rest face last (its settle remounts nothing and pours each leaf as it stands after its siblings' pours), and
 * each face writes its label off its sealed pet-name. Whole only where every pour reads whole.
 */
export async function pourLitFaces(doors: Partial<LitFaceDoors> = {}): Promise<LitFacesPour> {
  const { send, land, label } = { ...LIVE_DOORS, ...doors };
  const census = await send({ op: "census" });
  if (census === null) return { rest: null, faces: [], whole: false, why: "the vessel stopped answering its census" };
  const lit = (Array.isArray(census["facesLit"]) ? census["facesLit"] as unknown[] : [])
    .filter((n): n is number => typeof n === "number" && Number.isSafeInteger(n)).sort((a, b) => a - b);
  if (lit.length === 0) return { rest: null, faces: [], whole: true };
  const worn = typeof census["worn"] === "number" ? census["worn"] as number : null;
  const rest = worn !== null && lit.includes(worn) ? worn : lit.includes(0) ? 0 : lit[0]!;
  if (worn !== rest) {
    const a = await send({ op: "wear", face: rest, yes: true });
    const why = a === null ? "the vessel stopped answering"
      : a["status"] === "error" ? String(a["errorMessage"] ?? "the wear refused")
      : typeof a["switchRefused"] === "string" ? a["switchRefused"] : null;
    if (why !== null) return { rest, faces: [], whole: false, why: `the rest face ${faceWho(rest)} did not wear: ${why}` };
  }
  const faces: LitFacePour[] = [];
  for (const n of [...lit.filter((f) => f !== rest), rest]) {
    const pour = await pourFoundedFace(n, send, land);
    let named: { readonly petname: string | null; readonly relation: string | null };
    try { named = await label(n); } catch { named = { petname: null, relation: null }; }
    faces.push({ handleIndex: n, petname: named.petname, relation: named.relation, pour });
  }
  return { rest, faces, whole: faces.every((f) => f.pour.poured) };
}
