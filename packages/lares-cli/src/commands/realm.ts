/**
 * `lares realm` — rename realms and move wikis between them (operator ruling 2026-11-19: "The filepath for realms should include
 * their 'pet-name' to match faces."). A realm holds its wikis on disk at `realms/<realm pet name>/wikis/<slug>/` and
 * its domain bags at `realms/<realm pet name>/bags/<slug>/`, as a face holds its planes at `faces/<pet
 * name>/`. The label rests local (`config/realm-labels/<pet>.json`, `@lararium/node` `realm-labels.ts`): never a share entry,
 * never a replicated document.
 *
 * EVERY REALM CARRIES A PET NAME: a realm minted with none takes its wiki's slug (`realms/<slug>/wikis/<slug>/`), and the vessel
 * mints that label on first read, so nothing waits. Naming stays the operator's act and never gates flow:
 *
 * The verb, then the thing acted on, then `to=` its destination, as `mv` reads:
 *
 *   - `rename <current pet | realm id> to=<new pet>`: the realm takes a new pet name.
 *   - `move <wiki slug> to=<realm pet>`: the wiki (and its canon bag) moves to that realm, minted where no label wears the pet
 *     name; it keeps its canon realm id (the label only gathers it), and a label the move empties leaves, named.
 *
 * A rename or a move relabels at once, and the folders move at a QUIET POINT (`settleRealmMoves`): a rename moves the realm's whole
 * root, its one tree with it; a move carries the wiki's folder from one realm tree to the other, each side committing under a
 * message naming both ends. At once where no vessel answers; else at the vessel's next lock or re-stand, which the line says. Until then the wiki reads where it
 * stands, never half-moved.
 *   - `list`: each realm, its pet name, its wikis' folders and the canon realm ids it holds. Local alone.
 *
 * `lares wiki init <slug> realm=<pet>` makes the wiki in a realm that stands, and its folder follows (`init-wiki`).
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm#/the-working-layer
 */
