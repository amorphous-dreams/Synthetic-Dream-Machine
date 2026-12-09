/**
 * seat-card — THE BENCH CARRIES THE SEAT (lar:///ha.ka.ba/kahua/memory/work/seat-by-intent#/the-bench-carries-the-seat).
 *
 * A Lar binds to a place: every body (a Codex seat, a `claude -p` lane, an Agent-tool arm) works inside a bench, so the bench
 * holds the seat's card at `<bench>/.lares/seat`, and the wiki holds its mirror at `seat/<pet>/<n>` on the memory stage.
 * `lares spirit seat` writes the card; every `lares` call walks up from its working directory to the card and stamps the
 * seat's `work=`, floor `holder=` and msg `stream=`; `lares spirit handback` revokes it.
 *
 * The card binds to its bench path: a card whose `bench` names another directory than the one holding its `.lares` (a copied
 * tree, a moved worktree) seats nobody, and the walk says why. One bench holds one seat at a time.
 *
 * The card reads as `name: value` lines, the `.tid` header grammar, so a hand reads it with `cat` and a diff reads it line by
 * line. Pure over the reader a caller hands it, apart from `liveSeatFs`.
 */
import { FORGE_BRANCH, stageTitleOf } from "@lararium/mesh/stage-roots";
import { omLine } from "@lararium/mesh/spirit-summons";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

/** Where a bench keeps its card, relative to the bench. */
export const SEAT_DIR = ".lares";
export const SEAT_FILE = "seat";
/** The bodies a seat can wake in. */
export const SEAT_BODIES = ["codex", "claude-cli", "agent"] as const;
export type SeatBody = (typeof SEAT_BODIES)[number];
/** Where the wiki mirrors each card: the memory stage's seat class. */
export const SEAT_STAGE = stageTitleOf("seat/");
/** Where a seat's work doc stands, by its slug. */
export const WORK_STAGE = FORGE_BRANCH;

export interface SeatCard {
  /** `<pet>#<n>`: the instance, its stream and its floor holder all read this tag. */
  readonly instance: string;
  readonly pet: string;
  readonly n: string;
  /** The work doc the seat carries, as a `lar:` address. */
  readonly work: string;
  readonly body: SeatBody;
  /** The model the body reports (family/model/version as the harness names it), or `unreported`. */
  readonly model: string;
  /** The absolute bench path this card binds to. */
  readonly bench: string;
  readonly branch: string;
  readonly stream: string;
  readonly holder: string;
  /** The Spirit's shrine the seat wakes under, pinned by its canonical hash: `<uri>@<hash>`. */
  readonly shrine: string;
  /** How many agents the arm admits at once (a whole number, 1 to `DEPTH_CEILING`); each agent's runs carry the arm's holder. */
  readonly depth: string;
  /** The current an agent draws by default, `<family>/<model>`, or `auto` where the house picks per launch. No family binds the seat. */
  readonly current: string;
  /** The three-term bearing (`heading.angle.dynamic`) the slice faces; its Ha term joins the identity, Ka and Ba ride live. */
  readonly bearing: string;
  /** The Spirit's session address `lar://<pet>@<bench-name>/<bearing>`: the card's name (the instance tag stays a trace field). */
  readonly session: string;
  /** The grant slot of an agent address: the gesture (writer, reader, surveyor). */
  readonly gesture: string;
}

/** The gestures a grant names; the bench's one-writer law reads `writer` straight off the grant. */
export const GESTURES = ["writer", "reader", "surveyor"] as const;
export const DEFAULT_GESTURE = "writer";
const TERM = "[a-z0-9]+(?:-[a-z0-9]+)*";
/** The seed's root law: exactly three terms, each a word or hyphen-joined compound. */
export const BEARING = new RegExp(`^${TERM}\\.${TERM}\\.${TERM}$`);
export const defaultBearing = (pet: string): string => `${pet}.seated.carries`;
export const sessionOf = (pet: string, bench: string, bearing: string): string => `lar://${pet}@${basename(bench)}/${bearing}`;
/** An agent's address: the Spirit's with the gesture in the grant slot. */
export const agentOf = (card: Pick<SeatCard, "pet" | "bench" | "bearing" | "gesture">, gesture: string = card.gesture): string => `lar://${card.pet}:${gesture}@${basename(card.bench)}/${card.bearing}`;
/** The floor holder and ledger arm: `<pet>:<gesture>`. */
export const holderOf = (pet: string, gesture: string): string => `${pet}:${gesture}`;
/** The identity's Ha term: the bearing's first term. */
export const haOf = (bearing: string): string => bearing.split(".")[0] ?? "";

