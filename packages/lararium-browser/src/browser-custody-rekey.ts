/**
 * browser-custody-rekey — THE GLASS'S REKEY: every custody tree the person's current passphrase opens takes the new one together
 * (the glass twin of the pūlama's `rekey`; rulings/2026-12-10-hand-acts-at-terminal-or-glass).
 *
 * A browser binds one passphrase over several trees: the place tree (`custody-slots`), each face's own tree (`face-slots/<custodyId>`),
 * each face root's ward (`ward/root/<custodyId>/slots`) and each face's ward key (`ward/sign/<group>/slots`). A rekey that moved one
 * tree alone would leave the others under the passphrase it replaced, so this act walks every tree the store holds: where the current
 * route opens it, the new passphrase binds one more slot over the same key, each single-pin slot the current route opened leaves,
 * and the tree commits ONCE; a tree the current route opens none of stays as it stands, and the answer names it (it keeps a
 * route of its own). Nothing rotates a key: the records sealed under each tree stay as they rest.
 *
 * It runs on the keeper's thread alone, behind the hand gate: the current route proves the person (the ceremony's `hand` ask),
 * and the new route arrives twice alike (`bind`, `retype`), so a typo binds nothing. No answer carries a route.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-confirm-gate
 */
import { bindSlot, decodeSlotTree, nobleKdf, openTreeKey, slotsOpenedBy, unbindSlot, type Credential, type SlotSpec, type SlotTree, type KdfPort } from "@lararium/mesh/keyslot-door";
import { commitFaceTree, commitSlotTree, commitWardTree } from "@lararium/mesh/sealed-writer";
import { bindWardSlot, openWardKey } from "@lararium/mesh/ward-slots";
import { browserKeystoreCustodyIo, CUSTODY_TREE_RECORD, withCustodyAct } from "./browser-custody.js";
import { FACE_TREE_PREFIX } from "./browser-face-custody.js";
import { WARD_RECORD_PREFIX } from "./ward-core.js";

/** Which kind of tree a record holds: the place's, a face's own, or a ward's (root or key). */
export type RekeyTree = "place" | "face" | "ward";

/** What one tree read: moved with the rekey, or why it stays. */
export type TreeRekey =
  | { readonly record: string; readonly tree: RekeyTree; readonly reading: "rekeyed"; readonly bound: string; readonly unbound: readonly string[] }
  | { readonly record: string; readonly tree: RekeyTree; readonly reading: "tree-unreadable" | "route-opens-none" };

/** The tree a keystore record holds, or null for a record that holds no slot tree. */
export function rekeyTreeOf(record: string): RekeyTree | null {
  if (record === CUSTODY_TREE_RECORD) return "place";
  if (record.startsWith(FACE_TREE_PREFIX) && !record.slice(FACE_TREE_PREFIX.length).includes("/")) return "face";
  if (record.startsWith(WARD_RECORD_PREFIX) && record.endsWith("/slots")) return "ward";
  return null;
}

/** The slots a rekey drops: each single-pin slot the current route opened; a slot that asks a second pin beside it stays. */
export function slotsTheRouteLeaves(tree: SlotTree, opened: readonly string[]): string[] {
  return tree.slots.filter((sl) => opened.includes(sl.id) && sl.t === 1 && sl.pins.length === 1).map((sl) => sl.id);
}

/** A rekey that moved no tree: the current route opens none of this store's trees. */
export class BrowserRekeyRefused extends Error {
  override readonly name = "BrowserRekeyRefused";
  constructor(readonly reading: "no-slot-opens" | "rekey-route-empty", message: string) { super(message); }
}

/**
 * Move every tree `current` opens to `next`, under the store's exclusive custody act. Refuses `no-slot-opens` (nothing written)
 * where the current route opens no tree at all.
 */
export async function rekeyBrowserCustody(idbName: string, current: readonly Credential[], next: string, kdf: KdfPort = nobleKdf): Promise<{ readonly trees: readonly TreeRekey[] }> {
  if (next.length === 0) throw new BrowserRekeyRefused("rekey-route-empty", "a rekey binds a passphrase of at least one character");
  const spec: SlotSpec = { t: 1, pins: [{ kind: "passphrase", passphrase: next }] };
  return withCustodyAct(idbName, "exclusive", async () => {
    const io = browserKeystoreCustodyIo(idbName);
    const records = (await io.list()).filter((r) => rekeyTreeOf(r) !== null).sort((a, b) => Number(b === CUSTODY_TREE_RECORD) - Number(a === CUSTODY_TREE_RECORD) || a.localeCompare(b));
    const trees: TreeRekey[] = [];
    for (const record of records) {
      const tree = rekeyTreeOf(record)!;
      const bytes = await io.read(record);
      const read = decodeSlotTree(bytes);
      if (bytes === null || read.reading !== "readable") { trees.push({ record, tree, reading: "tree-unreadable" }); continue; }
      const opened = tree === "ward" ? await openWardKey(read.tree, current, kdf) : await openTreeKey(read.tree, current, kdf);
      if (opened.reading !== "opens") { trees.push({ record, tree, reading: "route-opens-none" }); continue; }
      try {
        const proved = (await slotsOpenedBy(read.tree, current, kdf)).map((p) => p.slot);
        let moved = tree === "ward" ? await bindWardSlot(read.tree, opened.treeKey, spec, kdf) : await bindSlot(read.tree, opened.treeKey, spec, kdf);
        const bound = moved.slots[moved.slots.length - 1]!.id;
        const gone = slotsTheRouteLeaves(moved, proved);
        for (const id of gone) moved = unbindSlot(moved, id).tree;
        if (tree === "place") await commitSlotTree({ io, path: record, expected: bytes, treeKey: opened.treeKey, tree: moved, carriers: [] });
        else if (tree === "face") await commitFaceTree({ io, path: record, expected: bytes, key: opened.treeKey, tree: moved, carriers: [] });
        else await commitWardTree({ io, path: record, expected: bytes, key: opened.treeKey, tree: moved, carriers: [] });
        trees.push({ record, tree, reading: "rekeyed", bound, unbound: gone });
      } finally { opened.treeKey.fill(0); }
    }
    if (!trees.some((t) => t.reading === "rekeyed")) throw new BrowserRekeyRefused("no-slot-opens", "that passphrase opens no custody tree this browser holds; nothing moved");
    return { trees };
  });
}
