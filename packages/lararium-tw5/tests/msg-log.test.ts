/**
 * msg-log — the log graph's law, read with no wiki booted: a stream's root and entry titles, the note's one line, the
 * heads (no clock), and the inbox (seen by direct naming in `caused-by`; a stream and an address read a pet, never `#<n>`).
 *
 * Meme: lar:///engine.msg.lands
 */
import { describe, test, expect } from "vitest";
import { ASH_READY, CLUE_STATES, STREAM_STAGE, addressedTo, clueOf, clueStateOf, cluesOf, contactsOf, entryOf, entryTitleOf, headsOf, inboxOf, settledOf, streamRootOf, type StreamEntry } from "../src/msg-log.js";
import { NOTE_MAX, isAddress, isBearing, noteFault, pointerOf, readStream, slugOf, type Pointer } from "../src/breath-grammar.js";
import { birthHashOf } from "../src/msg-verbs.js";
import { bareHashOf, pointerStands, recordHashOf } from "../src/pointer-stands.js";

const entry = (title: string, stream: string, more: Partial<Omit<StreamEntry, "title" | "stream">> = {}): StreamEntry =>
  ({ title, stream, prev: more.prev ?? null, causedBy: more.causedBy ?? [], to: more.to ?? null });

describe("a stream's titles", () => {
  test("RED: a stream name reads its Spirit's pet alone, and every parser refuses a #; its root and entries land under the stage root, three path segments and a two-segment stage path", () => {
    expect(readStream("lares-alpha")).toEqual({ pet: "lares-alpha" });
    for (const bad of ["lares-alpha#00003", "skein#1", "Lares", "skein#", "#1", "skein 1", "skein#1#2", ""]) expect(readStream(bad), bad).toBeNull();
    expect(() => streamRootOf("lares-alpha#00003")).toThrow(/stream-malformed/);
    expect(streamRootOf("lares-alpha")).toBe(`${STREAM_STAGE}lares-alpha`);
    expect(entryTitleOf("skein", "0a1b2c3d", "built")).toBe(`${STREAM_STAGE}skein-0a1b2c3d-built`);
    const path = entryTitleOf("skein", "0a1b2c3d", "built").replace("lar:///ha.ka.ba/", "").split("/");
    expect(path).toHaveLength(3);
    expect(entryTitleOf("skein", "0a1b2c3d", "built").startsWith("lar:///ha.ka.ba/memory/stream/")).toBe(true);
  });

  test("RED: a bearing reads a three-term ha.ka.ba root, bare or under a lar: URI; a two- or four-term root reads none", () => {
    for (const ok of ["spirit.names.drop-the-hash", "lar:///spirit.names.drop-the-hash/slice-1", "lar://mara:operator@crossroads/council.options.cuts", "lar:///ha.ka.ba/shrine/spirit/x#/kulana"]) expect(isBearing(ok), ok).toBe(true);
    for (const bad of ["spirit.names", "a.b.c.d", "skein", "Spirit.Names.Drop", "", "lar:///a.b"]) expect(isBearing(bad), bad).toBe(false);
  });

  test("a slug takes the first words, lowercase and hyphen-joined, and never stands empty", () => {
    expect(slugOf("Decided: library.oracle.speaks!")).toBe("decided-library-oracle-speaks");
    expect(slugOf("one two three four five six seven")).toBe("one-two-three-four-five-six");
    expect(slugOf("—")).toBe("msg");
    expect(slugOf("a".repeat(80))).toBe("msg");
  });

  test("RED: the one key reads (from, caused-by in canonical order, to, the whole words): a braid named in any order keys alike; new words key anew", () => {
    const key = { from: "lar:///ha.ka.ba/shrine/spirit/skein", causedBy: ["b", "a"], to: "tern", words: "built" };
    expect(birthHashOf(key)).toMatch(/^[0-9a-f]{8}$/);
    expect(birthHashOf({ ...key, causedBy: ["a", "b", "a"] })).toBe(birthHashOf(key));
    expect(birthHashOf({ ...key, words: "built\nand the floor ran it" })).not.toBe(birthHashOf(key));
    expect(birthHashOf({ ...key, causedBy: ["a"] })).not.toBe(birthHashOf(key));
    expect(birthHashOf({ ...key, from: "lar:///ha.ka.ba/shrine/spirit/kite" })).not.toBe(birthHashOf(key));
    expect(birthHashOf({ ...key, to: null })).not.toBe(birthHashOf(key));
  });

  test("a note holds one line of 300 characters or fewer, never blank", () => {
    expect(NOTE_MAX).toBe(300);
    expect(noteFault("a".repeat(300))).toBeNull();
    expect(noteFault("a".repeat(301))).toBe("note-too-long");
    expect(noteFault("two\nlines")).toBe("note-one-line");
    expect(noteFault("  ")).toBe("note-needed");
  });

  test("RED: an address names a Spirit by its pet or a repository's branch, never an instance", () => {
    for (const ok of ["lares-alpha", "skein"]) expect(isAddress(ok), ok).toBe(true);
    for (const bad of ["Lares Alpha", "lares-alpha#", "lares-alpha#00003", "skein#1", "a#b#c", ""]) expect(isAddress(bad), bad).toBe(false);
    for (const ok of ["github.com/amorphous-dreams/Synthetic-Dream-Machine@develop", "github.com/o/r@spirit/collapse5"]) expect(isAddress(ok), ok).toBe(true);
    for (const bad of ["github.com/o/r", "github.com/o@develop", "github.com/o/r@", "github.com/o/r@a b"]) expect(isAddress(bad), bad).toBe(false);
  });
});

