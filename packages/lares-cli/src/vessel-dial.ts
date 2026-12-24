/**
 * vessel-dial — THE CALL SPEAKS TO THE WARM HOUSE (lar:///ha.ka.ba/lararium/api/lares-lararium-binding).
 *
 * ONE DOOR, TWO MOUTHS. The MCP seat's get/put/act send the daemon verb `call` over the vessel's rendezvous socket
 * (lares_uds.py); the CLI's get/put/delete/rename/msg send the same `call`. While a container house stands, the CLI's
 * mouth stands on the host: a second, cold CLI exec'd inside the vessel would load its whole dist per call, in the
 * vessel's own CPU, only to write one line into that socket. This module spends no second boot: the host CLI keeps
 * its own render and reaches the same socket through a relay, a few lines of plain Node the vessel runs by `docker exec`
 * that pipe bytes to the rendezvous and back. The vessel loads no CLI.
 *
 * THE DIAL SEAM. Every rendezvous connection the call path opens (local-connector, session-connector) rides
 * {@link dialRendezvous}: a plain unix socket where no relay stands seated (every vessel-side process, every scratch
 * LAR_ROOT, every test), the relay where the bridge seated one.
 *
 * ONE DOOR, NO FALLBACK. The bridge seats the relay only after a probe reached the socket (the relay's hello, ACK, says
 * it connected); a probe that reaches nothing refuses the call by name (house-door.ts), and no second engine stands in. The
 * probe's connection serves the first dial, so a one-shot call costs one exec.
 *
 * THE HOUSE NAMES ITSELF AT ITS DOOR. The hello carries the place's public name (its verifying key, read inside the vessel), so a
 * call that rides the relay presents the place the door answered as, and the host reads nothing of the house's bytes.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { createConnection } from "node:net";
import { Duplex } from "node:stream";

/** A connection the call path reads and writes: a unix socket, or the relay standing in for one. */
export type RendezvousSocket = Duplex & { setEncoding(encoding: BufferEncoding): unknown };
export type Dial = (path: string) => RendezvousSocket;

let seated: Dial | null = null;
/** The place the seated door named in its hello (`0x` + verifying key), or null where none stands seated or it named none. */
let seatedPlace: string | null = null;
let seatedEarly = false;

/** Open the rendezvous at `path`: the seated relay where the bridge seated one, else the unix socket itself. */
export function dialRendezvous(path: string): RendezvousSocket {
  return seated !== null ? seated(path) : createConnection(path);
}

/** True where this process's relay stands on an early door: each line it sends carries `early`, so the vessel parks none. */
export function rendezvousEarly(): boolean {
  return seatedEarly;
}

/** True where a relay stands seated: the socket file lives inside the vessel, so no host stat can read it. */
export function rendezvousRelayed(): boolean {
  return seated !== null;
}

/** The place the seated relay's door named, or null where no relay stands seated or the vessel holds no key. */
export function relayedPlaceDid(): string | null {
  return seated !== null ? seatedPlace : null;
}

/** Seat a dial and the place its door named (null unseats both). */
export function seatDial(dial: Dial | null, place: string | null = null, early = false): void {
  seated = dial;
  seatedEarly = dial !== null && early;
  seatedPlace = dial === null ? null : place;
}

/** The relay's first byte: it reached the rendezvous; the hello's key follows, and every later byte belongs to the socket. */
export const RELAY_ACK = 0x06;
/** The hello's key: the place's verifying key in hex, or as many `-` where the vessel holds none. */
export const RELAY_KEY_BYTES = 64;
/** The relay's exit where no daemon holds the rendezvous (ENOENT, ECONNREFUSED). */
export const RELAY_UNREACHED_EXIT = 3;
/** The relay's fault where the vessel holds its socket and serves no call yet: the house wakes. */
export const RELAY_WAKING = "waking";
/** The relay's fault where a waking house stands its early door: a herm read may knock again as {@link earlySpawn}. */
export const RELAY_WAKING_EARLY = "waking-early";

