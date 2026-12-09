// Source aliases for a workspace package, derived from its package.json exports map:
// "./dist/<x>.js" -> src/<x>.ts, or src/<x>/index.ts when the source stands as a directory.
// An export whose source does not exist is skipped, never guessed.
import fs from "node:fs";
import path from "node:path";

export function srcAliases(pkgDir, name) {
  const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf8"));
  const out = [];
  for (const [key, val] of Object.entries(pkg.exports ?? {})) {
    if (key === "." || key.includes("*")) continue;
    const target = typeof val === "string" ? val : val?.import;
    if (typeof target !== "string") continue;
    const stem = target.replace(/^\.\/dist\//, "").replace(/^src\//, "").replace(/\.js$/, "");
    const file = [`src/${stem}.ts`, `src/${stem}/index.ts`].map((f) => path.join(pkgDir, f)).find((f) => fs.existsSync(f));
    if (file) out.push({ find: new RegExp(`^${name}/${key.slice(2).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), replacement: file });
  }
  const bare = path.join(pkgDir, "src/index.ts");
  out.push({ find: new RegExp(`^${name}$`), replacement: bare });
  return out;
}
