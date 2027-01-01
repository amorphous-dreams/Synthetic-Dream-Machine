/**
 * floor-status-lines -- `lares vessel floor status` prints both truths for every place: the founding record beside the
 * seed (offered) and the floor pin, ratchet by ratchet (D1, shore recommendation 8). A place in no Nexus charter prints
 * that part and names the Nexus refusal on its own line; the read still answers. Each drift reads as its own entry; an unread
 * one says so, never a silent zero.
 */
import { afterAll, describe, expect, test } from "vitest";
import type { GenesisRatchet, RatchetDifference } from "@lararium/mesh/genesis-compare";
import { readFloorDrifts } from "@lararium/node";
import { frameCarrier } from "@lararium/memetic-frame";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { floorSettleAsk, foldedSettle, floorSettledLine, floorStatusLines, readFloorStatus, type FloorDoors } from "../src/commands/floor.js";

const same = (r: GenesisRatchet): RatchetDifference => ({ ratchet: r, record: "x", other: "x", reading: "same" });
const record = { engine: "1".repeat(64), grammar: "2".repeat(64), lararium: "4".repeat(64), plugins: "3".repeat(64), floor: "f".repeat(64) };

describe("the floor status lines", () => {
  test("RED: a charterless place prints the founding record, the seed (offered), the floor pin's absence and the Nexus refusal by name", () => {
    const lines = floorStatusLines({
      genesis: {
        record,
        seed: { cid: "c".repeat(64), ratchets: (["engine", "plugins", "floor"] as const).map(same).concat([{ ratchet: "grammar", record: "a", other: "b", reading: "moved" }]) },
        floorPin: null,
        line: "",
      },
      nexusRefused: { refusal: "floor-no-charter", message: "this vessel stands in no Nexus charter, so it holds no floor pin past genesis" },
    });
    expect(lines[0]).toBe("floor status");
    expect(lines).toContain(`  founding record: engine ${record.engine} · grammar ${record.grammar} · lararium ${record.lararium} · plugins ${record.plugins} · floor ${record.floor}`);
    expect(lines).toContain(`  seed (offered):  ${"c".repeat(64)} — a newer seed waits: engine same · plugins same · the seed's floor same · grammar moved; the founding record keeps serving`);
    expect(lines).toContain("  floor pin:       none (no Nexus charter; the founding record's genesis floor serves)");
    expect(lines).toContain("  nexus:           refused floor-no-charter — this vessel stands in no Nexus charter, so it holds no floor pin past genesis");
  });

  test("CONTROL: a chartered place prints the pin per ratchet and the Nexus part as before", () => {
    const lines = floorStatusLines({
      nexus: "aid-of-the-nexus", pinned: { kind: "floor-pin", nexus: "aid-of-the-nexus", release: null, manifest: "f".repeat(64) }, pinSource: "genesis",
      board: "absent", newest: null, heads: [], descends: null, fastForward: false, path: [], refused: [],
      genesis: {
        record,
        seed: { cid: "c".repeat(64), ratchets: (["engine", "grammar", "lararium", "plugins", "floor"] as const).map(same) },
        floorPin: { manifestCid: "f".repeat(64), ratchets: (["engine", "grammar", "lararium", "plugins", "floor"] as const).map(same) },
        line: "",
      },
    } as never);
    expect(lines).toContain(`  seed (offered):  ${"c".repeat(64)} — same on every ratchet`);
    expect(lines).toContain(`  floor pin:       ${"f".repeat(64)} — engine same · grammar same · lararium same · plugins same · floor same`);
    expect(lines).toContain("floor status · nexus aid-of-the-nexus");
    expect(lines.some((l) => l.startsWith("  pinned:  "))).toBe(true);
    expect(lines.some((l) => l.startsWith("  nexus:           refused"))).toBe(false);
  });
});

describe("an unread founding record", () => {
  test("RED: the status prints the founding record unread with its reason, and no ratchet words", () => {
    const lines = floorStatusLines({
      genesis: { record: { engine: null, grammar: null, lararium: null, plugins: null, floor: null }, seed: null, floorPin: null, line: "", unread: "the fold refused a blob entry" },
      nexusRefused: { refusal: "floor-no-charter", message: "no charter" },
    });
    expect(lines).toContain("  founding record: unread here (the fold refused a blob entry)");
    expect(lines.some((l) => l.startsWith("  seed (offered):"))).toBe(false);
  });
});

