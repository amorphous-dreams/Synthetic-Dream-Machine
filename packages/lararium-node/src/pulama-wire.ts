/**
 * pulama-wire — the node pūlama's seat on the one keeper codec (`@lararium/mesh/keeper-wire`): the frames, the byte packing,
 * the channel pair and the readings ride mesh, isomorphic with the browser's keeper worker; this module adds only the node
 * custody holder's refusal classes, so a refusal raised in the pūlama raises the same class in the vessel (`instanceof` reads
 * true across the channel).
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import {
  unpackRefusal as unpackKeeperRefusal, type KeeperChannel, type KeeperFrame, type RefusalTable,
} from "@lararium/mesh/keeper-wire";
import {
  CustodyLocked, CustodyRecordUnavailable, CustodyRecordUnknown, FaceCustodyAbsent, FaceLocked, WardAbsent, WardNeedsFreshUnlock,
} from "./custody-holder.js";
import type { CustodyHome } from "./vault-carriers.js";

export {
  PulamaRefused, KEEPER_PROTOCOL, packBytes, unpackBytes, encodeFrame, decodeFrame, packRefusal, copyReading, sameBytes, sameReading, readingOf,
  KEEPER_MAX_LINE as PULAMA_MAX_LINE, keeperChannelPair as pulamaChannelPair, type PackedRefusal,
} from "@lararium/mesh/keeper-wire";

export type PulamaFrame = KeeperFrame;
export type PulamaChannel = KeeperChannel;

/** The node custody holder's refusals, by the class name each packs under. */
const NODE_REFUSALS: RefusalTable = {
  FaceLocked: (p) => new FaceLocked(p.custodyId ?? ""),
  CustodyLocked: () => new CustodyLocked(),
  FaceCustodyAbsent: (p) => new FaceCustodyAbsent(p.file ?? ""),
  CustodyRecordUnavailable: (p) => new CustodyRecordUnavailable((p.home ?? "identity") as CustodyHome, p.file ?? "", p.reading ?? ""),
  CustodyRecordUnknown: (p) => new CustodyRecordUnknown((p.home ?? "identity") as CustodyHome, p.file ?? ""),
  WardNeedsFreshUnlock: () => new WardNeedsFreshUnlock(""),
  WardAbsent: (p) => new WardAbsent(p.custodyId ?? ""),
};

/** Raise the node class a packed refusal names, carrying its own message. */
export function unpackRefusal(raw: unknown): Error { return unpackKeeperRefusal(raw, NODE_REFUSALS); }
