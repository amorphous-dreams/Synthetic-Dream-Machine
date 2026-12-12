/**
 * vessel-host-keeper-route — KW4 AGAINST THE REAL CODEC (keeper.stands.apart K3r): the page's own keeper worker
 * (`src/workers/keeper.worker.ts`, which decodes with `readCeremonyRoute`) reads a ceremony's answer, and the vessel's ceremony door
 * (`standCeremonyDoor` with the keeper seated) holds the route's ticket alone.
 *
 *   KR1 a ceremony answers the ask on its brokered port with the real wire (`{t:"answer", askId, answer:{kind:"passphrase",
 *       bytes}}`, the bytes on a transferred ArrayBuffer): the door answers a ticket naming the route's kind and this store, no
 *       byte of the passphrase rides it, the ceremony hears `settled`, the transferred buffer arrives detached on the ceremony's
 *       side, and the ticket's unlock opens the sealed place at the keeper.
 *   KR2 a declined answer (`answer: null`) answers null; an empty passphrase refuses `ceremony-answer-empty` by its own name across
 *       the keeper; a passkey answer to an ask that offered none refuses `ceremony-route-refused`. CONTROL: with no keeper seated
 *       the same door decodes on this thread and answers the credential itself.
 *   KR3 THE GLASS'S HAND (glass-hands): a `hand` ask through the same door, the real wire and the page's own keeper: the keeper checks
 *       the digest the door painted against the ask's words, proves the person's password against the slot trees, and answers ONE
 *       pass for that act (no route byte on it); the pass spends once; a wrong password mints no pass (`no-slot-opens`), and a
 *       declined ask answers null before any proof.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import { afterEach, describe, expect, test } from "vitest";
import { dialBrowserKeeper, keeperSeatOf, type HandPass, type KeeperRoute, lockBrowserCustody, sealBrowserKeystore, unlockBrowserCustody, type BrowserKeeperClient } from "@lararium/browser";
import { standCeremonyDoor, type DoorToPage } from "../src/workers/ceremony-door.js";
import type { CeremonyAnswer, CeremonyAsk, VesselToCeremony } from "../src/ceremony-protocol.js";

const SLOW = 180_000;
const PASSPHRASE = "the keeper reads the real wire";
const workers: Worker[] = [];
const clients: BrowserKeeperClient[] = [];
afterEach(() => { for (const c of clients.splice(0)) c.dispose(); for (const w of workers.splice(0)) w.terminate(); });

/** The page's own keeper worker and one vessel's act door to it. */
function keeperFor(idbName: string): BrowserKeeperClient {
  const worker = new Worker(new URL("../src/workers/keeper.worker.ts", import.meta.url), { type: "module" });
  workers.push(worker);
  const { port1, port2 } = new MessageChannel();
  worker.postMessage({ t: "vessel", image: "c".repeat(64) }, [port2]);
  const client = dialBrowserKeeper({ idbName, port: port1 });
  clients.push(client);
  return client;
}

/** A ceremony that answers each ask with `answer()` on a fresh channel, as the page brokers it; it records what it heard. */
function ceremony(door: () => ReturnType<typeof standCeremonyDoor>, answer: () => { answer: CeremonyAnswer; transfer: Transferable[] }) {
  const heard: VesselToCeremony[] = [];
  const sent: ArrayBuffer[] = [];
  const post = (msg: DoorToPage): void => {
    if (msg.t !== "ask") return;
    const { port1, port2 } = new MessageChannel();
    port2.onmessage = (e: MessageEvent) => {
      const m = e.data as VesselToCeremony;
      heard.push(m);
      if (m.t !== "ask") return;
      const { answer: a, transfer } = answer();
      for (const t of transfer) if (t instanceof ArrayBuffer) sent.push(t);
      port2.postMessage({ t: "answer", askId: (m as CeremonyAsk).askId, answer: a }, transfer);
    };
    queueMicrotask(() => door().port(msg.askId, port1));
  };
  return { post, heard, sent };
}

const passphrase = (said: string) => () => { const bytes = new TextEncoder().encode(said).buffer as ArrayBuffer; return { answer: { kind: "passphrase" as const, bytes }, transfer: [bytes] }; };
const refusal = (p: Promise<unknown>): Promise<string> => p.then(() => "landed", (e: unknown) => (e as { refusal?: string; reading?: string }).refusal ?? (e as { reading?: string }).reading ?? String(e));

