/**
 * THE FLOOR INDEXES ITS RECORDS (floor-design §18 G1, G3). One assembly (`cutFloor`) names, per bag, its record index, the
 * floor's one inventory (collapse-survey K5): title -> {envelope CID, fields less text}. The index carries no body, and the
 * manifest names it under `records`; identical records cut identical envelope CIDs whatever the code fields.
 */
import { describe, expect, it } from "vitest";
import { sha256HexBytesSync } from "../src/crypto.js";
import {
  cutFloor, floorBlobCids, floorCutMembers, readFloorIndex, readFloorManifest, resolveFloorIndexed,
  FLOOR_INDEX_FORMAT,
} from "../src/floor-manifest.js";
import { READS_IN_FLIGHT } from "../src/side-by-side.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import { carrierFamilyTitles, floorBootRequired } from "../src/floor-bag.js";
import { AFFORDANCE_TAG } from "../src/lar-uris.js";
import { FRAGMENT_PARENT_FIELD } from "../src/family.js";
import type { LarTiddlerRecord } from "../src/tiddler-store.js";

const A = "lar:///t/a", B = "lar:///t/b", P = "$:/plugins/t/p";
const tiddlerA = { tiddler: { title: A, text: "alpha", tags: ["x", "y"], type: "text/vnd.tiddlywiki" } } as unknown as LarTiddlerRecord;
const tiddlerB = { tiddler: { title: B, text: "beta" } } as unknown as LarTiddlerRecord;
const tiddlerP = { tiddler: { title: P, text: '{ "tiddlers":  {} }', "plugin-type": "plugin", type: "application/json" } } as unknown as LarTiddlerRecord;
const bags = { ledger: { [A]: tiddlerA, [P]: tiddlerP }, lararium: { [B]: tiddlerB } };
const enc = (s: string) => new TextEncoder().encode(s);

