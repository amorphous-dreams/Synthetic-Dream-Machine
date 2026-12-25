/**
 * settled-mark — THE CLOSING COMMIT NAMES THE HISTORY ITS FILES WERE DRAWN FROM.
 *
 * Three histories meet at a mirror: the wiki holds what stands, the document holds everything that led here, and git holds what
 * each sitting left on disk. A sitting's close writes every change, then commits. That commit carries one line per bag it settled:
 * the document (by digest, since a document's own id opens it), the heads its files say, and the digest of the code and settings that
 * drew them. The next start reads the nearest such line from git and looks only at the titles the document moved since.
 *
 * NOTHING ELSE VOUCHES. Another document, heads this document never held, or a render that changed answers no mark, and the start
 * looks at every carrier. THE COMMIT HOLDS THE FILES TOO: a file that differs from the naming commit (a hand's edit while the house
 * slept, a checkout, an amend, a revert) names itself (`filesMovedSince`), and its carrier gets a look; so whichever commit answers
 * across a merge, its heads and its files speak of one moment.
 *
 * AN EDIT OF CANON OUTLIVES ITS HOUSE. A layer that lies over the house's canon names one thing more: the floor its files were drawn
 * over (`canon`, the floor's CID). A house founded again reads the folder in and asks that name where each slot began (`canonDrawnOver`).
 */

import { resolve } from "node:path";
import { LARARIUM_DOC_URI } from "@lararium/mesh/lar-uris";
import { workingLayerOfCanon } from "@lararium/mesh/override-base";
import { contentHash } from "./synced-tree.js";
import { walledGit } from "./pool-head.js";
import type { GitRun } from "./watch-core.js";

/** One bag's files, settled: every carrier of `bagId` under `root` said what document `doc` held at `heads`, drawn by `render`. */
export interface SettledMark {
  readonly bagId: string;
  readonly root: string;
  readonly doc: string;
  readonly heads: readonly string[];
  readonly render: string;
  /** The floor these files were drawn over, by CID, where the layer lies over the house's canon. */
  readonly canon?: string;
}

const TRAILER = "Lares-Settled";
/** The layer that holds the edits of the house's canon: the one whose closing line names the canon it lies over. */
export const CANON_EDITS: string = workingLayerOfCanon(LARARIUM_DOC_URI)!;
const HEAD = /^[0-9a-f]{64}$/;

/** The name a commit gives a document: its digest, since the id itself opens the document to whoever holds it. */
export const settledDocName = (documentId: string): string => contentHash(`settled-doc:${documentId}`);

/** The lines a closing commit carries for the bags it settled, or none. */
export function settledTrailers(marks: readonly SettledMark[]): string {
  return marks.map((m) => `${TRAILER}: ${m.bagId} ${m.doc} ${m.render} ${[...m.heads].sort().join(",")}${m.canon ? ` ${m.canon}` : ""}`).sort().join("\n");
}

/** A commit that names a bag's document, and the heads its files said there. */
export interface SettledAt { readonly commit: string; readonly heads: readonly string[] }

/** The nearest commit that names this bag's document as `render` draws it, or null: no commit vouches. */
export function settledAt(root: string, want: { readonly bagId: string; readonly doc: string; readonly render: string }, git: GitRun = walledGit): SettledAt | null {
  const opening = `${TRAILER}: ${want.bagId} ${want.doc} `;
  let message;
  try { message = git(["log", "-1", "--format=%H%n%B", "--fixed-strings", `--grep=${opening}`], root); } catch { return null; }
  if (message.code !== 0) return null;
  const commit = message.stdout.split("\n", 1)[0]!;
  const line = message.stdout.split("\n").find((l) => l.startsWith(opening));
  const [render, heads] = line?.slice(opening.length).split(" ") ?? [];
  const named = heads?.split(",") ?? [];
  return render === want.render && named.length > 0 && named.every((h) => HEAD.test(h)) ? { commit, heads: named } : null;
}

/** The floor the nearest closing line of `bagId` names, whichever document or render drew it; null where no line names one. */
export function canonDrawnOver(root: string, bagId: string, git: GitRun = walledGit): string | null {
  const opening = `${TRAILER}: ${bagId} `;
  let message;
  try { message = git(["log", "-1", "--format=%B", "--fixed-strings", `--grep=${opening}`], root); } catch { return null; }
  const canon = message.code !== 0 ? undefined : message.stdout.split("\n").find((l) => l.startsWith(opening))?.slice(opening.length).split(" ")[3];
  return canon !== undefined && HEAD.test(canon) ? canon : null;
}

/** The files under `root`, by absolute path, that differ from what `commit` holds, or null where git cannot say. */
export function filesMovedSince(root: string, commit: string, git: GitRun = walledGit): readonly string[] | null {
  let read;
  try { read = git(["diff", "--name-only", "--relative", "--no-renames", "-z", commit, "--", "."], root); } catch { return null; }
  return read.code !== 0 ? null : read.stdout.split("\0").filter((path) => path !== "").map((path) => resolve(root, path));
}
