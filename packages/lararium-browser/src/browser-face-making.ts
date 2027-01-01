/**
 * MAKE ONE FACE IN THIS BROWSER: its tree, its warded root, its ceremony, and every record a later light reads. The boot calls it for a
 * browser's first face, and a standing vessel calls it for each later one, so a second face closes nobody's wiki. It answers the face's
 * own overlay; the caller lays that into the boot record. The new face travels here as an argument: the face the vessel wears moves for
 * a first face alone.
 */
import type { Repo, AutomergeUrl, DocHandle } from "@automerge/automerge-repo";
import { foundTheFace, foundThePlace } from "@lararium/keyhive";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { FaceCardAsk } from "@lararium/mesh/face-card";
import { faceRelationOfName } from "@lararium/mesh/face-relation";
import { restFoundedFace } from "@lararium/mesh/founded-face-rest";
import { waitHandle } from "@lararium/mesh/wait-handle";
import { standFounderFace, type CustodyAnswer, type CustodyAsk } from "./browser-boot-custody.js";
import { keepBrowserFaceAnchor } from "./browser-face-anchor.js";
import { browserVesselFaceTagDoor, keepBrowserFaceAddressSecret, keepBrowserFaceAtomSeed } from "./browser-face-atom.js";
import { browserFaceOrdinal, heldUnnamedFace, lockFaceCustody, listFace, nameFace, readFaceIndexEntries } from "./browser-face-custody.js";
import { standBrowserSecretHome } from "./browser-secret-home.js";
import { keepBrowserVeilLift } from "./browser-veil-lift.js";
import {
  browserPersonaRootHeld, keepBrowserFaceMount, landBrowserPersonaRoot, loadBrowserPersonaRootSeed, makeBrowserPersonaPetnameStore, readBrowserPersonaRootKey, wearBrowserPersona, wearFaceOfVessel,
} from "./browser-vessel-identity.js";
import { sweepOrphanBrowserWards } from "./browser-ward-tree.js";
import { foundFaceNamed } from "./face-pet-name.js";
import type { BrowserBootstrap, BrowserVesselOptions } from "./open-browser-vessel.js";
import type { WardRoute } from "./ward-core.js";

/** The founding handle: a root rests under its own face's tree, so every face's root answers to this one. */
const FOUNDING_PERSONA_INDEX = 0;

/** The doors of the person who asked for a face: their card, their custody ask, their ward ask. */
export interface FaceMakingDoors {
  readonly faceCard: FaceCardAsk;
  readonly askCustody?: (question: CustodyAsk) => Promise<CustodyAnswer>;
  readonly askWardRoute?: BrowserVesselOptions["askWardRoute"];
}

/** What the making reads of the vessel it runs in, and the doors of the person who asked. */
export interface FaceMakingSeat {
  readonly idbName: string;
  readonly repo: Repo;
  readonly vesselVerifyingKey: string;
  readonly displayName?: string;
  readonly nexusPubkey: string;
  readonly lightHome: Parameters<typeof foundTheFace>[0]["lightHome"];
  readonly faceCard: FaceCardAsk;
  readonly askCustody?: (question: CustodyAsk) => Promise<CustodyAnswer>;
  readonly wardRouteFor: (act: string) => Promise<WardRoute>;
  readonly wardBindRouteFor: (act: string) => Promise<WardRoute>;
}

/** What one making gets asked for. */
export interface FaceMakingAsk {
  readonly first: boolean;
  readonly name: string | undefined;
  readonly floor: BrowserBootstrap;
  /** Rests the made face in the boot record, its documents first. */
  readonly lay: (overlay: BrowserBootstrap & { personaGroupId: string }) => Promise<void>;
}

