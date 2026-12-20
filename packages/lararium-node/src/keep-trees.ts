/**
 * keep-trees — THE TREES THE KEEP CARRIES OFF THE MACHINE (ruling 2026-12-13, the authored trees back up to private repos): each
 * owner root `faces/<pet>/` and `realms/<pet>/` holds its own git history (the commit seams in `watch-core.ts` write it), and
 * each tree names its own off-machine copy by its `origin` remote. The keep pushes every tree that names one and names each
 * tree that names none as UNBACKED; an unbacked tree never stops the others.
 *
 * This reads `.git` as files and never runs git, so the vessel (whose image carries no git binary) and the host read one answer
 * off the same disk: the branch HEAD names, the commit that branch holds, the `origin` url, and the commit the last push left
 * at `refs/remotes/origin/<branch>`.
 *
 * THE KEEP'S CUT names one point across the backed trees: the sha-256 over each backed tree's `<rel> <commit>` line, sorted by
 * rel. The vessel derives it itself from the disk when a keep spends its lei, so a return never rests on a cut its spender chose.
 * A tree whose tracking ref already holds its commit stands PUSHED; where every backed tree stands pushed, the keep owes nothing.
 *
 * THE OFFERINGS FOLD RIDES THE CUT (lar:///offering.folds.at-kairos): a realm's `refs/offerings` (`offering.ts`, the one commit
 * carrying every body offered there) joins its tree's cut line where it stands, and the tree stands pushed only once its origin's
 * last-heard fold (`refs/remotes/origin/offerings`, laid by the host half after the push) names it. So a fold moves the cut, the
 * keep spends a return for it, and the host half carries it; a tree with no fold keeps the cut line it always read.
 * Held pins likewise join the cut and use local last-pushed markers; staging pins never leave the device. The markers do not
 * establish exclusive remote ownership, so the keep does not delete remote pins on release.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { FACES_PROJECTION_DIR, REALMS_PROJECTION_DIR, faceSegmentRefusal } from "./bag-paths.js";

/** One owner tree as the keep reads it off disk. */
export interface KeepTree {
  /** Its place under the house root, posix: `faces/<pet>` or `realms/<pet>`. */
  readonly rel: string;
  readonly dir: string;
  /** The branch HEAD names; null where HEAD stands detached. */
  readonly branch: string | null;
  /** The commit HEAD reaches; null where the branch holds no commit yet. */
  readonly head: string | null;
  /** The url its `origin` remote names; null where it names none (an unbacked tree). */
  readonly origin: string | null;
  /** The commit `refs/remotes/origin/<branch>` holds, as the last push or fetch left it; null where none stands. */
  readonly pushed: string | null;
  /** The offerings fold commit `refs/offerings` names; null where no fold stands. */
  readonly offerings: string | null;
  /** The fold the origin last heard, `refs/remotes/origin/offerings`; null where it heard none. */
  readonly offeringsHeard: string | null;
  /** Held pins and the last values this device carried to origin. */
  readonly held: readonly { ref: string; oid: string; heard: string | null }[];
}

const OID = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
const read = (p: string): string | null => { try { return readFileSync(p, "utf8"); } catch { return null; } };
const isDir = (p: string): boolean => { try { return statSync(p).isDirectory(); } catch { return false; } };
const names = (dir: string): string[] => { try { return readdirSync(dir).sort(); } catch { return []; } };

/** The git dir a work tree's `.git` names: the directory itself, or the one a `gitdir:` file points at. */
function gitDirOf(tree: string): string | null {
  const dot = join(tree, ".git");
  if (isDir(dot)) return dot;
  const text = read(dot);
  const m = text === null ? null : /^gitdir:\s*(.+?)\s*$/m.exec(text);
  if (m === null) return null;
  return isAbsolute(m[1]!) ? m[1]! : resolve(tree, m[1]!);
}

/** The commit one ref names: its loose file, else its line in `packed-refs`; null where neither holds it. */
export function refOid(gitDir: string, ref: string): string | null {
  const loose = read(join(gitDir, ...ref.split("/")))?.trim() ?? null;
  if (loose !== null && OID.test(loose)) return loose;
  for (const line of (read(join(gitDir, "packed-refs")) ?? "").split("\n")) {
    const [oid, name] = line.trim().split(" ");
    if (name === ref && oid !== undefined && OID.test(oid)) return oid;
  }
  return null;
}

