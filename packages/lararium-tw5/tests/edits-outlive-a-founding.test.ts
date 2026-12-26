/**
 * edits-outlive-a-founding — MONDAY, TUESDAY, WEDNESDAY. On Monday a person mends one slot of a canon meme, and the house closes its
 * folder naming the canon it lay over. On Tuesday canon rewrites another slot. On Wednesday the house gets founded again and
 * reads the folder in. Monday's mending and Tuesday's canon both stand.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { settleEditsUnderCanon } from "@lararium/mesh/canon-under-edit";
import type { CapabilityAccess, CapabilityVerifyResult } from "@lararium/mesh/capability";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { carrierHash } from "@lararium/mesh/crypto";
import { floorReadFace } from "@lararium/mesh/floor-bag";
import { cutFloor, floorCutMembers, floorEntryOf, resolveFloor } from "@lararium/mesh/floor-manifest";
import { floorDraftTitle } from "@lararium/mesh/floor-overlay";
import { parseResidencyAction } from "@lararium/mesh/residency-actions";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import { registerActionReactors } from "../src/action-handler.js";
import { VerbTable, type VerbContext } from "../src/verb-dispatcher.js";
import { tw5 } from "./test-tw5.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const URI = "lar:///ha.ka.ba/probe/week", WORKING = "lar:///ha.ka.ba/wikis/herm/working";
const meme = (a: string, b: string): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n` + "```toml meta\nuri-path = \"ha.ka.ba/probe/week\"\n```\n\n! Week\n\n"
  + [["a", a], ["b", b]].map(([s, words]) => `<<~ ahu slot=\`#/${s}\`>>\n\n${words}\n\n<<~/ahu>>\n\n`).join("") + "<<^ code=`&#x0003;`>>\n\n<<^ code=`&#x0004;` to=`?`>>\n";
const cap = async (_a: CapabilityAccess, _b: string): Promise<CapabilityVerifyResult> => ({ ok: true });

const cas = new Map<string, Uint8Array>();
const resolveByCid = async (cid: string): Promise<Uint8Array | null> => cas.get(cid) ?? null;
const repos: Array<{ shutdown(): Promise<void> }> = [];
afterEach(async () => { vi.restoreAllMocks(); await Promise.all(repos.splice(0).map((repo) => repo.shutdown())); });

/** Read one file into a bag over `beneath`, as the house's own INGEST lands it. */
async function readIn(store: AutomergeDocStore, bag: string, text: string, beneath: CompositeStore, more: Record<string, unknown> = {}) {
  beneath.addLayer({ bagId: bag, store, writable: true, defaultWritable: true });
  const table = new VerbTable();
  registerActionReactors(table, { tw5, composite: beneath, resolveByCid });
  const args = { "source-uri": "file:///folder", "to-bag": bag, "change-id": "wednesday", carriers: [{ uri: URI, text, diskHash: carrierHash(text), syncedHash: null }], ...more };
  const invocation = { requestId: "r", title: "lar:///lararium.local.vm/verbs/r", action: "INGEST", args, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "t", requestedAt: "2026-12-25T00:00:00Z" };
  return await table.get("INGEST")!(args, { daemon: beneath, cap, invocation } as unknown as VerbContext) as Record<string, unknown>;
}
const layerOf = async (bag: string): Promise<AutomergeDocStore> => { const repo = openRepo({ backend: new MemoryBackend() }); repos.push(repo); return new AutomergeDocStore(await repo.create(emptyLarDoc()), bag); };

/** Cut canon holding `text`, rest every member, and answer its CID. */
async function canonOf(text: string | null): Promise<string> {
  const records: Record<string, LarTiddlerRecord> = {};
  if (text !== null) {
    const store = await layerOf("lar:///ha.ka.ba/bags/probe");
    await readIn(store, "lar:///ha.ka.ba/bags/probe", text, new CompositeStore());
    for (const title of await store.listVisible()) records[title] = floorEntryOf(title, await store.get(title))!;
  }
  const cut = cutFloor({ bags: { lararium: records }, engine: "e".repeat(64), plugins: "f".repeat(64) }), members = floorCutMembers(cut);
  for (const { cid, bytes } of [...members.mount, ...members.envelopes]) cas.set(cid, bytes);
  return cut.manifestCid;
}

