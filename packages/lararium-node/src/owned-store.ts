/**
 * owned-store — the one claim on a vessel's store, and the one opener outside the standing vessel.
 *
 * ONE STORE, ONE HOLDER, AT EVERY INSTANT. A standing vessel holds its store: the Repo its peers sync. A
 * command that wants the store while a vessel stands routes its verb through that vessel (`store-door`); with
 * no vessel standing, the command opens the store HERE, for the moment of its act, and no second opener may
 * stand beside it. A second Repo beside a holder writes bytes the holder's replica never sees and races the
 * holder's own saves.
 *
 * THE RENDEZVOUS NAME IS THE CLAIM. A vessel answers its operator's commands at one socket derived from its
 * store (`rendezvousPath`). Every holder binds that same name — the vessel BEFORE it opens its Repo, and holds it
 * as its verb socket for its whole life; the direct holder for its act's moment — so the claim and the door share
 * one address: whoever binds it holds the store. A second claimant finds the name answering and refuses by name;
 * a command routing toward the store reaches whichever holder stands and hears which holder it met. No lockfile
 * and no pid file stand beside the name — a lock that outlives its holder repeats the fault of a pointer that
 * outlives its document, while a socket nobody answers reads as a corpse.
 *
 * THE BIND IS EXCLUSIVE, AND NOTHING UNLINKS A NAME THAT ANSWERS.
 *   · A holder listens on a private staging name, then hard-links that socket onto the rendezvous name. `link`
 *     refuses a name that stands, so two claimants never both take it, and the kernel's own unlink of a closed
 *     listener's path lands on the staging name, never on the rendezvous name another holder may since hold.
 *   · A name that stands and answers refuses the claim. A name that stands and answers nobody is a corpse, and
 *     exactly one claimant reaps it: the reaper claims a grave named by the corpse's inode as a listening socket of
 *     its own, and only the grave's holder unlinks the rendezvous name. A claimant that finds the grave answering
 *     waits on its connection's close (the reaper's release or death), so two claimants reaping one corpse never
 *     both bind and no clock decides that a reaper died.
 *   · A release unlinks the rendezvous name only while that name still carries this holder's own inode.
 *
 * CRASH-ATOMIC WRITES. The holder's Repo persists through `DurableNodeFSStorageAdapter`, the adapter the
 * vessel itself writes through: a save that dies mid-chunk leaves the whole old chunk or the whole new one, and
 * a temp a dead writer strands beside them never reads back as a chunk.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/membership-doctrine#/the-invite
 */

import { createConnection, type Socket } from "node:net";
import { openRepo, shareWithEveryPeer, type Repo } from "@lararium/mesh/automerge-repo";
import { rendezvousPath } from "@lararium/mesh/rendezvous-path";
import { SealedDocumentStore } from "@lararium/mesh/sealed-doc-store";
import { bindSecretHomeRest, vesselHeldHomes } from "@lararium/mesh/secret-home";
import { wireIdentityOf } from "@lararium/mesh/wire-identity-door";

import { nodeFateStorage } from "./vessel-fate-storage.js";
import { claimName, anchoredName, NameHeld, answers, letGo, type ClaimedName, type ReapWord } from "./socket-claim.js";
import { mintVesselLife } from "./vessel-life.js";

export { readVesselLife, vesselLifePath, isVesselLife } from "./vessel-life.js";

/**
 * A claim on a store that another holder answers for. The claim opened nothing and wrote nothing.
 * Rides the house's one socket-claim primitive (M6) — see `socket-claim.ts` for the doctrine.
 */
export class StoreHeld extends NameHeld {}

/**
 * The state-side presence claim answers: another holder stands on this same state — a vessel in another container or
 * namespace, whose rendezvous socket this caller cannot see. The presence claim itself answers who holds, so an
 * awaiting claimant waits out a direct act there by the same event it reads at the rendezvous, and refuses a vessel.
 */
export class StoreHeldElsewhere extends StoreHeld {}

/** The state-side presence claim's name, inside the storage directory itself. */
export const HOLDER_CLAIM_NAME = ".holder";

