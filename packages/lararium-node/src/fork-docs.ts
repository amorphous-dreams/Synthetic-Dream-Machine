/**
 * fork-docs — THE TIDDLYWIKI MANUAL, READ FROM OUR FORK'S OWN FILES (lar:///ha.ka.ba/course/manual-edits-travel-upstream).
 *
 * The manual rests in the fork the house pins (`TiddlyWiki5/`), and TiddlyWiki's own loader reads it: `.tid`, `.meta` sidecars,
 * `.multids` and `tiddlywiki.files` alike. Each page answers with the file it came from, so an edit kept in the herm finds its
 * way home. A file that holds several pages names them all (`shared`), and an edit there waits for a hand.
 *
 * LEFT OUT: binary media, JavaScript modules, and every `$:/` page. The herm wears the house's own configuration, never the
 * edition's.
 */
import { createRequire } from "node:module";
import { join, relative } from "node:path";
import { TW5_DEV_SLUG, TW5_DOCS_SLUG } from "@lararium/mesh/tw5-docs-name";

/** Where each docs bag's pages rest in the fork. */
export const FORK_EDITIONS: Readonly<Record<string, string>> = { [TW5_DOCS_SLUG]: "tw5.com", [TW5_DEV_SLUG]: "dev" };

export interface ForkPage {
  readonly fields: Readonly<Record<string, string>>;
  /** The page's file, from the fork's root. */
  readonly file: string;
  /** True where that file holds more pages than this one. */
  readonly shared: boolean;
}

interface Loader { loadTiddlersFromPath(path: string): Array<{ filepath?: string; tiddlers: Array<Record<string, unknown>> }> }

const LEFT_OUT = /^(image\/(?!svg)|audio\/|video\/|application\/pdf|application\/javascript)/;

function loaderOf(forkRoot: string): Loader {
  const tw = createRequire(join(forkRoot, "package.json"))("./boot/boot.js").TiddlyWiki() as Loader & { boot: { argv: string[]; boot(done?: () => void): void } };
  tw.boot.argv = [join(forkRoot, "editions", "empty")];
  tw.boot.boot();
  return tw;
}

/** The manual's pages by bag slug and title. */
export function readForkDocs(forkRoot: string): Record<string, Record<string, ForkPage>> {
  const tw = loaderOf(forkRoot);
  return Object.fromEntries(Object.entries(FORK_EDITIONS).map(([slug, edition]) => {
    const pages: Record<string, ForkPage> = {};
    for (const { filepath, tiddlers } of tw.loadTiddlersFromPath(join(forkRoot, "editions", edition, "tiddlers"))) {
      for (const tiddler of tiddlers) {
        const title = tiddler["title"], type = tiddler["type"];
        if (typeof title !== "string" || title === "" || title.startsWith("$:/")) continue;
        if ((typeof type === "string" && LEFT_OUT.test(type)) || tiddler["module-type"] !== undefined) continue;
        const fields = Object.fromEntries(Object.entries(tiddler).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]));
        pages[title] = { fields, file: filepath ? relative(forkRoot, filepath) : "", shared: tiddlers.length > 1 };
      }
    }
    return [slug, pages];
  }));
}