/**
 * THE RELAY, as the vessel runs it (`node -e`): it derives the rendezvous as both sides do (`rendezvousPath`: the first 12
 * hex of sha256 over `<LAR_ROOT>/hearth/vessel`, under `/tmp/lares-<uid>`), connects, writes its hello (ACK, then the place's
 * verifying key off `<LAR_ROOT>/hearth/identity/.vessel-key.json`, {@link RELAY_KEY_BYTES} hex), then pipes stdin to the
 * socket and the socket to stdout. A vessel that holds the socket and published no standing yet wakes: a call sent there would
 * hang until the door serves, so the relay names `waking` and exits as one that reached nothing. Where the early sign
 * (`<rendezvous>.early`) stands beside it, the relay names `waking-early`, and one spawned with the word `early` connects. Its
 * stdin's end (the host side gone, or done) ends it, so no relay outlives its caller. Where no daemon answers, it names the
 * socket's fault and the standing the vessel published beside it (`<rendezvous>.standing`) on stderr, and exits {@link RELAY_UNREACHED_EXIT}. Plain CommonJS with no
 * import, so the vessel loads nothing of the house's code.
 */
export const RELAY_SOURCE = [
  'const net=require("node:net"),crypto=require("node:crypto"),fs=require("node:fs");',
  'const root=(process.env.LAR_ROOT||"/lar").replace(/\\/+$/,"");',
  'const base="/tmp/lares-"+process.getuid()+"/"+crypto.createHash("sha256").update(root+"/hearth/vessel").digest("hex").slice(0,12);',
  'const s=net.createConnection(base+".sock");',
  'const key=(()=>{try{const k=JSON.parse(fs.readFileSync(root+"/hearth/identity/.vessel-key.json","utf8")).verifyingKey;return /^[0-9a-f]{64}$/i.test(k)?k:null;}catch{return null;}})()||"-".repeat(64);',
  // The socket binds before the store opens and its standing lands as the door starts to serve: a socket with none beside it wakes.
  `s.on("connect",()=>{if(fs.existsSync(base+".standing"))return;const early=fs.existsSync(base+".early");if(early&&process.argv[1]==="early")return;process.stderr.write("fault: "+(early?"${RELAY_WAKING_EARLY}":"${RELAY_WAKING}")+"\\nstanding: none yet\\n");process.exit(${RELAY_UNREACHED_EXIT});});`,
  's.on("connect",()=>{process.stdout.write(Buffer.concat([Buffer.from([6]),Buffer.from(key)]));process.stdin.on("data",(d)=>s.write(d));process.stdin.on("end",()=>{s.destroy();process.exit(0);});s.pipe(process.stdout);});',
  `s.on("error",(e)=>{let st="unread";try{st=fs.readFileSync(base+".standing","utf8").trim()||"empty";}catch{}process.stderr.write("fault: "+(e.code||e.message)+"\\nstanding: "+st+"\\n");process.exit(${RELAY_UNREACHED_EXIT});});`,
  's.on("close",()=>process.exit(0));',
].join("");

/** One relay process: its argv (the docker exec, or a test's own node) and the environment it runs under. */
export interface RelaySpawn {
  readonly command: string;
  readonly args: readonly string[];
  readonly env?: NodeJS.ProcessEnv;
  /** This relay knocks on a waking house's early door: every line it carries says so. */
  readonly early?: true;
}

/** The same relay, knocking on the early door of a waking house. */
export const earlySpawn = (how: RelaySpawn): RelaySpawn => ({ ...how, args: [...how.args, "early"], early: true });

const children = new Set<ChildProcess>();

/**
 * Start one relay and wrap it as a socket: writes before ACK wait in order, `connect` fires on ACK, and a relay that ends
 * before ACK errors `ECONNREFUSED`, which every caller already reads as "no daemon holds the socket". It holds no half open, as
 * `net.createConnection` holds none: where the vessel hangs up the relay closes, so no caller tells the two dials apart.
 */
