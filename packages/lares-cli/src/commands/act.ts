/**
 * The residency acts' HOST DOOR — the terminal runs it once the vessel's `call` binds the act by its address.
 * `lares lar:///carriage.record.adds title=… from=… to=…` rides the call door; the vessel resolves the address through the caller's stack,
 * binds the params against the carrier's live `#/takes`, and answers `handler/host` with the bound params, which this door runs:
 * it reads host files (a LOAD's carriers), asks y/N at a terminal (`yes=true` names the intent off one), and submits the act.
 * A `mu=pentacle` call reaches it because each residency carrier's cli row names `dry/walks`; the island previews and commits nothing.
 *
 *   ADD    lar:///carriage.record.adds      COPY   lar:///carriage.bag.copies     MOVE  lar:///carriage.bag.moves
 *   CLEAR  lar:///carriage.bag.clears       DROP   lar:///carriage.bag.drops      LOAD  lar:///carriage.bag.loads
 *   CREATE lar:///carriage.bag.creates      REPACK lar:///carriage.bundle.repacks  draft lar:///carriage.draft.pulls
 *
 * The runner below (`cmdAct`) reads the bound params as the parsed shape every residency suite and the seed's CREATE build
 * (`positional: [VERB]`, options and flags):
 *
 *   REPACK
 *     source=<file>   the disk bundle (.json / .multids) whose pack the island collects
 *     from=<bag>      the bag holding the pack's members (their aside provenance)
 *     out=<file>      (optional) where the re-rendered bundle lands; defaults to source=
 *
 *   ADD / COPY / MOVE
 *     title=<t>       tiddler title (Work-level identity)
 *     from=<bag>      source bag URI
 *     to=<bag>        destination bag URI
 *     change-id=<id>  (optional) explicit change-id; defaults to newChangeId()
 *
 *   CLEAR / DROP
 *     bag=<bag>       target bag URI
 *
 *   LOAD
 *     source-uri=<u>  external content source (https://... etc.)
 *     to=<bag>        destination bag URI
 *     change-id=<id>  (optional) explicit change-id; defaults to newChangeId()
 *
 * Common params:
 *   yes=true        skip confirmation prompt
 *
 * Each invocation submits a verb-tiddler to the daemon vessel; the wiki island's
 * action-handler family executes the residency mutation wrapped in
 * withEffectRecord (writes the archival audit tiddlers).
 *
 * Meme: lar:///ha.ka.ba/lararium/api/residency-model
 */