/** Who holds a store: a standing vessel for its life, or a direct lares command for one act. */
export type StoreHolder = "vessel" | "direct";

export interface ClaimOptions {
  /** Who claims. A vessel answers callers that it holds the store; a direct command, that it holds one act. */
  readonly holder?: StoreHolder;
  /**
   * Wait out a DIRECT holder's act rather than refusing: the claim stands open on that holder's name and claims
   * again the moment the act ends. A standing vessel still refuses the claim. A booting vessel waits this way.
   */
  readonly awaitDirect?: boolean;
  /** Hears each wait on a direct holder, by its answer. */
  readonly onAwait?: (heldBy: string) => void;
  /** Override {@link PARK_LIMIT} — a test proving eviction without parking hundreds of real sockets. */
  readonly parkLimit?: number;
  /**
   * Hears each reading this claim takes of another claimant's grave over a dead holder's name: it waits, the
   * grave cleared, or it took a dead reaper's grave over. A holder that boots says these, so a person reading the
   * boot learns that a reaper died mid-reap here.
   */
  readonly onReap?: (word: ReapWord) => void;
  /**
   * Hears each caller a vessel's claim PARKS, by the verb its line names (`"?"` for a line that names none), at
   * the moment the park has read that line. A caller that only asks who holds never parks and gets no word.
   */
  readonly onPark?: (verb: string) => void;
}

/** The claim's shape apart from `holder`/`life`, which {@link StoreClaim} discriminates on `holder`. */
interface StoreClaimShape {
  readonly socketPath: string;
  /**
   * Answer every caller that reaches the name from here on (the vessel's verb channel takes its claim over). A
   * vessel's claim holds each caller that arrived before, and hands it over here with its invocation unread — a
   * parked caller's own socket `close` is the only abandonment this vessel trusts, never a wall-clock deadline;
   * a caller still connected at hand-over time is replayed unconditionally, however long the wait ran.
   */
  readonly serve: (onConnection: (sock: Socket) => void) => void;
  /** Answer every caller from here on with a refusal naming `why` (a vessel that stops serving verbs). */
  readonly refuse: (why: string) => void;
  /** Free the name for the next holder: unlink it while it still names this holder, then close. */
  readonly release: () => Promise<void>;
}

/**
 * A held claim on a store's rendezvous name. A `"vessel"` holder's claim BEGINS A VESSEL LIFE: `life` names it, the fresh
 * id this claim minted (`vessel-life.ts`), which every fence on a life reads from the claim itself (a `held=true` pin,
 * the session contract's `ownerEpoch`, the pūlama hello), never re-read off disk. A `"direct"`
 * one-shot act begins no life, so it carries no `life` at all.
 */
export type StoreClaim =
  | (StoreClaimShape & { readonly holder: "vessel"; readonly life: string })
  | (StoreClaimShape & { readonly holder: "direct"; readonly life?: undefined });

const uid = (): number => process.getuid?.() ?? 0;

/**
 * How many callers a booting vessel's park may hold at once (M8′) — a COUNT bound, never an age
 * bound (no deadline rides the wire this park could read). Named rather than inferred, overridable
 * for a test that wants to prove eviction without parking hundreds of real sockets.
 */
export const PARK_LIMIT = 64;

/** Ask the holder at `path` who it holds as; null when nothing answers or the answer names no holder. */
function heldAs(path: string): Promise<{ holder: StoreHolder | null; message: string } | null> {
  return new Promise((resolve) => {
    const sock = createConnection(path);
    let buf = "";
    sock.setEncoding("utf8");
    sock.once("connect", () => sock.write(JSON.stringify({ holder: "?" }) + "\n"));
    sock.on("data", (c: string) => {
      buf += c;
      const nl = buf.indexOf("\n");
      if (nl === -1) return;
      sock.destroy();
      try {
        const line = JSON.parse(buf.slice(0, nl)) as { holder?: unknown; errorMessage?: unknown };
        const holder = line.holder === "direct" || line.holder === "vessel" ? line.holder : null;
        resolve({ holder, message: typeof line.errorMessage === "string" ? line.errorMessage : "" });
      } catch { resolve({ holder: null, message: "" }); }
    });
    sock.once("error", () => resolve(null));
    sock.once("close", () => resolve(null));
  });
}

