/**
 * spirit-summons — the pure core of a summons: the house starts its own arms under a Spirit's shrine, read live.
 *
 * THE SHRINE CARRIES THE WORK (operator 2026-12-06; lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers). A Spirit holds an
 * intent (`#/intent`), stands somewhere (`#/kulana`) and breathes through streams (`#/streams`, a view over `<shrine>/<stream>`). A summons names
 * the shrine it reads as `shrine=<uri>` (wake.speaks.the-nouns: no pin, no `shrine-moved`; a hash a line still carries rides
 * ignored), and the launch choices ride as params. No per-instance record stands, and no lane ledger: open work rests in the
 * shrine's stream tiddlers.
 *
 * A SPIRIT NAMES ITS PET ALONE, AND A PET NAME HOLDS NO `#` (`#` carries the slot; operator, 2026-12-06: "each stream sits inside the spirit, acts as the spirit, takes a
 * different ha.ka.ba bearing, if needed"). A summons names the pet and the bearing the stream takes; the stream's kind carries its
 * grant (worker → writer, thought → reader), so its address reads `<pet>:<grant>/<bearing>`. The session key a wake's presence
 * and crossings need derives from the pet and the stream.
 *
 *   the msg   THE SUMMONS IS THE STREAM (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle): the words land in the
 *             stream tiddler the body serves, `<pet's shrine>/<bearing>`, and that same tiddler carries the msg fields (one-msg-shape:
 *             `msg-to`, `msg-from`, `caused-by`, `listenable`, `subscribable` `om`, `place`) and its breath: `ask` → `om` (a body
 *             breathes) → `hum` (it ended), or `refused` naming why. No `memory/wake/<hex>` record, no sidecar, no return record:
 *             the keeper at `place` hears the stream asking and answers on it, and the body appends its words there.

 * The shrine's naming and the one wake line stand in `shrine-pin.ts`, re-exported here.
 */
import { sha256HexSync } from "./crypto.js";
import { LOCAL_ISLANDS, SPIRIT_BEARING, recordRefOf, shrineRefOf, spaceOfIsland, streamAddress, streamAddressOf, streamAt, summonCall, wakeLineOf, type ShrinePin, type StreamParts } from "./shrine-pin.js";
import { MEMORY_PREFIX, PET_NAME, SpiritRefusal, shq } from "./spirit-shrine.js";
import { ACT_SLUG, INTENT_SLOT, KULANA_SLOT, SPIRIT_PREFIX, actSlugOf, streamsFilterAt } from "./spirit-stack.js";
export * from "./shrine-pin.js";
export { ISLAND_GROUP_KINDS, ISLAND_KEY_DOMAIN, islandBookOf, islandKeyOf, type Island, type IslandBook, type IslandGroup, type IslandRing } from "./island.js";
import type { IslandBook } from "./island.js";

/** The launch caps the house names; the host tool holds the same table. */
export const LAUNCH_CAPS = ["claude-cli", "codex-cli", "copilot-cli"] as const;
export type LaunchCap = (typeof LAUNCH_CAPS)[number];
export const DEFAULT_LAUNCH_CAP: LaunchCap = "claude-cli";
/** A model's slug as a launch cap takes it: it leads with a letter or digit, so it never reads as a flag. */
export const MODEL_SLUG = /^[A-Za-z0-9][A-Za-z0-9._:[\]-]{0,63}$/;
/** A face a summons names: a handle index. */
export const FACE_INDEX = /^(0|[1-9][0-9]{0,5})$/;
/** A host path a summons names (`workdir`, `log`): absolute, one word, so it rides an argv and a field whole. */
export const HOST_PATH = /^\/[^\s\0]{0,1023}$/;
/**
 * HOSPITALITY, NEVER FETTERS (operator, 2026-12-08: "burn the fetters, clear the way for pono-architecture"). A summons names no
 * tool list: a body launches in the forge with every tool admitted, and custody lives at the doors alone, which read it on each
 * act (a route, a lei's stringing, a promote, a kāpae's y, the vault sit outside every seat).
 */
/** The launch params a summons takes, each one word, in the order its hash reads them. */
export const LAUNCH_KEYS = ["cap", "model", "workdir", "branch", "log", "repo", "for", "body", "current", "depth", "bench", "kind", "doors-only", "note", "about", "act", "place"] as const;
export type LaunchKey = (typeof LAUNCH_KEYS)[number];
/**
 * THE ERRAND RIDES THE ENTRY (summons-door-trues): a summons's `note` (one line) and `about` (a `lar:` pointer) reach the woken body
 * through its `summoned` entry, where the om reads them back. The entry already holds its own `note` and `about`, so these two
 * params rest under `errand-*` fields.
 */
