/**
 * intent-command-live — the store-door entries of `lares intent` over a really founded face: the entry proves the intents plane
 * against the face's signed log, issues under the face atom, reads the plane back, and the persona root's word voids.
 * Reds: a spread single-effect request refuses before any write; an unregistered plane refuses by name. Controls: a
 * pinned `face-join` issues, carries this vessel's own ContactCard and complete device edge, and keeps one id on replay;
 * a face-join pinned to another hearth is its own intent, replayed only by its own pin.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { PERSONA_MEMBERSHIP_PREFIX } from "@lararium/mesh/lar-uris";
import { intentEntryRecordsOfGroup } from "@lararium/mesh/intent-entry";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { runFoundTheFace } from "../src/index.js";
import { ownedStore } from "../src/owned-store.js";
import { storeDoorDirect } from "../src/store-door-verbs.js";
import { larBootstrapPath, larSealHome } from "../src/vessel-paths.js";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { direct } from "./direct-store.js";
import { foundDirect, openTestCustody, seatSeedCharter } from "./found-route.js";
import { readSocialBootstrap } from "../src/social-bootstrap.js";

const ROOT = join(tmpdir(), `lar-intent-live-${Date.now()}`);
const storage = join(ROOT, "hearth", "vessel"), genesis = join(ROOT, "genesis");
const BUILT_GENESIS = join(new URL("../", import.meta.url).pathname, "..", "..", "genesis");
afterAll(() => { try { rmSync(ROOT, { recursive: true, force: true }); } catch { /* best effort */ } });

let group = "";
const entry = (verb: Parameters<typeof storeDoorDirect>[0], args: Record<string, unknown>) =>
  withLarRoot(ROOT, async () => { await openTestCustody(); return storeDoorDirect(verb, args, { sealHome: larSealHome(), storageDir: storage }); });