export async function makeBrowserFace(seat: FaceMakingSeat, asked: FaceMakingAsk): Promise<BrowserBootstrap & { personaGroupId: string }> {
  const { idbName, repo } = seat, { first, name, floor } = asked;
  // A ROOT MINTS ONLY OVER A SLOT: a keystore with no slot asks this tab's person to bind one first, and a boot
  // with no custody door refuses `no-custody-slot` at the mint, by name (#/rulings: a browser leaf holds a
  // passphrase or paper slot before it holds a persona root).
  // THE FOUNDER FACE'S TREE BINDS BEFORE ITS FIRST RECORD: one first bind stands the place tree and the founder's own tree, unnamed
  // until the ceremony below names its PersonaGroup.
  // THE FACE IS BORN UNDER ITS WARD (seat-harness#/the-ward): the route the person typed for the founder face's first bind binds
  // the face's ward too; a face whose tree this vessel already holds asks the ward's ask once. No route, no root.
  // THE FACE WEARS ITS PET NAME FROM ITS FIRST MOMENT (`face-pet-name.ts`): the name the person gave rests at the ordinal the
  // face index gives its next face before the founder's tree, its root or its ceremony stand, so the label below and every line
  // that speaks the face read `<pet-name>@daemon`. A founding that carries no name refuses `face-needs-a-pet-name` here, and a
  // name that does not rest founds nothing.
  let unnamed: string | null = null;
  let laid: (BrowserBootstrap & { personaGroupId: string }) | null = null, named: string | null = null;
  await foundFaceNamed({
    names: await makeBrowserPersonaPetnameStore(idbName), typed: name, act: first ? "found this browser's first face" : "found another face in this browser",
    slot: async () => (await readFaceIndexEntries(idbName)).length, slotEndsTheIndex: true,
    ordinalOf: (face) => browserFaceOrdinal(idbName, face.personaGroupId),
    make: async () => {
      // THE CARD COMES BEFORE THE FACE'S TREE AND ROOT. A root an earlier run left at this handle answers to its own card alone.
      const index = first ? 0 : (await readFaceIndexEntries(idbName)).length;
      // ONLY A HALF-MADE FACE LEAVES A ROOT TO GO ON FROM. An ask that names no face answers for the worn one, whose root would grow that
      // same face again under the new name; a first face has nobody worn beside it.
      const torn = heldUnnamedFace(idbName) ?? undefined;
      const stands = (first || torn !== undefined) && await browserPersonaRootHeld(idbName, FOUNDING_PERSONA_INDEX, torn).catch(() => false);
      const root = stands ? await readBrowserPersonaRootKey(idbName, FOUNDING_PERSONA_INDEX, torn) : null;
      const card = await seat.faceCard({ index, stands, ...(name === undefined ? {} : { name }), ...(root === null ? {} : { root }) });
      let bornUnder: CustodyAnswer = null;
      const ask = seat.askCustody;
      const founder = await standFounderFace({ idbName, ...(ask ? { ask: async (q: CustodyAsk) => { const answer = await ask(q); if (answer) bornUnder = answer; return answer; } } : {}) });
      unnamed = founder;
      // THE HOUSE GOES ON WEARING ITS FACE while another gets made beside it: only a first face goes on as it is made.
      if (first) wearFaceOfVessel(idbName, founder);
      // A FOUNDING TORN BEFORE ITS CEREMONY NAMED ITS FACE left a ward no face answers again: it sweeps before the root mints.
      await sweepOrphanBrowserWards(idbName);
      const founding = first ? "found this browser's first face" : "found another face in this browser";
      const wardRoute: WardRoute = bornUnder ?? (await browserPersonaRootHeld(idbName, FOUNDING_PERSONA_INDEX, founder) ? await seat.wardRouteFor(founding) : await seat.wardBindRouteFor(founding));
      try { await landBrowserPersonaRoot(idbName, FOUNDING_PERSONA_INDEX, card.root, wardRoute, founder); }
      finally { card.root.seed.fill(0); }
      const signerSeed = await loadBrowserPersonaRootSeed(idbName, FOUNDING_PERSONA_INDEX, wardRoute, founder);
      // THE ROOT SEED LEAVES THE ACT ZEROED: the ceremony signs once with it, and the bytes clear in the finally.
      let made: Awaited<ReturnType<typeof foundTheFace>> & { daemonUrl: string; secretUrl: string };
      try {
        if (first) await wearBrowserPersona(idbName, FOUNDING_PERSONA_INDEX);   // the selector points at the founded root
        // THE SECRET HOME STANDS BEFORE THE FACE'S FIRST SEAL, DYAD OR CAP EVENT: the root's slot stood above, so the place
        // tree holds its address record; its document maps on this vessel's sealed rest before its first byte.
        const secret = await standBrowserSecretHome(idbName, repo);
        // THE FIRST FACE LANDS IN THE FLOOR'S OWN DAEMON DOCUMENT. A FACE FOUNDED BESIDE ANOTHER keeps its pins in a daemon document
        // of its own (as a later admit does), so no document carries two faces' pins and neither face's records name the other.
        const floorDaemon = first
          ? await repo.find<LarDoc>(floor.daemonUrl as AutomergeUrl)
          : (await foundThePlace({ repo })).daemonHandle as unknown as DocHandle<LarDoc>;
        await waitHandle(repo, floorDaemon.url);
        made = { daemonUrl: floorDaemon.url as string, secretUrl: secret.handle.url as string, ...await foundTheFace({
          repo,
          faceRelation: faceRelationOfName(card.name),
          daemonHandle: floorDaemon as unknown as Parameters<typeof foundTheFace>[0]["daemonHandle"],
          secretHandle: secret.handle,
          placeVerifyingKey: seat.vesselVerifyingKey,
          vesselDisplayName:  seat.displayName ?? "Browser Operator",
          // The persona-root SIGNS (signerDid == the root DID, DISTINCT from deviceDid). The self-signed anon
          // The root signer stays distinct from the place KEL seed.
          binding: { signerSeed, recoveryVerifyingKey: card.recovery.verifyingKey, circleSeed: card.circle.seed },
          hearthTrueName: "",          // hearth-agnostic: an anon is not yet bound to a place; it binds on upgrade
          // The island this leaf stands in keys the KEL board. A FOUNDING leaf dials no anchor, so this resolves to
          // its own key — a private nexus of one, the same value by a different derivation.
          nexusPubkey: seat.nexusPubkey,
          // The founding mints the face's ward key under a ward of its own, over the route this founding's root rides, and signs its
          // pop inside that ward act; a founding that runs again signs the pop inside a fresh ward act under the same route.
          lightHome: seat.lightHome,
          vesselTag: browserVesselFaceTagDoor(idbName, { route: async () => wardRoute }, founder),
        }) };
      } finally { signerSeed.fill(0); card.circle.seed.fill(0); }
      // THE CEREMONY NAMED THE GROUP: the founder's tree takes its anchor, and every later record names the group.
      await nameFace(idbName, founder, made.personaGroupId);
      named = made.personaGroupId;
      if (first) wearFaceOfVessel(idbName, made.personaGroupId);
      const f = made;
      // THE FACE'S RECORDS REST in the one order every vessel keeps (`founded-face-rest`), its address secret off the card.
      try {
        await restFoundedFace(f, card.name, {
          keepAtom: async (group, seed) => {
            await keepBrowserFaceAtomSeed(idbName, group, seed);
            // THE VEIL-LIFT LINK: a founding over the floor links the veil to its first face the same way a join does; the atom signs it.
            await keepBrowserVeilLift(idbName, group, seat.vesselVerifyingKey, seed);
          },
          keepAddressSecret: (group, secret) => keepBrowserFaceAddressSecret(idbName, group, secret),
          keepAnchor: (anchor) => keepBrowserFaceAnchor(idbName, anchor),
          keepMount: (mount) => keepBrowserFaceMount(idbName, mount),
        });
      } finally { f.atomSeed.fill(0); }
      // A face founded beside another carries none of that face's fields into its own overlay: only its own pins ride it.
      const overlay: BrowserBootstrap & { personaGroupId: string } = {
        ...(first ? floor : {}),
        identitiesUrl: f.identitiesUrl, circlesUrl: f.circlesUrl, sessionsUrl: f.sessionsUrl, intentsUrl: f.intentsUrl, daemonUrl: f.daemonUrl, personaUrl: f.personaUrl, personaBagId: f.personaBagId,
        personaPlanes: [{ personaGroupId: f.personaGroupId, url: f.personaUrl }],
        personaGroupId: f.personaGroupId, meshCabalDocIdHex: f.meshCabalDocIdHex,
        signerDid: f.signerDid, personaKelPrefix: f.personaKelPrefix, deviceEdge: f.founderEdge,
        contactCard: f.contactCardB64,
        ...(f.circle ? { circle: f.circle } : {}),
        hearthDaemonUrl: null,   // a vessel that founded its own face IS the hearth
      };
      // THE INDEX LINE COMES LAST, once the boot record names the face: a making that stops anywhere before it leaves no name in the list. The
      // next making sweeps its ward, and the next boot lets go of an overlay no standing tree answers.
      await asked.lay(overlay);
      await listFace(idbName, made.personaGroupId);
      laid = overlay;
      return made;
    },
  }).catch((err: unknown) => {
    // A MAKING THAT FAILED INSIDE A STANDING VESSEL LETS ITS UNNAMED KEY GO, as the floor does for a first face: a held key answers the
    // next making before anybody asks, so a passphrase typed then would bind the ward while the tree still opened by the one before.
    // A face the ceremony named lets its key go either way: no list leads to it, and a held key keeps its ward from the next sweep.
    for (const key of [first ? null : unnamed, named]) if (key !== null) lockFaceCustody(idbName, key);
    throw err;
  });
  return laid!;
}
