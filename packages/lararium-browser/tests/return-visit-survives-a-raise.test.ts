/**
 * A RETURN VISIT SURVIVES A RAISE (lar:///ha.ka.ba/kina/a-returning-page-stops-on-yesterdays-canon). Seen once live: a browser
 * that held an earlier floor came back after the house raised a new genesis and stopped on "floor mount refused
 * (floor-envelope-pending) … rests in no CAS this shore reaches".
 *
 * The road, without a browser: the founding record names yesterday's floor; the store holds that floor short of one boot-needed
 * body; the house serves today's canon alone and answers every other CID with its closed 404. REDS:
 *   · the vessel mounts the floor the served seed names once that seed's files rest whole, and that mount reads whole;
 *   · the house hears no ask for yesterday's body.
 * CONTROLS: the founding record's floor refuses by the fault as it was seen; a visit whose fill never ran follows nothing;
 * an accept still decides its recipe; a seed naming the record's own floor, or none, moves nothing.
 */
import { describe, expect, test } from "vitest";
import { cutFloor, floorCutMembers, GENESIS_FLOOR_TIDDLER, resolveFloorIndexed } from "@lararium/mesh/floor-manifest";
import { browserCidShore } from "../src/browser-cid-shore.js";
import { browserSeedFollow, seedFloorCidOf } from "../src/browser-seed-follow.js";

const ORIGIN = "https://hearth.example";
const WELCOME = "$:/t/welcome";

/** One day's floor: a boot-needed welcome record beside an ordinary one. */
function floorOf(words: string) {
  const cut = cutFloor({ engine: "engine", plugins: "f".repeat(64), bags: {
    ledger: { "lar:///t/ledger": { tiddler: { title: "lar:///t/ledger", text: "ledger" } } },
    lararium: { [WELCOME]: { tiddler: { title: WELCOME, text: words } }, "lar:///t/notes": { tiddler: { title: "lar:///t/notes", text: `notes ${words}` } } },
  } } as unknown as Parameters<typeof cutFloor>[0]);
  const { mount, envelopes } = floorCutMembers(cut);
  const index = JSON.parse(new TextDecoder().decode(cut.bags["lararium"]!.index.bytes)) as { readonly records: Record<string, { readonly cid: string }> };
  const welcome = index.records[WELCOME]!.cid;
  return { cid: cut.manifestCid, mount, envelopes, welcome, seed: { tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: cut.manifestCid } } } } };
}

/** A page that first came yesterday, broke off short of the welcome body, and returns after the raise to a whole fill of today's seed. */
function returnVisit() {
  const yesterday = floorOf("yesterday"), today = floorOf("today");
  const store = new Map<string, Uint8Array>();
  for (const m of [...yesterday.mount, ...yesterday.envelopes]) if (m.cid !== yesterday.welcome) store.set(m.cid, m.bytes);
  for (const m of [...today.mount, ...today.envelopes]) store.set(m.cid, m.bytes);
  // THE HOUSE'S CLOSED DOOR: today's canon by CID, one 404 for every other ask.
  const serves = new Map([...today.mount, ...today.envelopes].map((m) => [m.cid, m.bytes]));
  const refused: string[] = [];
  const fetchFn = (async (input: RequestInfo | URL) => {
    const cid = String(input).split("/").at(-1)!;
    const bytes = serves.get(cid);
    if (!bytes) { refused.push(cid); return new Response("closed", { status: 404 }); }
    return new Response(new Uint8Array(bytes));
  }) as typeof fetch;
  const shore = browserCidShore({ readLocal: async (cid) => store.get(cid) ?? null, origin: ORIGIN, fetchFn });
  return { yesterday, today, shore, refused };
}

describe("a return visit survives a raise", () => {
  test("CONTROL: the founding record's floor refuses on the one body the store lacks, as the fault was seen", async () => {
    const v = returnVisit();
    const mounted = await resolveFloorIndexed(v.yesterday.cid, v.shore);
    expect(mounted).toMatchObject({ refusal: "floor-envelope-pending", reason: expect.stringContaining(`envelope ${v.yesterday.welcome} (${WELCOME}) rests in no CAS this shore reaches`) });
    expect(v.refused).toEqual([v.yesterday.welcome]);
  });

  test("RED: once the served seed's files rest whole, the visit mounts the seed's floor, and the house hears no ask for yesterday's body", async () => {
    const v = returnVisit();
    const follow = browserSeedFollow(v.today.seed, () => {});
    follow.stands(v.yesterday.cid);
    // The vessel's mount read for a recipe no accept decides: the followed floor, else the founding record's.
    const mount = follow.over(null) ?? v.yesterday.cid;
    expect(mount).toBe(v.today.cid);
    const mounted = await resolveFloorIndexed(mount, v.shore);
    expect(mounted).not.toHaveProperty("refusal");
    expect((await (mounted as Exclude<typeof mounted, { refusal: unknown }>).bags["lararium"]!.open(WELCOME))?.tiddler.text).toBe("today");
    expect(v.refused).toEqual([]);
  });

  test("CONTROLS: no fill follows nothing; an accept decides its recipe; a seed naming the record's floor, or none, moves nothing", () => {
    const v = returnVisit();
    const said: string[] = [];
    const follow = browserSeedFollow(v.today.seed, (line) => said.push(line));
    expect([follow.followed(), follow.over(null)]).toEqual([null, null]);
    follow.stands(v.yesterday.cid);
    follow.stands(v.yesterday.cid);
    expect(said).toHaveLength(1);
    const accept = "a".repeat(64);
    expect([follow.over(accept), follow.over(null)]).toEqual([accept, v.today.cid]);
    // EVERY OUTCOME SAYS ONE LINE OF ITS OWN: a seed naming the record's floor, and a seed naming none, each print once.
    const sameSaid: string[] = [], noneSaid: string[] = [];
    const same = browserSeedFollow(v.yesterday.seed, (line) => sameSaid.push(line));
    same.stands(v.yesterday.cid);
    same.stands(v.yesterday.cid);
    expect(same.followed()).toBeNull();
    expect(sameSaid).toHaveLength(1);
    expect(sameSaid[0]).toContain("nothing moves");
    const none = browserSeedFollow({ tiddlers: {} }, (line) => noneSaid.push(line));
    none.stands(v.yesterday.cid);
    expect(noneSaid).toHaveLength(1);
    expect(noneSaid[0]).toContain("names no floor");
    expect([none.followed(), seedFloorCidOf(null), seedFloorCidOf({ tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: "not-a-cid" } } } } as never)]).toEqual([null, null, null]);
  });
});
