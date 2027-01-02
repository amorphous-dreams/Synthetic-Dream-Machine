/**
 * folder-book — A FACE'S BOOK OF NAMES AS ITS FOLDER HOLDS IT, read before any house stands over that folder.
 *
 * A founding asks here whether the face brings its book along. Where the folder holds the face's own page, the founding leaves the book
 * closed, and the folder's pour opens it with every page it holds. A book opened ahead of that pour would read as one that came and names
 * nothing, and it would hold one more page of the face's own at each founding.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { comeBook, type Page } from "@lararium/mesh/place-book";
import { ownFace } from "@lararium/mesh/thing-id";
import { DAEMON_SHELF_SLUG, facePrivateDir, faceSegmentRefusal } from "./bag-paths.js";
import { parseTidCarrier } from "./temp-layer.js";

/** Whether the folder of the face called `petname` holds that face's own page. */
export function folderHoldsBook(houseRoot: string, petname: string): boolean {
  // A pet name that makes no folder brings nothing along.
  if (faceSegmentRefusal(petname) !== null) return false;
  const dir = facePrivateDir(houseRoot, petname.normalize("NFC"), { realm: DAEMON_SHELF_SLUG, slug: DAEMON_SHELF_SLUG, layer: "personal" });
  const pages = new Map<string, Page>();
  let files: string[];
  try { files = readdirSync(dir).filter((name) => name.endsWith(".tid")); } catch { return false; }
  for (const name of files) {
    let page: Page | null;
    try { page = parseTidCarrier(readFileSync(join(dir, name), "utf8")); } catch { continue; }
    if (typeof page?.["title"] === "string") pages.set(page["title"], page);
  }
  return comeBook({ titles: () => pages.keys(), page: (title) => pages.get(title) }, ownFace) !== null;
}
