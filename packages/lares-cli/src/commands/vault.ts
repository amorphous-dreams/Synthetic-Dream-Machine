/**
 * `lares vault {status,unlock,lock,bind,unbind,backup,restore}` — the vessel key custody door.
 *
 * The vessel key seals the vessel's private rows. `unlock` and `lock` open and drop it on the standing vessel;
 * `bind` and `unbind` change the human routes that open it, and an unbind that rotates moves the key itself in one
 * act; `status` gives one reading of every standing file the carrier table names, and names every private file it
 * does not; `backup` and `restore` carry one face off the vessel and back.
 *
 * A CREDENTIAL RIDES A TTY ALONE (`custody-prompt`): no flag, no environment variable and no pipe carries one, and
 * nothing here echoes one. It drops the instant the act returns.
 */

import {
  FsCustodyIo, unlockCustody, bindCustodySlot, unbindCustodySlot, custodyStatus, bindFaceSlot, unbindFaceSlot, openFaceTree, readFaceIndexSync,
  type CustodyHomes, type CustodyStatus, type CustodyStatusRow,
} from "@lararium/node";
import { ATTEMPT_BUDGET, attemptWarning } from "@lararium/mesh/attempt-budget";
import { openTreeKey, decodeSlotTree, slotsOpenedBy, type Credential, type SlotSpec, type SlotTree } from "@lararium/mesh/keyslot-door";
import { nativeKdf } from "@lararium/mesh/node";
import { larIdentityDir, larDataDir, larSealHome } from "../env.js";
import { askYesNo, gatherBundleRoute, gatherCards, gatherCredentials, gatherNewSlot, gatherStayingSlot } from "../custody-prompt.js";
import { backupLines, cutBundleAtPulama, cutBundleToFile } from "../vault-backup.js";
import { confirmLockByCensus } from "../lock-receipt.js";
import { RecardUsage, vaultRecard } from "../vault-recard.js";
import { importLines, restoreFromBundle, restoreFromCards, restoreLines } from "../vault-restore.js";
import { sealedActVia } from "../sealed-act-door.js";
import { handFaceRouteToVessel, seatNewFaceRoute } from "../face-route-prompt.js";
import { udsAlive } from "../local-connector.js";
import { houseFaces, sendCustodyFrame, type CustodyDoorAnswer } from "../custody-door.js";
import { recheckAfter } from "../recheck-cadence.js";
import { wearOpenFace } from "./wear.js";
import { pulamaStands } from "../house-config.js";
import { emit, exitFor, refuseUsage, wantsJson } from "../render.js";
import { helpLines } from "../command-help.js";
import { LIVE_SHARE_DOORS, landShares, unhandedLine } from "../share-doors.js";
import type { ParsedArgs } from "../parse-args.js";
import { offerKeepLei, type KeepOfferPorts } from "../keep-at-unlock.js";
import { keepSlotAtBind, provedRoutes, reseatKeepPair, seatKeepAtUnlock, type CustodyOpenAnswer } from "../keep-seat.js";
import { configuredKeepWorkspace } from "../keep-config.js";
import { canPromptSecret } from "../prompt-secret.js";
import { storeFailure, storeVerb } from "../store-door.js";
import { tableCovers } from "../verb-table.js";

function usage(args: ParsedArgs, typed?: string): number {
  return refuseUsage(args, "vault", helpLines("vault"), typed ? `unknown sub-verb "${typed}"` : undefined);
}

class UsageError extends Error {}

/** The refusals the custody door names: each leads its error line, so a caller reads the class, not a guess. */
const NAMED_REFUSALS: ReadonlySet<string> = new Set([
  "OccupiedStoreRefusal", "CustodyRefusal", "TreeKeyRefusal", "CensusRefusal",
  "CustodyFoundingRefused", "CredentialTtyRefusal", "RotationSlotsRefused",
]);