/** Enumerate loose and packed refs, with loose refs taking precedence. */
function refsUnder(gitDir: string, prefix: string): string[] {
  const found = new Set<string>();
  for (const line of (read(join(gitDir, "packed-refs")) ?? "").split("\n")) {
    const name = line.split(" ")[1];
    if (name?.startsWith(prefix)) found.add(name);
  }
  function walk(dir: string, ref: string): void {
    for (const name of names(dir)) {
      const path = join(dir, name), child = `${ref}/${name}`;
      if (isDir(path)) walk(path, child); else found.add(child);
    }
  }
  walk(join(gitDir, ...prefix.replace(/\/$/, "").split("/")), prefix.replace(/\/$/, ""));
  return [...found].sort();
}

/** The url `[remote "<name>"]` holds in a git config, or null. */
export function remoteUrl(gitDir: string, name = "origin"): string | null {
  let inside = false;
  for (const raw of (read(join(gitDir, "config")) ?? "").split("\n")) {
    const line = raw.trim();
    if (line.startsWith("[")) { inside = line.replace(/\s+/g, " ") === `[remote "${name}"]`; continue; }
    const m = inside ? /^url\s*=\s*(.+)$/.exec(line) : null;
    if (m !== null) return m[1]!.trim();
  }
  return null;
}

/** One tree's reading, or null where no git history stands at `dir`. */
export function keepTreeAt(dir: string, rel: string): KeepTree | null {
  const gitDir = gitDirOf(dir);
  if (gitDir === null) return null;
  const headText = (read(join(gitDir, "HEAD")) ?? "").trim();
  const sym = /^ref:\s*(refs\/heads\/.+)$/.exec(headText);
  const branch = sym === null ? null : sym[1]!.slice("refs/heads/".length);
  const head = sym === null ? (OID.test(headText) ? headText : null) : refOid(gitDir, sym[1]!);
  const origin = remoteUrl(gitDir);
  const pushed = origin === null || branch === null ? null : refOid(gitDir, `refs/remotes/origin/${branch}`);
  const offerings = refOid(gitDir, "refs/offerings");
  const offeringsHeard = origin === null ? null : refOid(gitDir, "refs/remotes/origin/offerings");
  const held = refsUnder(gitDir, "refs/held/").filter((ref) => !ref.startsWith("refs/held/staging/")).flatMap((ref) => {
    const oid = refOid(gitDir, ref);
    return oid === null ? [] : [{ ref, oid, heard: origin === null ? null : refOid(gitDir, `refs/lares/keep-held/${ref.slice("refs/held/".length)}`) }];
  });
  return { rel, dir, branch, head, origin, pushed, offerings, offeringsHeard, held };
}

/**
 * EVERY OWNER TREE under the house root `root`: each `faces/<pet>/` then each `realms/<pet>/` holding a git history, by name. A
 * folder whose name the pet grammar refuses, or one with no history, reads as none.
 */
export function keepTreesOf(root: string): KeepTree[] {
  const out: KeepTree[] = [];
  for (const kind of [FACES_PROJECTION_DIR, REALMS_PROJECTION_DIR]) {
    for (const pet of names(join(root, kind))) {
      if (faceSegmentRefusal(pet) !== null || !isDir(join(root, kind, pet))) continue;
      const tree = keepTreeAt(join(root, kind, pet), `${kind}/${pet}`);
      if (tree !== null) out.push(tree);
    }
  }
  return out;
}

/** The trees that name an `origin`: the ones the keep pushes. */
export const backedTrees = (trees: readonly KeepTree[]): KeepTree[] => trees.filter((t) => t.origin !== null);
/** The trees that name no `origin`: the ones the keep names unbacked. */
export const unbackedTrees = (trees: readonly KeepTree[]): KeepTree[] => trees.filter((t) => t.origin === null);

/** THE KEEP'S CUT: the sha-256 (64 hex) over each backed tree's `<rel> <commit>` line (`<rel> <commit> <fold>` where an offerings
 *  fold stands), sorted by rel. */
export function keepCutOf(trees: readonly KeepTree[]): string {
  const lines = backedTrees(trees).map((t) => `${t.rel} ${t.head ?? "-"}${t.offerings !== null ? ` ${t.offerings}` : ""}${(t.held ?? []).map((h) => ` ${h.ref} ${h.oid}`).join("")}\n`).sort();
  return createHash("sha256").update(lines.join("")).digest("hex");
}

/** Whether a backed tree owes its origin a branch, offerings fold, or held pin. */
export const treeOwesPush = (t: KeepTree): boolean => (t.head !== null && t.pushed !== t.head) || (t.offerings !== null && t.offeringsHeard !== t.offerings) || (t.held ?? []).some((h) => h.oid !== h.heard);

/** Whether every backed tree's tracking ref already holds its commit and its fold: the keep then owes no push. */
export function treesStandPushed(trees: readonly KeepTree[]): boolean {
  return backedTrees(trees).every((t) => !treeOwesPush(t));
}
