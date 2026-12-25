/**
 * A BOOTED BROWSER VESSEL HEARS A NEWER CANON AS AN OFFER (lar:///ha.ka.ba/kina/a-returning-page-stops-on-yesterdays-canon). Seen
 * once live: a browser that held an earlier floor woke again after its seeding peer raised a new genesis and stopped on "floor
 * mount refused (floor-envelope-pending) … rests in no CAS this shore reaches".
 *
 * The road, without a browser: the founding record names yesterday's floor; the store holds that floor short of one boot-needed
 * body; the seeding peer serves today's canon alone and answers every other CID with its closed 404. REDS:
 *   · once the seed's files rest whole its floor stands OFFERED, and this boot mounts nothing new;
 *   · the person's take records the floor with the engine its seed names, and the NEXT boot mounts it whole, serving that engine,
 *     with no ask for yesterday's body;
 *   · a taken floor keeps its own engine with no seed in reach.
 * CONTROLS: the founding record's floor refuses by the fault as it was seen; a boot whose fill never ran offers nothing; an
 * accept still decides its recipe; a seed naming the floor this boot stands on, or none, offers nothing; each outcome says one line.
 * UNRUN AT WRITING (the box held load): written red-first by reading.
 */
import { describe, expect, test } from "vitest";
import { cutFloor, floorCutMembers, GENESIS_FLOOR_TIDDLER, resolveFloorIndexed } from "@lararium/mesh/floor-manifest";
import { browserCidShore } from "../src/browser-cid-shore.js";
import { browserSeedFollow, canonStandingOf, readCanonTaken, seedEngineOf, seedFloorCidOf, takeOfferedCanon, CANON_TAKEN_TITLE } from "../src/browser-seed-follow.js";
import { ENGINE_CORE_ID, type LarDoc } from "@lararium/mesh/base-doc";
import { GENESIS_CID_ENGINE_TIDDLER, computeEngineCid } from "@lararium/mesh/genesis-doc";
import { seedCoreOf } from "@lararium/mesh/engine-serving";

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

  /** A place's daemon document as the take needs it: a plain doc and its change door. */
  const home = () => { const doc = { tiddlers: {} } as unknown as LarDoc; return { doc, change: (fn: (draft: LarDoc) => void) => fn(doc) }; };
  /** A seed with an engine of its own: a core blob entry and the witness its sha folds to. */
  const withEngine = (seed: { tiddlers: Record<string, unknown> }) => {
    const core = "e".repeat(64);
    return { blobs: { [ENGINE_CORE_ID]: { id: ENGINE_CORE_ID, sha256: core, mimeType: "application/javascript" } },
      tiddlers: { ...seed.tiddlers, [GENESIS_CID_ENGINE_TIDDLER]: { tiddler: { cid: computeEngineCid(core) } } }, core };
  };

  test("RED: once the served seed's files rest whole its floor stands offered, and this boot mounts nothing new", () => {
    const v = returnVisit();
    const said: string[] = [];
    const follow = browserSeedFollow(v.today.seed, (line) => said.push(line));
    follow.took(null);
    expect(follow.heard(), "before the fill the seed's floor reads unheard").toBeNull();
    follow.stands(v.yesterday.cid);
    expect([follow.offered(), follow.heard()]).toEqual([v.today.cid, v.today.cid]);
    expect(follow.over(null), "an offer mounts nowhere").toBeNull();
    expect(canonStandingOf({ mounted: follow.over(null) ?? v.yesterday.cid, engine: null, offered: follow.offered(), heard: follow.heard() }))
      .toEqual({ floor: v.yesterday.cid, engine: null, waiting: v.today.cid, peer: v.today.cid });
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("offered, never mounted");
    expect(said[0]).not.toMatch(/visit|the house serves/);
  });

  test("RED: the person's take records the floor with its engine, and the next boot mounts it whole and serves that engine", async () => {
    const v = returnVisit();
    const seed = withEngine(v.today.seed);
    const place = home();
    const first = browserSeedFollow(seed as never, () => {});
    first.took(readCanonTaken(place.doc));
    first.stands(v.yesterday.cid);
    expect(takeOfferedCanon(first, place)).toEqual({ ok: true, floor: v.today.cid, moved: true, takes: "the next boot mounts it" });
    expect(first.over(null), "the take mounts nothing in the boot that took it").toBeNull();
    expect(takeOfferedCanon(first, place)).toMatchObject({ ok: true, moved: false });
    expect(Object.keys(place.doc.tiddlers)).toEqual([CANON_TAKEN_TITLE]);
    expect(readCanonTaken(place.doc)).toEqual({ floor: v.today.cid, ...seedEngineOf(seed as never) });
    // THE NEXT BOOT, the same seed in reach.
    const next = browserSeedFollow(seed as never, () => {});
    next.took(readCanonTaken(place.doc));
    next.stands(v.yesterday.cid);
    expect(next.offered(), "the taken floor no longer waits").toBeNull();
    expect(canonStandingOf({ mounted: next.over(null), engine: seed.core, offered: next.offered(), heard: next.heard() })).toMatchObject({ floor: v.today.cid, waiting: null, peer: v.today.cid });
    const mount = next.over(null) ?? v.yesterday.cid;
    expect(mount).toBe(v.today.cid);
    const mounted = await resolveFloorIndexed(mount, v.shore);
    expect(mounted).not.toHaveProperty("refusal");
    expect((await (mounted as Exclude<typeof mounted, { refusal: unknown }>).bags["lararium"]!.open(WELCOME))?.tiddler.text).toBe("today");
    expect(v.refused).toEqual([]);
    expect(seedCoreOf(next.servingSeed()), "the serving reads the taken floor's engine").toBe(seed.core);
  });

  test("RED: a taken floor keeps its own engine with no seed in reach, and against a seed that offers a third floor", () => {
    const v = returnVisit();
    const seed = withEngine(v.today.seed);
    const place = home();
    const first = browserSeedFollow(seed as never, () => {});
    first.took(null);
    first.stands(v.yesterday.cid);
    takeOfferedCanon(first, place);
    const offline = browserSeedFollow(null, () => {});
    offline.took(readCanonTaken(place.doc));
    expect(offline.over(null)).toBe(v.today.cid);
    expect(seedCoreOf(offline.servingSeed())).toBe(seed.core);
    const third = floorOf("tomorrow");
    const later = browserSeedFollow(third.seed, () => {});
    later.took(readCanonTaken(place.doc));
    later.stands(v.yesterday.cid);
    expect([later.over(null), later.offered()]).toEqual([v.today.cid, third.cid]);
    expect(seedCoreOf(later.servingSeed()), "the offered third floor chooses no engine").toBe(seed.core);
  });

  test("CONTROLS: no fill offers nothing; an accept decides its recipe; nothing waiting refuses the take; each outcome says one line", () => {
    const v = returnVisit();
    const said: string[] = [];
    const follow = browserSeedFollow(v.today.seed, (line) => said.push(line));
    follow.took(null);
    expect([follow.offered(), follow.over(null)]).toEqual([null, null]);
    expect(takeOfferedCanon(follow, home())).toMatchObject({ ok: false, refusal: "canon-none-waiting" });
    follow.stands(v.yesterday.cid);
    follow.stands(v.yesterday.cid);
    expect(said).toHaveLength(1);
    expect(takeOfferedCanon(follow, null)).toMatchObject({ ok: false, refusal: "canon-state-unread" });
    const accept = "a".repeat(64);
    expect([follow.over(accept), follow.over(null)]).toEqual([accept, null]);
    // EVERY OUTCOME SAYS ONE LINE OF ITS OWN: a seed naming the floor this boot stands on, and a seed naming none, each print once.
    const sameSaid: string[] = [], noneSaid: string[] = [];
    const same = browserSeedFollow(v.yesterday.seed, (line) => sameSaid.push(line));
    same.took(null);
    same.stands(v.yesterday.cid);
    same.stands(v.yesterday.cid);
    expect(same.offered()).toBeNull();
    expect(sameSaid).toHaveLength(1);
    expect(sameSaid[0]).toContain("nothing waits");
    const none = browserSeedFollow({ tiddlers: {} }, (line) => noneSaid.push(line));
    none.took(null);
    none.stands(v.yesterday.cid);
    expect(noneSaid).toHaveLength(1);
    expect(noneSaid[0]).toContain("names no floor");
    expect([none.offered(), seedFloorCidOf(null), seedFloorCidOf({ tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: "not-a-cid" } } } } as never)]).toEqual([null, null, null]);
    // A torn taken record reads as none.
    expect(readCanonTaken({ tiddlers: { [CANON_TAKEN_TITLE]: { tiddler: { title: CANON_TAKEN_TITLE, text: "{not json" } } } } as never)).toBeNull();
  });
});
