/**
 * resolve-binding.test.ts — S7.5/S7.6 personal/draft binding resolver.
 *
 * Proves the host-layer mint/reuse contract for the (PersonaGroup ×
 * recipe-fingerprint) → docUrl bindings:
 *
 *   - mint-on-absent: create → registerBag → delegate → write binding tiddler
 *   - delegation binds to the PersonaGroup AGENT id with access "admin"
 *     (edit-intent rounds up — grain debt, keyhive-provider.ts:150)
 *   - the binding tiddler carries the audit fields (kind/fingerprint/trace/by)
 *   - reuse-on-present: returns the stored url, mints/delegates nothing
 *
 * The cross-device + eventual-consistency matrix (S7.7) needs a two-vessel
 * harness and lives separately; this suite locks the single-vessel contract.
 *
 * Canon: lar:///ha.ka.ba/lararium/api/personal-slot
 */

import { describe, test, expect } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import { type LarDoc, emptyLarDoc, mutableLarRecord, tiddlerText } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { DAEMON_BAG_ID, PERSONAL_BINDINGS_PREFIX, DRAFT_BINDINGS_PREFIX, slotBindingKey } from "@lararium/mesh/lar-uris";
import type { DocHandle } from "@automerge/automerge-repo";
import { resolveOrMintBinding, makeFaceBagDoor, type CapabilityProvider, type DelegateArgs } from "@lararium/keyhive";
import { plainRecordOrNull } from "@lararium/mesh/stored-value";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const AGENT_HEX  = "0xfeedface";
const MINTED_BY  = "0xdeadbeef";
const FINGERPRINT = "abc123fingerprint";

/** Recording fake — only the two methods resolveOrMintBinding touches. */
function makeFakeKeyhive() {
  const registered: string[] = [];
  const delegations: DelegateArgs[] = [];
  const provider = {
    adoptBag() {},
    async holdsHand() { return true; },
    async remintBag(bagUrl: string) { return { docId: `doc-again-${bagUrl}` }; },
    async registerBag(bagUrl: string) {
      registered.push(bagUrl);
      return { docId: `doc-${bagUrl}` };
    },
    async delegate(args: DelegateArgs) {
      delegations.push(args);
      return { delegationId: "del-1", bytes: new Uint8Array() };
    },
  } as unknown as CapabilityProvider;
  return { provider, registered, delegations };
}

/** Build an daemon-bag composite (the shape both host + island pass), plus the
 *  underlying handle for direct assertions/seeding. */
async function makeDaemonStore(repo: Repo): Promise<{ daemonStore: CompositeStore; daemonHandle: DocHandle<LarDoc> }> {
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const daemonStore = new CompositeStore();
  const layer = new AutomergeDocStore(daemonHandle, DAEMON_BAG_ID);
  daemonStore.addLayer({ bagId: DAEMON_BAG_ID, store: layer, writable: true });
  layer.markSyncComplete();
  return { daemonStore, daemonHandle };
}

function commonArgs(repo: Repo, daemonStore: CompositeStore, keyhive: CapabilityProvider) {
  return {
    fingerprint:           FINGERPRINT,
    repo,
    daemonStore,
    keyhive,
    personaGroupId: AGENT_HEX,
    mintedByHex:           MINTED_BY,
    recipeTrace:           { wikiDocId: "automerge:wiki", libraryBagDocIds: [] as readonly string[] },
  } as const;
}

