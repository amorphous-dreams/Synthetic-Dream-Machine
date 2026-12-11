/**
 * `lares vault {status,lock,bind,unbind,backup,restore,reseat,recard}` — the vessel key custody door.
 *
 * The vessel key seals the vessel's private entries. The pūlama's dial opens it on the standing vessel (`lares wear`), and
 * `lock` drops it;
 * `bind` and `unbind` change the human routes that open it, and an unbind that rotates moves the key itself in one
 * act; `status` gives one reading of every standing file the carrier table names, and names every private file it
 * does not; `backup` and `restore` carry one face off the vessel and back.
 *
 * A CREDENTIAL RIDES A TTY ALONE (`custody-prompt`): no flag, no environment variable and no pipe carries one, and
 * nothing here echoes one. It drops the instant the act returns.
 */

import {
  FsCustodyIo, unlockCustody, bindCustodySlot, unbindCustodySlot, custodyStatus, bindFaceSlot, unbindFaceSlot, openFaceTree, readFaceIndexSync,
  type CustodyHomes, type CustodyStatus, type CustodyStatusEntry,
} from "@lararium/node";
import { ATTEMPT_BUDGET } from "@lararium/mesh/attempt-budget";
import { openTreeKey, decodeSlotTree, slotsOpenedBy, type Credential, type SlotSpec, type SlotTree } from "@lararium/mesh/keyslot-door";
import { nativeKdf } from "@lararium/mesh/node";
import { larIdentityDir, larDataDir, larSealHome } from "../env.js";
import { gatherBundleRoute, gatherCards, gatherCredentials, gatherNewSlot, gatherStayingSlot } from "../custody-prompt.js";
import { backupLines, cutBundleAtPulama, cutBundleToFile } from "../vault-backup.js";
import { confirmLockByCensus } from "../lock-receipt.js";
import { RecardUsage, vaultRecard } from "../vault-recard.js";
import { importLines, restoreFromBundle, restoreFromCards, restoreLines } from "../vault-restore.js";
import { sealedActVia } from "../sealed-act-door.js";
import { handFaceRouteToVessel, seatNewFaceRoute } from "../face-route-prompt.js";
import { udsAlive } from "../local-connector.js";
import { sendCustodyFrame } from "../custody-door.js";
import { pulamaWaitsLine } from "./wear.js";
import { pulamaStands } from "../house-config.js";
import { emit, exitFor, refuseUsage, wantsJson } from "../render.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import { keepSlotAtBind, provedRoutes, reseatKeepPair, type CustodyOpenAnswer } from "../keep-seat.js";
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

/** The sentence `vault status` prints beside the relation entries, and `vault unbind` beside its rotation offer. */
const RELATION_LINE =
  "rotation never repairs the loss of a relation carrier: a relation secret derives from no house key, so only the " +
  "other party can re-issue it. Back the carrier itself up.";

/** Every verb the vault door answers. */
export const VAULT_VERBS = ["status", "lock", "bind", "unbind", "backup", "restore", "reseat", "recard"] as const;

