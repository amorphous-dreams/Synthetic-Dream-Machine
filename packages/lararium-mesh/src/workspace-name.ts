/** workspace-name: the plain names a share entry and a pool check read, apart from the working layers' documents. */
import { DAEMON_WIKI_SLUG } from "./wiki-recipe.js";

/** Whether a slug names a face-private wiki: the daemon wiki, or one face's daemon folder. These never share. */
export function isFacePrivateSlug(slug: string): boolean {
  return slug === DAEMON_WIKI_SLUG || slug.startsWith(`${DAEMON_WIKI_SLUG}-`);
}

/** A workspace name: what the host shim binds under `/lar/workspaces/<name>` and a share entry names. */
export const WORKSPACE_NAME_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