describe("the four drifts, each by its own word, and the one card", () => {
  const driftedStatus = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
    genesis: { record, seed: { cid: "c".repeat(64), ratchets: (["engine", "plugins", "grammar"] as const).map(same).concat([{ ratchet: "floor", record: "a", other: "b", reading: "moved" }]) }, floorPin: null, line: "" },
    nexusRefused: { refusal: "floor-no-charter", message: "no charter" },
    floorShadow: null, ...over,
  });
  const doorsOver = (status: () => Record<string, unknown>, puts: Array<{ title: string; text: string; fields: Record<string, string> }>): FloorDoors => ({
    status: async () => status(),
    lag: async () => ({ lag: { wikis: "/co/wikis", benches: [{ slug: "notes", planned: ["lar:///ha.ka.ba/notes/x"] }], benchLag: 1 } }),
    vessel: async () => "0xvessel",
    putCard: async (card) => { const again = puts.some((p) => p.text === card.text && p.title === card.title); puts.push({ title: card.title, text: card.text, fields: { ...card.fields } }); return { decision: again ? "noop" : "put" }; },
  });

  test("RED: each drift reads as its own entry; the seed's floor never reads as the canon floor, and every entry names a runnable next line", async () => {
    const puts: Array<{ title: string; text: string; fields: Record<string, string> }> = [];
    const s = await readFloorStatus({}, doorsOver(() => driftedStatus(), puts));
    expect(s.drifts!.map((r) => r.word)).toEqual(["disk lag", "working ahead", "seed offer", "shadow tally"]);
    expect(s.drifts!.find((r) => r.word === "seed offer")).toMatchObject({ state: "drifts", carriers: ["the seed's floor"], next: "lares vessel floor seed" });
    expect(s.drifts!.find((r) => r.word === "disk lag")).toMatchObject({ state: "drifts", count: 1, carriers: ["lar:///ha.ka.ba/notes/x"], next: "lares wear <N>", act: "cure" });
    const text = floorStatusLines(s).join("\n");
    expect(text).not.toMatch(/(?<!seed's )floor moved/);
    expect(text).toContain("the seed's floor moved");
    for (const r of s.drifts!) expect(r.next).toMatch(/^lares /);
  });

  test("RED: --grain narrows to one drift's entries; lag carries disk lag and working ahead", async () => {
    const s = await readFloorStatus({}, doorsOver(() => driftedStatus(), []));
    const seed = floorStatusLines(s, "seed");
    expect(seed.some((l) => l.includes("seed offer"))).toBe(true);
    expect(seed.some((l) => l.includes("disk lag"))).toBe(false);
    expect(floorStatusLines(s, "lag").filter((l) => /disk lag|working ahead/.test(l))).toHaveLength(2);
    expect(floorStatusLines(s, "shadow").some((l) => l.includes("shadow tally"))).toBe(true);
  });

  test("RED: the card lands once per (vessel, Nexus): a second read puts the same bytes, a new cause re-arms it, a level reading voids its entry", async () => {
    const puts: Array<{ title: string; text: string; fields: Record<string, string> }> = [];
    let status = driftedStatus();
    const doors = doorsOver(() => status, puts);
    const first = await readFloorStatus({}, doors);
    const second = await readFloorStatus({}, doors);
    expect(first.card).toMatchObject({ decision: "put", state: "armed" });
    expect(second.card).toMatchObject({ decision: "noop" });
    expect(puts[0]).toEqual(puts[1]);
    expect(puts[0]!.title).toMatch(/^lar:\/\/\/ha\.ka\.ba\/memory\/state\/floor-[0-9a-f]{12}$/);
    expect(puts[0]!.text).toContain("seed offer");
    expect(puts[0]!.text).toContain("read with `lares vessel floor seed`");
    const seedOf = (ratchets: RatchetDifference[]) => ({ genesis: { record, seed: { cid: "c".repeat(64), ratchets }, floorPin: null, line: "" } });
    status = driftedStatus(seedOf((["engine", "plugins"] as const).map(same).concat([{ ratchet: "grammar", record: "a", other: "b", reading: "moved" }, { ratchet: "floor", record: "a", other: "b", reading: "moved" }])));
    await readFloorStatus({}, doors);
    expect(puts[2]!.fields["floor-cause"]).not.toBe(puts[0]!.fields["floor-cause"]);
    expect(puts[2]!.title).toBe(puts[0]!.title);
    status = driftedStatus(seedOf((["engine", "grammar", "lararium", "plugins", "floor"] as const).map(same)));
    await readFloorStatus({}, doors);
    expect(puts[3]!.text).not.toContain("seed offer");
  });

  test("CONTROL: a door that refuses the card never fails the read; the entries still print and the card names why it stands unwritten", async () => {
    const doors: FloorDoors = { ...doorsOver(() => driftedStatus(), []), putCard: async () => ({ decision: "unwritten", why: "no daemon answers" }) };
    const s = await readFloorStatus({}, doors);
    expect(s.drifts).toHaveLength(4);
    expect(floorStatusLines(s).join("\n")).toContain("(unwritten: no daemon answers)");
    // The live door names a runnable cure beside the raw refusal.
    const { LIVE_FLOOR_DOORS } = await import("../src/commands/floor.js");
    const refused = await LIVE_FLOOR_DOORS.putCard({ title: "t", text: "x", fields: {}, tiddlers: [] });
    expect(refused.decision).toBe("unwritten");
    expect(refused.why).toContain("`lares vessel stand`");
    expect(refused.why).toContain("`lares vessel floor status`");
  });

  test("RED: a shadow tally no boot read clean reads unread; a corrupt file says so, apart from an absent one", async () => {
    const tally = (c: number, u: number) => ({ current: { floor: "f".repeat(64), cleanBoots: c, mismatchBoots: 0, unreadBoots: u, firstMismatch: null }, prior: [] });
    for (const t of [tally(0, 4), tally(0, 0)]) {
      const s = await readFloorStatus({}, doorsOver(() => driftedStatus({ floorShadow: t }), []));
      expect(s.drifts!.find((r) => r.word === "shadow tally")!.state).toBe("unread");
    }
    const clean = await readFloorStatus({}, doorsOver(() => driftedStatus({ floorShadow: tally(3, 0) }), []));
    expect(clean.drifts!.find((r) => r.word === "shadow tally")!.state).toBe("level");
    const corrupt = await readFloorStatus({}, doorsOver(() => driftedStatus({ floorShadow: null, floorShadowWhy: "floor-shadow.json will not read (bad json)" }), []));
    expect(corrupt.drifts!.find((r) => r.word === "shadow tally")!.detail).toContain("corrupt");
    const absent = await readFloorStatus({}, doorsOver(() => driftedStatus({ floorShadow: null }), []));
    expect(absent.drifts!.find((r) => r.word === "shadow tally")!.detail).not.toContain("corrupt");
  });

  test("RED: the not-yet-counted working-ahead entry stays out of the state fold, so a healthy vessel's card reads level", async () => {
    const level = driftedStatus({
      genesis: { record, seed: { cid: "c".repeat(64), ratchets: (["engine", "grammar", "lararium", "plugins", "floor"] as const).map(same) }, floorPin: null, line: "" },
      floorShadow: { current: { floor: "f".repeat(64), cleanBoots: 2, mismatchBoots: 0, unreadBoots: 0, firstMismatch: null }, prior: [] },
    });
    const puts: Array<{ title: string; text: string; fields: Record<string, string> }> = [];
    const doors = { ...doorsOver(() => level, puts), lag: async () => ({ lag: { wikis: "/co/wikis", benches: [], benchLag: 0 } }) };
    const s = await readFloorStatus({}, doors);
    expect(s.card).toMatchObject({ state: "level" });
    expect(puts[0]!.text).toContain("Not yet counted: working ahead");
  });

  test("RED: the card's text and cause carry no volatile counts or absolute paths: a same-cause reread answers noop; next lines name read with / cure with, and the lay preview first", async () => {
    const tally = (u: number) => ({ current: { floor: "f".repeat(64), cleanBoots: 0, mismatchBoots: 1, unreadBoots: u, firstMismatch: { manifest: "f".repeat(64), moved: [{ field: "engine" as const, floor: "a", island: "b" }] } }, prior: [] });
    const puts: Array<{ title: string; text: string; fields: Record<string, string> }> = [];
    let u = 1;
    const doors = doorsOver(() => driftedStatus({ floorShadow: tally(u) }), puts);
    await readFloorStatus({}, doors); u = 7;
    const again = await readFloorStatus({}, doors);
    expect(again.card!.decision).toBe("noop");
    expect(puts[0]).toEqual(puts[1]);
    expect(puts[0]!.text).not.toContain("/co/wikis");
    expect(puts[0]!.text).toContain("cure with `lares wear <N>`");
    expect(puts[0]!.text).not.toContain("--yes");
    const lines = floorStatusLines(await readFloorStatus({}, doors)).join("\n");
    expect(lines).toContain("read with: lares vessel read");
  });

  test("RED: the card's title never stands in canon's lares namespace, where an offer or a promote could carry it", async () => {
    const puts: Array<{ title: string; text: string; fields: Record<string, string> }> = [];
    await readFloorStatus({}, doorsOver(() => driftedStatus({ nexus: "aid" }), puts));
    expect(puts[0]!.title).toMatch(/^lar:\/\/\/ha\.ka\.ba\/memory\/state\/floor-[0-9a-f]{12}-[0-9a-f]{12}$/);
    for (const canon of ["lares", "lararium", "crossroads"]) expect(puts[0]!.title.startsWith(`lar:///ha.ka.ba/${canon}/`)).toBe(false);
  });
});

