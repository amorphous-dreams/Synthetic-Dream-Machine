/**
 * pronaos-reproject — THE ARRIVAL PAGE RE-PROJECTS LIVE, AND A WOKEN HOUSE SERVES THE LAST PREPARED BYTES.
 *
 *   R1 — one act re-projects: the composition takes a render of the shell, rests the bytes with a receipt that names their
 *        hash, the build they stand over and their source, and the mount serves them on the next request; the arrival
 *        descriptor's `/` line carries the new bytes' integrity.
 *   R2 — a second composition over the same folders (a house that slept and woke) serves the last prepared bytes.
 *   R3 — CONTROLS: a render naming an unlisted asset, a second script or another entry refuses and leaves the last page
 *        serving and resting; torn bytes in the rest refuse the wake; a prepared page rendered over another build steps
 *        aside for the new build's own index; a composition with no prepared folder declared refuses by name.
 */
import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { composePronaosFromEnv } from "../src/pronaos-composition.js";
import { PREPARED_ARRIVAL_FORMAT } from "../src/pronaos-projection.js";

const roots: string[] = [];
const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) if (server.listening) await new Promise<void>((resolve) => server.close(() => resolve()));
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const sha = (bytes: Uint8Array | string): string => createHash("sha256").update(bytes).digest("hex");
const ENTRY = "/assets/index-abc.js";
const built = (title: string): string => `<!doctype html>\n<html><head><title>${title}</title><link rel="manifest" href="/manifest.webmanifest"></head><body><script type="module" crossorigin src="${ENTRY}"></script></body></html>`;
const shell = (words: string) => (entry: string): string => `<!doctype html>\n<html><head><title>Lararium</title><link rel="manifest" href="/manifest.webmanifest"></head><body><div class="tc-remove-when-wiki-loaded">${words}</div><script type="module" src="${entry}"></script></body></html>`;
const FROM = "lar:///ha.ka.ba/lararium/tw5/ui/page-shell";

function house(): { web: string; genesis: string; prepared: string; record: string; root: string } {
  const root = mkdtempSync("/tmp/lararium-pronaos-reproject-"); roots.push(root);
  const web = join(root, "web"); const genesis = join(root, "genesis");
  mkdirSync(join(web, "assets"), { recursive: true }); mkdirSync(join(genesis, "cas"), { recursive: true });
  const cas = Buffer.from("reproject-cas"); const cid = sha(cas);
  writeFileSync(join(web, "manifest.webmanifest"), '{"name":"Pronaos"}');
  writeFileSync(join(web, "assets/index-abc.js"), "import('./wiki.worker-def.js')");
  writeFileSync(join(web, "assets/wiki.worker-def.js"), "self.postMessage('worker')");
  writeFileSync(join(genesis, "seed.json"), JSON.stringify({
    format: "lararium-genesis-seed", actorSeed: "reproject-actor",
    blobs: { fixture: { id: "fixture", version: "1", sha256: cid, mimeType: "application/octet-stream" } },
    tiddlers: {
      "lar:///ha.ka.ba/bags/floor/genesis-cid-engine": { tiddler: { cid: "engine-region" } },
      "lar:///ha.ka.ba/bags/floor/genesis-cid-plugins": { tiddler: { cid: "plugins-region" } },
    },
  }));
  writeFileSync(join(genesis, "cas", cid), cas);
  const made = { web, genesis, prepared: join(root, "prepared"), record: join(root, "artifact-record.json"), root };
  build(made, "built one");
  return made;
}

/** A web build: the index and the receipt that hashes it. */
function build(h: { web: string; record: string }, title: string): void {
  writeFileSync(join(h.web, "index.html"), built(title));
  writeFileSync(h.record, JSON.stringify({
    schema: "lararium-pronaos-artifact",
    routes: [
      ["/", "index.html", "text/html; charset=utf-8", "no-store"],
      ["/manifest.webmanifest", "manifest.webmanifest", "application/manifest+json", "no-store"],
      ["/assets/index-abc.js", "assets/index-abc.js", "application/javascript", "immutable"],
      ["/assets/wiki.worker-def.js", "assets/wiki.worker-def.js", "application/javascript", "immutable"],
    ].map(([path, file, contentType, cache]) => ({ path, file, contentType, cache, sha256: sha(readFileSync(join(h.web, file!))) })),
  }));
}

