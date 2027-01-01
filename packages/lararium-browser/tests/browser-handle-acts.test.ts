/**
 * browser-handle-acts — a browser's own ground carries the four acts on a public name: this origin's custody opens the root,
 * its sealed anchor names the owner, and its store keeps the name between acts. The acts' law gets pinned in mesh.
 */
import { bindSyntheticBrowserCustodySlot, FIXTURE_WARD } from "./browser-custody-fixture.js";
import { describe, test, expect, afterEach } from "vitest";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { currentOwnerSet, verifyAttestation, type HandleKelEvent } from "@lararium/mesh/handle-kel";
import { headsThisCallerPresents } from "@lararium/mesh/handle-orchestration";
import { landTestBrowserRoot } from "./support/test-face-root.js";
import { sealOwnerFace, stableBoard } from "./handle-owner-fixture.js";
import { browserHandleActs } from "../src/browser-handle-acts.js";

let created = 0;
const opened = new Set<string>();
function idb(): string { const n = `lares:test-hacts:${Date.now()}:${created++}`; opened.add(n); return n; }
afterEach(async () => {
  for (const n of opened) await new Promise<void>((resolve) => { const r = indexedDB.deleteDatabase(n); r.onsuccess = r.onerror = r.onblocked = () => resolve(); });
  opened.clear();
});

function whoBoard(): { doc(): LarDoc; change(fn: (d: LarDoc) => void): void } {
  const d = { tiddlers: {} } as LarDoc;
  return { doc: () => d, change: (fn) => fn(d) };
}
/** Fresh acts at each call, so nothing but the origin's own storage carries a name between them. */
const actsOn = (idbName: string, board: unknown, kelBoard: unknown) => () =>
  browserHandleActs({ board: board as never, kelBoard: kelBoard as never, nexus: "ab".repeat(32), handleIndex: 0, idbName, ward: FIXTURE_WARD });

async function stand() {
  const name = idb();
  await bindSyntheticBrowserCustodySlot(name);
  const face = await sealOwnerFace(name, 0);
  return { name, face, acts: actsOn(name, whoBoard(), face.kelBoard) };
}

describe("a browser acts on a public name with no terminal in reach", () => {
  test("RED: it publishes, turns the key, signs a claim under the fresh key, renames, and buries; the sealed anchor's persona owns the name", async () => {
    const { face, acts } = await stand();
    const first = await acts().publish("Guru-Josh");
    const owners = currentOwnerSet(first.chain as HandleKelEvent[])!;
    expect(owners.members).toEqual([face.prefix]);
    expect(owners.members[0], "the name's own key never owns it").not.toBe(first.chain[0]!.handleKeyDid);
    const turned = await acts().rotate();
    expect(turned.parents).toEqual([first.actCid]);
    const claim = { surface: "dns-control", domain: "example.net" } as const;
    const said = await acts().attest(claim);
    const step = turned.chain.at(-1)!;
    expect(await verifyAttestation(turned.chain, said, headsThisCallerPresents({ memberPrefix: face.prefix, keyDid: step.ownerAuthKeyDid! }))).toEqual({ ok: true });
    expect((await acts().publish("Josh")).chain).toHaveLength(2);
    expect((await acts().burn()).chain.at(-1)!.kind).toBe("burn");
  });

  test("the owning persona buries a name from above", async () => {
    const { acts } = await stand();
    await acts().publish("Guru-Josh");
    expect((await acts().burn({ fromPersona: true })).chain.at(-1)!.ownerAuthMemberPrefix).not.toBeNull();
  });

  test("a device that joined holds no root: the card's root signs for the same name, asked by the face's prefix, and leaves zeroed", async () => {
    const { name, face } = await stand();
    const { loadPersonaRootSeed } = await import("@lararium/mesh/persona-vault"), { makeBrowserIdbPersonaVault } = await import("../src/browser-vessel-identity.js");
    const asked: string[] = [], lent: Uint8Array[] = [];
    const board = whoBoard(), first = await actsOn(name, board, face.kelBoard)().publish("Guru-Josh");
    const byCard = async (prefix: string): Promise<Uint8Array> => { asked.push(prefix); const root = await loadPersonaRootSeed(await makeBrowserIdbPersonaVault(name, FIXTURE_WARD), 0); lent.push(root); return root; };
    const joined = browserHandleActs({ board: board as never, kelBoard: face.kelBoard as never, nexus: "ab".repeat(32), handleIndex: 0, idbName: name, byCard });
    expect((await joined.publish("Josh")).nym).toBe(first.nym);
    expect(await joined.takeDown({ nym: first.nym, word: "Josh" })).toBe(true);
    expect(asked).toEqual([face.prefix, face.prefix]);
    expect(lent.every((root) => root.every((byte) => byte === 0)), "no act keeps the root").toBe(true);
  });

  test("a verb that selects a SECOND handle refuses by name: a root rests only under its own face, never a handle index", async () => {
    const name = idb();
    await bindSyntheticBrowserCustodySlot(name);
    const kel = stableBoard();
    await sealOwnerFace(name, 0, kel);
    await expect(sealOwnerFace(name, 1, kel)).rejects.toMatchObject({ reading: "face-names-a-handle" });
  });

  test("CONTROLS: no sealed anchor, no chain on the persona board, and no published name each refuse", async () => {
    const bare = idb();
    await bindSyntheticBrowserCustodySlot(bare);
    await landTestBrowserRoot(bare, 0, FIXTURE_WARD);
    await expect(actsOn(bare, whoBoard(), stableBoard())().publish("Guru-Josh")).rejects.toThrow(/sealed anchor/i);
    const { name, acts } = await stand();
    await expect(actsOn(name, whoBoard(), stableBoard())().publish("Guru-Josh")).rejects.toThrow(/absent from the local board/i);
    await expect(acts().burn()).rejects.toThrow(/no published face/i);
  });
});
