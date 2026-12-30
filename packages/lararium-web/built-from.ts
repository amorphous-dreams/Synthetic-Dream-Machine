/**
 * built-from — WHAT ONE PAGE BUILD WAS MADE OF. The page bundles the built packages beside it (`dist/`), and a rebuilt package leaves the
 * page's own build standing as it was: a walk then reads yesterday's page over today's code, and every answer it gives names the wrong
 * thing. So a build leaves `built-from.json` beside its files, one digest a package, and a preview reads it again before it serves.
 * Content decides, never a file's time. A package that carries no build here (a job that fetched the page alone) gets no say.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

export const BUILT_FROM = "built-from.json";

/** Every directory the page's code comes out of, by the package that owns it. */
const PARTS = { "lararium-mesh": "dist", "lararium-tw5": "dist", "lararium-keyhive": "dist", "lararium-browser": "dist", "lararium-web": "src" };

function digestOf(dir: string): string {
  const hash = createHash("sha256");
  const walk = (at: string): void => {
    for (const entry of readdirSync(at, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const full = join(at, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|js|mjs|css|json|wasm)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) { hash.update(`${relative(dir, full)}\0`); hash.update(readFileSync(full)); }
    }
  };
  walk(dir);
  return hash.digest("hex");
}

/** One digest for each package that stands built under `packages`. */
export function builtFrom(packages: string): Record<string, string> {
  return Object.fromEntries(Object.entries(PARTS).map(([name, part]) => [name, join(packages, name, part)] as const).filter(([, dir]) => existsSync(dir)).map(([name, dir]) => [name, digestOf(dir)]));
}

export function writeBuiltFrom(packages: string, outDir: string): void {
  writeFileSync(join(outDir, BUILT_FROM), `${JSON.stringify(builtFrom(packages), null, 2)}\n`);
}

/** Refuse a page build that other code made (`preview-page-stale`), naming each package that moved since. */
export function assertPageFresh(packages: string, outDir: string): void {
  const cure = "rebuild it in packages/lararium-web: pnpm build";
  const at = join(outDir, BUILT_FROM);
  if (!existsSync(at)) throw new Error(`preview-page-stale: the page build at ${outDir} names nothing it was made of; ${cure}`);
  const then = JSON.parse(readFileSync(at, "utf8")) as Record<string, string>;
  const moved = Object.entries(builtFrom(packages)).filter(([name, digest]) => then[name] !== digest).map(([name]) => name);
  if (moved.length > 0) throw new Error(`preview-page-stale: the page at ${outDir} was built from another ${moved.join(", ")}; ${cure}`);
}