/**
 * Claim the store at `storageDir`: bind its rendezvous name, or refuse by name when a holder answers there. A
 * socket file nobody answers at reads as a corpse, and exactly one racing claimant replaces it.
 */
export function claimStore(storageDir: string, opts: ClaimOptions & { readonly holder: "vessel" }): Promise<StoreClaim & { readonly holder: "vessel"; readonly life: string }>;
export function claimStore(storageDir: string, opts?: ClaimOptions): Promise<StoreClaim>;
export async function claimStore(storageDir: string, opts: ClaimOptions = {}): Promise<StoreClaim> {
  const holder = opts.holder ?? "direct";
  const refuse = (): StoreHeld => new StoreHeld(
    `the store at ${storageDir} already has a holder answering at ${rendezvousPath({ root: storageDir, uid: uid() })} — a standing vessel, or another lares command mid-act; nothing opened`,
  );
  // NO CLOCK DECIDES ABSENCE. Every wait below ends on an event the kernel raises: a holder's connection closing (its
  // release or its death), or a connect refused at a name its dead holder left.
  for (;;) {
    try {
      const claim = await bindClaim(storageDir, holder, refuse, opts.parkLimit ?? PARK_LIMIT, opts);
      // A VESSEL LIFE BEGINS HERE, AND ONLY FOR A VESSEL: its claim mints the life's id, inside the claim it already
      // holds. A "direct" one-shot CLI act claims this same name for one command and releases it moments later, and
      // begins no life, so a `held=true` pin outlives every unrelated `lares` invocation.
      if (holder === "vessel") {
        // A MINT THAT THROWS BEGINS NO LIFE: the claim it bound releases before the fault rises, so the next claim stands.
        let life: string;
        try { life = mintVesselLife(storageDir); }
        catch (error) { await claim.release().catch(() => { /* the mint's fault names the cause */ }); throw error; }
        return { ...claim, holder: "vessel", life };
      }
      return { ...claim, holder: "direct" };
    }
    catch (err) {
      if (!(err instanceof StoreHeld) || !opts.awaitDirect) throw err;
      const socketPath = rendezvousPath({ root: storageDir, uid: uid() });
      const met = await heldAs(socketPath);
      if (met === null) {
        // Nothing answers at the rendezvous: the holder let go this instant, or it holds the state from a namespace this
        // caller cannot see, and the presence claim answers who it holds as.
        if (err instanceof StoreHeldElsewhere) await awaitElsewhere(storageDir, err, opts);
        continue;
      }
      if (met.holder !== "direct") throw err;
      opts.onAwait?.(met.message);
      await letGo(socketPath);
    }
  }
}

/**
 * Wait out a direct act holding the state from another namespace, by its presence claim's own answer: a direct holder
 * holds this caller's connection open until its release or death closes it; a vessel there refuses the wait.
 */
async function awaitElsewhere(storageDir: string, err: StoreHeldElsewhere, opts: ClaimOptions): Promise<void> {
  const anchor = anchoredName(storageDir, HOLDER_CLAIM_NAME);
  try {
    const met = await heldAs(anchor.path);
    if (met === null) {
      // A presence claim that answers yet names no holder speaks no protocol this claim reads: refuse rather than spin.
      if (await answers(anchor.path)) throw err;
      return;
    }
    if (met.holder !== "direct") throw err;
    opts.onAwait?.(met.message);
    await letGo(anchor.path);
  } finally { anchor.release(); }
}

