/**
 * spirit-summons — the pure core of a summons: the house starts its own arms under a Spirit's shrine, pinned by hash.
 *
 * THE SHRINE CARRIES THE WORK (operator 2026-12-06; lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers). A Spirit holds an
 * intent (`#/intent`), stands somewhere (`#/kulana`) and breathes through streams (`#/streams`, a view over `<shrine>/<stream>`). A summons names the offering Spirit's
 * shrine as `shrine=<uri>@<hash>`, the hash the meme door's canonical hash over the whole carrier, and the launch choices ride
 * as params. No per-instance record stands, and no lane ledger: open work rests in the shrine's stream tiddlers.
 *
 * A SPIRIT NAMES ITS PET ALONE, AND A PET NAME HOLDS NO `#` (`#` carries the slot; operator, 2026-12-06: "each stream sits inside the spirit, acts as the spirit, takes a
 * different ha.ka.ba bearing, if needed"). A summons names the pet and the bearing the stream takes; the stream's kind carries its
 * grant (worker → writer, thought → reader), so its address reads `<pet>:<grant>/<bearing>`. The session key a wake's presence
 * and crossings need derives from the pet and the bearing (`instance`, 8 hex), never shown as `#`.
 *
 *   entry     the Spirit's one stream (its pet) takes a `summoned` entry through the msg door, `bearing` the stream's own,
 *             carrying the shrine pin and every launch param (`launchFields`), written before any process starts; the wake
 *             reads it back by pet, pin and bearing (`launchRead`)
 *   wake      THE WAKE CROSSES AS MSG, AND ITS RECORD BREATHES (operator, 2026-12-08: the summons record read as yang residue):
 *             `memory/wake/<id16>`, tag `wake`, in the forge wiki, named by the launch hash (`launchHashOf`: the pin, the pet,
 *             the bearing and the params). It carries the msg itself ({to, bearing, address, shrine, offerer, face, params}),
 *             then the body's breath as the forge answers it: `breath` ask → om (a body breathes) → hum (it ended), or
 *             refused. The same pin, bearing and params find the record breathing and start no second stream; a param that
 *             moves names a new record, never a new pin
 *
 * The pin, its refusals and the one wake line stand in `shrine-pin.ts`, re-exported here.
 */
import { sha256HexSync } from "./crypto.js";
import { SPIRIT_BEARING, pinLine, recordRefOf, shrinePinOf, streamAddress, streamAt, summonCall, wakeLineOf, type ShrinePin, type StreamParts } from "./shrine-pin.js";
import { MEMORY_PREFIX, PET_NAME, SpiritRefusal, shq } from "./spirit-shrine.js";
import { ACT_SLUG, INTENT_SLOT, KULANA_SLOT, SPIRIT_PREFIX, actSlugOf, streamsFilterAt } from "./spirit-stack.js";
export * from "./shrine-pin.js";

/** The tag every wake record gathers under, and the stage word its titles take. */
export const WAKE_TAG = "wake" as const;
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

/** One summons's launch: the stream, its grant and address, the pinned shrine, who offered it, the face, and each launch param. */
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
 * THE LANAI LAUNCH (weave#/two-hands): `doors-only=true` starts the body with the lares door alone, no shell or file tool; the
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
  const out: Record<string, string> = { shrine: pinLine(launch.shrine), offerer: launch.offerer };
  if (launch.face !== null) out["face"] = String(launch.face);
  for (const key of LAUNCH_KEYS) { const value = launch.params[key]; if (value !== undefined) out[fieldOfKey(key)] = value; }
  return out;
}

/** A launch read back off its entry's fields; null where the entry names no shrine pin. */
export function launchRead(tag: StreamTag, fields: Readonly<Record<string, string | undefined>>): SummonLaunch | null {
  const shrine = shrinePinOf(fields["shrine"]);
  if (shrine === null) return null;
  const words = { ...fields, note: fields["errand-note"], about: fields["errand-about"] };
  return launchOf(tag, shrine, words, fields["offerer"] ?? "", FACE_INDEX.test(fields["face"] ?? "") ? Number(fields["face"]) : null);
}

/** The launch hash: the sha256 over the stream (pet, bearing) and its entry's fields, so the same pin, bearing and params name the same wake. */
export const launchHashOf = (launch: SummonLaunch): string =>
  sha256HexSync([`pet=${JSON.stringify(launch.pet)}`, `bearing=${JSON.stringify(launch.bearing)}`, ...Object.entries(launchFields(launch)).map(([k, v]) => `${k}=${JSON.stringify(v)}`)].join("\n"));
/** Where a wake's record rests: named by its launch hash. */
export const wakeOf = (hash: string): string => `${MEMORY_PREFIX}${WAKE_TAG}/${hash.slice(0, 16)}`;