function custodyHomes(): CustodyHomes {
  return { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
}

/** The sentence `vault status` prints beside the relation rows, and `vault unbind` beside its rotation offer. */
const RELATION_LINE =
  "rotation never repairs the loss of a relation carrier: a relation secret derives from no house key, so only the " +
  "other party can re-issue it. Back the carrier itself up.";

/** Every verb the vault door answers. */
export const VAULT_VERBS = ["status", "unlock", "lock", "bind", "unbind", "backup", "restore", "reseat", "recard"] as const;

export async function cmdVault(given: ParsedArgs): Promise<number> {
  const sub = given.positional[0];
  const args = given;
  if (!sub) { usage(args); return 2; }
  const daemonUp = await udsAlive();

  try {
    const v = sub as (typeof VAULT_VERBS)[number];
    switch (v) {
      case "status":     return await vaultStatus(args, daemonUp);
      case "unlock":     return await vaultUnlock(args, daemonUp);
      case "lock":       return await vaultLock(args, daemonUp);
      case "bind":       return await vaultBind(args);
      case "unbind":     return await vaultUnbind(args);
      case "backup":     return await vaultBackup(args, daemonUp);
      case "restore":    return await vaultRestore(args, daemonUp);
      case "reseat":     return await vaultReseat(args, daemonUp);
      case "recard":     return await vaultRecard(args);
      default:
        console.error(`lares vault: unknown sub-verb "${tableCovers(v)}"`);
        return usage(args, sub);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // THE CUSTODY REFUSALS READ BY NAME. A caller tells a torn tree from a wrong credential from a held lock by the
    // name, so the name leads the line and the exit code stays the refusal's (1), never a usage error's.
    if (err instanceof Error && NAMED_REFUSALS.has(err.name)) {
      const named = `${err.name}: ${msg}`;
      emit(args, { ok: false, error: { code: err.name, message: named }, human: () => console.error(`lares vault ${sub}: ${named}`) });
      return 1;
    }
    const code = err instanceof UsageError || err instanceof RecardUsage ? "usage" : "error";
    emit(args, { ok: false, error: { code, message: msg }, human: () => console.error(`lares vault ${sub}: ${msg}`) });
    return exitFor(code);
  }
}

/**
 * THE NOT-HELD LINE NAMES WHOSE COUNT IT READS. Under a pūlama the try budget rides the keeper, and only a route presented at the
 * keeper's hand door spends one: a keeper that serves this vessel no session (dark after a host restart, absent, refusing) spent
 * none, so the line names what the keeper waits on and the one act that re-stands the house, and prints no count it never read.
 */
export function notHeldLine(door: Readonly<Record<string, unknown>>): string {
  const pulama = door["pulama"] as { session?: unknown; waits?: unknown } | undefined;
  const standing = String(door["standing"]);
  if (pulama !== undefined && pulama.session !== true) {
    const waits = typeof pulama.waits === "string" ? pulama.waits : "unknown";
    // THE KEEPER'S STATE, NEVER A TRY COUNT: unlit, unreachable, an image it never admitted, a composition refused; each by its own next act.
    return `vessel key     NOT held: the vessel stands as ${standing}; ${pulamaWaitsLine(waits)} No unlock try was spent here: the try budget rides the pūlama and counts only routes presented at its hand door (\`lares pulama status\` reads it). \`lares rite hoala\` reads all three layers (the keeper, the image, the vessel) and walks what each asks.`;
  }
  return `vessel key     NOT held: the vessel stands as ${standing} with ${String(door["attemptsLeft"])} of ${ATTEMPT_BUDGET} unlock tries left this boot (each try spent was a route presented at this vessel's own unlock that opened no slot). \`lares vault unlock\` opens it.`;
}

async function vaultStatus(args: ParsedArgs, daemonUp: boolean): Promise<number> {
  const homes = custodyHomes();
  const custody = await custodyStatus({ io: new FsCustodyIo(homes), homes });
  // What the STANDING vessel holds, read off its custody door: a read, it opens nothing.
  const door = daemonUp ? await sendCustodyFrame({ op: "custody" }) : null;
  emit(args, {
    ok: true,
    data: { custody, door },
    human: () => {
      if (door?.["testScratch"] === true) console.log("TEST SCRATCH ROOT — a harness staged this vessel; its custody opens under the published test route. Never a vessel anyone keeps.");
      if (door && typeof door["unlocked"] === "boolean") {
        console.log(door["unlocked"]
          ? `vessel key     HELD by the standing vessel (slot ${String(door["slot"])}); it stands as ${String(door["standing"])}. \`lares vault lock\` drops it.`
          : notHeldLine(door));
      } else {
        console.log("vessel key     no vessel stands on this store, so no process holds it.");
      }
      if (typeof door?.["wikiAwaits"] === "string") console.log(`wiki           ${door["wikiAwaits"]}`);
      printCustody(custody, args.flags["verbose"] === true);
    },
  });
  return 0;
}

/** How many files one row and reading may print by name before the section folds them into one counted line. */
const ROW_FOLD = 4;

/** One standing file's line: the row, where it rests, its custody class, its key class, its ONE reading, and why. */
function rowLine(r: CustodyStatusRow): string {
  const why = r.fault
    ? r.bare === null
      ? `  FAULT — the vessel key governs this row and no seal of it stands (it reads ${r.reading})`
      : r.reading === "bare"
        ? "  FAULT — this file took the row's spelling and fails the name its own bytes derive"
        : `  FAULT — this row rests outside the vessel key, and the file reads ${r.reading}: no rotation re-seals it`
    : r.bare !== null ? `  by law: ${r.bare}` : "";
  return `    ${r.name.padEnd(30)} ${r.home.padEnd(9)} ${r.custody.padEnd(11)} ${String(r.keyClass ?? "-").padEnd(14)} ${r.reading.padEnd(10)} ${r.file}${why}`;
}

/**
 * The "custody (S key)" section: the slot tree, each face as one counted line, the carrier counts, every fault by name, then
 * every private file the carrier table does not name. `verbose=true` adds ONE reading of every standing file the table names
 * (a row outside the vessel key prints the law it rests bare under); the summary never lists a sound row by name, so a
 * store of many sealed rows still reads in a dozen lines. A hot or cold row that reads anything but `sealed` prints as a
 * fault, in the summary too.
 */
function printCustody(c: CustodyStatus, verbose: boolean): void {
  console.log("custody (S key):");
  if (c.tree.reading === "absent") console.log("  slot tree      absent — no s-slots.bin stands (a founding seals custody from birth)");
  else if (c.tree.reading === "unreadable") console.log(`  slot tree      UNREADABLE — ${c.tree.why}`);
  else {
    console.log(`  slot tree      ${c.tree.slots.length} slot(s)`);
    for (const sl of c.tree.slots) console.log(`    ${sl.id}  t=${sl.t}  ${sl.pins.join(" + ")}`);
  }
  // A face's rows fold into ONE line per face: its handle index, its custody id, the count of rows that rest under its key and
  // the two digests the floor index names for it. A face row never prints by name here; only a fault does.
  const faceRows = c.rows.filter((r) => r.custody === "face-hot" || r.custody === "face-cold" || r.custody === "ward-cold");
  const floorIndex = readFaceIndexSync(larIdentityDir()).faces;
  floorIndex.forEach((f, ordinal) => {
    if (!("fcid" in f)) return;
    const mine = faceRows.filter((r) => r.file.startsWith(`faces/${f.fcid}/`));
    const sealedHere = mine.filter((r) => r.reading === "sealed" && !r.fault).length;
    const faultsHere = mine.filter((r) => r.fault).length;
    const dg = (d: string | null): string => (d === null ? "-" : `${d.slice(0, 12)}…`);
    console.log(`  face h${ordinal}        ${f.fcid.slice(0, 12)}…  ${mine.length} record(s): ${sealedHere} sealed under its key, ${faultsHere} at fault   group ${dg(f.group)}  ask ${dg(f.ask)}`);
  });
  const sealed = c.rows.filter((r) => r.reading === "sealed" && !r.fault).length;
  const byLaw = c.rows.filter((r) => r.bare !== null && !r.fault).length;
  const faults = c.rows.filter((r) => r.fault);
  console.log(c.rows.length === 0
    ? "  carriers       none standing"
    : `  carriers       ${c.rows.length} standing: ${sealed} sealed under the vessel key, ${byLaw} outside it by law, ${faults.length} at fault`);
  // A row that names many files (a spend per burn, a rest file per record) folds into one counted line per reading.
  const groups = new Map<string, CustodyStatusRow[]>();
  for (const r of c.rows.filter((x) => !(x.custody === "face-hot" || x.custody === "face-cold" || x.custody === "ward-cold") || x.fault)) {
    const key = `${r.row}\u0000${r.reading}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  for (const rows of groups.values()) {
    if (rows[0]!.fault) { for (const r of rows) console.log(rowLine(r)); continue; }
    if (!verbose) continue;
    if (rows.length <= ROW_FOLD) { for (const r of rows) console.log(rowLine(r)); continue; }
    const r = rows[0]!;
    console.log(`    ${`${r.row} ×${rows.length}`.padEnd(30)} ${r.home.padEnd(9)} ${r.custody.padEnd(11)} ${String(r.keyClass ?? "-").padEnd(14)} ${r.reading.padEnd(10)}${r.bare !== null ? `   by law: ${r.bare}` : ""}`);
  }
  if (c.outside.length === 0) console.log("  outside the table  nothing: every private file in the three homes answers to a row");
  for (const o of c.outside) console.log(`  OUTSIDE THE TABLE  ${o.home}/${o.file} (${o.why}): no row names this file, so no rotation re-seals it and no bundle weighs it`);
  const relation = c.rows.filter((r) => r.keyClass === "relation");
  console.log(`  relation class ${relation.length} standing${relation.length ? ` (${relation.map((r) => r.row).join(", ")})` : ""}`);
  console.log(`  note           ${RELATION_LINE}`);
}

/** Read the tree at the identity home and prove `credentials` open it, or explain why not. Writes nothing beyond the settle. */
async function openOrRefuse(args: ParsedArgs, verb: string, homes: CustodyHomes, io: FsCustodyIo, creds: readonly Credential[]) {
  const u = await unlockCustody({ io, homes, credentials: creds });
  if (u.reading === "opens") return u;
  const why =
    u.reading === "no-slot-opens" ? `no slot opens under what was presented${u.notes.length ? ` (${u.notes.join("; ")})` : ""} — nothing was changed`
    : u.reading === "tree-absent"  ? "no slot tree stands at the identity home — nothing to unlock (a founding seals custody from birth)"
    : `the slot tree reads unreadable: ${u.why} — a torn tree is not a credential error; nothing was changed`;
  emit(args, { ok: false, error: { code: u.reading, message: why }, data: { reading: u.reading }, human: () => console.error(`lares vault ${verb}: ${why}`) });
  return null;
}

/**
 * THE UNLOCK ANSWERS HONESTLY, PER FACE. `all=true` names which faces the route opened and which stayed shut under it, each shut
 * face with the act that opens it; a switch whose composition refused names the face it named and the face worn again.
 */
export function unlockFaceLines(a: CustodyDoorAnswer): string {
  const parts: string[] = [];
  const readings = Array.isArray(a["faceReadings"]) ? (a["faceReadings"] as Array<{ face?: unknown; reading?: unknown }>) : [];
  if (readings.length > 0) {
    const opened = readings.filter((r) => r.reading === "opened").map((r) => `h${String(r.face)}`);
    // EACH SHUT FACE NAMES ITS OWN READING (`no-slot-opens`, `index-mismatch`, `attempts-spent`, …), so the walk reads why a
    // face that took the same passphrase on its own route stayed shut, never a bare list of faces.
    const shut = readings.filter((r) => r.reading !== "opened").map((r) => {
      const why = typeof r.reading === "string" ? r.reading.replace(/^stayed-shut:?/, "") : "";
      return `h${String(r.face)}${why !== "" ? ` (${why})` : ""}`;
    });
    parts.push(opened.length > 0 ? `opened ${opened.join(", ")}` : "opened no face");
    if (shut.length > 0) parts.push(`${shut.join(", ")} did not open under this route — run \`lares vault unlock face=N\` for each`);
    if (typeof a["wears"] === "number") parts.push(`the vessel wears h${String(a["wears"])}${opened.length > 1 ? " (`lares wear N` wears another face standing open)" : ""}`);
  }
  if (typeof a["switchRefused"] === "string") {
    parts.push(`the daemon mount for h${String(a["face"])} did not stand (${a["switchRefused"]}); h${String(a["wornAgain"])} runs the daemon mount again, and the vessel key stays held`);
  }
  return parts.length > 0 ? ` ${parts.join("; ")}.` : "";
}

/** The climbing words for the tries an answer leaves, or a plain note where the door named no count: an unknown count reads
 *  unknown, never a full budget. */
const triesWords = (a: CustodyDoorAnswer, door: "vessel" | "face", spent = false): string =>
  typeof a["attemptsLeft"] === "number" ? attemptWarning(a["attemptsLeft"], door)
    : spent ? attemptWarning(0, door)
    : `The door named no count of tries left (the budget grants ${ATTEMPT_BUDGET}); \`lares vault status\` reads the count.`;

/** What the custody door's answer means to a person, one line per reading. A miss climbs the attempt budget's words. */
export function unlockLine(a: CustodyDoorAnswer): string {
  const standing = typeof a["standing"] === "string" ? a["standing"] : "?";
  const refused = typeof a["refused"] === "string" ? ` The sovereign composition did not stand: ${a["refused"]}.` : "";
  const faces = unlockFaceLines(a);
  switch (a["reading"]) {
    case "opens":            return a["held"] === false
      ? `slot ${String(a["slot"])} opened the vessel key, and the vessel dropped it again: it stands as ${standing}.${refused}${faces}`
      : `unlocked: slot ${String(a["slot"])} opened the vessel key; the vessel stands as ${standing}.${refused}${faces}`;
    case "already-unlocked": return `already unlocked: the vessel holds its key and stands as ${standing}.${faces}`;
    case "face-refused":     if (a["faceReading"] === "not-standing") return `no face h${String(a["face"])} stands on this vessel — nothing stays open; name a face it holds (\`lares persona list\`).`;
                             return `the node key opened and ${a["face"] !== undefined ? `face h${String(a["face"])}` : "no face"} did not (${String(a["faceReading"] ?? "no face tree opens under it")}) — nothing stays open; a face opens under its own route, so present the route that face asked for.${typeof a["attemptsLeft"] === "number" ? ` ${triesWords(a, "face")}` : ""}${faces}`;
    case "face-not-named":   return `this vessel holds several faces (${(Array.isArray(a["faces"]) ? a["faces"] : []).map((i) => `h${String(i)}`).join(", ")}) and none was named — nothing stays open: name one (\`lares vault unlock face=N\`) or try the credential on every face (\`all=true\`).`;
    case "no-slot-opens":    return `no slot opens under what was presented — nothing was changed. ${triesWords(a, "vessel")}`;
    case "attempts-spent":   return `nothing was changed. ${triesWords(a, "vessel", true)}`;
    case "tree-absent":      return "no slot tree stands at the identity home — nothing to unlock (a founding seals custody from birth).";
    case "tree-unreadable":  return `the slot tree reads unreadable: ${String(a["why"])} — a torn tree is not a credential error; nothing was changed.`;
    case "root-unopenable":  return `the vessel key opened and the custody root did not (${String(a["why"])}) — nothing stays held; recover the custody root from a backup.`;
    default:                 return typeof a["errorMessage"] === "string" ? `${a["errorMessage"]} — check \`lares vault status\`, then try again` : "unlock did not complete — check `lares vault status`, then try again";
  }
}

/**
 * `vault unlock`. A vessel that stands holds no key until a person presents a credential: with a daemon up, the
 * credential rides ONE custody frame to it, the daemon opens the vessel key and composes again with what the key
 * opens. With no daemon up the credential gets proven against the slot tree and nothing stays open, since no
 * process stands to hold it.
 */
/** What each reading a pūlama waits on asks of the operator. */
function pulamaWaitsLine(waits: string): string {
  const next = waits === "pulama-locked" ? "the pūlama rests unlit, and no unlock try was spent on it; `lares rite hoala` lights it (a hoʻāla lei where one holds a return, else your route once on a terminal) and dials again"
    : waits === "pulama-image-unadmitted" ? "this vessel's image stands unadmitted and it carries no offer; `lares rite hoala` steps the tag back to an admitted image kept here and stands that; or admit this image by hand at the pūlama (`lares-container.sh pulama admit`), or raise it through its gate (`lares rite kukulu`)"
    : waits === "pulama-unreachable" ? "no pūlama answers its socket, and no unlock try was spent on the silence; `lares rite hoala` stands the keeper first (by hand: `lares-container.sh up`), lights it (a hoʻāla lei, else your route once on a terminal) and dials again"
    : waits === "composition-refused" ? "the pūlama served a session and the vessel refused to compose over it, so the session left; the vessel's log names the fault (`[lararium] the sovereign composition refused: …`), and a restart alone changes nothing"
    : waits.startsWith("kukulu-") || waits.startsWith("swarm-lei-") || waits.startsWith("rite-") ? "a rebuilt vessel enters by the rite: string a kukulu lei and run `lares rite kukulu`, which carries the lei and its vouch to the pūlama"
    : "read the pūlama's own log for that reading";
  return `this vessel's custody rests with a pūlama, and the pūlama serves it no session (${waits}). No route typed here opens it: ${next}.`;
}

/**
 * `vault unlock` at a vessel whose custody a pūlama holds: ASK NOTHING. The route belongs at the pūlama's own hand door, so this
 * command gathers no credential and sends none; the vessel asks its pūlama again and the answer names a session or what the
 * pūlama waits on.
 */
/** The re-ask cadence of the probe after an unanswered unlock: `waitMs` SPACES the asks across a recomposition and decides nothing. */
export const PULAMA_PROBE = { waitMs: 500 };

/**
 * The custody reading once the vessel's dial settles. An unlock frame dies with the composition it tears down, so the probe
 * after it may land inside the recomposition: no socket answers yet, or the door answers `composing` while the session still
 * stands and names nothing it waits on. It asks again across that gap until the door settles; no count of asks and no span
 * ends it (unknown means wait), and the caller, a person or a spirit, may interrupt.
 */
async function settledCustody(): Promise<Record<string, unknown>> {
  for (let first = true; ; first = false) {
    if (!first) await recheckAfter(PULAMA_PROBE.waitMs);
    const probe = await sendCustodyFrame({ op: "custody" });
    if (probe?.["op"] !== "custody") continue;
    const waits = (probe["pulama"] as { waits?: unknown } | undefined)?.waits;
    if (typeof waits === "string" || probe["composing"] !== true) return probe;
  }
}

async function vaultUnlockByPulama(args: ParsedArgs): Promise<number> {
  const a = await sendCustodyFrame({ op: "unlock" });
  if (a === null) {
    // THE DOOR MAY STILL NAME WHY: the vessel stands and its custody reading carries what the pūlama waits on (a composition it
    // refused over the session reads `composition-refused`), so the probe names that before the vessel reads unreachable.
    const probe = await settledCustody();
    const named = (probe["pulama"] as { waits?: unknown } | undefined)?.waits;
    if (probe["op"] === "custody" && typeof named === "string") {
      emit(args, { ok: false, error: { code: "pulama-waits", message: pulamaWaitsLine(named) }, data: probe, human: () => console.error(`lares vault unlock: ${pulamaWaitsLine(named)}`) });
      return 1;
    }
    // A DIAL THAT SETTLED WITH A SESSION STANDING: the unlock landed, and its answer rode the composition the dial tore down.
    if ((probe["pulama"] as { session?: unknown } | undefined)?.session === true) {
      const stood = typeof probe["standing"] === "string" ? probe["standing"] : "?";
      emit(args, { ok: true, data: probe, human: () => console.log(`this vessel stands by its pūlama, which holds its custody open: it stands as ${stood}. This verb asked for no route.`) });
      return 0;
    }
    // The probe settled on a door that names no wait and no session: the vessel answers, and its unlock frame never landed.
    emit(args, { ok: false, error: { code: "daemon-unreachable", message: "the vessel stopped answering before it asked its pūlama" }, human: () => console.error("lares vault unlock: the vessel stopped answering before it asked its pūlama") });
    return 1;
  }
  const standing = typeof a["standing"] === "string" ? a["standing"] : "?";
  if (a["reading"] === "opens" || a["reading"] === "already-unlocked") {
    emit(args, { ok: true, data: a, human: () => console.log(`this vessel stands by its pūlama, which holds its custody open: it stands as ${standing}. This verb asked for no route.`) });
    return 0;
  }
  const waits = typeof (a["pulama"] as { waits?: unknown } | undefined)?.waits === "string" ? (a["pulama"] as { waits: string }).waits : "unknown";
  // The vessel names the composition's own fault where it refused over the session: the line carries it.
  const line = `${pulamaWaitsLine(waits)}${typeof a["refused"] === "string" ? ` The vessel's composition refused: ${a["refused"]}.` : ""}`;
  emit(args, { ok: false, error: { code: "pulama-waits", message: line }, data: a, human: () => console.error(`lares vault unlock: ${line}`) });
  return 1;
}

/** Where a keep seat line goes: the terminal, never a `json=true` answer's stdout. */
const keepSay = (args: ParsedArgs) => (line: string): void => { if (wantsJson(args)) console.error(line); else console.log(line); };

/** The keep offer's live ports: this terminal (never under `json=true`), and the store door, the ward taking the unlock's route. */
function keepOfferPorts(args: ParsedArgs): KeepOfferPorts {
  return {
    canAsk: () => !wantsJson(args) && canPromptSecret(),
    ask: (question) => askYesNo(question),
    row: async (verb, rowArgs, route) => {
      try { return { ok: true, output: (await storeVerb(verb, rowArgs, undefined, undefined, route)).output }; }
      catch (err) { const failure = storeFailure(err); return { ok: false, code: failure.code, message: failure.message }; }
    },
    say: (line) => console.log(line),
    // THE KEEP'S FACE reads over the faces the house holds: the custody door's census, open and shut.
    houseFaces: async () => houseFaces(),
  };
}

const CUSTODY_PROBE_UNREAD = "the vessel stands and its custody door read no answer; a pūlama keeps this house, so no route is asked here: run `lares vault status`, then unlock again";

const OFFLINE_BESIDE_PULAMA = "no vessel stands, and a pūlama keeps this house's custody: no route is asked or proved here around it. Raise the vessel (`lares-container.sh up`, or `lares vessel stand`), then run `lares vault unlock`, which asks the pūlama";

async function vaultUnlock(args: ParsedArgs, daemonUp: boolean): Promise<number> {
  // THE DOOR READS FIRST, before any prompt: a vessel standing by a pūlama takes no route here, so none gets gathered.
  if (daemonUp) {
    const door = await sendCustodyFrame({ op: "custody" });
    // AN UNREAD PROBE NEVER READS AS "NO PŪLAMA": where the house's own signal names one, refuse before any prompt.
    if ((door === null || door["op"] !== "custody") && pulamaStands()) {
      emit(args, { ok: false, error: { code: "custody-probe-unread", message: CUSTODY_PROBE_UNREAD }, human: () => console.error(`lares vault unlock: ${CUSTODY_PROBE_UNREAD}`) });
      return 1;
    }
    if (typeof door?.["pulama"] === "object" && door["pulama"] !== null) return await vaultUnlockByPulama(args);
    // A ROUTE ONLY WHILE CUSTODY STAYS CLOSED: a held key takes no second route to choose a face (that act is `lares wear N`).
    // `all=true` and `face=N` still open faces under their own routes, so they still ask.
    if (door?.["op"] === "custody" && door["unlocked"] === true && args.flags["all"] !== true && args.options["face"] === undefined) {
      const standing = typeof door["standing"] === "string" ? door["standing"] : "?";
      emit(args, { ok: true, data: { reading: "already-unlocked", standing, next: "lares wear N" }, human: () => console.log(`already unlocked: the vessel holds its key and stands as ${standing}. This verb asked for no route; to wear another face standing open, run \`lares wear N\`.`) });
      return 0;
    }
    // `face=N` ON A HELD KEY READS THE CENSUS BEFORE ANY PROMPT: N standing open takes the wear (no route), a face standing
    // nowhere refuses by name, and only a face shut under its own route still asks for that route.
    if (door?.["op"] === "custody" && door["unlocked"] === true && args.flags["all"] !== true && args.options["face"] !== undefined) {
      const face = faceOption(args)!;
      const faces = await houseFaces();
      if (faces.open.includes(face)) return await wearOpenFace(args, face, "vault unlock");
      if (!faces.shut.includes(face) && faces.open.length + faces.shut.length > 0) {
        const named = [...faces.open, ...faces.shut].sort((x, y) => x - y).map((f) => `h${f}`).join(", ");
        const line = `no face h${face} stands on this vessel (it holds ${named}) — nothing was asked; name a face it holds (\`lares persona list\`).`;
        emit(args, { ok: false, error: { code: "face-not-standing", message: line }, human: () => console.error(`lares vault unlock: ${line}`) });
        return 1;
      }
    }
  } else if (pulamaStands()) {
    // NO VESSEL STANDS AND A PŪLAMA KEEPS THIS HOUSE: a route proved here would open the slot tree around the pūlama, so
    // nothing gets asked and nothing opens; the vessel stands first, then asks its pūlama.
    emit(args, { ok: false, error: { code: "offline-beside-pulama", message: OFFLINE_BESIDE_PULAMA }, human: () => console.error(`lares vault unlock: ${OFFLINE_BESIDE_PULAMA}`) });
    return 1;
  }
  const homes = custodyHomes();
  const io = new FsCustodyIo(homes);
  const creds = await gatherCredentials("lares vault unlock", { kind: "vessel" }, routeFlag(args));
  if (daemonUp) {
    const face = typeof args.options["face"] === "string" ? Number(args.options["face"]) : undefined;
    if (face !== undefined && (!Number.isSafeInteger(face) || face < 0)) throw new UsageError("face= names a handle index (a whole number from 0)");
    const a = await sendCustodyFrame({ op: "unlock", credentials: creds, ...(face !== undefined ? { face } : {}), ...(args.flags["all"] === true ? { all: true } : {}) });
    if (a === null) {
      emit(args, { ok: false, error: { code: "daemon-unreachable", message: "the vessel stopped answering before the unlock landed" }, human: () => console.error("lares vault unlock: the vessel stopped answering before the unlock landed — check `lares vessel read`, then unlock again") });
      return 1;
    }
    const ok = (a["reading"] === "opens" && a["held"] !== false) || a["reading"] === "already-unlocked";
    const knownReading = ["opens", "already-unlocked", "face-refused", "face-not-named", "no-slot-opens", "attempts-spent", "tree-absent", "tree-unreadable", "root-unopenable"].includes(String(a["reading"]));
    emit(args, ok
      ? { ok: true, data: a, human: () => console.log(unlockLine(a)) }
      : { ok: false, error: { code: knownReading ? String(a["reading"]) : "unlock-incomplete", message: unlockLine(a) }, ...(knownReading ? { data: a } : {}), human: () => console.error(`lares vault unlock: ${unlockLine(a)}`) });
    // A FACE LIT, THE SHARES LAND (sealed-store#/the-share-config): each row naming a face now open lifts its bag's row into
    // that face's catalog half and takes its delegation from the owner's hive; one that still waits stays behind its flag.
    if (ok) {
      try {
        const faces = await LIVE_SHARE_DOORS.faces();
        const landed = await landShares(LIVE_SHARE_DOORS, faces);
        const unhanded = unhandedLine(landed, faces);
        if (unhanded !== null) console.error(unhanded);
        if (landed !== null && Number(landed["granted"] ?? 0) > 0) console.log(`shares: ${Number(landed["granted"])} grant(s) landed for the faces now open`);
        if (landed !== null && Number(landed["lifted"] ?? 0) > 0) console.log(`shares: ${Number(landed["lifted"])} granted bag(s) now stand in this face's catalog`);
      } catch (e) { console.error(`shares: the share config waits (${e instanceof Error ? e.message : String(e)}); \`lares bag share list=true\` reads it`); }
      // THE HOUSE KEEPS ITSELF: where the config names a keep workspace, the same act offers its keep lei under this one route,
      // and the keep pair seats under this passphrase where none rests (`../keep-seat.ts`).
      await offerKeepLei(keepOfferPorts(args), { workspace: configuredKeepWorkspace(), route: creds });
      await seatKeepAtUnlock({ reading: String(a["reading"]), ...(Array.isArray(a["opener"]) ? { opener: a["opener"] as number[] } : {}), ...(Array.isArray(a["proved"]) ? { proved: a["proved"] as CustodyOpenAnswer["proved"] & object } : {}) }, creds, keepSay(args));
    }
    return ok ? 0 : 1;
  }
  const u = await openOrRefuse(args, "unlock", homes, io, creds);
  if (!u) return 1;
  // THE PASSPHRASE STANDS PROVED: the keep pair seats under it where none rests, with no vessel standing as with one.
  await seatKeepAtUnlock(u, creds, keepSay(args));
  emit(args, {
    ok: true, data: { reading: "opens", slot: u.slot, held: false },
    human: () => console.log(`slot ${u.slot} opens the vessel key. No vessel stands on this store, so nothing holds it open — stand the vessel (\`lares vessel stand\`), then run \`lares vault unlock\` again.`),
  });
  return 0;
}

/** `vault lock`: the standing vessel drops its key, tears its sovereign composition down and stands at the floor. */
async function vaultLock(args: ParsedArgs, daemonUp: boolean): Promise<number> {
  const face = faceOption(args);
  if (face !== undefined) return await vaultLockFace(args, daemonUp, face);
  if (!daemonUp) {
    emit(args, { ok: true, data: { locked: true, was: "no-vessel" }, human: () => console.log("no vessel stands on this store: nothing holds a key, so nothing to lock.") });
    return 0;
  }
  const a = await sendCustodyFrame({ op: "lock" });
  // A LOCK WHOSE LINE CLOSED WITH THE COMPOSITION IT LEFT confirms itself by a fresh census (`lock-receipt`).
  if (a === null && (await confirmLockByCensus(undefined, () => sendCustodyFrame({ op: "census" }))).confirmed) {
    emit(args, { ok: true, data: { locked: true, confirmedBy: "census" }, human: () => console.log("locked; confirmed by census: the vessel holds no key, and every sovereign act waits on `lares vault unlock`.") });
    return 0;
  }
  if (a === null || a["locked"] !== true) {
    const why = a && typeof a["errorMessage"] === "string" ? a["errorMessage"] : "the vessel stopped answering before the lock landed";
    emit(args, { ok: false, error: { code: "lock-unconfirmed", message: why }, human: () => console.error(`lares vault lock: ${why}`) });
    return 1;
  }
  emit(args, { ok: true, data: a, human: () => console.log(a["was"] === "unlocked"
    ? `locked: the vessel dropped its key and stands as ${String(a["standing"])}; every sovereign act waits on \`lares vault unlock\`.`
    : `already locked: the vessel holds no key and stands as ${String(a["standing"])}.`) });
  return 0;
}

/** `face=N` as a handle index, or undefined when the flag stands absent. */
function faceOption(args: ParsedArgs): number | undefined {
  const raw = args.options["face"];
  if (typeof raw !== "string") return undefined;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 0) throw new UsageError("face= names a handle index (a whole number from 0)");
  return n;
}

