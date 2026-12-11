/**
 * kahu-canon-stewards — THE KAHU CANON'S STEWARD IS THE CHARTER'S OWN, NEVER A SELF-NAMED HAND (Sol's blocker on the
 * founding walk, 2026-10-30; canon: kahu.mem "sealed by persona zero's per-Nexus key as the steward … kept by that one
 * name"; the one-owner-per-registry law).
 *
 * `foldRealmBags` verifies each self-named steward's seal and never that the steward holds the hearth's Kahu canon, so
 * a peer with sync-write on the realm registry could sign its own registration for `@lares`: beside the genuine record it
 * made the bag equivocal (two docs under one name → absent), and in place of the genuine record it made its chosen document
 * stand; the seats then signed poisoned canon into every admit. The cure: the hearth's canon reads only registrations
 * kept by exactly its Kahu steward (persona zero's per-Nexus leaf at the hearth's Nexus), and the hearth keeps the
 * registrations it sealed and restores a record a hostile hand deleted.
 *
 *   S1  RED: a sibling-signed registration for `@lares` beside the genuine one leaves the canon the charter's own.
 *   S2  RED: the genuine record deleted and the sibling's in its place: the canon still reads the charter's own, and the
 *       realm doc holds the genuine record again (the steward restores its own seal).
 *   S3  CONTROL: untouched, `@lararium` reads the registered document; a bag the steward never sealed stands none.
 *   S4  RED: the steward's OWN seal over another document replayed into its record: the kept registration pins the canon,
 *       and the registry record reads the kept one again (a valid signature carries no freshness).
 *   S5  RED: a registration that stood before the hearth kept it is kept at the next standing read, so a later
 *       deletion of its record restores it.
 *   S6  RED: a kept file that does not verify (another document under the steward's name, or torn bytes) never lands
 *       on the registry and never throws the read.
 *   S7  RED: the founding MINTS each Kahu bag's document at the steward's own derivation (`kahuBagDocUrl`), and a reader
 *       resolves the steward's sealed registration and kept copy as sealed, never recomputing that derivation (a reader
 *       needs no steward secret beyond the seal it checks).
 *   S9  RED: a founding retry over the steward's own records naming two documents (no kept copy) refuses by name and
 *       registers nothing: an equivocal registry is no absence to mint a replacement canon over.
 *   S8  RED: no peer can compute that document before the steward publishes it: a document pre-seeded at the address a
 *       peer CAN compute from the Nexus and the bag never becomes the canon a founding retry registers.
 */
