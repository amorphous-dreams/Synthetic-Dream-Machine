/**
 * slot-rekey — EVERY TREE ONE SLOT OWNS takes the new route together (the pūlama's `rekey`).
 *
 * A slot owns two trees, each with its own wrapped key, salt and slot ids: the VESSEL'S slot owns the node tree (`s-slots`)
 * and the serving tree (`sk-slots`), which binds over the same founding route; a FACE'S slot owns its face tree and its WARD
 * tree, which its founding bound over the same route as well. A rekey that moved one tree alone would leave the other under
 * the route it held (the serving key, or the ward every root act opens fresh), so the hand's rekey moves each tree the current
 * route opens, the companion tree first and the slot's own tree last.
 *
 * This module moves the COMPANION tree: it opens it under the current route, binds the new passphrase in one more slot,
 * unbinds each single-pin slot the current route opened, and commits that tree ONCE. A companion tree the current route opens
 * no slot of stays as it stands, and the answer names it: that tree keeps a route of its own. No answer carries a route.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { bindSlot, decodeSlotTree, openTreeKey, slotsOpenedBy, unbindSlot, type Credential, type SlotSpec, type SlotTree } from "@lararium/mesh/keyslot-door";
import { commitSlotTree, commitWardTree, type CustodyIo } from "@lararium/mesh/sealed-writer";
import { bindWardSlot, openWardKey } from "@lararium/mesh/ward-slots";
import { nativeKdf } from "@lararium/mesh/node";
import { wardTreePath } from "./face-index.js";
import { skSlotsPath, type CustodyHomes } from "./vault-carriers.js";

/** What the companion tree read: moved with the slot, or why it stays. */
export type CompanionRekey =
  | { readonly reading: "rekeyed"; readonly tree: "serving" | "ward"; readonly bound: string; readonly unbound: readonly string[] }
  | { readonly reading: "tree-absent" | "tree-unreadable" | "route-opens-none"; readonly tree: "serving" | "ward" };

/** The slots a rekey drops: each single-pin slot the current route opened; a slot that asks a second pin beside it stays. */
export function slotsTheRouteLeaves(tree: SlotTree, opened: readonly string[]): string[] {
  return tree.slots.filter((sl) => opened.includes(sl.id) && sl.t === 1 && sl.pins.length === 1).map((sl) => sl.id);
}

async function rekeyCompanion(a: {
  readonly io: CustodyIo; readonly path: string; readonly tree: "serving" | "ward";
  readonly credentials: readonly Credential[]; readonly spec: SlotSpec;
  readonly commit: (expected: Uint8Array, key: Uint8Array, tree: SlotTree) => Promise<void>;
}): Promise<CompanionRekey> {
  const bytes = await a.io.read(a.path);
  if (bytes === null) return { reading: "tree-absent", tree: a.tree };
  const read = decodeSlotTree(bytes);
  if (read.reading !== "readable") return { reading: "tree-unreadable", tree: a.tree };
  const ward = a.tree === "ward";
  const opened = ward ? await openWardKey(read.tree, a.credentials, nativeKdf) : await openTreeKey(read.tree, a.credentials, nativeKdf);
  if (opened.reading !== "opens") return { reading: "route-opens-none", tree: a.tree };
  try {
    const proved = (await slotsOpenedBy(read.tree, a.credentials, nativeKdf)).map((p) => p.slot);
    let next = ward ? await bindWardSlot(read.tree, opened.treeKey, a.spec, nativeKdf) : await bindSlot(read.tree, opened.treeKey, a.spec, nativeKdf);
    const bound = next.slots[next.slots.length - 1]!.id;
    const gone = slotsTheRouteLeaves(next, proved);
    for (const id of gone) next = unbindSlot(next, id).tree;
    await a.commit(bytes, opened.treeKey, next);
    return { reading: "rekeyed", tree: a.tree, bound, unbound: gone };
  } finally { opened.treeKey.fill(0); }
}

/** The vessel slot's serving tree takes the new passphrase beside the node tree. */
export function rekeyServingTree(io: CustodyIo, homes: CustodyHomes, credentials: readonly Credential[], spec: SlotSpec): Promise<CompanionRekey> {
  const path = skSlotsPath(homes.identity);
  return rekeyCompanion({ io, path, tree: "serving", credentials, spec,
    commit: (expected, key, tree) => commitSlotTree({ io, path, expected, treeKey: key as Parameters<typeof commitSlotTree>[0]["treeKey"], tree, carriers: [] }) });
}

/** A face slot's ward tree takes the new passphrase beside the face tree. */
export function rekeyWardTree(io: CustodyIo, homes: CustodyHomes, custodyId: string, credentials: readonly Credential[], spec: SlotSpec): Promise<CompanionRekey> {
  const path = wardTreePath(homes.identity, custodyId);
  return rekeyCompanion({ io, path, tree: "ward", credentials, spec,
    commit: (expected, key, tree) => commitWardTree({ io, path, expected, key: key as Parameters<typeof commitWardTree>[0]["key"], tree, carriers: [] }) });
}

/** The line a companion tree's reading gives the hand. */
export function companionLine(c: CompanionRekey): string {
  const name = c.tree === "serving" ? "the vessel's serving tree" : "the face's ward tree";
  if (c.reading === "rekeyed") return `${name} took the same new passphrase, and the old one opens it no more.`;
  if (c.reading === "route-opens-none") return `${name} keeps a route of its own (the current route opens none of its slots), so it stays as it stood.`;
  return `${name} reads ${c.reading}, so nothing of it moved.`;
}
