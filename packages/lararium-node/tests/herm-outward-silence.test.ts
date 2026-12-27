/**
 * herm-outward-silence — THE WITNESS TELLS THE TRUTH ABOUT THE HERM'S PUBLIC FACE (F5; herm-caps#/the-silence-witness).
 *
 * One comparative transcript, never a gate: the herm's public listener read twice, UNLIT (the herm's public faces alone) and
 * LIT (the same listener while the herm's inward work runs: its clear wiki top holds records and the restand proposal rests
 * there, `proposeRestand`). A stranger's transcript over a fixed probe set (status, every header but the date, body bytes)
 * and the census of the routes the composition claimed read equal across the two. ONE injected-leak control: a face that
 * serves the herm wiki's proposal outward makes the transcript and the census differ, and the witness names the probe.
 */
import { afterEach, describe, expect, test } from "vitest";
import { createServer, request, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exportFlowSnapshot } from "@lararium/mesh/flow-substrate";
import { FLOW_SOCKET_ROUTE } from "@lararium/mesh/flow-read-client";
import { placeSignerFromSeed } from "@lararium/mesh/place-signer";
import { RESTAND_PROPOSAL_LINE, RESTAND_PROPOSAL_TITLE, restandProposalVerb } from "@lararium/mesh/floor-pin";
import { mountHttpFaceDispatcher, type HttpFace } from "../src/http-face-dispatcher.js";
import { mountFlowReadFace } from "../src/flow-read-face.js";
import { floorGates } from "./flow-floor-rig.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const SEED = new Uint8Array(32).fill(7);
const servers: Server[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const s of servers.splice(0)) await new Promise<void>((r) => s.close(() => r()));
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function ask(origin: string, path: string, method: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = request(`${origin}${path}`, { method, headers: { connection: "close" } }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => {
        const headers: string[] = [];
        for (let i = 0; i < res.rawHeaders.length; i += 2) if (res.rawHeaders[i]!.toLowerCase() !== "date") headers.push(`${res.rawHeaders[i]!.toLowerCase()}: ${res.rawHeaders[i + 1]}`);
        resolve(`${method} ${path} -> ${res.statusCode} [${headers.join(" | ")}] ${Buffer.concat(chunks).toString("base64")}`);
      });
    });
    req.on("error", reject);
    req.end();
  });
}

/** The fixed probe set: every route shape the herm could answer, by every method a stranger tries. */
const PATHS = ["/", "/flow/pointer", `/flow/${"0".repeat(64)}.bin`, FLOW_SOCKET_ROUTE, "/herm", "/herm/restand-waits",
  `/wikis/herm/${encodeURIComponent(RESTAND_PROPOSAL_TITLE)}`, "/api/health", "/.well-known/lararium", "/recipes/herm/tiddlers.json"];
const METHODS = ["GET", "HEAD", "POST", "PUT", "OPTIONS"];

/** Stand the herm's public listener; lit, its inward work runs; leak, one face serves that work outward. */
async function transcript(opts: { lit: boolean; leak?: boolean }): Promise<{ lines: string[]; census: string[] }> {
  const server = createServer();
  const dispatcher = mountHttpFaceDispatcher(server);
  const census: string[] = [];
  const counted = { ...dispatcher, register: (face: HttpFace) => { census.push(...face.routeKeys); return dispatcher.register(face); } };
  const storageDir = mkdtempSync(join(tmpdir(), "herm-silence-")); dirs.push(storageDir);
  const repo = openRepo({ backend: new MemoryBackend() });
  const oracle = await repo.create<{ tiddlers: Record<string, unknown> }>({ tiddlers: { held: { text: "the map" } } });
  const face = await mountFlowReadFace({ httpServer: server, floorHandle: oracle, signer: placeSignerFromSeed(SEED), storageDir,
    gates: floorGates(["nexus-a.synthetic"], { posture: "open" }).gates, dispatcher: counted, exportSnapshot: (doc) => exportFlowSnapshot(doc as never) });
  if (opts.lit) {
    // THE HERM'S INWARD WORK: its clear wiki top takes the proposal and a sprite's record.
    const proposal = restandProposalVerb({ act: "alert", kind: "floor-reboot-pending" as never, why: "the accepted floor mounts at the next boot" });
    const herm = await repo.create<{ tiddlers: Record<string, unknown> }>({ tiddlers: {} });
    await herm.change((d) => { d.tiddlers[RESTAND_PROPOSAL_TITLE] = { ...proposal.args }; d.tiddlers["lar:///ha.ka.ba/herm/sprite/note"] = { text: "the floor reads clean", giver: "sprite" }; });
    if (opts.leak) {
      counted.register({ name: "leak", routeKeys: ["GET /herm/restand-waits"], owns: (req) => req.method === "GET" && req.url === "/herm/restand-waits",
        handle: (_req, res) => { res.writeHead(200, { "content-type": "text/plain" }); res.end(String((herm.doc()!.tiddlers[RESTAND_PROPOSAL_TITLE] as { text: string }).text)); } });
    }
  }
  servers.push(server);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const lines: string[] = [];
  for (const path of PATHS) for (const method of METHODS) lines.push(await ask(origin, path, method));
  face.dispose();
  dispatcher.dispose();
  await repo.shutdown();
  return { lines, census: census.sort() };
}

/** The probes whose answers differ between two transcripts. */
const differs = (a: readonly string[], b: readonly string[]): string[] => a.flatMap((line, i) => line === b[i] ? [] : [line.split(" -> ")[0]!]);

describe("the herm's public face stays silent while its inward work runs", () => {
  test("RED: the lit and unlit listeners answer a stranger byte for byte alike and claim the same routes", async () => {
    const unlit = await transcript({ lit: false });
    const lit = await transcript({ lit: true });
    expect(lit.lines.length).toBe(PATHS.length * METHODS.length);
    expect(differs(unlit.lines, lit.lines)).toEqual([]);
    expect(lit.census).toEqual(unlit.census);
    expect(lit.lines.join("\n")).not.toContain(Buffer.from(RESTAND_PROPOSAL_LINE).toString("base64").slice(0, 16));
  });

  test("CONTROL: one injected leak (a face serving the herm wiki's proposal) breaks the transcript and the census, by name", async () => {
    const unlit = await transcript({ lit: false });
    const leaked = await transcript({ lit: true, leak: true });
    expect(differs(unlit.lines, leaked.lines)).toEqual(["GET /herm/restand-waits"]);
    expect(leaked.census).toEqual([...unlit.census, "GET /herm/restand-waits"].sort());
  });
});
