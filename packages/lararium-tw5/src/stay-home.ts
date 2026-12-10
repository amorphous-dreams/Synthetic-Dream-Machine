/**
 * Projection and federation keep volatile titles home; the door separately opens live UI state.
 * Temp, custody, secrets, the device-local filter and the volatile VM plane remain withheld.
 *
 * Runs daemon-side (a plain module, never a plugin tiddler).
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/tiddler-verbs
 */

import { isVolatileVmUri } from "@lararium/mesh/lar-uris";
import { offerWithheldTitle } from "@lararium/mesh/canon-offer";
import { redactSecretShapes } from "@lararium/mesh/secret-shapes";
import { localFilter } from "./record-port-projection.js";

/** How many titles' verdicts the window holds: a window by count, never a log, never a clock (the receipt-window law). */
export const STAYS_HOME_WINDOW = 16_384;
const verdicts = new Map<string, boolean>();

/**
 * True for a title excluded from projection, offers and federation. The verdict rides the title alone (the door reads the
 * SHIPPED filter, never an override a tiddler edit could move), so each title's verdict holds until the window turns it out.
 */
export const staysHome = (title: string): boolean => {
  let held = verdicts.get(title);
  if (held === undefined) {
    held = offerWithheldTitle(title) || localFilter(title) || isVolatileVmUri(title);
    if (verdicts.size >= STAYS_HOME_WINDOW) verdicts.delete(verdicts.keys().next().value as string);
    verdicts.set(title, held);
  }
  return held;
};

const LIVE_UI = /^\$:\/(?:(?:state|status)(?:\/|$)|StoryList|HistoryList)/;

/** The door opens live UI state while keeping sensitive and device-local records withheld. */
export const withheldFromDoor = (title: string): boolean => staysHome(title) && !LIVE_UI.test(title);

export const doorWithheldReason = (title: string, verb: string): string =>
  `tiddler-withheld: "${title}" stays behind the door: temp may quote private bodies (use a readable record or an open alert); answer and secret homes and cap/** carry custody (use an authorized public record); swarm entries belong to custody (use the swarm commands); the device-local filter and volatile VM plane belong to this device (use the local interface). ${verb} cannot cross that boundary.`;


/**
 * THE HOUSE'S ALERTS READ, NAMED, KIND BY KIND: a title under `$:/temp/lares/alert/` carries what the house raises for whoever
 * reads the wiki. The read door opens only the kinds `ALERT_READS` names, and of each only the fields it names; every other
 * kind stays home whole (a parallel draft holds the draft's own words, an unrouted save its body, a handler refusal an error
 * that may quote one), and so does every write. An alert that names a record answers only a reader of that record's bag
 * (`alertNamedTitles`, gated in the reader's view), and an alert leaves with every secret shape redacted (`redactedAlertFields`).
 * #444's owed outside read rides this exception; the meme lens never reads an alert (an alert holds no meme).
 */
export const HOUSE_ALERT_PREFIX = "$:/temp/lares/alert/";

/** The fields every open kind reads; a kind adds its own. */
const ALERT_BASE_FIELDS = ["title", "text", "tags", "alert-kind"] as const;

/**
 * THE KINDS THE READ DOOR OPENS, each with the fields it reads and the record titles it names (the title after the kind, or a
 * field's list). A kind absent here stays home.
 */
export const ALERT_READS: Readonly<Record<string, { readonly fields: readonly string[]; readonly names: (rest: string, fields: Readonly<Record<string, unknown>>) => string[]; readonly text?: string }>> = Object.freeze({
  // A refusal names an engine's module, plugin or prompt (`refused/<kind>/<title>`), never a record a bag holds.
  "refused":        { fields: [], names: () => [] },
  // The root stands absent by the alert's own meaning; the orphans it lists stand, each in its bag.
  "meme-orphan":    { fields: ["orphans"], names: (_rest, f) => titleList(f["orphans"]) },
  "unsaved":        { fields: [], names: (rest) => [rest] },
  "landing-failed": { fields: [], names: (rest) => [rest] },
  "engine-waiting": { fields: ["cause"], names: () => [] },
  "reboot-pending": { fields: ["cause"], names: () => [] },
  // A boot fault's own words (an error's stack, a parse error quoting the record it choked on, from any bag) never leave: the
  // door answers its component and one fixed line, and the island's own alert bar keeps the words.
  "boot-fault":     { fields: ["component"], names: () => [], text: "The island's boot raised a fault; its words stay on the island's own alert bar." },
});