/**
 * THE ONE READ PATH from every name a caller may give onto the seat: its session or agent address, `<pet>:<gesture>`, or the
 * counters `<pet>#<n>` and `<pet>#<n>.<k>` (trace fields now, mapped here and nowhere else).
 */
export function seatNamed(card: Pick<SeatCard, "pet" | "n" | "bench" | "bearing" | "gesture" | "session">, word: string): boolean {
  // The bare pet names the bench's own seat: a bench carries one card, so the walk that found it already chose the instance.
  if (word === card.session || word === agentOf(card) || word === card.pet) return true;
  const m = /^lar:\/\/([^:@/]+)(?::([^@/]+))?@([^/]+)\//.exec(word);
  if (m) return m[1] === card.pet && m[3] === basename(card.bench) && haOf(word.slice(m[0].length).split("#")[0] ?? "") === haOf(card.bearing) && (m[2] === undefined || m[2] === card.gesture || (GESTURES as readonly string[]).includes(m[2]));
  if (gestureNamed(card, word) !== null) return true;
  const old = /^(.+)#([a-z0-9]+)(?:\.\d+)?$/.exec(word);
  return old !== null && old[1] === card.pet && old[2] === card.n;
}

/**
 * THE GESTURE A NAME CARRIES: `<pet>:<gesture>`, or an agent address with its grant slot filled, names one stream of the seat;
 * null where the word names none (a bare session, an old counter, another pet).
 */
export function gestureNamed(card: Pick<SeatCard, "pet" | "bench" | "bearing">, word: string): string | null {
  const grant = /^lar:\/\/([^:@/]+):([^@/]+)@([^/]+)\//.exec(word);
  const holder = /^([^:@/]+):([a-z]+)$/.exec(word);
  const [pet, gesture] = grant !== null && grant[3] === basename(card.bench) && haOf(word.slice(grant[0].length).split("#")[0] ?? "") === haOf(card.bearing) ? [grant[1], grant[2]] : holder !== null ? [holder[1], holder[2]] : [null, null];
  return pet === card.pet && (GESTURES as readonly string[]).includes(gesture ?? "") ? gesture! : null;
}

/** The most agents one arm admits at once. */
export const DEPTH_CEILING = 16;
/** The ley-line families a current names, each with the body that launches it. */
export const CURRENT_FAMILIES: Readonly<Record<string, SeatBody>> = { claude: "claude-cli", codex: "codex" };

const CARD_KEYS: readonly (keyof SeatCard)[] = ["instance", "pet", "n", "work", "body", "model", "bench", "branch", "stream", "holder", "shrine", "depth", "current", "bearing", "session", "gesture"];
/** A key whose empty value the card writes and reads as itself: a seat with no branch. */
const CARD_DEFAULTS: Readonly<Record<string, string>> = { branch: "", model: "unreported" };

export const seatMirrorOf = (pet: string, n: string): string => `${SEAT_STAGE}${pet}/${n}`;
/** A card's mirror on the memory stage, derived from its pet and instance (the card carries no copy). */
export const mirrorOf = (card: Pick<SeatCard, "pet" | "n">): string => seatMirrorOf(card.pet, card.n);
export const workOf = (slug: string): string => `${WORK_STAGE}${slug}`;
export const cardPathOf = (bench: string): string => join(bench, SEAT_DIR, SEAT_FILE);

/** The card's bytes: one `name: value` line per key, in one fixed order. */
export function cardText(card: SeatCard): string {
  return `${CARD_KEYS.map((key) => `${key}: ${String(card[key]).replace(/\s*\n\s*/g, " ")}`).join("\n")}\n`;
}