describe("the seed offer entry names each moved ratchet's stance (follow-lei S0)", () => {
  const moved = (r: GenesisRatchet): RatchetDifference => ({ ratchet: r, record: "a", other: "b", reading: "moved" });
  const seedEntry = (ratchets: RatchetDifference[]) => readFloorDrifts({ seed: { cid: "c".repeat(64), ratchets }, shadow: null, lag: undefined })
    .find((r) => r.word === "seed offer")!;

  test("skins read offer and the engine reads held, each with its own next action", () => {
    const entry = seedEntry([moved("engine"), moved("grammar"), moved("lararium"), same("plugins"), moved("floor")]);
    expect(entry.detail).toContain("offer: grammar, lararium, the seed's floor follow at the next boot by themselves");
    expect(entry.detail).toContain("held (engine): this Nexus's cadence threshold offers its engine, never the kahu quorum and never a seed");
    expect(entry.detail).toContain("lares vessel floor seed");
    expect(entry.detail).toContain("lares vessel floor status grain=seed");
    expect(entry.next).toBe("lares vessel floor seed");
  });

  test("RED (engine.follows.the-holder): a household's moved engine reads offer with the skins, its next line the seed offer", () => {
    const entry = readFloorDrifts({ seed: { cid: "c".repeat(64), ratchets: [moved("engine"), moved("grammar"), same("lararium"), same("plugins"), same("floor")], engineFollows: true }, shadow: null, lag: undefined })
      .find((r) => r.word === "seed offer")!;
    expect(entry.detail).toContain("offer: engine, grammar follow at the next boot by themselves");
    expect(entry.detail).not.toContain("held (engine)");
    expect(entry.next).toBe("lares vessel floor seed");
  });

  test("CONTROL: an engine-only move reads held, and its next line reads the seed entry", () => {
    const entry = seedEntry([moved("engine"), same("grammar"), same("lararium"), same("plugins"), same("floor")]);
    expect(entry.detail).not.toContain("offer:");
    expect(entry.next).toBe("lares vessel floor status grain=seed");
  });
});

