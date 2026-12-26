/**
 * joined-face-archive-after-card — a lit sibling rests its Archive after its card, as the mounted face does.
 *
 * A sibling face restores from its veil Archive at every light and mints one card per stand (a grant, a working layer seat, a
 * revoke asks it). Its archive floor rests the Archive taken AFTER that card at its island's own rest (`veil-rest`), so the next
 * light restores every prekey secret its log names. A stand whose Archive lags its log refuses BY NAME: the face, and the cause.
 */
import { afterEach, expect, test, vi } from "vitest";
import { KeyhiveProvider } from "@lararium/keyhive";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { standFoundedIsland, veilShore } from "./stand-founded-island.js";
import { readVeilRest } from "@lararium/mesh/veil-rest";
import { hexToBytes as meshHexToBytes } from "@lararium/mesh/crypto";
import type { SealedStoreShore } from "@lararium/keyhive/operator-daemon-behavior";
const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) teardown.pop()!(); vi.restoreAllMocks(); });

const FACES = 12, STANDS = 6, CARDS = 40;
const OWN_BAG = "lar:///probe.sibling.own";

async function twoFaces() {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret } = b.daemonAuth;
  // NO ENTRY CARRIES AN ARCHIVE: the island reads the sibling's from its own rest.
  const sibling = { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex,
    // A bag the sibling owns past the vessel ground mints its Document at every light (no plane ledger stands for a sibling).
    faceAddressSecret, registerBags: [DAEMON_BAG_ID, OWN_BAG] };
  /** A fresh island rest holding both foundings' Archives, as the ceremonies land them. */
  const freshRest = async () => (await veilShore(teardown, a, b)).shore;
  /** The sibling's Archive as the island's rest holds it now. */
  const rested = async (shore: SealedStoreShore) => {
    const reading = await readVeilRest(shore.rest, meshHexToBytes(atom.seed), personaGroupId);
    return reading.state === "opens" ? reading.archive : null;
  };
  return { a, b, sibling, siblingKey: atom.key, siblingGroup: personaGroupId, founded: b.veil.archive, freshRest, rested };
}

/** The prekey a contact card presents, as hex: a rotation card spells its header and issuer (37 bytes), the key it retires, then this one. */
function cardPrekeyHex(card: Uint8Array): string {
  if (card.length !== 165) throw new Error("the card carries no prekey rotation");
  return Buffer.from(card.slice(69, 101)).toString("hex");
}

/** Whether a stand holds the secret behind a prekey: its exported prekey secrets carry the public key beside each secret. */
async function holdsSecretFor(p: KeyhiveProvider, prekeyHex: string): Promise<boolean> {
  const kh = (p as unknown as { requireKh: () => { exportPrekeySecrets: () => Promise<Uint8Array> } }).requireKh();
  return Buffer.from(await kh.exportPrekeySecrets()).toString("hex").includes(prekeyHex);
}

/** A stand that forgets the card it holds and mints another: the one road left to a card whose secret no kept Archive holds. */
const forgetsItsCard = () => vi.spyOn(KeyhiveProvider.prototype as unknown as { heldCard: () => Promise<null> }, "heldCard").mockResolvedValue(null);

/** One stand of the composition; answers the sibling's provider (null where it did not light) and the warn lines. */
async function standOnce(a: Awaited<ReturnType<typeof standFoundedIsland>>, joined: unknown, siblingKey: string, shore: SealedStoreShore) {
  const providers: KeyhiveProvider[] = [];
  const init = KeyhiveProvider.prototype.init;
  const spy = vi.spyOn(KeyhiveProvider.prototype, "init").mockImplementation(function (this: KeyhiveProvider, ...args) { providers.push(this); return init.apply(this, args); });
  const warns: string[] = [];
  const warn = vi.spyOn(console, "warn").mockImplementation((...line: unknown[]) => { warns.push(line.map(String).join(" ")); });
  try {
    const stand = operatorDaemonOptions({ daemonAuth: { ...a.daemonAuth, joinedFaces: [joined] } } as never, { dyadReading: () => "clear", sealedStore: shore });
    await stand.verifierFactory!(a.ctx);
    await stand.facesSettled();
    let sibling: KeyhiveProvider | null = null;
    for (const p of providers) {
      try { if ((await p.whoami()).toLowerCase().endsWith(siblingKey.toLowerCase().replace(/^0x/, ""))) sibling = p; } catch { /* disposed: did not light */ }
    }
    return { sibling, providers, warns };
  } finally { spy.mockRestore(); warn.mockRestore(); }
}