const ERRAND_FIELD: Readonly<Partial<Record<LaunchKey, string>>> = { note: "errand-note", about: "errand-about" };
const fieldOfKey = (key: LaunchKey): string => ERRAND_FIELD[key] ?? key;
/** The longest one-line errand note a summons carries (the msg door's own note law). */
export const ERRAND_NOTE_MAX = 300;
/** Every field the first `summoned` entry carries beside the stream's own: the pin, the offerer, the face, then the params. */
export const LAUNCH_FIELDS = ["shrine", "offerer", "face", ...LAUNCH_KEYS.map(fieldOfKey)] as const;
/**
 * THE ONE CRAFT A FORGE OFFERS A SUMMONS: `craft=` folded into `kind=` (one intent, one key; held-out-map
 * 2026-12-08-craft-kind-fork), so the summons names its stream's kind and every forge it reaches offers `node`.
 */
export const FORGE_CRAFT = "node" as const;

/** A stream by its Spirit's pet and the bearing it takes; `instance` the session key derived from both (8 hex, never shown as `#`). */
export interface StreamTag { readonly pet: string; readonly bearing: string; readonly instance: string }
/** The session key a summoned stream wakes under: the pet and the bearing, hashed (the presence and crossings key on it). */
export const streamInstanceOf = (pet: string, bearing: string): string => sha256HexSync(`${pet}\n${bearing}`).slice(0, 8);
/** A stream named by its pet and bearing; null where the pet reads no pet name (a `#` never does) or the bearing no three-term root. */
export function streamTagOf(pet: string | null | undefined, bearing: string | null | undefined): StreamTag | null {
  const p = String(pet ?? ""), b = String(bearing ?? "");
  if (!PET_NAME.test(p) || !SPIRIT_BEARING.test(b)) return null;
  return { pet: p, bearing: b, instance: streamInstanceOf(p, b) };
}

/** One summons's launch: the stream, its grant and address, the shrine it reads, who offered it, the face, and each launch param. */
export interface SummonLaunch extends StreamTag {
  /** The grant the stream's kind carries: `writer` (worker) or `reader` (thought). */
  readonly grant: string;
  /** `<pet>:<grant>/<bearing>`. */
  readonly address: string;
  readonly shrine: ShrinePin;
  /** `hand`, or the summoner's stream (its pet). */
  readonly offerer: string;
  readonly face: number | null;
  readonly launchCap: string;
  readonly params: Readonly<Partial<Record<LaunchKey, string>>>;
}

/** One launch param, null where the summons named none. */
export const paramOf = (launch: Pick<SummonLaunch, "params">, key: LaunchKey): string | null => launch.params[key] ?? null;
export const launchModel = (launch: Pick<SummonLaunch, "params">): string | null => paramOf(launch, "model");
/**
 * THE STREAM'S KIND (operator, 2026-12-08: "paralelism of streams-of-thought inside all Spirits"): a `worker` body edits, builds
 * and commits, so it takes the pet's bench; a `thought` (research, review, reading, door work) edits no tree and takes none.
 * The kind alone carries the grant in the stream's address (operator, 2026-12-08: "one source, one intent"; no `grant=`).
 */
export const STREAM_KINDS = ["worker", "thought"] as const;
export type StreamKind = (typeof STREAM_KINDS)[number];
export const launchKind = (launch: Pick<SummonLaunch, "params">): string => paramOf(launch, "kind") ?? "worker";
/**
 * THE LANAI LAUNCH (weave#/two-hands): `doors-only=true` starts the body with both of Iris's hands (the lares seat, a shell reaching `lares`) and no file tool; the
 * summons carries it as one launch key, the wake record holds it, and the forge hands it to the launch cap.
 */
export const launchDoorsOnly = (launch: Pick<SummonLaunch, "params">): boolean => paramOf(launch, "doors-only") === "true";
/** The grant a kind carries: a thought reads; a worker (and any kind `launchHolds` refuses) writes. */
export const grantOfKind = (kind: string): "writer" | "reader" => (kind === "thought" ? "reader" : "writer");

/**
 * NORMALIZE ONCE: the params a call names (trimmed, blanks dropped, `cap` defaulted) beside the pin, the offerer and the
 * face; the grant and the address follow the kind. Every later read (the entry, the wake, the launch) reads this one value.
 */
