/**
 * face-recard — a face whose Archive fell behind its own cards lights again under its own identity.
 *
 * A face that restored a stale Archive light after light walked its live prekeys past every secret it held, and its light
 * refuses `FaceHoldsNoPrekeySecret` (#492 cures the cause; this repairs a face already there). The recard (`lares vault
 * recard --face N`, riding the face's next light) mints the stand's card BEFORE its bags, so every Document it mints rides a
 * prekey whose secret it holds, and rests the Archive after that card:
 *
 *   R1  a stale face that refuses lights after a recard, under the same atom key, and its next ordinary light opens.
 *   R2  content written after the recard reads at the next light.
 *   R3  what a recard keeps and loses, read: content the face sealed in its own Documents across the stale walk reads again
 *       or refuses by name, and content a PEER sealed to a card the face minted in a stand whose Archive nobody kept reads
 *       unreadable BY NAME (`ContentKeyNotHeld`), never a crash; the recard's line says so.
 *   R4  a healthy face's recard reminted nothing: it lit as it would.
 *   R5  a recard whose Archive could not rest refuses before its card mints (`archive-unrouted`).
 *   R6  no key reaches a log: no seed, no address secret, no archive bytes.
 */
import { afterEach, expect, test, vi } from "vitest";
import { ContentKeyNotHeld, InMemoryEventStore, KeyhiveProvider } from "@lararium/keyhive";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { BAG_IDS, DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { standFoundedIsland, veilShore } from "./stand-founded-island.js";
import { readVeilRest, restVeilArchive } from "@lararium/mesh/veil-rest";
import { hexToBytes as meshHexToBytes } from "@lararium/mesh/crypto";
import { STALE_LIGHT } from "../src/custody-frames.js";
const teardown: Array<() => void> = [];
afterEach(() => { while (teardown.length) teardown.pop()!(); vi.restoreAllMocks(); });

const FACES = 12, STANDS = 6, CARDS = 40;
const OWN_BAG = "lar:///probe.sibling.own";
/** A durable ground bag the founding never registered: its first Document mints in a stand whose Archive nobody keeps. */
const LATE_BAG = BAG_IDS.catalog;
const PEER_BAG = "lar:///probe.peer.bag";
const HANDLE = 3;
const text = (s: string): Uint8Array => new TextEncoder().encode(s);

async function twoFaces() {
  const a = await standFoundedIsland(teardown);
  const b = await standFoundedIsland(teardown, { seedOffset: 10 });
  const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret } = b.daemonAuth;
  // THE SIBLING'S ARCHIVE RIDES NO MANIFEST: each stand lands the Archive it stands from at a fresh island rest (`veil-rest`).
  const sibling = (archive: Uint8Array, recard?: true) => ({ archive, joined: { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex,
    faceAddressSecret, handleIndex: HANDLE, registerBags: [DAEMON_BAG_ID, LATE_BAG, OWN_BAG], ...(recard ? { recard } : {}) } });
  return { a, sibling, siblingKey: atom.key, siblingSeed: atom.seed, faceAddressSecret, siblingGroup: personaGroupId, founded: b.veil.archive };
}

/**
 * One stand of the composition: the sibling's provider (null where it did not light) and every log line it printed. `rest`
 * stands the island over a fresh rest holding the stand's Archive (and the mounted face's founding one), and `write` hears
 * the sibling's Archive the island rested there after the stand; without `rest` the island stands no rest, so it restores and
 * rests no Archive at all.
 */
