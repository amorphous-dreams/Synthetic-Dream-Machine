/**
 * rite-keep — the keep rite's vessel half: the house reads the cut across its owner trees and spends a return of the keep lei
 * at that cut.
 *
 * Each owner root `faces/<pet>/` and `realms/<pet>/` holds its own git history, and each names its own off-machine copy by
 * its `origin` remote (`@lararium/node` `keep-trees.ts`). The keep carries those trees; the host half pushes them. A tree that
 * names no `origin` stands UNBACKED: the keep names it and carries the rest.
 *
 * THE LEI CARRIES THE GRANT. The operator strings a keep lei for the workspace by hand, under the ward
 * (`lares lei kui rite=keep branch=<workspace> returns=<n>`); each keep that moves spends one return, and no seat keeps
 * without one. The workspace names the lei's line and holds the device sessions the host half mirrors (`./keep-sessions.ts`).
 * The rite runs behind two ports, in one order:
 *
 *   1. the name     the workspace's name, judged by its grammar before anything reads
 *   2. lei-show     IN THE VESSEL: the keep line for this workspace; a line with no standing lei refuses here, before any cut
 *   3. the cut      the owner trees read off disk (`keepTreesOf`), and the sha-256 over each backed tree's `<rel> <commit>`
 *   4. the standing every backed tree's tracking ref already holds its commit: the keep owes no push, and nothing spends
 *   5. rite-begin   IN THE VESSEL: the begin names the cut; the vessel derives the cut from the trees itself, refuses a cut
 *                   the trees never derived, returns the keep lei at that cut and rests the guest half of a tessera
 *
 * THE HOST HALF pushes each backed tree and lands the tessera at the cut (`lares rite land tessera=<id> head=<cut>`).
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { WORKSPACE_NAME_RE } from "@lararium/mesh/workspace-name";
import { backedTrees, keepCutOf, treesStandPushed, unbackedTrees, type KeepTree } from "@lararium/node";
import type { RiteVerbAnswer } from "./rite-kukulu.js";
import { faceWho } from "@lararium/mesh/face-who";

export const RITE_KEEP = "keep";

/**
 * A refusal's message, led by its code ONCE: a message handed on from an entry or a nested line already leads with the code it
 * refused by (`vessel-locked: …`), so it rides as it came.
 */
export const codedMessage = (code: string, message: string): string => (message.startsWith(`${code}: `) ? message : `${code}: ${message}`);

/** A refusal the keep raises by name; the message carries the cure. */
export class KeepRefused extends Error {
  override readonly name = "KeepRefused";
  constructor(readonly code: string, message: string) { super(codedMessage(code, message)); }
}

export interface KeepPorts {
  /** One store entry, answered by the vessel that stands. */
  entry(verb: "lei-show" | "rite-begin" | "rite-receipts", args: Record<string, unknown>): Promise<RiteVerbAnswer>;
  /** The owner trees as the disk holds them now (`keepTreesOf` over the house root). */
  trees(): readonly KeepTree[];
  /**
   * The faces the house holds (the custody door's census): those standing open, whose keep line the keep's face reads beside h0,
   * and those standing shut, where a keep lei may stand unseen. Absent: h0 alone, and none shut.
   */
  houseFaces?(): Promise<HouseFaces>;
}

/** The faces the house holds, by handle index: the lit set and the faces that stand shut. */
export interface HouseFaces { readonly open: readonly number[]; readonly shut: readonly number[] }

/** How the keep came by its face: the line named it, or it acts as the keep's face, one per house. */
export type KeepFaceBy = "named" | "keep";
/** The keep's face where no face holds a keep line yet: h0, where a house strings its first. */
export const KEEP_FACE_DEFAULT = 0;
/** The line a keep's answer says about its face, where it acts as the keep's face. */
export const keepFaceLine = (face: number): string => `acting as ${faceWho(face)}, the keep's face`;

/** A keep line held at a face: a lei standing there, or a chain that face strung (a tip a restring follows). */
export function lineHeld(line: RiteVerbAnswer | null): boolean {
  if (line === null || !line.ok) return false;
  const lei = (line.output["lei"] ?? {}) as { standing?: unknown; after?: unknown; tip?: unknown };
  return lei.standing === true || (typeof lei.after === "string" && lei.after !== "") || (typeof lei.tip === "string" && lei.tip !== "");
}

/**
 * THE KEEP'S FACE, ONE PER HOUSE: the keep backs up the house, so its lei stands once, as one face, whoever wears. That face
 * is the one whose keep line already stands (read at h0 first, then each other face standing open, ascending), else h0. No
 * config key and no environment name chooses it: the standing lei does. Answers the face and the line read there (null where
 * nothing read at h0 either), so the caller reads no line twice, and `unread`: each face whose line the door would not answer
 * (the chore gate reads a line only as the daemon mount), where a keep lei may stand unseen.
 */