export function launchOf(tag: StreamTag, shrine: ShrinePin, words: Readonly<Record<string, string | null | undefined>>, offerer: string, face: number | null): SummonLaunch {
  const params: Partial<Record<LaunchKey, string>> = {};
  for (const key of LAUNCH_KEYS) {
    const raw = String(words[key] ?? "").trim();
    // THE ACT RIDES AS ITS HEADING'S SLUG (the-wake.names.its-act): a heading or a slug names the same act, and a word with no letter keeps its raw form so launchHolds refuses it.
    const value = key === "act" && raw !== "" ? actSlugOf(raw) || raw : raw;
    if (value !== "") params[key] = value;
  }
  const launchCap = params["cap"] ?? DEFAULT_LAUNCH_CAP;
  params["cap"] = launchCap;
  const grant = grantOfKind(params["kind"] ?? "worker");
  const stream = { pet: tag.pet, bearing: tag.bearing, instance: tag.instance };
  return { ...stream, grant, address: streamAddress({ ...stream, grant }), shrine, offerer: offerer.trim() || "hand", face, launchCap, params };
}

/** The fields the first `summoned` entry carries, in `LAUNCH_FIELDS` order; the msg door lands them beside the entry's own. */
export function launchFields(launch: SummonLaunch): Record<string, string> {
  // THE SHRINE RIDES NAMED, NEVER PINNED (wake.speaks.the-nouns): the body reads it live, so its hash names no wake.
  const out: Record<string, string> = { shrine: launch.shrine.uri, offerer: launch.offerer };
  if (launch.face !== null) out["face"] = String(launch.face);
  for (const key of LAUNCH_KEYS) { const value = launch.params[key]; if (value !== undefined) out[fieldOfKey(key)] = value; }
  return out;
}

/** A launch read back off its wake's fields; null where the wake names no shrine. */
export function launchRead(tag: StreamTag, fields: Readonly<Record<string, string | undefined>>): SummonLaunch | null {
  const shrine = shrineRefOf(fields["shrine"]);
  if (shrine === null) return null;
  const words = { ...fields, note: fields["errand-note"], about: fields["errand-about"] };
  return launchOf(tag, shrine, words, fields["offerer"] ?? "", FACE_INDEX.test(fields["face"] ?? "") ? Number(fields["face"]) : null);
}

/** The launch hash: the sha256 over the stream (pet, bearing) and its fields, so the same shrine, bearing and params name the same cause. */
export const launchHashOf = (launch: SummonLaunch): string =>
  sha256HexSync([`pet=${JSON.stringify(launch.pet)}`, `bearing=${JSON.stringify(launch.bearing)}`, ...Object.entries(launchFields(launch)).map(([k, v]) => `${k}=${JSON.stringify(v)}`)].join("\n"));

/** The launch cap, the model and the host paths a summons names, checked before anything lands. */
export function launchHolds(launch: SummonLaunch): SpiritRefusal | null {
  const again = summonCall(launch, launch.shrine.uri);
  if (!(LAUNCH_CAPS as readonly string[]).includes(launch.launchCap)) {
    return new SpiritRefusal("launch-cap-unknown", `launch-cap-unknown: the summons names the launch cap "${launch.launchCap}", and this house holds ${LAUNCH_CAPS.join(", ")}; nothing started. Name one: \`${again} cap=${DEFAULT_LAUNCH_CAP}\``, 4);
  }
  if (!(STREAM_KINDS as readonly string[]).includes(launchKind(launch))) {
    return new SpiritRefusal("launch-kind-unknown", `launch-kind-unknown: the summons names the stream kind "${launchKind(launch)}", and a stream runs as ${STREAM_KINDS.join(" or ")}; nothing started. Name one: \`${again} kind=thought\``, 4);
  }
  const model = launchModel(launch);
  if (model !== null && !MODEL_SLUG.test(model)) {
    return new SpiritRefusal("launch-model-malformed", `launch-model-malformed: the summons names a model no launch cap takes as a slug; nothing started. Name one: \`${again} model=<slug>\``, 4);
  }
  const doors = paramOf(launch, "doors-only");
  if (doors !== null && doors !== "true" && doors !== "false") {
    return new SpiritRefusal("launch-doors-only-malformed", `launch-doors-only-malformed: the summons names doors-only="${doors}", and a launch reads it as true or false; nothing started. Name one: \`${again} doors-only=true\``, 4);
  }
  // A Copilot body starts only on the lanai (tools/summon-launch.mjs holds no other Copilot shape).
  if (launch.launchCap === "copilot-cli" && doors !== "true") {
    return new SpiritRefusal("launch-copilot-doors-only", `launch-copilot-doors-only: a Copilot body starts only doors-only, the lares door alone; nothing started. Name it: \`${again} cap=copilot-cli doors-only=true\``, 4);
  }
  const note = paramOf(launch, "note");
  if (note !== null && (/[\r\n]/.test(note) || [...note].length > ERRAND_NOTE_MAX)) {
    return new SpiritRefusal("launch-note-malformed", `launch-note-malformed: the summons names a note of more than one line or over ${ERRAND_NOTE_MAX} characters; nothing started. Cut it to one line, and let a longer brief ride about=<lar: record>: \`${again} note=<one line>\``, 4);
  }
  const about = paramOf(launch, "about");
  if (about !== null && recordRefOf(about) === null) {
    return new SpiritRefusal("launch-about-malformed", `launch-about-malformed: the summons names an about that reads no lar: record; nothing started. Name one: \`${again} about=lar:///<record>\``, 4);
  }
  const act = paramOf(launch, "act");
  if (act !== null && !ACT_SLUG.test(act)) {
    return new SpiritRefusal("launch-act-malformed", `launch-act-malformed: the summons names an act that reads no heading slug (lowercase words joined by hyphens, as its streams' act heading slugs); nothing started. Name one: \`${again} act=<heading-slug>\``, 4);
  }
  for (const key of ["workdir", "log"] as const) {
    const path = paramOf(launch, key);
    if (path !== null && !HOST_PATH.test(path)) {
      return new SpiritRefusal("launch-path-malformed", `launch-path-malformed: the summons names a ${key} no host takes as one absolute path with no blank; nothing started. Name one: \`${again} ${key}=/absolute/path\``, 4);
    }
  }
  return null;
}