async function bindClaim(storageDir: string, holder: StoreHolder, refuse: () => StoreHeld, parkLimit: number, hears: Pick<ClaimOptions, "onReap" | "onPark">): Promise<StoreClaimShape & { readonly holder: StoreHolder }> {
  const socketPath = rendezvousPath({ root: storageDir, uid: uid() });
  const heldBy = (why: string): string => JSON.stringify({ status: "error", errorMessage: why, holder }) + "\n";
  const answerHeld = (why: string) => (sock: Socket): void => {
    // Every caller that meets this name hears which holder it met, in the outcome shape a vessel answers in.
    sock.setEncoding("utf8");
    sock.on("data", () => { try { sock.end(heldBy(why)); } catch { /* gone */ } });
  };
  // A VESSEL THAT SERVES NO VERB YET HOLDS ITS CALLERS. A caller's invocation waits, unread past its first line, for
  // the verb channel that takes this claim over (`serve`); a claimant asking who holds hears at once.
  //
  // A PARKED CALLER NEVER PAUSES. `pause()` right after the first line, with the whole line `unshift`ed straight
  // back, read as only `["line"]` on a peer that hangs up while parked: the unshifted bytes sit in the readable
  // buffer unconsumed, and a readable stream holding unconsumed bytes never emits `end` — so `close` never fired,
  // `parked.delete` never ran, and the vessel replayed the line on thaw long after the caller gave up and told its
  // own operator "failed". So `park` instead keeps consuming every byte
  // that arrives into its OWN buffer — the socket stays exactly as able to notice its own EOF as an unparked one
  // — and only hands that buffer back (via `unshift`, once) at the moment a real verb channel takes the socket
  // over.
  //
  // A PARKED CALLER'S ABANDONMENT IS CAUSAL, NEVER A CLOCK READING. A park once carried the caller's own
  // absolute `deadlineAt` (same-host epoch ms) and dropped a line whose stamp had passed by the TIME this
  // vessel finally opened a channel to read it — a wall-clock comparison across however long the line sat
  // unread, and one either side's own device clock could move. No deadline rides the wire now, and none is
  // read here. The ONLY abandonment signal a park trusts is the socket's own `close`: a caller that hung up
  // while parked drops its line the instant that event fires, no matter how long it sat — causal evidence,
  // not a stamped instant. A caller still connected when `handOver` runs gets its line replayed, however
  // long the wait: a live socket is still a live caller who has not told this vessel otherwise.
  interface ParkedLine {
    readonly verb: string;
    /** Detach this park's own listener and hand back every byte it read, for the real handler to `unshift`. */
    readonly take: () => Buffer;
  }
  const parked = new Map<Socket, ParkedLine>();
  // ORDER, NEVER JS KEY ORDER, NEVER A CLOCK (M8′, matching the §2a pending-offer bound). A `Map`'s
  // iteration order IS insertion order in practice, but this house's standing law (project_law_of_5s
  // / project_noop_is_not_neutral) names that an implementation detail no eviction may lean on
  // silently — an explicit queue is the one thing a reader can audit without trusting the engine.
  const parkOrder: Socket[] = [];
  const park = (sock: Socket): void => {
    // A COUNT BOUND, NEVER AN AGE BOUND (the same causal-abandonment law the park's own comment
    // states above — no deadline rides the wire, so eviction cannot read a clock either). Past
    // PARK_LIMIT, the OLDEST parked caller is evicted by a NAMED refusal — never silently dropped —
    // so a boot storm that outpaces the vessel's own open of its verb channel cannot grow this map
    // without bound while still telling every evicted caller something rather than nothing.
    if (parkOrder.length >= parkLimit) {
      const oldest = parkOrder.shift();
      if (oldest) {
        const line = parked.get(oldest);
        parked.delete(oldest);
        try {
          oldest.end(heldBy(`a vessel (pid ${process.pid}) holds the store at ${storageDir} — this caller's line (verb "${line?.verb ?? "?"}") was evicted from the park past PARK_LIMIT=${parkLimit} parked callers; re-run once the vessel is serving verbs`));
        } catch { /* already gone */ }
      }
    }
    parkOrder.push(sock);
    let buf = Buffer.alloc(0);
    let lineRead = false;
    const onData = (chunk: Buffer): void => {
      buf = Buffer.concat([buf, chunk]);
      if (lineRead) return;                   // the verb line parsed already; later bytes ride along for the real handler
      const nl = buf.indexOf(0x0a);
      if (nl === -1) return;
      lineRead = true;
      let parsed: { holder?: unknown; verb?: unknown } = {};
      try { parsed = JSON.parse(buf.subarray(0, nl).toString("utf8")) as typeof parsed; } catch { /* a non-JSON line reads as a verb line with no verb named */ }
      if (parsed.holder === "?") {
        sock.off("data", onData);
        try { sock.end(heldBy(`a vessel (pid ${process.pid}) holds the store at ${storageDir}`)); } catch { /* gone */ }
        return;
      }
      const verb = typeof parsed.verb === "string" ? parsed.verb : "?";
      parked.set(sock, { verb, take: () => { sock.off("data", onData); return buf; } });
      try { hears.onPark?.(verb); } catch { /* a hearer never moves the park */ }
    };
    sock.on("data", onData);
    sock.on("close", () => {
      sock.off("data", onData);
      parked.delete(sock);
      const i = parkOrder.indexOf(sock);
      if (i >= 0) parkOrder.splice(i, 1);
    });
  };
  let onConnection: (sock: Socket) => void = holder === "direct"
    ? answerHeld(`the store at ${storageDir} stays held by a direct lares command (pid ${process.pid}) for one act — run again when it ends`)
    : park;
  const handOver = (next: (sock: Socket) => void): void => {
    onConnection = next;
    for (const [sock, line] of parked) {
      parked.delete(sock);
      const i = parkOrder.indexOf(sock);
      if (i >= 0) parkOrder.splice(i, 1);
      // A `close` already fired would have removed this entry via the listener above — reaching this line
      // AT ALL is itself the causal evidence the caller is still there. Replay unconditionally.
      const read = line.take();
      if (read.length > 0) sock.unshift(read);
      next(sock);
      sock.resume();
    }
  };
  // The generic socket-claim primitive (M6) carries the bind/link/reap/dropIfOurs mechanics; this
  // holder supplies only its own connection protocol (park/answerHeld/handOver, above) and its own
  // refusal text. `refuse` is store-flavored (StoreHeld), so every `instanceof StoreHeld` check
  // downstream keeps reading true — StoreHeld extends NameHeld.
  //
  // THE STATE-SIDE PRESENCE CLAIM comes FIRST and goes LAST. The rendezvous name lives outside the storage directory
  // (a container's runtime dir is not the host's), so it cannot see a holder in another namespace; `<storageDir>/.holder`
  // rides the shared state itself, so any second holder on this same state refuses whatever its entrypoint.
  const anchor = anchoredName(storageDir, HOLDER_CLAIM_NAME);
  let presence: ClaimedName;
  try {
    presence = await claimName(anchor.path, {
      // THE PRESENCE CLAIM HOLDS FOR THE HOLDER'S WHOLE LIFE AND ANSWERS WHO HOLDS. A caller asking `holder: "?"` hears
      // the holder's kind; every other caller's connection stays open until the release or the holder's death closes it,
      // the event a waiter in another namespace learns the holder left by.
      onConnection: (sock) => {
        sock.on("error", () => { /* a caller that left owes nothing */ });
        sock.setEncoding("utf8");
        sock.once("data", () => { try { sock.end(heldBy(`a ${holder} holder (pid ${process.pid}) holds the state at ${storageDir}`)); } catch { /* gone */ } });
      },
      ...(hears.onReap ? { onReap: hears.onReap } : {}),
      refuse: () => new StoreHeldElsewhere(
        `another holder answers at ${storageDir}/${HOLDER_CLAIM_NAME} — a vessel in another container or namespace on this same state; nothing opened`),
    });
  } catch (err) {
    anchor.release();
    // A holder in THIS namespace also answers at the rendezvous: it gets the store-flavored refusal and the awaiting
    // claimant's usual ask. Only a holder the rendezvous cannot see reads as "elsewhere".
    if (err instanceof StoreHeldElsewhere && (await answers(socketPath))) throw refuse();
    throw err;
  }
  let claimed: ClaimedName;
  try {
    claimed = await claimName(socketPath, {
      onConnection: (sock) => {
        sock.on("error", () => { /* a caller that left mid-answer owes nothing */ });
        onConnection(sock);
      },
      refuse,
      ...(hears.onReap ? { onReap: hears.onReap } : {}),
    });
  } catch (err) { await presence.release(); anchor.release(); throw err; }

  return {
    socketPath,
    holder,
    serve: handOver,
    refuse: (why) => { handOver(answerHeld(why)); },
    release: async () => { await claimed.release(); await presence.release(); anchor.release(); },
  };
}

