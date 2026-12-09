import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { createServer } from "node:http";
import { WebSocket } from "ws";
import { dialIntentRelay } from "@lararium/mesh/intent-relay-door";
import { wsDialSocket, type WsLike } from "../../lararium-mesh/src/ws-dial-socket.js";
import { faceGateServer } from "../src/face-gate-server.js";
import { custodyGateDoor } from "../src/custody-seat.js";
import { intentRelayService } from "../src/intent-relay.js";
/** The service, its first sweep run: the caller holds it before that sweep, as the vessel does. */
async function standAndSweep(ports: Parameters<typeof intentRelayService>[0]): Promise<ReturnType<typeof intentRelayService>> {
  const service = intentRelayService(ports);
  await service.refresh();
  return service;
}

import { handDeadlines } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildAgentIntent } from "@lararium/mesh/intent-issue";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { intentEntryCid, intentEntryRecordsOfGroup } from "@lararium/mesh/intent-entry";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { PERSONA_MEMBERSHIP_PREFIX } from "@lararium/mesh/lar-uris";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { intentAdmissionCid, intentAdmissionRecordsOfGroup, readIntentAdmission } from "../../lararium-mesh/src/intent-admission.js";
import { runFoundTheFace } from "../src/index.js";
import { ownedStore } from "../src/owned-store.js";
import { storeDoorDirect } from "../src/store-door-verbs.js";
import { larBootstrapPath, larSealHome } from "../src/vessel-paths.js";
import { resolveIntentRelayFace } from "../src/intent-relay-face.js";
import { loadIntentFace } from "../src/commands/intent.js";
import * as intentLoader from "../src/commands/intent.js";
import * as relayKeys from "../src/intent-relay-key-store.js";
import { intentRelayKeyOrMint } from "../src/intent-relay-key-store.js";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { direct } from "./direct-store.js";
import { foundDirect, openTestCustody, seatSeedCharter } from "./found-route.js";

