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
 *   KR4 A CANON TAKE UNDER A WORN FACE rides that password act: the host asks once, takes, and the keeper admits the taken floor; a
 *       declined ask and a wrong password take nothing; a go-back asks only where the floor it returns to stands unadmitted; a take
 *       whose admission refuses gets undone. CONTROL: with no face worn the take asks nothing and admits nothing.
 *   KR5 `pulama admit floor` rides the same password act: its window names the whole manifest, and the keeper reads that manifest off
 *       this browser's own store before it admits; no manifest there, no admission. `pulama admit` admits only a build the keeper
 *       verified, and the page's own hand door admits neither.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import { afterEach, describe, expect, test } from "vitest";
import { floorManifestBytes } from "@lararium/mesh/floor-manifest";
import { FLOOR_MANIFEST_FORMAT } from "@lararium/mesh/wire-names";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { dialBrowserKeeper, keeperSeatOf, readCasBlobFromOpfs, writeBlobsToCasOpfs, type HandPass, type KeeperRoute, lockBrowserCustody, sealBrowserKeystore, unlockBrowserCustody, type BrowserKeeperClient } from "@lararium/browser";
import { standCeremonyDoor, type DoorToPage } from "../src/workers/ceremony-door.js";
import { boundFace, fakeVessel, hostOver, until } from "./vessel-host.rig.js";
import type { CeremonyAnswer, CeremonyAsk, VesselToCeremony } from "../src/ceremony-protocol.js";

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
  });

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
  });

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
  });
});

