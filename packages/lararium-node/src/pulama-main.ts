/**
 * pulama-main — the pūlama's process: it holds a vessel's custody through the vessel's rebuild.
 *
 * Usage (each inside the pūlama's own container or process):
 *   node dist/src/pulama-main.js serve              stand the pūlama: the vessel socket, the hand door, no key held
 *   node dist/src/pulama-main.js light [<N>…] [admit=true]  the operator lights it: reads the route on a real terminal, no echo;
 *                                                   faces named light alone, none named lights every face the route fits;
 *                                                   `admit=true` admits the image the host reports under the same route
 *   node dist/src/pulama-main.js lock [<N>…]        no route: faces named darken alone, each closing at every vessel live then
 *                                                   locking its key; none named darkens the whole keeper
 *   node dist/src/pulama-main.js admit              the operator admits the IMAGE the host reports: reads the route on a real
 *                                                   terminal, proves it against the lit holder, opens nothing, names no face
 *   node dist/src/pulama-main.js unadmit <digest>   the operator ends an image's admission: reads the route on a real terminal,
 *                                                   proves it, and rests a signed tombstone naming the admission's tessera
 *   node dist/src/pulama-main.js keep-seat          the operator seats the house's keep pair: reads the route on a real terminal,
 *                                                   proves it against the lit holder, and prints exactly ONE stdout line (the seat
 *                                                   and its signer) the host's shim writes to the house's keep-seat.json at 0600, or
 *                                                   one refusal line and exit 1; it writes no file (the container stands read-only)
 *   node dist/src/pulama-main.js recard <N>         the operator proves a stale face's OWN route (its light on the vessel refused
 *                                                   FaceHoldsNoPrekeySecret) on a real terminal: one recard grant rests for the
 *                                                   vessel that holds it lit, whose `lares vault recard face=N` arms its next light
 *   node dist/src/pulama-main.js backup <N>         the operator proves face N's OWN route on a real terminal: the keeper opens its
 *                                                   root, binds the bundle under that same route, and one backup grant rests for
 *                                                   the vessel that holds it lit, whose `lares vault backup face=N out=…` cuts the body
 *                                                   and the keeper seals it whole (the shim names the file under config/)
 *   node dist/src/pulama-main.js rekey vessel|<N>   the operator changes ONE slot's passphrase (the vessel's, or face N's): reads
 *                                                   its current route and the new one twice on a real terminal; no other slot moves
 *   node dist/src/pulama-main.js lock               drop every session, zero-fill every key
 *   node dist/src/pulama-main.js status             lit or not, faces open, sessions, attempts left, the reported image
 *   node dist/src/pulama-main.js image <digest>     the host shim reports the image digest it raises; as
 *                                                   `image '{"digest":…,"seed":…}'` it carries beside it the seed line the
 *                                                   host read (the seed that image offers beside the founding record)
 *   node dist/src/pulama-main.js tessera            print the pūlama's signed tessera halves
 *   node dist/src/pulama-main.js lei kui|restring|unstring '<terms>'
 *                                                   the operator strings, restrings or unstrings a lei: reads the route on a
 *                                                   real terminal, the face root signs one record here, and the answer prints
 *                                                   it for the vessel to land (`lares lei land`); terms naming `faces` sign
 *                                                   one record per face under that one route; a kukulu kui with
 *                                                   `keeper=<returns> [yes=true]` strings the keeper half under that SAME route
 *                                                   (one route, both halves strung; each door proves it itself)
 *   node dist/src/pulama-main.js hoala-string <returns> [yes=true]
 *                                                   the operator strings a HOʻĀLA LEI (`pulama-hoala`): reads the route on a real
 *                                                   terminal, proves it against the lit holder, and the keys this keeper holds rest
 *                                                   sealed (the slot in its state, the key in its device directory) for that many
 *                                                   restarts
 *   node dist/src/pulama-main.js hoala            the start path's own act, no route: an unlit keeper that never stood lit in this
 *                                                   life spends ONE return of the hoʻāla lei and stands lit; exit 1 where none licenses
 *   node dist/src/pulama-main.js hoala-admit      the start path's own act, no route: a LIT keeper spends ONE return of a standing hoʻāla lei
 *                                                   to admit the image the host reports (the lei's caps license it); exit 1 where
 *                                                   none covers it, and the hand's `admit` stays the path
 *   node dist/src/pulama-main.js hoala-unstring   end the hoʻāla lei at once, lit or unlit, no route: its slot and device key die
 *   node dist/src/pulama-main.js publish '<terms>'  the operator signs one plugin offering (`lares nexus publish plugins terms=true`
 *                                                   prints the terms: the face and the closed descriptor): reads the route on a
 *                                                   real terminal, the face root signs that one descriptor here, and the answer
 *                                                   prints the signed offering for the vessel to land (`land=`)
 *   node dist/src/pulama-main.js sign '<terms>'     the operator signs ONE record of the closed set (`lares kahua lift|withdraw|carry
 *                                                   terms=true` prints the terms: the face, the kind, the record): the door checks it
 *                                                   first, then reads the route on a real terminal, the face root signs that one
 *                                                   record here, and the answer prints it for the vessel to land (`land=`)
 *
 * Environment (every name required for `serve`; the hand verbs need `LAR_PULAMA_HAND` alone):
 *   LAR_ROOT            the house root whose hearth this pūlama keeps (the same root the vessel names)
 *   LAR_PULAMA_SOCKET   the unix socket vessels dial; its directory mounts in the pūlama and the vessel, and nowhere else
 *   LAR_PULAMA_HAND     the hand door's unix socket; its directory rests inside the pūlama alone
 *   LAR_PULAMA_STATE    the pūlama's own state directory (signed records, the image report); no vessel mounts it
 *
 * ── THE PŪLAMA STARTS UNLIT AND ENDS DARK ───────────────────────────────────────────────────────
 * A start holds no key: only `light`, by the operator's own hand on a real terminal, opens one, and nothing an unlock
 * did touches disk, so a restart returns to the floor. SIGTERM and SIGINT lock before the process leaves: every session
 * drops and every key zero-fills. The pūlama takes no store claim and opens no document; it reads and writes custody
 * carriers through the same port and the same cross-process claim a vessel's holder uses.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { chmodSync, mkdirSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { dirname } from "node:path";
import { makeCustodyHolder } from "./custody-holder.js";
import { FsCustodyIo } from "./custody-io.js";
import { PULAMA_SESSION_DERIVES, halfRestsAtPulama, keeperRiteOver, kukuluGate } from "./kukulu-gate.js";
import { kukuluRiteOver } from "./kukulu-lei-seat.js";
import { seatCustody } from "./custody-seat.js";
import { loadIdentityAnchors } from "./identity-anchors.js";
import { loadPersonaGroupRootSeed, loadPersonaGroupRootVerifyingKey } from "./node-vessel-identity.js";
import { bindBundleRoutes, mintBundleKey } from "@lararium/mesh/face-bundle";
import { nativeKdf } from "@lararium/mesh/node";
import { pulamaAdmissions } from "./pulama-admit.js";
import { pulamaHandDoor, type PulamaHandAnswer } from "./pulama-hand.js";
import { askPulamaHand } from "./pulama-hand-client.js";
import { readHand } from "./hand-act-gate.js";
import { PulamaVerbUsage, statusLines, handVerbExit, keepSeatLine, readRoute, runHandVerb } from "./pulama-verbs.js";
import { servePulama } from "./pulama-server.js";
import { listenPulama, pulamaAnswers, socketPathFits } from "./pulama-socket.js";
import { pulamaImage, pulamaRecords } from "./pulama-state.js";
import { hoalaDevice, hoalaDeviceDir } from "./pulama-hoala.js";
import { vesselCustodyHomes } from "./vault-carriers.js";
import { wardCredential } from "./ward-credential.js";
import { wardRootSigner } from "./ward-signer.js";

class PulamaUnnamed extends Error {
  override readonly name = "PulamaUnnamed";
  constructor(variable: string) { super(`${variable} names nothing: the pūlama resolves no default for it`); }
}
const named = (variable: string): string => {
  const value = process.env[variable]?.trim();
  if (!value) throw new PulamaUnnamed(variable);
  return value;
};

async function serve(): Promise<void> {
  named("LAR_ROOT");
  const socket = socketPathFits(named("LAR_PULAMA_SOCKET")), hand = socketPathFits(named("LAR_PULAMA_HAND")), state = named("LAR_PULAMA_STATE");
  const homes = vesselCustodyHomes();
  const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
  // The pūlama's holder sits in this process's one custody seat, so the roster's reader reaches it and no other holder.
  seatCustody(holder);
  const records = pulamaRecords(state), image = pulamaImage(state), admissions = pulamaAdmissions(records);
  const rite = kukuluRiteOver(records);
  const handKey = (ordinal: number) => loadPersonaGroupRootVerifyingKey(ordinal);
  const log = (line: string): void => console.log(`[pulama] ${line}`);
  const server = servePulama({
    holder, derives: PULAMA_SESSION_DERIVES, onLog: log,
    // THE HAND'S KEY reads off the face's own roster record, through this pūlama's seated holder. An offer whose every vouched half
    // reads gone (its face stands here nowhere) reads as no offer: the vessel enters by its image.
    gate: kukuluGate({ holder, hand: handKey, rite, image: () => image.raised(), admissions, halfRests: halfRestsAtPulama({ holder, records }) }),
  });
  // THE LIVE RITE A VEST RIDES reads the same rite port the gate does, so the vest's begin and the next vessel's hello share one turn.
  const keeperRite = keeperRiteOver({ holder, hand: handKey, rite, image: () => image.raised() });
  // THE LEI HAND reads the face's group off its anchors record and opens its root fresh under the route, through this seated holder.
  const lei = {
    group: async (ordinal: number) => (await loadIdentityAnchors(ordinal).catch(() => null))?.personaGroupId ?? null,
    signer: (ordinal: number, credentials: Parameters<typeof wardCredential>[0]) => wardRootSigner(ordinal, wardCredential(credentials), `the face root at h${ordinal}, for a lei at the pūlama's hand door`),
  };
  // THE PUBLISH HAND reads the face root's public key off its roster record and opens its root fresh under the route for ONE offering.
  const publish = {
    key: handKey,
    signer: (ordinal: number, credentials: Parameters<typeof wardCredential>[0]) => wardRootSigner(ordinal, wardCredential(credentials), `the face root at h${ordinal}, for a plugin offering at the pūlama's hand door`),
  };
  // THE SIGN HAND signs ONE record of the closed set (`pulama-sign`) under the face root, opened fresh under the route.
  const sign = {
    key: handKey,
    group: lei.group,
    signer: (ordinal: number, credentials: Parameters<typeof wardCredential>[0]) => wardRootSigner(ordinal, wardCredential(credentials), `the face root at h${ordinal}, for one record at the pūlama's hand door`),
  };
  // THE BACKUP HAND opens the face root fresh under the face's own route, mints the bundle key and binds the bundle's slot tree
  // over that SAME route (one route, every step): the grant rests at the server for one vessel cut, and the root never leaves.
  const backup = {
    grant: async (ordinal: number, credentials: Parameters<typeof wardCredential>[0]) => {
      const verifyingKey = await handKey(ordinal);
      if (verifyingKey === undefined) throw new Error(`no face root stands at h${ordinal}`);
      const seed = await loadPersonaGroupRootSeed(ordinal, wardCredential(credentials));
      const bundleKey = mintBundleKey();
      try {
        // A bundle binds under the passphrase the hand typed; paper sheets prove the face and bind no bundle slot.
        const pins = credentials.flatMap((c) => (c.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: c.passphrase }] : []));
        if (pins.length === 0) throw new Error("a bundle binds under a passphrase route, and the hand presented none");
        const tree = await bindBundleRoutes(bundleKey, [{ t: 1, pins }], nativeKdf);
        return { bundleKey, tree, seed, verifyingKey };
      } catch (err) { bundleKey.fill(0); seed.fill(0); throw err; }
    },
  };
  // THE FIRE IS THE VESSEL SOCKET, and exactly one keeper holds it. A keeper that finds another already answering there stands
  // as its SUCCESSOR: unlit, on its own hand door alone, until a vest (or the hand's light) lights it and `take-fire` claims the
  // socket once the keeper before it let go. The claim itself refuses a second holder (`listenPulama`).
  let listener: { close(): Promise<void>; owns(): boolean } | null = null;
  const claim = async (): Promise<{ readonly taken: true } | { readonly refusal: string; readonly detail: string }> => {
    if (listener !== null) return { taken: true };
    try { listener = await listenPulama(socket, (channel) => server.accept(channel)); return { taken: true }; }
    catch (err) { return { refusal: "fire-held", detail: err instanceof Error ? err.message : String(err) }; }
  };
  // THIS KEEPER HOLDS THE FIRE while its claim still names the socket path (a claim another keeper displaced reads as none).
  const fire = { holds: () => listener !== null && listener.owns(), take: claim };
  const door = pulamaHandDoor({ holder, server, image, records, admissions, lei, publish, sign, backup, fire, keeperRite, hoala: hoalaDevice(hoalaDeviceDir(state)), worn: () => server.worn?.(), onLog: log });

  const successor = await pulamaAnswers(socket);
  if (!successor) { const first = await claim(); if ("refusal" in first) throw new Error(first.detail); }
  mkdirSync(dirname(hand), { recursive: true, mode: 0o700 });
  rmSync(hand, { force: true });
  const handServer = createServer((sock) => {
    let buffered = "";
    sock.setEncoding("utf8");
    sock.on("error", () => sock.destroy());
    sock.on("data", (chunk: string) => {
      buffered += chunk;
      const at = buffered.indexOf("\n");
      if (at < 0) return;
      let frame: unknown = null;
      try { frame = JSON.parse(buffered.slice(0, at)); } catch { /* answers unknown-act */ }
      buffered = "";
      // A HAND ACT reads its peer first (`hand-act-gate`): a detected AI seat refuses; the face's own route and per-face budget are the gate.
      const op = (frame as { op?: unknown } | null)?.op;
      // A HOʻĀLA LEI'S STRINGING AND UNSTRINGING READ THE PEER TOO: a seat spends a return through `hoala` alone, and strings none.
      const gated = op === "recard" || op === "backup" || op === "hoala-string" || op === "hoala-unstring"
        ? readHand(sock, { proveRoute: true }).then((hand) => ("refusal" in hand ? { op, reading: hand.refusal } : door(frame)))
        : door(frame);
      gated.then(
        (answer) => sock.end(JSON.stringify(answer) + "\n"),
        () => sock.end(JSON.stringify({ op: "fault", reading: "hand-act-faulted" }) + "\n"),
      );
    });
  });
  await new Promise<void>((resolve, reject) => { handServer.once("error", reject); handServer.listen(hand, resolve); });
  chmodSync(hand, 0o600);
  log(successor
    ? `standing unlit as a successor beside the keeper that holds ${socket}; a vest lights it (keeper-offer, keeper-receive), or the hand does, then take-fire`
    : `standing unlit at ${socket}; the operator lights it by hand: node dist/src/pulama-main.js light`);

  let leaving = false;
  const leave = (signal: string): void => {
    if (leaving) return;
    leaving = true;
    log(`${signal}: locking before the process leaves`);
    void (async () => {
      try { await server.lock(); } finally {
        await listener?.close().catch(() => undefined);
        handServer.close();
        rmSync(hand, { force: true });
        process.exit(0);
      }
    })();
  };
  process.on("SIGTERM", () => leave("SIGTERM"));
  process.on("SIGINT", () => leave("SIGINT"));
}

