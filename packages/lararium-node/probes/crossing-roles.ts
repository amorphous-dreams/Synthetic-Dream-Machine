import { mkdtempSync, writeFileSync, readFileSync, watch, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
/**
 * crossing-roles — the two halves of the containerized crossing over the SEALED GATE, each a function a probe calls and a
 * node test runs in-process.
 *
 * The NODE half (`standCrossingDaemon`) stands a sovereign gate (`faceGateServer` over a gate whose sessions a
 * `gateSyncServer` reads), its hives, and a seeded document on open ground. The CLIENT half (`crossRole`) stands its own hives,
 * wears a face and calls the gate with a `GateDial`; its verdict says whether the gate did the right thing for its role:
 *
 *   admitted    a face the Nexus admitted CROSSES, reads the seeded doc and writes back.
 *   anon        a gate that admits NOBODY turns that same face away; the denied leaf then founds its OWN island.
 *   impostor    a presentation whose certificate and admit are the admitted face's, signed by ANOTHER face's session
 *               signer, is refused: possession proves who, never a claim.
 *   wrong-bind  a presentation bound to an audience the gate did not arm is refused.
 *
 * A denial reads as silence on the wire: the gate answers nothing, and no link stands. The gate's own receipt proves it. The world both halves
 * stand in derives from one label (`synthetic-gate-world`), so the two containers share only a volume: the gate's pin, the
 * doc's URL and the port ride `crossing.json`.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/browser-crossing
 */
import { createServer, type Server } from "node:http";
import { randomBytes } from "node:crypto";
import { documentIdToBinary, parseAutomergeUrl } from "@automerge/automerge-repo";
import { standVesselHives, type VesselHives } from "@lararium/keyhive/vessel-hives";
import { hex } from "@lararium/mesh/crypto";
import { deterministicDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { openRepo, type AutomergeUrl, type DocHandle } from "@lararium/mesh/automerge-repo";
import { GateDial } from "@lararium/mesh/gate-dial";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { wireKey } from "@lararium/mesh/proven-wire";
import { type FederationPosture } from "@lararium/mesh/federation-gate";
import { CROSSING_AUDIENCE, crossingFace, forgedFace, standCrossingGate, type CrossingFace } from "./crossing-synthetic-world.js";
import type { GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { faceGateServer, gateSessionRegistry } from "../src/face-gate-server.js";
import { gateSyncServer } from "../src/gate-sync-server.js";
import { openHiveFiles } from "../src/hive-files.js";
import { nodeDialSocket } from "../src/node-dial-socket.js";

export const CROSSING_NEXUS = "crossing.nexus.synthetic";
export const WRONG_AUDIENCE = "lar:///ha.ka.ba/bags/personal";
export const GREETING_KEY = "lar:///ha.ka.ba/bags/crossroads/greeting";
export const REPLY_KEY = "lar:///ha.ka.ba/bags/personal/reply";
export type CrossRole = "admitted" | "anon" | "impostor" | "wrong-bind";
export type GreetDoc = { tiddlers: Record<string, { text: string }> };

/** The one public board the crossing serves. Both halves seat it on open ground, so no lock stands between them. */
const BOARD_LABEL = "board:crossing-greeting";

/** One crossing vessel: a place hive under a seed of its own, serving the board at `docUrl` and nothing else open. */
async function crossingVessel(docUrl: AutomergeUrl): Promise<{ hives: VesselHives; seed: Uint8Array; drop(): Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), "crossing-hives-"));
  const seed = Uint8Array.from(randomBytes(32));
  const address = hex(documentIdToBinary(parseAutomergeUrl(docUrl).documentId)!).padEnd(64, "0");
  const hives = await standVesselHives(
    { seed: async () => Uint8Array.from(seed), rests: await openHiveFiles(join(dir, "place")), serves: (store) => store === address },
    (where, error) => { console.warn(`[crossing] ${where}: ${String(error)}`); },
  );
  hives.begins(address, null);
  return { hives, seed, drop: async () => { await hives.close(); rmSync(dir, { recursive: true, force: true }); } };
}

/** The coordinates the daemon publishes to the client: plain strings, so they ride a JSON file on the shared volume. */
export interface CrossingCoordinates { readonly pin: GateBundlePin; readonly docUrl: string; readonly port: number; readonly receipts: string }