async function standOnce(a: Awaited<ReturnType<typeof standFoundedIsland>>, stand: { archive: Uint8Array; joined: { atom: { seed: string }; personaGroupId: string } }, siblingKey: string,
  write?: (bytes: Uint8Array, face: string) => void, rest = true) {
  const joined = stand.joined;
  let shore: Awaited<ReturnType<typeof veilShore>>["shore"] | null = null;
  if (rest) {
    shore = (await veilShore(teardown, a)).shore;
    await restVeilArchive(shore.rest, meshHexToBytes(joined.atom.seed), joined.personaGroupId, stand.archive, null);
  }
  const providers: KeyhiveProvider[] = [];
  const init = KeyhiveProvider.prototype.init;
  const spy = vi.spyOn(KeyhiveProvider.prototype, "init").mockImplementation(function (this: KeyhiveProvider, ...args) { providers.push(this); return init.apply(this, args); });
  const lines: string[] = [];
  const hear = (...line: unknown[]) => { lines.push(line.map(String).join(" ")); };
  const quiet = (["log", "warn", "error", "info", "debug"] as const).map((level) => vi.spyOn(console, level).mockImplementation(hear));
  // What the island posted to its vessel during this stand (a manifest face it refused says so, by name).
  const posted: Array<Record<string, unknown>> = [];
  try {
    const standing = operatorDaemonOptions({ daemonAuth: { ...a.daemonAuth, joinedFaces: [joined] } } as never,
      { dyadReading: () => "clear", ...(shore ? { sealedStore: shore } : {}) });
    await standing.verifierFactory!({ ...(a.ctx as object), post: (msg: Record<string, unknown>) => { posted.push(msg); } } as never);
    await standing.facesSettled();
    let sibling: KeyhiveProvider | null = null;
    for (const p of providers) {
      try { if ((await p.whoami()).toLowerCase().endsWith(siblingKey.toLowerCase().replace(/^0x/, ""))) sibling = p; } catch { /* disposed: did not light */ }
    }
    const refused = lines.filter((w) => w.toLowerCase().includes("refused"));
    if (shore && write) {
      const rested = await readVeilRest(shore.rest, meshHexToBytes(joined.atom.seed), joined.personaGroupId);
      if (rested.state === "opens" && !Buffer.from(rested.archive).equals(Buffer.from(stand.archive))) write(rested.archive, joined.personaGroupId);
    }
    return { sibling, providers, lines, refused, posted, dispose: () => Promise.all(providers.map((p) => p.dispose().catch(() => {}))) };
  } finally { spy.mockRestore(); for (const q of quiet) q.mockRestore(); }
}

/** A stand that forgets the card it holds and mints another: the one road left to a card whose secret no kept Archive holds. */
const forgetsItsCard = () => vi.spyOn(KeyhiveProvider.prototype as unknown as { heldCard: () => Promise<null> }, "heldCard").mockResolvedValue(null);

/**
 * Walk a face stale the way the live face walked: no writer stands, so every light restores the founding Archive and retires
 * more of the prekeys it holds. Cards mint by the batch on keyhive's own surface, and a face one stubborn prekey keeps standing
 * gives way to a fresh one (`lararium-keyhive/tests/retired-prekeys.ts`). Each light that stands seals one line into the daemon bag; the last such seal rests under a Document whose
 * Archive nobody kept. Answers the refusal and that ciphertext.
 */
