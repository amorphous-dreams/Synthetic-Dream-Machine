import { defineConfig, type Plugin, type Connect } from "vite";
import wasm from "vite-plugin-wasm";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, normalize, resolve } from "node:path";

/** The genesis the dev and preview servers route: `LAR_GENESIS` names a scratch seed (the same name `build-genesis-island.ts` reads), else the tree's own. */
const GENESIS_DIR = resolve(process.env["LAR_GENESIS"] ?? resolve(import.meta.dirname, "../../genesis"));
const PRONAOS_RECORD = resolve(import.meta.dirname, "../../.pronaos-build/pronaos-artifact.json");

/**
 * Serve `genesis/` at `/genesis` in the DEV and PREVIEW servers alone.
 *
 * The page reads `seed.json` and the CAS blobs off `/genesis` at runtime. A built page stands behind a hearth's Pronaos,
 * which serves both off the genesis root that hearth boots, so the build carries no genesis copy
 * (`tools/genesis-parity-witness.sh` reads one RED). The dev and preview servers hold no hearth, so they route the tree's own genesis.
 * `server.fs.allow` grants vite permission to READ a path and creates no route: without this middleware a request falls
 * through to the SPA fallback and the vessel receives `index.html` where a CAS blob belongs. A body the seed leaves out answers 404.
 *
 * Blobs carry content addresses, so they stay immutable and cacheable forever; `seed.json` answers no-store.
 */
