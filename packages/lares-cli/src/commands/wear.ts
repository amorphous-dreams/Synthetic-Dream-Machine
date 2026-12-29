/**
 * `lares wear [N]` — THE PŪLAMA'S DIAL OPENS CUSTODY; WEAR CHOOSES THE FACE.
 *
 * The vessel's mount moves to face hN, a face the pūlama holds lit, and the vessel composes again on it. A wear asks no route
 * and carries none: its frame names the face and nothing beside it, so nothing here reaches for a prompt. A vessel holding no
 * key under a pūlama dials it first (one `unlock` frame that carries no credential: the route lives at the keeper alone), then
 * wears N; a bare `wear` dials alone and lets the vessel mount its own face. A vessel holding no key and no pūlama refuses
 * `custody-locked`: no route opens a vessel here.
 *
 * A wear that lands replays the share landing (`share-apply`): a grant's entries carried for the face now worn
 * lift into its own catalog half, the face already worn among them (its mount stood before the grant landed), and the wear
 * names what moved and what still waits on a shut face.
 *
 * A WEAR THAT TURNS THE FACE FLUSHES EVERY SHORE FIRST, inside the vessel (the composition's whole-island flush, the one its
 * teardown runs), while the face it leaves still stands mounted, and its answer carries the reading (`shore`), printed here one
 * line per island. Where the flush leaves a record unwritten, or an island gives no answer, the vessel refuses
 * `shore-unwritten` and names each one; a person at a terminal is asked whether to turn anyway, and an agent carries `yes=true`
 * (the frame's `yes: true`), as every confirm in this CLI reads.
 *
 * `pour=true` (the frame's `settle: true`) waits for the worn face's pour: every wiki leaf under its root and its realms'
 * roots runs its catch-up, and the answer reads that pour's own outcome (`pourVerdict`), so a pour that failed or refused
 * answers non-zero with each leaf's reason, never success off a watch that armed.
 *
 * A BARE `wear pour=true` POURS EVERY LIT FACE ONCE (`pourLitFaces`): the step the shim's `up` runs once the vessel holds its
 * key, so the founding road reads found -> cards -> up -> census. Each lit face wears settled once and writes its label off
 * its sealed pet-name, and the vessel rests on the face worn before, else face 0. A second run lands nothing new.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house
 */
import { sendCustodyFrame, type CustodyDoorAnswer } from "../custody-door.js";
import { helpLines } from "../command-help.js";
import { createInterface } from "node:readline/promises";
import { emit, refuseUsage, wantsJson } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";
import { LIVE_SHARE_DOORS, shareDoorsAt, demotedLine, landShares, unhandedLine } from "../share-doors.js";
import { pourOutcomeOf, pourOwesSeats, pourVerdict, readOwnHand, roadLines, type HandReading } from "@lararium/node";
import { pourLitFaces, type LitFacesPour } from "../face-pours.js";
import { faceWho } from "@lararium/mesh/face-who";

/**
 * HOW THIS COMMAND READS THE HAND THAT RUNS IT: the house hand gate (`readOwnHand`), off its own branch, never a harness mark
 * alone (a chain that reads nothing carries no mark). A reading of `hand-act-only` names the frame's `seat: "ai"`, a word that
 * only NARROWS what the vessel reads: it reads the line's peer again and decides. A test names another reading.
 */
export type WearHand = () => HandReading;
let readHandOfWear: WearHand = () => readOwnHand({ proveRoute: false });
export function setWearHand(read: WearHand): void { readHandOfWear = read; }

/** The face the line names: the positional, else `face=N`; null where neither names one, NaN where a word names no handle index. */
function faceNamed(args: ParsedArgs): number | null {
  const raw = args.positional[0] ?? args.options["face"];
  if (raw === undefined) return null;
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) return Number.NaN;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : Number.NaN;
}