beforeAll(async () => {
  mkdirSync(storage, { recursive: true });
  mkdirSync(genesis, { recursive: true });
  cpSync(BUILT_GENESIS, genesis, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
  await withLarRoot(ROOT, () => foundDirect({ storageDir: storage, genesisDir: genesis }));
  await withLarRoot(ROOT, () => seatSeedCharter({ name: "vessel-intent" }));
  await withLarRoot(ROOT, () => direct(runFoundTheFace)({ storageDir: storage, genesisDir: genesis }));
  await withLarRoot(ROOT, async () => {
    const packed = ({ tiddlers: readSocialBootstrap(larBootstrapPath()) }) as { tiddlers: Record<string, { text?: string }> };
    group = Object.entries(packed.tiddlers).find(([title]) => title.startsWith(`${PERSONA_MEMBERSHIP_PREFIX}/`))![1].text!;
    const bags = personaSiblingBagIds(personaBagIdFor(group))!;
    const catalogUrl = await ownedStore(storage, async (repo) => {
      const catalog = repo.create<LarDoc>({ tiddlers: {
        [bags.persona]: { tiddler: { title: bags.persona, text: packed.tiddlers[bags.persona]!.text } },
        [bags.intents]: { tiddler: { title: bags.intents, text: packed.tiddlers[bags.intents]!.text } },
      } } as unknown as LarDoc);
      await repo.flush([catalog.documentId]);
      return catalog.url as string;
    });
    writeFileSync(join(storage, "catalog-url"), catalogUrl, "utf8");
  });
}, 240_000);

describe("lares intent over a founded face", () => {
  test("RED: a spread single-effect request refuses by name and writes nothing; CONTROL: a face-join issues pinned to the hearth with this vessel's card and edge, and a replay keeps one id", async () => {
    const spread = await entry("intent-issue", { intentVerb: "face-join", every: true, args: { summons: {} } });
    expect(JSON.stringify(spread)).toMatch(/single-effect-unpinned|refused/);
    const first = await entry("intent-issue", { intentVerb: "face-join" });
    expect(first).toMatchObject({ id: expect.stringMatching(/^[0-9a-f]{64}$/) });
    const replay = await entry("intent-issue", { intentVerb: "face-join" });
    expect((replay as { id: string }).id).toBe((first as { id: string }).id);
    const shown = (await entry("intent-show", {})) as { entries: Array<{ id: string; verb: string }> };
    expect(shown.entries.filter((r) => r.verb === "face-join")).toHaveLength(1);
    const records = await ownedStore(storage, async (repo) => {
      const catalogUrl = readFileSync(join(storage, "catalog-url"), "utf8").trim();
      const catalog = (await repo.find<LarDoc>(catalogUrl as never)).doc()!;
      const url = (catalog.tiddlers[personaSiblingBagIds(personaBagIdFor(group))!.intents] as { tiddler: { text: string } }).tiddler.text;
      return intentEntryRecordsOfGroup((await repo.find<LarDoc>(url as never)).doc(), group) as Array<{ body: { verb?: string; args?: { summons?: { contactCard: string; deviceEdge: unknown } } } }>;
    });
    const summons = records.find((r) => r.body.verb === "face-join")!.body.args!.summons!;
    expect(summons.contactCard.length).toBeGreaterThan(10);
    expect(summons.deviceEdge).toBeTruthy();
  }, 240_000);

  test("RED (Sol): a face-join pinned to another hearth is its own intent, never a replay of the standing one", async () => {
    const standing = ((await entry("intent-show", {})) as { entries: Array<{ id: string; verb: string }> }).entries.find((r) => r.verb === "face-join")!;
    const elsewhere = await entry("intent-issue", { intentVerb: "face-join", to: "99".repeat(32) }) as { id: string; replayed?: boolean };
    expect(elsewhere.replayed, "a summons pinned elsewhere issues its own").toBeFalsy();
    expect(elsewhere.id).not.toBe(standing.id);
    const again = await entry("intent-issue", { intentVerb: "face-join", to: "99".repeat(32) }) as { id: string; replayed?: boolean };
    expect(again.id, "the same pin replays its own").toBe(elsewhere.id);
  }, 240_000);

  test("the persona root's cancel voids the intent the face atom issued; show names the void", async () => {
    const id = ((await entry("intent-show", {})) as { entries: Array<{ id: string }> }).entries[0]!.id;
    await entry("intent-root", { action: "cancel", target: id });
    const after = (await entry("intent-show", {})) as { entries: Array<{ id: string; status: string }> };
    expect(after.entries.find((r) => r.id === id)!.status).toBe("void");
  }, 240_000);

  test("RED: a malformed grant refuses before any write; CONTROL: the persona root grants a far agent and revokes it by cid, and show lists each status", async () => {
    const agent = "ab".repeat(32), cite = `roster:${"c".repeat(64)}`;
    const policy = { kind: "closed-args", args: { x: { type: "integer" } } };
    const before = ((await entry("intent-show", { action: "delegations" })) as { delegations: unknown[] }).delegations;
    expect(before).toEqual([]);
    for (const bad of [{ agent, prefix: "*", policy, until: cite }, { agent, prefix: "MOVE", policy: { kind: "open", args: {} }, until: cite }, { agent, prefix: "MOVE", policy }]) {
      expect(JSON.stringify(await entry("intent-root", { action: "delegate", ...bad }))).toMatch(/delegation|refused/);
    }
    expect(((await entry("intent-show", { action: "delegations" })) as { delegations: unknown[] }).delegations).toEqual([]);
    const granted = (await entry("intent-root", { action: "delegate", agent, prefix: "MOVE", policy, until: cite })) as { cid: string };
    expect(granted.cid).toMatch(/^[0-9a-f]{64}$/);
    const listed = (await entry("intent-show", { action: "delegations" })) as { delegations: Array<{ cid: string; agent: string; prefix: string; status: string }> };
    expect(listed.delegations).toEqual([expect.objectContaining({ cid: granted.cid, agent, prefix: "MOVE", status: "live" })]);
    const revoked = (await entry("intent-root", { action: "delegate-revoke", target: granted.cid })) as { cid: string };
    const after = (await entry("intent-show", {})) as { delegations: Array<{ cid: string; status: string; revokedBy: string | null }> };
    expect(after.delegations).toEqual([expect.objectContaining({ cid: granted.cid, status: "revoked", revokedBy: revoked.cid })]);
    expect(JSON.stringify([granted, listed, revoked, after])).not.toMatch(/seed|secret/i);
  }, 240_000);

  test("RED: relay status begins off and disable closes it; CONTROL: enable exposes only public pin and key, rotate changes the public key", async () => {
    expect(await entry("intent-relay-status", { face: "bad" })).toMatchObject({ refusal: "intent-relay-status-refused" });
    const off = await entry("intent-relay-status", {});
    expect(off).toMatchObject({ enabled: false, path: null, pin: null });
    const enabled = await entry("intent-relay-enable", {});
    expect(enabled).toMatchObject({ enabled: true, path: expect.stringMatching(/^\/ws\/intent-relay\//), pin: { tier: "sovereign", route: "/ws/intent-relay" }, key: expect.stringMatching(/^[0-9a-f]{64}$/) });
    const status = await entry("intent-relay-status", {});
    expect(status).toMatchObject({ enabled: true, path: enabled["path"], key: enabled["key"] });
    const pin = status["pin"] as { nexus: string; transportKey: string; signingKey: string };
    const publicKeys = new Set([pin.transportKey, pin.signingKey, status["key"], ...(pin.nexus.match(/.{64}/g) ?? [])]);
    const allHexKeys = JSON.stringify(status).match(/[0-9a-f]{64}/g) ?? [];
    expect(allHexKeys.length).toBeGreaterThan(0);
    for (const hex of allHexKeys) expect(publicKeys.has(hex), hex).toBe(true);
    const rotated = await entry("intent-relay-rotate", {});
    expect(rotated).toMatchObject({ previous: enabled["key"], key: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(rotated["key"]).not.toBe(enabled["key"]);
    const closed = await entry("intent-relay-disable", {});
    expect(closed).toMatchObject({ enabled: false, path: null, pin: null });
  }, 240_000);
});