describe("the settle door's ask, off status's args (step-5b §N)", () => {
  const title = "lar:///engine.floor.pins";
  // A fixture carrier framed by the house's own frame hand, rested in a scratch dir: the ask reads a file, never canon.
  const text = frameCarrier({ head: { uri: title }, body: ["```toml meta", 'role  = "the pins read, accept, seed or adopt"', `title = "${title}"`, 'type  = "text/memetic-wikitext+tiddlywiki"', "```"].join("\n") });
  const scratch = mkdtempSync(join(tmpdir(), "floor-settle-ask-")), carrier = join(scratch, "engine.floor.pins.mem");
  writeFileSync(carrier, text);
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  test("RED: file= hashes the carrier's record through the cut's own road; cid= names it outright; recipe= rides along", () => {
    const ask = floorSettleAsk({ title, file: carrier, recipe: "w1" });
    expect(ask).toMatchObject({ title, recipe: "w1" });
    expect("cid" in ask ? ask.cid : "").toMatch(/^[0-9a-f]{64}$/);
    const other = floorSettleAsk({ title, file: carrier }, () => text.replace("read, accept, seed or adopt", "read, accept, seed, adopt or settle"));
    expect("cid" in other && "cid" in ask && other.cid !== ask.cid).toBe(true);
    expect(floorSettleAsk({ title, cid: "a".repeat(64) })).toEqual({ title, cid: "a".repeat(64) });
  });

  test("RED: the title's address names the wiki whose mount the hold follows; home, a hostless title and an unbound word each read true", async () => {
    const asked: unknown[] = [];
    const bind = (recipe: string | null) => async (words: readonly string[], params: Readonly<Record<string, unknown>>) => {
      asked.push([words, params]);
      return recipe === null ? null : { title, recipe };
    };
    expect(await foldedSettle({ title: "lar://lararium/engine.floor.pins", cid: "c" }, bind("lararium"))).toEqual({ title, cid: "c", recipe: "lararium" });
    expect(asked).toEqual([[["vessel", "floor"], { step: "status", title: "lar://lararium/engine.floor.pins" }]]);
    expect(await foldedSettle({ title: "lar://default/x", cid: "c" }, bind("default")), "the daemon's own mount").toEqual({ title, cid: "c" });
    expect(await foldedSettle({ title, cid: "c" }, bind(null)), "a hostless title asks nobody").toEqual({ title, cid: "c" });
    await expect(foldedSettle({ title: "lar://gone/x", cid: "c" }, bind(null))).rejects.toThrow(/address-out-of-reach/);
  });

  test("a missing title, both or neither of file= and cid=, or a carrier lacking the title each answer usage by name", () => {
    expect(floorSettleAsk({ file: carrier })).toEqual({ usage: expect.stringMatching(/title=/) });
    expect(floorSettleAsk({ title })).toEqual({ usage: expect.stringMatching(/one of file=/) });
    expect(floorSettleAsk({ title, file: carrier, cid: "a".repeat(64) })).toEqual({ usage: expect.stringMatching(/one of file=/) });
    expect(floorSettleAsk({ title: "lar:///no.such.title", file: carrier })).toEqual({ usage: expect.stringMatching(/declares no record titled/) });
  });

  test("RED: a file git tracks nowhere refuses at once and names `git add`, since no floor would list it; CONTROL: a tracked one, and a checkout git cannot read, ask on", () => {
    expect(floorSettleAsk({ title, file: carrier }, undefined, (at) => ({ untracked: [at] }))).toEqual({ usage: expect.stringMatching(/git tracks no .*git add /) });
    expect(floorSettleAsk({ title, file: carrier }, undefined, () => ({ untracked: [] }))).toMatchObject({ title });
    expect(floorSettleAsk({ title, file: carrier }, undefined, () => ({ why: "git cannot run in this runtime" }))).toMatchObject({ title });
  });

  test("the answer reads as one line: the carrying floor, or the hold's end", () => {
    expect(floorSettledLine(title, { settled: true, floor: "f".repeat(64) })).toBe(`floor status → SETTLED: the floor ${"f".repeat(64)} carries ${title}`);
    expect(floorSettledLine(title, { settled: false, why: "withdrawn" })).toMatch(/^floor status → WITHDRAWN: /);
  });

  test("RED (floor.road.reads-whole): a pin standing on a local floor names its base, its seed and its settle state; a seed whose skins it carries waits on the held engine alone", () => {
    const moved = (r: "engine" | "grammar" | "lararium" | "plugins" | "floor") => ({ ratchet: r, record: "a", other: "b", reading: "moved" as const });
    const lines = floorStatusLines({
      nexus: "aid-of-the-nexus", pinSource: "accepted",
      pinned: { kind: "floor-pin", nexus: "aid-of-the-nexus", release: null, manifest: "7".repeat(64), took: [], local: { base: "8".repeat(64), receipt: "9".repeat(64), prior: null, state: "staged" } },
      board: "absent", newest: null, heads: [], descends: null, fastForward: false, path: [], refused: [],
      genesis: {
        record,
        seed: { cid: "c".repeat(64), onPin: true, ratchets: [moved("engine"), moved("grammar"), moved("lararium"), same("plugins"), moved("floor")] },
        floorPin: null, line: "",
      },
    } as never);
    const pinned = lines.find((l) => l.startsWith("  pinned:  "))!;
    expect(pinned).toContain(`local floor over ${"8".repeat(16)}… · seed ${"9".repeat(16)}… · staged`);
    const seed = lines.find((l) => l.startsWith("  seed (offered):"))!;
    expect(seed).toContain("the pin already carries this seed's skins over the base's engine; the engine alone stays held");
    expect(seed).not.toContain("a newer seed waits");
  });
});