/** `vault lock face=N`: that face drops its key; the vessel stands at the floor only when N was the face it wore. */
async function vaultLockFace(args: ParsedArgs, daemonUp: boolean, face: number): Promise<number> {
  if (!daemonUp) {
    emit(args, { ok: true, data: { locked: true, was: "no-vessel", face }, human: () => console.log(`no vessel stands on this store: nothing holds face h${face}'s key, so nothing to lock.`) });
    return 0;
  }
  const a = await sendCustodyFrame({ op: "lock", face });
  // A LOCK WHOSE LINE CLOSED WITH THE COMPOSITION IT LEFT confirms itself by a fresh census (`lock-receipt`).
  if (a === null) {
    const census = await confirmLockByCensus(face, () => sendCustodyFrame({ op: "census" }));
    if (census.confirmed) {
      emit(args, { ok: true, data: { locked: true, face, confirmedBy: "census", standing: census.census["standing"] }, human: () => console.log(`locked; confirmed by census: the census names face h${face} locked, and the vessel stands as ${String(census.census["standing"])}.`) });
      return 0;
    }
  }
  if (a === null || a["locked"] !== true) {
    const why = a && typeof a["errorMessage"] === "string" ? a["errorMessage"] : "the vessel stopped answering before the lock landed";
    emit(args, { ok: false, error: { code: "lock-unconfirmed", message: why }, human: () => console.error(`lares vault lock: ${why}`) });
    return 1;
  }
  emit(args, { ok: true, data: a, human: () => console.log(a["was"] === "unlocked"
    ? `locked: face h${face} dropped its key; the vessel stands as ${String(a["standing"])}.`
    : `already locked: face h${face} held no key.`) });
  return 0;
}