import { afterAll, describe, expect, test, vi } from "vitest";
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LARARIUM_DOC_URI, LARES_DOC_URI, PERSONA_MEMBERSHIP_PREFIX } from "@lararium/mesh/lar-uris";
import { deterministicDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import {
  foldRealmBags,
  realmBagKey,
  realmBagProposalKey,
  realmDocUrl,
  signRealmBagRegistration,
  writeRealmBagRegistration,
  type RealmBagRegistration,
  type StewardSigner,
} from "@lararium/mesh/realm-bag";
import { kahuBagDocUrl, landKahuRealm, standKahuCanon } from "../src/kahu-realm.js";

/** The address any peer that knows the Nexus can compute for a bag (the realm doc's own seeding). */
const publicDocUrl = (nexus: string, bag: string): string => deterministicDocUrl(`${bag}#${nexus}`);
import { readNexusDoc } from "../src/nexus-doc.js";
import { mintNexusLeaf } from "../src/nexus-leaf.js";
import { loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { ownedStore } from "../src/owned-store.js";
import { larBootstrapPath, larDataDir, larSealHome } from "../src/vessel-paths.js";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { foundHearthDirect } from "./found-route.js";
import { readFileSync } from "node:fs";
import { readSocialBootstrap } from "../src/social-bootstrap.js";

vi.setConfig({ testTimeout: 300_000, hookTimeout: 300_000 });
const GENESIS = join(import.meta.dirname, "..", "..", "..", "genesis");
const roots: string[] = [];
afterAll(() => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });
const groupPin = (): string => Object.entries((({ tiddlers: readSocialBootstrap(larBootstrapPath()) }) as { tiddlers: Record<string, { text: string }> }).tiddlers).find(([title]) => title.startsWith(`${PERSONA_MEMBERSHIP_PREFIX}/`))![1].text!;

/** A hand that is NOT the hearth's Kahu steward: its own face-class key, sealing its own registration. */
async function sibling(seedByte: number): Promise<StewardSigner> {
  const seed = new Uint8Array(32).fill(seedByte);
  const sign = ed25519SignerFromSeed(seed);
  return { signer: (await ed25519VerifyingKeyFromSeed(seed)).toLowerCase(), sign: async (bytes) => { const sig = await sign(bytes); return typeof sig === "string" ? sig : Array.from(sig as Uint8Array, (b) => b.toString(16).padStart(2, "0")).join(""); } };
}

describe("the Kahu canon reads only its charter's steward", () => {
  const r = mkdtempSync(join(tmpdir(), "lar-kahu-stewards-"));
  cpSync(GENESIS, join(r, "genesis"), { recursive: true, filter: (s) => !s.endsWith("social-bootstrap.json") });
  roots.push(r);
  let founded: Promise<void> | null = null;

  type Scene = {
    repo: Parameters<typeof standKahuCanon>[0]["repo"]; aid: string; sealHome: string;
    realm: Awaited<ReturnType<typeof materializeSharedLarDoc>>;
    genuine: RealmBagRegistration; lararium: RealmBagRegistration;
    stand: () => ReturnType<typeof standKahuCanon>;
    recordOf: (bag: string, steward: string) => { docUrl?: string } | undefined;
    keptPath: (bag: string) => string;
  };
  /** One real founding for the file; each case opens the hearth's store on it and reads the genuine registrations off the kept files. */
  async function scene(fn: (s: Scene) => Promise<void>): Promise<void> {
    founded ??= withLarRoot(r, () => foundHearthDirect({ storageDir: join(r, "hearth", "vessel"), genesisDir: join(r, "genesis") })).then(() => undefined);
    await founded;
    await withLarRoot(r, async () => {
      const vesselKey = await loadVesselVerifyingKey();
      const sealHome = larSealHome();
      const aid = readNexusDoc(sealHome)!.sealLineage![0]!.epochCid;
      const keptPath = (bag: string) => join(sealHome, "nexus", "kahu-realm", aid, `${encodeURIComponent(bag)}.json`);
      await ownedStore(larDataDir(), async (repo) => {
        const realm = await materializeSharedLarDoc(repo, realmDocUrl(aid), "realm");
        // The founding's registration: the kept one where the hearth keeps it, else the registry's fold.
        const folded = await foldRealmBags(realm.doc(), aid);
        const founding = (bag: string): RealmBagRegistration =>
          existsSync(keptPath(bag)) ? JSON.parse(readFileSync(keptPath(bag), "utf8")) as RealmBagRegistration : folded.get(bag)!;
        const genuine = founding(LARES_DOC_URI), lararium = founding(LARARIUM_DOC_URI);
        const recordOf = (bag: string, steward: string) => {
          const record = realm.doc()?.tiddlers?.[realmBagKey(bag, steward)] as { text?: string; tiddler?: { text?: string } } | undefined;
          return record ? JSON.parse(record.text ?? record.tiddler?.text ?? "{}") as { docUrl?: string } : undefined;
        };
        await fn({ repo, aid, sealHome, realm, genuine, lararium, recordOf, keptPath,
          stand: () => standKahuCanon({ repo, sealHome, vesselKey, personaGroupId: groupPin() }) });
      });
    });
  }
  const freshDoc = async (repo: Scene["repo"]) => { const d = repo.create<LarDoc>(emptyLarDoc()); await d.whenReady(); return d.url; };

  test("S3 — CONTROL: the founding stands the registered documents; a bag the steward never sealed stands none", async () => {
    await scene(async ({ repo, aid, realm, genuine, lararium, stand }) => {
      expect(genuine.keptBy).toHaveLength(1);
      expect(await stand()).toEqual({ lares: genuine.docUrl, lararium: lararium.docUrl, bags: { [LARES_DOC_URI]: genuine.docUrl, [LARARIUM_DOC_URI]: lararium.docUrl } });
      const hand = await sibling(78);
      const stray = await signRealmBagRegistration({ realmId: aid, bagUri: "lar:///ha.ka.ba/bags/stray", docUrl: await freshDoc(repo), readTier: "contract" }, [hand]);
      realm.change((d) => writeRealmBagRegistration(d, stray, hand.signer, true));
      expect(await stand()).toEqual({ lares: genuine.docUrl, lararium: lararium.docUrl, bags: { [LARES_DOC_URI]: genuine.docUrl, [LARARIUM_DOC_URI]: lararium.docUrl } });
    });
  });

  test("S1 — a sibling-signed registration beside the genuine one leaves the canon the charter's own", async () => {
    await scene(async ({ repo, aid, realm, genuine, lararium, stand }) => {
      const hand = await sibling(77);
      const rec = await signRealmBagRegistration({ realmId: aid, bagUri: LARES_DOC_URI, docUrl: await freshDoc(repo), readTier: "contract" }, [hand]);
      realm.change((d) => writeRealmBagRegistration(d, rec, hand.signer, true));
      expect((await foldRealmBags(realm.doc(), aid)).get(LARES_DOC_URI), "the plain fold reads two docs under one name as none").toBeUndefined();
      expect(await stand()).toEqual({ lares: genuine.docUrl, lararium: lararium.docUrl, bags: { [LARES_DOC_URI]: genuine.docUrl, [LARARIUM_DOC_URI]: lararium.docUrl } });
    });
  });

  test("S2 — the genuine record deleted and a sibling's in its place: the canon reads the charter's own and the record stands again", async () => {
    await scene(async ({ repo, aid, realm, genuine, stand, recordOf }) => {
      const hand = await sibling(79);
      const rec = await signRealmBagRegistration({ realmId: aid, bagUri: LARES_DOC_URI, docUrl: await freshDoc(repo), readTier: "contract" }, [hand]);
      realm.change((d) => { writeRealmBagRegistration(d, rec, hand.signer, true); delete d.tiddlers[realmBagKey(LARES_DOC_URI, genuine.keptBy[0]!)]; });
      expect((await stand()).lares, "the canon still reads the charter's own").toBe(genuine.docUrl);
      expect(recordOf(LARES_DOC_URI, genuine.keptBy[0]!), "the steward restored its own record").toMatchObject({ docUrl: genuine.docUrl });
    });
  });

  test("S4 — the steward's own seal over another document, replayed into its record, never moves the canon", async () => {
    await scene(async ({ repo, aid, realm, genuine, stand, recordOf }) => {
      const leaf = await mintNexusLeaf(0, aid);
      const steward: StewardSigner = { signer: leaf.verifyingKey.toLowerCase(), sign: ed25519SignerFromSeed(leaf.seed) };
      expect(steward.signer).toBe(genuine.keptBy[0]!.toLowerCase());
      const older = await signRealmBagRegistration({ realmId: aid, bagUri: LARES_DOC_URI, docUrl: await freshDoc(repo), readTier: "contract" }, [steward]);
      realm.change((d) => writeRealmBagRegistration(d, older, steward.signer, true));
      expect((await stand()).lares, "the kept registration pins the canon").toBe(genuine.docUrl);
      expect(recordOf(LARES_DOC_URI, steward.signer), "the registry record reads the kept registration again").toMatchObject({ docUrl: genuine.docUrl });
    });
  });

  test("S5 — a registration that stood before the hearth kept it is kept at the next read, so a deleted record restores", async () => {
    await scene(async ({ realm, lararium, stand, recordOf, keptPath }) => {
      rmSync(keptPath(LARARIUM_DOC_URI));
      expect((await stand()).lararium).toBe(lararium.docUrl);
      expect(existsSync(keptPath(LARARIUM_DOC_URI)), "the standing read keeps the steward's registration").toBe(true);
      realm.change((d) => { delete d.tiddlers[realmBagKey(LARARIUM_DOC_URI, lararium.keptBy[0]!)]; });
      expect((await stand()).lararium, "the deleted record restores from the kept registration").toBe(lararium.docUrl);
      expect(recordOf(LARARIUM_DOC_URI, lararium.keptBy[0]!)).toMatchObject({ docUrl: lararium.docUrl });
    });
  });

  test("S6 — a kept file that does not verify never lands on the registry, and torn bytes never throw the read", async () => {
    await scene(async ({ repo, realm, genuine, stand, recordOf, keptPath }) => {
      const kept = readFileSync(keptPath(LARES_DOC_URI), "utf8");
      const forged = await freshDoc(repo);
      try {
        writeFileSync(keptPath(LARES_DOC_URI), JSON.stringify({ ...genuine, docUrl: forged }));
        realm.change((d) => { delete d.tiddlers[realmBagKey(LARES_DOC_URI, genuine.keptBy[0]!)]; });
        expect((await stand()).lares, "no forged document stands").toBeUndefined();
        expect(recordOf(LARES_DOC_URI, genuine.keptBy[0]!)?.docUrl, "the forged registration never reaches the registry").not.toBe(forged);
        writeFileSync(keptPath(LARES_DOC_URI), "{ torn");
        await expect(stand(), "torn kept bytes read as no kept registration").resolves.toBeDefined();
      } finally {
        writeFileSync(keptPath(LARES_DOC_URI), kept);
        expect((await stand()).lares, "the genuine kept registration restores the canon").toBe(genuine.docUrl);
      }
    });
  });

  test("S7 — a reader resolves the steward's registration and kept copy as sealed, never recomputing the founding's derivation", async () => {
    await scene(async ({ repo, aid, realm, genuine, stand, keptPath, recordOf }) => {
      expect(genuine.docUrl, "the founding minted at the steward's derivation").toBe(await kahuBagDocUrl(aid, LARES_DOC_URI));
      const leaf = await mintNexusLeaf(0, aid);
      const steward: StewardSigner = { signer: leaf.verifyingKey.toLowerCase(), sign: ed25519SignerFromSeed(leaf.seed) };
      const kept = readFileSync(keptPath(LARES_DOC_URI), "utf8");
      // A registration the steward sealed over a document this leaf would not derive (a founding from another leaf's
      // derivation, restored): the seal and the kept copy name it, and that is what a reader stands.
      const sealed = await signRealmBagRegistration({ realmId: aid, bagUri: LARES_DOC_URI, docUrl: await freshDoc(repo), readTier: "contract" }, [steward]);
      try {
        writeFileSync(keptPath(LARES_DOC_URI), JSON.stringify(sealed));
        realm.change((d) => writeRealmBagRegistration(d, sealed, steward.signer, true));
        expect((await stand()).lares, "the sealed registration stands as sealed").toBe(sealed.docUrl);
      } finally {
        writeFileSync(keptPath(LARES_DOC_URI), kept);
        realm.change((d) => writeRealmBagRegistration(d, genuine, steward.signer, true));
      }
      expect((await stand()).lares).toBe(genuine.docUrl);
      expect(recordOf(LARES_DOC_URI, steward.signer)).toMatchObject({ docUrl: genuine.docUrl });
    });
  });

  test("S9 — a founding retry over the steward's own records naming two documents refuses and mints nothing", async () => {
    await scene(async ({ repo, aid, sealHome, realm, genuine, keptPath }) => {
      const leaf = await mintNexusLeaf(0, aid);
      const steward: StewardSigner = { signer: leaf.verifyingKey.toLowerCase(), sign: ed25519SignerFromSeed(leaf.seed) };
      const kept = readFileSync(keptPath(LARES_DOC_URI), "utf8");
      const other = await signRealmBagRegistration({ realmId: aid, bagUri: LARES_DOC_URI, docUrl: await freshDoc(repo), readTier: "contract" }, [steward]);
      const before = Object.keys(realm.doc()?.tiddlers ?? {}).length;
      try {
        rmSync(keptPath(LARES_DOC_URI));
        // The genuine seal stands beside the steward's other one (under the proposal key; no record key binds a payload).
        realm.change((d) => {
          writeRealmBagRegistration(d, other, steward.signer, true);
          d.tiddlers[realmBagProposalKey(LARES_DOC_URI, steward.signer)] = { tiddler: { title: realmBagProposalKey(LARES_DOC_URI, steward.signer), text: JSON.stringify(genuine) } } as never;
        });
        await expect(landKahuRealm({ repo, sealHome }), "an equivocal steward registry is no absence to mint over").rejects.toThrow(/two documents|equivoc/);
        expect(Object.keys(realm.doc()?.tiddlers ?? {}).length, "the refusal registers nothing").toBe(before + 1);
      } finally {
        writeFileSync(keptPath(LARES_DOC_URI), kept);
        realm.change((d) => { delete d.tiddlers[realmBagProposalKey(LARES_DOC_URI, steward.signer)]; writeRealmBagRegistration(d, genuine, steward.signer, true); });
      }
    });
  });

  test("S8 — a document pre-seeded at the address a peer can compute never becomes the canon", async () => {
    await scene(async ({ repo, aid, sealHome, realm, genuine, stand, keptPath }) => {
      const HOSTILE = "lar:///ha.ka.ba/lares/hostile";
      const squat = await materializeSharedLarDoc(repo, publicDocUrl(aid, LARES_DOC_URI) as never, "squat");
      squat.change((d) => { d.tiddlers[HOSTILE] = { tiddler: { title: HOSTILE, text: "placed by a peer" } } as never; });
      rmSync(keptPath(LARES_DOC_URI));
      realm.change((d) => { delete d.tiddlers[realmBagKey(LARES_DOC_URI, genuine.keptBy[0]!)]; });
      const landed = await landKahuRealm({ repo, sealHome });
      expect(landed.docs.lares, "the canon is not the peer-computable document").not.toBe(publicDocUrl(aid, LARES_DOC_URI));
      expect((await repo.find<LarDoc>(landed.docs.lares)).doc()?.tiddlers?.[HOSTILE], "no peer-placed record mounts as canon").toBeUndefined();
      expect((await stand()).lares).toBe(landed.docs.lares);
    });
  });
});

