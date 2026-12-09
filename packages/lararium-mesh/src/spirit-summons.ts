/**
 * spirit-summons — the pure core of a summons: the house starts its own arms under a Spirit's shrine, pinned by hash.
 *
 * THE SHRINE CARRIES THE MANDATE (charter collapse, operator 2026-12-06). A Spirit holds intent in its shrine (`#/orders`,
 * `#/open`, `#/attention`, `#/grant`, `#/carry-shape`); its streams share that intent. A summons names the offering Spirit's
 * shrine as `shrine=<uri>@<hash>`, the hash the meme door's canonical hash over the whole carrier, and the launch choices ride
 * as params. No per-instance mandate record stands, and no lane ledger: open intent rests in the shrine's `#/open`.
 *
 * A SPIRIT NAMES ITS PET ALONE, AND A PET NAME HOLDS NO `#` (`#` carries the slot; operator, 2026-12-06: "each stream sits inside the spirit, acts as the spirit, takes a
 * different ha.ka.ba bearing, if needed"). A summons names the pet and the bearing the stream takes; the stream's kind carries its
 * grant (worker → writer, thought → reader), so its address reads `<pet>:<grant>/<bearing>`. The session key a wake's presence
 * and crossings need derives from the pet and the bearing (`instance`, 8 hex), never shown as `#`.
 *
 *   entry     the Spirit's one stream (its pet) takes a `summoned` entry through the msg door, `bearing` the stream's own,
 *             carrying the shrine pin and every launch param (`launchFields`), written before any process starts; the wake
 *             reads it back by pet, pin and bearing (`launchRead`)
 *   edge      `memory/summons/<id16>`, tag `summons`, keyed by the launch hash (`launchHashOf`: the pin, the pet, the bearing
 *             and the params), holds the retry receipt: {shrine, pet, bearing, address, offerer, forked, launched, handback}.
 *             The same pin, bearing and params find the edge standing and start no second stream; a param that moves keys a
 *             new edge, never a new pin
 *
 * The pin, its refusals and the one wake line stand in `shrine-pin.ts`, re-exported here.
 */
import { sha256HexSync } from "./crypto.js";
import { SPIRIT_BEARING, pinLine, shrinePinOf, streamAddress, summonCall, wakeLineOf, type ShrinePin } from "./shrine-pin.js";
import { MEMORY_PREFIX, PET_NAME, SpiritRefusal, shq } from "./spirit-shrine.js";
export * from "./shrine-pin.js";

export const SUMMONS_WORD = "summons" as const;
/** The tag each edge gathers under. */
export const SUMMONS_TAG = SUMMONS_WORD;
/** The launch caps the house names; the host tool holds the same table. */
export const LAUNCH_CAPS = ["claude-cli", "codex-cli"] as const;
export type LaunchCap = (typeof LAUNCH_CAPS)[number];
export const DEFAULT_LAUNCH_CAP: LaunchCap = "claude-cli";
/** A model's slug as a launch cap takes it: it leads with a letter or digit, so it never reads as a flag. */
export const MODEL_SLUG = /^[A-Za-z0-9][A-Za-z0-9._:[\]-]{0,63}$/;
/** A face a summons names: a handle index. */
export const FACE_INDEX = /^(0|[1-9][0-9]{0,5})$/;
/** A host path a summons names (`workdir`, `log`): absolute, one word, so it rides an argv and a field whole. */
export const HOST_PATH = /^\/[^\s\0]{0,1023}$/;
/**
 * THE GUEST'S REACH: what a summoned instance holds where its launch names nothing, the one table the operator widens. A guest at
 * the hearth receives what a spirit on a bench already works with: the house's doors, the ordinary file tools, and the shell for
 * git, node and pnpm in its workdir. Hand acts (a route, a lei's stringing, a promote, a kāpae's y, the vault) sit outside every
 * seat already, so no entry here reaches them: the doors read custody on each act.
 */
export const GUEST_REACH = ["Bash(lares:*)", "Bash(git:*)", "Bash(node:*)", "Bash(pnpm:*)", "Read", "Edit", "Write", "Grep", "Glob"] as const;
/** An `allowed-tools` leading with this mark WIDENS the guest's reach (the union); a bare list names the reach exactly. */
export const REACH_WIDENS = "+" as const;
/** A reach as a launch carries it: comma-joined `Tool` or `Tool(spec)`; the host launch tool matches the same source. */
export const ALLOWED_TOOLS = /^[A-Za-z][A-Za-z0-9_]{0,63}(?:\([^(),\n]{1,200}\))?(?:,[A-Za-z][A-Za-z0-9_]{0,63}(?:\([^(),\n]{1,200}\))?){0,63}$/;

/** The launch params a summons takes, each one word, in the order its hash reads them. */
export const LAUNCH_KEYS = ["launch-cap", "model", "allowed-tools", "workdir", "branch", "log", "repo", "for", "body", "current", "depth", "bench", "kind"] as const;
export type LaunchKey = (typeof LAUNCH_KEYS)[number];
/** Every field the first `summoned` entry carries beside the stream's own: the pin, the offerer, the face, then the params. */
export const LAUNCH_FIELDS = ["shrine", "offerer", "face", ...LAUNCH_KEYS] as const;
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
/** The grant a kind carries: a thought reads; a worker (and any kind `launchHolds` refuses) writes. */
export const grantOfKind = (kind: string): "writer" | "reader" => (kind === "thought" ? "reader" : "writer");