/** The face's custody id and its opened tree, or null after saying why. */
async function openFaceOrRefuse(args: ParsedArgs, verb: string, homes: CustodyHomes, io: FsCustodyIo, face: number, creds: readonly Credential[]) {
  const entry = readFaceIndexSync(homes.identity).faces[face];
  if (entry === undefined || !("fcid" in entry)) {
    emit(args, { ok: false, error: { code: "face-not-named", message: `no face h${face} stands in the floor index` }, human: () => console.error(`lares vault ${verb}: no face h${face} stands in the floor index — nothing changed`) });
    return null;
  }
  const o = await openFaceTree({ io, homes, fcid: entry.fcid, credentials: creds });
  if (o.reading !== "opens") {
    const why = o.reading === "no-slot-opens" ? `no route of face h${face} opens under what was presented — nothing was changed` : `the slot tree of face h${face} reads ${o.reading} — nothing was changed`;
    emit(args, { ok: false, error: { code: o.reading, message: why }, data: { reading: o.reading }, human: () => console.error(`lares vault ${verb}: ${why}`) });
    return null;
  }
  return { fcid: entry.fcid, fck: o.fck };
}

/**
 * `vault backup face=<N> out=<file>`: cut one face's backup bundle. The standing vessel, unlocked and wearing
 * that face, builds the body behind its custody door; this command reads the vessel's own route and then the
 * bundle's new route on a terminal, binds the bundle's slot tree in its own process and writes the file.
 */