/** The stream a summons serves: the stream tiddler on the bearing it takes, in its own pet's shrine (`<shrine>/<bearing>`), where its words land. */
export const launchStream = (launch: Pick<SummonLaunch, "pet" | "bearing">): string => streamAt(`${SPIRIT_PREFIX}${launch.pet}`, launch.bearing);

/**
 * WHERE A SUMMONED STREAM BREATHES (lar:///ha.ka.ba/memory/rulings/who-at-island): a body's work breathes in the forge, so the
 * stream a summons lands breathes on the FORGE ISLAND, the space the forge keeper hears. The shrine's root (`#/intent`, `#/kulana`)
 * stays on its own island; the stream's address crosses absolute (`lar://forge/…`, the carriage act). THE REALM LEADS
 * (realm.holds.many-wikis; fold.finds.its-shrine): a reader takes the authority word as a realm first, through that realm's own
 * index of wikis (`realm-title.ts`, `summoned-stream.ts`, spirit-summon `spaceOrRefuse`), and binds it as an island over its book
 * (`spaceOfIsland`) only where no realm answers. `forge` rides as a vessel-local label where no ring stands, and as the face's
 * PersonaGroup island over the forge space where one does. OWED: this constant and the summons' `FORGE_RECIPE` still derive the
 * forge wiki off the island book at import; folding them into the realm index waits on a reader that holds the house root there.
 */
export const SUMMONS_ISLAND = "forge" as const;
/** The place a summons asks: the forge's own hands (the porch's lanai answers kilo's placed acts). */
export const SUMMONS_PLACE = "forge-node" as const;
/** The stream's address as the launch carries it. */
export const launchStreamAddress = (launch: Pick<SummonLaunch, "pet" | "bearing">): string => streamAddressOf(launchStream(launch), SUMMONS_ISLAND);
/** The one line a launch cap carries for this launch, spoken from the stream's address (the act rides the stream, never the line). */
export const wakeLine = (launch: SummonLaunch): string => wakeLineOf({ to: launch.pet, stream: launchStreamAddress(launch), face: launch.face });

/**
 * THE MSG FIELDS A SUMMONS LANDS ON ITS STREAM (lar:///ha.ka.ba/memory/rulings/one-msg-shape): `msg-to` the stream's own address
 * (absolute, it crosses into the forge), `msg-from` the summoner (its stream, or `hand`), `caused-by` the summoner and the launch
 * hash (one msg per from, cause and to), `listenable` `summons`, `subscribable` `om`, `place` the forge's hands; then the launch
 * the keeper reads (the face, each param). The breath lands apart, as the launch seam asks it.
 */
export function summonsFields(launch: SummonLaunch): Record<string, string> {
  const hash = launchHashOf(launch);
  return {
    "msg-to": launchStreamAddress(launch), "msg-from": launch.offerer, "caused-by": `${launch.offerer}@${hash.slice(0, 16)}`,
    listenable: "summons", subscribable: "om", place: SUMMONS_PLACE, ...launchFields(launch),
  };
}