async function wake(h: ReturnType<typeof house>, prepared = true): Promise<{ composition: NonNullable<ReturnType<typeof composePronaosFromEnv>>; get(path: string): Promise<string> }> {
  const server = createServer(); servers.push(server);
  const composition = composePronaosFromEnv({
    httpServer: server, genesisDir: h.genesis, standing: "lararium",
    env: { LAR_PRONAOS_WEB_ROOT: h.web, LAR_PRONAOS_ARTIFACT_RECORD: h.record, ...(prepared ? { LAR_PRONAOS_PREPARED_ROOT: h.prepared } : {}) },
  })!;
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const port = (server.address() as AddressInfo).port;
  return { composition, get: async (path) => (await fetch(`http://127.0.0.1:${port}${path}`, { headers: { connection: "close" } })).text() };
}

test("R1/R2: one act re-projects the arrival live, with a receipt, and a woken house serves the last prepared bytes", async () => {
  const h = house();
  const first = await wake(h);
  expect(await first.get("/")).toBe(built("built one"));
  const before = JSON.stringify(first.composition.projection.routeInventory.routes.find((route) => route.path === "/"));
  const receipt = first.composition.reproject(shell("warming"), FROM);
  const page = shell("warming")(ENTRY);
  expect(receipt).toEqual({ format: PREPARED_ARRIVAL_FORMAT, sha256: sha(page), base: sha(built("built one")), entry: ENTRY, renderedFrom: FROM });
  expect(await first.get("/")).toBe(page);
  expect(readFileSync(join(h.prepared, "index.html"), "utf8")).toBe(page);
  expect(JSON.parse(readFileSync(join(h.prepared, "arrival-receipt.json"), "utf8"))).toEqual(receipt);
  // The route inventory the arrival descriptor publishes carries the new bytes' line for `/`.
  const rootLine = (): string => JSON.stringify(first.composition.projection.routeInventory.routes.find((route) => route.path === "/"));
  expect(sha(first.composition.projection.index.bytes)).toBe(receipt.sha256);
  expect(rootLine()).not.toBe(before);
  // The house sleeps and wakes: another composition over the same folders.
  first.composition.dispose();
  const second = await wake(h);
  expect(await second.get("/")).toBe(page);
  // A second act replaces the first.
  second.composition.reproject(shell("again"), FROM);
  expect(await second.get("/")).toBe(shell("again")(ENTRY));
});

test("R3: a refused render leaves the last page; torn rest refuses the wake; another build's page steps aside; no folder refuses", async () => {
  const h = house();
  const live = await wake(h);
  live.composition.reproject(shell("kept"), FROM);
  const kept = shell("kept")(ENTRY);
  expect(() => live.composition.reproject((entry) => shell("x")(entry).replace("</body>", '<img src="/assets/unlisted.png"></body>'), FROM)).toThrow(/unlisted asset/);
  expect(() => live.composition.reproject((entry) => shell("x")(entry).replace("</body>", "<script>1</script></body>"), FROM)).toThrow(/one script/);
  expect(() => live.composition.reproject(() => shell("x")("/assets/wiki.worker-def.js"), FROM)).toThrow(/one script/);
  expect(() => live.composition.reproject(() => "plain words", FROM)).toThrow(/no html document/);
  expect(await live.get("/")).toBe(kept);
  expect(readFileSync(join(h.prepared, "index.html"), "utf8")).toBe(kept);
  live.composition.dispose();
  // A new web build: the page rendered over the old build steps aside, and the rest stays for a hand to re-project.
  build(h, "built two");
  const rebuilt = await wake(h);
  expect(await rebuilt.get("/")).toBe(built("built two"));
  expect(existsSync(join(h.prepared, "arrival-receipt.json"))).toBe(true);
  rebuilt.composition.dispose();
  // Torn bytes in the rest refuse the wake by name.
  writeFileSync(join(h.prepared, "index.html"), kept + "torn");
  expect(() => composePronaosFromEnv({ httpServer: createServer(), genesisDir: h.genesis, standing: "lararium",
    env: { LAR_PRONAOS_WEB_ROOT: h.web, LAR_PRONAOS_ARTIFACT_RECORD: h.record, LAR_PRONAOS_PREPARED_ROOT: h.prepared } })).toThrow(/prepared arrival does not match its receipt/);
  // No prepared folder declared: the act refuses by name and the build's page serves.
  const bare = await wake(h, false);
  expect(() => bare.composition.reproject(shell("x"), FROM)).toThrow(/PreparedRootUndeclared/);
  expect(await bare.get("/")).toBe(built("built two"));
});