async function vaultBackup(args: ParsedArgs, daemonUp: boolean): Promise<number> {
  const faceRaw = args.options["face"];
  const out = args.options["out"];
  if (typeof faceRaw !== "string" || !/^(0|[1-9]\d*)$/.test(faceRaw) || !Number.isSafeInteger(Number(faceRaw))) {
    throw new UsageError("backup needs the face's handle-index: `lares vault backup face=<N> out=<file>` (indices print under `lares persona list`)");
  }
  if (typeof out !== "string" || out.length === 0) throw new UsageError("backup needs a file to write: `lares vault backup face=<N> out=<file>`");
  if (!daemonUp) {
    const why = "a cut needs the standing vessel, unlocked, its daemon mount running under that face: its island holds the content keys. Stand it (`lares vessel stand`), unlock it (`lares vault unlock`), then cut.";
    emit(args, { ok: false, error: { code: "no-vessel", message: why }, human: () => console.error(`lares vault backup: ${why}`) });
    return 1;
  }
  // UNDER A PŪLAMA THE ROUTE PROVED THERE: `pulama backup N` opened the root and bound the bundle under the face's own route,
  // and this cut asks no route at all.
  if (pulamaStands()) {
    const landed = await cutBundleAtPulama({ face: Number(faceRaw), out, send: (frame) => sendCustodyFrame(frame) });
    if (!landed.ok) {
      emit(args, { ok: false, error: { code: landed.reason, message: landed.message }, data: { reason: landed.reason }, human: () => console.error(`lares vault backup: ${landed.reason}: ${landed.message}`) });
      return 1;
    }
    emit(args, { ok: true, data: { ...landed }, human: () => { for (const line of backupLines(landed)) console.log(line); } });
    return 0;
  }
  if (!wantsJson(args)) console.log("First this vessel's own route: it proves a person stands at this cut.");
  const vesselCredentials = await gatherCredentials("lares vault backup", { kind: "vessel" }, routeFlag(args));
  const bundleRoutes = await gatherBundleRoute("lares vault backup");
  const result = await cutBundleToFile({ face: Number(faceRaw), out, vesselCredentials, bundleRoutes, send: (frame) => sendCustodyFrame(frame) });
  if (!result.ok) {
    emit(args, { ok: false, error: { code: result.reason, message: result.message }, data: { reason: result.reason, ...(result.attemptsLeft !== undefined ? { attemptsLeft: result.attemptsLeft } : {}) }, human: () => console.error(`lares vault backup: ${result.reason}: ${result.message}`) });
    return 1;
  }
  emit(args, { ok: true, data: { ...result }, human: () => { for (const line of backupLines(result)) console.log(line); } });
  return 0;
}