/** What each reading a pūlama waits on asks of the operator. */
export function pulamaWaitsLine(waits: string): string {
  const next = waits === "pulama-locked" ? "the pūlama rests unlit, and no unlock try was spent on it; `lares rite hoala` lights it (a hoʻāla lei where one holds a return, else your route once on a terminal) and dials again"
    : waits === "pulama-image-unadmitted" ? "this vessel's image stands unadmitted and it carries no offer; `lares rite hoala` steps the tag back to an admitted image kept here and stands that; or admit this image by hand at the pūlama (`lares pulama admit`), or raise it through its gate (`lares rite kukulu`)"
    : waits === "pulama-unreachable" ? "no pūlama answers its socket, and no unlock try was spent on the silence; `lares rite hoala` stands the keeper first (by hand: `lares up`), lights it (a hoʻāla lei, else your route once on a terminal) and dials again"
    : waits === "composition-refused" ? "the pūlama served a session and the vessel refused to compose over it, so the session left; the vessel's log names the fault (`[lararium] the sovereign composition refused: …`), and a restart alone changes nothing"
    : waits.startsWith("kukulu-") || waits.startsWith("lei-") || waits.startsWith("rite-") ? "a rebuilt vessel enters by the rite: string a kukulu lei and run `lares rite kukulu`, which carries the lei and its vouch to the pūlama"
    : "read the pūlama's own log for that reading";
  return `this vessel's custody rests with a pūlama, and the pūlama serves it no session (${waits}). No route typed here opens it: ${next}.`;
}

/**
 * The custody reading once the vessel's dial settles. A dial frame dies with the composition it tears down, so the probe after
 * it may land inside the recomposition: no socket answers yet, or the door answers `composing` while the session still stands
 * and names nothing it waits on. It asks again across that gap until the door settles; no count of asks and no span ends it
 * (unknown means wait), and the caller, a person or a spirit, may interrupt.
 */
async function settledCustody(): Promise<Record<string, unknown>> {
  const probe = await sendCustodyFrame({ op: "custody" });
  if (probe?.["op"] !== "custody") throw new Error("the held custody read lost its transport; its outcome remains unknown");
  return probe;
}

/** The dial's outcome: the vessel stands served (its standing named), or a refusal by code with the line that names it. */
type DialOutcome = { readonly ok: true; readonly standing: string; readonly data: Record<string, unknown> } | { readonly ok: false; readonly code: string; readonly message: string; readonly data?: Record<string, unknown> };

/**
 * THE DIAL: the vessel asks its pūlama again for a session (an `unlock` frame carrying no credential). The answer names a session
 * or what the pūlama waits on; where the frame dies with the composition it tore down, the settled probe names it.
 */