describe("the log graph", () => {
  test("cross-pet replies clear only the recipient's inbox and preserve both heads", () => {
    const sent = entryOf("alpha-entry", { stream: "alpha", bearing: "a.b.c", note: "hello", to: "beta" })!;
    const before = [sent];
    expect(inboxOf(before, before, "beta")).toEqual([sent.title]);
    expect(inboxOf(before, before, "alpha")).toEqual([]);
    expect(inboxOf(before, before, "gamma")).toEqual([]);
    const reply = entryOf("beta-entry", { stream: "beta", bearing: "d.e.f", note: "heard", "caused-by": sent.title })!;
    const after = [sent, reply];
    expect(inboxOf(after, after, "beta")).toEqual([]);
    expect(inboxOf(after, after, "alpha")).toEqual([]);
    expect(inboxOf(after, after, "gamma")).toEqual([]);
    expect(headsOf(after, after, "alpha")).toEqual([sent.title]);
    expect(headsOf(after, after, "beta")).toEqual([reply.title]);
    expect(reply.causedBy).toEqual([sent.title]);
  });

  test("an entry carries a stream and a note; a stream's root carries no note and reads as no entry", () => {
    expect(entryOf("t", { stream: "skein", note: "n", prev: "p", "caused-by": "a [[b c]]", to: "lares-alpha" })).toEqual({ title: "t", stream: "skein", prev: "p", causedBy: ["a", "b c"], to: "lares-alpha" });
    expect(entryOf("root", { stream: "skein", seat: "claude-code" })).toBeNull();
    expect(entryOf("plain", { text: "no stream" })).toBeNull();
  });

  test("RED: heads read the entries no entry of their own stream names as prev; a fork shows two, and another stream's prev names nothing", () => {
    const all = [
      entry("a", "s"), entry("b", "s", { prev: "a" }), entry("c", "s", { prev: "a" }),
      entry("x", "t", { prev: "b" }),
    ];
    expect(headsOf(all, all, "s")).toEqual(["b", "c"]);
    expect(headsOf(all, all)).toEqual(["b", "c", "x"]);
    expect(headsOf(all.slice(0, 1), all, "s")).toEqual([]);
  });

  test("RED: the inbox reads entries addressed to the reader that no entry the reader writes names directly in caused-by", () => {
    const x = entry("x", "skein", { to: "lares-alpha" });
    const y = entry("y", "skein", { to: "lares-alpha" });
    const z = entry("z", "skein", { to: "tern" });
    const reply = entry("r", "lares-alpha", { causedBy: ["x"] });
    const indirect = entry("i", "lares-alpha", { causedBy: ["r"] });
    expect(inboxOf([x, y, z], [x, y, z], "lares-alpha")).toEqual(["x", "y"]);
    expect(inboxOf([x, y, z, reply], [x, y, z, reply], "lares-alpha")).toEqual(["y"]);
    expect(inboxOf([x, y, z], [x, y, z], "tern")).toEqual(["z"]);
    // Seen reads direct naming alone, never a walk: a reply to the reply leaves y unseen.
    expect(inboxOf([y, indirect], [y, indirect, reply], "lares-alpha")).toEqual(["y"]);
    expect(addressedTo(null, "lares-alpha")).toBe(false);
    // No instance reads: a `#` address reaches no reader, and no reader reads as one.
    expect(addressedTo("lares-alpha#3", "lares-alpha")).toBe(false);
  });

  test("RED: a pet's inbox holds a letter sent to its shrine or to one of its streams, on any island, and no other pet's", () => {
    const shrine = "lar:///ha.ka.ba/shrine/spirit/lares-alpha";
    const toStream = entry("s", "tern", { to: `${shrine}/sea-glass.refines.the-house` });
    const toShrine = entry("h", "tern", { to: shrine });
    const placed = entry("p", "tern", { to: "lar://forge/ha.ka.ba/shrine/spirit/lares-alpha/house.forges.forgetting" });
    const other = entry("o", "tern", { to: "lar:///ha.ka.ba/shrine/spirit/lares-alpha-two/a.b.c" });
    const deeper = entry("d", "tern", { to: `${shrine}/a.b.c/ah/12345678` });
    const all = [toStream, toShrine, placed, other, deeper];
    expect(inboxOf(all, all, "lares-alpha")).toEqual(["h", "p", "s"]);
    // A reply from the pet's one stream names the letter, and it leaves the inbox as a bare-pet letter does.
    const reply = entry("r", "lares-alpha", { causedBy: ["s"] });
    expect(inboxOf(all, [...all, reply], "lares-alpha")).toEqual(["h", "p"]);
    // The other way stays closed: a stream address reads no bare-pet letter as its own.
    expect(addressedTo("lares-alpha", `${shrine}/sea-glass.refines.the-house`)).toBe(false);
  });

  test("a repository branch reads as an address; its inbox holds the heads no entry of any stream names in caused-by (talos-gates)", () => {
    const repo = "github.com/amorphous-dreams/Synthetic-Dream-Machine@develop";
    expect(isAddress(repo)).toBe(true);
    for (const bad of ["github.com/owner@develop", "github.com/o/r", "Host/o/r@b", "host/o/r@b", "github.com/o/r@"]) expect(isAddress(bad), bad).toBe(false);
    // a group's subgroup and a port read too (a self-hosted origin carries both)
    for (const ok of ["git.example.org/group/sub/game@main", "git.example.org:2222/o/r@main"]) expect(isAddress(ok), ok).toBe(true);
    const head = entry("h", "skein", { to: repo });
    const other = entry("o", "tern", { to: `${repo.slice(0, -"develop".length)}main` });
    const verdict = entry("v", "lares-alpha", { to: "skein", causedBy: ["h"] });
    expect(inboxOf([head, other], [head, other], repo)).toEqual(["h"]);
    // the verdict names the head from the wave runner's stream: no stream writes as the repository, so any naming reads seen
    expect(inboxOf([head, other, verdict], [head, other, verdict], repo)).toEqual([]);
    expect(addressedTo(repo, "skein")).toBe(false);
  });
});