/** Wednesday: a new house over `now`, its folder read in, naming the canon it lay over where `drawnOver` says. */
async function wednesday(folder: string, now: string, drawnOver?: string) {
  const floor = await resolveFloor(now, resolveByCid);
  if ("refusal" in floor) throw new Error(floor.reason);
  const bag = floor.bags["lararium"]!, layer = await layerOf(WORKING), composite = new CompositeStore();
  composite.addLayer({ bagId: FLOOR_BAG, store: floorReadFace({ bags: [bag] }), writable: false, defaultWritable: false });
  await readIn(layer, WORKING, folder, composite, drawnOver === undefined ? {} : { "canon-floor": drawnOver });
  await settleEditsUnderCanon(layer, { bagFor: () => bag, openBase: (cid) => bag.openCid(cid) });
  const words = async (slot: string): Promise<string> => String((await composite.get(`${URI}#/${slot}`))?.tiddler["text"]).trim();
  return { a: await words("a"), b: await words("b"), edits: (await layer.listVisible()).filter((t) => t.includes("#/")), layer };
}

describe("an edit of canon outlives a founding", () => {
  test("Monday's mending and Tuesday's canon both stand; the slot nobody touched leaves the layer", async () => {
    const monday = await canonOf(meme("a tpyo", "old b")), tuesday = await canonOf(meme("a tpyo", "new b"));
    const house = await wednesday(meme("a typo", "old b"), tuesday, monday);
    expect([house.a, house.b]).toEqual(["a typo", "new b"]);
    expect(house.edits).toEqual([`${URI}#/a`]);
  });

  test("CONTROL: a folder that names no canon stands no edit: the mending and the untouched slot both fall into drafts", async () => {
    const house = await wednesday(meme("a typo", "old b"), await canonOf(meme("a tpyo", "new b")));
    expect([house.a, house.b]).toEqual(["a tpyo", "new b"]);
    const drafts = await Promise.all(["a", "b"].map(async (s) => String((await house.layer.get(floorDraftTitle(`${URI}#/${s}`)))?.tiddler["text"]).trim()));
    expect(drafts).toEqual(["a typo", "old b"]);
  });

  test("a slot both moved shows canon, and the person's words stand whole in a draft", async () => {
    const monday = await canonOf(meme("a", "old b")), house = await wednesday(meme("a", "my b"), await canonOf(meme("a", "new b")), monday);
    expect(house.b).toBe("new b");
    expect(String((await house.layer.get(floorDraftTitle(`${URI}#/b`)))?.tiddler["text"]).trim()).toBe("my b");
  });

  test("a meme the person made, whose title canon took since, never covers canon in silence", async () => {
    const house = await wednesday(meme("mine", "mine too"), await canonOf(meme("canon's", "canon's too")), await canonOf(null));
    expect([house.a, house.b]).toEqual(["canon's", "canon's too"]);
    expect(String((await house.layer.get(floorDraftTitle(`${URI}#/a`)))?.tiddler["text"]).trim()).toBe("mine");
  });

  test("a canon no store here holds says so; a name that spells no CID refuses the wave", async () => {
    const said = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await wednesday(meme("a typo", "old b"), await canonOf(meme("a tpyo", "new b")), "0".repeat(64));
    expect(said.mock.calls.flat().join("\n")).toContain("rests in no store here");
    const parse = (floor: unknown) => parseResidencyAction({ action: "INGEST", requestId: "r", args: { "source-uri": "x", "to-bag": WORKING, "change-id": "c", carriers: [{ uri: URI, text: "x", diskHash: "h", syncedHash: null }], "canon-floor": floor } } as never);
    expect(parse("a".repeat(64))).toMatchObject({ canonFloor: "a".repeat(64) });
    expect(parse("today")).toBeNull();
  });
});
