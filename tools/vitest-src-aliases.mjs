// Source aliases for a workspace package, derived from its package.json exports map:
// "./dist/<x>.js" -> src/<x>.ts, or src/<x>/index.ts when the source stands as a directory.
// An export whose source does not exist is skipped, never guessed.
import fs from "node:fs";
import path from "node:path";
import { exportEntry } from "./exports-map.mjs";

export function srcAliases(pkgDir, name) {
  const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf8"));
  const out = [];
  const map = pkg.exports ?? {};
  // A pattern opens each module its source holds.
  const written = Object.keys(map).some((key) => key.includes("*")) ? fs.readdirSync(path.join(pkgDir, "src"), { recursive: true }).map((f) => String(f).split(path.sep).join("/")).filter((f) => /(?<!\.d)\.ts$/.test(f)).map((f) => `./${f.slice(0, -3)}`) : [];
  for (const key of new Set([...Object.keys(map), ...written])) {
    if (key === "." || key.includes("*")) continue;
    const target = exportEntry(map, key);
    if (!target) continue;
    const stem = target.replace(/^\.\/dist\//, "").replace(/^src\//, "").replace(/\.js$/, "");
    const file = [`src/${stem}.ts`, `src/${stem}/index.ts`].map((f) => path.join(pkgDir, f)).find((f) => fs.existsSync(f));
    if (file) out.push({ find: new RegExp(`^${name}/${key.slice(2).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), replacement: file });
  }
  const bare = path.join(pkgDir, "src/index.ts");
  out.push({ find: new RegExp(`^${name}$`), replacement: bare });
  return out;
}