/**
 * `vault restore <file> [as=<N>] [memory=true]`: bring one face back from its backup bundle. The command reads the
 * bundle's route on a terminal and opens the slot tree; the vessel opens the body behind its custody door and lands
 * the face as a recovery act, at a NEW seat. `memory=true` lands the bundle's content keys on that seat instead: it
 * needs the vessel standing unlocked and wearing the face.
 */
async function vaultRestore(args: ParsedArgs, daemonUp: boolean): Promise<number> {
  if (args.flags["cards"] === true) return vaultRestoreCards(args);
  const file = args.positional[1];
  if (!file) throw new UsageError("restore needs the bundle's file: `lares vault restore <file> [as=<N>] [memory=true]`");
  const asRaw = args.options["as"];
  if (asRaw !== undefined && (!/^(0|[1-9]\d*)$/.test(asRaw) || !Number.isSafeInteger(Number(asRaw)))) throw new UsageError("as= takes a handle-index: `lares vault restore <file> as=<N>`");
  const memory = args.flags["memory"] === true;
  if (memory && asRaw !== undefined) throw new UsageError("memory=true lands keys on the seat of the face the daemon mount runs under, and takes no as=");
  if (memory && !daemonUp) {
    const why = "an import needs the vessel standing unlocked, its daemon mount running under the restored face: its island wraps each key for this vessel's own seat. Stand it (`lares vessel stand`), unlock it (`lares vault unlock`), then import.";
    emit(args, { ok: false, error: { code: "no-vessel", message: why }, human: () => console.error(`lares vault restore: ${why}`) });
    return 1;
  }
  if (!wantsJson(args)) console.log("The bundle's own route: the passphrase or the paper sheet it got sealed under.");
  const credentials = await gatherCredentials("lares vault restore", { kind: "vessel" }, routeFlag(args));
  // The restored face takes a route of its own; inside a standing vessel it rides the custody door first.
  seatNewFaceRoute();
  const result = await restoreFromBundle({
    file, credentials, memory, ...(asRaw !== undefined ? { as: Number(asRaw) } : {}),
    run: async (act, actArgs) => {
      const faceRouteRef = daemonUp && act === "bundle.restore"
        ? await handFaceRouteToVessel(`h${asRaw ?? "restore"}`, "bundle.restore", actArgs) : undefined;
      return sealedActVia(act, { ...actArgs, ...(faceRouteRef ? { faceRouteRef } : {}) });
    },
  });
  if (!result.ok) {
    emit(args, { ok: false, error: { code: result.reason, message: result.message }, data: { reason: result.reason }, human: () => console.error(`lares vault restore: ${result.reason}: ${result.message}`) });
    return 1;
  }
  emit(args, { ok: true, data: { ...result }, human: () => { for (const line of result.kind === "restore" ? restoreLines(result) : importLines(result)) console.log(line); } });
  return 0;
}