describe("a canon take at the glass", () => {
  const OLD = "a".repeat(64), NEW = "b".repeat(64);
  const heldBy = (idbName: string): readonly string[] => (keeperSeatOf(idbName)?.mirror().floors ?? []).map((f) => f.manifest);

  /** A host over a vessel that stands on OLD with NEW waiting, its keeper the page's own worker; `mounted` names the floor its page mounts. */
  async function scene(worn: boolean, mounted: string = OLD) {
    const idbName = await sealedStore();
    const face = worn ? await boundFace(idbName, PASSPHRASE) : undefined;
    lockBrowserCustody(idbName);
    const worker = new Worker(new URL("../src/workers/keeper.worker.ts", import.meta.url), { type: "module" });
    workers.push(worker);
    const { port1, port2 } = new MessageChannel();
    worker.postMessage({ t: "vessel", mounted }, [port2]);
    const canon = { floor: OLD, engine: null, waiting: NEW as string | null, peer: NEW, left: null as string | null, taken: null as string | null };
    const did: string[] = [];
    let onTake = async (): Promise<void> => undefined;
    const open = async (o: { idbName: string; face?: string | null }) => ({
      ...(await fakeVessel()(o)),
      canonStanding: async () => ({ ...canon }),
      takeCanon: async () => { did.push("take"); Object.assign(canon, { waiting: null, left: OLD, taken: NEW }); await onTake(); return { ok: true, floor: NEW, left: OLD, moved: true, takes: "the next boot mounts it" }; },
      leaveCanon: async () => { did.push("back"); Object.assign(canon, { waiting: NEW, left: null, taken: null }); return { ok: true, floor: OLD, leaves: NEW, takes: "the next boot mounts it" }; },
    });
    const say: { route: string } = { route: PASSPHRASE };
    const tab = hostOver(idbName, open, { keeper: Promise.resolve(port1) })({ ...(face ? { face } : {}), route: null });
    // THE CEREMONY answers each ask with the words `say` holds when it rises; an empty word declines.
    let answered = 0;
    const answering = setInterval(() => {
      for (const ask of tab.asks().slice(answered)) {
        answered++;
        const channel = new MessageChannel();
        channel.port2.onmessage = (e: MessageEvent) => {
          const m = e.data as { t: string; askId: string };
          if (m.t !== "ask") return;
          const bytes = new TextEncoder().encode(say.route).buffer as ArrayBuffer;
          if (say.route === "") channel.port2.postMessage({ t: "answer", askId: m.askId, answer: null }); else channel.port2.postMessage({ t: "answer", askId: m.askId, answer: { kind: "passphrase", bytes } }, [bytes]);
        };
        tab.send({ t: "ceremony:port", askId: ask.askId, port: channel.port1 });
      }
    }, 10);
    stops.push(() => clearInterval(answering));
    await until("the tab's vessel", () => tab.admitted());
    const hands = () => tab.asks().filter((a) => a.kind === "hand");
    const verb = (...argv: string[]) => tab.call({ t: "verb", argv, readFace: "" });
    const hand = (name: string, args: Record<string, unknown>) => new Promise<unknown>((resolve) => { const c = new MessageChannel(); c.port1.onmessage = (e) => resolve(e.data); worker.postMessage({ t: "hand", verb: name, args }, [c.port2]); });
    /** Admit `floor` at a Nexus by a passphrase of its own, apart from the tab's asks. */
    const pin = async (floor: string, nexus: string): Promise<void> => {
      let door!: ReturnType<typeof standCeremonyDoor>;
      door = standCeremonyDoor(ceremony(() => door, passphrase(PASSPHRASE)).post, () => keeperSeatOf(idbName));
      const keeper = keeperSeatOf(idbName)!;
      const { pass } = await keeper.act<HandPass>("hand.prove", [await door.ask({ kind: "hand", act: "floor accept", face: null })]);
      await keeper.act("floor.admit", [pass, nexus, floor]);
    };
    return { idbName, did, say, hands, verb, hand, pin, canon, onTake: (f: () => Promise<void>) => { onTake = f; } };
  }
  const stops: Array<() => void> = [];
  afterEach(() => { for (const stop of stops.splice(0)) stop(); });

  test("KR4 RED a faced take asks the password once and admits the taken floor; declined or wrong, it takes nothing; the way back asks only where its floor stands unadmitted", async () => {
    const s = await scene(true);
    s.say.route = "";
    expect(JSON.stringify(await s.verb("canon", "take"))).toContain("hand-declined");
    s.say.route = "not the passphrase";
    expect(JSON.stringify(await s.verb("canon", "take"))).toContain("no-slot-opens");
    expect(s.did, "a refused proof takes nothing").toEqual([]);
    expect(heldBy(s.idbName)).not.toContain(NEW);
    s.say.route = PASSPHRASE;
    expect(await s.verb("canon", "take")).toMatchObject({ value: { ok: true, floor: NEW, admitted: { reading: "admitted", nexus: null, floor: NEW } } });
    expect([s.did, s.hands().length, heldBy(s.idbName)]).toEqual([["take"], 3, [NEW]]);
    // THE WAY BACK: the take's pin replaced OLD's, so the go-back asks and admits OLD.
    expect(await s.verb("canon", "back")).toMatchObject({ value: { ok: true, floor: OLD, admitted: { floor: OLD } } });
    expect([s.hands().length, heldBy(s.idbName)]).toEqual([4, [OLD]]);
    // OLD admitted at a Nexus as well: a take asks, and the go-back then asks nothing.
    await s.pin(OLD, `nexus-${"1".repeat(64)}`);
    await s.verb("canon", "take");
    expect(s.hands()).toHaveLength(5);
    expect(await s.verb("canon", "back")).toMatchObject({ value: { ok: true, floor: OLD } });
    expect(s.hands(), "an admitted floor asks nothing").toHaveLength(5);
  });

  test("KR4b RED a take whose admission refuses gets undone — CONTROL: with no face worn a take asks nothing and admits nothing", async () => {
    const s = await scene(true);
    s.onTake(async () => { await s.hand("lock", {}); });
    expect(JSON.stringify(await s.verb("canon", "take"))).toContain("pulama-locked");
    expect([s.did, s.canon.taken]).toEqual([["take", "back"], null]);
    const bare = await scene(false);
    expect(await bare.verb("canon", "take")).toMatchObject({ value: { ok: true, floor: NEW } });
    expect([bare.did, bare.hands(), heldBy(bare.idbName)]).toEqual([["take"], [], []]);
  });

  test("KR5 RED `pulama admit floor` asks the passphrase, and the keeper reads the floor's manifest off this browser's own store; `pulama admit` with no verified build admits nothing", async () => {
    const bytes = floorManifestBytes({ format: FLOOR_MANIFEST_FORMAT, engine: "an engine", plugins: "1".repeat(64), records: { lararium: "2".repeat(64) } });
    const floor = sha256HexBytesSync(bytes);
    const lacking = await scene(true, "3".repeat(64));
    expect(JSON.stringify(await lacking.verb("pulama", "admit", "floor")), "no manifest rests here").toContain("pulama-floor-unverified");
    expect(heldBy(lacking.idbName)).toEqual([]);
    const s = await scene(true, floor);
    expect(await writeBlobsToCasOpfs({ floor: { sha256: floor, blob: bytes } })).toBe(1);
    expect(await readCasBlobFromOpfs(floor), "CONTROL: the store holds it").toEqual(bytes);
    s.say.route = "";
    expect(JSON.stringify(await s.verb("pulama", "admit", "floor"))).toContain("hand-declined");
    s.say.route = "not the passphrase";
    expect(JSON.stringify(await s.verb("pulama", "admit", "floor"))).toContain("no-slot-opens");
    expect(heldBy(s.idbName), "a refused proof admits nothing").toEqual([]);
    s.say.route = PASSPHRASE;
    expect(await s.verb("pulama", "admit", "floor")).toMatchObject({ value: { reading: "admitted", nexus: null, floor } });
    expect(heldBy(s.idbName)).toEqual([floor]);
    expect(s.hands().map((a) => a.act), "each window names the whole floor").toEqual(Array(3).fill(`pulama admit floor ${floor}`));
    expect(JSON.stringify(await s.verb("pulama", "admit")), "a dev-served page verifies no build").toContain("pulama-image-unverified");
    // THE PAGE'S OWN HAND DOOR admits neither.
    expect(await s.hand("admit", { floor })).toMatchObject({ ok: false, reading: "needs-the-human" });
  });
});