describe("resolveOrMintBinding", () => {
  test("mint-on-absent: the face creates and grants its document, then records the binding", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore, daemonHandle } = await makeDaemonStore(repo);
    const { provider, registered } = makeFakeKeyhive();
    const face = makeFakeKeyhive();

    const result = await resolveOrMintBinding({
      ...commonArgs(repo, daemonStore, provider),
      faceDoor: makeFaceBagDoor({ face: face.provider, groupId: AGENT_HEX }),
      kind: "personal-binding", prefix: PERSONAL_BINDINGS_PREFIX,
    });

    expect(result.minted).toBe(true);
    expect(result.url).toMatch(/^automerge:/);

    expect(registered).toEqual([]);
    expect(face.registered).toEqual([result.url]);
    expect(face.delegations).toHaveLength(1);
    expect(face.delegations[0]).toEqual({
      bagUrl:   result.url,
      audience: AGENT_HEX,    // stable PersonaGroup agent id
      access:   "admin",      // edit-intent rounds up to admin (grain debt)
    });

    // Binding tiddler recorded in the daemon doc under the personal prefix.
    const key = slotBindingKey(PERSONAL_BINDINGS_PREFIX, FINGERPRINT, AGENT_HEX);
    const rec = plainRecordOrNull(daemonHandle.doc()?.tiddlers?.[key]);
    expect(tiddlerText(rec)).toBe(result.url);
    expect(rec?.tiddler.kind).toBe("personal-binding");
    expect(rec?.tiddler.fingerprint).toBe(FINGERPRINT);
    expect(rec?.tiddler["minted-by"]).toBe(MINTED_BY);
    expect(typeof rec?.tiddler["recipe-trace"]).toBe("string");
  });

  test("★ a binding and its mint tiddler name no moment: every field reads the same from any clock ★", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore, daemonHandle } = await makeDaemonStore(repo);
    const { provider } = makeFakeKeyhive();
    const result = await resolveOrMintBinding({
      ...commonArgs(repo, daemonStore, provider),
      kind: "personal-binding", prefix: PERSONAL_BINDINGS_PREFIX,
    });
    const tiddlers = Object.entries(daemonHandle.doc()?.tiddlers ?? {}).map(([title, stored]) => ({ title, record: plainRecordOrNull(stored)! }));
    const binding = tiddlers.find((r) => r.title === slotBindingKey(PERSONAL_BINDINGS_PREFIX, FINGERPRINT, AGENT_HEX))!;
    const mint = tiddlers.find((r) => r.title.includes("-minted/"))!;
    // The fields a binding carries, whole: what it names, who minted it, whom it reaches. No field holds a time.
    expect(Object.keys(binding.record.tiddler).filter((k) => k !== "title").sort()).toEqual(
      ["face-reach", "fingerprint", "keyhive-doc-id", "kind", "minted-by", "recipe-trace", "text"]);
    expect(Object.keys(mint.record.tiddler).filter((k) => k !== "title").sort()).toEqual(
      ["binding-kind", "fingerprint", "kind", "minted-by", "text"]);
    const moment = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
    for (const { record } of [binding, mint]) {
      for (const value of Object.values(record.tiddler)) expect(moment.test(String(value))).toBe(false);
    }
    // CONTROL: the audit a binding keeps stands whole, and the pattern reads a moment where one stands.
    expect(binding.record.tiddler["minted-by"]).toBe(MINTED_BY);
    expect(tiddlerText(binding.record)).toBe(result.url);
    expect(moment.test(new Date(0).toISOString())).toBe(true);
  });

  test("reuse-on-present: returns the stored url, mints/delegates nothing", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore, daemonHandle } = await makeDaemonStore(repo);
    const { provider, registered, delegations } = makeFakeKeyhive();

    // Pre-seed an existing binding tiddler.
    const key = slotBindingKey(DRAFT_BINDINGS_PREFIX, FINGERPRINT, AGENT_HEX);
    const existingUrl = "automerge:already-bound";
    await daemonHandle.change((doc) => {
      doc.tiddlers[key] = mutableLarRecord(key, { text: existingUrl }, "test-seed");
    });

    const result = await resolveOrMintBinding({
      ...commonArgs(repo, daemonStore, provider),
      kind: "draft-binding", prefix: DRAFT_BINDINGS_PREFIX,
    });

    expect(result).toMatchObject({ url: existingUrl, minted: false });
    expect(registered).toEqual([]);     // no mint
    expect(delegations).toEqual([]);    // no delegation
  });

  test("personal and draft bind under parallel prefixes for the same fingerprint", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore, daemonHandle } = await makeDaemonStore(repo);
    const { provider } = makeFakeKeyhive();

    const personal = await resolveOrMintBinding({
      ...commonArgs(repo, daemonStore, provider),
      kind: "personal-binding", prefix: PERSONAL_BINDINGS_PREFIX,
    });
    const draft = await resolveOrMintBinding({
      ...commonArgs(repo, daemonStore, provider),
      kind: "draft-binding", prefix: DRAFT_BINDINGS_PREFIX,
    });

    expect(personal.url).not.toBe(draft.url);   // two distinct docs
    const doc = daemonHandle.doc();
    expect(tiddlerText(doc?.tiddlers?.[slotBindingKey(PERSONAL_BINDINGS_PREFIX, FINGERPRINT, AGENT_HEX)])).toBe(personal.url);
    expect(tiddlerText(doc?.tiddlers?.[slotBindingKey(DRAFT_BINDINGS_PREFIX, FINGERPRINT, AGENT_HEX)])).toBe(draft.url);
  });
});