/**
 * `vault restore cards=true face=<key|prefix> as=<N>`: rebuild a face's root from its split cards. The command reads
 * each card on a terminal, builds the face's body in its own process and hands it, sealed under a fresh key, to the
 * same act a bundle rides. Paper restores a root, never memory: a bundle carries the memory (`memory=true`).
 */
async function vaultRestoreCards(args: ParsedArgs): Promise<number> {
  if (args.positional[1] !== undefined || args.flags["memory"] === true) throw new UsageError("cards=true reads the cards on a terminal and takes no bundle file and no memory=true: paper restores a root, never memory");
  const asRaw = args.options["as"];
  if (asRaw === undefined || !/^(0|[1-9]\d*)$/.test(asRaw) || !Number.isSafeInteger(Number(asRaw))) throw new UsageError("cards=true needs the free handle-index the face lands at: `lares vault restore cards=true face=<key|prefix> as=<N>`");
  const named = typeof args.options["face"] === "string" ? args.options["face"].trim() : "";
  if (named.length === 0) throw new UsageError("cards=true needs the face the cards should rebuild, by its root's public key or its prefix: `face=<key|persona-…>`");
  const face = named.startsWith("persona-") ? { prefix: named } : { verifyingKey: named };
  if (!wantsJson(args)) console.log("The split's cards: for each, the custodian it came from, then its code (hidden).");
  const cards = await gatherCards("lares vault restore cards=true");
  seatNewFaceRoute();
  const daemonUp = (await sendCustodyFrame({ op: "custody" })) !== null;
  const result = await restoreFromCards({ cards, face, as: Number(asRaw), run: async (act, actArgs) => {
    const faceRouteRef = daemonUp ? await handFaceRouteToVessel(`h${asRaw}`, "bundle.restore", actArgs) : undefined;
    return sealedActVia(act, { ...actArgs, ...(faceRouteRef ? { faceRouteRef } : {}) });
  } });
  if (!result.ok) {
    emit(args, { ok: false, error: { code: result.reason, message: result.message }, data: { reason: result.reason }, human: () => console.error(`lares vault restore cards=true: ${result.reason}: ${result.message}`) });
    return 1;
  }
  emit(args, { ok: true, data: { ...result }, human: () => { for (const line of restoreLines(result)) console.log(line); } });
  return 0;
}

function routeFlag(args: ParsedArgs): { route?: "paper" | "passphrase" } {
  if (args.flags["paper"]) return { route: "paper" };
  if (args.flags["passphrase"]) return { route: "passphrase" };
  return {};
}

async function vaultBind(args: ParsedArgs): Promise<number> {
  if (args.flags["paper"] && args.flags["passphrase"]) throw new UsageError("bind takes passphrase=true or paper=true, not both");
  const homes = custodyHomes();
  const io = new FsCustodyIo(homes);
  const face = faceOption(args);
  if (face !== undefined) {
    const faceCreds = await gatherCredentials(`lares vault bind face=${face}`, { kind: "face", ordinal: face });
    const f = await openFaceOrRefuse(args, "bind", homes, io, face, faceCreds);
    if (!f) return 1;
    const spec = await gatherNewSlot(`lares vault bind face=${face}`, args.flags["paper"] ? "paper" : "passphrase");
    const out = await bindFaceSlot({ io, homes, fcid: f.fcid, fck: f.fck, spec });
    emit(args, { ok: true, data: { face, slotId: out.slotId, slots: out.tree.slots.length }, human: () => console.log(`bound: slot ${out.slotId} now opens face h${face} (${out.tree.slots.length} slot(s) stand). The node tree stands untouched.`) });
    // A PAPER SHEET JUST READ BACK joins the keep pair too, opened by the route this bind took (`../keep-seat.ts`).
    await keepSlotAtBind(faceCreds, spec, keepSay(args));
    return 0;
  }
  const creds = await gatherCredentials("lares vault bind", { kind: "vessel" });
  const u = await openOrRefuse(args, "bind", homes, io, creds);
  if (!u) return 1;
  const spec = await gatherNewSlot("lares vault bind", args.flags["paper"] ? "paper" : "passphrase");
  const out = await bindCustodySlot({ io, homes, treeKey: u.treeKey, spec });
  emit(args, {
    ok: true, data: { slotId: out.slotId, slots: out.tree.slots.length },
    human: () => console.log(`bound: slot ${out.slotId} now opens the vessel key (${out.tree.slots.length} slot(s) stand).`),
  });
  await keepSlotAtBind(creds, spec, keepSay(args));
  return 0;
}

/** `vault unbind <slot-id> face=N [rotate=true]`: one route leaves the face's own tree; the node tree is untouched. */
async function vaultUnbindFace(args: ParsedArgs, homes: CustodyHomes, io: FsCustodyIo, face: number, slotId: string, rotate: boolean): Promise<number> {
  const creds = await gatherCredentials(`lares vault unbind face=${face}`, { kind: "face", ordinal: face });
  const f = await openFaceOrRefuse(args, "unbind", homes, io, face, creds);
  if (!f) return 1;
  const entry = readFaceIndexSync(homes.identity).faces[face];
  const treeBytes = await io.read(`${homes.identity}/faces/${f.fcid}/fk-slots.bin`);
  const tree = decodeSlotTree(treeBytes);
  if (tree.reading !== "readable") throw new UsageError(`the slot tree of face h${face} does not read; nothing changed`);
  if (!tree.tree.slots.some((sl) => sl.id === slotId)) throw new UsageError(`no slot ${slotId} stands in face h${face}'s tree`);
  let staying: SlotSpec[] | undefined;
  if (rotate) {
    staying = [];
    for (const sl of tree.tree.slots.filter((x) => x.id !== slotId)) {
      const got = await gatherStayingSlot({ id: sl.id, t: sl.t, pins: sl.pins.map((p) => p.kind) });
      const proof = await openTreeKey(tree.tree, got.credentials, nativeKdf);
      if (proof.reading !== "opens" || proof.slot !== sl.id) throw new UsageError(`what the hand typed for slot ${sl.id} does not open it; nothing changed`);
      staying.push(got.spec);
    }
  }
  const out = await unbindFaceSlot({ io, homes, fcid: f.fcid, fck: f.fck, slotId, ...(staying ? { rotate: staying } : {}) });
  void entry;
  const say = (line: string): void => { if (!wantsJson(args)) console.log(line); };
  say(`unbound: slot ${slotId} no longer opens face h${face} (${out.tree.slots.length} slot(s) stand). The node tree stands untouched.`);
  say(out.rotated ? "rotated: a new face key seals this face's records; the removed route opens nothing." : "not rotated: a copy of the face tree taken before this unbind still opens the face key through the removed slot. `rotate=true` ends that route.");
  emit(args, { ok: true, data: { face, slotId, rotated: out.rotated, slots: out.tree.slots.length }, human: () => undefined });
  return 0;
}

