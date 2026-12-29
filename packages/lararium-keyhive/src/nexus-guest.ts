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
import { materializeSharedLarDoc, realmAnnounceDocUrl } from "@lararium/mesh/deterministic-doc";
import { sayWayAbroad, type FaceAbroad } from "@lararium/mesh/face-abroad";
import { faceDevicesRecord } from "@lararium/mesh/face-devices-record";
import { DeterministicFederationGate } from "@lararium/mesh/federation-gate";
import type { GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import type { FacePresentation, GateDialOptions } from "@lararium/mesh/gate-dial";
import { homeDials, type HomeDials } from "@lararium/mesh/home-dials";
import type { AdmittedWay, PresentationRefusal } from "@lararium/mesh/joined-face-presentation";
import { parseNexusDoc } from "@lararium/mesh/nexus-doc-text";
import { foundingRoster, nexusAidOf, type NexusDoc } from "@lararium/mesh/nexus-seal-seed";
import { realmBagProposalKey, realmDocUrl, type RealmBagRegistration } from "@lararium/mesh/realm-bag";
import { makeRealmPlane } from "@lararium/mesh/realm-plane";
import { ownEntry } from "@lararium/mesh/stored-value";
import type { HeldKeys } from "@lararium/mesh/signer-class";
import type { FaceKeeping } from "./face-keeping.js";
import { booksBeginAbroad, faceWays, goAbroad, opensAbroad, trueHomesAbroad, type FaceWays } from "./face-ways.js";
import { chooseHearthDial, fileHearthPins, hearthNameOf } from "./hearth-gate-pins.js";
import { nexusCardText, type HomeAbroad } from "./nexus-home.js";
import { consentTo, contractInText, judgeAdmitBundle, lineageExtends, namesANexus, readAdmitBundleText, readConsentText } from "./nexus-papers.js";
import { runRealmBag, runRealmBags, stewardGuard, type RealmBagVerbResult, type StewardVault } from "./realm-steward.js";
import type { VesselHives } from "./vessel-hives.js";

/** A refusal of one of the person's acts, by name. */
export class GuestRefused extends Error {
  constructor(readonly refusal: string, detail: string) { super(`${refusal}: ${detail}`); this.name = "GuestRefused"; }
}

export interface GuestCustody {
  /** The face's key at a Nexus, minted at its first asking and the same one ever after. */
  leaf(nexus: string): Promise<{ readonly verifyingKey: string; readonly seed: Uint8Array }>;
  /** Certify this vessel's own key at a Nexus by the face's root. One that stands answers without asking the person. */
  certify(nexus: string, leaf: { readonly verifyingKey: string; readonly seed: Uint8Array }): Promise<void>;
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

/** One Nexus the face went to, as a panel shows it. */
export interface GuestWay {
  readonly nexus: string;
  /** `asked` waits for the keeper's answer, `answered` for the register's key, and `open` reads it. */
  readonly stands: "asked" | "answered" | "open";
  /** What the person hands the keeper, until the keeper's answer rests here; null after that. */
  readonly answer: string | null;
  /** The name this face goes by there: its key at that Nexus alone. */
  readonly nym: string | null;
  /** The link to the keeper's gate, or why none stands. */
  readonly link: string;
  readonly books: readonly { readonly bag: string; readonly doc: string; readonly keptBy: readonly string[]; readonly pen: "yes" | "asked" | "no" }[];
}

export interface NexusGuest {
  accept(charter: string): Promise<{ readonly nexus: string; readonly nym: string; readonly contract: string }>;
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

export async function standNexusGuest(ports: GuestPorts): Promise<NexusGuest> {
  const { repo, hives, keeping, group, device, custody, catalog, pins } = ports, log = ports.log ?? (() => {});
  const ways: FaceWays = await faceWays(repo, keeping, group, device), record = await faceDevicesRecord(repo, group);
  const vault: StewardVault = { faceLeaf: (nexus) => custody.leaf(nexus), heldKeys: (nexus) => custody.heldKeys(nexus) };
  let homes: ReadonlyMap<string, HomeAbroad> = new Map(), stopped = false, turn: Promise<void> = Promise.resolve();
  const calls = new Map<string, { readonly dials: HomeDials; readonly home: string; readonly off: () => void }>(), silent = new Map<string, string>();

  const plane = makeRealmPlane({
    repo, registry: catalog, announceHandle: await materializeSharedLarDoc(repo, realmAnnounceDocUrl(ports.vesselKey), "board:realm-announce"),
    membership: { holdsCarriagePeer: () => false }, base: new DeterministicFederationGate(ports.vesselKey),   // nobody dials in here
    stewardGuard: stewardGuard(vault),
    carried: () => [...ways.all().values()].flatMap((way) => charterOf(way) ?? []),
    contracted: async (nexus) => opensAbroad(homes.get(nexus)) === true,
    onRefold: () => { void shelve(); }, onLog: (line) => log(`[realm] ${line}`),
  });

  const call = async (nexus: string, home: HomeAbroad): Promise<void> => {
    const { charter, admit } = ways.all().get(nexus)!, bundle = admit === null ? null : readAdmitBundleText(admit);
    if (bundle === null || calls.has(nexus)) return;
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
    for (const [nexus, home] of homes) await booksBeginAbroad(repo, hives.face(device), home, [...(await plane.plane(nexus)?.standing() ?? new Map<string, RealmBagRegistration>()).values()]);
    ports.moved?.();
  };
  const run = async (): Promise<void> => {
    homes = await trueHomesAbroad({ ways, own: null, fault: (nexus, error) => { silent.set(nexus, error instanceof Error ? error.message : String(error)); log(`[nexus-join] this face's home at ${nexus.slice(0, 18)}… does not stand: ${silent.get(nexus)}`); }, opened: () => { void again(); } });
    await plane.refresh(null); await books();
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
    stopped = true; record.off("change", heard);
    const closing = [...calls.values()].map(async ({ dials, off }) => { off(); await dials.close(); });
    calls.clear();
    const closed = await Promise.allSettled(closing);
    await turn; plane.dispose();
    for (const one of closed) if (one.status === "rejected") throw one.reason;
  };

  return {
    refresh: again,
    async accept(text) {
      const charter = parseNexusDoc(text), head = foundingRoster(charter).sealEpochCid, nexus = nexusAidOf(charter);
      if (!charter || head.length === 0 || !nexus || !namesANexus(nexus)) throw new GuestRefused("charter-unread", "this text holds no charter a Nexus signed: ask for the invitation again, whole");
      const held = charterOf(ways.all().get(nexus)), heldHead = foundingRoster(held).sealEpochCid;
      if (heldHead.length > 0 && !lineageExtends(charter, head, heldHead)) throw new GuestRefused("charter-forked", "this charter does not follow the one this face accepted, which stands unchanged");
      const leaf = await custody.leaf(nexus);
      try {
        const consent = await consentTo(charter, leaf);
        await custody.certify(nexus, leaf);   // the one act that asks the person
        const card = await goAbroad(ways.at(nexus), { charter: text, consent: consent!, cardKey: ports.cardKey });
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
      const said = await runRealmBag({ plane, args: typeof args["realm"] === "string" ? args : { ...args, realm: onlyRealm() }, vault, registryDocs: () => [catalog.doc()] });
      await again();
      return said;
    },
    books: (args) => runRealmBags({ plane, ...(args ? { args } : {}) }),
    async ways() {
      const out: GuestWay[] = [];
      for (const [nexus, way] of ways.all()) {
        const stands = opensAbroad(homes.get(nexus)), standing = calls.get(nexus), dial = standing?.dials.dial(standing.home);
        const nym = way.consent === null ? undefined : readConsentText(way.consent)?.nym;
        const shared = [...(await plane.plane(nexus)?.standing() ?? new Map<string, RealmBagRegistration>()).values()], register = shared.length > 0 ? (await materializeSharedLarDoc(repo, realmDocUrl(nexus), "realm")).doc() : undefined;
        const pen = (keptBy: readonly string[], bag: string): "yes" | "asked" | "no" => nym === undefined ? "no" : keptBy.includes(nym) ? "yes" : ownEntry(register?.tiddlers, realmBagProposalKey(bag, nym)) === undefined ? "no" : "asked";
        const home = homes.get(nexus), consent = way.admit === null && way.consent !== null ? readConsentText(way.consent) : null;
        const answer = consent && home ? contractInText(consent.contractSig, nexusCardText(await home.card())) : null;
        out.push({ nexus, answer, nym: nym ?? null, stands: way.admit === null ? "asked" : stands === true ? "open" : "answered", link: dial?.state.state ?? silent.get(nexus) ?? "none",
          books: shared.map(({ bagUri, docUrl, keptBy }) => ({ bag: bagUri, doc: docUrl, keptBy, pen: pen(keptBy, bagUri) })) });
      }
      return out;
    },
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