// ════════════════════════════════════════════════════════════════════════════════════════════════
// THE FACELESS FLOOR — a vessel binds on its OWN key, and a face composes onto it
// ════════════════════════════════════════════════════════════════════════════════════════════════
/**
 * A HERM HOLDS NO FACE AND STILL HOLDS ITS OWN DOCS. The binding resolver gated itself behind a
 * PersonaGroup agent because Herm and Lararium were once separate CLASSES; they are one
 * capability-stack now, and the gate is what is left of the seam. Operator ruling: the VESSEL KEY
 * binds, the way the daemon bag itself always has — then operator and vessel COMPOSE their caps over
 * every critical doc, and a Herm can still stand a `@daemon` wiki for lamplighters to reach.
 *
 * ⚠ The mint is what confers authority, not the delegation. `registerBag` calls
 * `generateDocument`, and the minting device is the document's admin by construction — the comment
 * in `resolveOrMintBinding` says so. So a faceless mint is not a doc nobody holds; it is a doc the
 * VESSEL holds, which is exactly the posture the daemon bag already stands in ("OPEN to its founding
 * operator rather than sealed to a group"). The delegation ADDS the persona; it never creates the
 * ownership.
 */
describe("resolveOrMintBinding — the faceless floor", () => {
  test("★ a vessel with NO face still mints and records its binding ★", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore, daemonHandle } = await makeDaemonStore(repo);
    const { provider, registered, delegations } = makeFakeKeyhive();

    const result = await resolveOrMintBinding({
      ...commonArgs(repo, daemonStore, provider),
      personaGroupId: undefined,           // the waking floor: no face stands
      kind: "personal-binding", prefix: PERSONAL_BINDINGS_PREFIX,
    });

    expect(result.minted, "a faceless vessel minted nothing").toBe(true);
    expect(registered, "the doc was never registered, so the vessel holds no admin on it").toEqual([result.url]);
    expect(delegations, "a faceless vessel delegated to somebody — to whom?").toHaveLength(0);

    const key = slotBindingKey(PERSONAL_BINDINGS_PREFIX, FINGERPRINT);
    expect(tiddlerText(daemonHandle.doc()?.tiddlers?.[key]), "the binding was not recorded, so the next boot re-mints").toBe(result.url);
  });

  /** Reuse-on-present must not depend on a face either — a Herm reboots and finds its own doc. */
  test("a faceless vessel reuses the binding it minted, rather than minting a second", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore } = await makeDaemonStore(repo);
    const { provider } = makeFakeKeyhive();
    const args = { ...commonArgs(repo, daemonStore, provider), personaGroupId: undefined,
                   kind: "personal-binding" as const, prefix: PERSONAL_BINDINGS_PREFIX };

    const first  = await resolveOrMintBinding(args);
    const second = await resolveOrMintBinding(args);
    expect(second.minted).toBe(false);
    expect(second.url).toBe(first.url);
  });

  /** A seated face creates the binding document and grants its group. */
  test("a seated face owns its binding document", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const { daemonStore } = await makeDaemonStore(repo);
    const vessel = makeFakeKeyhive();
    const face = makeFakeKeyhive();
    const result = await resolveOrMintBinding({
      ...commonArgs(repo, daemonStore, vessel.provider),
      faceDoor: makeFaceBagDoor({ face: face.provider, groupId: AGENT_HEX }),
      kind: "personal-binding", prefix: PERSONAL_BINDINGS_PREFIX,
    });
    expect(vessel.registered).toEqual([]);
    expect(vessel.delegations).toEqual([]);
    expect(face.registered).toEqual([result.url]);
    expect(face.delegations[0]?.audience).toBe(AGENT_HEX);
  });
});