import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { join, extname, resolve, relative, sep, basename } from "node:path";
import { statSync, readdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { larRoot, larBagsDir, larWikisDir, larProjectionsDirOrNone, vesselDid } from "../env.js";

/** The projections root when one stands, as the optional `MirrorDirs` field. */
const projectionsDirs = (): { projections?: string } => { const p = larProjectionsDirOrNone(); return p === undefined ? {} : { projections: p }; };
import { readCarrierText, fileToUriForSource } from "../ingest-core.js";
import { stageBodyToCas, carrierCasFlagged, declaredType } from "../cas-stage.js";
import { metaTableFromBody } from "@lararium/node";
import { bagManifestUri, BAG_MANIFEST_FILE } from "@lararium/mesh/bag-manifest";
import { ACTION_VERBS, isActionVerb, isTransferVerb, isBagVerb, newChangeId } from "@lararium/mesh/residency-actions";
import { newRequestId, taskContentId, OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
import { wikiSlugOfBag } from "@lararium/mesh/surface-recipe-door";
import { summaryOutput, type SubmitResult } from "../verb-result.js";
import { runVerb } from "../verb-call.js";
import { LocalWaitExpired, queryReceipt, type ReceiptAnswer } from "../local-connector.js";
import { verbFailure, refusalCode, refusalHint } from "../verb-call.js";
import { emit, wantsJson, exitFor } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";
import { cmdDraft } from "./draft.js";

/**
 * A receipt's `done`/`error` reads exactly like `runVerb`'s own resolved result — build that shape
 * so the read-back's caller falls through the SAME ordinary-result handling below. `committed` (no
 * outcome yet), `abandoned` (refused before commit), and `unknown` (this vessel never arbitrated it
 * — a restart, most likely) carry no such shape; the caller still owes its own "outcome unknown" telling.
 */
function receiptToResult(r: ReceiptAnswer): SubmitResult | undefined {
  if (r.state !== "done" && r.state !== "error") return undefined;
  const out: { status: "done" | "error"; requestId: string; results?: SubmitResult["results"]; errorMessage?: string } = {
    status: r.state, requestId: r.requestId,
  };
  if (r.results !== undefined) out.results = r.results as SubmitResult["results"];
  if (r.errorMessage !== undefined) out.errorMessage = r.errorMessage;
  return out as SubmitResult;
}

/**
 * The `lar:` title a LOADed file carries — used when the file is NOT a memetic
 * carrier (a memetic carrier self-titles from its own heading; this rides as the
 * fallback baseUri). Two derivations:
 *   1. A file under a `bags/<holding>/…` or `wikis/<slug>/…` mirror tree carries
 *      its stable lar: name — the interior after the holding dir, any extension
 *      stripped, when it bears a `w.w.w` address root.
 *   2. Otherwise the file namespaces under the destination bag by its path
 *      relative to the LOAD source (extension stripped) — unique + projectable.
 */
function addressTitleForLoad(source: string, file: string, toBag: string): string {
  const parts = resolve(file).split(sep);
  // The FIRST plane segment whose interior reads as an address wins: a holding's files sit at
  // `bags/<holding>/ha.ka.ba/bags/<holding>/…`, and the inner `bags` names no interior of its own.
  for (const plane of ["bags", "wikis"]) {
    for (let i = parts.indexOf(plane); i >= 0; i = parts.indexOf(plane, i + 1)) {
      if (i + 2 >= parts.length) continue;
      const interior = parts.slice(i + 2).join("/").replace(/\.[^/.]+$/, "");
      if (/^\w+\.\w+\.\w+\//.test(interior)) return `lar:///${interior}`;
    }
  }
  const rel = relative(source, file).split(sep).join("/").replace(/\.[^/.]+$/, "");
  // A record's address lives under its BAG; a wiki slot (`wikis/<slug>/working`) is where it rests, never its name.
  const slug = wikiSlugOfBag(toBag);
  const base = (slug && /\/wikis\//.test(toBag) ? `lar:///ha.ka.ba/bags/${slug}` : toBag).replace(/\/+$/, "");
  return rel ? `${base}/${rel}` : base;
}

/** Every ACTION verb the act door answers (INGEST names its own door, `lares ingest`), and REPACK. */
export const ACT_VERBS: readonly string[] = [...ACTION_VERBS.filter((v) => v !== "INGEST"), "REPACK"];

/** Each residency act's address, and the verb its runner submits. */
export const RESIDENCY_ACTS: Readonly<Record<string, string>> = Object.freeze({
  "lar:///carriage.record.adds": "ADD",
  "lar:///carriage.bag.copies": "COPY",
  "lar:///carriage.bag.moves": "MOVE",
  "lar:///carriage.bag.clears": "CLEAR",
  "lar:///carriage.bag.drops": "DROP",
  "lar:///carriage.bag.loads": "LOAD",
  "lar:///carriage.bag.creates": "CREATE",
  "lar:///carriage.bundle.repacks": "REPACK",
});

/** The line a residency act's words lead with: `lares` and the act's address (the verb itself where no address names it). */
const said = (verb: string): string => `lares ${Object.keys(RESIDENCY_ACTS).find((a) => RESIDENCY_ACTS[a] === verb) ?? verb}`;

/** The draft pull's address: the door pulls a lower-bag tiddler into a writable draft. */
export const DRAFT_PULL = "lar:///carriage.draft.pulls";

/**
 * A host door the call answers `handler/host` for: it runs with the parsed line and the bound params, and answers an exit code.
 * `dry` names whether its code walks a dry path; a door that walks none never sees a `_` carry (the call door refuses it
 * `mu-cell-empty`), whatever a carrier's row claims.
 */
export interface HostDoor {
  readonly dry: boolean;
  readonly run: (args: ParsedArgs, params: Readonly<Record<string, unknown>>, carry: string | null) => Promise<number>;
}

/** The residency acts whose runner previews: the island runs each through a capturing access (REPACK writes the bundle, so none). */
const DRY_WALKS: ReadonlySet<string> = new Set(["ADD", "COPY", "MOVE", "CLEAR", "DROP", "LOAD", "CREATE"]);

/** The bound params as the runner's parsed shape: a word rides as an option, a switch as a flag; a `_` carry asks the preview. */
export function actArgsOf(args: ParsedArgs, verb: string | null, params: Readonly<Record<string, unknown>>, carry: string | null): ParsedArgs {
  const options: Record<string, string> = {};
  const flags: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    // A PREVIEW RIDES THE MU CARRY ALONE, which the call door's gate reads: a bound `dry-run` (a row a layer added) never
    // becomes the runner's flag.
    if (key === "mu" || key === "recipe" || key === "dry-run") continue;
    if (value === true) flags[key] = true;
    else if (value === false || value === undefined || value === null) continue;
    else options[key] = String(value);
  }
  if (carry !== null && carry.includes("_")) flags["dry-run"] = true;
  if (args.flags["json"] === true) flags["json"] = true;
  return { command: "act", positional: verb === null ? [] : [verb], options, flags };
}

/**
 * THE DOORS A HOST SEATS FROM ABOVE: a door whose runner needs what `commands/` may not import (the bin's dispatcher, which the
 * status door's views run through) seats here from the bin at load, so the call door finds it by address with no import cycle.
 */
const SEATED_DOORS = new Map<string, HostDoor>();

/** Seat (or replace) the host door one address answers through; the bin seats the status door, a test its own. */
export function seatHostDoor(address: string, door: HostDoor): void {
  SEATED_DOORS.set(address, door);
}

/** The pool commit's address: the host door that commits what the house agrees with, never a push. */
import { POOL_COMMITS } from "../host-door-addresses.js";
export { POOL_COMMITS };

/**
 * `lar:///face.pool.commits` AS A HOST DOOR: the address runs `lares surface commit` with the bound params as `name=value`
 * (`face=` by index or pet name, `message=`, `realm=`), so the address form and the sub-verb answer alike. The bin seats it
 * over its own dispatcher.
 */
export function surfaceCommitHostDoor(dispatch: (argv: readonly string[]) => Promise<number>): HostDoor {
  return {
    dry: false,
    run: async (args, params) => {
      const words = Object.entries(params).filter(([key, value]) => key !== "mu" && key !== "recipe" && value !== undefined && value !== null && value !== false).map(([key, value]) => `${key}=${String(value)}`);
      return await dispatch(["surface", "commit", ...words, ...(args.flags["json"] === true ? ["json=true"] : [])]);
    },
  };
}

/**
 * THE HOST DOOR FOR AN ADDRESS, or null where the terminal runs none: each residency act through `cmdAct`, the draft pull
 * through `cmdDraft` (its `uri` the tiddler pulled), and any door the bin seated (`seatHostDoor`: the status door).
 */
export function actHostDoor(address: string): HostDoor | null {
  const seated = SEATED_DOORS.get(address);
  if (seated !== undefined) return seated;
  const verb = RESIDENCY_ACTS[address];
  if (verb !== undefined) return { dry: DRY_WALKS.has(verb), run: async (args, params, carry) => await cmdAct(actArgsOf(args, verb, params, carry)) };
  if (address === DRAFT_PULL) {
    return {
      dry: false,
      run: async (args, params, carry) => {
        const { uri, ...rest } = params;
        const parsed = actArgsOf(args, null, rest, carry);
        return await cmdDraft({ ...parsed, positional: typeof uri === "string" ? [uri] : [] });
      },
    };
  }
  return null;
}

/** A refusal that names no usage of its own ends with the residency acts' call shape: each rides by its address. */
function printUsage(): void {
  console.error("usage: lares <address> name=value…  (lares help <address> reads one)");
  for (const address of Object.keys(RESIDENCY_ACTS)) console.error(`  lares ${address}`);
}

/**
 * REPACK — the collect-the-residency EXPORT, seated with the rail.
 *
 * A multi-tiddler bundle (a `.json` array of tiddlers, or a `.multids`) rides as a PACK — one file,
 * many tiddlers — whose membership rides ASIDE in the bag's `$:/config/OriginalTiddlerPaths` (never on
 * the tiddlers). REPACK asks the island to collect the pack's members from that aside map and re-render
 * the bundle via TW5's OWN serializer, then writes the bytes back to disk — the deliberate round-trip a
 * foreign bundle takes before the operator opens an upstream TW5 PR (the `.mem` path auto-recomposes; a
 * foreign pack re-renders only on this verb).
 *
 * The island registers it as a QUERY verb (read cap, no residency mutation, no effect record), so it
 * rides beside `ACTION_VERBS` here rather than inside them: the rail's confirm prompt and content-
 * addressed request id guard a MUTATION, and a read that re-renders bytes the operator already holds
 * owes neither.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/pack-model
 */
async function actRepack(args: ParsedArgs): Promise<number> {
  const source  = args.options["source"];
  const fromBag = args.options["from"];
  if (!source || !fromBag) { printUsage(); return 2; }
  // REPACK WRITES THE BUNDLE: it walks no dry path, so a preview asked of it refuses before anything reads or writes.
  if (args.flags["dry-run"] === true) {
    emit(args, { ok: false, error: { code: "mu-cell-empty", message: "lar:///carriage.bundle.repacks walks no dry path; the plain call writes the bundle" }, human: () => console.error("lares lar:///carriage.bundle.repacks: walks no dry path; the plain call writes the bundle") });
    return exitFor("usage");
  }
  const out = args.options["out"] ?? source;

  const root = larRoot();
  // Derive the pack path (mirror-relative, WITH extension) exactly as the island recorded it in the
  // aside provenance: the `lar:` URI's path + the file's extension.
  const sited = fileToUriForSource(root, source, { bags: larBagsDir(), wikis: larWikisDir(), ...projectionsDirs() })(root, source);
  const uri = typeof sited === "string" ? sited : null;
  if (!uri || !uri.startsWith("lar:///")) {
    emit(args, { ok: false, error: { code: "usage", message: `no address derivation for "${source}" (outside bags//wikis/, or rootless)` }, human: () => console.error(`${said("REPACK")}: no address derivation for "${source}"`) });
    return exitFor("usage");
  }
  const packPath = uri.slice("lar:///".length) + extname(source);

  let did: string;
  try { did = await vesselDid(); } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit(args, { ok: false, error: { code: "not-found", message: msg }, human: () => console.error(`${said("REPACK")}: ${msg}`) });
    return exitFor("not-found");
  }

  const repackArgs = { bag: fromBag, "pack-path": packPath };

  // REPACK READS — it registers as a QUERY verb (no residency mutation, no effect record), so it
  // carries NO effectKey (H7). An effect-dedup key names a MUTATION this attempt would produce; a
  // read produces none, and a re-render from the same aside provenance is always safe to repeat —
  // there is no "ran twice" to guard against. Only `requestId` rides, a fresh nonce every attempt.
  const repackRequestId  = newRequestId();
  const submitName = args.flags["in-wiki"] ? "wiki-act" : "REPACK";
  const submitArgs = args.flags["in-wiki"] ? { verb: "REPACK", args: repackArgs } : repackArgs;
  let result;
  try {
    result = await runVerb(submitName, submitArgs, did, { requestId: repackRequestId });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // THE SAME TWO FAULTS, TOLD APART. REPACK rides the default budget rather than a derived one, so its
    // outcome-unknown hint names the gesture instead of an arithmetic — but the split holds: a caller
    // told to stand a daemon that already stands loses the trail to the real fault either way.
    if (err instanceof LocalWaitExpired) {
      // THE SAME READ, NEVER A SECOND DISPATCH (H1) — `queryReceipt` rides a dedicated `{op:"receipt"}`
      // line the vessel answers from its answer ring, its verdict rows and its ask book; it cannot re-run the act.
      let receipt: ReceiptAnswer | undefined;
      try { receipt = await queryReceipt(repackRequestId); }
      catch { /* still unknown */ }
      const readBack = receipt ? receiptToResult(receipt) : undefined;
      if (readBack) {
        result = readBack;
      } else {
        if (receipt?.state === "abandoned") {
          const hint = refusalHint("request-abandoned", undefined)!;
          emit(args, { ok: false, requestId: repackRequestId, error: { code: "request-abandoned", message: msg, hint }, human: () => { console.error(`${said("REPACK")}: request abandoned. Read it back: \`lares vessel request ${repackRequestId}\`.`); console.error(`  ${hint}`); } });
          return exitFor("request-abandoned");
        }
        const hint = `this process stopped waiting after the daemon answered; a short read found no receipt yet for THIS attempt's own request id (${repackRequestId}) — check it with \`lares vessel request ${repackRequestId}\`. REPACK reads and carries no effect key — re-running it is always safe, since there is nothing it could re-land twice.`;
        emit(args, { ok: false, requestId: repackRequestId, error: { code: "outcome-unknown", message: msg, hint }, human: () => { console.error(`${said("REPACK")}: outcome unknown. Read it back: \`lares vessel request ${repackRequestId}\`.`); console.error(`  ${hint}`); } });
        return exitFor("outcome-unknown");
      }
    } else {
      // M3′: told apart by the error's own TYPE — a genuinely absent daemon is the ONE fault this
      // standing hint cures; anything else (a transport-level verb-error) keeps its own words.
      const f = verbFailure(err);
      emit(args, { ok: false, error: { code: f.code, message: f.message, ...(f.hint !== undefined ? { hint: f.hint } : {}) }, human: () => { console.error(`${said("REPACK")}: ${f.message}`); if (f.hint !== undefined) console.error(`  ${f.hint}`); } });
      return exitFor(f.code);
    }
  }
  if (result.status === "error") {
    const msg = result.errorMessage ?? "unknown";
    const code = result.refusal?.reason !== undefined
      ? refusalCode(result.refusal.reason)
      : /^cap-denied/.test(msg) ? "cap-denied" : "verb-error";
    const hint = refusalHint(code, undefined);
    emit(args, {
      ok: false, requestId: result.requestId ?? repackRequestId, error: { code, message: msg, ...(hint !== undefined ? { hint } : {}) },
      human: () => { console.error(`REPACK failed: ${msg}`); if (hint !== undefined) console.error(`  ${hint}`); },
    });
    return exitFor(code);
  }

  const summary = summaryOutput(result) ?? {};
  const text    = typeof summary["text"] === "string" ? (summary["text"] as string) : "";
  const count   = summary["count"] ?? 0;
  const missing = summary["missing"];
  writeFileSync(out, text, "utf-8");
  emit(args, {
    ok: true, requestId: result.requestId,
    data: { verb: "REPACK", pack: packPath, out, count, ...(missing ? { missing } : {}) },
    human: () => {
      console.log(`REPACK ✓ ${count} member(s) → ${out}`);
      if (Array.isArray(missing) && missing.length > 0) console.error(`  ⚠ ${missing.length} member(s) missing (tombstoned): ${(missing as string[]).join(", ")}`);
    },
  });
  return 0;
}

/**
 * What a caller inside this CLI states beside the parsed arguments, with no typed surface of its own:
 *   · `houseCanon` — the caller (the seed) read this CREATE's bag off the canon source as house canon. The verb carries it as
 *     `house-canon: true`, and an island that never seated the bag refuses `house-canon-unseated` and mints no catalog row.
 */
export interface ActClaims { readonly houseCanon?: boolean }

export async function cmdAct(args: ParsedArgs, claims: ActClaims = {}): Promise<number> {
  const verbRaw = args.positional[0];
  if (!verbRaw) { printUsage(); return 2; }
  if (verbRaw === "REPACK") return await actRepack(args);
  if (!isActionVerb(verbRaw)) {
    console.error(`lares: "${verbRaw}" names no residency act`);
    printUsage();
    return 2;
  }
  if (verbRaw === "INGEST") {
    console.error("lares: INGEST carries hashes no residency act carries — use `lares ingest source=<dir> to=<bag>`");
    return 2;
  }
  const verb = verbRaw;

  // Build the kebab-case args bag per residency-actions encoding.
  const actionArgs: Record<string, unknown> = {};
  let carrierCount = 0;
  // `changeId` is EVERY verb's own CHANGE nonce (H7/M10) — the identity of the logical change an
  // operator intends, told apart from `requestId` (a fresh dispatch attempt) below. ADD/COPY/MOVE
  // and LOAD already ride it on the wire as part of `actionArgs` (it names which Work moves where);
  // CLEAR/DROP/CREATE have no such content to distinguish one change from the next, so `change-id=`
  // rides CLI-side only, folded into the effect key's own nonce — it never reaches the wire args
  // (no mesh change). `nonce` is that fold: `""` for a verb whose wire args already carry the
  // change's identity (a re-send of identical args IS a re-send of the identical change, so the
  // content-addressed effectKey needs no extra salt); `changeId` itself for a verb whose wire args
  // carry none, so two DISTINCT changes to the same bag (two separate CLEARs) must not collapse onto
  // one effectKey merely because `{bag:...}` reads the same both times.
  let changeId: string;
  let nonce = "";
  if (isTransferVerb(verb)) {
    const title    = args.options["title"];
    const fromBag  = args.options["from"];
    const toBag    = args.options["to"];
    changeId = args.options["change-id"] ?? newChangeId();
    // A MOVE naming from= and to= and no title= promotes the WHOLE source layer (every live title) in one act.
    const layerMove = verb === "MOVE" && !title && !!fromBag && !!toBag;
    if (!layerMove && (!title || !fromBag || (verb !== "MOVE" && !toBag))) {
      console.error(verb === "MOVE" ? "lares lar:///carriage.bag.moves: title=, from= and to= (or from= and to= alone to move the whole layer) required" : `${said(verb)}: title=, from= and to= all required`);
      return 2;
    }
    const shadow = args.flags["shadow"] === true || ["true", "yes"].includes((args.options["shadow"] ?? "").toLowerCase());
    if (layerMove && shadow) {
      console.error("lares lar:///carriage.bag.moves: shadow=true names one tombstoned title; a layer move names none");
      return 2;
    }
    if (verb !== "MOVE" && shadow) {
      console.error(`${said(verb)}: shadow=true rides a MOVE of a tombstone alone (lar:///carriage.bag.moves)`);
      return 2;
    }
    if (verb === "MOVE" && !toBag && title) {
      try {
        const did = await vesselDid();
        const where = await runVerb("where", { tiddler: title }, did);
        const holders = ((summaryOutput(where)?.["bags"] ?? []) as string[]);
        if (holders.includes(fromBag)) {
          console.error("lares lar:///carriage.bag.moves: title=, from= and to= all required");
          return 2;
        }
        const candidates = holders.filter((candidate) => candidate !== fromBag);
        emit({ ...args, flags: { ...args.flags, json: args.flags["json"] === true } }, { ok: true, data: { holders: candidates }, human: () => {
          console.log("bags holding the title:");
          for (const bag of candidates) console.log(bag);
          console.log("name the bag where the delete takes place with to=<bag>");
        } });
      } catch (err) {
        console.error(`${said("MOVE")}: could not read the bags holding ${title}: ${err instanceof Error ? err.message : String(err)}`);
        return 4;
      }
      return 0;
    }
    if (title) actionArgs["title"] = title;
    actionArgs["from-bag"]   = fromBag;
    actionArgs["to-bag"]     = toBag;
    actionArgs["change-id"]  = changeId;
    if (verb === "MOVE" && shadow) actionArgs["shadow"] = true;
  } else if (isBagVerb(verb)) {
    const bag = args.options["bag"];
    if (!bag) {
      console.error(`${said(verb)}: bag= required`);
      return 2;
    }
    changeId = args.options["change-id"] ?? newChangeId();
    nonce = changeId;
    actionArgs["bag"] = bag;
  } else if (verb === "CREATE") {
    const bag = args.options["bag"];
    if (!bag) {
      console.error(`lares lar:///carriage.bag.creates: bag= required`);
      return 2;
    }
    // `plane=<catalog|oracle>` names the target oracle plane: catalog = the private user/household
    // plane (default), oracle = the system/temple plane. The three-plane model's public plane
    // (crossroads) is not yet a live `act` target; it joins this set when the public plane wires in.
    // An unrecognized value errors rather than silently coercing to catalog (a typo would mis-place the bag).
    const planeOpt = args.options["plane"];
    if (planeOpt !== undefined && planeOpt !== "catalog" && planeOpt !== "oracle") {
      console.error(`lares lar:///carriage.bag.creates: plane= takes "catalog" or "oracle" (got "${planeOpt}")`);
      return 2;
    }
    const plane = planeOpt === "oracle" ? "oracle" : "catalog";
    changeId = args.options["change-id"] ?? newChangeId();
    nonce = changeId;
    actionArgs["bag"]   = bag;
    actionArgs["plane"] = plane;
    // THE SEED'S CLAIM (`ActClaims.houseCanon`): the seed read this bag's holding off the canon source as house canon. An island
    // that never seated the bag refuses `house-canon-unseated` and mints no catalog row for canon.
    if (claims.houseCanon === true) actionArgs["house-canon"] = true;
  } else {
    // verb === "LOAD"
    const sourceUri = args.options["source-uri"];
    const toBag     = args.options["to"];
    changeId = args.options["change-id"] ?? newChangeId();
    if (!sourceUri || !toBag) {
      console.error(`lares lar:///carriage.bag.loads: source-uri= and to= required`);
      return 2;
    }
    actionArgs["source-uri"] = sourceUri;
    actionArgs["to-bag"]     = toBag;
    actionArgs["change-id"]  = changeId;

    // The disk grant lives HERE — the operator gesture reads the carriers and
    // sends content WITH the verb (islands hold no fetch capability). A local
    // carrier file, or a directory of them, packs into args.carriers.
    try {
      const st = statSync(sourceUri);
      const isDir = st.isDirectory();
      const paths = (isDir
        ? (readdirSync(sourceUri, { recursive: true }) as string[])
            .map((f) => join(sourceUri, f))
            .filter((f) => { try { return statSync(f).isFile(); } catch { return false; } })
        : [sourceUri])
        // A `.meta` sidecar rides WITH its content file, never as a carrier of its own.
        .filter((f) => !f.endsWith(".meta"))
        // The catalog owns only a declaration naming this source bag; authored meta.mem files still travel.
        .filter((f) => {
          if (!isDir || f !== join(sourceUri, BAG_MANIFEST_FILE)) return true;
          try { return metaTableFromBody(readFileSync(f, "utf8"))["title"] !== bagManifestUri(basename(resolve(sourceUri))); }
          catch { return true; }
        });
      // The feed lands BOTH memetic-wikitext memes AND every other legal TW5
      // filetype: each carrier rides its text + a `lar:` title + its extension, and
      // the island routes by content (an SOH heading → the memetic shore; else
      // TW5's own deserializer registry, keyed by extension). Only an empty /
      // whitespace-only file is skipped — it holds no carrier and would reject the
      // whole batch (the validator forbids an empty-text carrier). A binary
      // filetype (image/PDF) rides base64 to the CAS stager, which decodes it and
      // stages the raw bytes as a POINTER; a text filetype rides utf8.
      const carriers = paths
        .map((f) => { const r = readCarrierText(f); return { f, text: r.text, binary: r.binary }; })
        .filter(({ f, text }) => {
          if (text.trim().length === 0) {
            console.error(`${said("LOAD")}: skipping empty file "${f}" — no content to land`);
            return false;
          }
          return true;
        })
        .map(({ f, text, binary }) => {
          // Pair a `.meta` sidecar so a content filetype keeps its fields at the shore.
          let meta: string | undefined;
          try { if (existsSync(f + ".meta")) meta = readFileSync(f + ".meta", "utf8"); } catch { /* none */ }
          // THE BLOB LAW (cas-stage.ts): a pointer-kind `type` (the `.meta` declaration first, else
          // TW5's registry by extension) or the `_lar_cas` flag stages the body to the corpus CAS and
          // rides a skinny `textCid`, landing island-side as a POINTER (body stays in CAS); a utf8 body
          // under the wall rides INLINE.
          const ext = extname(f);
          const flagged = carrierCasFlagged(text, meta);
          const type = declaredType(meta);
          const staged = stageBodyToCas(text, { ext, flagged, binary, ...(type ? { type } : {}) });
          return {
            size: staged.size, title: addressTitleForLoad(sourceUri, f, toBag), ext,
            ...(staged.staged ? { textCid: staged.cid } : { text }),
            ...(staged.skinny ? { skinny: true } : {}),
            ...(meta !== undefined ? { meta } : {}),
          };
        });
      if (carriers.length > 0) {
        actionArgs["carriers"] = carriers;
        carrierCount = carriers.length;
      }
    } catch {
      // Honesty at the gesture: a non-resolving local path probably means a
      // typo — the island will refuse a carrier-less LOAD loudly either way.
      console.error(`${said("LOAD")}: "${sourceUri}" does not resolve locally — sending provenance-only LOAD (no carriers)`);
    }
  }

  // dry-run=true / preview: capture the projected effect, commit nothing. Rides the
  // raw args; the island reactor reads it and runs the verb through a capturing access.
  if (args.flags["dry-run"]) actionArgs["dry-run"] = true;

  // ── Operator identity ─────────────────────────────────────────────────

  let did: string;
  try {
    did = await vesselDid();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit(args, { ok: false, error: { code: "not-found", message: msg }, human: () => console.error(`${said(verb)}: ${msg}`) });
    return exitFor("not-found");
  }

  // ── Confirm (HUMAN/TTY path only; agents carry yes=true) ─────────────────
  // An agent (JSON / off-TTY) cannot answer y/N — it MUST carry intent via yes=true;
  // refusing the prompt keeps the surface non-interactive for unattended actors.
  if (!args.flags["yes"] && !args.flags["dry-run"]) {
    if (wantsJson(args)) {
      emit(args, {
        ok: false, error: { code: "usage", message: "confirmation required", hint: "name yes=true for a call off a terminal (an agent's call)" },
        human: () => { /* unreachable on the JSON path */ },
      });
      return exitFor("usage");
    }
    console.log("");
    console.log(`  ${verb}`);
    for (const [k, v] of Object.entries(actionArgs)) {
      console.log(`    ${k.padEnd(12)} ${v}`);
    }
    console.log("");
    const rl = createInterface({ input: stdin, output: stdout });
    const answer = await rl.question("Proceed? [y/N] ");
    rl.close();
    if (!/^y(es)?$/i.test(answer.trim())) {
      console.log("aborted");
      return 1;
    }
  }

  // ── Submit (UDS fast path, WS fallback — the lares↔lararium binding) ───
  // V1 — content-address this idempotent residency change (empty nonce). The
  // subject names the bag the change lands in; re-issuing the SAME logical change
  // (same change-id + verb + target) collapses to one requestId, and the
  // dispatcher's outcome-keyed dedup then gives exactly-once EFFECT. A fresh
  // change-id (the change-id= default) means a genuinely distinct change → runs.
  const subject   = String(actionArgs["to-bag"] ?? actionArgs["bag"] ?? "");
  // An explicit in-wiki=true ask uses the active wiki. A slot act without that ask
  // reaches the named wiki; other acts use the daemon's reach.
  // The daemon wiki stands on the daemon's own reach, never a wiki island, so its slots route nowhere.
  const slot = (bag: string): boolean => /^lar:\/\/\/ha\.ka\.ba\/wikis\/[^/]+\/(?:temp|draft|personal|working)$/.test(bag) && wikiSlugOfBag(bag) !== "daemon";
  const wikiVerb = verb === "LOAD" || verb === "MOVE" || verb === "COPY" || verb === "ADD";
  const destinationWiki = wikiVerb && slot(subject) ? wikiSlugOfBag(subject) : null;
  const source = actionArgs["from-bag"];
  const sourceWiki = verb === "MOVE" && typeof source === "string" && slot(source)
    ? wikiSlugOfBag(source) : null;
  const explicitInWiki = args.flags["in-wiki"] === true;
  const wiki = explicitInWiki ? null : sourceWiki ?? destinationWiki;
  const inWiki = explicitInWiki || wiki !== null;
  const submitName = inWiki ? "wiki-act" : verb;
  const submitArgs = inWiki ? { verb, args: actionArgs, ...(wiki ? { wiki } : {}) } : actionArgs;
  // THE EFFECT NAMES WHAT RUNNING THIS WOULD DO, content-addressed — always computed, every verb.
  // EVERY action verb now SPLITS its id from it (E1 commit 4′, generalizing H4's LOAD-only fix,
  // D1 P2.5 iter 4 commit 4): `requestId` mints a FRESH nonce per attempt, so a retry after an
  // abandoned/unknown outcome actually dispatches again rather than reusing an id this
  // vessel may have already settled forever (the livelock H4 first named for LOAD applies equally
  // to a reused `change-id=` on ADD/COPY/MOVE, or a reused `bag=` on CLEAR/DROP/CREATE — any
  // content-addressed id, reused across an identical retry a frozen vessel invites, could never
  // again win "run" once this vessel had recorded it abandoned). `effectKey` still rides every
  // attempt, so the daemon's own effect index answers a repeat attempt that DID land with the
  // prior `done` outcome, never running the verb twice.
  const effectKey = await taskContentId({ subject, command: submitName, args: submitArgs, nonce });
  const requestId = newRequestId();
  // The ACK budget scales with the gesture: a directory-batch LOAD chews one
  // island frame per carrier, so a flat budget times out the ACK while the verb
  // itself succeeds.
  const timeoutMs = Math.max(10_000, 10_000 + carrierCount * 400);
  // ONE SHORT READ-BACK, BY THE SAME REQUEST ID, THROUGH `queryReceipt` — A READ, NEVER A SECOND
  // DISPATCH (H1). A re-submit through `runVerb` cannot stand in for it: the dispatcher's outcome dedup
  // holds nothing for an id this vessel dropped as ABANDONED (the caller gave up before the vessel ever
  // committed), so a re-submitting "read-back" runs the act a second time under the SAME id. `queryReceipt` rides a dedicated
  // `{op:"receipt"}` line the vessel answers from its own ledger + durable outcome doc alone — it
  // cannot dispatch anything, by construction.
  const READBACK_MS = 2_000;
  let result;
  try {
    result = await runVerb(submitName, submitArgs, did, { requestId, effectKey, timeoutMs });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // A LOCAL WAIT ENDING IS NOT A VERDICT ON THE ACT, AND NEVER AN ABSENT DAEMON. The socket connected and
    // the daemon took the verb; this process merely stopped waiting to hear back. Naming that
    // `daemon-unreachable` sends an operator to start something already running, and `verb-timeout` tells an
    // agent the act failed when it may have committed. So this reports "outcome unknown" and tries ONE short
    // read-back by the same request id before giving up on knowing at all.
    if (err instanceof LocalWaitExpired) {
      let receipt: ReceiptAnswer | undefined;
      try { receipt = await queryReceipt(requestId, { patienceMs: READBACK_MS }); }
      catch { /* still unknown — the read itself may fail too (daemon gone between writes) */ }
      const readBack = receipt ? receiptToResult(receipt) : undefined;
      if (readBack) {
        result = readBack; // a receipt landed meanwhile — fall through to the ordinary result handling below
      } else if (receipt?.state === "abandoned") {
        // M3′: its own code, never `outcome-unknown` — this vessel has already settled the
        // question "did it run"; the answer is no, and it never will under this id. The hint text
        // lives in `refusalHint` (K2, P2.5 iteration 7) — the SAME helper the synchronous refusal
        // branch below calls for the identical code, so a caller reads one cure regardless of
        // which door (read-back here, or a live refusal) answered it.
        const hint = refusalHint("request-abandoned", changeId)!;
        emit(args, {
          ok: false, requestId, error: { code: "request-abandoned", message: msg, hint },
          human: () => { console.error(`${said(verb)}: request abandoned. Read it back: \`lares vessel request ${requestId}\`.`); console.error(`  ${hint}`); },
          data: { changeId },
        });
        return exitFor("request-abandoned");
      } else {
        // THE HINT MUST NEVER PROMISE WHAT THE SPLIT ID DOES NOT DO (H4, E1),
        // AND MUST NEVER CALL A FLAGLESS RE-RUN "SAFE" (M10) — a re-run that omits `change-id=`
        // mints a NEW change, which is exactly the double-run this hint exists to prevent. requestId
        // is a FRESH nonce every verb's own attempt alone owns — re-running never reads IT back
        // (a fresh attempt mints its own) — so the hint names the EXACT gesture that keeps this a
        // retry rather than a new change: reuse `change-id=`.
        const hint = `this process stopped waiting after ${timeoutMs}ms (budgeted for ${carrierCount} carrier(s)${verb === "LOAD" ? " — a LOAD budgets 10s + 400ms per carrier" : ""}) and a ${READBACK_MS}ms read found no receipt yet for THIS attempt's own request id (${requestId}) — check it with \`lares vessel request ${requestId}\`. Re-run with \`change-id=${changeId}\`: if this attempt landed, the effect index answers it without running twice; a re-run WITHOUT it is a NEW change. The outcome, once written, lives at ${OUTCOME_URI_PREFIX}${requestId}.`;
        emit(args, {
          ok: false, requestId, error: { code: "outcome-unknown", message: msg, hint },
          human: () => { console.error(`${said(verb)}: outcome unknown. Read it back: \`lares vessel request ${requestId}\`.`); console.error(`  ${hint}`); },
          data: { changeId },
        });
        return exitFor("outcome-unknown");
      }
    } else {
      // M3′: told apart by the error's own TYPE — "nothing answered" is the one fault the standing
      // hint actually cures; anything else keeps its own words rather than borrowing that advice.
      const f = verbFailure(err);
      emit(args, {
        ok: false, error: { code: f.code, message: f.message, ...(f.hint !== undefined ? { hint: f.hint } : {}) },
        human: () => { console.error(`${said(verb)}: ${f.message}`); if (f.hint !== undefined) console.error(`  ${f.hint}`); },
        data: { changeId },
      });
      return exitFor(f.code);
    }
  }
  if (result.status === "error") {
    const msg = result.errorMessage ?? "unknown";
    // A LIVE DISPATCH's own channel refusal (D1, M3″) names its own reason — told apart by that
    // NAME, never by sniffing `msg` the way a cap/conflict denial still is below. This answers the
    // SAME-line refusal the catch above's read-back branches answer for a LOST connection's
    // after-the-fact receipt; here the socket never dropped, so the refusal rides back synchronously.
    const code = result.refusal?.reason !== undefined
      ? refusalCode(result.refusal.reason)
      // The island names a cap/ward denial as `cap-denied: …`; give it its own
      // class (exit 5) so an agent can tell "I lack authority" from a plain
      // verb failure. Everything else stays a verb-error (exit 4).
      : /^cap-denied/.test(msg) ? "cap-denied" : /conflict/i.test(msg) ? "conflict" : "verb-error";
    // K2, P2.5 iteration 7: this LIVE refusal carries the SAME cure the read-back branches above
    // carry for the identical code (`refusalHint`, shared) — a caller must never read a hint on the
    // lost-connection door and silence on this one for the identical refusal reason.
    const hint = refusalHint(code, changeId);
    emit(args, {
      ok: false, requestId: result.requestId, error: { code, message: msg, ...(hint !== undefined ? { hint } : {}) },
      human: () => { console.error(`${verb} failed: ${msg}`); if (hint !== undefined) console.error(`  ${hint}`); },
      data: { changeId },
    });
    return exitFor(code);
  }

  const summary = summaryOutput(result) ?? {};
  const auditUri = `${OUTCOME_URI_PREFIX}${result.requestId}`;
  // H7: `effectOf` surfaces when the daemon's own effect index answered THIS attempt with a PRIOR
  // attempt's landed outcome, rather than running the verb again — the CLI's own telling of "that
  // already landed" distinct from "I just landed it".
  const effectOf = result.effectOf;
  const data = { verb, ...summary, audit: auditUri, changeId, ...(effectOf !== undefined ? { effectOf } : {}) };
  emit(args, {
    ok: true,
    requestId: result.requestId,
    data,
    human: () => {
      if (summary["dryRun"]) {
        const wl = Array.isArray(summary["wouldLand"]) ? summary["wouldLand"].length : 0;
        const wt = Array.isArray(summary["wouldTombstone"]) ? summary["wouldTombstone"].length : 0;
        console.log(`${verb} mu=pentacle: would land ${wl}, tombstone ${wt} — NOTHING committed (req ${result.requestId.slice(0, 8)})`);
      } else if (effectOf !== undefined) {
        console.log(`${verb} ✓ already landed by request ${effectOf} — not re-run (req ${result.requestId.slice(0, 8)})`);
      } else {
        console.log(`${verb} ✓ applied locally (req ${result.requestId.slice(0, 8)})`);
      }
      for (const [k, v] of Object.entries(summary)) {
        console.log(`  ${k.padEnd(12)} ${typeof v === "string" ? v : JSON.stringify(v)}`);
      }
      console.log(`  audit:       ${auditUri}`);
    },
  });
  return 0;
}
