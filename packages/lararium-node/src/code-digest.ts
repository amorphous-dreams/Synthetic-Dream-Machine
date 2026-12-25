/**
 * code-digest — ONE DIGEST OVER THE CODE THAT DOES ONE THING: a module and every module it loads, read off disk as they run.
 *
 * A reader that trusts earlier work asks "did the code that made it change?". A release number answers yes at every landing; this
 * digest moves only where a file in the module's own closure moved. House modules get walked; a library from outside counts by its
 * `package.json`, which names its version. A module it cannot find or read answers null: the caller then trusts nothing.
 */

import { existsSync, readFileSync } from "node:fs";
import { isBuiltin } from "node:module";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { contentHash } from "./synced-tree.js";

/** A module's own load lines, as the compiler prints them: each opens its line, so words in a comment never read as one. */
const LOADS = /^(?:import\s*(?:[\w$*{},\s]+?\sfrom\s*)?|export\s*(?:\*(?:\s+as\s+[\w$]+)?|\{[\w$,\s]*\})\s*from\s*)["']([^"'\n]+)["']/gm;

/** The digest over each entry module and all it loads, or null where a module stands unread. `resolve` finds a house package's module. */
export function codeDigest(entries: readonly URL[], resolve: (name: string) => string): string | null {
  const read = new Map<string, string>();
  const waiting = [...entries];
  try {
    while (waiting.length > 0) {
      const at = waiting.pop()!;
      if (read.has(at.href)) continue;
      const text = readFileSync(fileURLToPath(at), "utf8");
      read.set(at.href, `${basename(at.pathname)} ${contentHash(text)}`);
      for (const [, name] of text.matchAll(LOADS)) {
        if (name!.startsWith(".")) waiting.push(new URL(name!, at));
        else if (name!.startsWith("@lararium/")) waiting.push(new URL(resolve(name!)));
        else if (!isBuiltin(name!)) read.set(name!, `${name!} ${contentHash(libraryCard(fileURLToPath(at), name!))}`);
      }
    }
  } catch { return null; }
  return contentHash([...read.values()].sort().join("\n"));
}

/** An outside library's own `package.json`, found as Node finds it: up from the module that loads it. */
function libraryCard(from: string, name: string): string {
  const library = name.split("/").slice(0, name.startsWith("@") ? 2 : 1).join("/");
  for (let dir = dirname(from); ; dir = dirname(dir)) {
    const card = join(dir, "node_modules", library, "package.json");
    if (existsSync(card)) return readFileSync(card, "utf8");
    if (dir === dirname(dir)) throw new Error(`${name} stands nowhere above ${from}`);
  }
}
