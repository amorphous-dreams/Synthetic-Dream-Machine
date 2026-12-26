/**
 * secret-home — a private 32-byte address, and the one stand that begins the home where absent and opens it where present.
 */
import { describe, expect, test } from "vitest";
import {
  SecretHomeUnavailable, decodeSecretHomeAddress, encodeSecretHomeAddress, heldHomeSeed, islandSecretHome, mintSecretHomeAddress, standSecretHome,
} from "../src/secret-home.js";
import { utf8Bytes } from "../src/crypto.js";
import { deterministicDocUrl } from "../src/deterministic-doc.js";
import { openRepo, parseAutomergeUrl } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

describe("the secret home's address", () => {
  test("fills 32 bytes, and reads back off its record; a 16-byte or foreign record names none", async () => {
    const address = mintSecretHomeAddress();
    expect(parseAutomergeUrl(`automerge:${address.documentId}` as never).binaryDocumentId).toHaveLength(32);
    expect(mintSecretHomeAddress().documentId).not.toBe(address.documentId);
    expect(decodeSecretHomeAddress(encodeSecretHomeAddress(address))).toEqual(address);
    const short = parseAutomergeUrl(deterministicDocUrl("an open address")).documentId;
    expect(Math.max(...parseAutomergeUrl(`automerge:${short}` as never).binaryDocumentId!.slice(16)), "the short id reads zero-filled").toBe(0);
    expect(decodeSecretHomeAddress(encodeSecretHomeAddress({ documentId: short }))).toBeNull();
    expect(decodeSecretHomeAddress(utf8Bytes("{}"))).toBeNull();
  });
});

describe("standing the secret home", () => {
  test("begins it where absent from the one seed, and opens the same document where it rests", async () => {
    const address = mintSecretHomeAddress();
    const backend = new MemoryBackend();
    const first = openRepo({ backend });
    const begun = await standSecretHome(first, address);
    expect(begun.handle.documentId).toBe(address.documentId);
    begun.handle.change((d) => { d.tiddlers["probe"] = { tiddler: { title: "probe" }, meta: {} } as never; });
    await first.flush();
    const second = openRepo({ backend });
    const opened = await standSecretHome(second, address);
    expect(Object.keys(opened.handle.doc()!.tiddlers)).toEqual(["probe"]);
    expect(heldHomeSeed(address.documentId)).toEqual(heldHomeSeed(address.documentId));
  });

  test("the island's store reads the home it reaches, and refuses by name where none answers", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const home = await standSecretHome(repo, mintSecretHomeAddress());
    expect(await islandSecretHome(repo, home.url).store.listVisible()).toEqual([]);
    const absent = `automerge:${mintSecretHomeAddress().documentId}`;
    await expect(islandSecretHome(repo, absent).store.listVisible()).rejects.toBeInstanceOf(SecretHomeUnavailable);
  });
});
