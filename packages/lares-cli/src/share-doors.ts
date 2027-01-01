/**
 * share-doors — the doors the share config's CLI side reaches (the file under `$LAR_ROOT/config`, each face's key and pet-name, the
 * standing vessel's verbs), apart from any command's flags, so the unlock door lands the shares as a face lights
 * (`landShares`) as the share door does.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EdgeDeviceError, larConfigHome, larHouseRoot, readFaceLabel, readRealmLabels, type FaceDevices, type GuestSeatEnded, type HandReading } from "@lararium/node";
import { canPromptSecret, promptLine } from "./prompt-secret.js";
import { SHARE_CONFIG_FILE, faceByKey, namesTurned, keyedShareEntries, matchlessShares, parseShareFile, resolveShare, shareEntryBag, serializeShareFile, shareEntryKey, shareFileNames, type FormerFaceOf, type ShareEntry, type ShareFace } from "@lararium/mesh/share-config";
import type { SeatHeld } from "@lararium/mesh/share-config";
import { hex } from "@lararium/mesh/crypto";
import { withFaceOnCard } from "./face-card-prompt.js";
import { storeVerb } from "./store-door.js";
import { nameFor } from "@lararium/mesh/name-for";
import { vesselDid } from "./env.js";
import { DaemonUnreachable, runVerb } from "./verb-call.js";
import { sealedAct } from "./sealed-act-door.js";
import { summaryOutput, type SubmitResult } from "./verb-result.js";
import { OutcomeUnknown, queryReceipt, receiptResult, UdsUnreachable, udsSocketPath, type ReceiptAnswer } from "./local-connector.js";
import { openLocalSession, SessionRefused } from "./session-connector.js";
import { liveFaces } from "./vessel-faces.js";
import { relationLabelledAs } from "./face-labels.js";
import { faceWho } from "@lararium/mesh/face-who";
import { isFaceLabelRelation } from "@lararium/mesh/face-label";

/** The doors the share door reaches, injectable so a test drives it with no vessel. */
export interface ShareDoors {
  readonly faces: () => Promise<readonly ShareFace[]>;
  readonly file: { read(): string | null; write(text: string): void };
  /** Ask the standing vessel; null where none answers. */
  readonly verb: (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
  /** How a share reads the hand behind this run: the house gate over the command's own branch. Absent: the gate reads it. */
  readonly hand?: () => HandReading;
  /** The worn face's key where that face made the bag or wiki of this word itself; null where it did not, or no vessel answers. */
  readonly maker?: (slug: string) => Promise<string | null>;
  /** Ask the person for the name readers will see, their own word offered; empty keeps it. Absent where nobody sits at a terminal. */
  readonly askName?: (word: string) => Promise<string>;
  /** Ask for the owner's recovery card and end each seat another device holds. Absent or throwing: every seat stands. */
  readonly endByCard?: (held: readonly SeatHeld[], line: string) => Promise<readonly GuestSeatEnded[]>;
  /** The house's projections home, where a founded working layer's realm id reaches its realm label (`realm-labels/<pet>.json`). */
  readonly projections: () => string;
}

const shareFilePath = (): string => join(larConfigHome(), SHARE_CONFIG_FILE);

/** One entry as `share-set` takes it: every field the file's entry carries, its owner by key among them. */
export function shareSetArgs(entry: ShareEntry): Record<string, unknown> {
  return {
    slug: entry.slug, kind: entry.kind, read: entry.read, write: entry.write,
    ...(entry.workspace ? { workspace: entry.workspace } : {}), ...(entry.owner ? { owner: entry.owner } : {}), ...(entry.wiki ? { wiki: entry.wiki } : {}), ...(entry.handle ? { handle: entry.handle } : {}), ...(entry.note ? { note: entry.note } : {}),
  };
}

/** Lay one entry in the vessel; an entry whose owner turned leaves the title its former owner named (`share-set` itself takes the title no owner claimed). Null where no vessel answers. */
export async function layShareEntry(doors: Pick<ShareDoors, "verb">, entry: ShareEntry, prior?: ShareEntry): Promise<Record<string, unknown> | null> {
  const set = await doors.verb("share-set", shareSetArgs(entry));
  if (set !== null && prior?.owner && shareEntryKey(prior) !== shareEntryKey(entry)) await doors.verb("share-set", { slug: prior.slug, owner: prior.owner, remove: true });
  return set;
}

/** What the read-back reaches: the vessel's receipt by request id. */
export interface ReadBackPorts {
  readonly receipt: (requestId: string) => Promise<ReceiptAnswer>;
}

/**
 * A SOCKET THAT WENT NAMES NO OUTCOME (`OutcomeUnknown`, the idiom `act.ts` keeps): the vessel took the verb and this process
 * stopped hearing. The door reads the landing's receipt by the SAME request id ONCE and never dispatches the verb again: `done`
 * or `error` answers as the landing's result, an abandoned request says so by name, and anything else leaves the outcome
 * unknown for the person to read at the receipt door (`lares vessel request <id>`).
 */
export async function readBackOnExpiry(verb: string, run: () => Promise<SubmitResult>, ports: ReadBackPorts): Promise<SubmitResult> {
  try { return await run(); }
  catch (err) {
    if (!(err instanceof OutcomeUnknown)) throw err;
    const id = err.requestId;
    const r = await ports.receipt(id).catch((): ReceiptAnswer => ({ requestId: id, state: "unanswered" }));
    const landed = receiptResult(r);
    if (landed !== undefined) return landed;
    if (r.state === "abandoned") throw new Error(`request-abandoned: the vessel abandoned ${verb} (request ${id}); run it again`);
    throw err;
  }
}

const LIVE_READBACK: ReadBackPorts = { receipt: (id) => queryReceipt(id) };

/** One session of a face, as a landing reaches it. */
export interface FaceSession {
  call(verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>>;
  close(): Promise<void>;
}
/** Open a session of face `h<N>`; a vessel's refusal throws `SessionRefused`, no socket `UdsUnreachable`. */
export type OpenFaceSession = (face: number) => Promise<FaceSession>;

const liveFaceSession: OpenFaceSession = (face) => openLocalSession({ faceRef: `h${face}`, hand: "cli" });

/**
 * RUN ONE LANDING ON A FACE'S SESSION AND KEEP THE SESSION OPEN TO ITS END: the sign booking the owner's holder reads lives as long
 * as the session, so the call holds on that session until the landing answers, and never closes it mid-landing. A session whose
 * socket went throws the face's `OutcomeUnknown`, which names the receipt read on a fresh session of that face. A shut or closing
 * face answers `face-not-open`, which the caller meets by the one-shot; every other refusal keeps its own name.
 */
export async function landOnFaceSession(open: OpenFaceSession, verb: string, args: Record<string, unknown>, face: number): Promise<SubmitResult> {
  let session: FaceSession;
  try { session = await open(face); }
  catch (e) {
    if (e instanceof UdsUnreachable) throw new DaemonUnreachable(udsSocketPath());
    if (e instanceof SessionRefused) return refusedLanding(face, e.refusal);
    throw e;
  }
  try {
    const { kind: _kind, ...rest } = await session.call(verb, args);
    return rest as unknown as SubmitResult;
  } catch (e) {
    if (e instanceof SessionRefused) return refusedLanding(face, e.refusal);
    throw e;
  } finally { await session.close().catch(() => { /* the socket already went */ }); }
}

/** A session's refusal, kept by name; only a shut or closing face reads `face-not-open`. */
function refusedLanding(face: number, refusal: string): SubmitResult {
  const shut = /^(face-not-open|face-closing)/.test(refusal);
  return {
    status: "error", requestId: "",
    errorMessage: shut ? `face-not-open: ${faceWho(face)} stands shut on this vessel (${refusal}); nothing ran` : `${refusal}: the vessel refused this landing on ${faceWho(face)}'s session; nothing ran${/-needs-hand$/.test(refusal) ? `; the shares land by a person's hand: run \`lares wiki share\` (or \`lares wear ${face}\`) at a terminal outside any agent harness` : ""}`,
    refusal: { reason: shut ? "face-not-open" : refusal },
  };
}

/** The live doors, landing the shares through `seated`'s session: a wear that moved no seat replays the household's landing where it stands. */
export const shareDoorsAt = (seated: number): ShareDoors => ({ ...LIVE_SHARE_DOORS, verb: (name, args) => shareVerb(name, args, seated) });

export const LIVE_SHARE_DOORS: ShareDoors = {
  projections: () => larHouseRoot(),
  // A face's own log names its key; where that log reads nowhere (a shut face), its label does.
  faces: async () => (await liveFaces()).map(({ handleIndex, petname, relation }) =>
    ({ handleIndex, petname, key: relation ?? (petname === null ? null : relationLabelledAs(handleIndex, petname)) })),
  file: {
    read: () => (existsSync(shareFilePath()) ? readFileSync(shareFilePath(), "utf8") : null),
    write: (text) => {
      mkdirSync(larConfigHome(), { recursive: true });
      const tmp = `${shareFilePath()}.tmp`;
      writeFileSync(tmp, text, { mode: 0o600 });
      renameSync(tmp, shareFilePath());
    },
  },
  verb: (name, args) => shareVerb(name, args),
  maker: async (slug) => {
    const said = await LIVE_SHARE_DOORS.verb("share-list", { slug });
    return typeof said?.["maker"] === "string" ? said["maker"] : null;
  },
  ...(canPromptSecret() ? { askName: (word: string) => promptLine(`The name they will see [${word}]: `) } : {}),
  endByCard: seatsEndedByCard,
  out: (line) => console.log(line),
  err: (line) => console.error(line),
};

/** One card, typed once, serves every seat of one owner's face: its two keys cross for these acts and for no other. */
async function seatsEndedByCard(held: readonly SeatHeld[], line: string): Promise<readonly GuestSeatEnded[]> {
  const face = held[0]!.owner, { prefix } = (await storeVerb("edge-devices", { face }, EdgeDeviceError)).output as unknown as FaceDevices;
  return await withFaceOnCard(line, prefix, async ({ root, circle }) => {
    const ended: GuestSeatEnded[] = [];
    for (const { circle: guest, locks } of held) ended.push((await storeVerb("guest-seat-end", { face, guest, locks: [...locks] }, EdgeDeviceError, undefined, { rootSeed: hex(root.seed), circleSeed: hex(circle.seed) })).output as unknown as GuestSeatEnded);
    return ended;
  });
}

/** Run one share verb. Every ask of a replay rides `lander`'s session, so none calls the seat away; with none named, a landing rides the worn face's. */
async function shareVerb(name: string, args: Record<string, unknown>, lander?: number): Promise<Record<string, unknown> | null> {
  try {
    const did = await vesselDid();
    // THE LANDING RIDES THE WORN FACE'S SESSION: a landing that seats a face hands it a lockbox from the realm owner's holder, and
    // that holder signs only under the session the ask books (a one-shot line books none, so it reads `signer-unavailable`).
    const worn = lander ?? (name !== "share-apply" ? null : await sealedAct<{ face: number }>("face.resolve", { worn: true }).then((f) => f.face, () => null));
    const oneShot = () => readBackOnExpiry(name, () => runVerb(name, args, did), LIVE_READBACK);
    let r: SubmitResult;
    if (worn === null) r = await oneShot();
    else {
      r = await landOnFaceSession(liveFaceSession, name, args, worn);
      if (r.refusal?.reason === "face-not-open") r = await oneShot();
    }
    if (r.status === "error") throw new Error(r.errorMessage ?? `${name} refused`);
    return (summaryOutput(r) ?? {}) as Record<string, unknown>;
  } catch (e) {
    if (/daemon-unreachable|ECONNREFUSED|ENOENT|no vessel/i.test(e instanceof Error ? e.message : String(e))) return null;
    throw e;
  }
}


/** The share file's entries; null where no file stands. A file that reads malformed names its fault. */
function sharesOnFile(doors: Pick<ShareDoors, "file" | "projections">, faces: readonly ShareFace[]): { readonly entries: ShareEntry[]; readonly keyed: ShareEntry[] } | { readonly torn: string } | null {
  const text = doors.file.read();
  if (text === null) return null;
  try { const entries = parseShareFile(text); return { entries, keyed: keyedShareEntries(entries, faces) }; } catch (e) { return { torn: e instanceof Error ? e.message : String(e) }; }
}

/**
 * THE OPERATOR'S HAND LANDS THE SHARES (`share-apply`): each lit grantee takes a shared bag's entry by reference and a delegation
 * from its owner's hive; a grant whose face stands shut waits behind an opaque flag. Null where no vessel answers.
 *
 * HOUSEHOLD SCOPE BY DEFAULT (operator ruling 2026-12-09): the landing names every wiki the house's realm labels hold
 * (`household`), and each one no share entry narrows seats every face of the one human. A share file that reads malformed may
 * narrow any of them, so its landing names no household wiki (`matchlessLine` says so).
 */
export async function landShares(doors: Pick<ShareDoors, "verb" | "projections" | "file">, faces: readonly ShareFace[], extra?: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  await keyTheShares(doors, faces);
  // A label shelf that will not read names no household realm this landing, and the landing still rides.
  let household: string[] = [];
  const householdMakers: Record<string, string> = {};
  const kept = sharesOnFile(doors, faces);
  if (kept === null || "entries" in kept) try {
    const labelled = readRealmLabels(doors.projections()).flatMap((l) => l.realms);
    household = [...new Set(labelled.map((r) => r.slug))].sort();
    for (const r of labelled) if (r.owner !== undefined) householdMakers[r.slug] = r.owner;
  } catch { household = []; }
  const applied = await doors.verb("share-apply", { faces: faces.map((f) => ({ ...f })), household, householdMakers, ...(extra ?? {}) });
  await restTheIds(doors, faces, applied);
  return applied;
}

/**
 * EACH WIKI'S ID COMES TO REST BESIDE ITS WORD, as the landing read it in the maker's own book (`wikis`), and a word its maker moved on
 * from gives way to the one they use. The vessel takes each entry first and the file follows. A word another entry of that maker wears
 * stays as it stood, so no entry covers another.
 */
async function restTheIds(doors: Pick<ShareDoors, "verb" | "projections" | "file">, faces: readonly ShareFace[], applied: Record<string, unknown> | null): Promise<void> {
  const read = Array.isArray(applied?.["wikis"]) ? applied["wikis"] as Array<{ at: string; wiki: string; word: string }> : [], kept = sharesOnFile(doors, faces);
  if (read.length === 0 || kept === null || "torn" in kept) return;
  const next: ShareEntry[] = [...kept.entries];
  for (const [i, entry] of kept.entries.entries()) {
    const found = read.find((one) => one.at === shareEntryKey(entry));
    if (!found) continue;
    const turned = { ...entry, slug: found.word, wiki: found.wiki }, taken = next.some((other, at) => at !== i && shareEntryKey(other) === shareEntryKey(turned));
    next[i] = taken ? { ...entry, wiki: found.wiki } : turned;
    await layShareEntry(doors, next[i]!, entry);
  }
  doors.file.write(shareFileText(doors, next, faces));
}

/** What this device knows a key by: the label it left, else the word the share file keeps beside it (a founding clears the labels). */
export const formerFace = (doors: Pick<ShareDoors, "projections" | "file">): FormerFaceOf => {
  let named: FormerFaceOf | null = null;
  return (key) => {
    try { const label = readFaceLabel(key, doors.projections()); if (label !== null) return label; } catch { /* the file may still name it */ }
    return (named ??= shareFileNames(doors.file.read()))(key);
  };
};

/** The file's text for these entries, each key beside the word its face goes by now. */
export function shareFileText(doors: Pick<ShareDoors, "projections" | "file">, entries: readonly ShareEntry[], faces: readonly ShareFace[] = []): string {
  const former = formerFace(doors);
  return serializeShareFile(entries, (key) => { const face = faces.find((f) => f.key === key); return face?.petname ? { petname: face.petname, handleIndex: face.handleIndex } : former(key); });
}

/** A face named again takes its new word in the share file too, so a line after a founding names it as its people do. The entries stand as they stood. */
export function renameInShares(doors: Pick<ShareDoors, "projections" | "file">, faces: readonly ShareFace[] = []): void {
  const kept = sharesOnFile(doors, faces);
  if (kept === null || "torn" in kept) return;
  const text = doors.file.read(), { entries } = kept;
  const next = shareFileText(doors, entries, faces);
  if (next !== text) doors.file.write(next);
}

/** What a line says of a word or a key no face here answers to: the word as it stands, a key by the name its label left, else its head. */
export const sharedWord = (doors: Pick<ShareDoors, "projections" | "file">, word: string): string =>
  isFaceLabelRelation(word) ? nameFor({ key: word, petname: formerFace(doors)(word)?.petname, taken: NONE_TAKEN }) : word;
const NONE_TAKEN: ReadonlySet<string> = new Set();

/**
 * THE FILE'S WORDS TURN INTO KEYS before a landing reads them (`keyedShareEntry`): a person typed one there, or a face began to wear
 * it since. The vessel takes each entry first and the file follows, so a refusal leaves the bytes as they stood. A file that
 * reads malformed names itself at the share door; the landing rides the entries the vessel holds.
 */
export async function keyTheShares(doors: Pick<ShareDoors, "verb" | "projections" | "file">, faces: readonly ShareFace[]): Promise<void> {
  const kept = sharesOnFile(doors, faces);
  if (kept === null || "torn" in kept) return;
  const { entries, keyed } = kept;
  const turned = namesTurned(doors.file.read(), faces).length > 0; // then the older name still has something to tell (`matchlessLine`)
  if (keyed.every((entry, i) => entry === entries[i])) return turned ? undefined : renameInShares(doors, faces);
  for (const [i, entry] of keyed.entries()) if (entry !== entries[i]) await layShareEntry(doors, entry, entries[i]);
  doors.file.write(shareFileText(doors, keyed, faces));
}

/** The word a share line speaks for a face: the pet name this read carried, else the shelf's. */
export const shareWho = (faces: readonly ShareFace[], handleIndex: number): string => faceWho(handleIndex, faces.find((f) => f.handleIndex === handleIndex)?.petname);

/** What the share file names that no face here matches, in one line with the cure: each wiki kept to its maker (`matchlessShares`), then each reader or writer left out of a share that stands. Null where every name found its face. */
export function matchlessLine(doors: Pick<ShareDoors, "projections" | "file">, faces: readonly ShareFace[]): string | null {
  const kept = sharesOnFile(doors, faces);
  if (kept === null) return null;
  if ("torn" in kept) return `shares: config/${SHARE_CONFIG_FILE} does not read (${kept.torn}), so no wiki opened to every face; mend the file, then run \`lares wear\` again`;
  const { keyed } = kept, shut = matchlessShares(keyed, faces), again = "wearing its maker, run `lares wiki share <wiki> write=<names>` to share it again, or name nobody to keep it private; a face that first wore another name comes back from its card under that one";
  const left = keyed.filter((entry) => !entry.owner || faceByKey(entry.owner, faces) !== null).flatMap((entry) => {
    const { waiting } = resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces });
    return waiting.length === 0 ? [] : [`${entry.slug} leaves out ${waiting.map((word) => sharedWord(doors, word)).join(", ")}, whom no face here matches`];
  });
  const said = [...(shut.length === 0 ? [] : [`${shut.join(", ")}: the share file names an owner no face here matches, so only its maker reads it`]), ...left];
  const turned = namesTurned(doors.file.read(), faces).map(({ face, was }) => `${face} wears the key this file knows as ${was}, while another face here goes by ${was}; if you meant ${was} to come back, found again with ${was} first, and every page waits on disk until then`);
  const lines = [...turned, ...(said.length === 0 ? [] : [`${said.join("; ")}; ${again}`])];
  return lines.length === 0 ? null : `shares: ${lines.join("; ")}`;
}

