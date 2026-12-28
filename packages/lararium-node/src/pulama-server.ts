/**
 * pulama-server — THE PŪLAMA: the keeper that holds a vessel's custody through the vessel's rebuild.
 *
 * The session server itself stands in mesh (`@lararium/mesh/keeper-serve`), one core for every vessel kind; this module seats
 * the node's custody holder on its holder port: the carrier table classifies a record, the face index names each ordinal's custody
 * id, and the storage home's `.life` names the vessel life. Everything below describes what that one core serves.
 *
 * The pūlama owns the one custody holder (`custody-holder`) over the hearth's homes. The operator lights it by their own
 * hand; each rebuilt vessel (a kūkulu) then dials it and asks record operations and derivations (`pulama-wire`). The keys
 * stay in the holder's closure: no frame this server writes carries the vessel key, the serving key, the custody root, a
 * face's custody key or a ward key.
 *
 * ── A HELLO PASSES THE GATE BEFORE ANYTHING SERVES ──────────────────────────────────────────────
 * A channel's first frame carries its offer, and beside it the vessel life it dials for (`life: {id}`, `vessel-life`), which the
 * pūlama checks against the life its own hearth names; a hello naming no life, or another, seats a session with none. An unlit pūlama answers the hello at once with a `pending`
 * frame (`reading: pulama-locked`), asks the gate nothing and holds the hello open: once the hand lights it, the held hello passes
 * the gate as any other, and a channel that closes meanwhile leaves nothing held. Lit, the
 * gate (`PulamaGate`, the kūkulu gate in the product) reads the offer and answers the session's scope or a refusal by
 * reading. The gate claims the lei's return before it answers, so nothing serves ahead of the claim.
 *
 * ── THE SESSION SERVES A WORKING VESSEL AND NOTHING A HUMAN ROUTE GUARDS ────────────────────────
 *   hot records       read, write, update, move, remove, and the two claims (`withRecords`, `exclusive`)
 *   face records      of the faces the pūlama lights this vessel (`LitFaces`, the lit set); a face outside the set refuses
 *                  `outside-the-lei`, naming the set. The standing a session carries names open only the lit faces that
 *                  stand lit and names the faces still dark as waiting, so a vessel walking its open faces asks no
 *                  record outside the lit set. A lit set always names its faces: a scope with no set refuses the hello by name.
 *   cold records      refuse `needs-the-human`, but for a READ of a record the scope's `coldReads` names (the records a boot to
 *                  composition reads unattended); a cold write, a cold removal and every other cold record refuse
 *   warded records    refuse `needs-the-human`: a ward opens only fresh from a human route
 *   derivations    the children under the domains `derives` names, carried in the session frame; no other domain derives
 *   `rite.land`    the vessel says it composed over its session; the pūlama rests the host half of the tessera the gate
 *                  began, once (the scope's `land`), and answers whether the pair reads par
 *   `face.worn`    the vessel's wear door names the face it now wears, by ordinal and nothing beside it: the pūlama keeps
 *                  that one ordinal in its own memory (never on disk) and hands it back in the standing of every session
 *                  it serves after, so a vessel that restarts wears the face again. An ordinal outside the session's lit set
 *                  refuses `outside-the-lei`. The lock forgets it, as a restart does: a fresh light remembers no wear.
 *   `face.recard`  THE VESSEL SPENDS A RECARD GRANT: it names a lit face by ordinal and nothing beside it, and the pūlama
 *                  answers true once, where the hand door's `recard` proved that face's own route (`grantRecard`) and the face
 *                  still stands lit here; the grant spends with the answer. A face outside the lit set refuses `outside-the-lei`;
 *                  a face with no grant answers false. The vessel's custody door then arms that face's next light as a recard.
 *                  No route rides it: the route proved at the hand door, on the person's terminal, where the face key rests.
 *   `face.backup-seal` THE VESSEL HANDS THE BODY IT CUT: by ordinal, the body (base64) with a placeholder where the root's seed
 *                  stands. The pūlama checks the body names the face's own root, writes the seed in, seals the body under the
 *                  grant's bundle key, and answers the whole bundle (base64) once; the grant spends with the answer. The
 *                  root, the bundle key and the route never cross: the hand door's `backup` proved the face's own route.
 *   `face.closed`  THE VESSEL'S HALF OF A TWO-PHASE CLOSE: it names the face (by custody id) and the opening the pūlama's
 *                  `closing` named, once its face actor stopped serving that face. The pūlama locks the key when every
 *                  session it told has answered. The answer names nothing: a face outside the lit set, an unknown id, a face
 *                  not closing and a stale opening all answer `null` alike.
 *   `face.enacts`  THE PŪLAMA SIGNS AS A LIT FACE, by named act alone (`@lararium/mesh/keeper-acts`): the seed opens here for the one
 *                  act and zeroes, and the vessel hears the signature.
 *   everything else (an unlock, a proof for a backup, an adoption, a founding, a ward act, a lock) holds no
 *                  operation here and refuses `needs-the-human`
 *
 * ── A FACE CLOSES IN TWO PHASES ─────────────────────────────────────────────────────────────────
 * No global now: a vessel cannot learn of a lock by sampling, since every sample arrives old. So the pūlama never locks a lit
 * face first. `closeFace` sends `{t:"closing", custodyId, opening}` to every session that holds it lit, keeps the key (its records still
 * serve the vessel's drain) and names the face closing in every standing; each vessel answers `face.closed` once its face actor
 * stopped admitting, refused its undelivered visits, drained its saves and told its island. Only then does the key lock. A
 * face no session holds lit, and no ended life it lit still holds, locks at once. A vessel that never answers leaves the face closing with no clock: `closing()` names it
 * ("the vessel has not answered its close") with its clearing line: a close asked again tells each unanswered session again (a
 * vessel whose drain faulted drains again) and every live session that holds the face lit, a late one included; a session that ends
 * unanswered drops, naming its vessel life, and the close waits on that drop until the hearth names another life (the dropped one
 * ended) or a session of the same life answers; a drop that named no life waits on the operator's hand, which confirms a forced
 * lock (`closeFace(face, {force})`). A first close with no live lit session holds the same way on a life this pūlama lit the face for, one that
 * ended before it, while the hearth still names that life. The
 * forced lock's window runs from the `closing` to the moment that vessel hears it: the causal-islands residue, named in
 * sealed-store#/the-lit-set. A whole-holder `lock` drops every session at once, and acts as the operator's hand.
 *
 * ── THE SESSION DROPS WITH ITS CHANNEL ──────────────────────────────────────────────────────────
 * A closed channel ends its session: every claim it held releases, and nothing it asked afterwards answers. `lock` drops
 * every session, then locks the holder, which waits out the work in flight and zero-fills every key. The process's exit
 * runs the same lock.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import {
  serveKeeper, type KeeperBackupGrant, type KeeperGate, type KeeperHolder, type KeeperRecordClass, type KeeperScope, type KeeperServer,
} from "@lararium/mesh/keeper-serve";
import { keptFaceActs } from "@lararium/keyhive/face-acts";
import type { CustodyHolder } from "./custody-holder.js";
import { faceAtomGroupFile } from "./face-atom-store.js";
import { readFaceIndexSync } from "./face-index.js";
import { carrierTable, type CustodyHome } from "./vault-carriers.js";
import { isVesselLife, readVesselLife } from "./vessel-life.js";

export type PulamaScope = KeeperScope;
export type PulamaGate = KeeperGate;
export type PulamaServer = KeeperServer;
export type PulamaBackupGrant = KeeperBackupGrant;
export type { FaceCloseAnswer } from "@lararium/mesh/keeper-serve";

/** Which carrier record a `(home, file)` names, as the holder's own resolver reads the table. */
function classify(home: string, file: string): KeeperRecordClass {
  const table = carrierTable();
  const node = table.find((r) => {
    if (r.home !== home || (r.custody !== "hot" && r.custody !== "cold")) return false;
    r.match.lastIndex = 0;
    return r.match.test(file);
  });
  if (node) return { kind: "node", cold: node.custody === "cold", record: node.record };
  if (home !== "identity") return { kind: "unknown" };
  if (table.some((r) => r.custody === "ward-cold" && r.faceRecord !== undefined && r.faceRecord.inner.test(file))) return { kind: "warded" };
  const face = table.find((r) => r.faceRecord !== undefined && r.faceRecord.select !== null && r.faceRecord.inner.test(file));
  const selector = face ? face.faceRecord!.select(face.faceRecord!.inner.exec(file)!) : null;
  if (!face || selector === null) return { kind: "unknown" };
  return { kind: "face", cold: face.custody === "face-cold", record: face.record, selector };
}