import { join } from "node:path";
import { findRealmLabel, idMarkedAt, moveWikiToRealm, nameRealm, readRealmLabels, realmPlacement, RealmRefused, settleRealmMoves, settleFaceFolders, openSyncedTree } from "@lararium/node";
import { emit, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import { houseFaceNames, LIVE_REALM_DOORS, type RealmDoors } from "./realm-doors.js";
import { tableCovers } from "../verb-table.js";
import { REALM_VERBS } from "../door-verbs.js";

export { houseFaceNames, LIVE_REALM_DOORS, type RealmDoors, type RealmSeat } from "./realm-doors.js";

/**
 * THE QUIET POINT FOR A MOVE: where the house sleeps, settle now (the folders move in one rename each); otherwise a vessel may stand and its
 * watch may hold the folder, so the move waits for its next lock or re-stand. Answers the line the door says.
 */
async function settleOrDefer(doors: RealmDoors, probe: string): Promise<{ readonly now: boolean; readonly lines: readonly string[] }> {
  if ((await doors.seat(probe)).house !== "asleep") return { now: false, lines: ["a vessel may stand on this house, and its watch may hold the folder: the folder moves at the vessel's next lock or re-stand (`lares vault lock`, or `lares up`); until then the wiki reads where it stands"] };
  const r = settleRealmMoves(doors.projections());
  const f = settleFaceFolders(doors.projections(), openSyncedTree());
  return { now: true, lines: [...[...r.moved, ...f.moved].map((m) => `moved ${m.from} -> ${m.to}`), ...[...r.held, ...f.held].map((h) => `held: ${h}`)] };
}

/** The destination `to=` names, or why the line names none. */
function toOption(args: ParsedArgs): string | null {
  const to = args.options["to"];
  return typeof to === "string" && to !== "" ? to : null;
}

/** A word compared as a person reads it. */
const sameWord = (a: string, b: string): boolean => a.normalize("NFC").trim().toLowerCase() === b.normalize("NFC").trim().toLowerCase();

/**
 * A WIKI WITH A PAGE IN ITS FACE'S BOOK OF NAMES MOVES BY THAT PAGE, and the vessel lays its folder after it. So the line needs a vessel up and
 * the face worn: a label turned alone would read back to the page's realm at the next start. A wiki no mark holds an id for keeps its label as its one place.
 */
async function byThePage(args: ParsedArgs, doors: RealmDoors, verb: string, ask: Record<string, unknown>, done: string, said: Record<string, unknown>): Promise<number> {
  const got = await doors.act(verb, ask);
  if (!got.ok) {
    emit(args, { ok: false, error: { code: got.named ?? "page-unmoved", message: got.error ?? "the vessel named no reason" }, human: () => doors.err(`lares realm: nothing moved (${got.error ?? "the vessel named no reason"}). Its place rests on a page in the face's book of names, so this line needs the house up and that face worn.`) });
    return 1;
  }
  emit(args, { ok: true, data: said, human: () => { doors.out(done); doors.out("  its folder follows at the vessel's next lock or re-stand"); } });
  return 0;
}

/** `lares realm rename <current pet> to=<new pet>`: the label moves at once; its folders follow at a quiet point. */
async function cmdRename(args: ParsedArgs, doors: RealmDoors): Promise<number> {
  const [current, ...rest] = args.positional.slice(1);
  const to = toOption(args);
  if (current === undefined || rest.length > 0 || to === null) {
    return refuseUsage(args, "realm rename", helpLines("realm rename"), rest.length > 0 ? `unknown word "${rest[0]}"` : "name the realm and its new pet name: `lares realm rename <current pet> to=<new pet>`");
  }
  const projections = doors.projections(), paged = findRealmLabel(projections, current)?.realms.some((one) => idMarkedAt(projections, one.slug) !== null) === true;
  const held = paged ? (await doors.realms() ?? []).filter((one) => one.id === current || sameWord(one.word, current)) : [];
  if (paged && held.length === 0) throw new RealmRefused("realm-unnamed", `the worn face's book of names holds no realm "${current}" it can read now; raise the house and wear the face that made it`);
  if (held.length > 1) throw new RealmRefused("realm-unnamed", `this face calls ${held.length} realms "${current}"; name the one by its id: ${held.map((one) => one.id).join(", ")}`);
  if (paged) return byThePage(args, doors, "tiddler-put", { recipe: "default", bag: "personal", title: `$:/lares/names/${held[0]!.id}`, fields: { caption: to } }, `lares realm rename: "${current}" now reads "${to}"`, { petName: to, did: "renamed", from: current });
  const r = nameRealm(projections, to, { from: current, faceNames: houseFaceNames(projections), asks: !args.flags["yes"] });
  const move = r.did === "renamed" ? await settleOrDefer(doors, r.label.realms[0]?.slug ?? r.label.bags[0] ?? "") : null;
  emit(args, {
    ok: true,
    data: { petName: r.label.petName, did: r.did, ...(r.from !== undefined ? { from: r.from } : {}), ...(move ? { movedNow: move.now, moves: move.lines } : {}) },
    human: () => {
      doors.out(r.did === "already" ? `lares realm rename: the realm already reads "${r.label.petName}"`
        : `lares realm rename: "${r.from}" now reads "${r.label.petName}" (its folder: ${join(projections, "realms", r.label.petName)})`);
      for (const l of move?.lines ?? []) doors.out(`  ${l}`);
    },
  });
  return 0;
}

/** `lares realm move <wiki slug> to=<realm pet>`: the wiki and its canon bag move to that realm (minted where none wears the pet
 *  name); a label the move empties leaves, named; the folder follows at a quiet point. */
async function cmdMove(args: ParsedArgs, doors: RealmDoors): Promise<number> {
  const [slug, ...rest] = args.positional.slice(1);
  const to = toOption(args);
  if (slug === undefined || rest.length > 0 || to === null) {
    return refuseUsage(args, "realm move", helpLines("realm move"), rest.length > 0 ? `unknown word "${rest[0]}"` : "name the wiki and its realm: `lares realm move <wiki slug> to=<realm pet>`");
  }
  const projections = doors.projections(), id = idMarkedAt(projections, slug);
  if (id !== null) return byThePage(args, doors, "init-wiki", { slug: id, word: slug, "new-realm": to, move: "yes" }, `lares realm move: "${slug}" stands in the realm "${to}"`, { slug, petName: to });
  const r = moveWikiToRealm(projections, slug, to, { faceNames: houseFaceNames(projections), asks: !args.flags["yes"] });
  const label = r.label;
  const move = await settleOrDefer(doors, slug);
  const dir = realmPlacement(projections).wikisBase(slug);
  emit(args, {
    ok: true,
    data: { slug, petName: label.petName, from: r.from, minted: r.minted, dropped: r.dropped, folder: dir === null ? null : join(dir, slug), movedNow: move.now, moves: move.lines },
    human: () => {
      doors.out(`lares realm move: "${slug}" rests in the realm "${label.petName}"${r.minted ? " (named now)" : ""}${r.from !== null ? `, from "${r.from}"` : ""}`);
      for (const d of r.dropped) doors.out(`  the realm "${d}" holds no wiki now, so its label leaves`);
      for (const l of move.lines) doors.out(`  ${l}`);
    },
  });
  return 0;
}

async function cmdList(args: ParsedArgs, doors: RealmDoors): Promise<number> {
  if (args.positional.length > 1) return refuseUsage(args, "realm list", helpLines("realm list"), `unknown word "${args.positional[1]}"`);
  const projections = doors.projections();
  const labels = readRealmLabels(projections);
  const placement = realmPlacement(projections);
  // A LABEL WHOSE SLUG THE CATALOG HOLDS NO ENTRY FOR names a wiki no face lit here stands: the line says so. With no vessel
  // answering, nothing reads as absent.
  const catalog = labels.some((l) => l.realms.length > 0) ? await doors.wikis() : null;
  const standsLine = (r: { readonly slug: string }): string => (catalog !== null && !catalog.includes(r.slug) ? "  (no wiki stands here)" : "");
  emit(args, {
    ok: true,
    data: { realms: labels.map((l) => ({ petName: l.petName, realms: l.realms, bags: l.bags })) },
    human: () => {
      if (labels.length === 0) { doors.out("lares realm list: no realm labelled on this house yet (each wiki takes its own at its first mount)"); return; }
      for (const l of labels) {
        doors.out(`${l.petName}`);
        for (const r of l.realms) doors.out(`  wiki ${(r.word ?? r.slug).padEnd(16)} ${join(placement.wikisBase(r.slug) ?? "", r.slug)}${standsLine(r)}`);
        const loose = l.bags.filter((b) => !l.realms.some((r) => r.slug === b));
        for (const b of loose) doors.out(`  bag  ${b.padEnd(16)} ${join(placement.bagsBase(b) ?? "", b)}`);
      }
    },
  });
  return 0;
}

const SUB_DOORS = REALM_VERBS;

export async function cmdRealm(args: ParsedArgs, doors: RealmDoors = LIVE_REALM_DOORS): Promise<number> {
  const verb = args.positional[0];
  if (verb === undefined || !(SUB_DOORS as readonly string[]).includes(verb)) {
    return refuseUsage(args, "realm", helpLines("realm"), verb === undefined ? "name a sub-verb" : `unknown sub-verb "${verb}"`);
  }
  try {
    const v = verb as (typeof REALM_VERBS)[number];
    switch (v) {
      case "rename": return await cmdRename(args, doors);
      case "move": return await cmdMove(args, doors);
      case "list": return await cmdList(args, doors);
      default: return refuseUsage(args, "realm", helpLines("realm"), `unknown sub-verb "${tableCovers(v)}"`);
    }
  } catch (err) {
    if (err instanceof RealmRefused) {
      emit(args, { ok: false, error: { code: err.code, message: err.message }, human: () => doors.err(`lares realm ${verb}: ${err.message}`) });
      return 1;
    }
    throw err;
  }
}