export interface CrossingDaemon {
  readonly coordinates: CrossingCoordinates;
  /** Resolves once a peer's write-back has landed in the seeded doc. */
  readonly sawReply: Promise<void>;
  /** Peers the gate has seated on its sync server. */
  seated(): number;
  close(): Promise<void>;
}

/** Stand the node half. `admit: "none"` holds no Nexus root, so the gate turns every face away. */
export async function standCrossingDaemon(opts: {
  port: number; host?: string; greet: string; admit: "from-file" | "none"; posture?: FederationPosture; receiptDir?: string; log?: (line: string) => void;
}): Promise<CrossingDaemon> {
  const log = opts.log ?? (() => { /* quiet */ });
  const receiptDir = opts.receiptDir ?? mkdtempSync(join(tmpdir(), "crossing-receipts-"));
  const receipts = join(receiptDir, "gate-receipts.json");
  const record = { refused: [] as string[], replied: false };
  const publish = () => writeFileSync(receipts, JSON.stringify(record));
  publish();
  const docUrl = deterministicDocUrl(BOARD_LABEL);
  const vessel = await crossingVessel(docUrl);
  const gateSync = gateSyncServer({ homes: () => [{ key: wireKey(vessel.seed), backend: vessel.hives.place.backend }] });
  const registry = gateSessionRegistry((channel, session) => gateSync.onOpen(channel, session));
  const stood = await standCrossingGate({
    onRefuse: reason => { record.refused.push(reason); publish(); },
    nexus: CROSSING_NEXUS, sessions: registry.table, admitting: opts.admit !== "none", ...(opts.posture ? { posture: opts.posture } : {}),
  });
  const server = faceGateServer();
  server.stand({ gate: stood.gate, pin: stood.pin });
  const http: Server = createServer();
  http.on("upgrade", (req, socket, head) => { if (!server.handleUpgrade(req, socket, head)) socket.destroy(); });

  const repo = openRepo({ backend: vessel.hives.backend });
  const doc = await materializeSharedLarDoc(repo, docUrl, BOARD_LABEL) as unknown as DocHandle<GreetDoc>;
  await doc.change((d) => { d.tiddlers[GREETING_KEY] = { text: opts.greet }; });
  await repo.flush();
  let saw: () => void = () => { /* set below */ };
  const sawReply = new Promise<void>((resolve) => { saw = resolve; });
  doc.on("change", () => {
    if (doc.doc()?.tiddlers?.[REPLY_KEY]) { record.replied = true; publish(); log("[crossing-daemon] ✓ observed the leaf's write-back — the breath runs both ways"); saw(); }
  });

  await new Promise<void>((resolve, reject) => { http.once("error", reject); http.listen(opts.port, opts.host ?? "0.0.0.0", () => resolve()); });
  const port = (http.address() as { port: number }).port;
  log(`[crossing-daemon] admit policy=${opts.admit} → gate ${opts.admit === "none" ? "admits nobody" : "admits the crossing face"}`);
  return {
    coordinates: { pin: stood.pin, docUrl: doc.url, port, receipts }, sawReply, seated: () => gateSync.links().length,
    close: async () => {
      await repo.shutdown().catch(() => { /* already down */ });
      await vessel.drop();
      server.close(); registry.close(); gateSync.close();
      await new Promise<void>((resolve) => http.close(() => resolve()));
      if (!opts.receiptDir) rmSync(receiptDir, { recursive: true, force: true });
    },
  };
}

/** What a role's crossing came to. `ok` says the gate did the right thing for the role. */
export interface CrossVerdict {
  readonly role: CrossRole;
  readonly outcome: "synced" | "denied";
  readonly ok: boolean;
  readonly detail: string;
}

/** The face a role wears, and the audience it binds. */
async function roleFace(role: CrossRole): Promise<{ face: CrossingFace; audience: string }> {
  const face = role === "impostor" ? await forgedFace(CROSSING_NEXUS, "crossing leaf", "crossing forger") : await crossingFace(CROSSING_NEXUS, "crossing leaf");
  return { face, audience: role === "wrong-bind" ? WRONG_AUDIENCE : CROSSING_AUDIENCE };
}

/**
 * Cross as `role` against the daemon at `host:port`: dial with a face presentation, then wait for the seeded doc. The
 * window is a bound the caller names; a denial is the doc never arriving inside it.
 */