export async function cmdVault(given: ParsedArgs): Promise<number> {
  const sub = given.positional[0];
  const args = given;
  if (!sub) { usage(args); return 2; }
  const daemonUp = await udsAlive();

  try {
    const v = sub as (typeof VAULT_VERBS)[number];
    switch (v) {
      case "status":     return await vaultStatus(args, daemonUp);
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
  return `vessel key     NOT held: the vessel stands as ${standing} with ${String(door["attemptsLeft"])} of ${ATTEMPT_BUDGET} unlock tries left this boot (each try spent was a route presented at this vessel's own door that opened no slot). No pūlama keeps this vessel, and no route opens it here: a house founds under a pūlama (\`lares found\`).`;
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

/** How many files one entry and reading may print by name before the section folds them into one counted line. */
const ENTRY_FOLD = 4;

/** One standing file's line: the entry, where it rests, its custody class, its key class, its ONE reading, and why. */
function entryLine(r: CustodyStatusEntry): string {
  const why = r.fault
    ? r.bare === null
      ? `  FAULT — the vessel key governs this entry and no seal of it stands (it reads ${r.reading})`
      : r.reading === "bare"
        ? "  FAULT — this file took the entry's spelling and fails the name its own bytes derive"
        : `  FAULT — this entry rests outside the vessel key, and the file reads ${r.reading}: no rotation re-seals it`
    : r.bare !== null ? `  by law: ${r.bare}` : "";
  return `    ${r.name.padEnd(30)} ${r.home.padEnd(9)} ${r.custody.padEnd(11)} ${String(r.keyClass ?? "-").padEnd(14)} ${r.reading.padEnd(10)} ${r.file}${why}`;
}

/**
 * The "custody (S key)" section: the slot tree, each face as one counted line, the carrier counts, every fault by name, then
 * every private file the carrier table does not name. `verbose=true` adds ONE reading of every standing file the table names
 * (an entry outside the vessel key prints the law it rests bare under); the summary never lists a sound entry by name, so a
 * store of many sealed records still reads in a dozen lines. A hot or cold entry that reads anything but `sealed` prints as a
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
  // A face's entries fold into ONE line per face: its handle index, its custody id, the count of entries that rest under its key and
  // the two digests the floor index names for it. A face entry never prints by name here; only a fault does.
  const faceEntries = c.entries.filter((r) => r.custody === "face-hot" || r.custody === "face-cold" || r.custody === "ward-cold");
  const floorIndex = readFaceIndexSync(larIdentityDir()).faces;
  floorIndex.forEach((f, ordinal) => {
    if (!("fcid" in f)) return;
    const mine = faceEntries.filter((r) => r.file.startsWith(`faces/${f.fcid}/`));
    const sealedHere = mine.filter((r) => r.reading === "sealed" && !r.fault).length;
    const faultsHere = mine.filter((r) => r.fault).length;
    const dg = (d: string | null): string => (d === null ? "-" : `${d.slice(0, 12)}…`);
    console.log(`  face h${ordinal}        ${f.fcid.slice(0, 12)}…  ${mine.length} record(s): ${sealedHere} sealed under its key, ${faultsHere} at fault   group ${dg(f.group)}  ask ${dg(f.ask)}`);
  });
  const sealed = c.entries.filter((r) => r.reading === "sealed" && !r.fault).length;
  const byLaw = c.entries.filter((r) => r.bare !== null && !r.fault).length;
  const faults = c.entries.filter((r) => r.fault);
  console.log(c.entries.length === 0
    ? "  carriers       none standing"
    : `  carriers       ${c.entries.length} standing: ${sealed} sealed under the vessel key, ${byLaw} outside it by law, ${faults.length} at fault`);
  // An entry that names many files (a spend per burn, a rest file per record) folds into one counted line per reading.
  const groups = new Map<string, CustodyStatusEntry[]>();
  for (const r of c.entries.filter((x) => !(x.custody === "face-hot" || x.custody === "face-cold" || x.custody === "ward-cold") || x.fault)) {
    const key = `${r.record}\u0000${r.reading}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  for (const entries of groups.values()) {
    if (entries[0]!.fault) { for (const r of entries) console.log(entryLine(r)); continue; }
    if (!verbose) continue;
    if (entries.length <= ENTRY_FOLD) { for (const r of entries) console.log(entryLine(r)); continue; }
    const r = entries[0]!;
    console.log(`    ${`${r.record} ×${entries.length}`.padEnd(30)} ${r.home.padEnd(9)} ${r.custody.padEnd(11)} ${String(r.keyClass ?? "-").padEnd(14)} ${r.reading.padEnd(10)}${r.bare !== null ? `   by law: ${r.bare}` : ""}`);
  }
  if (c.outside.length === 0) console.log("  outside the table  nothing: every private file in the three homes answers to an entry");
  for (const o of c.outside) console.log(`  OUTSIDE THE TABLE  ${o.home}/${o.file} (${o.why}): no entry names this file, so no rotation re-seals it and no bundle weighs it`);
  const relation = c.entries.filter((r) => r.keyClass === "relation");
  console.log(`  relation class ${relation.length} standing${relation.length ? ` (${relation.map((r) => r.record).join(", ")})` : ""}`);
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

/** Where a keep seat line goes: the terminal, never a `json=true` answer's stdout. */
const keepSay = (args: ParsedArgs) => (line: string): void => { if (wantsJson(args)) console.error(line); else console.log(line); };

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
    emit(args, { ok: true, data: { locked: true, confirmedBy: "census" }, human: () => console.log("locked; confirmed by census: the vessel holds no key, and every sovereign act waits on the pūlama's dial (`lares wear`).") });
    return 0;
  }
  if (a === null || a["locked"] !== true) {
    const why = a && typeof a["errorMessage"] === "string" ? a["errorMessage"] : "the vessel stopped answering before the lock landed";
    emit(args, { ok: false, error: { code: "lock-unconfirmed", message: why }, human: () => console.error(`lares vault lock: ${why}`) });
    return 1;
  }
  emit(args, { ok: true, data: a, human: () => console.log(a["was"] === "unlocked"
    ? `locked: the vessel dropped its key and stands as ${String(a["standing"])}; every sovereign act waits on the pūlama's dial (\`lares wear\`).`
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
    const why = "a cut needs the standing vessel, unlocked, its daemon mount running under that face: its island holds the content keys. Stand it (`lares up`), wear that face (`lares wear N`), then cut.";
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
    const why = "an import needs the vessel standing unlocked, its daemon mount running under the restored face: its island wraps each key for this vessel's own seat. Stand it (`lares up`), wear the restored face (`lares wear N`), then import.";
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