export async function keepFaceOf(show: (face: number) => Promise<RiteVerbAnswer>, open: readonly number[]): Promise<{ readonly face: number; readonly line: RiteVerbAnswer | null; readonly unread: readonly number[] }> {
  const order = [KEEP_FACE_DEFAULT, ...[...new Set(open)].filter((f) => f !== KEEP_FACE_DEFAULT).sort((a, b) => a - b)];
  let first: RiteVerbAnswer | null = null;
  const unread: number[] = [];
  for (const face of order) {
    const line = await show(face);
    if (face === KEEP_FACE_DEFAULT) first = line;
    if (lineHeld(line)) return { face, line, unread };
    if (!line.ok) unread.push(face);
  }
  return { face: KEEP_FACE_DEFAULT, line: first, unread };
}

/** The refusal a keep line that stands no lei throws: its own code, and the hand's cure (the same returns, the same face, no cid). */
export function keepLeiRefused(name: string, lei: { readonly refusal?: string; readonly returns?: unknown } | undefined, face: number): KeepRefused {
  return new KeepRefused(`lei-${lei?.refusal ?? "absent"}`, `no keep lei stands for the workspace "${name}" (${lei?.refusal ?? "absent"}); the hand strings one: \`lares lei kui rite=keep branch=${name} returns=${typeof lei?.returns === "number" ? lei.returns : "<n>"} face=${face}\``);
}

/**
 * THE HOST'S EARLY READ of the keep line (`lares lei show rite=keep branch=<name> [face=N]`, one face's `{ lei }` or
 * every open face's `{ faces: [{ face, lei }] }`): the refusal a spent or absent lei earns, or null where a lei stands or the
 * vessel half must decide (no line held anywhere and no face named: a lei may stand on a face the read never saw).
 */
export function keepLeiGate(read: RiteVerbAnswer, name: string, named?: number): KeepRefused | null {
  if (!read.ok) return null;
  type Lei = { standing?: unknown; after?: unknown; tip?: unknown; refusal?: string; returns?: unknown };
  const entries = Array.isArray(read.output["faces"])
    ? (read.output["faces"] as { face?: unknown; lei?: Lei }[]).map((f) => ({ face: typeof f.face === "number" ? f.face : KEEP_FACE_DEFAULT, lei: f.lei }))
    : [{ face: named ?? (typeof read.output["face"] === "number" ? read.output["face"] : typeof (read.output["lei"] as { face?: unknown } | undefined)?.face === "number" ? (read.output["lei"] as { face: number }).face : KEEP_FACE_DEFAULT), lei: read.output["lei"] as Lei | undefined }];
  if (entries.some((r) => r.lei?.standing === true)) return null;
  const held = (l: Lei | undefined): boolean => (typeof l?.after === "string" && l.after !== "") || (typeof l?.tip === "string" && l.tip !== "");
  const at = named !== undefined ? entries.find((r) => r.face === named) : entries.find((r) => held(r.lei));
  return at === undefined ? null : keepLeiRefused(name, at.lei, at.face);
}

/** An entry refused at the door's chore gate names whose act the keep is. */
function keepEntryRefused(r: { readonly code: string; readonly message: string }, face: number): KeepRefused {
  return new KeepRefused(r.code, r.code === "chore-face-not-mounted"
    ? `${r.message}; the keep belongs to the operator's hand: wear ${faceWho(face)} at the operator's own terminal (\`lares wear ${face}\`), then run \`lares rite keep\``
    : r.message);
}

export interface KeepOptions { readonly workspace: string; readonly face?: number }

/** The face a keep acted as, where it named one or the mount answered one. */
export type KeepFace = { readonly face?: number; readonly faceBy?: KeepFaceBy };

/** What every keep answers: its workspace, its cut, the trees it carries and the trees that name no `origin`. */
type KeepReading = { readonly workspace: string; readonly cut: string; readonly trees: readonly string[]; readonly unbacked: readonly string[] };

export type KeepResult = KeepFace & KeepReading & (
  | { readonly kept: true; readonly tessera: string; readonly lei: string; readonly n: number }
  | { readonly kept: false; readonly standing: true; readonly granted?: true }
  /** A STANDING GRANT licensed this keep: nothing spends, nothing begins, and git's own refs witness what moved. */
  | { readonly kept: false; readonly standing: false; readonly granted: true }
  | { readonly kept: false; readonly standing: false; readonly granted?: undefined; readonly owed: string });