function serveGenesisInDev(): Plugin {
  const route: Connect.SimpleHandleFunction = (req, res) => {
    const rel = normalize(decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/")).replace(/^(\.\.[/\\])+/, "");
    const file = join(GENESIS_DIR, rel);
    if (!file.startsWith(GENESIS_DIR) || !existsSync(file) || !statSync(file).isFile()) { res.statusCode = 404; res.end("not found"); return; }
    const seedFile = rel.replace(/^[/\\]+/, "") === "seed.json";
    res.setHeader("Content-Type", seedFile ? "application/json" : "application/octet-stream");
    res.setHeader("Cache-Control", seedFile ? "no-store" : "public, max-age=31536000, immutable");
    createReadStream(file).pipe(res);
  };
  return {
    name: "lararium:serve-genesis-dev",
    apply: "serve",
    configureServer(server) { server.middlewares.use("/genesis", route); },
    // `vite preview` serves the built page with no hearth behind it, so it routes the tree's own genesis the same way;
    // the dist still carries no copy.
    configurePreviewServer(server) { server.middlewares.use("/genesis", route); },
  };
}

/**
 * Hold the final Vite output as one explicit handoff receipt. The receipt is
 * outside dist: it is an operator input to Node, never a public Web route.
 */
function emitPronaosArtifactRecord(): Plugin {
  const routes: Array<{ path: string; file: string; contentType: string; cache: "immutable" | "no-store"; sha256: string }> = [];
  let generated = false;
  const digest = (source: string | Uint8Array): string => createHash("sha256").update(source).digest("hex");
  let outDir = resolve(import.meta.dirname, "dist");
  return {
    name: "lararium:pronaos-artifact-record",
    apply: "build",
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
    generateBundle(_options, bundle) {
      generated = true;
      routes.length = 0;
      for (const output of Object.values(bundle)) {
        const file = output.fileName;
        if (!/^assets\/.+\.(?:m?js|css|wasm)$/.test(file)) continue;
        const contentType = file.endsWith(".css") ? "text/css" : file.endsWith(".wasm") ? "application/wasm" : "application/javascript";
        // The digest reads the bytes on disk at close: Vite's import analysis rewrites a chunk that holds a dynamic import after this hook.
        routes.push({ path: `/${file}`, file, contentType, cache: "immutable", sha256: "" });
      }
    },
    closeBundle() {
      // ONE CLOSE PER GENERATED BUNDLE: a build that fails before it generates closes too, over whatever an earlier build left
      // in the out dir, and a throw from here would cover the build's own error. Such a close returns quietly.
      if (!generated) return;
      generated = false;
      // Vite writes the HTML/public copy after generateBundle; these are the
      // two known non-Rollup files, never a directory enumeration.
      for (const route of routes) if (route.sha256 === "") route.sha256 = digest(readFileSync(resolve(outDir, route.file)));
      const index = resolve(outDir, "index.html");
      if (existsSync(index)) routes.push({ path: "/", file: "index.html", contentType: "text/html; charset=utf-8", cache: "no-store", sha256: digest(readFileSync(index)) });
      // THE BROKER CARRIES THE BUILD'S LINES (`BUILT`): the sha256 and headers of each page and code file, so what it answers from a
      // kept visit answers to this build and never to a cache any page may write. Its own digest reads after the stamp.
      const brokerAt = resolve(outDir, "ceremony-broker.js");
      if (existsSync(brokerAt)) {
        const ceremonyAt = resolve(outDir, "ceremony.html");
        const lines = Object.fromEntries([
          ...routes.map((r) => [r.path, { sha256: r.sha256, headers: { "Content-Type": r.contentType } }] as const),
          ...(existsSync(ceremonyAt) ? [["/ceremony.html", { sha256: digest(readFileSync(ceremonyAt)), headers: { "Content-Type": "text/html; charset=utf-8", ...ceremonyHeaders() } }] as const] : []),
        ].sort(([a], [b]) => a.localeCompare(b)));
        const slot = "/*built-lines*/{}/*built-lines*/";
        const source = readFileSync(brokerAt, "utf8");
        if (source.split(slot).length !== 2) throw new Error("the ceremony broker carries no one slot for the build's lines");
        writeFileSync(brokerAt, source.replace(slot, () => `/*built-lines*/${JSON.stringify(lines)}/*built-lines*/`));
      }
      // The unlock ceremony's two fixed routes: its document and its port broker (a stable service-worker URL).
      for (const [path, file, contentType] of [["/ceremony.html", "ceremony.html", "text/html; charset=utf-8"], ["/ceremony-broker.js", "ceremony-broker.js", "application/javascript"]] as const) {
        const at = resolve(outDir, file);
        if (existsSync(at)) routes.push({ path, file, contentType, cache: "no-store", sha256: digest(readFileSync(at)) });
      }
      // THE BUNDLE'S CLOSURE (pulama-browser K5): every code file this build emitted (its assets and the ceremony's broker) with its sha256, beside the assets. Its own
      // sha256 names the image the keeper admits; the page re-hashes each file it names before it spawns a worker
      // (`@lararium/browser` readServedBundle).
      const closure = { schema: "lararium-bundle-closure", files: routes.filter((r) => r.contentType !== "text/html; charset=utf-8").map((r) => ({ path: r.path, sha256: r.sha256 })).sort((a, b) => a.path.localeCompare(b.path)) };
      const closureSource = `${JSON.stringify(closure, null, 2)}\n`;
      writeFileSync(resolve(outDir, "bundle-closure.json"), closureSource);
      // A walk bundle (the harness-only restart door) ships no artifact: it keeps its closure (its page admits by it) and records
      // nothing more, so the shipped build's record stands.
      if (process.env["LAR_WALK_DOOR"] === "1") return;
      routes.push({ path: "/bundle-closure.json", file: "bundle-closure.json", contentType: "application/json", cache: "no-store", sha256: digest(closureSource) });
      const manifest = resolve(outDir, "manifest.webmanifest");
      if (existsSync(manifest)) {
        const source = readFileSync(manifest);
        routes.push({ path: "/manifest.webmanifest", file: "manifest.webmanifest", contentType: "application/manifest+json", cache: "no-store", sha256: digest(source) });
      }
      routes.sort((a, b) => a.path.localeCompare(b.path));
      mkdirSync(resolve(import.meta.dirname, "../../.pronaos-build"), { recursive: true });
      writeFileSync(PRONAOS_RECORD, `${JSON.stringify({ schema: "lararium-pronaos-artifact", routes }, null, 2)}\n`);
    },
  };
}

/**
 * The ceremony document's policy as a response header in the preview server: the policy its own meta names, and
 * `frame-ancestors 'none'`, which a meta policy cannot carry. The hearth's Pronaos sends the same header
 * (`CEREMONY_POLICY`; `tools/ceremony-entry-witness.mjs` welds the two).
 */
function ceremonyHeaders(): Record<string, string> {
  const meta = readFileSync(resolve(import.meta.dirname, "ceremony.html"), "utf8").match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/i);
  if (!meta) throw new Error("ceremony.html carries no Content-Security-Policy meta");
  return { "Content-Security-Policy": `${meta[1]!}; frame-ancestors 'none'`, "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" };
}