test("a lit sibling rests its Archive after its card, and a face that cards at every light still opens", async () => {
  const { a, sibling, siblingKey, founded, freshRest, rested } = await twoFaces();
  // ONE ISLAND REST ACROSS EVERY STAND, as a vessel's storage root stands across its restarts.
  const shore = await freshRest();
  let before = founded;
  for (let i = 0; i < 24; i++) {
    const { sibling: lit, providers, warns } = await standOnce(a, sibling, siblingKey, shore);
    try {
      expect(warns.filter((w) => w.toLowerCase().includes("refused")), `stand ${i}`).toEqual([]);
      expect(lit, `stand ${i}: the sibling lit`).not.toBeNull();
      // THE FLOOR LANDED AT THE SIBLING'S OWN REST at its light: the Archive after its card replaced the one it stood from.
      const now = await rested(shore);
      expect(now, `stand ${i}: the sibling's Archive rested`).not.toBeNull();
      expect(Buffer.from(now!).equals(Buffer.from(before)), `stand ${i}: a newer Archive`).toBe(false);
      before = now!;
      // A grant or a working layer seat asks the sibling's card: the same card its rested Archive already holds.
      await lit!.contactCard();
    } finally { await Promise.all(providers.map((p) => p.dispose().catch(() => {}))); }
  }
});

test("a sibling whose Archive lags its log refuses by name: the face, and the cause, never a raw GenerateDocError", async () => {
  // Each stand stands over a fresh rest, so no Archive follows a card: every light restores the founding Archive and retires more of the prekeys
  // it holds, until none stays live. Keyhive keys a Document to any live prekey the stand holds, so the cards mint by the batch on its own
  // surface, and a face one stubborn prekey keeps standing gives way to a fresh one (`lararium-keyhive/tests/retired-prekeys.ts`).
  let refused: string[] = [], siblingKey = "";
  for (let face = 0; face < FACES && refused.length === 0; face++) {
  const { a, sibling, siblingKey: key, freshRest } = await twoFaces();
  siblingKey = key;
  for (let i = 0; i < STANDS && refused.length === 0; i++) {
    const { sibling: lit, providers, warns } = await standOnce(a, sibling, siblingKey, await freshRest());
    try {
      refused = warns.filter((w) => w.toLowerCase().includes("refused"));
      if (refused.length === 0) {
        expect(lit, `stand ${i}`).not.toBeNull();
        const kh = (lit as unknown as { requireKh: () => { contactCard: () => Promise<unknown> } }).requireKh();
        for (let card = 0; card < CARDS; card++) await kh.contactCard();
        await lit!.settleEvents();
      }
      else expect(lit, `stand ${i}`).toBeNull();
    } finally { await Promise.all(providers.map((p) => p.dispose().catch(() => {}))); }
  }
  }
  expect(refused).toHaveLength(1);
  expect(refused[0]).toContain(`face ${siblingKey}`);
  expect(refused[0]).toContain("holds no prekey secret: its Archive stood absent or older than its latest card");
  expect(refused[0]).not.toMatch(/GenerateDocError/);
});

test("a reopen stands over the island's own rest: a reopen after a card-minting stand still opens and keeps that card's secret, with no entry carrying an Archive", async () => {
  const { a, sibling, siblingKey, freshRest, rested } = await twoFaces();
  const shore = await freshRest();
  // STAND ONE: the sibling lights from its founding Archive and rests the Archive after its card at the island's rest.
  const forgets = forgetsItsCard();
  const first = await standOnce(a, sibling, siblingKey, shore).finally(() => forgets.mockRestore());
  let cardKey: string;
  try {
    expect(first.sibling).not.toBeNull();
    cardKey = cardPrekeyHex(await first.sibling!.contactCard());
    expect(await holdsSecretFor(first.sibling!, cardKey), "CONTROL: the stand that minted the card holds its secret").toBe(true);
  } finally { await Promise.all(first.providers.map((p) => p.dispose().catch(() => {}))); }
  expect(await rested(shore)).not.toBeNull();
  // THE REOPEN composes from the same entry, which names no Archive; the island reads the newest from its own rest.
  expect("veilArchiveBytes" in sibling).toBe(false);
  const again = await standOnce(a, sibling, siblingKey, shore);
  try {
    expect(again.warns.filter((w) => w.toLowerCase().includes("refused"))).toEqual([]);
    expect(again.sibling).not.toBeNull();
    expect(await holdsSecretFor(again.sibling!, cardKey), "the reopen keeps the newest card's secret").toBe(true);
    expect(await holdsSecretFor(again.sibling!, cardPrekeyHex(await again.sibling!.contactCard())), "the reopen presents a card it holds the secret of").toBe(true);
  } finally { await Promise.all(again.providers.map((p) => p.dispose().catch(() => {}))); }
  // CONTROL: a rest holding only the founding Archive (before the card) holds no secret for that card.
  const stale = await standOnce(a, sibling, siblingKey, await freshRest());
  try {
    expect(stale.sibling ? await holdsSecretFor(stale.sibling, cardKey) : false).toBe(false);
  } finally { await Promise.all(stale.providers.map((p) => p.dispose().catch(() => {}))); }
});