/** The launch cap, the model and the host paths a summons names, checked before anything lands. */
export function launchHolds(launch: SummonLaunch): SpiritRefusal | null {
  const again = summonCall(launch, pinLine(launch.shrine));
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
/** The one line a launch cap carries for this launch, spoken from the wake's nouns (the act rides the record, never the line). */
export const wakeLine = (launch: SummonLaunch): string => wakeLineOf({ to: launch.pet, stream: launchStream(launch), face: launch.face });

/** The wake record a msg lands before the launch: which stream (to, bearing, address), and the launch its entry carries (pin, offerer, face, params). */
export function wakeWrite(launch: SummonLaunch): { uri: string; hash: string; fields: Record<string, string> } {
  const hash = launchHashOf(launch);
  return {
    uri: wakeOf(hash), hash,
    fields: {
      tags: WAKE_TAG, to: launch.pet, stream: launchStream(launch), bearing: launch.bearing, address: launch.address, ...launchFields(launch),
      description: `wake: ${launch.offerer} → ${launch.address} under ${launch.shrine.uri}@${launch.shrine.hash.slice(0, 12)}`,
    },
  };
}

/**
 * HOW A BODY BREATHES ON ITS WAKE RECORD: `ask` (the msg landed, the forge has not answered), `om` (a body breathes), `hum` (it
 * ended), `refused` (the forge started nothing; `refused` names why), `cut` (its crest landed: the forge's reap read the arm's bench
 * head inside develop, merged off develop's first-parent chain, and wrote `cut` with the `crest` it read). The forge acts on `ask` alone.
 */
export const WAKE_BREATHS = ["ask", "om", "hum", "refused", "cut"] as const;

/**
 * ONE PET HOLDS ONE CIRCLE UNTIL ITS WAVE CREST LANDS. A pet holds its circle from its first stream: any wake of its that breathes
 * short of `cut` (an `ask`, a body breathing or ended, a breath unread) holds it; a `refused` wake started no stream and holds
 * none. A body's `hum` frees nothing: the circle frees on `cut` alone. Re-summoning under the same pet opens no second circle,
 * so the answer names each pet once, sorted. Pure.
 */
export function circlesHeld(wakes: readonly Pick<WakeRecord, "pet" | "breath">[]): string[] {
  return [...new Set(wakes.filter((w) => w.pet !== "" && w.breath !== "cut" && w.breath !== "refused").map((w) => w.pet))].sort();
}
export type WakeBreath = (typeof WAKE_BREATHS)[number];
export interface WakeRecord { readonly uri: string; readonly shrine: string; readonly offerer: string; readonly pet: string; readonly bearing: string; readonly address: string; readonly breath: WakeBreath | null; readonly returned: string | null }
/** The wake read off its record; null where none stands (no `to`, no shrine). */
export function wakeRead(uri: string, fields: Readonly<Record<string, string>>): WakeRecord | null {
  const to = fields["to"], shrine = fields["shrine"];
  if (!to || !shrine) return null;
  const breath = (WAKE_BREATHS as readonly string[]).includes(fields["breath"] ?? "") ? (fields["breath"] as WakeBreath) : null;
  return { uri, shrine, offerer: fields["offerer"] ?? "", pet: to, bearing: fields["bearing"] ?? "", address: fields["address"] ?? "", breath, returned: fields["returned"] || null };
}

/**
 * WHAT A WAKE UNDER A PINNED SHRINE HANDS THE INSTANCE AHEAD OF ITS CARD (om → ah → hum): the pin, the seed's read, the shrine's
 * intent slots as the one command that opens each, the launch it rides (from its own `summoned` entry, where one stands), and
 * the close and the hum it owes.
 */
/** The act a wake serves as the work slot reads it: its slug and heading, and its whole text; `landed` where the slot marks it closed. */
export interface ServedAct { readonly slug: string; readonly heading: string; readonly text: string; readonly landed: boolean }
export function shrineWakeLines(tag: StreamTag, shrine: ShrinePin, launch: SummonLaunch | null, face: number | null, served: ServedAct | null = null): string {
  const faceArg = face === null ? "" : ` face=${face}`;
  const slot = (name: string): string => `lares get title=${shq(shrine.uri)} recipe=default${faceArg} slot='${name}' aperture=arc`;
  const who = launch === null ? `${tag.pet} on ${tag.bearing}` : `${tag.pet} (${launch.address})`;
  const streams = `lares get filter=${shq(streamsFilterAt(shrine.uri))} recipe=default${faceArg}`;
  // THE ACT LEADS (the-wake.names.its-act): the summons names the one act in the shrine's streams it serves, so it reads ahead of every other line.
  const actSlug = launch === null ? null : paramOf(launch, "act");
  const actLine = actSlug === null ? null : served === null || served.slug !== actSlug
    ? `your act: ${actSlug} (the summons names it; no act in the streams answers that heading now, so read them: ${streams})`
    : served.landed
      ? `your act: ${served.heading} · it reads LANDED in the streams, so nothing stands to do; read them (${streams}) and hum that it stands landed`
      : `your act: ${served.heading} · this act in the streams is your task: ${served.text}`;
  return [
    ...(actLine === null ? [] : [actLine]),
    `shrine: ${pinLine(shrine)} · you wake as ${who}${launch === null ? "" : `, offered by ${launch.offerer}`}${face === null ? "" : ` · face h${face}`}${launch === null || launchModel(launch) === null ? "" : ` · model ${launchModel(launch)}`}`,
    `om (the seed, then the card below): lares get title=lar:///ha.ka.ba/lares/api/noosphere-boot recipe=default${faceArg} aperture=arc`,
    `environment: lares get title=${MEMORY_PREFIX}state/operator-environment recipe=default${faceArg}`,
    // THE SHRINE READS AS ONE SENTENCE: the intent, where it stands, then the streams view (each stream its own tiddler).
    ...[INTENT_SLOT, KULANA_SLOT].map((name) => `${name.slice(2)}: ${slot(name)}`),
    `streams: ${streams}`,
    ...(launch === null ? [`launch: no summoned entry stands on ${tag.pet} for this pin on ${tag.bearing}`] : [
      ...Object.entries(launch.params).filter(([key]) => key !== "act").map(([key, value]) => `${key === "note" || key === "about" ? `errand ${key} (the summoner's task for you)` : key}: ${value}`),
    ]),
    `close: before you end, write your own stream (what you touched, what tested green, what stays open): lares spirit ah ${tag.pet} add=<words>${faceArg} (it lands in ${shrine.uri}/${tag.bearing}, never in the view)`,
    `hum (the stream's end): lares spirit hum ${tag.pet} bearing=${tag.bearing} file=-${faceArg} (the report on stdin; record=<uri> names one already landed${actSlug === null ? "" : "; landed=<head sha> once your act's head stands in develop, so the act marks landed"})`,
  ].join("\n");
}

/**
 * WHAT A WAKE ON A STREAM HANDS THE INSTANCE AHEAD OF ITS CARD (wake.speaks.the-nouns: `lares spirit om <pet> stream=<stream>`):
 * the stream it serves, read LIVE (no pin), the act and the errand its wake record names (where one names this stream), the
 * seed's read, the shrine's slots and streams, and the close and the hum it owes. `wake` is that record's fields, or null.
 */
export function streamWakeLines(stream: StreamParts, face: number | null, wake: Readonly<Record<string, string>> | null): string {
  const faceArg = face === null ? "" : ` face=${face}`;
  const shrine = stream.shrine;
  const slot = (name: string): string => `lares get title=${shq(shrine)} recipe=default${faceArg} slot='${name}' aperture=arc`;
  const streams = `lares get filter=${shq(streamsFilterAt(shrine))} recipe=default${faceArg}`;
  const read = stream.name === "#/intent" ? slot(INTENT_SLOT) : `lares get title=${shq(stream.title)} recipe=default${faceArg}`;
  const act = String(wake?.["act"] ?? "").trim();
  const written = stream.name === "#/intent" ? (act === "" ? null : `${shrine}/${act}`) : stream.title;
  const bearing = SPIRIT_BEARING.test(stream.name) ? stream.name : null;
  const errand = (["errand-note", "errand-about"] as const).flatMap((k) => (wake?.[k] ? [`errand ${k.slice(7)} (the summoner's task for you): ${wake[k]}`] : []));
  return [
    `stream: ${stream.title} · you wake as ${stream.pet}, serving the stream your wake names; its shrine reads live, never pinned${face === null ? "" : ` · face h${face}`}${wake?.["model"] ? ` · model ${wake["model"]}` : ""}`,
    ...(act === "" ? [] : [`your act: ${act} · the act your wake names in ${stream.title}; read it there: ${read}`]),
    ...errand,
    `om (the seed, then the card below): lares get title=lar:///ha.ka.ba/lares/api/noosphere-boot recipe=default${faceArg} aperture=arc`,
    `environment: lares get title=${MEMORY_PREFIX}state/operator-environment recipe=default${faceArg}`,
    ...[INTENT_SLOT, KULANA_SLOT].map((name) => `${name.slice(2)}: ${slot(name)}`),
    `streams: ${streams}`,
    written === null
      ? `close: before you end, land your words (what you touched, what tested green, what stays open) in a stream of your shrine: lares spirit ah ${stream.pet} add=<words>${faceArg}`
      : `close: before you end, write your own stream (what you touched, what tested green, what stays open): lares spirit ah ${stream.pet} add=<words>${faceArg} (it lands in ${written}, never in the view)`,
    `hum (the stream's end): lares spirit hum ${stream.pet}${bearing === null ? "" : ` bearing=${bearing}`} file=-${faceArg} (the report on stdin; record=<uri> names one already landed)`,
  ].join("\n");
}
