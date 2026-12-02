import { describe, expect, test } from "vitest";
import { LANE_HEAD, INVITATION, SEAT, triggerPass, type TriggerWiki } from "../src/memory-aftermath-trigger.js";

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
  test("a head inside develop with its done marker invites its lane once", () => {
    const h = house(); h.stand();
    expect(triggerPass(h.wiki)).toEqual({ ferry: "invited" });
    expect(h.store.get(`${INVITATION}ferry`)).toMatchObject({ "aftermath-lane": "ferry", "aftermath-status": "landed", "aftermath-notice": "owed", about: `spirit/ferry@${sha}`, request: "lar:///ha.ka.ba/kahua/memory/aftermath/ferry" });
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
});
