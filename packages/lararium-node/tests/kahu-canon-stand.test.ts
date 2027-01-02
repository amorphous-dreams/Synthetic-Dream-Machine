/**
 * kahu-canon-stand — W26 slice 3: a vessel holds the live `lararium` document only where the Kahu cabal
 * admitted its group. The registrations rest on the hearth's realm doc (landed at the founding); the vessel NAMES them at
 * boot from the realm, folded and seal-verified, and from no catalog record.
 *
 * Proven on a REAL one-seat founding: the founded face's group stands its canon (the two documents the realm
 * registered); CONTROLS: a place with no face, a group the cabal never admitted, a group the cabal removed and a bare
 * place with no charter each stand none.
 */
import { afterAll, describe, expect, test } from "vitest";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LARARIUM_DOC_URI, PERSONA_MEMBERSHIP_PREFIX } from "@lararium/mesh/lar-uris";
import { foldRealmBags, realmDocUrl } from "@lararium/mesh/realm-bag";
import { kahuRealmGroup } from "@lararium/mesh/kahu-canon-reach";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { kahuRealmBags, standKahuCanon } from "../src/kahu-realm.js";
import { seatHouseCanon } from "@lararium/mesh/kahu-canon-reach";
import { runCabalAct } from "../src/commands/nexus-cabal.js";
import { loadVesselVerifyingKey } from "../src/node-vessel-identity.js";
import { holdStore as ownedStore } from "./direct-store.js";
import { ownedStore as openOwned, type OwnedPlace } from "../src/owned-store.js";
import { larBootstrapPath, larDataDir, larSealHome } from "../src/vessel-paths.js";
import { withLarRoot } from "../../../tests/harness/with-lar-root.js";
import { foundHearthDirect } from "./found-route.js";
import { readSocialBootstrap } from "../src/social-bootstrap.js";

const GENESIS = join(import.meta.dirname, "..", "..", "..", "genesis");
const roots: string[] = [];
/** A place for a root no founding stood: it holds no vessel key to read. */
const BARE_PLACE: OwnedPlace = { key: "ab".repeat(32), seed: async () => new Uint8Array(32).fill(7), fault: (where, error) => { throw new Error(`${where}: ${String(error)}`); } };
afterAll(() => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });

function freshRoot(tag: string): string {
  const r = mkdtempSync(join(tmpdir(), `lar-kahu-canon-${tag}-`));
  cpSync(GENESIS, join(r, "genesis"), { recursive: true, filter: (s) => !s.endsWith("social-bootstrap.json") });
  roots.push(r);
  return r;
}
const groupPin = (): string => Object.entries((({ tiddlers: readSocialBootstrap(larBootstrapPath()) }) as { tiddlers: Record<string, { text: string }> }).tiddlers).find(([title]) => title.startsWith(`${PERSONA_MEMBERSHIP_PREFIX}/`))![1].text!;

describe("a vessel stands its system canon from the Kahu realm", () => {
  const r = freshRoot("a");

  test("the founded face's group stands both documents the realm registered; a place with no face and a group never admitted stand none", async () => {
    await withLarRoot(r, () => foundHearthDirect({ storageDir: join(r, "hearth", "vessel"), genesisDir: join(r, "genesis") }));
    await withLarRoot(r, async () => {
      const vesselKey = await loadVesselVerifyingKey();
      const stood = await ownedStore(larDataDir(), async (repo) => {
        const canon = await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: groupPin() });
        const aid = (await import("../src/nexus-doc.js")).readNexusDoc(larSealHome())!.sealLineage![0]!.epochCid;
        const folded = await foldRealmBags((await materializeSharedLarDoc(repo, realmDocUrl(aid), "realm")).doc(), aid);
        return { canon, registered: { lararium: folded.get(LARARIUM_DOC_URI)?.docUrl, bags: Object.fromEntries([...folded].map(([bag, rec]) => [bag, rec.docUrl])) } };
      });
      expect(stood.canon.lararium).toBeDefined();
      expect(stood.canon).toEqual(stood.registered);
      await ownedStore(larDataDir(), async (repo) => {
        // CONTROLS: no face; a group the cabal never admitted
        expect(await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: null })).toEqual({});
        expect(await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: `0x${"ab".repeat(32)}` })).toEqual({});
        expect(await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: "not-a-group" })).toEqual({});
      });
    });
  });

  test("a group the cabal REMOVES stands none; a bare place with no charter stands none (CONTROLS)", async () => {
    await withLarRoot(r, async () => {
      const vesselKey = await loadVesselVerifyingKey();
      const group = kahuRealmGroup(groupPin());
      await ownedStore(larDataDir(), async (repo) => {
        expect((await runCabalAct({ repo, sealHome: larSealHome(), group, action: "remove" })).landed).toBe(true);
        expect(await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: groupPin() })).toEqual({});
      });
    });
    const bare = freshRoot("bare");
    await withLarRoot(bare, async () => {
      await openOwned(larDataDir(), BARE_PLACE, async (repo) => {
        expect(await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey: "ab".repeat(32), personaGroupId: `0x${"cd".repeat(32)}` })).toEqual({});
      });
    });
  });
});