describe("the floor indexes its records", () => {
  it("each bag's index maps title to envelope CID and fields less text, in canonical bytes the manifest names", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const index = cut.bags["ledger"]!.index;
    const read = readFloorIndex(index.bytes, index.cid);
    if ("refusal" in read) throw new Error(read.reason);
    expect(read.index[A]).toEqual({ cid: floorEnvelopeCid(tiddlerA), fields: { title: A, tags: ["x", "y"], type: "text/vnd.tiddlywiki" } });
    expect(read.index[P]!.fields).toEqual({ title: P, "plugin-type": "plugin", type: "application/json" });
    expect(new TextDecoder().decode(index.bytes).startsWith(`{"format":"${FLOOR_INDEX_FORMAT}"`)).toBe(true);
    expect(cut.manifest.records).toEqual({ lararium: cut.bags["lararium"]!.index.cid, ledger: index.cid });
    // The index and the envelopes the cut rests name one CID per title.
    expect(Object.values(read.index).map((e) => e.cid).sort()).toEqual(cut.bags["ledger"]!.envelopes.map((e) => e.cid).sort());
  });

  it("the manifest reads back with its records; the members name every index and envelope once", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const read = readFloorManifest(cut.manifestBytes);
    expect("manifest" in read && read.manifest.records).toEqual(cut.manifest.records);
    const { mount, envelopes } = floorCutMembers(cut);
    expect(mount[0]!.cid).toBe(cut.manifestCid);
    for (const member of [...mount, ...envelopes]) expect(sha256HexBytesSync(member.bytes)).toBe(member.cid);
    expect(envelopes.map((e) => e.cid).sort()).toEqual([tiddlerA, tiddlerB, tiddlerP].map(floorEnvelopeCid).sort());
    const named = floorBlobCids(cut.manifestCid, cut.manifest);
    for (const slug of Object.keys(cut.bags)) expect(named).toContain(cut.bags[slug]!.index.cid);
  });

  it("an engine move changes the manifest and no record; one authored field moves its envelope; field order moves nothing", () => {
    const one = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const two = cutFloor({ bags, engine: "engine-two", plugins: "f".repeat(64) });
    expect(two.manifestCid).not.toBe(one.manifestCid);
    expect(two.manifest.records).toEqual(one.manifest.records);
    const reordered = { tiddler: { type: "text/vnd.tiddlywiki", tags: ["x", "y"], text: "alpha", title: A } } as unknown as LarTiddlerRecord;
    expect(floorEnvelopeCid(reordered)).toBe(floorEnvelopeCid(tiddlerA));
    const edited = cutFloor({ bags: { ...bags, ledger: { [A]: { tiddler: { ...tiddlerA.tiddler, text: "alpha!" } } as LarTiddlerRecord, [P]: tiddlerP } }, engine: "engine", plugins: "f".repeat(64) });
    expect(edited.manifest.records!["ledger"]).not.toBe(one.manifest.records!["ledger"]);
    expect(edited.manifest.records!["lararium"]).toBe(one.manifest.records!["lararium"]);
  });

  it("refuses an index whose bytes fail their CID, carry a body, or misname a title", () => {
    const cut = cutFloor({ bags, engine: "engine", plugins: "f".repeat(64) });
    const index = cut.bags["ledger"]!.index;
    expect(readFloorIndex(index.bytes, "0".repeat(64))).toMatchObject({ refusal: "floor-index-cid-mismatch" });
    const body = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"cid":"${"a".repeat(64)}","fields":{"text":"x","title":"${A}"}}}}`);
    expect(readFloorIndex(body, sha256HexBytesSync(body))).toMatchObject({ refusal: "floor-index-malformed" });
    const misnamed = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"cid":"${"a".repeat(64)}","fields":{"title":"${B}"}}}}`);
    expect(readFloorIndex(misnamed, sha256HexBytesSync(misnamed))).toMatchObject({ refusal: "floor-index-malformed" });
  });

  it("a body declaring a wire marks its entry `boot`, and the mount opens it whole with no render; an unwired body marks nothing and stays skinny; a mark other than true refuses", async () => {
    const W = "lar:///t/wired";
    const tiddlerW = { tiddler: { title: W, text: "<<~ papalohe from=`lar:///t/a` to=`lar:///t/b` listenable=`Fired` subscribable=`Handle`>>" } } as unknown as LarTiddlerRecord;
    const tiddlerHalf = { tiddler: { title: B, text: "<<~ papalohe from=`lar:///t/a` listenable=`Fired`>>" } } as unknown as LarTiddlerRecord;
    const cut = cutFloor({ bags: { ledger: { [W]: tiddlerW, [A]: tiddlerA }, lararium: { [B]: tiddlerHalf } }, engine: "engine", plugins: "f".repeat(64) });
    const ledger = readFloorIndex(cut.bags["ledger"]!.index.bytes, cut.bags["ledger"]!.index.cid);
    if ("refusal" in ledger) throw new Error(ledger.reason);
    expect(ledger.index[W]!.boot).toBe(true);
    expect(ledger.index[A]!.boot).toBeUndefined();
    expect(floorBootRequired(W, ledger.index[W]!.fields, ledger.index[W]!.boot), "the mark alone names it: no field does").toBe(true);
    expect(floorBootRequired(W, ledger.index[W]!.fields)).toBe(false);
    const lararium = readFloorIndex(cut.bags["lararium"]!.index.bytes, cut.bags["lararium"]!.index.cid);
    if ("refusal" in lararium) throw new Error(lararium.reason);
    expect(lararium.index[B]!.boot, "a half wire names no wire").toBeUndefined();
    const { mount, envelopes } = floorCutMembers(cut);
    const held = new Map([...mount, ...envelopes].map((m) => [m.cid, m.bytes] as const));
    const floor = await resolveFloorIndexed(cut.manifestCid, async (cid) => held.get(cid) ?? null);
    if ("refusal" in floor) throw new Error(floor.reason);
    expect(floor.bags["ledger"]!.peek(W)!.tiddler.text, "the marked carrier stands whole at the mount").toBe(tiddlerW.tiddler.text);
    expect(floor.bags["ledger"]!.peek(A)!.tiddler.text, "CONTROL: an unmarked title stays a skinny header").toBeUndefined();
    const falseMark = enc(`{"format":"${FLOOR_INDEX_FORMAT}","records":{"${A}":{"boot":false,"cid":"${"a".repeat(64)}","fields":{"title":"${A}"}}}}`);
    expect(readFloorIndex(falseMark, sha256HexBytesSync(falseMark))).toMatchObject({ refusal: "floor-index-malformed" });
  });

  it("an API carrier's family opens whole at the mount, so the call reader's field read spells its skins; CONTROL: a slot of a plain record stays skinny", async () => {
    const C = "lar:///engine.t.puts", S = `${C}#/skins`, CLI = `${C}#/skins/cli`, PLAIN = `${A}#/body`;
    const carrier = { tiddler: { title: C, text: "<<~ ahu slot=`#/skins`>>", tags: [AFFORDANCE_TAG, "candidate"] } } as unknown as LarTiddlerRecord;
    const skins = { tiddler: { title: S, text: "skins", [FRAGMENT_PARENT_FIELD]: C, $slot: "#/skins" } } as unknown as LarTiddlerRecord;
    const cli = { tiddler: { title: CLI, text: "<<~ has entity=`skin` name=`put`>>", [FRAGMENT_PARENT_FIELD]: S, $slot: "#/skins/cli" } } as unknown as LarTiddlerRecord;
    const plain = { tiddler: { title: PLAIN, text: "a plain slot", [FRAGMENT_PARENT_FIELD]: A, $slot: "#/body" } } as unknown as LarTiddlerRecord;
    const cut = cutFloor({ bags: { ledger: { [C]: carrier, [S]: skins, [CLI]: cli, [A]: tiddlerA, [PLAIN]: plain }, lararium: { [B]: tiddlerB } }, engine: "engine", plugins: "f".repeat(64) });
    const { mount, envelopes } = floorCutMembers(cut);
    const held = new Map([...mount, ...envelopes].map((m) => [m.cid, m.bytes] as const));
    const floor = await resolveFloorIndexed(cut.manifestCid, async (cid) => held.get(cid) ?? null);
    if ("refusal" in floor) throw new Error(floor.reason);
    const bag = floor.bags["ledger"]!;
    expect([...carrierFamilyTitles(bag.index)].sort()).toEqual([C, S, CLI].sort());
    for (const title of [C, S, CLI]) expect(bag.peek(title)!.tiddler.text, `${title} stands whole`).toBeDefined();
    expect(bag.peek(CLI)!.tiddler.text).toBe(cli.tiddler.text);
    expect(bag.peek(PLAIN)!.tiddler.text, "CONTROL: a plain record's slot stays a skinny header").toBeUndefined();
  });
  it("the shared slot a carrier calls by kahea opens whole at the mount, across bags, so its #/takes binds the law's args; CONTROL: an uncalled law slot stays skinny", async () => {
    const LAW = "lar:///ha.ka.ba/t/law", CONTAINER = `${LAW}#/takes/container`, RECIPE = `${CONTAINER}/recipe`, OTHER = `${LAW}#/takes/other`;
    const C = "lar:///engine.t.puts", TAKES = `${C}#/takes`;
    const carrier = { tiddler: { title: C, text: "<<~ ahu slot=`#/takes`>>", tags: [AFFORDANCE_TAG] } } as unknown as LarTiddlerRecord;
    const takes = { tiddler: { title: TAKES, text: `<<~ kahea uri=\`${CONTAINER}\`>>`, [FRAGMENT_PARENT_FIELD]: C, $slot: "#/takes" } } as unknown as LarTiddlerRecord;
    const law = { tiddler: { title: LAW, text: "the law" } } as unknown as LarTiddlerRecord;
    const container = { tiddler: { title: CONTAINER, text: "<<has entity=`arg` name=`recipe`>>", [FRAGMENT_PARENT_FIELD]: LAW, $slot: "#/takes/container" } } as unknown as LarTiddlerRecord;
    const recipe = { tiddler: { title: RECIPE, text: "recipe", [FRAGMENT_PARENT_FIELD]: CONTAINER, $slot: "#/takes/container/recipe" } } as unknown as LarTiddlerRecord;
    const other = { tiddler: { title: OTHER, text: "other", [FRAGMENT_PARENT_FIELD]: LAW, $slot: "#/takes/other" } } as unknown as LarTiddlerRecord;
    const cut = cutFloor({ bags: { ledger: { [C]: carrier, [TAKES]: takes }, lararium: { [LAW]: law, [CONTAINER]: container, [RECIPE]: recipe, [OTHER]: other } }, engine: "engine", plugins: "f".repeat(64) });
    const { mount, envelopes } = floorCutMembers(cut);
    const held = new Map([...mount, ...envelopes].map((m) => [m.cid, m.bytes] as const));
    const floor = await resolveFloorIndexed(cut.manifestCid, async (cid) => held.get(cid) ?? null);
    if ("refusal" in floor) throw new Error(floor.reason);
    const bag = floor.bags["lararium"]!;
    expect(bag.peek(CONTAINER)!.tiddler.text, "the called slot stands whole").toBe(container.tiddler.text);
    expect(bag.peek(RECIPE)!.tiddler.text, "the called slot's own child stands whole").toBe("recipe");
    expect(bag.peek(OTHER)!.tiddler.text, "CONTROL: an uncalled slot of the law stays skinny").toBeUndefined();
    expect(bag.peek(LAW)!.tiddler.text, "CONTROL: the law's root stays skinny").toBeUndefined();
  });

  it("RED the boot set's envelopes open side by side, a bounded count at once, in the index's own order; the first absent one in that order names the refusal", async () => {
    const titles = Array.from({ length: 100 }, (_, n) => `$:/t/boot-${String(n).padStart(3, "0")}`);
    const cut = cutFloor({ bags: { ledger: Object.fromEntries(titles.map((title) => [title, { tiddler: { title, text: `text of ${title}` } } as unknown as LarTiddlerRecord])),
      lararium: { [B]: tiddlerB } }, engine: "engine", plugins: "f".repeat(64) });
    const { mount, envelopes } = floorCutMembers(cut);
    const held = new Map([...mount, ...envelopes].map((m) => [m.cid, m.bytes] as const));
    let flying = 0, most = 0, read = 0;
    const slow = async (cid: string) => { most = Math.max(most, ++flying); await new Promise((r) => setTimeout(r, (read++ * 7) % 5)); flying--; return held.get(cid) ?? null; };
    const floor = await resolveFloorIndexed(cut.manifestCid, slow);
    if ("refusal" in floor) throw new Error(floor.reason);
    expect(most).toBe(READS_IN_FLIGHT);
    for (const title of titles) expect(floor.bags["ledger"]!.peek(title)!.tiddler.text).toBe(`text of ${title}`);
    const index = floor.indexes["ledger"]!;
    for (const title of [titles[7]!, titles[5]!]) held.delete(index[title]!.cid);
    expect(await resolveFloorIndexed(cut.manifestCid, slow)).toMatchObject({ refusal: "floor-envelope-pending", reason: expect.stringContaining(titles[5]!) });
  });
});