/**
 * HOW A STREAM BREATHES (its `breath` field): `ask` (the msg landed, the keeper has not answered), `om` (a body breathes), `hum`
 * (it ended), `refused` (the keeper started nothing, or its body died without its return; `refused` and `why` name it), `cut` (its crest landed: the forge's reap read
 * the bench head inside develop and wrote `cut` with the `crest` it read). A keeper acts on `ask` alone.
 */
export const STREAM_BREATHS = ["ask", "om", "hum", "refused", "cut"] as const;
export type StreamBreath = (typeof STREAM_BREATHS)[number];
export const breathOf = (fields: Readonly<Record<string, string | undefined>>): StreamBreath | null =>
  (STREAM_BREATHS as readonly string[]).includes(fields["breath"] ?? "") ? (fields["breath"] as StreamBreath) : null;

/**
 * WHAT A WAKE ON A STREAM HANDS THE INSTANCE AHEAD OF ITS CARD (`lares spirit om <pet> stream=<address>`): the stream it serves,
 * read LIVE on the island it breathes on (the space this vessel runs for it), the act and the errand its own fields name, the
 * seed's read, the shrine's slots and streams, and the close and the hum it owes. `fields` holds the stream tiddler's fields, or
 * null where none reads.
 */
export function streamWakeLines(stream: StreamParts, face: number | null, fields: Readonly<Record<string, string>> | null, island: string | null = null, book: IslandBook = LOCAL_ISLANDS): string {
  const faceArg = face === null ? "" : ` face=${face}`;
  const shrine = stream.shrine;
  const slot = (name: string): string => `lares get title=${shq(shrine)} recipe=default${faceArg} slot='${name}' aperture=arc`;
  const streams = `lares get filter=${shq(streamsFilterAt(shrine))} recipe=default${faceArg}`;
  const recipe = spaceOfIsland(island, "default", book);
  // AN ADDRESS RIDES BACK WHOLE (realm.holds.many-wikis): where the stream breathes at a realm or island apart, the orders hand its
  // address to the door, which resolves it through the realm's own wikis (never the realm's name taken as a recipe), else the island's space.
  const readStream = island === null ? `lares get title=${shq(stream.title)} recipe=default${faceArg}`
    : `lares get title=${shq(streamAddressOf(stream.title, island))}${faceArg}`;
  const read = stream.name === "#/intent" ? slot(INTENT_SLOT) : readStream;
  const act = String(fields?.["act"] ?? "").trim();
  const bearing = SPIRIT_BEARING.test(stream.name) ? stream.name : null;
  const errand = (["errand-note", "errand-about"] as const).flatMap((k) => (fields?.[k] ? [`errand ${k.slice(7)} (the summoner's task for you): ${fields[k]}`] : []));
  return [
    `stream: ${streamAddressOf(stream.title, island)} · you wake as ${stream.pet}, serving the stream your wake names; it breathes ${island === null ? "beside its shrine" : `at ${island}, apart from this reader (the door resolves its address to the wiki holding it: the realm's own wikis, else the island's space${recipe === null ? "; no island this vessel binds answers it" : ` ${recipe}`})`} and reads live${face === null ? "" : ` · face h${face}`}${fields?.["model"] ? ` · model ${fields["model"]}` : ""}`,
    `your orders: ${read}`,
    ...(act === "" ? [] : [`your act: ${act} · the act your wake names; read it in its stream`]),
    ...errand,
    `om (the seed, then the card below): lares get title=lar:///ha.ka.ba/lares/api/noosphere-boot recipe=default${faceArg} aperture=arc`,
    `environment: lares get title=${MEMORY_PREFIX}state/operator-environment recipe=default${faceArg}`,
    ...[INTENT_SLOT, KULANA_SLOT].map((name) => `${name.slice(2)}: ${slot(name)}`),
    `streams: ${streams}${island === null ? "" : ` (this stream breathes on ${island}: ${readStream})`}`,
    `close: before you end, write your own stream (what you touched, what tested green, what stays open): lares spirit ah ${stream.pet} add=<words>${faceArg} (it lands in ${streamAddressOf(stream.title, island)}, never in the view)`,
    `hum (the stream's end): lares spirit hum ${stream.pet}${bearing === null ? "" : ` bearing=${bearing}`} file=-${faceArg} (the report on stdin lands as words in the same stream${act === "" ? "" : "; landed=<head sha> once your act's head stands in develop, so the act marks landed"})`,
  ].join("\n");
}