export async function crossRole(role: CrossRole, at: { host: string; coordinates: CrossingCoordinates }, opts: {
  greet: string; log?: (line: string) => void;
}): Promise<CrossVerdict> {
  const log = opts.log ?? (() => { /* quiet */ });
  const { face, audience } = await roleFace(role);
  const { pin, port, docUrl } = at.coordinates;
  const pins = hearthPinIndex();
  pins.put("hearth-crossing", pin);
  let anergy = "";
  let refusedHere!: () => void;
  const locallyRefused = new Promise<"denied">(resolve => { refusedHere = () => resolve("denied"); });
  const cancellation = new AbortController();
  const before = (JSON.parse(readFileSync(at.coordinates.receipts, "utf8")) as { refused: string[] }).refused.length;
  const refused = fixtureReceipt(at.coordinates.receipts, entry => entry.refused.length > before, cancellation.signal).then(() => "denied" as const);
  const vessel = await crossingVessel(docUrl as AutomergeUrl);
  const repo = openRepo({ backend: vessel.hives.backend });
  const url = `ws://${at.host}:${String(port)}${pin.route}`;
  const dial = new GateDial({
    url, pins, hearth: "hearth-crossing", nexus: pin.nexus, audience, dialSocket: () => nodeDialSocket(url),
    presentation: { certificate: face.certificate, signer: face.signer, arm: face.arm, history: face.history },
    key: wireKey(vessel.seed), backend: vessel.hives.place.backend,
  });
  dial.onState((state) => { if (state.state === "refused") { anergy = state.reason; refusedHere(); } });
  log(`[crossing-client] (${role}) CROSSING → ${at.host}:${String(port)} (aud=${audience === CROSSING_AUDIENCE ? "daemon" : "personal(wrong)"})`);
  dial.connect();
  // A board no peer holds never reads ready: a denied crossing is the doc not arriving, and the gate's receipt says so.
  let handle: DocHandle<GreetDoc> | null = null;
  const arrived = new Promise<"synced">((resolve) => {
    const query = repo.query<GreetDoc>(docUrl as AutomergeUrl);
    const read = (): void => {
      const state = query.state();
      if (state.status !== "ready" || handle) return;
      const h = handle = state.handle;
      const check = (): void => { if (h.doc()?.tiddlers?.[GREETING_KEY]) resolve("synced"); };
      h.on("change", check); check();
    };
    query.subscribe(read); read();
  });
  const outcome = await Promise.race([arrived, refused, locallyRefused]);

  let verdict: CrossVerdict;
  if (role === "admitted") {
    const h = handle as DocHandle<GreetDoc> | null;
    const got = outcome === "synced" ? h?.doc()?.tiddlers?.[GREETING_KEY]?.text : undefined;
    if (outcome !== "synced") verdict = { role, outcome, ok: false, detail: "expected to CROSS but was denied" };
    else if (got !== opts.greet) verdict = { role, outcome, ok: false, detail: `content mismatch: "${String(got)}"` };
    else {
      await h!.change((d) => { d.tiddlers[REPLY_KEY] = { text: "a citizen answers" }; });
      await repo.flush();
      await fixtureReceipt(at.coordinates.receipts, entry => entry.replied, cancellation.signal);
      verdict = { role, outcome, ok: true, detail: `crossed + read the mesh: "${got}"` };
    }
  } else {
    verdict = outcome === "synced"
      ? { role, outcome, ok: false, detail: "SECURITY FAILURE — the gate admitted a leaf it must refuse" }
      : { role, outcome, ok: true, detail: `correctly DENIED at the gate${anergy ? ` (${anergy})` : ""}` };
  }
  cancellation.abort();
  await dial.disconnect();
  await repo.shutdown().catch(() => { /* already down */ });
  await vessel.drop();
  return verdict;
}

/** The private fixture channel supplies positive refusal/reply evidence; subscribe before reading. */
function fixtureReceipt(path: string, accepts: (entry: { refused: string[]; replied: boolean }) => boolean, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    const done = () => { watcher.close(); signal.removeEventListener("abort", done); resolve(); };
    const read = () => {
      try { if (accepts(JSON.parse(readFileSync(path, "utf8")))) done(); } catch { /* the next file event rereads the record */ }
    };
    const watcher = watch(dirname(path), read);
    signal.addEventListener("abort", done, { once: true });
    if (signal.aborted) done(); else read();
  });
}
