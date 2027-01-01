/**
 * `lares wiki <verb> [args...]` — operator surface for whole-wiki operations.
 *
 * lar:///engine.residency.resolves draws a title’s layers in the wiki.
 *
 * Subcommand-style dispatcher. Mirrors `lares bag` shape; operates at the
 * recipe / wiki granularity rather than individual bags. End-user UI may
 * still call these "wikis" while the architectural noun stays "wiki"
 * (Kowloon wiki=Group mapping).
 *
 * Verbs (full E-arc surface ships; the residency acts ride `lares lar:///carriage.*`):
 *   list                       — enumerate the standing wikis
 *   init / open / sync       — lifecycle: mint, set-active, ingest memes
 *   retire                   — the owner face's unmint of a shell it minted by mistake (canon untouched)
 *   leave                    — a guest's own act: a wiki another face shared leaves this face's list, or comes back
 *   hold / release           — the worn face's hold list over the vessel's hold budget (a held wiki stands exempt from cooling)
 *   add-bag / remove-bag     — recipe composition (hot-reload via composite.addLayer)
 *   epoch / rotate-recipe    — bound history (snapshot-restart, Nix-generations)
 *   render / status          — THE TIDDLER DOOR's engine verbs (wiki-surface-scout, lane 1): wikify a title or a span,
 *                              and read each layer's writeability for the session's face, each in the wiki's own engine
 *                              (the worn face's daemon wiki, or the wiki `title=lar://<wiki>/…` names); `lares get · put · delete · rename` holds
 *                              the record verbs and a filter's pages (`lares get filter=<filter>`)
 */

import { refuseStandingWiki } from "@lararium/mesh/kahu-canon-reach";
import { vesselDid } from "../env.js";
import { emit } from "../render.js";
import { summaryOutput, type SubmitResult, type SubmitOptions } from "../verb-result.js";
import { runVerb, runVerbAsFace, verbFailure } from "../verb-call.js";
import { cmdShare } from "./share-cmd.js";
import { LIVE_REALM_DOORS, setAsideWikiFolder, type RealmDoors } from "./realm-doors.js";
import { sealedAct } from "../sealed-act-door.js";
import { liveFaces } from "../vessel-faces.js";
import { engineContainerArgs } from "../container-target.js";
import { guardDoor, refusedDoor, runDoor, wordOf } from "./door-call.js";
import { helpLines } from "../command-help.js";
import { cmdWikiRender } from "./wiki-render.js";
import type { ParsedArgs } from "../parse-args.js";
import type { WIKI_VERBS } from "../door-verbs.js";

type WikiSubcommand = (args: ParsedArgs) => Promise<number>;

// The whole wiki surface runs over the lares↔lararium binding: one line over the
// daemon's sock. `call` surfaces a transport failure as an error-result so each
// handler's `r.status === "error"` path reports it.
async function call(
  name: string,
  args: Record<string, unknown>,
  did:  string,
  opts: SubmitOptions = {},
): Promise<SubmitResult> {
  try {
    return await runVerb(name, args, did, opts);
  } catch (err) {
    // M3′: this folded EVERY thrown fault — including a LOCAL WAIT ENDING with a real request id —
    // into a bare `{status:"error", requestId:""}`, so a caller could never tell "the daemon took it
    // and I stopped waiting" from "nothing ran" and lost the request id to read back. `verbFailure`
    // tells the fault apart by its own TYPE; the request id (when one exists) rides through.
    const f = verbFailure(err);
    return { status: "error", requestId: f.requestId ?? "", errorMessage: f.message };
  }
}

/** The hold a mint takes: held within the budget, or a named refusal that drops no hold. */
async function holdTheMint(slug: string, did: string): Promise<{ held: boolean; note: string }> {
  const active = await call("wiki-active", {}, did);
  const live = (active.status === "error" ? null : summaryOutput(active)) as { held?: unknown; holdBudget?: unknown } | null;
  const holds = Array.isArray(live?.held) ? live.held.map(String) : [];
  const budget = typeof live?.holdBudget === "number" ? live.holdBudget : null;
  if (budget !== null && holds.length >= budget && !holds.includes(slug)) {
    return { held: false, note: `not held: the hold budget stands full (${holds.length}/${budget}: ${holds.join(", ")}); \`lares wiki release <slug>\` frees one, then \`lares wiki hold ${slug}\` holds this wiki` };
  }
  const r = await call("wiki-hold", { slug }, did);
  const out = (r.status === "error" ? null : summaryOutput(r)) as { held?: unknown; cause?: unknown; detail?: unknown } | null;
  const held = out?.held === true;
  const why = typeof out?.cause === "string" ? `${out.cause}: ${String(out.detail ?? "")}` : r.errorMessage ?? "the wiki would not activate";
  return { held, note: held ? `held (your hold list)` : `not held: ${why}; \`lares wiki hold ${slug}\` retries` };
}