/**
 * THE FACES THAT LOST THEIR PEN in a landing, in one line every door that lands the shares prints (`share-apply`'s
 * `workingLayers[].demoted`): each by face and wiki. A replay moves none, so it answers null.
 */
export function demotedLine(applied: Record<string, unknown> | null, faces: readonly ShareFace[] = []): string | null {
  const parts = (Array.isArray(applied?.["workingLayers"]) ? applied["workingLayers"] as Array<Record<string, unknown>> : []).flatMap((w) => {
    const names = (Array.isArray(w["demoted"]) ? w["demoted"] as unknown[] : []).filter((i): i is number => typeof i === "number")
      .map((i) => shareWho(faces, i));
    return names.length > 0 ? [`${String(w["slug"])} now reads alone for ${names.join(", ")}`] : [];
  });
  return parts.length === 0 ? null : `shares: ${parts.join("; ")}`;
}

/**
 * THE SEATS A LANDING LEFT WITHOUT A LOCKBOX, in ONE line every door that lands the shares prints (`share-apply`'s
 * `working layers[].unhanded`): each by face and wiki, with the refusal and its cure the owner's holder named. Null where every
 * seat took its box.
 */
export function unhandedLine(applied: Record<string, unknown> | null, faces: readonly ShareFace[] = []): string | null {
  if (applied === null) return null;
  const parts: string[] = [];
  for (const w of Array.isArray(applied["workingLayers"]) ? applied["workingLayers"] as Array<Record<string, unknown>> : []) {
    for (const u of Array.isArray(w["unhanded"]) ? w["unhanded"] as Array<{ handleIndex?: unknown; cause?: unknown }> : []) {
      const at = typeof u.handleIndex === "number" ? u.handleIndex : null;
      parts.push(`${at === null ? "a seated face" : shareWho(faces, at)} in ${String(w["slug"])}: ${String(u.cause ?? "refused")}`);
    }
  }
  return parts.length === 0 ? null : `shares: ${parts.length} seated face(s) took no working layer lockbox: ${parts.join("; ")}`;
}