async function vaultUnbind(args: ParsedArgs): Promise<number> {
  const slotId = args.positional[1];
  if (!slotId) throw new UsageError("unbind needs a slot id: `lares vault unbind <slot-id> [rotate=true]` (ids print under `lares vault status`; rotate=true takes no value and stands before or after the id)");
  const rotate = args.flags["rotate"] === true;
  const homes = custodyHomes();
  const io = new FsCustodyIo(homes);
  const face = faceOption(args);
  if (face !== undefined) return await vaultUnbindFace(args, homes, io, face, slotId, rotate);
  const creds = await gatherCredentials("lares vault unbind", { kind: "vessel" });
  const u = await openOrRefuse(args, "unbind", homes, io, creds);
  if (!u) return 1;

  // GATHER EVERY STAYING SLOT'S ROUTE BEFORE ANY BYTE MOVES: a rotation mints a new S key and binds each slot that stays
  // over it, so a typo found after a write would leave the tree on an S key nobody holds.
  let staying: SlotSpec[] | undefined;
  if (rotate) {
    const status = await custodyStatus({ io, homes });
    if (status.tree.reading !== "readable") throw new UsageError("the slot tree does not read; nothing changed");
    if (!status.tree.slots.some((sl) => sl.id === slotId)) throw new UsageError(`no slot ${slotId} stands in the tree`);
    const tree = decodeSlotTree(await io.read(`${homes.identity}/s-slots.bin`));
    staying = [];
    for (const sl of status.tree.slots.filter((x) => x.id !== slotId)) {
      const got = await gatherStayingSlot(sl);
      const proof = tree.reading === "readable" ? await openTreeKey(tree.tree, got.credentials, nativeKdf) : null;
      if (!proof || proof.reading !== "opens" || proof.slot !== sl.id) {
        throw new UsageError(`what the hand typed for slot ${sl.id} does not open it; nothing changed`);
      }
      staying.push(got.spec);
    }
  }

  // ONE ACT. With rotate=true the removal and the rotation land together: the rotation's census and its opening of
  // every carrier run before any byte moves, so a carrier that refuses the rotation leaves the slot bound.
  const out = await unbindCustodySlot({ io, homes, treeKey: u.treeKey, slotId, ...(staying ? { rotate: staying } : {}) });
  const say = (line: string): void => { if (!wantsJson(args)) console.log(line); };
  say(`unbound: slot ${slotId} no longer opens the vessel key (${out.tree.slots.length} slot(s) stand).`);
  if (out.rotated) {
    say(`rotated: a new vessel key seals every carrier; ${out.tree.slots.length} slot(s) re-bound; the removed route opens nothing.`);
    say("  " + RELATION_LINE);
  } else {
    say("");
    say("  ROTATION OFFER — " + out.rotationOffer);
    say("  " + RELATION_LINE);
    say("  not rotated. A copy of the tree taken before this unbind still opens the key through the removed slot.");
    say("  to end that route now:  lares vault unbind <slot-id> rotate=true   (re-reads each staying slot's route)");
  }
  // THE ROUTE MOVED: the keep re-seats under a route that opens the tree the unbind LEFT, proved again against `out.tree`, never
  // under the opener of the open before it: a steward who typed the removed passphrase to authorise the unbind proves nothing now.
  await reseatAfterUnbind(out.tree, creds, keepSay(args));
  emit(args, { ok: true, data: { slotId, rotated: out.rotated, rotationOffer: out.rotationOffer, slots: out.tree.slots.length }, human: () => undefined });
  return 0;
}

/** Re-seat the keep under what opens the tree an unbind left; where nothing typed opens it, seat nothing and name the road. */
async function reseatAfterUnbind(tree: SlotTree, creds: readonly Credential[], say: (line: string) => void): Promise<void> {
  try {
    const proved = provedRoutes({ reading: "opens", proved: await slotsOpenedBy(tree, creds, nativeKdf) }, creds);
    if (proved === null) {
      say("keep: the route that authorised this unbind opens none of the slots that stay, so the keep seats no fresh pair under it; run `lares vault reseat` with a staying route");
      return;
    }
    await reseatKeepPair(proved.map((r) => r.creds), say, proved);
  } catch (e) { say(`keep: the keep did not re-seat (${e instanceof Error ? e.message : String(e)}); run \`lares vault reseat\``); }
}

/**
 * `vault reseat`: a fresh keep pair under the route custody proves. Beside a standing vessel the route proves against its held key
 * (a `prove` frame, opening nothing new); with none standing it opens the slot tree here and lets the key go. A house a pūlama keeps
 * seats at the pūlama's own hand door (`pulama-main.js keep-seat`), where its route rides.
 */
async function vaultReseat(args: ParsedArgs, daemonUp: boolean): Promise<number> {
  const door = daemonUp ? await sendCustodyFrame({ op: "custody" }) : null;
  if (pulamaStands() || (typeof door?.["pulama"] === "object" && door["pulama"] !== null)) {
    const why = "a pūlama keeps this house's custody, so its route rides the pūlama's own hand door: run `pulama-main.js keep-seat` there";
    emit(args, { ok: false, error: { code: "keep-seat-at-pulama", message: why }, human: () => console.error(`lares vault reseat: ${why}`) });
    return 1;
  }
  const creds = await gatherCredentials("lares vault reseat", { kind: "vessel" }, routeFlag(args));
  let answer: CustodyOpenAnswer;
  if (daemonUp) {
    const a = await sendCustodyFrame({ op: "prove", credentials: creds });
    if (a === null || a["reading"] !== "proves" || !Array.isArray(a["opener"])) {
      const why = a === null ? "the vessel stopped answering before the proof landed" : `the route proves nothing against the vessel's held key (${String(a["reading"] ?? a["errorMessage"] ?? "no reading")}); nothing changed`;
      emit(args, { ok: false, error: { code: String(a?.["reading"] ?? "daemon-unreachable"), message: why }, human: () => console.error(`lares vault reseat: ${why}`) });
      return 1;
    }
    answer = { reading: "opens", opener: a["opener"] as number[], ...(Array.isArray(a["proved"]) ? { proved: a["proved"] as CustodyOpenAnswer["proved"] & object } : {}) };
  } else {
    const homes = custodyHomes();
    const u = await openOrRefuse(args, "reseat", homes, new FsCustodyIo(homes), creds);
    if (!u) return 1;
    u.treeKey.fill(0); u.sk?.fill(0);
    answer = u;
  }
  const lines: string[] = [];
  const proved = provedRoutes(answer, creds);
  const seated = proved !== null && await reseatKeepPair(proved.map((r) => r.creds), (l) => lines.push(l), proved);
  emit(args, seated
    ? { ok: true, data: { reseated: true }, human: () => { for (const l of lines) console.log(l); } }
    : { ok: false, error: { code: "keep-seat-unseatable", message: "the proved route holds no human route the keep binds (a passkey alone); nothing changed" }, human: () => console.error("lares vault reseat: the proved route holds no human route the keep binds; nothing changed") });
  if (wantsJson(args)) for (const l of lines) console.error(l);
  return seated ? 0 : 1;
}