/**
 * NORMALIZE ONCE: the params a call names (trimmed, blanks dropped, `launch-cap` defaulted) beside the pin, the offerer and the
 * face; the grant and the address follow the kind. Every later read (the entry, the edge, the launch) reads this one value.
 */
export function launchOf(tag: StreamTag, shrine: ShrinePin, words: Readonly<Record<string, string | null | undefined>>, offerer: string, face: number | null): SummonLaunch {
  const params: Partial<Record<LaunchKey, string>> = {};
  for (const key of LAUNCH_KEYS) { const value = String(words[key] ?? "").trim(); if (value !== "") params[key] = value; }
  const launchCap = params["launch-cap"] ?? DEFAULT_LAUNCH_CAP;
  params["launch-cap"] = launchCap;
  const grant = grantOfKind(params["kind"] ?? "worker");
  const stream = { pet: tag.pet, bearing: tag.bearing, instance: tag.instance };
  return { ...stream, grant, address: streamAddress({ ...stream, grant }), shrine, offerer: offerer.trim() || "hand", face, launchCap, params };
}

/** The fields the first `summoned` entry carries, in `LAUNCH_FIELDS` order; the msg door lands them beside the entry's own. */
export function launchFields(launch: SummonLaunch): Record<string, string> {
  const out: Record<string, string> = { shrine: pinLine(launch.shrine), offerer: launch.offerer };
  if (launch.face !== null) out["face"] = String(launch.face);
  for (const key of LAUNCH_KEYS) { const value = launch.params[key]; if (value !== undefined) out[key] = value; }
  return out;
}

/** A launch read back off its entry's fields; null where the entry names no shrine pin. */
export function launchRead(tag: StreamTag, fields: Readonly<Record<string, string | undefined>>): SummonLaunch | null {
  const shrine = shrinePinOf(fields["shrine"]);
  if (shrine === null) return null;
  return launchOf(tag, shrine, fields, fields["offerer"] ?? "", FACE_INDEX.test(fields["face"] ?? "") ? Number(fields["face"]) : null);
}

/** The launch hash: the sha256 over the stream (pet, bearing) and its entry's fields, so the same pin, bearing and params key the same edge. */
export const launchHashOf = (launch: SummonLaunch): string =>
  sha256HexSync([`pet=${JSON.stringify(launch.pet)}`, `bearing=${JSON.stringify(launch.bearing)}`, ...Object.entries(launchFields(launch)).map(([k, v]) => `${k}=${JSON.stringify(v)}`)].join("\n"));
/** Where the edge of a summons rests: keyed by its launch hash. */
export const summonsOf = (hash: string): string => `${MEMORY_PREFIX}${SUMMONS_WORD}/${hash.slice(0, 16)}`;

/** An `allowed-tools` word split into whether it widens and the rules it names. */
const reachWords = (named: string): { widens: boolean; rules: string } =>
  (named.startsWith(REACH_WIDENS) ? { widens: true, rules: named.slice(REACH_WIDENS.length) } : { widens: false, rules: named });
/**
 * THE REACH AN INSTANCE LAUNCHES WITH, comma-joined: the guest's reach where the summons names none; exactly its list where it
 * names a bare one; the guest's reach then the rules it lacks where the list leads with `+`.
 */
export function launchReach(launch: Pick<SummonLaunch, "params">): string {
  const named = paramOf(launch, "allowed-tools");
  if (named === null) return GUEST_REACH.join(",");
  const { widens, rules } = reachWords(named);
  if (!widens) return rules;
  const held: string[] = [...GUEST_REACH];
  for (const rule of rules.split(",")) if (!held.includes(rule)) held.push(rule);
  return held.join(",");
}

