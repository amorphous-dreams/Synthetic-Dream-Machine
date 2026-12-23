/**
 * main-clone — the main clone a tree belongs to, asked of git. It stands alone so a caller on a quick path (the aho's child
 * resolver) reads it without loading the reality tunnel's catalog.
 */
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { basename, dirname } from "node:path";

/**
 * The main clone a tree belongs to: the parent of git's common dir, or the tree itself. A common dir that no `.git` names (a
 * bare repository's own dir, as the forge's mirror holds for every pin and bench it cuts) has no tree above it, so the tree
 * handed in stands as its own clone; the forge's lares door once resolved its child against the mirrors' parent there
 * (lar:///ha.ka.ba/kina/forge-door-resolves-no-child).
 */
export function mainCloneOf(root: string): string {
  try {
    // A leaked git env (a hook's GIT_DIR and its kin) would answer for another repository; the tree handed in decides.
    const env = { ...process.env };
    for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE"]) delete env[k];
    const common = execFileSync("git", ["-C", root, "rev-parse", "--path-format=absolute", "--git-common-dir"], {
      encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], env,
    }).trim();
    return basename(common) === ".git" ? realpathSync(dirname(common)) : realpathSync(root);
  } catch {
    return realpathSync(root);
  }
}
