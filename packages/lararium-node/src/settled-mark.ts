/**
 * settled-mark — THE CLOSING COMMIT NAMES THE HISTORY ITS FILES WERE DRAWN FROM.
 *
 * Three histories meet at a mirror: the wiki holds what stands, the document holds everything that led here, and git holds what
 * each sitting left on disk. A sitting's close writes every change, then commits. That commit carries one line per bag it settled:
 * the document (by digest, since a document's own id opens it), the heads its files say, and the digest of the code and settings that
 * drew them. The next start reads the nearest such line from git and looks only at the titles the document moved since.
 *
 * NOTHING ELSE VOUCHES. Another document, heads this document never held, or a render that changed answers no mark, and the start
 * looks at every carrier. A file a hand edited while the house slept belongs to the folder watch's catch-up, which reads the
 * whole folder at each arm; a file a hand removed answers through its base (`vanished`).
 */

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
}

const TRAILER = "Lares-Settled";
const HEAD = /^[0-9a-f]{64}$/;

/** The name a commit gives a document: its digest, since the id itself opens the document to whoever holds it. */
export const settledDocName = (documentId: string): string => contentHash(`settled-doc:${documentId}`);

/** The lines a closing commit carries for the bags it settled, or none. */
export function settledTrailers(marks: readonly SettledMark[]): string {
  return marks.map((m) => `${TRAILER}: ${m.bagId} ${m.doc} ${m.render} ${[...m.heads].sort().join(",")}`).sort().join("\n");
}

/** The heads the nearest commit names for this bag's document as `render` draws it, or null: no commit vouches. */
export function settledHeadsAt(root: string, want: { readonly bagId: string; readonly doc: string; readonly render: string }, git: GitRun = walledGit): readonly string[] | null {
  const opening = `${TRAILER}: ${want.bagId} ${want.doc} `;
  let message;
  try { message = git(["log", "-1", "--format=%B", "--fixed-strings", `--grep=${opening}`], root); } catch { return null; }
  if (message.code !== 0) return null;
  const line = message.stdout.split("\n").find((l) => l.startsWith(opening));
  const [render, heads] = line?.slice(opening.length).split(" ") ?? [];
  const named = heads?.split(",") ?? [];
  return render === want.render && named.length > 0 && named.every((h) => HEAD.test(h)) ? named : null;
}