describe("the house canon: every disk-sourced holding but the board rests in the realm at contract", () => {
  const r = freshRoot("house");

  test("HC-R1 — a bag the set gains lands at the steward's boot, at contract; the board never registers; a group never admitted stands none", async () => {
    await withLarRoot(r, () => foundHearthDirect({ storageDir: join(r, "hearth", "vessel"), genesisDir: join(r, "genesis") }));
    seatHouseCanon(["crossroads", "elyncia", "elyncia-referee", "sdm"]);
    try {
      await withLarRoot(r, async () => {
        const vesselKey = await loadVesselVerifyingKey();
        await ownedStore(larDataDir(), async (repo) => {
          const canon = await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: groupPin() });
          const aid = (await import("../src/nexus-doc.js")).readNexusDoc(larSealHome())!.sealLineage![0]!.epochCid;
          const folded = await foldRealmBags((await materializeSharedLarDoc(repo, realmDocUrl(aid), "realm")).doc(), aid);
          expect([...kahuRealmBags()].sort()).toEqual(["elyncia", "elyncia-referee", "lararium", "sdm"].map((s) => `lar:///ha.ka.ba/bags/${s}`).sort());
          for (const bag of kahuRealmBags()) {
            expect(folded.get(bag)?.readTier).toBe("contract");
            expect(canon.bags?.[bag]).toBe(folded.get(bag)?.docUrl);
          }
          expect(folded.has("lar:///ha.ka.ba/bags/crossroads")).toBe(false);
          expect(new Set(Object.values(canon.bags ?? {})).size).toBe(kahuRealmBags().length);
          // A second boot lands nothing new: the same documents stand.
          expect(await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: groupPin() })).toEqual(canon);
          // CONTROL (h1's seat): a group the cabal never admitted stands no canon at all.
          expect(await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: `0x${"cd".repeat(32)}` })).toEqual({});
        });
      });
    } finally { seatHouseCanon([]); }
  });
});

/**
 * A HOUSEHOLD'S RECIPES READ LIVE CANON (operator ruling 2026-11-28, disk as replica, fork 5; work/canon-flows). Every face of a
 * household is the one operator's own hat, so the vessel stands the realm's live canon for whichever face it wears, h1's seat
 * included: the Kahu admission keeps the steward's acts (landing a gained bag stays the admitted steward's), never the reading.
 */
describe("a household stands its live canon for every face it wears", () => {
  const r = freshRoot("household");

  test("RED: h1's seat (a group the cabal never admitted) stands the realm's documents in a household over a checkout or none, and lands none; CONTROL: a vessel with no admitted face stands none", async () => {
    await withLarRoot(r, () => foundHearthDirect({ storageDir: join(r, "hearth", "vessel"), genesisDir: join(r, "genesis") }));
    try {
      await withLarRoot(r, async () => {
        const vesselKey = await loadVesselVerifyingKey();
        await ownedStore(larDataDir(), async (repo) => {
          const h1 = `0x${"cd".repeat(32)}`;
          seatHouseCanon(["sdm"], { household: true });
          const canon = await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: h1 });
          const aid = (await import("../src/nexus-doc.js")).readNexusDoc(larSealHome())!.sealLineage![0]!.epochCid;
          const folded = await foldRealmBags((await materializeSharedLarDoc(repo, realmDocUrl(aid), "realm")).doc(), aid);
          expect(canon.lararium).toBe(folded.get(LARARIUM_DOC_URI)?.docUrl);
          // The reading lands nothing: a bag the set gained waits on the admitted steward's boot.
          expect(folded.has("lar:///ha.ka.ba/bags/sdm")).toBe(false);
          seatHouseCanon([]);
          const small = (carried: readonly string[]) => standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: h1, carried });
          expect(await small([groupPin(), h1]), "a small house: h1 beside the steward's own face").toEqual(await standKahuCanon({ repo, sealHome: larSealHome(), vesselKey, personaGroupId: groupPin() }));
          expect(await small([h1, "not-a-group"]), "another person's vessel carries no admitted face").toEqual({});
          // NOBODY WORN (every house opens so): the faces it carries answer, and the steward's open key lands what the set gained.
          const unworn = (carried: readonly string[]) => standKahuCanon({ repo, sealHome: larSealHome(), vesselKey: "", personaGroupId: null, carried });
          expect((await unworn([h1, groupPin()])).lararium, "nobody worn, the steward's face carried").toBe(canon.lararium);
          expect(await unworn([h1]), "nobody worn and no admitted face").toEqual({});
          seatHouseCanon(["sdm"]);
          expect((await unworn([h1, groupPin()])).bags?.["lar:///ha.ka.ba/bags/sdm"], "the gained bag lands with nobody worn").toMatch(/^automerge:/);
          seatHouseCanon([]);
          expect((await runCabalAct({ repo, sealHome: larSealHome(), group: kahuRealmGroup(groupPin()), action: "remove" })).landed).toBe(true);
          expect(await small([groupPin(), h1]), "the cabal removed the one admitted face").toEqual({});
        });
      });
    } finally { seatHouseCanon([]); }
  });
});