/** The workspace a name spells, or a refusal by name: the lei's line and the sessions' home both read it. */
export function keepLineName(name: string): string {
  if (typeof name !== "string" || !WORKSPACE_NAME_RE.test(name) || name === "." || name === "..") throw new KeepRefused("keep-workspace-malformed", `${JSON.stringify(name)} names no workspace (lower-case letters, digits, '.', '_' and '-')`);
  return name;
}

export async function riteKeep(ports: KeepPorts, opts: KeepOptions): Promise<KeepResult> {
  const name = keepLineName(opts.workspace);
  // THE FACE THE KEEP ACTS AS: the one the line names, else the keep's face, one per house (the face whose keep lei stands,
  // else h0), whoever wears. THE LINE FIRST: with no lei standing, nothing reads the trees.
  const show = (at: number): Promise<RiteVerbAnswer> => ports.entry("lei-show", { rite: RITE_KEEP, branch: name, face: at });
  let acting: KeepFace;
  let line: RiteVerbAnswer;
  /** Faces where a keep lei may stand unseen: shut ones, and open ones whose line the door would not read. */
  let unseen: { readonly shut: readonly number[]; readonly unread: readonly number[] } = { shut: [], unread: [] };
  if (opts.face !== undefined) {
    acting = { face: opts.face, faceBy: "named" };
    line = await show(opts.face);
  } else {
    const house = ports.houseFaces ? await ports.houseFaces() : { open: [], shut: [] };
    const keep = await keepFaceOf(show, house.open);
    acting = { face: keep.face, faceBy: "keep" };
    line = keep.line ?? await show(keep.face);
    if (!lineHeld(keep.line)) unseen = { shut: house.shut, unread: keep.unread.filter((f) => f !== keep.face) };
  }
  // A LEI THE KEEP CANNOT SEE: none read standing while a face stands shut, or its line went unread; name it, string nothing.
  if (unseen.shut.length > 0 || unseen.unread.length > 0) {
    const where = [
      ...(unseen.shut.length > 0 ? [`a face not open (${unseen.shut.map((f) => faceWho(f)).join(", ")})`] : []),
      ...(unseen.unread.length > 0 ? [`a face not read (${unseen.unread.map((f) => faceWho(f)).join(", ")})`] : []),
    ].join(" or ");
    throw new KeepRefused("keep-lei-unseen", `no keep lei read standing for the workspace "${name}", and a keep lei may stand on ${where}: open that face and wear it, then run \`lares rite keep face=N\`; string a new lei only once every face reads none`);
  }
  if (!line.ok) throw keepEntryRefused(line, acting.face!);
  const lei = line.output["lei"] as { standing?: boolean; refusal?: string; reach?: string } | undefined;
  // A SPENT LINE NAMES ITS OWN REFILL: the same returns as the lei that ran out, the same face, and no cid (a kui follows the tip itself).
  if (lei?.standing !== true) throw keepLeiRefused(name, lei, acting.face!);

  // THE CUT across the backed trees, read off disk; a standing cut (every backed tree pushed) spends nothing.
  const trees = ports.trees();
  const reading: KeepReading = { workspace: name, cut: keepCutOf(trees), trees: backedTrees(trees).map((t) => t.rel), unbacked: unbackedTrees(trees).map((t) => t.rel) };
  if (treesStandPushed(trees)) return { kept: false, standing: true, ...reading, ...acting, ...(lei.reach === "standing" ? { granted: true } : {}) };
  if (lei.reach === "standing") return { kept: false, standing: false, granted: true, ...reading, ...acting };
  // A RETURN ALREADY SPENT AT THIS CUT rides again: a keep whose push refused left its tessera red at this workspace and cut, so
  // the keep that follows pushes and lands that tessera, and spends nothing new.
  const receipts = await ports.entry("rite-receipts", { rite: RITE_KEEP, branch: name, face: acting.face! });
  if (!receipts.ok) throw keepEntryRefused(receipts, acting.face!);
  const red = (receipts.output["conferre"] as { red?: readonly { tessera?: unknown; rite?: unknown; red?: unknown; branch?: unknown; head?: unknown }[] } | undefined)?.red ?? [];
  const owed = red.find((t) => t.rite === RITE_KEEP && t.red === "landed-absent" && t.branch === name && t.head === reading.cut);
  if (owed !== undefined) return { kept: false, standing: false, owed: String(owed.tessera), ...reading, ...acting };
  // THE VESSEL DERIVES THE CUT ITSELF at the begin, so a return never rests on a cut this seat alone heard.
  const begun = await ports.entry("rite-begin", { rite: RITE_KEEP, branch: name, head: reading.cut, face: acting.face! });
  if (!begun.ok) throw keepEntryRefused(begun, acting.face!);
  return { kept: true, ...reading, tessera: String(begun.output["tessera"]), lei: String(begun.output["lei"]), n: Number(begun.output["n"]), ...acting };
}