async function walkStale() {
  for (let face = 0; face < FACES; face++) {
  const f = await twoFaces();
  let lateSeal: Uint8Array | null = null;
  let keptSeal: Uint8Array | null = null;
  // A PEER seals to the card the face minted at its first light, a stand whose Archive nobody kept.
  let peerShare: { readonly docId: string; readonly seal: Uint8Array; readonly events: Uint8Array[] } | null = null;
  const forgets = forgetsItsCard();
  try { for (let i = 0; i < STANDS; i++) {
    const s = await standOnce(f.a, f.sibling(f.founded), f.siblingKey, undefined, true);
    try {
      if (s.refused.length > 0) { expect(s.sibling, `stand ${i}`).toBeNull(); return { f, refusal: s.refused, posted: s.posted, lateSeal: lateSeal!, keptSeal: keptSeal!, peerShare: peerShare! }; }
      lateSeal = await s.sibling!.encryptContent(LATE_BAG, text(`late at stand ${i}`));
      keptSeal = await s.sibling!.encryptContent(DAEMON_BAG_ID, text(`kept at stand ${i}`));
      const card = await s.sibling!.contactCard();
      if (peerShare === null) {
        const peer = new KeyhiveProvider();
        await peer.init({ seed: new Uint8Array(32).fill(0x6e), eventStore: new InMemoryEventStore() });
        try {
          const { id } = await peer.receiveContactCard(card);
          const { docId } = await peer.registerBag(PEER_BAG);
          await peer.delegate({ audience: id, bagUrl: PEER_BAG, access: "read" });
          const seal = await peer.encryptContent(PEER_BAG, text("sealed by a peer"));
          peerShare = { docId, seal, events: await peer.eventsForPeer(id) };
        } finally { await peer.dispose(); }
      }
      const kh = (s.sibling as unknown as { requireKh: () => { contactCard: () => Promise<unknown> } }).requireKh();
      for (let retired = 0; retired < CARDS; retired++) await kh.contactCard();
      await s.sibling!.settleEvents();
    } finally { await s.dispose(); }
  }
  }
  throw new Error("the face never walked stale within the bound");
}

test("R1-R3, R6: a stale face recards under its own identity; its own seals and content after read, a peer's seal to a lost prekey reads unreadable by name, and no key reaches a log", async () => {
  const { f, refusal, posted, lateSeal, keptSeal, peerShare } = await walkStale();
  expect(peerShare).toBeTruthy();
  // THE VESSEL HEARS THE REFUSAL (it adopted this manifest face lit before the island opened): the island answers under op
  // `composed`, by the face's atom key, and its reason reads stale to the recard's guard.
  const told = posted.filter((m) => m["type"] === "daemon:face-settled");
  expect(told).toHaveLength(1);
  expect(told[0]).toMatchObject({ atomKey: f.siblingKey, op: "composed", ok: false });
  expect(STALE_LIGHT.test(String(told[0]!["reason"])), "the island's reason reads stale at the custody door").toBe(true);
  // THE STALE FACE REFUSES BY NAME, and the refusal names the command that recards it.
  expect(refusal.join(" ")).toContain("holds no prekey secret");
  expect(refusal.join(" ")).toContain(`lares vault recard face=${HANDLE}`);

  const records = new Map<string, Uint8Array>();
  const write = (bytes: Uint8Array, face: string) => { records.set(face, Uint8Array.from(bytes)); };
  // R1 — THE RECARD: the same stale Archive, asked to recard, lights.
  const recard = await standOnce(f.a, f.sibling(f.founded, true), f.siblingKey, write);
  let after: Uint8Array;
  try {
    expect(recard.refused).toEqual([]);
    expect(recard.sibling, "the stale face lit under its recard").not.toBeNull();
    expect((await recard.sibling!.whoami()).toLowerCase().endsWith(f.siblingKey.toLowerCase().replace(/^0x/, "")), "the same atom key").toBe(true);
    expect(records.has(f.siblingGroup), "the Archive rested after the card").toBe(true);
    const line = recard.lines.find((l) => l.includes(`face h${HANDLE} recarded`));
    expect(line, "the recard says what it did").toBeTruthy();
    // R3 — the bag whose Document it lost is named, and its old seal reads unreadable by name, never a crash.
    expect(line).toContain("ContentKeyNotHeld");
    // THE FACE'S OWN SEALS across the stale walk: each reads again, or refuses by name where its seal rolled the Document's
    // key in a stand whose Archive nobody kept (`archive-trails-the-act.probe.test.ts`). Which one, chance decides.
    for (const [bag, seal, words] of [[DAEMON_BAG_ID, keptSeal, /^kept at stand \d+$/], [LATE_BAG, lateSeal, /^late at stand \d+$/]] as const) {
      const read = await recard.sibling!.decryptContent(bag, seal).then((b) => new TextDecoder().decode(b), (e: unknown) => e);
      if (typeof read === "string") expect(read).toMatch(words);
      else expect(["ContentKeyNotHeld", "SealedUnderLostDocument"]).toContain((read as Error).name);
    }
    // WHAT IT LOSES: the peer's seal to the unkept card's prekey reads unreadable by name, never a crash.
    await recard.sibling!.ingestPeerEvents(peerShare.events);
    recard.sibling!.adoptBag(PEER_BAG, peerShare.docId);
    const unreadable = await recard.sibling!.decryptContent(PEER_BAG, peerShare.seal).then(() => null, (e: unknown) => e);
    expect(unreadable).toBeInstanceOf(ContentKeyNotHeld);
    expect((unreadable as ContentKeyNotHeld).bag).toBe(PEER_BAG);
    expect((unreadable as Error).message).toContain("lares bag share");
    // R2 — content written after the recard.
    after = await recard.sibling!.encryptContent(DAEMON_BAG_ID, text("written after the recard"));
    const settled = await recard.sibling!.exportArchive();   // a seal may roll the key, so the Archive that keeps it leaves after it
    // R6 — NO KEY REACHES A LOG: not the atom seed, not the address secret, not the Archive's bytes, and no hex run longer than
    // a public key.
    const all = recard.lines.join("\n");
    expect(all).not.toContain(f.siblingSeed);
    if (f.faceAddressSecret) expect(all).not.toContain(f.faceAddressSecret);
    expect(all).not.toContain(Buffer.from(records.get(f.siblingGroup)!).toString("hex").slice(0, 64));
    expect(all).not.toContain(Buffer.from(records.get(f.siblingGroup)!).toString("base64").slice(0, 64));
    expect(all).not.toMatch(/[0-9a-f]{65,}/i);
    records.set(f.siblingGroup, settled);
  } finally { await recard.dispose(); }

  // R1 — THE NEXT ORDINARY LIGHT, from the record the recard rested, opens; R2 — and the content written after reads.
  const next = await standOnce(f.a, f.sibling(records.get(f.siblingGroup)!), f.siblingKey, write);
  try {
    expect(next.refused).toEqual([]);
    expect(next.sibling).not.toBeNull();
    expect(new TextDecoder().decode(await next.sibling!.decryptContent(DAEMON_BAG_ID, after!))).toBe("written after the recard");
  } finally { await next.dispose(); }
});

test("R4: a healthy face's recard reminted nothing: it lit as it would and says so", async () => {
  const f = await twoFaces();
  const records = new Map<string, Uint8Array>();
  const write = (bytes: Uint8Array, face: string) => { records.set(face, Uint8Array.from(bytes)); };
  const first = await standOnce(f.a, f.sibling(f.founded), f.siblingKey, write);
  let sealed: Uint8Array;
  try { sealed = await first.sibling!.encryptContent(DAEMON_BAG_ID, text("held")); records.set(f.siblingGroup, await first.sibling!.exportArchive()); } finally { await first.dispose(); }
  const again = await standOnce(f.a, f.sibling(records.get(f.siblingGroup)!, true), f.siblingKey, write);
  try {
    expect(again.refused).toEqual([]);
    expect(again.lines.some((l) => l.includes(`face h${HANDLE} recard: its stand held a live prekey secret`))).toBe(true);
    expect(again.lines.some((l) => l.includes("recarded"))).toBe(false);
    expect(new TextDecoder().decode(await again.sibling!.decryptContent(DAEMON_BAG_ID, sealed!))).toBe("held");
  } finally { await again.dispose(); }
});

test("R5: a recard whose Archive could not rest refuses before its card mints, by name, naming the command", async () => {
  const f = await twoFaces();
  const card = vi.spyOn(KeyhiveProvider.prototype, "contactCard");
  // No rest stands: the island rests no Archive for this face.
  const s = await standOnce(f.a, f.sibling(f.founded, true), f.siblingKey, undefined, false);
  try {
    expect(s.sibling).toBeNull();
    const refusal = s.refused.join(" ");
    expect(refusal).toContain("FaceRecardRefused");
    expect(refusal).toContain("archive-unrouted");
    expect(refusal).toContain(`lares vault recard face=${HANDLE}`);
    // The mounted face mints its own card at its floor; the sibling's stand never stood, so no sibling card minted.
    const siblingCards = await Promise.all(card.mock.contexts.map(async (p) => {
      try { return (await (p as KeyhiveProvider).whoami()).toLowerCase().endsWith(f.siblingKey.toLowerCase().replace(/^0x/, "")); } catch { return false; }
    }));
    expect(siblingCards.filter(Boolean)).toEqual([]);
  } finally { await s.dispose(); }
});
