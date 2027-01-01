/**
 * browser-older-home: a browser's own hands for the order in which a joined home takes an older one over (`@lararium/mesh/older-home`).
 *
 * A browser opens one face at a time, so the older half would rest locked through every start. The passphrase a person types for the
 * joined face gets tried on its older half too (`openOlderHalf`), ahead of the light: where it opens, the root crosses inside the key
 * keeper, and the vessel takes the pages over as it stands (`takeOlderHomes`). Where the two halves open by different passphrases, both
 * stand on and the line says so.
 *
 * NOTHING GETS DELETED. The older half leaves the face index, where its place names the joined one, and its sealed records rest where they lie.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/older-home
 */
import { homesOf } from "@lararium/keyhive/repo-homes";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { facesInTwoHomes, sameAddresses, takeOlderHomes as take, type HomeTaken, type OpenHome } from "@lararium/mesh/older-home";
import { readBrowserFaceAddressSecret } from "./browser-face-atom.js";
import { browserFaceOrdinal, faceCustodyHeld, faceTreeIdOf, faceTreeStands, lockFaceCustody, retireFaceCustody, unlockFaceCustody } from "./browser-face-custody.js";
import { browserFaceKeeping } from "./browser-face-keeper.js";
import { browserFaceJoined, browserFleetJoinKept } from "./browser-fleet-join.js";
import { keptOverlays } from "./browser-fleet-root.js";
import { readKeystoreRecord } from "./browser-custody.js";
import { makeBrowserPersonaPetnameStore } from "./browser-vessel-identity.js";
import { crossBrowserWardedRoot, readBrowserPersonaRoster } from "./browser-ward-tree.js";
import type { CustodyRoute } from "./keeper-seat.js";

/** The boot record's faces, by PersonaGroup. */
type Overlays = Readonly<Record<string, { readonly personaKelPrefix?: string }>>;

/** Every face that stands here, open or locked, as the takeover reads it. A landed join the vessel has yet to light counts by its kept answer. */
async function homesHere(idbName: string, overlays: Overlays, landing?: string): Promise<readonly OpenHome<string>[]> {
  const out: OpenHome<string>[] = [];
  for (const [group, { personaKelPrefix: prefix }] of Object.entries(overlays)) if (await faceTreeStands(idbName, group)) out.push({ face: group, group, prefix, joined: await browserFaceJoined(idbName, group) });
  if (landing !== undefined && overlays[landing] === undefined) {
    const kept = await browserFleetJoinKept(idbName, landing);
    if (kept) out.push({ face: landing, group: landing, prefix: kept.personaKelPrefix, joined: true });
  }
  return out;
}
const rootHeld = async (idbName: string, group: string): Promise<boolean> => {
  const tree = await faceTreeIdOf(idbName, group);
  return (await readBrowserPersonaRoster((record) => readKeystoreRecord(idbName, record))).some((line) => line.tree === tree);
};

/**
 * Open the older half of `face` by the route a person just typed for `face`, and carry its root across under that same route. Answers the
 * half it opened, for the session to hold; null where none stands, where another tab wears it, or where it opens by another passphrase.
 * It never fails the unlock it rides on: whatever stops it leaves both halves as they stood.
 */
export async function openOlderHalf(idbName: string, face: string, route: CustodyRoute, worn: (face: string) => boolean): Promise<string | null> {
  let opened: string | null = null;
  try {
    const half = facesInTwoHomes(await homesHere(idbName, await keptOverlays(idbName), face)).find(({ newer }) => newer.group === face)?.older.group;
    if (half === undefined || worn(half)) return null;
    if (!faceCustodyHeld(idbName, half)) {
      if ((await unlockFaceCustody(idbName, half, [route])).reading !== "opens") {
        console.warn("[faces] this face stands here twice, once founded here and once joined, and its older half opens by another passphrase, so both stand on");
        return null;
      }
      opened = half;
    }
    if (!await sameAddresses(half, face, (group) => readBrowserFaceAddressSecret(idbName, group))) throw new Error("older-home-apart: the two halves compute different addresses");
    const from = await faceTreeIdOf(idbName, half), into = await faceTreeIdOf(idbName, face);
    if (from !== null && into !== null && await rootHeld(idbName, half) && !await rootHeld(idbName, face)) await crossBrowserWardedRoot(idbName, from, into, route);
    return opened;
  } catch (error) {
    console.warn(`[faces] the older half of this face stands on beside it: ${error instanceof Error ? error.message : String(error)}`);
    return opened;
  }
}

/** Take every older half that stands open over, before the vessel's faces light. `overlays` comes off the record this boot holds, which a
 *  landing wrote to before it rests; the caller turns that record off the older halves this answers. */
export async function takeOlderHomes(idbName: string, repo: Repo, overlays: Overlays): Promise<readonly HomeTaken<string>[]> {
  return take<string>({
    open: async () => (await homesHere(idbName, overlays)).filter(({ group }) => faceCustodyHeld(idbName, group)),
    secretOf: (group) => readBrowserFaceAddressSecret(idbName, group),
    async rootCrosses(older, newer) {
      if (await rootHeld(idbName, older) && !await rootHeld(idbName, newer)) throw new Error("older-home-root-waits: its older half holds the key that signs for it; unlock the joined face with your passphrase, and it takes that half over");
    },
    async light(group) {
      const atom = await browserFaceKeeping(idbName).stand(repo, group);
      if (atom === null) throw new Error("older-home-atomless: a face of this card holds no key here, so nothing moved");
      return atom.key;
    },
    handOver: (olderKey, newerKey) => homesOf(repo).hives.handOver(olderKey, newerKey),
    darken: async (olderKey) => { await homesOf(repo).hives.darken(olderKey); },
    async takesName(older, newer) {
      const names = await makeBrowserPersonaPetnameStore(idbName), from = await browserFaceOrdinal(idbName, older.group), into = await browserFaceOrdinal(idbName, newer.group);
      const called = from === null ? null : await names.get(from) ?? null;
      // Each light writes the label anew off this name (`standFaceGround`), so the label turns with it.
      if (called !== null && into !== null) await names.set(into, called);
      return called;
    },
    async leaves(older, newer) { await retireFaceCustody(idbName, older, newer); lockFaceCustody(idbName, older); },
  });
}
