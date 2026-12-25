/**
 * The ingest gesture (`lares-cli/src`) types its tree through `@lararium/node`'s built declarations; a rig builds
 * its tree from `src`. One class at run time (the vitest alias), two to the compiler (private fields), so the tree
 * crosses here.
 */
import type { scanSource } from "../../../lares-cli/src/ingest-core.js";
import type { SyncedTree } from "../../src/synced-tree.js";

export const cliTree = (tree: SyncedTree): Parameters<typeof scanSource>[3] =>
  tree as unknown as Parameters<typeof scanSource>[3];
