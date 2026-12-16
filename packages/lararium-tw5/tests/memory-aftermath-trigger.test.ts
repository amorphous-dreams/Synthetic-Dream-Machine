import { describe, expect, test } from "vitest";
import { LANE_HEAD, INVITATION, SEAT, AFTERMATH, laneOfChange, triggerPass, type TriggerWiki } from "../src/memory-aftermath-trigger.js";

const sha = "a".repeat(40);
function house() {
  const store = new Map<string, Record<string, string>>();
  const wiki: TriggerWiki = {
    get: (t) => store.get(t),
    put: (f) => { store.set(f["title"]!, { ...f }); },
    titles: (prefix) => [...store.keys()].filter((t) => t.startsWith(prefix)).sort(),
  };
  const stand = (lane = "ferry", over: { ancestry?: string; revoked?: boolean } = {}) => {
    store.set(`${LANE_HEAD}${lane}`, { title: `${LANE_HEAD}${lane}`, about: `spirit/${lane}@${sha}`, ancestry: over.ancestry ?? "in-develop" });
    if (over.revoked !== false) store.set(`${SEAT}${lane}/1`, { title: `${SEAT}${lane}/1`, status: "revoked" });
  };
  return { store, wiki, stand };
}

describe("aftermath trigger", () => {
  // kilo's aftermath pass (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo#/passes): the changed lanes alone, the one msg shape.
  test("a pass handed the changed lanes reads those lanes alone; a named lane with no head waits unwritten", () => {
    const h = house(); h.stand("ferry"); h.stand("bridge");
    expect(triggerPass(h.wiki, ["ferry", "ghost"])).toEqual({ ferry: "invited" });
    expect(h.store.has(`${INVITATION}bridge`)).toBe(false);
    expect(triggerPass(h.wiki)).toEqual({ bridge: "invited", ferry: "standing" });
  });
  test("a changed title names its lane: a lane-head fact or a seat mirror, nothing else", () => {
    expect(laneOfChange(`${LANE_HEAD}ferry`)).toBe("ferry");
    expect(laneOfChange(`${SEAT}ferry/3`)).toBe("ferry");
    expect(laneOfChange(`${INVITATION}ferry`)).toBe(null);
    expect(laneOfChange("lar:///ha.ka.ba/memory/stream/ferry")).toBe(null);
  });
  test("the invitation lands in the one msg shape: the landed head caused it, kilo's aftermath pass sent it", () => {
    const h = house(); h.stand();
    triggerPass(h.wiki);
    expect(h.store.get(`${INVITATION}ferry`)).toMatchObject({ "msg-to": `${INVITATION}ferry`, "msg-from": AFTERMATH, "caused-by": `spirit/ferry@${sha}`, listenable: "lane-landed", subscribable: "aftermath" });
  });
  // The trigger reads the one stage root alone: a lane-head or seat shape outside it stays a plain tiddler.
  test("lane-head and seat records outside the stage root invite nothing", () => {
    const h = house();
    const prior = "lar:///ha.ka.ba/lares/memory/";
    h.store.set(`${prior}lane-head/ferry`, { title: `${prior}lane-head/ferry`, about: `spirit/ferry@${sha}`, ancestry: "in-develop" });
    h.store.set(`${prior}seat/ferry/1`, { title: `${prior}seat/ferry/1`, status: "revoked" });
    expect(triggerPass(h.wiki)).toEqual({});
    expect([...h.store.keys()].some((t) => t.includes("invitation"))).toBe(false);
  });
  test("a head inside develop with its done marker invites its lane once", () => {
    const h = house(); h.stand();
    expect(triggerPass(h.wiki)).toEqual({ ferry: "invited" });
    expect(h.store.get(`${INVITATION}ferry`)).toMatchObject({ "aftermath-lane": "ferry", "aftermath-status": "landed", "aftermath-notice": "owed", about: `spirit/ferry@${sha}`, request: "lar:///ha.ka.ba/memory/aftermath/ferry" });
  });
  test("a lane whose branch is gone states its landing as develop's merge and still invites", () => {
    const h = house(); h.stand();
    h.store.set(`${LANE_HEAD}ferry`, { title: `${LANE_HEAD}ferry`, about: `develop@${sha}`, ancestry: "in-develop" });
    expect(triggerPass(h.wiki)).toEqual({ ferry: "invited" });
    expect(h.store.get(`${INVITATION}ferry`)).toMatchObject({ about: `develop@${sha}` });
  });
  test("a second stir answers standing and writes nothing", () => {
    const h = house(); h.stand(); triggerPass(h.wiki);
    const seen = JSON.stringify([...h.store]);
    expect(triggerPass(h.wiki)).toEqual({ ferry: "standing" });
    expect(JSON.stringify([...h.store])).toBe(seen);
  });
  test("a head outside develop, or a lane with no done marker, waits", () => {
    const a = house(); a.stand("ferry", { ancestry: "ahead" });
    expect(triggerPass(a.wiki)).toEqual({ ferry: "waiting" });
    const b = house(); b.stand("ferry", { revoked: false });
    expect(triggerPass(b.wiki)).toEqual({ ferry: "waiting" });
    expect([...a.store.keys()].some((t) => t.startsWith(INVITATION)) || [...b.store.keys()].some((t) => t.startsWith(INVITATION))).toBe(false);
  });
  test("a sent notice by the wave survives the trigger; a moved head invites again", () => {
    const h = house(); h.stand();
    h.store.set(`${INVITATION}ferry`, { title: `${INVITATION}ferry`, about: `spirit/ferry@${sha}`, "aftermath-notice": "sent", "aftermath-status": "landed" });
    expect(triggerPass(h.wiki)).toEqual({ ferry: "standing" });
    expect(h.store.get(`${INVITATION}ferry`)!["aftermath-notice"]).toBe("sent");
    h.store.get(`${LANE_HEAD}ferry`)!["about"] = `spirit/ferry@${"b".repeat(40)}`;
    expect(triggerPass(h.wiki)).toEqual({ ferry: "invited" });
    expect(h.store.get(`${INVITATION}ferry`)!["aftermath-notice"]).toBe("owed");
  });
  test("a malformed lane or about never invites", () => {
    const h = house(); h.stand("Bad_Lane");
    h.stand("ok"); h.store.get(`${LANE_HEAD}ok`)!["about"] = "spirit/other@" + sha;
    expect(triggerPass(h.wiki)).toEqual({ "Bad_Lane": "waiting", ok: "waiting" });
  });

  const ARRAY = [{ title: "lar:///ha.ka.ba/memory/seat/ferry/1", action: "ash", reason: "the seat stands revoked", sources: ["lar:///ha.ka.ba/memory/spirit/ferry-return-182cefd80c10"] }];
  const BACK = "lar:///ha.ka.ba/memory/spirit/ferry-return-182cefd80c10";
  const landed = (h: ReturnType<typeof house>, text: string, mirror: Record<string, string> = {}) => {
    h.stand();
    h.store.set(`${SEAT}ferry/1`, { title: `${SEAT}ferry/1`, status: "revoked", returned: BACK, ...mirror });
    h.store.set(BACK, { title: BACK, text });
  };
  const REQUEST = "lar:///ha.ka.ba/memory/aftermath/ferry";
  test("the return's candidate array writes the lane's request when the trigger invites, once", () => {
    const h = house(); landed(h, `Shas and tests.\n\nAftermath candidates:\n\n\`\`\`json\n${JSON.stringify(ARRAY, null, 1)}\n\`\`\`\n`);
    expect(triggerPass(h.wiki)).toEqual({ ferry: "invited" });
    expect(h.store.get(REQUEST)).toMatchObject({ lane: "ferry", "memory-kind": "working", text: JSON.stringify(ARRAY) });
    const seen = JSON.stringify([...h.store]);
    expect(triggerPass(h.wiki)).toEqual({ ferry: "standing" });
    expect(JSON.stringify([...h.store])).toBe(seen);
  });
  test("a bare array, a versioned record pointer and a request already standing all hold", () => {
    const h = house(); landed(h, `done ${JSON.stringify(ARRAY)} end`, { returned: `${BACK}@${"c".repeat(64)}` });
    triggerPass(h.wiki);
    expect(JSON.parse(h.store.get(REQUEST)!["text"]!)).toEqual(ARRAY);
    const k = house(); landed(k, JSON.stringify(ARRAY));
    k.store.set(REQUEST, { title: REQUEST, lane: "ferry", text: "[]-by-the-familiar" });
    triggerPass(k.wiki);
    expect(k.store.get(REQUEST)!["text"]).toBe("[]-by-the-familiar");
  });
  test("a return with no array, or a malformed one, writes no request", () => {
    const a = house(); landed(a, "no candidates here");
    expect(triggerPass(a.wiki)).toEqual({ ferry: "invited" });
    expect(a.store.has(REQUEST)).toBe(false);
    const b = house(); landed(b, JSON.stringify([{ title: "x", action: "burn", reason: "r", sources: ["y"] }]));
    triggerPass(b.wiki);
    expect(b.store.has(REQUEST)).toBe(false);
  });
  test("the request and the invitation carry the landing's created stamp, so the burn reads its day from the record", () => {
    const h = house(); landed(h, JSON.stringify(ARRAY));
    h.store.set(`${LANE_HEAD}ferry`, { ...h.store.get(`${LANE_HEAD}ferry`)!, created: "20261202101500000" });
    triggerPass(h.wiki);
    expect(h.store.get(REQUEST)).toMatchObject({ created: "20261202101500000" });
    expect(h.store.get(`${INVITATION}ferry`)).toMatchObject({ created: "20261202101500000" });
  });
});
