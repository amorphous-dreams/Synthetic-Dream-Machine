import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import { codeOnly, sharedViolation, violation } from "../../../tools/worker-entry-scan.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const packages = resolve(root, "packages");
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name);
    return entry.isDirectory() ? walk(path) : entry.isFile() ? [path] : [];
  });
}
function deriveEntries(): string[] {
  const entries = new Set<string>();
  for (const pkg of readdirSync(packages, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
    const base = resolve(packages, pkg.name);
    for (const sub of ["src", "tests/fixtures"]) {
      let files: string[];
      try { files = walk(resolve(base, sub)); } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
        throw error;
      }
      for (const file of files) {
        if (/\.worker\.(?:ts|mjs)$/.test(file)) entries.add(file);
        if (sub !== "src" || !/\.[cm]?[jt]sx?$/.test(file)) continue;
        const source = readFileSync(file, "utf8");
        // Resolve statically named constructor URLs and Vite worker imports. Variable URLs have no static target here.
        const targets = /new\s+(?:SharedWorker|Worker)\s*\(\s*(?:new\s+URL\s*\(\s*)?["']([^"']+)["']|["']([^"']+)\?(?:sharedworker|worker)(?:&[^"']*)?["']/g;
        for (const match of source.matchAll(targets)) {
          const target = match[1] ?? match[2];
          // A TypeScript source names its sibling by the emitted `.js` (the ESM convention the built package resolves); the entry is the `.ts` beside it.
          if (target!.startsWith(".")) {
            const at = resolve(dirname(file), target!);
            entries.add(/\.js$/.test(at) && !existsSync(at) && existsSync(at.replace(/\.js$/, ".ts")) ? at.replace(/\.js$/, ".ts") : at);
          }
        }
      }
    }
  }
  return [...entries].sort();
}
const nameOf = (path: string) => relative(root, path).replaceAll("\\", "/");
const exceptions: Record<string, string> = {
  "packages/lararium-browser/tests/fixtures/faulting-tab.worker.ts": "This fixture deliberately faults before listening.",
  "packages/lararium-web/tests/fixtures/keeper-scope-echo.worker.ts": "This fixture speaks one word and hears none.",
};
const readyGated: Record<string, string> = {
  "packages/lararium-web/src/workers/daemon.worker.ts": "packages/lararium-browser/src/browser-daemon-island.ts",
  "packages/lararium-web/src/workers/wiki.worker.ts": "packages/lararium-browser/src/browser-wiki-worker.ts",
  // The two-face visit's own copies of the page's bodies: each loads the same delegate from source.
  "packages/lararium-browser/tests/fixtures/two-faces-daemon.worker.ts": "packages/lararium-browser/src/browser-daemon-island.ts",
  "packages/lararium-browser/tests/fixtures/two-faces-wiki.worker.ts": "packages/lararium-browser/src/browser-wiki-worker.ts",
};
/** Entries that hand their scope to a function whose body registers the listener, and where that body stands. */
const handsScope: Record<string, { readonly starter: string; readonly body: string }> = {
  "packages/lararium-web/src/workers/keeper.worker.ts": { starter: "attach", body: "packages/lararium-web/src/workers/keeper-doors.ts" },
};
const sharedWorkers = new Set<string>();
// SharedWorker targets read off their source sites alone: the buffered-shared fixture burned with its model (826f095be).
for (const pkg of readdirSync(packages, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
  let files: string[];
  try { files = walk(resolve(packages, pkg.name, "src")); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
    throw error;
  }
  for (const file of files.filter((path) => /\.[cm]?[jt]sx?$/.test(path))) {
    const source = readFileSync(file, "utf8");
    const targets = /new\s+SharedWorker\s*\(\s*(?:new\s+URL\s*\(\s*)?["']([^"']+)["']|["']([^"']+)\?sharedworker(?:&[^"']*)?["']/g;
    for (const match of source.matchAll(targets)) {
      const target = match[1] ?? match[2];
      if (target!.startsWith(".")) sharedWorkers.add(nameOf(resolve(dirname(file), target!)));
    }
  }
}

test("RED: executable template expressions before a listener are named; CONTROL: plain template text stands", () => {
  expect(violation("template-text.worker.ts", '`await boot()`; self.addEventListener("message", () => {});')).toBeNull();
  expect(violation("template-await.worker.ts", '`${await boot()}`; self.addEventListener("message", () => {});')).toBe("template-await.worker.ts");
});

test("CONTROL: derived census includes known entries and names planted late and missing listeners", () => {
  const entries = deriveEntries().map(nameOf);
  expect(entries.length).toBeGreaterThan(0);
  for (const name of [...Object.keys(readyGated), ...Object.keys(handsScope), ...sharedWorkers, ...Object.keys(exceptions)]) expect(entries).toContain(name);
  expect(violation("planted.worker.ts", 'await boot(); self.addEventListener("message", () => {});')).toBe("planted.worker.ts");
  expect(violation("honest.worker.ts", 'self.addEventListener("message", () => {}); await boot();')).toBeNull();
  expect(sharedViolation("nested-shared.worker.ts", 'async function boot() { self.addEventListener("connect", () => {}); }')).toBe("nested-shared.worker.ts: no connect listener");
  expect(sharedViolation("arg-await-shared.worker.ts", 'self.addEventListener("connect", await makeHandler());')).toBe("arg-await-shared.worker.ts");
  expect(sharedViolation("arrow-shared.worker.ts", 'const start = () => self.addEventListener("connect", () => {});')).toBe("arrow-shared.worker.ts: no connect listener");
  expect(sharedViolation("honest-shared.worker.ts", 'self.addEventListener("connect", () => {});\nawait boot();')).toBeNull();
  expect(sharedViolation("missing-shared.worker.ts", 'self.addEventListener("message", () => {});')).toBe("missing-shared.worker.ts: no connect listener");
});

test("CONTROL: ready-gated delegates listen before the kernel posts ready", () => {
  const kernel = codeOnly(readFileSync(resolve(root, "packages/lararium-tw5/src/sovereign-kernel.ts"), "utf8"));
  const listen = kernel.indexOf("host.listen("), ready = kernel.indexOf("host.ready?.()", listen);
  expect(listen).toBeGreaterThanOrEqual(0);
  expect(ready).toBeGreaterThan(listen);
  expect(kernel.slice(listen, ready)).not.toMatch(/\bawait\b/);
  for (const [entry, delegate] of Object.entries(readyGated)) {
    const source = readFileSync(resolve(root, delegate), "utf8");
    // The daemon delegate calls startIsland() at load; the body that registers the listener lives in daemon-island-start.ts.
    const starter = delegate.endsWith("browser-daemon-island.ts");
    expect(violation(delegate, source, starter ? ["startIsland"] : []), entry).toBeNull();
    const body = starter ? readFileSync(resolve(root, "packages/lararium-browser/src/daemon-island-start.ts"), "utf8") : source;
    expect(codeOnly(body), entry).toMatch(/\brunBrowserSovereignWorker\s*\(/);
  }
});

test("CONTROL: a scope handed on gets its listener before the body awaits", () => {
  for (const [entry, { body }] of Object.entries(handsScope)) {
    const code = codeOnly(readFileSync(resolve(root, body), "utf8"));
    const opens = code.indexOf("return (scope) =>"), listens = code.indexOf('scope.addEventListener("message"', opens);
    expect(opens, entry).toBeGreaterThanOrEqual(0);
    expect(listens, entry).toBeGreaterThan(opens);
    expect(code.slice(opens, listens), entry).not.toMatch(/\bawait\b/);
  }
});

test("RED: derived worker entries listen before awaiting, including synchronous SharedWorker connect listeners", () => {
  const violations: string[] = [];
  for (const path of deriveEntries()) {
    const name = nameOf(path);
    if (name in exceptions || name in readyGated) continue;
    const source = readFileSync(path, "utf8");
    const result = sharedWorkers.has(name) ? sharedViolation(name, source) : violation(name, source, name in handsScope ? [handsScope[name]!.starter] : []);
    if (result) violations.push(result);
  }
  expect(violations).toEqual([]);
});

test("RED: the scanner reads execution order, not text; CONTROL: honest entries stand", () => {
  // A brace inside a string within an interpolation must not end it; an await after it still precedes the listener.
  expect(violation("brace-in-string.worker.ts", '`${"}" + await boot()}`; self.addEventListener("message", () => {});')).toBe("brace-in-string.worker.ts");
  // A listener named only in a comment inside an interpolation is no listener.
  expect(violation("comment-listener.worker.ts", 'await boot(); `${/* self.addEventListener("message", f) */ 1}`; self.addEventListener("message", () => {});')).toBe("comment-listener.worker.ts");
  // A listener inside a function nobody calls does not stand at the top level; the later top-level await leaves it unregistered.
  expect(violation("uncalled.worker.ts", 'function start() { self.addEventListener("message", () => {}); }\nawait boot();')).toBe("uncalled.worker.ts: no listener");
  // An await inside a deferred function ahead of the listener runs later and delays nothing.
  expect(violation("deferred.worker.ts", 'async function later() { await boot(); }\nself.addEventListener("message", () => {});')).toBeNull();
  // A call to an imported starter counts as the listener where it runs at load, and only when named as one.
  expect(violation("starter.worker.ts", 'startIsland();\nawait boot();', ["startIsland"])).toBeNull();
  expect(violation("late-starter.worker.ts", 'await boot();\nstartIsland();', ["startIsland"])).toBe("late-starter.worker.ts");
  expect(violation("unnamed-starter.worker.ts", 'startIsland();', [])).toBe("unnamed-starter.worker.ts: no listener");
  // The listener registers after its own arguments evaluate: an await inside them delays registration.
  expect(violation("arg-await.worker.ts", 'self.addEventListener("message", await makeHandler());')).toBe("arg-await.worker.ts");
  expect(violation("await-wrapped.worker.ts", 'await self.addEventListener("message", () => {});')).toBeNull();
  // The listener must be the worker's own scope, unconditional, and live at load.
  expect(violation("other-target.worker.ts", 'const t = new EventTarget(); t.addEventListener("message", () => {});')).toBe("other-target.worker.ts: no listener");
  expect(violation("conditional.worker.ts", 'if (flag) self.addEventListener("message", () => {});')).toBe("conditional.worker.ts: no listener");
  expect(violation("class-field.worker.ts", 'class Dormant { field = self.addEventListener("message", () => {}); }')).toBe("class-field.worker.ts: no listener");
  expect(violation("globalthis.worker.ts", 'globalThis.addEventListener("message", () => {});')).toBeNull();
  expect(violation("onmessage-free.worker.ts", 'try { self.addEventListener("message", () => {}); } finally {}')).toBeNull();
  // CONTROL: the plain top-level listener before an await stands.
  expect(violation("honest.worker.ts", 'self.addEventListener("message", () => {});\nawait boot();')).toBeNull();
});
