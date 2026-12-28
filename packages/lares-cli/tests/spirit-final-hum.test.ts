/**
 * spirit-final-hum.test.ts — a landed lane's final hum (lar:///agathodaemon.the-rite-folds-at-landing): the hum lifts the lane's
 * gems into their homes, then burns the traces it marked under the lane-head's landed git head, the one receipt road Talos's
 * landing rides. No ash pin, no `ash/`/`ashed/` tag, no pool: git holds the ashes, and the answer names the head.
 */
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, test, vi } from "vitest";

type Fields = Record<string, string>;
const h = vi.hoisted(() => ({
  store: new Map<string, Record<string, string>>(),
  retain: new Set<string>(),
  calls: [] as Array<{ verb: string; args: Record<string, unknown> }>,
}));

/** The vessel's door over a map: the filters the final hum reads, the get, the put and the base-checked delete. */
function answer(verb: string, args: Record<string, unknown>): Record<string, unknown> {
  const hashOf = (f: Fields) => `sha256-${createHash("sha256").update(JSON.stringify(Object.keys(f).sort().map((k) => [k, f[k]]))).digest("hex")}`;
  if (verb === "wiki-filter") {
    const f = String(args["filter"]);
    const named = [...f.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]!);
    if (f.endsWith("+[lares.retain[]]")) return { titles: named.map((t) => `${h.retain.has(t) ? "RETAIN" : "REVIEW"} ${t} · ${h.retain.has(t) ? "a link still reaches it" : "eligible"}`) };
    const prefixes = [...f.matchAll(/\[prefix\[([^\]]+)\]\]/g)].map((m) => m[1]!);
    return { titles: [...h.store.keys()].filter((t) => prefixes.some((p) => t.startsWith(p))) };
  }
  const title = String(args["title"]);
  if (verb === "tiddler-get") {
    const f = h.store.get(title);
    return { title, tiddler: f === undefined ? null : { fields: { ...f }, hash: hashOf(f) } };
  }
  if (verb === "tiddler-put") {
    const fields = Object.fromEntries(Object.entries((args["fields"] ?? {}) as Fields).map(([k, v]) => [k, String(v)]));
    const was = h.store.get(title) ?? {};
    const tags = [...new Set([...(was["tags"] ?? "").split(" ").filter(Boolean), ...((args["tagsAdd"] ?? []) as string[])])].join(" ");
    h.store.set(title, { ...was, ...fields, title, ...(tags === "" ? {} : { tags }), ...(typeof args["text"] === "string" ? { text: args["text"] as string } : {}) });
    return { title, decision: "put" };
  }
  if (verb === "tiddler-delete") {
    const f = h.store.get(title);
    if (f === undefined) return { title, decision: "absent" };
    if (args["base"] !== hashOf(f)) return { title, decision: "conflict" };
    h.store.delete(title);
    return { title, decision: "removed" };
  }
  return { refuse: `unknown verb ${verb}` };
}

import { finalHum } from "../src/commands/spirit-otakiage.js";

const M = "lar:///ha.ka.ba/memory/";
const S = `${M}stream/ferry-`;
const A = "a".repeat(40);
const HEAD = `spirit/ferry@${A}`;
const put = (title: string, f: Fields) => h.store.set(title, { title, ...f });
const world = () => ({ get: (t: string) => h.store.get(t), titles: (prefix: string) => [...h.store.keys()].filter((t) => t.startsWith(prefix)).sort() });
const door = async (verb: string, args: Record<string, unknown>) => { h.calls.push({ verb, args }); return answer(verb, args); };
const hum = () => finalHum(door, { lane: "ferry", world: world(), recipe: "default" });

beforeEach(() => {
  h.store.clear(); h.retain.clear(); h.calls.length = 0;
  put(`${M}lane-head/ferry`, { about: HEAD, ancestry: "in-develop" });
  put(`${S}11111111-claim`, { stream: "ferry", note: "claim: the fold lands", tags: "ash-ready", folded: "lar:///ha.ka.ba/shrine/spirit/ferry#/kulana" });
  put(`${M}seat/ferry/1`, { status: "revoked", tags: "ash-ready" });
  put(`${M}seat/oar/1`, { status: "revoked", tags: "ash-ready" });
  put(`${S}33333333-ruling`, { stream: "ferry", note: "ruling: the fold rides hum" });
});