async function sealedStore(): Promise<string> {
  const idbName = `keeper-route-${crypto.randomUUID()}`;
  await sealBrowserKeystore(idbName, { kind: "passphrase", passphrase: PASSPHRASE });
  lockBrowserCustody(idbName);
  return idbName;
}

describe("the keeper reads a ceremony's answer with the page's own codec", () => {
  test("KR1 the real wire crosses to the keeper, and the vessel holds the ticket alone", async () => {
    const idbName = await sealedStore();
    keeperFor(idbName);
    let door!: ReturnType<typeof standCeremonyDoor>;
    const c = ceremony(() => door, passphrase(PASSPHRASE));
    door = standCeremonyDoor(c.post, () => keeperSeatOf(idbName));
    const ticket = await door.ask({ kind: "unlock", act: "boot", face: null });
    expect(ticket).toMatchObject({ kind: "passphrase", store: idbName });
    expect(JSON.stringify(ticket), "no byte of the passphrase rides the ticket").not.toContain(PASSPHRASE);
    expect(c.heard.map((m) => m.t), "the ceremony heard the ask, then settled").toEqual(["ask", "settled"]);
    expect(c.sent[0]!.byteLength, "the answer's buffer crossed by transfer").toBe(0);
    expect(await unlockBrowserCustody(idbName, [ticket as never])).toMatchObject({ reading: "opens" });
  }, SLOW);

  test("KR2 declined answers null, and a malformed answer refuses by name across the keeper — CONTROL: unseated, the door decodes here", async () => {
    const idbName = await sealedStore();
    keeperFor(idbName);
    let door!: ReturnType<typeof standCeremonyDoor>;
    let next: () => { answer: CeremonyAnswer; transfer: Transferable[] } = () => ({ answer: null, transfer: [] });
    const c = ceremony(() => door, () => next());
    door = standCeremonyDoor(c.post, () => keeperSeatOf(idbName));
    expect(await door.ask({ kind: "unlock", act: "boot", face: null }), "declined").toBeNull();
    next = passphrase("");
    expect(await refusal(door.ask({ kind: "unlock", act: "boot", face: null }))).toBe("ceremony-answer-empty");
    next = () => { const id = new Uint8Array(16).fill(1).buffer as ArrayBuffer, out = new Uint8Array(32).fill(2).buffer as ArrayBuffer; return { answer: { kind: "passkey", credentialId: id, prfOutput: out }, transfer: [id, out] }; };
    expect(await refusal(door.ask({ kind: "unlock", act: "boot", face: null })), "a passkey the ask never offered").toBe("ceremony-route-refused");

    for (const client of clients.splice(0)) client.dispose();
    next = passphrase(PASSPHRASE);
    const unseated = standCeremonyDoor(ceremony(() => unseated, () => next()).post, () => keeperSeatOf(idbName));
    expect(await unseated.ask({ kind: "unlock", act: "boot", face: null }), "CONTROL: the credential itself").toEqual({ kind: "passphrase", passphrase: PASSPHRASE });
  }, SLOW);

  test("KR3 a hand ask's password proves at the page's own keeper and answers one pass for its act; a wrong password mints none", async () => {
    const idbName = await sealedStore();
    const keeper = keeperFor(idbName);
    let door!: ReturnType<typeof standCeremonyDoor>;
    let next: () => { answer: CeremonyAnswer; transfer: Transferable[] } = passphrase(PASSPHRASE);
    const c = ceremony(() => door, () => next());
    door = standCeremonyDoor(c.post, () => keeperSeatOf(idbName));
    const ticket = await door.ask({ kind: "hand", act: "floor accept", face: null }) as KeeperRoute;
    expect(ticket).toMatchObject({ kind: "passphrase", store: idbName });
    const pass = await keeper.act<HandPass>("hand.prove", [ticket]);
    expect(pass).toMatchObject({ act: "floor accept" });
    expect(JSON.stringify(pass), "no byte of the passphrase rides the pass").not.toContain(PASSPHRASE);
    expect(await keeper.act("hand.spend", [pass.pass, "floor accept"])).toMatchObject({ spent: true });
    expect(await refusal(keeper.act("hand.spend", [pass.pass, "floor accept"])), "a pass spends once").toBe("hand-pass-unknown");
    next = passphrase("not the passphrase");
    expect(await refusal(keeper.act("hand.prove", [await door.ask({ kind: "hand", act: "floor accept", face: null })])), "a wrong password").toBe("no-slot-opens");
    next = () => ({ answer: null, transfer: [] });
    expect(await door.ask({ kind: "hand", act: "floor accept", face: null }), "declined: nothing to prove").toBeNull();
  }, SLOW);
});
