/**
 * pulama-lit-admission — an admission record names the set of faces an image serves: the set rests sorted by ordinal, a later
 * admission writes over it, an empty set refuses, and a signed record whose faces read no lit set refuses by the set's own
 * reading (`lit-faces-empty`, `lit-faces-malformed`), never read as no admission.
 */
import { describe, expect, test } from "vitest";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { canonicalJsonBytes } from "@lararium/mesh/crypto";
import { PULAMA_TESSERA_DOMAIN } from "@lararium/mesh/domains";
import { type HandStoreWikiPort } from "@lararium/mesh/hand-store-tiddlers";
import { pulamaAdmissions, pulamaAdmittedTitle } from "../src/pulama-admit.js";

describe("RED pulama-admission-names-a-set", () => {
  test("sorts a set and replaces it on readmission; an empty set refuses, and a record whose faces read no set refuses by its reading", async () => {
    const recs = new Map<string, string>();
    const records = { read: async (k: string) => recs.get(k) ?? null, write: async (k: string, v: string) => { recs.set(k, v); }, writeNew: async (k: string, v: string) => { if (recs.has(k)) return false; recs.set(k, v); return true; }, list: async (p: string) => [...recs.keys()].filter(k => k.startsWith(p)) } as HandStoreWikiPort;
    const seed = new Uint8Array(32).fill(9);
    const by = { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
    const admissions = pulamaAdmissions(records);
    const facesOf = async () => { const a = await admissions.admitted("image", by); return a !== null && "faces" in a ? a.faces : a; };
    const faces = [{ custodyId: "two", ordinal: 2 }, { custodyId: "zero", ordinal: 0 }];
    await admissions.admitByHand("image", faces, by);
    expect(await facesOf()).toEqual([faces[1], faces[0]]);
    await admissions.admitByRite("image", [{ ...faces[0]!, tessera: "0a".repeat(32) }], by);
    expect(await facesOf()).toEqual([faces[0]]);
    await expect(admissions.admitByHand("image", [], by)).rejects.toThrow("lit-faces-empty");
    const rest = async (fields: Record<string, unknown>): Promise<void> => {
      const body = { kind: PULAMA_TESSERA_DOMAIN, act: "image-admitted", image: "image", by: "hand", tessera: "t", ...fields };
      recs.set(pulamaAdmittedTitle("image"), JSON.stringify({ body, signer: by.key, sig: await by.sign(canonicalJsonBytes(body)) }));
    };
    await rest({ custodyId: "zero", ordinal: 0 });
    expect(await admissions.admitted("image", by)).toMatchObject({ refusal: "lit-faces-empty" });
    await rest({ faces: "h0" });
    expect(await admissions.admitted("image", by)).toMatchObject({ refusal: "lit-faces-malformed" });
    await rest({ faces: [{ ordinal: 0 }] });
    expect(await admissions.admitted("image", by)).toMatchObject({ refusal: "lit-faces-malformed" });
    // The listing names the admissions that stand; a refusing record lists as none.
    expect(await admissions.list(by)).toEqual([]);
    // CONTROL: a record no key of this pūlama signed reads as no admission.
    recs.set(pulamaAdmittedTitle("image"), JSON.stringify({ body: { kind: PULAMA_TESSERA_DOMAIN, act: "image-admitted", image: "image", faces: [] }, signer: by.key, sig: "00" }));
    expect(await admissions.admitted("image", by)).toBeNull();
  });
});
