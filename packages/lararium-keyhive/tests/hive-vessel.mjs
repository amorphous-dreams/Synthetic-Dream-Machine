/**
 * One vessel as its own process: a hive, a document and a wire, over files alone. Its parent speaks one JSON line at a time on
 * stdin and reads one back. A killed process leaves whatever its files hold; the next one stands from them.
 */
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeSync } from "node:fs";
import { createServer, connect } from "node:net";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Repo } from "automerge-repo-3";
import { ProvenWire, wireKey } from "@lararium/mesh/proven-wire";
import { Hive } from "../dist/src/hive.js";
import { HiveBackend } from "../dist/src/hive-backend.js";

const [, , home, seed] = process.argv;
/** Written beside, flushed, then renamed over: a kill leaves the old bytes or the new ones. */
const rested = (path, bytes) => { const fd = openSync(`${path}.new`, "w"); writeSync(fd, bytes); fsyncSync(fd); closeSync(fd); renameSync(`${path}.new`, path); };
const shelf = (store) => { const dir = join(home, "pieces", store); mkdirSync(dir, { recursive: true }); return dir; };
const noted = (store) => join(home, "folds", store), archive = join(home, "archive");
mkdirSync(home, { recursive: true });

const hive = await Hive.open({
  seed: async () => new Uint8Array(32).fill(Number(seed)),
  rest: { read: async () => existsSync(archive) ? new Uint8Array(readFileSync(archive)) : null, swap: async (next) => rested(archive, next) },
});
const faults = [], key = wireKey(new Uint8Array(32).fill(Number(seed)));
if (key.id !== hive.id) throw new Error("the wire and the hive name this vessel apart");
let circle = existsSync(join(home, "circle")) ? readFileSync(join(home, "circle"), "utf8") : undefined;
const backend = new HiveBackend({
  hive, get circle() { return circle; },
  rest: {
    names: async (s) => readdirSync(shelf(s)).filter((n) => !n.endsWith(".new")),
    read: async (s, n) => existsSync(join(shelf(s), n)) ? new Uint8Array(readFileSync(join(shelf(s), n))) : null,
    write: async (s, n, piece) => rested(join(shelf(s), n), piece),
    drop: async (s) => rmSync(shelf(s), { recursive: true, force: true }),
  },
  folds: {
    read: async (s) => existsSync(noted(s)) ? readdirSync(noted(s)).filter((n) => !n.endsWith(".new")).map((n) => ({ name: n, ...JSON.parse(readFileSync(join(noted(s), n), "utf8")) })) : [],
    write: async (s, fold) => { mkdirSync(noted(s), { recursive: true }); rested(join(noted(s), fold.name), Buffer.from(JSON.stringify({ over: fold.over, holds: fold.holds }))); },
    drop: async (s) => rmSync(noted(s), { recursive: true, force: true }),
  },
  fault: (where, error) => faults.push(`${where.slice(0, 12)} ${error?.message ?? error}`),
});
const repo = new Repo({ backend });

/** Each frame carries four length bytes, and the proven wire says who speaks. */
function wired(socket, called) {
  let held = Buffer.alloc(0), link = null;
  const ports = {
    frame: (bytes) => { const head = Buffer.alloc(4); head.writeUInt32BE(bytes.length); socket.write(Buffer.concat([head, bytes])); },
    stood: (peer) => { link = { peer, send: (message) => wire.send(message) }; void backend.link(link); },
    heard: (message) => { void backend.trade.hear(link, message); },
    fell: () => { faults.push("a wire fell"); socket.destroy(); },
  };
  const wire = called ? ProvenWire.dial(key, called, ports) : ProvenWire.answer(key, ports);
  socket.on("data", (chunk) => {
    held = Buffer.concat([held, chunk]);
    while (held.length >= 4 && held.length >= 4 + held.readUInt32BE(0)) {
      const frame = Uint8Array.from(held.subarray(4, 4 + held.readUInt32BE(0))); held = held.subarray(4 + frame.length);
      wire.hear(frame);
    }
  });
  socket.on("error", () => {});
  socket.on("close", () => { wire.shut(); if (link) void backend.unlink(link); });
}

const docs = new Map();
/** "Not here yet" may turn, so a reader waits on the query and never on `find`, which gives up at the first such answer. */
const ready = (url) => new Promise((r) => { const query = repo.query(url), look = (state) => { if (state.status === "ready") r(state.handle); }; query.subscribe(look); look(query.state()); });
const doc = async (url) => docs.get(url) ?? docs.set(url, await ready(url)).get(url);
const acts = {
  card: async () => Buffer.from(await hive.card()).toString("hex"),
  meet: async (card) => hive.meet(Buffer.from(card, "hex")),
  circle: async (id) => { rested(join(home, "circle"), Buffer.from(id)); circle = id; },
  hear: async (events) => hive.hear(events.map((e) => Uint8Array.from(Buffer.from(e, "hex")))),
  events: async (who) => (await hive.eventsFor(who)).map((e) => Buffer.from(e).toString("hex")),
  seat: async (on, who, power) => { await hive.seat(on, who, power); await backend.news(); },
  create: async () => { const made = await repo.create({ words: {} }); docs.set(made.url, made); await repo.flush(); return { url: made.url, store: readdirSync(join(home, "pieces"))[0] }; },
  carry: async (store) => backend.carry(store),
  write: async (url, from, count, size) => { const at = await doc(url); for (let n = from; n < from + count; n += 1) await at.change((d) => { d.words[`${seed}-${n}`] = "w".repeat(size); }); await repo.flush(); return count; },
  read: async (url) => Object.keys((await doc(url)).doc().words).length,
  /** Answers once the document holds `count` words. */
  until: async (url, count) => {
    const at = await doc(url), size = () => Object.keys(at.doc().words).length;
    await new Promise((r) => { const look = () => { if (size() >= count) { at.off("change", look); r(); } }; at.on("change", look); look(); });
    return size();
  },
  listen: async () => new Promise((r) => { const server = createServer((socket) => wired(socket)).listen(0, "127.0.0.1", () => r(server.address().port)); }),
  dial: async (port, called) => { await new Promise((r, no) => { const socket = connect(port, "127.0.0.1", () => { wired(socket, called); r(); }); socket.once("error", no); }); },
  faults: async () => faults,
  weight: async () => ({ rss: Math.round(process.memoryUsage().rss / 2 ** 20), archive: readFileSync(archive).length }),
};
process.stdout.write(`${JSON.stringify({ id: hive.id })}\n`);
createInterface({ input: process.stdin }).on("close", () => process.exit(0)).on("line", (line) => {
  const { n, act, args } = JSON.parse(line);
  acts[act](...args).then((ok) => ({ n, ok: ok ?? null }), (error) => ({ n, no: String(error?.stack ?? error) })).then((answer) => process.stdout.write(`${JSON.stringify(answer)}\n`));
});