export type RelaySocket = RendezvousSocket & { place: string | null };

export function relaySocket(how: RelaySpawn, heard?: (stderr: string) => void): RelaySocket {
  const child = spawn(how.command, [...how.args], { stdio: ["pipe", "pipe", heard ? "pipe" : "ignore"], ...(how.env ? { env: how.env } : {}) });
  if (heard) { let said = ""; child.stderr!.on("data", (d: Buffer) => { said += d.toString("utf8"); }); child.once("close", () => heard(said)); }
  children.add(child);
  let ready = false;
  let hello = Buffer.alloc(0);
  const waiting: Buffer[] = [];
  const socket = new Duplex({
    allowHalfOpen: false,
    write(chunk: Buffer, _encoding, done) {
      if (ready) child.stdin!.write(chunk, () => done());
      else { waiting.push(chunk); done(); }
    },
    final(done) { child.stdin!.end(); done(); },
    read() { /* the relay's stdout pushes as it arrives */ },
    destroy(error, done) { try { child.stdin!.destroy(); child.kill(); } catch { /* already gone */ } done(error); },
  }) as RelaySocket;
  socket.place = null;
  child.stdout!.on("data", (chunk: Buffer) => {
    let rest = chunk;
    if (!ready) {
      hello = Buffer.concat([hello, rest]);
      if (hello[0] !== RELAY_ACK) { hello = Buffer.alloc(0); return; }
      if (hello.length < 1 + RELAY_KEY_BYTES) return;
      const key = hello.subarray(1, 1 + RELAY_KEY_BYTES).toString("latin1");
      socket.place = /^[0-9a-f]{64}$/i.test(key) ? `0x${key}` : null;
      ready = true;
      for (const held of waiting.splice(0)) child.stdin!.write(held);
      rest = hello.subarray(1 + RELAY_KEY_BYTES);
      queueMicrotask(() => socket.emit("connect"));
    }
    if (rest.length > 0) socket.push(rest);
  });
  child.stdin!.on("error", () => { /* the relay ended; its exit settles the socket */ });
  child.once("error", (error) => { children.delete(child); socket.destroy(error); });
  child.once("close", () => {
    children.delete(child);
    if (!ready) socket.destroy(Object.assign(new Error("the vessel's rendezvous answered nothing through the relay"), { code: "ECONNREFUSED" }));
    else socket.push(null);
  });
  return socket;
}

/** Wait for a relay socket's ACK: true where it connected, false where it ended first. */
export function relayReached(socket: RendezvousSocket): Promise<boolean> {
  return new Promise((resolve) => {
    socket.once("connect", () => resolve(true));
    socket.once("error", () => resolve(false));
    socket.once("close", () => resolve(false));
  });
}

/**
 * Seat the relay for this process from a probe that already reached the rendezvous: the first dial takes the probe's
 * own connection, each later one starts a fresh relay.
 */
export function seatRelay(how: RelaySpawn, probe: RelaySocket): void {
  seatDial(relayDial(how, probe), probe.place, how.early === true);
}

/**
 * The relay as a dial a caller holds itself (one call's door, never this process's seat): the first dial takes the probe's
 * own connection, each later one starts a fresh relay.
 */
export function relayDial(how: RelaySpawn, probe: RendezvousSocket): Dial {
  let first: RendezvousSocket | null = probe;
  return () => {
    if (first !== null) {
      const taken = first;
      first = null;
      // The probe already said connect; a caller listening for it hears it once more, on the next turn.
      queueMicrotask(() => taken.emit("connect"));
      return taken;
    }
    return relaySocket(how);
  };
}

/** End every relay this process still holds (an untaken probe included), so none keeps the process alive. */
export function releaseRelays(): void {
  for (const child of children) { try { child.stdin?.end(); child.kill(); } catch { /* already gone */ } }
  children.clear();
}