/** A TiddlyWiki title list (`a [[b c]] d`) read into its titles. */
function titleList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value !== "string") return [];
  const out: string[] = [];
  for (const m of value.matchAll(/\[\[([^\]]*)\]\]|(\S+)/g)) out.push(m[1] ?? m[2]!);
  return out;
}

/**
 * The title's path after the prefix with its dot segments resolved, or null where it climbs out of the prefix. A title that
 * names a `.` or `..` segment never reads as the alert it resolves to: only a title that already stands resolved opens.
 */
function alertRest(title: string): string | null {
  if (!title.startsWith(HOUSE_ALERT_PREFIX)) return null;
  const parts: string[] = [];
  for (const seg of title.slice(HOUSE_ALERT_PREFIX.length).split("/")) {
    if (seg === ".") continue;
    if (seg === "..") { if (parts.length === 0) return null; parts.pop(); continue; }
    parts.push(seg);
  }
  const rest = parts.join("/");
  return rest === "" || HOUSE_ALERT_PREFIX + rest !== title ? null : rest;
}

/** The kind an alert title names (its first segment), with the rest, or null where the title opens no alert. */
function alertKind(title: string): { readonly kind: string; readonly rest: string } | null {
  const rest = alertRest(title);
  if (rest === null) return null;
  const at = rest.indexOf("/");
  return at < 0 ? { kind: rest, rest: "" } : { kind: rest.slice(0, at), rest: rest.slice(at + 1) };
}

/** True for an alert the house raised under the prefix, its path standing resolved. */
export const isHouseAlert = (title: string): boolean => alertRest(title) !== null;

/** True for an alert whose kind the read door opens (`ALERT_READS`). */
export const isOpenAlert = (title: string): boolean => { const k = alertKind(title); return k !== null && Object.hasOwn(ALERT_READS, k.kind); };

/**
 * A WATCH STANDS AS A TIDDLER (lar:///engine.filter.watches): `$:/state/lares/watch/<id>` holds its filter, its caller's view
 * (face, recipe) and its last digest, written by the watch book alone (`modules/watch.ts`). The read door opens the prefix, so
 * `[prefix[$:/state/lares/watch/]]` lists every live watch to every face of the house; live state also takes door writes.
 */
export const WATCH_RECORD_PREFIX = "$:/state/lares/watch/";

/** True for a watch's own record: one id segment under the prefix, its path standing resolved. */
export const isWatchRecord = (title: string): boolean =>
  title.startsWith(WATCH_RECORD_PREFIX) && /^[a-z0-9][a-z0-9-]{0,63}$/.test(title.slice(WATCH_RECORD_PREFIX.length));

/** True for a title no READ answers: what stays home, the open alert kinds and the watch records aside. Writes read the door predicate. */
export const withheldFromReads = (title: string): boolean => withheldFromDoor(title) && !isOpenAlert(title);

/** The record titles an open alert names: its reader must read the bag of each, or the alert reads absent. */
export function alertNamedTitles(title: string, fields: Readonly<Record<string, unknown>>): string[] {
  const k = alertKind(title);
  if (k === null || !Object.hasOwn(ALERT_READS, k.kind)) return [];
  return ALERT_READS[k.kind]!.names(k.rest, fields).filter((t) => t !== "");
}

/**
 * AN ALERT LEAVES WITH ITS OPEN FIELDS ALONE, REDACTED: the fields its kind opens, each string redacted of every secret shape
 * and each list element-wise (`@lararium/mesh` `redactSecretShapes`, strict at this door: no fixture stands, bare minted hex
 * and every private-key block go). Answers the fields to stand in the alert's place, or null where its kind opens none.
 */
export function redactedAlertFields(title: string, fields: Readonly<Record<string, unknown>>): Record<string, unknown> | null {
  const k = alertKind(title);
  if (k === null || !Object.hasOwn(ALERT_READS, k.kind)) return null;
  const strict = { allow: [], mintedHex: true, everyKeyBlock: true } as const;
  const clean = (v: string): string => redactSecretShapes(v, strict).text;
  const out: Record<string, unknown> = {};
  for (const name of [...ALERT_BASE_FIELDS, ...ALERT_READS[k.kind]!.fields]) {
    const value = fields[name];
    if (name === "title") { out[name] = title; continue; }
    if (name === "text" && ALERT_READS[k.kind]!.text !== undefined) { out[name] = ALERT_READS[k.kind]!.text; continue; }
    if (typeof value === "string") out[name] = clean(value);
    else if (Array.isArray(value)) out[name] = value.map((v) => (typeof v === "string" ? clean(v) : v));
  }
  return out;
}