const HOMES: ReadonlySet<string> = new Set(["identity", "storage", "seal"]);

/** The node custody holder, seen through the keeper's holder port. */
export function nodeKeeperHolder(holder: CustodyHolder): KeeperHolder {
  const home = (h: string): CustodyHome => h as CustodyHome;
  return {
    isUnlocked: () => holder.isUnlocked(),
    attemptsLeft: () => holder.attemptsLeft(),
    openedSlot: () => holder.openedSlot(),
    unlockedFaces: () => holder.unlockedFaces(),
    ...(holder.faceOpening ? { faceOpening: (custodyId: string) => holder.faceOpening!(custodyId) } : {}),
    ...(holder.onOpened ? { onOpened: (l: () => void) => holder.onOpened!(l) } : {}),
    ...(holder.onClosed ? { onClosed: (l: () => void) => holder.onClosed!(l) } : {}),
    derive: (domain) => holder.derive(domain),
    readRecord: (h, file) => holder.readRecord(home(h), file),
    writeRecord: (h, file, plaintext) => holder.writeRecord(home(h), file, plaintext),
    updateRecord: (h, file, decide) => holder.updateRecord(home(h), file, decide),
    updateColdRecord: (h, file, decide) => holder.updateColdRecord(home(h), file, decide),
    removeRecord: (h, file, when) => holder.removeRecord(home(h), file, when),
    removeColdRecord: (h, file, when) => holder.removeColdRecord(home(h), file, when),
    openColdRecord: (h, file, act) => holder.openColdRecord(home(h), file, act),
    moveRecord: (h, source, destination, expected) => holder.moveRecord(home(h), source, destination, expected),
    withRecords: (act) => holder.withRecords((records) => act({
      read: (h, file) => records.read(home(h), file),
      remove: (h, file, when) => records.remove(home(h), file, when),
    })),
    exclusive: (act) => holder.exclusive(act),
    faceStanding: (face) => holder.faceStanding(face),
    wardPublicKey: (face) => holder.wardPublicKey(face),
    lockFace: (custodyId) => holder.lockFace(custodyId),
    lock: () => holder.lock(),
    isHome: (h) => HOMES.has(h),
    faceAtom: (group) => ({ home: "identity", file: faceAtomGroupFile(group) }),
    classify,
    faceIds: () => readFaceIndexSync(holder.homes.identity).faces.map((f) => ("custodyId" in f ? f.custodyId : null)),
    hearthLife: () => readVesselLife(holder.homes.storage),
    isLife: isVesselLife,
  };
}

/** THE NODE PŪLAMA: the one keeper session server over the node's custody holder. */
export function servePulama(a: {
  readonly holder: CustodyHolder;
  readonly gate: PulamaGate;
  /** The registered domains a session's children derive under. */
  readonly derives: readonly string[];
  readonly onLog?: (line: string) => void;
}): PulamaServer {
  return serveKeeper({ holder: nodeKeeperHolder(a.holder), gate: a.gate, acts: keptFaceActs, derives: a.derives, ...(a.onLog ? { onLog: a.onLog } : {}) });
}