/** The launch cap, the model, the reach and the host paths a summons names, checked before anything lands. */
export function launchHolds(launch: SummonLaunch): SpiritRefusal | null {
  const again = summonCall(launch, pinLine(launch.shrine));
  if (!(LAUNCH_CAPS as readonly string[]).includes(launch.launchCap)) {
    return new SpiritRefusal("launch-cap-unknown", `launch-cap-unknown: the summons names the launch cap "${launch.launchCap}", and this house holds ${LAUNCH_CAPS.join(", ")}; nothing started. Name one: \`${again} launch-cap=${DEFAULT_LAUNCH_CAP}\``, 4);
  }
  if (!(STREAM_KINDS as readonly string[]).includes(launchKind(launch))) {
    return new SpiritRefusal("launch-kind-unknown", `launch-kind-unknown: the summons names the stream kind "${launchKind(launch)}", and a stream runs as ${STREAM_KINDS.join(" or ")}; nothing started. Name one: \`${again} kind=thought\``, 4);
  }
  const model = launchModel(launch);
  if (model !== null && !MODEL_SLUG.test(model)) {
    return new SpiritRefusal("launch-model-malformed", `launch-model-malformed: the summons names a model no launch cap takes as a slug; nothing started. Name one: \`${again} model=<slug>\``, 4);
  }
  const tools = paramOf(launch, "allowed-tools");
  if (tools !== null && !ALLOWED_TOOLS.test(reachWords(tools).rules)) {
    return new SpiritRefusal("launch-allowed-tools-malformed", `launch-allowed-tools-malformed: the summons names allowed tools no launch cap takes as comma-joined rules (\`Tool\` or \`Tool(spec)\`, a leading \`${REACH_WIDENS}\` to widen the guest's reach); nothing started. Name them: \`${again} allowed-tools='Bash(lares:*)'\` (or leave the param out for the guest's reach)`, 4);
  }
  for (const key of ["workdir", "log"] as const) {
    const path = paramOf(launch, key);
    if (path !== null && !HOST_PATH.test(path)) {
      return new SpiritRefusal("launch-path-malformed", `launch-path-malformed: the summons names a ${key} no host takes as one absolute path with no blank; nothing started. Name one: \`${again} ${key}=/absolute/path\``, 4);
    }
  }
  return null;
}

/** The one line a launch cap carries for this launch. */
export const wakeLine = (launch: SummonLaunch): string => wakeLineOf(launch, pinLine(launch.shrine), launch.face);

/** The edge a summons lands before the launch: which stream (pet, bearing, address), and the launch its entry carries (pin, offerer, face, params). */
export function edgeWrite(launch: SummonLaunch): { uri: string; hash: string; fields: Record<string, string> } {
  const hash = launchHashOf(launch);
  return {
    uri: summonsOf(hash), hash,
    fields: {
      tags: SUMMONS_TAG, pet: launch.pet, bearing: launch.bearing, address: launch.address, instance: launch.instance, "launch-hash": hash, ...launchFields(launch),
      description: `summons: ${launch.offerer} → ${launch.address} under ${launch.shrine.uri}@${launch.shrine.hash.slice(0, 12)}`,
    },
  };
}

export interface SummonsEdge { readonly uri: string; readonly launchHash: string; readonly shrine: string; readonly offerer: string; readonly pet: string; readonly bearing: string; readonly address: string; readonly launched: string | null; readonly handback: string | null }
/** The edge read off its record; null where none stands. */
export function edgeRead(uri: string, fields: Readonly<Record<string, string>>): SummonsEdge | null {
  if (fields["launch-hash"] === undefined) return null;
  return { uri, launchHash: fields["launch-hash"], shrine: fields["shrine"] ?? "", offerer: fields["offerer"] ?? "", pet: fields["pet"] ?? "", bearing: fields["bearing"] ?? "", address: fields["address"] ?? "", launched: fields["launched"] || null, handback: fields["handback"] || null };
}

/**
 * WHAT A WAKE UNDER A PINNED SHRINE HANDS THE INSTANCE AHEAD OF ITS CARD (om → ah → hum): the pin, the seed's read, the shrine's
 * intent slots as the one command that opens each, the launch it rides (from its own `summoned` entry, where one stands), and
 * the close and the hand-back it owes.
 */
export function shrineWakeLines(tag: StreamTag, shrine: ShrinePin, launch: SummonLaunch | null, face: number | null): string {
  const faceArg = face === null ? "" : ` face=${face}`;
  const slot = (name: string): string => `lares get title=${shq(shrine.uri)} recipe=default${faceArg} slot='${name}' aperture=arc`;
  const who = launch === null ? `${tag.pet} on ${tag.bearing}` : `${tag.pet} (${launch.address})`;
  return [
    `shrine: ${pinLine(shrine)} · you wake as ${who}${launch === null ? "" : `, offered by ${launch.offerer}`}${face === null ? "" : ` · face h${face}`}${launch === null || launchModel(launch) === null ? "" : ` · model ${launchModel(launch)}`}`,
    `om (the seed, then the card below): lares get title=lar:///ha.ka.ba/lares/api/noosphere-boot recipe=default${faceArg} aperture=arc`,
    `environment: lares get title=${MEMORY_PREFIX}state/operator-environment recipe=default${faceArg}`,
    ...["#/orders", "#/open", "#/attention", "#/grant", "#/carry-shape"].map((name) => `${name.slice(2)}: ${slot(name)}`),
    ...(launch === null ? [`launch: no summoned entry stands on ${tag.pet} for this pin on ${tag.bearing}`] : [
      `reach: ${launchReach(launch).split(",").join(" ")}`,
      ...Object.entries(launch.params).filter(([key]) => key !== "allowed-tools").map(([key, value]) => `${key}: ${value}`),
    ]),
    `close (the hum): before you end, write the shrine's #/open slot (what you touched, what tested green, what stays open): lares spirit ah ${tag.pet} slot='#/open' add=<line>${faceArg}`,
    `hand back: land the record, then: lares spirit handback ${tag.pet} bearing=${tag.bearing} record=<uri>${faceArg}`,
  ].join("\n");
}
