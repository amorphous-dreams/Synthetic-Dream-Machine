/**
 * secret-home — the place's private SECRET document: where group-secret seals, dyads and Keyhive cap event bytes rest.
 *
 * AN ORDINARY PRIVATE DOCUMENT OF THE PLACE'S HIVE. A hive seals every document it holds, so this one carries no rest key of
 * its own, no enrolment and no separate sealed-rest answer. Its address fills all 32 bytes (`layer-address`): a hive reads a
 * 16-byte address as open ground. Only the place's hive reads it: no recipe mounts it, no disk mirror projects it, and no
 * peer's seats name it. Whoever opens it names the place first (`hives.begins(documentId, null)`).
 *
 * NO FRESH DOCUMENT OVER A FAILED ONE. `standSecretHome` begins the document where the Repo answers it `unavailable`, from a
 * deterministic seed, so two beginnings merge as one history. A document that fails to open refuses `secret-home-unavailable`
 * by name.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed
 */
import * as A from "@automerge/automerge";
import { parseAutomergeUrl, stringifyAutomergeUrl, type AutomergeUrl, type BinaryDocumentId, type DocHandle, type DocumentId, type Repo } from "@automerge/automerge-repo";
import { sha256 } from "@noble/hashes/sha2.js";
import { hex, utf8Bytes, type RandomProvider } from "./crypto.js";
import { emptyLarDoc, type LarDoc } from "./base-doc.js";
import { isZeroSuffixed, type DocumentAddress } from "./document-backend.js";
import { AutomergeDocStore } from "./automerge-doc-store.js";
import { SECRET_HOME_ID } from "./lar-uris.js";
import type { LarTiddlerStore } from "./tiddler-store.js";
import { landOn, type Landing } from "./land-on.js";

const ADDRESS_BYTES = 32;

/** The secret home's address: its document id. It rests in the vessel's custody alone. */
export interface SecretHomeAddress {
  readonly documentId: string;
}

/** A standing secret home. */
export interface SecretHome {
  readonly url: AutomergeUrl;
  readonly handle: DocHandle<LarDoc>;
}

export class SecretHomeUnavailable extends Error {
  override readonly name = "SecretHomeUnavailable";
  constructor(why: string) { super(`secret-home-unavailable: ${why}`); }
}

/** Mint a fresh address: a random private document id. */
export function mintSecretHomeAddress(random: Pick<RandomProvider, "getRandomValues"> = globalThis.crypto): SecretHomeAddress {
  const bytes = random.getRandomValues(new Uint8Array(ADDRESS_BYTES));
  return { documentId: parseAutomergeUrl(stringifyAutomergeUrl({ documentId: bytes as BinaryDocumentId })).documentId };
}

const ADDRESS_MAGIC = "lares-secret-home-address";

/** The address as its custody record keeps it. */
export function encodeSecretHomeAddress(address: SecretHomeAddress): Uint8Array {
  return utf8Bytes(JSON.stringify({ kind: ADDRESS_MAGIC, documentId: address.documentId }));
}

/** Read an address off its custody record's bytes; null: the bytes name no private address of this kind. */
export function decodeSecretHomeAddress(bytes: Uint8Array): SecretHomeAddress | null {
  try {
    const v = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as Record<string, unknown>;
    if (v["kind"] !== ADDRESS_MAGIC || typeof v["documentId"] !== "string") return null;
    const { binaryDocumentId } = parseAutomergeUrl(`automerge:${v["documentId"]}` as AutomergeUrl);
    // A 16-byte id reads back zero-filled to 32: open ground, which no private document stands on.
    return isZeroSuffixed(hex(binaryDocumentId!) as DocumentAddress) ? null : { documentId: v["documentId"] };
  } catch { return null; }
}

/** The seed every secret home's history begins with: one deterministic change, so a seed imported twice merges as one. */
export function heldHomeSeed(documentId: string): Uint8Array {
  const actor = hex(sha256(utf8Bytes(`lares-secret-home-seed\u0000${documentId}`))).slice(0, 32);
  return A.save(A.change(A.init<LarDoc>({ actor }), { time: 0, message: "secret-home" }, (d) => { Object.assign(d, emptyLarDoc()); }));
}

/** Stand the secret home on `repo`: open it where it rests, begin it where the Repo holds none. */
export async function standSecretHome(repo: Repo, address: SecretHomeAddress): Promise<SecretHome> {
  const url = `automerge:${address.documentId}` as AutomergeUrl;
  let handle: DocHandle<LarDoc>;
  try { handle = await repo.find<LarDoc>(url); }
  catch (e) {
    if (repo.findWithProgress<LarDoc>(url).peek().state !== "unavailable") {
      throw new SecretHomeUnavailable(`the secret home did not open: ${e instanceof Error ? e.message : String(e)}`);
    }
    handle = await repo.import<LarDoc>(heldHomeSeed(address.documentId), { docId: address.documentId as DocumentId });
  }
  return { url: handle.url, handle };
}

/** What a Keyhive event store reads and writes of the secret home: two reads and the one-change family write of a tiddler store, nothing composed. */
export type SecretHomeStore = Pick<LarTiddlerStore, "get" | "listVisible"> & { readonly writeFamily: NonNullable<LarTiddlerStore["writeFamily"]> };

/**
 * THE DAEMON ISLAND'S DOOR TO THE SECRET HOME. The island's Repo reaches the place's hive over the vessel's port, and the
 * store resolves the home at its first use, so an island never waits on it to stand. No recipe, composite or mirror ever
 * names this store.
 */
export function islandSecretHome(repo: Repo, secretUrl: string): { readonly store: SecretHomeStore } {
  let opened: Promise<AutomergeDocStore> | null = null;
  const home = (): Promise<AutomergeDocStore> => (opened ??= repo.find<LarDoc>(secretUrl as AutomergeUrl)
    .then((handle) => new AutomergeDocStore(handle, SECRET_HOME_ID))
    .catch((e: unknown) => { opened = null; throw new SecretHomeUnavailable(`the island could not reach the secret home: ${e instanceof Error ? e.message : String(e)}`); }));
  return {
    store: {
      get: async (title) => (await home()).get(title),
      writeFamily: async (puts, tombstones, origin, options) => (await home()).writeFamily(puts, tombstones, origin, options),
      listVisible: async () => (await home()).listVisible(),
    },
  };
}

/**
 * The one door a write into the secret home lands through. It takes the draft function whole: the content, and the order of its
 * writes inside the one change, stay the caller's. The change runs at the call, so a check the caller made just before it stands
 * until the change itself; a throw inside the draft rejects the promise and leaves the home as it stood.
 */
export async function landSecret(secretHome: Landing<LarDoc>, write: (draft: LarDoc) => void): Promise<void> {
  await landOn(secretHome, write);
}
