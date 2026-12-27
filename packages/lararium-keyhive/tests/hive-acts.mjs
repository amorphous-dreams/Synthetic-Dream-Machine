/**
 * What one vessel under test can do, over whatever shelf and wire its home gives it: files and sockets for a process, IndexedDB and
 * message ports for a browser's worker. A wire keeps frames whole and in order: `{ send(bytes), hear(frame), closed(then), close() }`.
 */
import { ImmutableString } from "@automerge/automerge";
import { automergeSave } from "@lararium/mesh/automerge";
import { openRepo, parseAutomergeUrl } from "@lararium/mesh/automerge-repo";
import { hex, hexToBytes } from "@lararium/mesh/crypto";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { ProvenWire, wireKey } from "@lararium/mesh/proven-wire";
import { Hive } from "../dist/src/hive.js";
import { HiveBackend } from "../dist/src/hive-backend.js";

/** `size` random hex letters; the platform hands out at most 64 KiB of random bytes a call. */
const randomHex = (size) => { let said = ""; while (said.length < size) said += hex(crypto.getRandomValues(new Uint8Array(Math.min((size - said.length) / 2, 65536)))); return said; };

/** `rest`: the archive, the pieces, the folds, and the one word a vessel keeps beside them, its circle. */
export async function standVessel(seed, rest, weigh = async () => null) {
  const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(seed), rest: rest.archive });
  const faults = [], key = wireKey(new Uint8Array(32).fill(seed));
  if (key.id !== hive.id) throw new Error("the wire and the hive name this vessel apart");
  let circle = await rest.circle.read();
  const backend = new HiveBackend({ hive, get circle() { return circle; }, rest: rest.pieces, folds: rest.folds, locks: rest.locks, ...(rest.aside ? { aside: rest.aside } : {}), fault: (where, error) => faults.push(`${where.slice(0, 12)} ${error?.message ?? error}`) });
  const repo = openRepo({ backend }), docs = new Map();

  /** The proven wire says who speaks. */
  const wired = (channel, called) => {
    let link = null;
    const ports = {
      frame: (bytes) => channel.send(bytes),
      stood: (peer) => { link = { peer, send: (message) => wire.send(message) }; void backend.link(link); },
      heard: (message) => { void backend.trade.hear(link, message); },
      fell: () => { faults.push("a wire fell"); channel.close(); },
    };
    const wire = called ? ProvenWire.dial(key, called, ports) : ProvenWire.answer(key, ports);
    channel.hear((frame) => wire.hear(frame));
    channel.closed(() => { wire.shut(); if (link) void backend.unlink(link); });
  };

  /** "Not here yet" may turn, so a reader waits on the query and never on `find`, which gives up at the first such answer. */
  const ready = (url) => new Promise((r) => { const query = repo.query(url), look = (state) => { if (state.status === "ready") r(state.handle); }; query.subscribe(look); look(query.state()); });
  const doc = async (url) => docs.get(url) ?? docs.set(url, await ready(url)).get(url);
  const acts = {
    card: async () => hex(await hive.card()),
    meet: async (card) => hive.meet(hexToBytes(card)),
    circle: async (id) => { await rest.circle.write(id); circle = id; },
    hear: async (events) => hive.hear(events.map(hexToBytes)),
    events: async (who) => (await hive.eventsFor(who)).map(hex),
    seat: async (on, who, power) => { await hive.seat(on, who, power); await backend.news(); },
    create: async () => { const made = await repo.create({ words: {} }); docs.set(made.url, made); await repo.flush(); return { url: made.url, store: await rest.first() }; },
    /** Begin a document at a computed address, the same first change on every vessel. */
    begin: async (url) => { docs.set(url, await repo.import(automergeSave(pinnedDoc({ words: {} })), { docId: parseAutomergeUrl(url).documentId })); await repo.flush(); },
    carry: async (store) => backend.carry(store),
    write: async (url, from, count, size) => { const at = await doc(url); for (let n = from; n < from + count; n += 1) await at.change((d) => { d.words[`${seed}-${n}`] = "w".repeat(size); }); await repo.flush(); return count; },
    /** Save one text over and over, each time in new random words, the way a tiddler's text rests. */
    rewrite: async (url, times, size) => {
      const at = await doc(url);
      for (let n = 0; n < times; n += 1) await at.change((d) => { d.text = new ImmutableString(`${n} ${randomHex(size)}`); });
      await repo.flush();
      return at.heads().join();
    },
    /** Answers the text once the document stands at `heads`. */
    text: async (url, heads) => {
      const at = await doc(url);
      await new Promise((r) => { const look = () => { if (at.heads().join() === heads) { at.off("change", look); r(); } }; at.on("change", look); look(); });
      return at.doc().text.val;
    },
    read: async (url) => Object.keys((await doc(url)).doc().words).length,
    /** Answers once the document holds `count` words. */
    until: async (url, count) => {
      const at = await doc(url), size = () => Object.keys(at.doc().words).length;
      await new Promise((r) => { const look = () => { if (size() >= count) { at.off("change", look); r(); } }; at.on("change", look); look(); });
      return size();
    },
    faults: async () => faults,
    weight: weigh,
  };
  return { id: hive.id, backend, acts, wired };
}