describe("hum's fold: the settled entries (landing 17)", () => {
  test("RED: an entry settles once its stream moved past it, its addressee named it in caused-by, and no unseen entry still answers it", () => {
    // skein wakes forked off the summoner's head (caused-by), works, and hands back on the summoner's stream, to the summoner.
    const head = entry("h", "lares-alpha");
    const fork = entry("f", "skein", { causedBy: ["h"] });
    const work = entry("w", "skein", { prev: "f" });
    const last = entry("l", "skein", { prev: "w" });
    const back = entry("b", "lares-alpha", { prev: "h", to: "lares-alpha", causedBy: ["l"] });
    const all = [head, fork, work, last, back];
    // The heads (l, b) stay; f and w settle: no `to` asks a reader, and the hand-back that answers l stands apart from them.
    expect(settledOf(all, all, "skein")).toEqual(["f", "w"]);
    // h answers nothing unseen once the stream moves past it; b still waits on its reader, so a reply settles it.
    expect(settledOf(all, all, "lares-alpha")).toEqual(["h"]);
    const seen = entry("s", "lares-alpha", { prev: "b", causedBy: ["b"] });
    expect(settledOf([...all, seen], [...all, seen], "lares-alpha")).toEqual(["b", "h"]);
  });

  test("RED: an unseen entry answering one holds it, and an unread msg never settles", () => {
    const asked = entry("a", "skein");
    const next = entry("n", "skein", { prev: "a" });
    const answer = entry("q", "tern", { causedBy: ["a"], to: "skein" });
    expect(settledOf([asked, next, answer], [asked, next, answer], "skein")).toEqual([]);
    const read = entry("r", "skein", { prev: "n", causedBy: ["q"] });
    expect(settledOf([asked, next, answer, read], [asked, next, answer, read], "skein")).toEqual(["a", "n"]);
    // A msg to tern that tern never named in caused-by stays unsettled, though its own stream moved past it.
    const sent = entry("t", "skein", { prev: "r", to: "tern" });
    const after = entry("u", "skein", { prev: "t" });
    const all = [asked, next, answer, read, sent, after];
    expect(settledOf(all, all, "skein")).toEqual(["a", "n", "r"]);
    expect(ASH_READY).toBe("ash-ready");
  });
});