/**
 * WHAT AN INIT OVER A PARTIAL STOOD, in plain words (`status: completed`): the canon entry it reused (the floor's, or the face's
 * own), the recipe entry it wrote. Null where it stood nothing of these.
 */
export function initCompletedLine(result: Record<string, unknown>): string | null {
  if (result["status"] !== "completed") return null;
  const parts: string[] = [];
  if (result["canonReused"] === "floor") parts.push("canon reused from the floor");
  else if (result["canonReused"] === "own") parts.push("canon reused from this face's catalog");
  if (result["recipeWritten"] === true) parts.push("recipe entry written");
  return parts.length > 0 ? parts.join("; ") : null;
}

const INIT_USAGE = "usage: lares wiki init <slug> realm=<a realm you have> | new-realm=<a word>";

export async function cmdWikiInit(args: ParsedArgs): Promise<number> {
  const slug = args.positional[0];
  if (!slug) {
    console.error(INIT_USAGE);
    return 2;
  }
  try { refuseStandingWiki(slug, "wiki init"); }
  catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    emit(args, { ok: false, error: { code: "wiki-word-kept", message }, human: () => console.error(`init refused: ${message}`) });
    return 1;
  }
  // ITS MAKER PICKS THE REALM, and nothing gets made until they do. The one act (`init-wiki`) stands the wiki there, and its folder follows.
  const [realm, fresh] = [args.options["realm"], args.options["new-realm"]];
  if ([realm, fresh].some((one) => one !== undefined && (typeof one !== "string" || one === ""))) { console.error(INIT_USAGE); return 2; }
  const did    = await vesselDid();
  if (realm === undefined && fresh === undefined) {
    const listed = await call("list-wikis", {}, did), house = (listed.status === "error" ? null : summaryOutput(listed)) as { realms?: unknown; wikis?: unknown } | null;
    const stands = (Array.isArray(house?.wikis) ? house.wikis as { slug?: unknown; called?: unknown }[] : []).some((one) => one.slug === slug || one.called === slug);
    // A vessel with no face worn keeps no book, so it has no realm to pick.
    if (!stands && Array.isArray(house?.realms)) {
      const realms = (house.realms as { word?: unknown }[]).flatMap(({ word }) => typeof word === "string" ? [word] : []).sort();
      const lines = [...realms.map((word) => `lares wiki init ${slug} realm=${word}`), `lares wiki init ${slug} new-realm=${slug}`];
      const message = `"${slug}" stands in no realm until you pick one, so nothing got made`;
      emit(args, { ok: false, error: { code: "realm-unchosen", message }, human: () => { console.error(`init waits: ${message}:`); for (const line of lines) console.error(`  ${line}`); } });
      return 2;
    }
  }
  const r = await call("init-wiki", { slug, ...(realm === undefined ? {} : { realm }), ...(fresh === undefined ? {} : { "new-realm": fresh }) }, did);
  if (r.status === "error") {
    const msg = r.errorMessage ?? "unknown";
    emit(args, { ok: false, requestId: r.requestId, error: msg, human: () => console.error(`init failed: ${msg}`) });
    return 4;
  }
  const result = summaryOutput(r) ?? {};
  // The mint holds the wiki it mints within the hold budget; past it the wiki stands cold, and a read or a put reaches its layers all the
  // same (K1). A wiki that already stood is left as it was.
  const hold = result["status"] === "minted" || result["status"] === "completed" ? await holdTheMint(slug, did) : null;
  const standsIn = Array.isArray(result["standsIn"]) ? result["standsIn"].map(String) : [];
  emit(args, {
    ok: true, requestId: r.requestId, data: { slug, ...result, ...(hold ? { held: hold.held, holdNote: hold.note } : {}) },
    human: () => {
      console.log("");
      console.log(`wiki: ${slug}`);
      console.log(`  status:    ${result["status"]}`);
      const done = initCompletedLine(result);
      if (done) console.log(`  completed: ${done}`);
      console.log(`  wiki URI:  ${result["wikiUri"]}`);
      console.log(`  canon bag: ${result["canonBag"]}`);
      console.log(`  canon doc: ${result["wikiDocUrl"]}`);
      console.log(`  recipe:    ${result["recipeUri"]}`);
      if (hold) console.log(`  hold:      ${hold.note}`);
      if (standsIn.length > 0) console.log(`  realm:     ${standsIn.join(" and ")}`);
      console.log("");
    },
  });
  return 0;
}

