/**
 * nexus-guest: a worn face goes to another person's Nexus from whatever vessel wears it, and stands there again at each start.
 *
 * THE PERSON'S ACTS. `accept` takes the charter somebody handed over, signs the face's consent with the key the face shows that Nexus
 * alone, and answers the text to hand back. `take` keeps the keeper's answer. `books` lists what the realm shares, and `book` seals a
 * request for the pen, or shares a book of one's own.
 *
 * WHAT FOLLOWS BY ITSELF. Each change of the face's record trues its homes, opens the registers the keepers seated it on, names each
 * shared book to the home that shows it, and calls each gate from the home the face keeps there. No home calls two Nexuses, so no two
 * keepers hold one word in common about this person.
 *
 * A vessel brings its custody (`GuestCustody`): the face's key at a Nexus, the root's hand on one certificate, and what it presents.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/nexus-guest
 */
import type { DocHandle, Repo } from "@lararium/mesh/automerge-repo";
import type { HearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { sayWayAbroad, type FaceAbroad } from "@lararium/mesh/face-abroad";
import { faceDevicesRecord } from "@lararium/mesh/face-devices-record";
import { DeterministicFederationGate } from "@lararium/mesh/federation-gate";
import type { GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import type { FacePresentation, GateDialOptions } from "@lararium/mesh/gate-dial";
import { homeDials, type HomeDials } from "@lararium/mesh/home-dials";
import type { AdmittedWay, PresentationRefusal } from "@lararium/mesh/joined-face-presentation";
import { parseNexusDoc } from "@lararium/mesh/nexus-doc-text";
import { foundingRoster, nexusAidOf, type NexusDoc } from "@lararium/mesh/nexus-seal-seed";
import { type RealmBagRegistration } from "@lararium/mesh/realm-bag";
import { makeRealmPlane } from "@lararium/mesh/realm-plane";
import type { HeldKeys } from "@lararium/mesh/signer-class";
import type { FaceKeeping } from "./face-keeping.js";
import { namesReading } from "./names-reading.js";
import { bareId } from "./bare-id.js";
import { bookMayMove, booksBeginAbroad, faceWays, goAbroad, heardAbroad, houseHands, opensAbroad, trueHomesAbroad, waysSaid, type FaceWays, type GuestWay } from "./face-ways.js";
import { chooseHearthDial, fileHearthPins, hearthNameOf } from "./hearth-gate-pins.js";
import { type HomeAbroad } from "./nexus-home.js";
import { consentTo, contractInText, judgeAdmitBundle, lineageExtends, namesANexus, readAdmitBundleText, signsForCircle } from "./nexus-papers.js";
import { runRealmBag, runRealmBags, stewardGuard, type RealmBagVerbResult, type StewardVault } from "./realm-steward.js";
import { docAtRest } from "./repo-homes.js";
import type { VesselHives } from "./vessel-hives.js";

/** A refusal of one of the person's acts, by name. */
export class GuestRefused extends Error {
  constructor(readonly refusal: string, detail: string) { super(`${refusal}: ${detail}`); this.name = "GuestRefused"; }
}

export interface GuestCustody {
  /** The face's key at a Nexus, minted at its first asking and the same one ever after. */
  leaf(nexus: string): Promise<{ readonly verifyingKey: string; readonly seed: Uint8Array }>;
  /** Certify this vessel's own key at a Nexus by the face's root. One that stands answers without asking the person. */
  certify(nexus: string, leaf: { readonly verifyingKey: string; readonly seed: Uint8Array }, page?: string): Promise<void>;
  /** What this vessel presents at a gate for the face, over the way its record holds. */
  present(pin: GateBundlePin, way: AdmittedWay): Promise<{ readonly presentation: FacePresentation } | PresentationRefusal>;
  /** This vessel's own keys by class, so no seal ever names a root. */
  heldKeys(nexus: string): Promise<HeldKeys>;
}

export interface GuestPorts {
  readonly repo: Repo;
  readonly hives: Pick<VesselHives, "face" | "darken">;
  readonly keeping: Pick<FaceKeeping, "nexusHome">;
  readonly group: string;
  /** This device's key in the face. */
  readonly device: string;
  readonly custody: GuestCustody;
  /** Every face of this vessel, with its private name (the reader zero-fills it) and its pet names. */
  readonly faces: () => Promise<readonly { readonly group: string; readonly secret: Uint8Array | null; readonly petNames: readonly string[] }[]>;
  /** The catalog a wiki reads a shared book's address from. */
  readonly catalog: DocHandle<LarDoc>;
  /** This vessel's own key: what it says of a realm lands on its own board, which no link of a face carries. */
  readonly vesselKey: string;
  /** The public half of the card's circle key, where the face made a card. */
  readonly cardKey?: string | undefined;
  readonly pins: HearthPinIndex;
  readonly audience: string;
  /** The Nexus, as a pin names it, whose gate this vessel calls already. */
  readonly called?: (pinNexus: string) => boolean;
  readonly dialSocket?: GateDialOptions["dialSocket"];
  /** Something a panel shows moved. */
  readonly moved?: () => void;
  readonly log?: (line: string) => void;
}

export interface NexusGuest {
  /** Answers once the first turn stood each home this face keeps elsewhere and named its books, or failed at it: a wiki that mounts after it opens a shared book where it rests. */
  readonly stood: Promise<void>;
  /** `page` names the page that asked, for the custody's own window. */
  accept(charter: string, page?: string): Promise<{ readonly nexus: string; readonly nym: string; readonly contract: string }>;
  take(bundle: string): Promise<{ readonly nexus: string; readonly nym: string }>;
  book(args: Record<string, unknown>): Promise<RealmBagVerbResult>;
  books(args?: Record<string, unknown>): ReturnType<typeof runRealmBags>;
  ways(): Promise<readonly GuestWay[]>;
  /** True everything again; it answers once this turn ran whole. */
  refresh(): Promise<void>;
  /** The network came back, or the vessel woke. */
  wake(options?: { readonly relink?: boolean }): void;
  stop(): Promise<void>;
}

const charterOf = (way: FaceAbroad | undefined): NexusDoc | null => way?.charter ? parseNexusDoc(way.charter) : null;

/** The key a Nexus's boards stand under, as its keeper's answer pins it; none until the keeper answered. */
const boardKeyOf = ({ admit }: FaceAbroad): string[] => { const bundle = admit ? readAdmitBundleText(admit) : null, pin = bundle && chooseHearthDial({ explicitUrl: bundle.syncUrl ?? null, kept: [bundle] }).pin; return pin ? [pin.nexus] : []; };

export async function standNexusGuest(ports: GuestPorts): Promise<NexusGuest> {
  const { repo, hives, keeping, group, device, custody, catalog, pins } = ports, log = ports.log ?? (() => {});
  const ways: FaceWays = await faceWays(repo, keeping, group, device), record = await faceDevicesRecord(repo, group);
  const vault: StewardVault = { faceLeaf: (nexus) => custody.leaf(nexus), heldKeys: (nexus) => custody.heldKeys(nexus) };
  let homes: ReadonlyMap<string, HomeAbroad> = new Map(), stopped = false, turn: Promise<void> = Promise.resolve();
  const calls = new Map<string, { readonly dials: HomeDials; readonly home: string; readonly off: () => void }>(), silent = new Map<string, string>();

  const plane = makeRealmPlane({
    repo, registry: catalog,
    membership: { holdsCarriagePeer: () => false }, base: new DeterministicFederationGate(ports.vesselKey),   // nobody dials in here
    stewardGuard: stewardGuard(vault),
    carried: () => [...ways.all().values()].flatMap((way) => charterOf(way) ?? []),
    contracted: async (nexus) => opensAbroad(homes.get(nexus)) === true,
    wornNames: async (nexus) => { if (!ways.all().has(nexus)) return []; const leaf = await custody.leaf(nexus); leaf.seed.fill(0); return [leaf.verifyingKey.toLowerCase()]; },
    // A keeper's own boards may rest here too, so each Nexus this face went to answers beside its people's proofs.
    sealReading: namesReading({ nexuses: () => [...ways.all().values()].flatMap(boardKeyOf), read: (url) => docAtRest(repo, url), privateNames: async () => (await ports.faces()).flatMap(({ secret }) => secret ?? []) }),
    onRefold: () => { void shelve(); }, onLog: (line) => log(`[realm] ${line}`),
  });

  const call = async (nexus: string, home: HomeAbroad): Promise<void> => {
    const { charter, admit } = ways.all().get(nexus)!, bundle = admit === null ? null : readAdmitBundleText(admit);
    if (bundle === null || calls.has(nexus) || !heardAbroad(home, bundle)) return;
    const { syncUrl, pin, filings, notes } = chooseHearthDial({ explicitUrl: bundle.syncUrl ?? null, kept: [bundle] });
    if (syncUrl === null || pin === null) { silent.set(nexus, notes[0] ?? "the keeper's answer names no address to call"); return; }
    if (ports.called?.(pin.nexus)) { silent.set(nexus, "this vessel's own call carries it"); return; }
    const shown = await custody.present(pin, { charter, admit: bundle });
    if ("refusal" in shown) { silent.set(nexus, `${shown.refusal}${shown.detail ? ` (${shown.detail})` : ""}`); return; }
    if (stopped) return;
    fileHearthPins(pins, filings); silent.delete(nexus);
    const dials = homeDials(hives, { url: syncUrl, pins, hearth: hearthNameOf(syncUrl), nexus: pin.nexus, audience: ports.audience, onLog: (line) => log(`[nexus-join] ${line}`), ...(ports.dialSocket ? { dialSocket: ports.dialSocket } : {}) });
    const dial = dials.stand(home.key, { ...home.link, presentation: shown.presentation, seeks: home.seeks })!;
    calls.set(nexus, { dials, home: home.key, off: dial.onState(() => { ports.moved?.(); }) });
    dial.connect();
  };
  /** Name each book a realm shares to the home that shows it, so its first word opens there. */
  const books = async (): Promise<void> => {
    for (const [nexus, home] of homes) await booksBeginAbroad(ways.at(nexus), home, [...(await plane.plane(nexus)?.standing() ?? new Map<string, RealmBagRegistration>()).values()]);
    ports.moved?.();
  };
  let homesStood = (): void => {};
  const stood = new Promise<void>((done) => { homesStood = done; });
  const run = async (): Promise<void> => {
    try {
      homes = await trueHomesAbroad({ ways, own: null, fault: (nexus, error) => { silent.set(nexus, error instanceof Error ? error.message : String(error)); log(`[nexus-join] this face's home at ${nexus.slice(0, 18)}… does not stand: ${silent.get(nexus)}`); }, opened: () => { void again(); } });
      await plane.refresh(null); await books();
    } finally { homesStood(); }
    for (const [nexus, home] of homes) await call(nexus, home);
    ports.moved?.();
  };
  /** One turn at a time over all of it, and one more of a kind for whatever moved while it ran. */
  const turning = (act: () => Promise<void>): (() => Promise<void>) => {
    let owed: Promise<void> | null = null;
    return () => owed ??= turn = turn.then(() => { owed = null; return stopped ? undefined : act(); }).catch((error: unknown) => { log(`[nexus-join] this face's homes elsewhere wait for the next word: ${error instanceof Error ? error.message : String(error)}`); });
  };
  const again = turning(run), shelve = turning(books);
  const heard = (): void => { void again(); };
  record.on("change", heard);
  /** Every call closes, the running turn ends, and only then does a close that failed speak. No far side has to answer. */
  let stopping: Promise<void> | null = null;
  const down = async (): Promise<void> => {
    stopped = true; homesStood(); record.off("change", heard);
    const closing = [...calls.values()].map(async ({ dials, off }) => { off(); await dials.close(); });
    calls.clear();
    const closed = await Promise.allSettled(closing);
    await turn; plane.dispose();
    for (const one of closed) if (one.status === "rejected") throw one.reason;
  };

  return {
    stood, refresh: again,
    async accept(text, page) {
      const charter = parseNexusDoc(text), head = foundingRoster(charter).sealEpochCid, nexus = nexusAidOf(charter);
      if (!charter || head.length === 0 || !nexus || !namesANexus(nexus)) throw new GuestRefused("charter-unread", "this text holds no charter a Nexus signed: ask for the invitation again, whole");
      const held = charterOf(ways.all().get(nexus)), heldHead = foundingRoster(held).sealEpochCid;
      if (heldHead.length > 0 && !lineageExtends(charter, head, heldHead)) throw new GuestRefused("charter-forked", "this charter does not follow the one this face accepted, which stands unchanged");
      const leaf = await custody.leaf(nexus);
      try {
        const consent = await consentTo(charter, leaf);
        await custody.certify(nexus, leaf, page);   // the one act that asks the person
        const card = await goAbroad(ways.at(nexus), { charter: text, consent: consent!, signs: signsForCircle(nexus, leaf), cardKey: ports.cardKey });
        await again();
        return { nexus, nym: consent!.nym, contract: contractInText(consent!.contractSig, card) };
      } finally { leaf.seed.fill(0); }
    },
    async take(raw) {
      const { bundle, nym } = await judgeAdmitBundle({
        raw, charterOf: (nexus) => charterOf(ways.all().get(nexus)),
        answers: async (nexus, admitted) => { const leaf = await custody.leaf(nexus); leaf.seed.fill(0); return leaf.verifyingKey.toLowerCase() === admitted; },
      });
      await ways.at(bundle.aid).record.say((draft) => { sayWayAbroad(draft, bundle.aid, { admit: JSON.stringify(bundle) }); });
      const standing = calls.get(bundle.aid);   // a newer answer calls anew
      if (standing) { calls.delete(bundle.aid); standing.off(); await standing.dials.close(); }
      await again();
      return { nexus: bundle.aid, nym };
    },
    async book(args) {
      const said = await runRealmBag({ plane, args: typeof args["realm"] === "string" ? args : { ...args, realm: onlyRealm() }, vault, registryDocs: () => [catalog.doc()],
        mayMove: async (book) => { const first = hives.face(device); await bookMayMove({ ...book, ways, hands: async () => houseHands(repo, group, await ports.faces()), read: (url) => docAtRest(repo, url), planes: plane, home: homes.get(book.realm), first: first && { hive: first.hive, backend: first.backend, circle: bareId(group) } }); } });
      await again();
      return said;
    },
    books: (args) => runRealmBags({ plane, ...(args ? { args } : {}) }),
    ways: () => waysSaid(repo, ways.all(), {
      home: (nexus) => homes.get(nexus), standing: async (nexus) => await plane.plane(nexus)?.standing(),
      link: (nexus) => { const standing = calls.get(nexus); return standing?.dials.dial(standing.home)?.state.state ?? silent.get(nexus) ?? null; },
    }),
    wake(options) { for (const { dials } of calls.values()) dials.wake(options); },
    async stop() {
      await (stopping ??= down());
    },
  };

  function onlyRealm(): string {
    const realms = plane.realms();
    if (realms.length === 1) return realms[0]!;
    throw new GuestRefused(realms.length === 0 ? "no-realm" : "name-one", realms.length === 0 ? "this face reads no other person's realm yet" : `name one of ${realms.join(", ")} (realm=)`);
  }
}