describe("the final hum lifts, then burns under the landed git head (one receipt road)", () => {
  test("RED: gems lift into their homes; the marked traces burn under the lane-head's head, the receipt naming it; no ash tag, no pool", async () => {
    put(`${S}55555555-catma`, { stream: "ferry", note: "catma: the burn keeps its restore" });
    put(`${S}66666666-lesson`, { stream: "ferry", note: "lesson: commit the pool before a live delete" });
    put(`${S}77777777-operator`, { stream: "ferry", note: "operator said \"keep this\"" });
    put(`${S}88888888-return`, { stream: "ferry", from: "lar:///ha.ka.ba/shrine/spirit/ferry/writer.lands.work", note: "return: shas and tests" });
    put(`${M}reference/discordian-catmas#/entry`, { text: "* //An old catma.//" });
    const out = await hum();
    expect(String(h.store.get(`${M}finding/ferry#/findings`)?.["text"])).toContain("* 33333333 · ruling: the fold rides hum");
    expect(String(h.store.get(`${M}reference/discordian-catmas#/entry`)?.["text"])).toContain("* 55555555 · catma: the burn keeps its restore");
    expect(String(h.store.get(`${M}lesson/ferry`)?.["text"])).toContain("* 66666666 · lesson: commit the pool before a live delete");
    expect(out.lifts.map((l) => l.id).sort()).toEqual(["33333333", "55555555", "66666666", "77777777"]);
    expect(out).not.toHaveProperty("otakiage");
    expect(out.burn?.receipt).toBe(HEAD);
    expect([...out.burn!.burned].sort()).toEqual([`${M}lane-head/ferry`, `${M}seat/ferry/1`, `${S}11111111-claim`, `${S}33333333-ruling`, `${S}55555555-catma`, `${S}66666666-lesson`, `${S}77777777-operator`].sort());
    expect(h.store.has(`${S}88888888-return`)).toBe(true);
    expect(h.store.has(`${M}seat/oar/1`)).toBe(true);
    // Each delete names the base it read: the door's own check, the same road Talos's fold takes.
    for (const c of h.calls.filter((c) => c.verb === "tiddler-delete" && c.args["recipe"] === "default")) expect(String(c.args["base"])).toMatch(/^sha256-/);
    const again = await hum();
    expect(again.lifts).toEqual([]);
  });

  test("RED: the work record and its slots burn with the lane's bookkeeping; its old findings carry to finding/<lane> first", async () => {
    put(`${M}aftermath-invitation/ferry`, { "aftermath-status": "landed" });
    put(`${M}forge/ferry`, { text: "! Ferry" });
    put(`${M}forge/ferry#/findings`, { text: "!! Findings\n* 99999999 · an old finding the work record held" });
    put(`${M}forge/ferryboat`, { text: "a neighbour" });
    const out = await hum();
    for (const t of [`${M}aftermath-invitation/ferry`, `${M}forge/ferry`, `${M}forge/ferry#/findings`]) expect(h.store.has(t), t).toBe(false);
    expect(out.burn!.burned).toContain(`${M}forge/ferry`);
    expect(h.store.has(`${M}forge/ferryboat`)).toBe(true);
    expect(String(h.store.get(`${M}finding/ferry#/findings`)?.["text"])).toContain("* 99999999 · an old finding the work record held");
  });

  test("a [[two words]] tag naming ash-ready inside it marks no trace for the burn", async () => {
    put(`${S}88888888-return`, { stream: "ferry", note: "return: shas and tests", tags: "[[two ash-ready words]]" });
    await hum();
    expect(h.store.has(`${S}88888888-return`)).toBe(true);
  });

  test("RED: an entry the house's retain law still reaches holds, named; the rest burn", async () => {
    h.retain.add(`${S}11111111-claim`);
    const out = await hum();
    expect(h.store.has(`${S}11111111-claim`)).toBe(true);
    expect(out.burn!.held).toEqual([{ title: `${S}11111111-claim`, why: "a link still reaches it" }]);
    expect(h.store.has(`${M}seat/ferry/1`)).toBe(false);
  });

  test("RED: with no landed head on the lane-head, the hum lifts and burns nothing, naming why", async () => {
    h.store.delete(`${M}lane-head/ferry`);
    const out = await hum();
    expect(out.burn).toBeNull();
    expect(out.refused?.code).toBe("final-hum-unreceipted");
    expect(h.calls.filter((c) => c.verb === "tiddler-delete" && c.args["recipe"] === "default")).toEqual([]);
    expect(h.store.has(`${M}seat/ferry/1`)).toBe(true);
  });

  test("the final hum takes the lane's floor verdict from the herm; another holder's verdict stays", async () => {
    const FLOOR_LAST = "lar:///ha.ka.ba/herm/floor/last/";
    put(`${FLOOR_LAST}ferry`, { holder: "ferry", verdict: "GREEN", code: "0" });
    put(`${FLOOR_LAST}oar`, { holder: "oar", verdict: "RED", code: "1" });
    const out = await hum();
    expect(h.store.has(`${FLOOR_LAST}ferry`)).toBe(false);
    expect(h.store.has(`${FLOOR_LAST}oar`)).toBe(true);
    expect(h.calls.filter((c) => c.verb === "tiddler-delete" && c.args["title"] === `${FLOOR_LAST}ferry`).map((c) => c.args["recipe"])).toEqual(["herm"]);
    expect(out.floor).toBe("removed");
    expect((await hum()).floor).toBe("absent");
  });
});