const RETIRE_USAGE = "usage: lares wiki retire <slug> [dry-run=true] [force=true count=<records>]";
/** The refusals `retire-wiki` (and the session door before it) names by code (`<code>: <detail>`); any other failure reads as the transport's. */
const RETIRE_REFUSAL = /^(retire-needs-hand|no-face|system-bag|wiki-face-private|no-such-wiki|not-the-owner|wiki-shared|wiki-not-empty|retire-count-missing|retire-count-moved|retire-carry-unlanded|waking-floor|content-mounted-only|face-not-open)\b/;

/** The doors `lares wiki retire` reads, injectable for a test: the worn face's ordinal and the one session call. */
export interface RetireDoors {
  wornFace(): Promise<number>;
  /** The pet name of a face, whose folder says which wiki of the word leaves; null where none reads. */
  petname(face: number): Promise<string | null>;
  call(verb: string, args: Record<string, unknown>, face: number): Promise<SubmitResult>;
}
const LIVE_RETIRE_DOORS: RetireDoors = {
  wornFace: async () => (await sealedAct<{ face: number }>("face.resolve", { worn: true })).face,
  petname: async (face) => (await liveFaces()).find((f) => f.handleIndex === face)?.petname ?? null,
  call: (verb, args, face) => runVerbAsFace(verb, args, face),
};

/**
 * `lares wiki retire <slug>` — THE OWNER FACE'S UNMINT: the shell the worn face's `wiki init` laid over a slug (its catalog
 * entries) leaves, so the slug mints again cleanly under the face that should hold it. The canon bag's document and its files stay.
 *
 * A HAND ACT: it rides a session of the worn face opened by the `cli` hand, so a seat session refuses at the
 * socket and the island refuses any ask no hand placed. `dry-run=true` reads what would leave and the record counts, writing
 * nothing; a shell holding records refuses `wiki-not-empty` unless `force=true count=<records>` names that very count.
 *
 * THE RECORD OF LEAVING STAYS: the shell's effect records (the house's residency entries) never leave with it. The vessel carries
 * them, verbatim, into one retirement record per slug in the face's daemon wiki working layer before it erases them, and the
 * answer names where they went; a carry that cannot land refuses `retire-carry-unlanded` with nothing erased.
 *
 * ONCE IT LANDS, the local half: the wiki's hold drops, the workspace mirror folder (its realm's, or the worn face's own) steps aside by rename, and
 * the slug's realm label releases the id it held. A vessel that answers `no-such-wiki` moves nothing here: the catalog alone
 * says whose shell left, and it names none.
 */
