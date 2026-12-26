/**
 * One vessel as its own process, over files and sockets. Its parent speaks one JSON line at a time on stdin and reads one back. A
 * killed process leaves whatever its files hold; the next one stands from them.
 */
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeSync } from "node:fs";
import { createServer, connect } from "node:net";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { standVessel } from "./hive-acts.mjs";

const [, , home, seed] = process.argv;
/** Written beside, flushed, then renamed over: a kill leaves the old bytes or the new ones. */
const rested = (path, bytes) => { const fd = openSync(`${path}.new`, "w"); writeSync(fd, bytes); fsyncSync(fd); closeSync(fd); renameSync(`${path}.new`, path); };
const shelf = (kind, store) => { const dir = join(home, kind, store); mkdirSync(dir, { recursive: true }); return dir; };
const names = (kind, store) => readdirSync(shelf(kind, store)).filter((n) => !n.endsWith(".new"));
const drop = (kind) => async (store) => rmSync(shelf(kind, store), { recursive: true, force: true });
const read = (path) => existsSync(path) ? new Uint8Array(readFileSync(path)) : null;
const archive = join(home, "archive"), circle = join(home, "circle"), locks = join(home, "locks");
const noted = () => existsSync(locks) ? JSON.parse(readFileSync(locks, "utf8")) : [];
mkdirSync(home, { recursive: true });

const { id, acts, wired } = await standVessel(Number(seed), {
  archive: { read: async () => read(archive), swap: async (next) => rested(archive, next) },
  pieces: { names: async (s) => names("pieces", s), read: async (s, n) => read(join(shelf("pieces", s), n)), write: async (s, n, piece) => rested(join(shelf("pieces", s), n), piece), drop: drop("pieces") },
  folds: { read: async (s) => names("folds", s).map((n) => JSON.parse(readFileSync(join(shelf("folds", s), n), "utf8"))), write: async (s, fold) => rested(join(shelf("folds", s), fold.name), Buffer.from(JSON.stringify(fold))), drop: drop("folds") },
  locks: { all: async () => noted(), add: async (store, lock) => rested(locks, Buffer.from(JSON.stringify([...noted(), [store, lock]]))) },
  circle: { read: async () => existsSync(circle) ? readFileSync(circle, "utf8") : undefined, write: async (named) => rested(circle, Buffer.from(named)) },
  first: async () => readdirSync(join(home, "pieces"))[0],
}, async () => ({ rss: Math.round(process.memoryUsage().rss / 2 ** 20), archive: readFileSync(archive).length }));

/** A socket carries bytes, so each frame takes four length bytes before it. */
const framed = (socket) => ({
  send: (bytes) => { const head = Buffer.alloc(4); head.writeUInt32BE(bytes.length); socket.write(Buffer.concat([head, bytes])); },
  hear: (frame) => {
    let held = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      held = Buffer.concat([held, chunk]);
      while (held.length >= 4 && held.length >= 4 + held.readUInt32BE(0)) { const whole = Uint8Array.from(held.subarray(4, 4 + held.readUInt32BE(0))); held = held.subarray(4 + whole.length); frame(whole); }
    });
  },
  closed: (then) => { socket.on("error", () => {}); socket.on("close", then); },
  close: () => socket.destroy(),
});
acts.listen = async () => new Promise((r) => { const server = createServer((socket) => wired(framed(socket))).listen(0, "127.0.0.1", () => r(server.address().port)); });
acts.dial = async (port, called) => new Promise((r, no) => { const socket = connect(port, "127.0.0.1", () => { wired(framed(socket), called); r(); }); socket.once("error", no); });

process.stdout.write(`${JSON.stringify({ id })}\n`);
createInterface({ input: process.stdin }).on("close", () => process.exit(0)).on("line", (line) => {
  const { n, act, args } = JSON.parse(line);
  acts[act](...args).then((ok) => ({ n, ok: ok ?? null }), (error) => ({ n, no: String(error?.stack ?? error) })).then((answer) => process.stdout.write(`${JSON.stringify(answer)}\n`));
});