async function dialPulama(): Promise<DialOutcome> {
  const a = await sendCustodyFrame({ op: "unlock" });
  if (a === null) {
    const probe = await settledCustody();
    const named = (probe["pulama"] as { waits?: unknown } | undefined)?.waits;
    if (typeof named === "string") return { ok: false, code: "pulama-waits", message: pulamaWaitsLine(named), data: probe };
    // A DIAL THAT SETTLED WITH A SESSION STANDING: the dial landed, and its answer rode the composition it tore down.
    if ((probe["pulama"] as { session?: unknown } | undefined)?.session === true) return { ok: true, standing: typeof probe["standing"] === "string" ? probe["standing"] : "?", data: probe };
    return { ok: false, code: "daemon-unreachable", message: "the vessel stopped answering before it asked its pūlama" };
  }
  if (a["reading"] === "opens" || a["reading"] === "already-unlocked") return { ok: true, standing: typeof a["standing"] === "string" ? a["standing"] : "?", data: a };
  const waits = typeof (a["pulama"] as { waits?: unknown } | undefined)?.waits === "string" ? (a["pulama"] as { waits: string }).waits : "unknown";
  // The vessel names the composition's own fault where it refused over the session: the line carries it.
  return { ok: false, code: "pulama-waits", message: `${pulamaWaitsLine(waits)}${typeof a["refused"] === "string" ? ` The vessel's composition refused: ${a["refused"]}.` : ""}`, data: a };
}

/** One line per island of the shore's flush the wear asked: what each wrote, and each record it left unwritten. */
export function shoreLines(shore: unknown): string[] {
  const islands = (shore as { islands?: unknown } | null)?.islands;
  if (!Array.isArray(islands)) return [];
  return (islands as Array<Record<string, unknown>>).map((p) => p["answered"] !== true
    ? `shore: ${String(p["island"])} did not answer: ${typeof p["refusal"] === "string" ? `${p["refusal"]}: ` : ""}${String(p["why"])}`
    : `shore: ${String(p["island"])} wrote ${Number(p["writtenCount"] ?? 0)} owed carrier(s)${Number(p["unwrittenCount"] ?? 0) > 0
      ? `; ${Number(p["unwrittenCount"])} left unwritten: ${(Array.isArray(p["unwritten"]) ? (p["unwritten"] as Array<Record<string, unknown>>) : []).map((u) => `${String(u["state"])} ${String(u["uri"])} (${String(u["why"])})`).join("; ")}`
      : ""}`);
}

/** What a wear's answer means to a person. */
function wearLine(a: CustodyDoorAnswer): string {
  const standing = typeof a["standing"] === "string" ? a["standing"] : "?";
  const worn = faceWho(Number(a["face"]));
  if (a["already"] === true) return `${worn} stands worn already; the vessel stands as ${standing}.`;
  if (typeof a["switchRefused"] === "string" && a["held"] === false) {
    return `the composition wearing ${worn} did not stand (${a["switchRefused"]}), and the face it left would not stand again either: the vessel dropped its key and stands as ${standing}; dial its pūlama again (\`lares wear\`).`;
  }
  if (typeof a["switchRefused"] === "string") {
    const again = typeof a["wornAgain"] === "number" ? `${faceWho(a["wornAgain"])} worn again` : "no face worn";
    return `the composition wearing ${worn} did not stand: ${worn} did not stand (${a["switchRefused"]}); ${again}, and the vessel key stays held.`;
  }
  return `wearing ${worn}: the vessel stands as ${standing}. This verb asked for no route.`;
}

export async function cmdWear(given: ParsedArgs): Promise<number> {
  // A wear answers in prose (the shim's `up` chain runs it detached, and one sentence reads where the frame read); `json=true` answers the envelope.
  const args = given;
  const face = faceNamed(args);
  if (face !== null && Number.isNaN(face)) {
    return refuseUsage(args, "wear", helpLines("wear"), "name the face to wear by its index (a whole number from 0)");
  }
  const refuse = (code: string, message: string, data?: CustodyDoorAnswer): number => {
    emit(args, { ok: false, error: { code, message }, ...(data ? { data } : {}), human: () => console.error(`lares wear: ${message}`) });
    return 1;
  };
  // THE DOOR READS FIRST: a vessel holding no key under a pūlama dials it; one with no pūlama takes no wear.
  const door = await sendCustodyFrame({ op: "custody" });
  if (door === null || door["op"] !== "custody") return refuse("daemon-unreachable", "no vessel answers its custody door: stand it (`lares up`), then wear");
  let standing = typeof door["standing"] === "string" ? door["standing"] : "?";
  if (door["unlocked"] !== true) {
    if (typeof door["pulama"] !== "object" || door["pulama"] === null) {
      return refuse("custody-locked", "this vessel holds no key and no pūlama keeps its custody: a house founds under a pūlama (`lares found`), whose dial opens it; a wear asks no route");
    }
    const dial = await dialPulama();
    if (!dial.ok) return refuse(dial.code, dial.message, dial.data);
    standing = dial.standing;
    if (face === null && args.flags["pour"] === true) return await pourEveryLitFace(args);
    if (face === null) {
      emit(args, { ok: true, data: dial.data, human: () => console.log(`this vessel stands by its pūlama, which holds its custody open: it stands as ${standing}. This verb asked for no route.`) });
      return 0;
    }
  } else if (face === null && args.flags["pour"] === true) {
    return await pourEveryLitFace(args);
  } else if (face === null) {
    emit(args, { ok: true, data: { reading: "already-unlocked", standing }, human: () => console.log(`the vessel holds its key and stands as ${standing}; name a lit face to wear another (\`lares wear N\`).`) });
    return 0;
  }
  return await wearOpenFace(args, face, "wear");
}

/** The wear frame and its answer, over a vessel already read holding its key (`verb` names the command the refusal speaks for). */
export async function wearOpenFace(args: ParsedArgs, face: number, verb: string): Promise<number> {
  const refuse = (code: string, message: string, data?: CustodyDoorAnswer): number => {
    emit(args, { ok: false, error: { code, message }, ...(data ? { data } : {}), human: () => console.error(`lares ${verb}: ${message}`) });
    return 1;
  };
  // The gate reads the branch once: an AI harness on the branch names the frame's seat, a word that only narrows.
  const hand = readHandOfWear();
  const seatAi = "refusal" in hand && hand.refusal === "hand-act-only";
  const settle = args.flags["pour"] === true;
  const send = (yes: boolean): Promise<CustodyDoorAnswer | null> => sendCustodyFrame({ op: "wear", face, ...(seatAi ? { seat: "ai" as const } : {}), ...(yes ? { yes: true as const } : {}), ...(settle ? { settle: true as const } : {}) });
  let a = await send(args.flags["yes"] === true);
  // THE SHORE'S FLUSH LEFT RECORDS UNWRITTEN: a person at a terminal answers whether to turn anyway; an agent carries yes=true.
  if (a !== null && a["status"] === "error" && (a["refusal"] as { reason?: unknown } | undefined)?.reason === "shore-unwritten") {
    const named = shoreLines((a["refusal"] as { shore?: unknown }).shore).join("\n  ");
    if (!wantsJson(args) && process.stdin.isTTY === true && process.stdout.isTTY === true) {
      console.error(`lares ${verb}: the shore's flush left records unwritten on the face this wear turns away from:\n  ${named}`);
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const word = await rl.question("they rest in the store, and their mirrors stay behind until that face is worn again; turn anyway? [y/N] ");
      rl.close();
      if (!/^y(es)?$/i.test(word.trim())) { console.log("aborted; the face worn stays worn"); return 1; }
      a = await send(true);
    } else {
      return refuse("shore-unwritten", `the shore's flush left records unwritten on the face this wear turns away from; they rest in the store, and their mirrors stay behind until a hand wears that face again:\n  ${named}\nturn anyway: lares wear ${face} yes=true`, a);
    }
  }
  if (a === null) return refuse("daemon-unreachable", "the vessel stopped answering before the wear landed — check `lares vault status`, then wear again");
  const refusal = a["refusal"] as { reason?: unknown } | undefined;
  if (a["status"] === "error") {
    const reason = typeof refusal?.reason === "string" ? refusal.reason : "wear-refused";
    return refuse(reason, typeof a["errorMessage"] === "string" ? a["errorMessage"] : `the wear refused (${reason})`, a);
  }
  if (typeof a["switchRefused"] === "string") return refuse("wear-refused", wearLine(a), a);
  // A WEAR REPLAYS THE SHARE LANDING (sealed-store#/the-share-config): the entries a grant carried for the face
  // now worn lift into its own catalog half, and a grant that waited on a face this vessel now holds lit lands. A wear onto
  // the face already worn remounts nothing, so this replay alone reaches a grant landed since that face's mount. A replay over
  // a landed share moves nothing.
  const shares = await replayShares(typeof a["seated"] === "number" ? a["seated"] : undefined);
  // A REALM LEAF THE CAP KEPT OUT POURS AGAIN ONCE THE HOUSEHOLD SEATS LAND (household scope by default, operator ruling
  // 2026-12-09): the wear's pour ran before this landing seated the face, so a settled wear whose pour read a leaf outside or
  // unheld asks
  // the settle once more on the same face, which remounts nothing and pours each such leaf again as it stands now.
  const first = settle ? pourOutcomeOf(a["pour"]) : null;
  const settled = first !== null && shares.landed !== null && pourOwesSeats(first) ? await send(true) : null;
  const poured = settled !== null && settled["status"] !== "error" ? settled : a;
  // THE POUR READS ITS OWN OUTCOME: a settled wear whose vessel named none, or whose verdict reads torn, answers non-zero.
  const outcome = settle ? pourOutcomeOf(poured["pour"]) : null;
  const verdict = outcome !== null ? pourVerdict(outcome) : null;
  const tornWhy = !settle ? null : verdict === null ? ["the vessel answered the settled wear with no pour outcome, so nothing vouches that the pool poured"] : verdict.whole ? null : [...verdict.why];
  emit(args, {
    ...(tornWhy !== null ? { ok: false as const, error: { code: "pour-torn", message: `${faceWho(face)} stands worn, and its pour did not land whole: ${tornWhy.join("; ")}` } } : { ok: true as const }),
    data: { ...a, ...(verdict !== null ? { pourVerdict: verdict } : {}), ...(shares.landed ? { shares: shares.landed } : {}), ...(shares.waits ? { sharesWait: shares.waits } : {}), ...(shares.unhanded ? { sharesUnhanded: shares.unhanded } : {}), ...(shares.demoted ? { sharesDemoted: shares.demoted } : {}) },
    human: () => {
      console.log(wearLine(a));
      if (verdict !== null && verdict.whole) console.log(`pour: ${verdict.leaves} leaf(s) poured through INGEST, ${verdict.landed} carrier(s) landed${verdict.outside > 0 ? `, ${verdict.outside} realm leaf(s) belong to other faces` : ""}`);
      for (const line of verdict?.waits ?? []) console.log(`  ${line}`);
      if (tornWhy !== null) { console.error("pour: did not land whole:"); for (const why of tornWhy) console.error(`  ${why}`); }
      for (const line of roadLines(verdict?.roads)) console.log(`  ${line}`);
      for (const line of shoreLines(a["shore"])) console.log(line);
      for (const line of sharesLines(shares.landed, face)) console.log(line);
      if (shares.demoted) console.log(shares.demoted);
      if (shares.unhanded) console.error(shares.unhanded);
      if (shares.waits) console.error(`shares: the share config waits (${shares.waits}); \`lares wiki share list=true\` reads it`);
    },
  });
  return tornWhy !== null ? 1 : 0;
}

/** One line per lit face of the stand's pour: what it poured and the name its label carries, or why it did not land whole. */
export function litPourLines(read: LitFacesPour): { readonly out: string[]; readonly err: string[] } {
  const out: string[] = [], err: string[] = [];
  for (const f of read.faces) {
    const named = f.petname !== null ? faceWho(f.handleIndex, f.petname) : `${faceWho(f.handleIndex)} (no sealed pet-name answered)`;
    const label = f.relation !== null ? `labelled ${f.relation}` : "no label written (its stage answered no relation)";
    if (f.pour.poured) out.push(`pour: ${named} poured whole: ${f.pour.leaves} leaf(s), ${f.pour.landed} carrier(s) landed${f.pour.outside > 0 ? `, ${f.pour.outside} realm leaf(s) belong to other faces${f.pour.waitsForHand ? " and wait for a person's hand (`lares wiki share` at a terminal)" : ""}` : ""}; ${label}`);
    else { err.push(`pour: ${named} did not land whole (\`lares wear ${f.handleIndex} pour=true\` pours it again and reads it); ${label}:`); for (const why of f.pour.reasons ?? [f.pour.why]) err.push(`  ${why}`); }
    if (f.pour.poured) for (const line of f.pour.waits ?? []) out.push(`  ${line}`);
    for (const line of roadLines(f.pour.roads)) out.push(`  ${line}`);
  }
  if (read.why !== undefined) err.push(`pour: ${read.why}`);
  if (read.rest !== null) out.push(`pour: the vessel rests on ${faceWho(read.rest)}`);
  return { out, err };
}

/** The stand's pour over every lit face, answered: non-zero where any face's pour did not land whole. */
async function pourEveryLitFace(args: ParsedArgs): Promise<number> {
  const read = await pourLitFaces();
  const torn = read.faces.filter((f) => !f.pour.poured).map((f) => faceWho(f.handleIndex, f.petname));
  emit(args, {
    ...(read.whole ? { ok: true as const } : { ok: false as const, error: { code: "pour-torn", message: read.why ?? `the stand's pour did not land whole for ${torn.join(", ")}` } }),
    data: { rest: read.rest, faces: read.faces },
    human: () => { const lines = litPourLines(read); for (const l of lines.out) console.log(l); for (const l of lines.err) console.error(l); },
  });
  return read.whole ? 0 : 1;
}

/** What a share landing moved, as the wear names it: nothing where it moved nothing. */
function sharesLines(landed: { granted: number; lifted: number; pending: number } | null, face: number): string[] {
  if (!landed) return [];
  return [
    ...(landed.lifted > 0 ? [`shares: ${landed.lifted} granted share(s) now stand in ${faceWho(face)}'s catalog`] : []),
    ...(landed.granted > 0 ? [`shares: ${landed.granted} grant(s) landed for the faces this vessel holds lit`] : []),
    ...(landed.pending > 0 ? [`shares: ${landed.pending} grant(s) wait for a dark face (\`lares pulama light N\`)`] : []),
  ];
}

async function replayShares(seated?: number): Promise<{ landed: { granted: number; lifted: number; pending: number } | null; waits?: string; unhanded?: string; demoted?: string }> {
  try {
    const faces = await LIVE_SHARE_DOORS.faces();
    const landed = await landShares(seated === undefined ? LIVE_SHARE_DOORS : shareDoorsAt(seated), faces);
    const unhanded = unhandedLine(landed, faces), demoted = demotedLine(landed, faces);
    return { landed: landed === null ? null : { granted: Number(landed["granted"] ?? 0), lifted: Number(landed["lifted"] ?? 0), pending: Number(landed["pending"] ?? 0) }, ...(unhanded !== null ? { unhanded } : {}), ...(demoted !== null ? { demoted } : {}) };
  } catch (e) {
    return { landed: null, waits: e instanceof Error ? e.message : String(e) };
  }
}