export async function cmdWikiRetire(args: ParsedArgs, realmDoors: RealmDoors = LIVE_REALM_DOORS, doors: RetireDoors = LIVE_RETIRE_DOORS): Promise<number> {
  const slug = args.positional[0];
  if (!slug) { console.error(RETIRE_USAGE); return 2; }
  const force = args.flags["force"] === true;
  const dryRun = args.flags["dry-run"] === true;
  const countText = args.options["count"];
  if (countText !== undefined && (!force || !/^\d+$/.test(countText))) { console.error(`${RETIRE_USAGE}\n  count= names the record count a force=true retire destroys`); return 2; }
  if (dryRun && force) { console.error(`${RETIRE_USAGE}\n  dry-run=true reads and writes nothing; it takes no force=true`); return 2; }
  const verbArgs: Record<string, unknown> = { slug, ...(dryRun ? { "dry-run": true } : {}), ...(force ? { force: true } : {}), ...(countText !== undefined ? { count: Number(countText) } : {}) };
  let r: SubmitResult, worn: string | null = null;
  try {
    const face = await doors.wornFace();
    worn = await doors.petname(face).catch(() => null);
    r = await doors.call("retire-wiki", verbArgs, face);
  }
  catch (err) { const f = verbFailure(err); r = { status: "error", requestId: f.requestId ?? "", errorMessage: f.message }; }

  // THE LOCAL HALF, idempotent: each step changes only what still stands.
  const localHalf = async () => {
    const released = await call("wiki-release", { slug }, await vesselDid());
    return { holdReleased: released.status !== "error", folder: worn === null ? null : setAsideWikiFolder(realmDoors, slug, worn.normalize("NFC")) };
  };

  if (r.status === "error") {
    const msg = (r.errorMessage ?? "unknown").replace(/^\[daemon\] /, "");
    const code = RETIRE_REFUSAL.exec(msg)?.[1] ?? (typeof r.refusal?.reason === "string" && RETIRE_REFUSAL.test(r.refusal.reason) ? r.refusal.reason : undefined);
    emit(args, { ok: false, requestId: r.requestId, error: code ? { code, message: msg } : msg, human: () => console.error(`retire refused: ${msg}`) });
    return code ? 1 : 4;
  }
  const result = summaryOutput(r) ?? {};
  const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
  const records = (result["records"] ?? {}) as { working?: number; personal?: number; effects?: number };
  const counted = `working ${records.working ?? 0}, personal ${records.personal ?? 0}`;
  const effects = records.effects ?? 0;
  const where = (v: unknown): { title?: string; bag?: string; records?: number; added?: number } | null => (v && typeof v === "object" ? v as never : null);
  if (dryRun) {
    emit(args, { ok: true, requestId: r.requestId, data: result, human: () => {
      console.log(`wiki: ${slug}  would retire (nothing written)`);
      console.log(`  catalog entries:${list(result["catalogEntries"]).join(", ") || "(none)"}`);
      console.log(`  authored records: ${String(result["total"] ?? 0)} (${counted})`);
      const to = where(result["carryTo"]);
      console.log(`  effect records:   ${effects}${effects > 0 ? ` (the house's own residency records; ${to ? `carried to ${to.title} in ${to.bag} before the shell goes` : "no durable home stands for their carry, so the retire would refuse"})` : ""}`);
    } });
    return 0;
  }
  const done = await localHalf();
  emit(args, {
    ok: true, requestId: r.requestId,
    data: { ...result, holdReleased: done.holdReleased, ...(done.folder ? { folderSetAside: done.folder.to } : {}) },
    human: () => {
      const kept = (result["kept"] ?? {}) as { canonBag?: string; canonDoc?: string | null };
      console.log("");
      console.log(`wiki: ${slug}  status: ${result["status"]}${result["forced"] === true ? " (forced)" : ""}`);
      console.log(`  catalog entries removed:${list(result["catalogEntries"]).length}${list(result["catalogEntries"]).map((t) => `\n    ${t}`).join("")}`);
      console.log(`  records destroyed:     ${result["forced"] === true ? counted : "none authored"}`);
      const carried = where(result["carried"]);
      if (carried) console.log(`  effect records:        ${carried.records ?? effects} carried to ${carried.title} (${carried.bag}; ${carried.added ?? 0} new), then erased with the shell`);
      const left = list(result["leftBehind"]);
      if (left.length > 0) console.log(`  left behind:           ${left.length} effect record(s) landed after the carry and stay in the shell's documents${left.map((t) => `\n    ${t}`).join("")}`);
      console.log(`  kept:                  ${kept.canonBag ?? `bags/${slug}`} (its document and files untouched)`);
      if (kept.canonDoc) console.log(`  canon doc kept:        ${kept.canonDoc} (a re-mint that finds a floor canon entry reuses it; one that finds none mints a fresh one and leaves this one orphaned)`);
      if (done.folder) console.log(`  folder set aside:      ${done.folder.to} (renamed, never deleted)`);
      console.log(`  next: wear the face that should hold it, then \`lares wiki init ${slug}\``);
      console.log("");
    },
  });
  return 0;
}

/**
 * `lares wiki switch|hold|release <slug>` — the act on its card (`lar:///engine.wiki.…`): the house runs it, the card's page draws
 * the receipt, and an act the house did not land exits 5. A hand's switch names `remount`, which forgets the wiki's mount failures first.
 */
async function wikiCard(args: ParsedArgs, word: "switch" | "hold" | "release"): Promise<number> {
  if (!args.positional[0]) {
    console.error(`usage: lares wiki ${word} <slug>`);
    return 2;
  }
  const { cmdCard } = await import("./call.js");
  return await cmdCard({ ...args, positional: [word, ...args.positional], flags: word === "switch" ? { ...args.flags, remount: true } : args.flags });
}

/** `lares wiki leave <wiki> [back=true]` · `list=true`: the act on its card (`lar:///engine.wiki.leaves`), whose page draws the answer. */
async function cmdWikiLeave(args: ParsedArgs): Promise<number> {
  if (!args.positional[0] && args.flags["list"] !== true) {
    console.error("usage: lares wiki leave <wiki> [back=true]  |  lares wiki leave list=true");
    return 2;
  }
  return await (await import("./call.js")).cmdCard({ ...args, positional: ["leave", ...args.positional] });
}

export async function cmdWikiAddBag(args: ParsedArgs): Promise<number> {
  const slug   = args.positional[0];
  const bagUrl = args.positional[1];
  if (!slug || !bagUrl) {
    console.error("usage: lares wiki add-bag <slug> <bag-uri>");
    return 2;
  }
  const did    = await vesselDid();
  const r = await call("add-bag", { slug, bagUrl }, did);
  if (r.status === "error") {
    const msg = r.errorMessage ?? "unknown";
    emit(args, { ok: false, requestId: r.requestId, error: msg, human: () => console.error(`add-bag failed: ${msg}`) });
    return 4;
  }
  const result = summaryOutput(r) ?? {};
  emit(args, {
    ok: true, requestId: r.requestId, data: { slug, ...result },
    human: () => {
      console.log("");
      console.log(`wiki ${slug}: ${result["status"]}`);
      console.log(`  bag:    ${result["bagUrl"]}`);
      if (result["stack"]) {
        console.log(`  stack:  ${(result["stack"] as string[]).join(" → ")}`);
      }
      if (result["error"]) console.log(`  error:  ${result["error"]}`);
      console.log("");
    },
  });
  return 0;
}

export async function cmdWikiRemoveBag(args: ParsedArgs): Promise<number> {
  const slug   = args.positional[0];
  const bagUrl = args.positional[1];
  if (!slug || !bagUrl) {
    console.error("usage: lares wiki remove-bag <slug> <bag-uri>");
    return 2;
  }
  const did    = await vesselDid();
  const r = await call("remove-bag", { slug, bagUrl }, did);
  if (r.status === "error") {
    console.error(`remove-bag failed: ${r.errorMessage ?? "unknown"}`);
    return 4;
  }
  const result = summaryOutput(r) ?? {};
  console.log("");
  console.log(`wiki ${slug}: ${result["status"]}`);
  console.log(`  bag:    ${result["bagUrl"]}`);
  if (result["stack"]) {
    const stack = result["stack"] as string[];
    console.log(`  stack:  ${stack.length === 0 ? "(empty)" : stack.join(" → ")}`);
  }
  console.log("");
  return 0;
}

export async function cmdWikiRotateRecipe(args: ParsedArgs): Promise<number> {
  const slug = args.positional[0];
  if (!slug) {
    console.error("usage: lares wiki rotate-recipe <slug>");
    return 2;
  }
  const did    = await vesselDid();
  const r = await call("rotate-recipe", { slug }, did);
  if (r.status === "error") {
    console.error(`rotate-recipe failed: ${r.errorMessage ?? "unknown"}`);
    return 4;
  }
  const result = summaryOutput(r) ?? {};
  console.log("");
  console.log(`wiki ${slug}: rotated to a fresh canon`);
  console.log(`  new canon doc:   ${result["newCanonDocUrl"]}`);
  console.log(`  previous canon:  ${result["previousCanonUri"]}`);
  console.log(`    ↳ doc:         ${result["previousCanonDocUrl"]}`);
  const stack = (result["stack"] ?? []) as string[];
  console.log(`  recipe stack:    ${stack.length} bag(s)`);
  for (const u of stack) console.log(`    • ${u}`);
  console.log(`  layer:           ${result["layerSwapped"] ? "swapped" : "not mounted"}`);
  if (result["note"]) console.log(`  note:            ${result["note"]}`);
  console.log("");
  return 0;
}

// ── THE TIDDLER DOOR's engine verbs: render · status ─────────────────────────────────────────

// The render's plan and handler rest in `wiki-render.ts`, light enough that a render line loads them alone (jalan).
export { wikiRenderPlan } from "./wiki-render.js";

/**
 * `lares wiki status`: the card's page, drawn in the house, its address read there bare or as `title=`. A place that draws no page
 * (faceless, or locked) reads the verb's own answer.
 */
async function cmdWikiStatus(args: ParsedArgs): Promise<number> {
  return guardDoor(args, "wiki status", async () => {
    const { askCard, printAnswer } = await import("./call.js");
    const [said, ...rest] = args.positional;
    // A page's card reads an address in this seat, so a bare word goes in as the wiki it names.
    const seated = said === undefined ? [] : [said.includes("lar:") ? said : `lar://${said}/`, ...rest];
    const page = await askCard({ ...args, positional: ["status", ...seated] });
    if (page.ok) return printAnswer(args, page);
    if (page.named !== "place-faceless" && page.named !== "vessel-locked") return refusedDoor(args, "wiki status", page).exit;
    const title = wordOf(args.options["title"]) ?? args.positional[0];
    const ran = await runDoor(args, "wiki status", title === undefined ? { verb: "wiki-survey", args: {} }
      : { verb: "wiki-status", args: { ...engineContainerArgs(args, "wiki status", "read", title), title } });
    if (!ran.ok) return ran.exit;
    emit(args, { ok: true, requestId: ran.requestId, data: ran.output, human: () => console.log(JSON.stringify(ran.output, null, 2)) });
    return 0;
  });
}

/** A verb this terminal runs itself, whose first word names a wiki: the house reads the name first (`wikiOfLine`), as it does for every card. */
const ofWiki = (name: string, verb: WikiSubcommand, second?: string): WikiSubcommand => async (args) => {
  const [said, ...rest] = args.positional;
  if (said === undefined) return await verb(args);
  const { wikiOfLine } = await import("../line-bind.js");
  const read = await wikiOfLine(["wiki", name], said, second === undefined || rest[0] === undefined ? {} : { [second]: rest[0] });
  if (read !== null && "code" in read) { console.error(`lares wiki ${name}: ${read.message}`); return 2; }
  const heard = second === undefined || rest[0] === undefined ? rest : [read?.beside[second] ?? rest[0], ...rest.slice(1)];
  return await verb({ ...args, positional: [read?.slug ?? said, ...heard] });
};

/** The wiki door's verbs, each to its handler; each verb's words ride its carrier (`lares help wiki <verb>`). */
const SUBCOMMANDS: Readonly<Record<Exclude<(typeof WIKI_VERBS)[number], "help">, WikiSubcommand>> = {
  "init":         (a) => cmdWikiInit(a),
  "retire":       ofWiki("retire", (a) => cmdWikiRetire(a)),
  "leave":        cmdWikiLeave,
  "share":        cmdShare("wiki"),
  "switch":       (a) => wikiCard(a, "switch"),
  "hold":         (a) => wikiCard(a, "hold"),
  "release":      (a) => wikiCard(a, "release"),
  "add-bag":      ofWiki("add-bag", cmdWikiAddBag, "bag-uri"),
  "remove-bag":   ofWiki("remove-bag", cmdWikiRemoveBag, "bag-uri"),
  "rotate-recipe": ofWiki("rotate-recipe", cmdWikiRotateRecipe),
  "render":       cmdWikiRender,
  "parse":        async (a) => (await import("./call.js")).cmdCard({ ...a, positional: ["parse", ...a.positional] }),
  "status":       cmdWikiStatus,
};


export async function cmdWiki(args: ParsedArgs): Promise<number> {
  const verb = args.positional[0];
  if (!verb || verb === "help") {
    for (const line of helpLines("wiki")) console.log(line);
    return verb ? 0 : 2;
  }
  const entry = (SUBCOMMANDS as Readonly<Record<string, WikiSubcommand | undefined>>)[verb];
  if (!entry) {
    console.error(`lares wiki: unknown verb "${verb}"`);
    for (const line of helpLines("wiki")) console.error(line);
    return 2;
  }
  const inner: ParsedArgs = {
    command:    "wiki",
    positional: args.positional.slice(1),
    options:    args.options,
    flags:      args.flags,
  };
  return await entry(inner);
}