/** A card read back off its bytes; null where a key goes missing or the body names none the house wakes. */
export function readCard(text: string): SeatCard | null {
  const fields: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = /^([a-z]+):\s?(.*)$/.exec(line);
    if (m) fields[m[1]!] = m[2]!.trim();
  }
  for (const key of CARD_KEYS) if (!fields[key]) { const d = CARD_DEFAULTS[key]; if (d === undefined) return null; fields[key] = d; }
  if (!(SEAT_BODIES as readonly string[]).includes(fields["body"]!)) return null;
  return fields as unknown as SeatCard;
}

/** A steer's target as a bearing: the bearing itself, or the path of a session or agent address. Null where it reads as neither. */
export function bearingOfWord(word: string): string | null {
  const m = /^lar:\/\/[^/]+\/([^/#]+)/.exec(word);
  const bearing = m !== null ? m[1]! : word;
  return BEARING.test(bearing) ? bearing : null;
}

/**
 * A STEER (identity = pet + place + the bearing's Ha term): the same Ha turns the bearing in place (Ka and Ba ride live);
 * a new Ha reads as a new reach and answers a re-summon naming the new address, the card unchanged.
 */
export type Steer =
  | { readonly kind: "turned"; readonly card: SeatCard; readonly was: string }
  | { readonly kind: "same"; readonly card: SeatCard }
  | { readonly kind: "resummon"; readonly address: string };

export function steerCard(card: SeatCard, bearing: string): Steer {
  if (bearing === card.bearing) return { kind: "same", card };
  if (haOf(bearing) !== haOf(card.bearing)) return { kind: "resummon", address: sessionOf(card.pet, card.bench, bearing) };
  return { kind: "turned", was: card.bearing, card: { ...card, bearing, session: sessionOf(card.pet, card.bench, bearing) } };
}

/** Rewrite a standing card in place (the steer's turn); the bench must hold it. */
export function rewriteCard(card: SeatCard): void {
  writeFileSync(cardPathOf(card.bench), cardText(card));
}

/** The host reads a walk needs: a file's text, or null where none stands. */
export interface SeatFs { readonly read: (path: string) => string | null }
export const liveSeatFs: SeatFs = { read: (path) => { try { return readFileSync(path, "utf8"); } catch { return null; } } };

/** What a walk finds: the seat (its card and its bench), or a card that seats nobody and why. */
export type SeatFound =
  | { readonly kind: "seat"; readonly card: SeatCard; readonly bench: string }
  | { readonly kind: "stray"; readonly at: string; readonly why: string };

/**
 * Walk up from `cwd` to the nearest card. The first `.lares/seat` met decides: a card bound to its own bench seats; a card
 * that reads malformed or names another bench seats nobody, and says why. Null where no card stands above `cwd`.
 */
export function findSeat(cwd: string, fs: SeatFs = liveSeatFs): SeatFound | null {
  let dir = resolve(cwd);
  for (;;) {
    const at = cardPathOf(dir);
    const text = fs.read(at);
    if (text !== null) {
      const card = readCard(text);
      if (card === null) return { kind: "stray", at, why: `the card at ${at} reads malformed` };
      if (resolve(card.bench) !== dir) return { kind: "stray", at, why: `the card at ${at} binds to ${card.bench}, another bench than the one holding it` };
      return { kind: "seat", card, bench: dir };
    }
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

/** The env name a seated body carries: the path of its seat card (`<bench>/.lares/seat`), or of its stream's card beside it (`seat.<gesture>`). The launch paths set it; a hand call leaves it unset and walks the cwd. */
export const SEAT_CARD_ENV = "LARES_SEAT_CARD";

/**
 * The seat a call holds: the card `LARES_SEAT_CARD` names decides before the cwd walk (a body outside its bench keeps its seat);
 * an unset or blank name walks the cwd as hand use does. A named card that stands nowhere refuses, never falling back to the walk.
 */
export function seatHere(cwd: string, env: NodeJS.ProcessEnv = process.env, fs: SeatFs = liveSeatFs): SeatFound | null {
  const named = (env[SEAT_CARD_ENV] ?? "").trim();
  if (named === "") return findSeat(cwd, fs);
  const at = resolve(named);
  const text = fs.read(at);
  if (text === null) throw new Error(`seat-card-absent: ${SEAT_CARD_ENV} names ${at} and no card stands there, so this call refuses rather than walk the cwd. Unset it for hand use, or name the card your bench holds (\`<bench>/.lares/seat\`)`);
  const card = readCard(text);
  if (card === null) return { kind: "stray", at, why: `the card at ${at} (named by ${SEAT_CARD_ENV}) reads malformed` };
  const bench = dirname(dirname(at));
  if (resolve(card.bench) !== bench) return { kind: "stray", at, why: `the card at ${at} (named by ${SEAT_CARD_ENV}) binds to ${card.bench}, another bench than the one holding it` };
  return { kind: "seat", card, bench };
}

/** What a call stamps: the seat's work slug, floor holder and msg stream, or nobody (null) and the line that says so. */
export type SeatStamp = { readonly work: string; readonly holder: string; readonly stream: string; readonly mirror?: string } | { readonly nobody: string };

/**
 * WHAT A BEAT CARRIES (lar:///ha.ka.ba/lares/api/pono/weave#/hearing): a msg from a seated bench names its writer, the seat's
 * floor holder, so a crest slices it by family; a msg on the seat's own stream (named by instance, by bare pet, or not named)
 * also names the seat's record as `heard`, so the cursor moves to the beat once it lands. A beat on another stream moves no
 * cursor, and a value the call names wins. A stamp with no mirror carries neither.
 */
export function beatStamp(stamp: SeatStamp, given: { readonly stream?: unknown; readonly writer?: unknown; readonly heard?: unknown }): { writer?: string; heard?: string } {
  if ("nobody" in stamp || stamp.mirror === undefined) return {};
  const named = typeof given.stream === "string" ? given.stream.trim() : null;
  const own = named === null || named === "" || named === stamp.stream;
  return {
    ...(given.writer === undefined ? { writer: stamp.holder } : {}),
    ...(own && given.heard === undefined ? { heard: stamp.mirror } : {}),
  };
}

export function seatStamp(found: SeatFound | null, cwd: string): SeatStamp {
  if (found === null) return { nobody: `no seat card stands above ${cwd}, so this call stamps as nobody (a bench seats by \`lares spirit seat work=<slug> body=<body>\`)` };
  if (found.kind === "stray") return { nobody: `${found.why}, so this call stamps as nobody` };
  // A seated msg writes its Spirit's one stream, the pet (never `#<n>`); a body sharing the seat still beats as its own writer
  // (the card's holder), so a partner reads as a partner.
  return { work: found.card.pet, holder: found.card.holder, stream: found.card.pet, mirror: mirrorOf(found.card) };
}

/** Write the card into its bench (`dir` names where that bench stands on this side of a wall, when the card's own path reads another); a card already standing there refuses by the instance it seats. */
/**
 * A STREAM'S OWN CARD (lar:///ha.ka.ba/kahua/memory/work/last-close): a second stream sharing a seat (a joined reader, a hand
 * reader) carries the seat card with its own gesture in the grant slot, beside it at `<bench>/.lares/seat.<gesture>`; the seat's
 * own gesture keeps the seat card itself. LARES_SEAT_CARD names the one the body woke under, so the closing stream's identity
 * (`<pet>:<gesture>`) rides its session form and no second env name carries it.
 */
export const streamCardPathOf = (card: Pick<SeatCard, "bench" | "gesture">, gesture: string, dir: string = card.bench): string =>
  gesture === card.gesture ? cardPathOf(dir) : join(dir, SEAT_DIR, `${SEAT_FILE}.${gesture}`);
/** The seat card as one stream reads it: the grant slot and the holder name that stream's gesture. */
export const streamCardOf = (card: SeatCard, gesture: string): SeatCard => ({ ...card, gesture, holder: holderOf(card.pet, gesture) });
/** Write a stream's card beside the seat card (a re-join rewrites it); answers its path. The seat's own gesture writes nothing new. */
export function writeStreamCard(card: SeatCard, gesture: string, dir: string = card.bench): string {
  const at = streamCardPathOf(card, gesture, dir);
  if (gesture === card.gesture) return at;
  mkdirSync(dirname(at), { recursive: true });
  writeFileSync(at, cardText(streamCardOf(card, gesture)));
  return at;
}
/** A stream's card leaves once its stream closes; the seat card itself leaves only by `revokeCard`. */
export function revokeStreamCard(at: string): void {
  if (basename(at) !== SEAT_FILE) rmSync(at, { force: true });
}

export function writeCard(card: SeatCard, dir: string = card.bench): void {
  const at = cardPathOf(dir);
  if (existsSync(at)) throw new Error(`seat-standing: ${at} already holds a seat`);
  mkdirSync(dirname(at), { recursive: true });
  writeFileSync(at, cardText(card), { flag: "wx" });
}

/** Revoke the card: the file leaves its bench (the wiki mirror keeps the record). */
export function revokeCard(bench: string): void {
  rmSync(cardPathOf(bench), { force: true });
}

/**
 * WAKE IS ONE BUNDLE (seed-at-spawn's shape): the seed whole, the aim line, the seat's own om, the work doc, the environment, and
 * the exit's ah and hand-back. `text` holds the wake lines; `prompt` the words a body takes as its prompt; `argv` the launch
 * arguments after the binary (Codex: the seed as its instructions; `claude -p`: the seed as an appended system prompt), null for
 * an in-process Agent arm, whose prompt carries the seed verbatim ahead of the lines.
 */
export interface WakeBundle { readonly body: SeatBody; readonly text: string; readonly prompt: string; readonly argv: readonly string[] | null }

export function wakeBundle(card: SeatCard, seed: string, agent = 1, cardAt: string = cardPathOf(card.bench)): WakeBundle {
  if (!Number.isInteger(agent) || agent < 1 || agent > Number(card.depth)) throw new Error(`agent ${agent} stands outside the arm's depth ${card.depth}`);
  const trace = `${card.instance}.${agent}`;
  // The agent's grant reads its gesture: the pen goes to the writer, every agent past the first reads.
  const gesture = agent > 1 ? "reader" : card.gesture;
  const address = agentOf(card, gesture);
  // OPEN TENSION, never law: several agents writing one bench collide, and the operator has not ruled how they share writes.
  // Until the ruling lands, every agent past the first only reads the bench.
  const readOnly = agent > 1 ? `; agent ${agent} of ${card.depth} stands READ-ONLY on this bench (agent 1 holds the pen until the operator rules how agents share writes): read, run checks, hand findings back, write no tracked file` : "";
  const text = [
    `<<~ set lares=\`aim\` from=\`${address}\` to=\`${card.work}\` ooda-ha=\`5/declare-glyphs\` drift-ward=\`the work doc names the task and the bench carries the seat\`>>`,
    `export ${SEAT_CARD_ENV}=${cardAt}`,
    omLine({ pet: card.pet, bearing: card.bearing }, card.shrine),
    `lares get title=${card.work} form=text`,
    `lares get=${stageTitleOf("state/operator-environment")}`,
    `seat: ${address} (${card.body}) on ${card.bench}, bearing ${card.bearing}; every lares call inside the bench stamps as ${card.holder} (work, floor holder, msg stream ${card.pet})`,
    `trace ${trace}; depth ${card.depth}: up to ${card.depth} agents run at once in this arm, each drawing its own current (${card.current === "auto" ? "the house picks" : `default ${card.current}`}); every floor run of every agent carries holder=${card.holder}${readOnly}`,
    `comms via TiddlyWiki: hear your stream from your own cursor, never a fixed tail: lares get filter='[lares.heard[${card.pet}],[${mirrorOf(card)}]]' (the whole unread: [lares.since[${card.pet}],[${mirrorOf(card)}]]); each beat moves the cursor, and before the close answer every partner finding: lares get filter='[lares.unanswered[${card.pet}],[${mirrorOf(card)}]]'`,
    `true your own bearing from your slice at your first act: lares spirit om ${card.pet} bearing=<heading.angle.dynamic> (the same Ha turns it; a new Ha re-summons)`,
    `leave the bench: lares spirit ah ${card.pet} slot='#/entry' add='<one lesson, as ${address}>', then hand back from inside it: lares spirit handback file=-`,
  ].join("\n");
  if (card.body === "codex") return { body: card.body, text, prompt: text, argv: ["exec", "-c", `instructions=${JSON.stringify(seed)}`, "-c", 'approval_policy="never"', "--skip-git-repo-check", "-s", "danger-full-access", "-C", card.bench, text] };
  if (card.body === "claude-cli") return { body: card.body, text, prompt: text, argv: ["--append-system-prompt", seed, "-p", text] };
  return { body: card.body, text, prompt: `${seed}\n\n${text}`, argv: null };
}