/**
 * Hold the store at `storageDir` for the length of `act`: claim its name, open the one Repo on the
 * crash-atomic adapter, run the act against it, then shut the Repo (every save flushed) and free the name.
 * A standing vessel or a second direct holder refuses with {@link StoreHeld} before anything opens.
 */
export async function ownedStore<T>(storageDir: string, act: (repo: Repo) => Promise<T>): Promise<T> {
  const claim = await claimStore(storageDir);
  try {
    // THE DIRECT HOLDER NEVER WRITES CLEAR OVER A SEALED REST (sealed-store#/owed, T2). It stands no daemon island, no
    // session and no face, so it seals no wiki bag: a document whose rest holds a sealed value refuses its reads and its
    // writes by name (`bag-unmapped`), and every other document rests as the engine hands it.
    // THE ONE MAP IT HOLDS: the vessel's secret home (placement over patterns). An act that stands or opens the home enrolls
    // it on this rest before its first byte (`bindSecretHomeRest`), and it rests sealed under the held key the vessel's
    // custody keeps; nothing else maps.
    const held = vesselHeldHomes();
    const refuse = async () => ({ refusal: "signer-unavailable" }) as never;
    const storage = new SealedDocumentStore({
      // THE HOMES BY FATE (fate-storage): the held homes rest in custody, every document a local act opens in replica.
      inner: nodeFateStorage(storageDir, (documentId) => (held.has(documentId) ? "custody" : "replica")),
      bagOf: (documentId) => held.bagOf(documentId),
      sessionFace: () => null, sessionOf: () => null, seal: refuse, open: refuse,
      refuseClearOverSealed: true,
    });
    // THE DIRECT HOLDER STANDS AT THE FLOOR'S WIRE SCOPE (`wireIdentityOf`): it wears no face and dials no peer, and it
    // never reads or mints a face's store id.
    // NO WRITE OUTLIVES THE CLAIM. A Repo opening a store with no id mints one and saves it unawaited, so that
    // save could land after the act returns and the name stands free. The holder reads the scope's id first (the reading
    // mints it where none rests); the Repo then reads it and writes nothing of its own accord.
    const wire = wireIdentityOf({ store: storage, face: null });
    await wire.storeId();
    const repo = openRepo({ storage: wire.storage, peerId: wire.peerId, share: shareWithEveryPeer, signer: null });
    // The vessel's key stands on demand: an act that reaches the control document opens the secret home's custody record first.
    // A REFUSED OPEN NAMES ITS REASON (a locked custody, a place that names no home): the act refuses by it, and no
    // stand-in stands in its place. The map moving (a home opened) wakes every load waiting on it and reseals what waits.
    bindSecretHomeRest(repo, held.rest((documentId) => storage.holdsSealed(documentId), () => {
      storage.mapMoved();
      void storage.reseal().catch(() => { /* each keeps waiting, never clear */ });
    }, async () => {
      await (await import("./secret-home-store.js")).openVesselSecretHome(repo);
      return true;
    }));
    let done = false;
    try {
      const out = await act(repo);
      done = true;
      return out;
    } finally {
      // An act that failed keeps its own fault; a shutdown that fails after a clean act surfaces as the fault.
      await repo.shutdown().catch((err: unknown) => { if (done) throw err; });
      // THE STORE RESTS BEFORE THE CLAIM RELEASES. The adapter closes: every write it issued lands, and a save the
      // Repo's own debounce starts after its shutdown returned lands no byte in a store this holder gave up.
      await storage.close();
      held.wipe();
    }
  } finally {
    await claim.release();
  }
}