describe("the clue view: open, contacted, moot (comms-ux-enacts, the clue view)", () => {
  const fields = (stream: string, more: Record<string, string> = {}): Record<string, string> => ({ stream, note: "n", ...more });

  test("a clue carries a stream entry's drift-ward beside its about; an entry missing either reads as no clue", () => {
    const clue = clueOf("c", fields("skein", { about: "lar:///ha.ka.ba/x@sha256-ab", "drift-ward": "the floor never ran it" }));
    expect(clue).toMatchObject({ about: "lar:///ha.ka.ba/x@sha256-ab", ward: "the floor never ran it", entry: { title: "c", stream: "skein" } });
    expect(clueOf("c", fields("skein", { about: "lar:///ha.ka.ba/x@sha256-ab" }))).toBeNull();
    expect(clueOf("c", fields("skein", { "drift-ward": "w" }))).toBeNull();
    expect(clueOf("root", { stream: "skein", about: "x", "drift-ward": "w" })).toBeNull();
    expect(CLUE_STATES).toEqual(["open", "contacted", "moot"]);
  });

  test("a pointer splits on its last @ whose tail holds no slash; a session form's authority keeps its own @", () => {
    expect(pointerOf("lar:///ha.ka.ba/x@sha256-ab")).toEqual({ title: "lar:///ha.ka.ba/x", hash: "sha256-ab" });
    expect(pointerOf("lar:///ha.ka.ba/x")).toEqual({ title: "lar:///ha.ka.ba/x", hash: null });
    expect(pointerOf("lar://mara:operator@crossroads/a.b.c")).toEqual({ title: "lar://mara:operator@crossroads/a.b.c", hash: null });
    expect(pointerOf("lar:///x@")).toEqual({ title: "lar:///x@", hash: null });
    expect(bareHashOf("card:sha256-ab")).toBe("sha256-ab");
    expect(bareHashOf("partial:#/a:sha256:cd")).toBe("sha256:cd");
    expect(bareHashOf("partial:p2:sha256:cd")).toBe("sha256:cd");
  });

  test("RED: open while no entry names it and its pin stands; contacted once an entry names it in caused-by; moot once the pin moves, never by a clock", () => {
    const c1 = clueOf("c1", fields("skein", { about: "T@h1", "drift-ward": "w1" }))!;
    const c2 = clueOf("c2", fields("skein", { prev: "c1", about: "T@h0", "drift-ward": "w2" }))!;
    const c3 = clueOf("c3", fields("tern", { about: "U@h9", "drift-ward": "w3" }))!;
    const reply = entry("r", "lares-alpha", { causedBy: ["c1"] });
    const all = [c1.entry, c2.entry, c3.entry, reply];
    const stands = (p: Pointer): boolean => (p.title === "T" && p.hash === "h1") || (p.title === "U" && p.hash === "h9");
    const clues = [c1, c2, c3];
    expect(cluesOf(clues, all, "open", stands)).toEqual(["c3"]);
    expect(cluesOf(clues, all, "contacted", stands)).toEqual(["c1"]);
    expect(cluesOf(clues, all, "moot", stands)).toEqual(["c2"]);
    expect(contactsOf(c1, all)).toEqual(["r"]);
    // A contact outranks a moved pin: the result stands in the history whatever the pointer did since.
    expect(clueStateOf(c1, all, () => false)).toBe("contacted");
    // A narrowing: a stream, an about title (its pin left off).
    expect(cluesOf(clues, all, "open", () => true, { stream: "skein" })).toEqual(["c2"]);
    expect(cluesOf(clues, all, "open", () => true, { stream: "tern" })).toEqual(["c3"]);
    expect(cluesOf(clues, all, "open", () => true, { about: "T@whatever" })).toEqual(["c2"]);
    // CONTROL: with no reply, c1 reads open.
    expect(cluesOf(clues, all.slice(0, 3), "open", stands)).toEqual(["c1", "c3"]);
  });

  test("RED: a pin holds while its title stands and hashes as named; a moved field or a missing title reads it moved", () => {
    const record = { title: "T", text: "body", tags: "a" };
    const wiki = { getTiddler: (title: string) => (title === "T" ? { fields: { ...record, "$origin-bag": "lar:///bag/x" } } : undefined) };
    const hash = recordHashOf(record);
    expect(pointerStands(wiki, { title: "T", hash })).toBe(true);
    expect(pointerStands(wiki, { title: "T", hash: `card:${hash}` })).toBe(true);
    expect(pointerStands(wiki, { title: "T", hash: recordHashOf({ ...record, text: "older" }) })).toBe(false);
    expect(pointerStands(wiki, { title: "T", hash: null })).toBe(true);
    expect(pointerStands(wiki, { title: "gone", hash: null })).toBe(false);
  });
});