const ROOT = mkdtempSync(join(tmpdir(), "lar-relay-admission-"));
const storage = join(ROOT, "hearth", "vessel"), genesis = join(ROOT, "genesis");
const builtGenesis = join(new URL("../", import.meta.url).pathname, "..", "..", "genesis");
let group = "", catalogUrl = "";
afterAll(() => rmSync(ROOT, { recursive: true, force: true }));
const row = (verb: Parameters<typeof storeDoorDirect>[0], args: Record<string, unknown>) => withLarRoot(ROOT, async () => { await openTestCustody(); return storeDoorDirect(verb, args, { sealHome: larSealHome(), storageDir: storage }); });
beforeAll(async () => {
  mkdirSync(storage, { recursive: true }); mkdirSync(genesis, { recursive: true });
  cpSync(builtGenesis, genesis, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
  await withLarRoot(ROOT, () => foundDirect({ storageDir: storage, genesisDir: genesis }));
  await withLarRoot(ROOT, () => seatSeedCharter({ name: "relay-admission" }));
  await withLarRoot(ROOT, () => direct(runFoundTheFace)({ storageDir: storage, genesisDir: genesis }));
  await withLarRoot(ROOT, async () => {
    const packed = JSON.parse((JSON.parse(readFileSync(larBootstrapPath(), "utf8")) as { text: string }).text) as { tiddlers: Record<string, { text?: string }> };
    group = Object.entries(packed.tiddlers).find(([title]) => title.startsWith(`${PERSONA_MEMBERSHIP_PREFIX}/`))![1].text!;
    const bags = personaSiblingBagIds(personaBagIdFor(group))!;
    catalogUrl = await ownedStore(storage, async (repo) => {
      const catalog = repo.create<LarDoc>({ tiddlers: {
        [bags.persona]: { tiddler: { title: bags.persona, text: packed.tiddlers[bags.persona]!.text } },
        [bags.intents]: { tiddler: { title: bags.intents, text: packed.tiddlers[bags.intents]!.text } },
      } } as unknown as LarDoc);
      await repo.flush([catalog.documentId]); return catalog.url as string;
    });
    writeFileSync(join(storage, "catalog-url"), catalogUrl, "utf8");
  });
}, 240_000);

describe("relay admission over a founded face", () => {
  test("RED: argument substitution refuses on the face service path; CONTROL: unchanged entry lands durably and show lists its receipt", async () => {
    const seed = new Uint8Array(32).fill(37), agent = { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
    const granted = await row("intent-root", { action: "delegate", agent: agent.key, prefix: "MOVE", policy: { kind: "closed-args", args: { x: { type: "integer", oneOf: [1] } } }, until: `roster:${"c".repeat(64)}` }) as { cid: string };
    const entry = await buildAgentIntent({ group, signer: agent, delegation: granted.cid, verb: "MOVE", args: { x: 1 }, nonce: "", audience: { mode: "every" }, verbs: faceIntentVerbs() });
    await withLarRoot(ROOT, async () => {
      await openTestCustody(); await intentRelayKeyOrMint();
      await ownedStore(storage, async (repo) => {
        const loaded = await loadIntentFace(repo, catalogUrl, { group });
        const face = await resolveIntentRelayFace(group, { repo, catalogUrl });
        expect(face).not.toBeNull();
        expect(await resolveIntentRelayFace("missing", { repo, catalogUrl })).toBeNull();
        const flush = vi.spyOn(repo, "flush");
        const gate = faceGateServer(), http = createServer();
        http.on("upgrade", (req, socket, head) => { if (!gate.handleUpgrade(req, socket, head)) socket.destroy(); });
        await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
        const service = await standAndSweep({ gateServer: gate, rootDoor: custodyGateDoor(), deadlines: handDeadlines(), faces: async (g) => g === group ? face : null, log: () => {} });
        try {
          const pin = await service.enable(group), port = (http.address() as { port: number }).port;
          const submit = (raw: typeof entry) => dialIntentRelay({ pin, entry: raw, socket: wsDialSocket(`ws://127.0.0.1:${port}${pin.route}`, (url, protocols) => new WebSocket(url, protocols, { perMessageDeflate: false }) as unknown as WsLike) });
          const changed = { ...entry, body: { ...entry.body, args: { x: 2 } } };
          expect(await submit(changed)).toEqual({ status: "refused", refusal: "entry-refused" });
          expect(intentEntryRecordsOfGroup(loaded.plane.doc(), group)).toHaveLength(1);
          const result = await submit(entry);
          expect(result.status).toBe("admitted");
          expect(flush).toHaveBeenCalled();
          if (result.status !== "admitted") throw Error("not admitted");
          expect(intentAdmissionRecordsOfGroup(loaded.plane.doc(), group).map(intentAdmissionCid)).toContain(intentAdmissionCid(result.receipt as Parameters<typeof intentAdmissionCid>[0]));
        } finally { service.close(); gate.close(); await new Promise<void>((resolve) => http.close(() => resolve())); flush.mockRestore(); }
      });
    });
    const shown = await row("intent-show", {}) as { delegations: unknown[]; rows: Array<{ admissions: Array<{ cid: string; relay: string }> }> };
    expect(shown.delegations).toHaveLength(1);
    expect(shown.rows[0]!.admissions).toEqual([expect.objectContaining({ cid: expect.any(String), relay: expect.any(String) })]);
  }, 240_000);
});


test("RED: flush failure after append reports fault and retry recovers its receipt; CONTROL: working flush admits", async () => {
  const seed = new Uint8Array(32).fill(71), agent = { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
  const grant = await row("intent-root", { action: "delegate", agent: agent.key, prefix: "MOVE", policy: { kind: "closed-args", args: { x: { type: "integer", oneOf: [1, 2] } } }, until: `roster:${"d".repeat(64)}` }) as { cid: string };
  const entry = await buildAgentIntent({ group, signer: agent, delegation: grant.cid, verb: "MOVE", args: { x: 1 }, nonce: "", audience: { mode: "every" }, verbs: faceIntentVerbs() });
  await withLarRoot(ROOT, async () => { await openTestCustody(); await intentRelayKeyOrMint(); await ownedStore(storage, async repo => {
    const loaded = await loadIntentFace(repo, catalogUrl, { group }), face = await resolveIntentRelayFace(group, { repo, catalogUrl });
    if (!face) throw Error("held face missing");
    const flush = vi.spyOn(repo, "flush").mockRejectedValueOnce(new Error("flush failed"));
    try {
      const failed = await face.admit(entry);
      const receipts = intentAdmissionRecordsOfGroup(loaded.plane.doc(), group).filter((r: any) => r.body.entry === intentEntryCid(entry));
      expect(receipts).toHaveLength(1);
      const retry = await face.admit(entry);
      expect(failed).toEqual({ status: "fault" });
      expect(retry.status).toBe("duplicate");
      if (retry.status === "duplicate") expect(retry.receipt).toEqual(receipts[0]);
      expect(intentEntryRecordsOfGroup(loaded.plane.doc(), group).filter((r: any) => r.body.entry === "intent" && r.body.issuer === agent.key && r.body.args.x === 1)).toHaveLength(1);
      expect(intentAdmissionRecordsOfGroup(loaded.plane.doc(), group).filter((r: any) => r.body.entry === intentEntryCid(entry))).toHaveLength(1);
      const control = await buildAgentIntent({ group, signer: agent, delegation: grant.cid, verb: "MOVE", args: { x: 2 }, nonce: "", audience: { mode: "every" }, verbs: faceIntentVerbs() });
      expect((await face.admit(control)).status).toBe("admitted");
    } finally { flush.mockRestore(); }
  }); });
}, 240_000);

test("RED: key rotation between public-key read and signing cannot produce an unverifiable receipt; CONTROL: stable key verifies", async () => {
  const seed = new Uint8Array(32).fill(72), agent = { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
  const grant = await row("intent-root", { action: "delegate", agent: agent.key, prefix: "MOVE", policy: { kind: "closed-args", args: { x: { type: "integer", oneOf: [1, 2] } } }, until: `roster:${"e".repeat(64)}` }) as { cid: string };
  const make = (x: number) => buildAgentIntent({ group, signer: agent, delegation: grant.cid, verb: "MOVE", args: { x }, nonce: "", audience: { mode: "every" }, verbs: faceIntentVerbs() });
  await withLarRoot(ROOT, async () => { await openTestCustody(); await intentRelayKeyOrMint(); await ownedStore(storage, async repo => {
    const loaded = await loadIntentFace(repo, catalogUrl, { group }), face = await resolveIntentRelayFace(group, { repo, catalogUrl });
    if (!face) throw Error("held face missing");
    const original = relayKeys.signAsIntentRelay;
    const sign = vi.spyOn(relayKeys, "signAsIntentRelay").mockImplementationOnce(async image => { await relayKeys.rotateIntentRelayKey(); return original(image); });
    try {
      const entry = await make(1), result = await face.admit(entry);
      const stored = intentAdmissionRecordsOfGroup(loaded.plane.doc(), group).filter((r: any) => r.body.entry === intentEntryCid(entry));
      if (result.status === "admitted" || result.status === "duplicate") expect(readIntentAdmission(result.receipt, { group }).ok).toBe(true);
      for (const receipt of stored) expect(readIntentAdmission(receipt, { group }).ok).toBe(true);
      sign.mockRestore();
      const control = await face.admit(await make(2));
      expect(control.status).toBe("admitted");
      if (control.status === "admitted") expect(readIntentAdmission(control.receipt, { group }).ok).toBe(true);
    } finally { sign.mockRestore(); }
  }); });
}, 240_000);


test("RED: a held face reads a KEL that changed after signing, live, in the commit turn; CONTROL: unchanged face admits", async () => {
  const seed = new Uint8Array(32).fill(73), agent = { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
  const grant = await row("intent-root", { action: "delegate", agent: agent.key, prefix: "MOVE", policy: { kind: "closed-args", args: { x: { type: "integer", oneOf: [1, 2] } } }, until: `roster:${"f".repeat(64)}` }) as { cid: string };
  const make = (x: number) => buildAgentIntent({ group, signer: agent, delegation: grant.cid, verb: "MOVE", args: { x }, nonce: "", audience: { mode: "every" }, verbs: faceIntentVerbs() });
  await withLarRoot(ROOT, async () => { await openTestCustody(); await intentRelayKeyOrMint(); await ownedStore(storage, async repo => {
    const loaded = await loadIntentFace(repo, catalogUrl, { group }), face = await resolveIntentRelayFace(group, { repo, catalogUrl });
    if (!face) throw Error("held face missing");
    let changed = false, resume!: () => void, started!: () => void;
    const gate = new Promise<void>(r => { resume = r; }), entered = new Promise<void>(r => { started = r; });
    const originalLoad = intentLoader.loadIntentFace, originalSign = relayKeys.signAsIntentRelay;
    // The loader seam models the board's replica turning to a chain that no longer verifies after sync: the loaded face reads it live.
    const loader = vi.spyOn(intentLoader, "loadIntentFace").mockImplementation(async (...args) => {
      const fresh = await originalLoad(...args);
      return { ...fresh, kelChain: () => (changed ? [] : fresh.kelChain()) };
    });
    const sign = vi.spyOn(relayKeys, "signAsIntentRelay").mockImplementationOnce(async bytes => { started(); await gate; return originalSign(bytes); });
    try {
      const entry = await make(1), beforeEntries = intentEntryRecordsOfGroup(loaded.plane.doc(), group).length, beforeReceipts = intentAdmissionRecordsOfGroup(loaded.plane.doc(), group).length;
      const pending = face.admit(entry);
      await entered; changed = true; resume();
      expect((await pending).status).toBe("refused");
      expect(loader.mock.calls.length).toBe(1);
      expect(intentEntryRecordsOfGroup(loaded.plane.doc(), group)).toHaveLength(beforeEntries);
      expect(intentAdmissionRecordsOfGroup(loaded.plane.doc(), group)).toHaveLength(beforeReceipts);
      changed = false;
      expect((await face.admit(await make(2))).status).toBe("admitted");
    } finally { sign.mockRestore(); loader.mockRestore(); }
  }); });
}, 240_000);