/** Send one frame to the hand door and read its one answer. */
const askHand = (frame: Readonly<Record<string, unknown>>): Promise<PulamaHandAnswer> => askPulamaHand(socketPathFits(named("LAR_PULAMA_HAND")), frame);

async function main(): Promise<void> {
  const [verb = "serve", ...args] = process.argv.slice(2);
  if (verb === "serve") return serve();
  if (verb === "keep-seat" && args.length === 0) {
    // ONE LINE ON STDOUT, NOTHING ELSE: the shim writes it to keep-seat.json; the route prompt rides stderr.
    const { line, code } = await keepSeatLine({ ask: askHand, route: (label, what) => readRoute(label, what) });
    process.stdout.write(`${line}\n`);
    process.exit(code);
  }
  try {
    const answer = await runHandVerb(verb, verb === "admit" || verb === "light" || verb === "lock" || verb === "lei" || verb === "hoala-string" || (verb === "name-successor" && args.length > 1) ? args : args.length === 1 ? args[0] : args.length === 0 ? undefined : args, { ask: askHand, route: (label, what) => readRoute(label, what)});
    console.log(JSON.stringify(answer, null, 2));
    // ONE LINE PER FACE beside the JSON (stderr, so a reader of stdout parses the JSON alone).
    if (verb === "status") for (const line of statusLines(answer)) console.error(line);
    // A REFUSED RECARD EXITS NON-ZERO: the JSON names the refusal, and the status keeps a script from reading it as landed.
    const exit = handVerbExit(verb, answer);
    if (exit !== 0) process.exit(exit);
  } catch (err) {
    if (!(err instanceof PulamaVerbUsage)) throw err;
    console.error(err.message);
    process.exit(2);
  }
}

main().catch((err: unknown) => {
  console.error(`[pulama] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