function serveCeremonyPolicy(): Plugin {
  const headers = ceremonyHeaders();
  const route: Connect.NextHandleFunction = (req, res, next) => {
    if ((req.url ?? "").split(/[?#]/)[0] === "/ceremony.html") {
      for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
    }
    next();
  };
  return {
    name: "lararium:ceremony-policy",
    configurePreviewServer(server) { server.middlewares.use(route); },
  };
}

// Web-surface capabilities — Automerge WASM + module Web Workers.
// Config follows the Automerge "Vite" recipe (research-grounded 2026-06-25):
//   - wasm()        : @automerge/automerge ships its core as .wasm
// The genesis boot artifact, seed.json, reaches the page at runtime off `/genesis` (the hearth's Pronaos, or the dev route).
// automerge-wasm's top-level-await is handled by the esnext target (build + dev),
// so vite-plugin-top-level-await is NOT needed (and dropping it removes the @swc/core
// native build that snagged pnpm's pre-run deps-check).
/**
 * The page's own TiddlyWiki plugin (`scripts/pack-page-wiki.mjs`), served to the page's script as `virtual:lares-page-wiki`:
 * packed from `src/page/wiki/` (`*.js`, `*.tid` and the `page-*.mem` carriers) at each build, with no packed file on disk.
 */
function servePageWiki(): Plugin {
  const id = "virtual:lares-page-wiki";
  return {
    name: "lararium:page-wiki",
    resolveId(source) { return source === id ? `\0${id}` : null; },
    async load(loaded) {
      if (loaded !== `\0${id}`) return null;
      const { packPageWiki } = await import("./scripts/pack-page-wiki.mjs");
      return `export default ${JSON.stringify(packPageWiki())};`;
    },
  };
}

export default defineConfig({
  define: { __LAR_WALK_DOOR__: JSON.stringify(process.env["LAR_WALK_DOOR"] === "1") },
  plugins: [wasm(), servePageWiki(), serveGenesisInDev(), serveCeremonyPolicy(), emitPronaosArtifactRecord()],

  // The worker is a SEPARATE rollup build — top-level plugins do NOT inherit, so wasm()
  // must be repeated for the worker to instantiate automerge's wasm. format "es" is
  // mandatory: module workers (new Worker(url,{type:"module"})) only bundle under ES.
  worker: {
    format: "es",
    plugins: () => [wasm()],
  },

  optimizeDeps: {
    // THE SCAN READS THE WORKERS TOO. Left to the page alone, the dev scanner learns the worker graphs' dependencies only when a
    // worker first asks for them, optimizes again, and reloads the page under a vessel worker whose own import then dies
    // ("Failed to fetch dynamically imported module"). Naming the worker entries lets one scan settle every dependency before the
    // first request, so a cold cache boots like a warm one.
    entries: ["index.html", "src/workers/*.ts"],
    // MANDATORY: esbuild pre-bundling would emit a SECOND copy of the automerge-wasm
    // JS wrapper, double-initializing its module-level heap tracker (dev-only heap
    // corruption). Excluding it keeps a single wrapper instance.
    exclude: ["@automerge/automerge-wasm"],
    // Let the dev pre-bundler accept top-level-await (matches build.target).
    esbuildOptions: { target: "esnext" },
  },

  // assetsInlineLimit:0 — the admin/wiki worker shims are referenced by `new URL(...,
  // import.meta.url)` passed indirectly to openBrowserVessel; small, Vite would INLINE them
  // as `data:` URIs, where dynamic `import()` (keyhive-WASM-first, the chain) cannot resolve
  // (no base URL). Forcing a file asset keeps the worker's dynamic imports resolvable.
  // Two HTML entries: the surface page, and the unlock ceremony's clean document (its own tiny script, no mirror, no plugins).
  build: {
    target: "esnext", assetsInlineLimit: 0,
    rollupOptions: { input: { index: resolve(import.meta.dirname, "index.html"), ceremony: resolve(import.meta.dirname, "ceremony.html") } },
  },

  server: {
    host: true,        // also bind LAN — the home / intranet serving topology
    port: 5173,
    // The dev route reads genesis/ at the repo root (outside this package); allow it.
    fs: { allow: [".", "../..", "../../genesis"] },
  },
});
