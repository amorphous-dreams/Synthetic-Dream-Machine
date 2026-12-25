/**
 * crossing-twin — EVERY YANG NAMES ITS YIN (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin): a summons that crosses to
 * the forge island lays a twin on the home island (the stream's title in the shrine's own recipe, `msg-to` alone) so the home
 * `#/streams` view reads it out of reach; the far stream's hum burns that twin. A home record holding words or fields of its own
 * stays. The store keys on recipe AND title, as the house's islands do.
 */
import { describe, expect, it } from "vitest";
import { islandLabelTitle } from "@lararium/mesh/spirit-summons";
import { returnCard } from "./return-card.js";
import { closeEdge, residueUnset, twinOnly, type SummonCtx } from "../src/commands/spirit-summon.js";
import { seatLabelRead } from "../src/island-book-door.js";

// The island book reads its labels as records: this vessel holds the worn default and the forge, so `lar://forge/…` reads home.
seatLabelRead(async () => [{ title: islandLabelTitle("worn", "default") }, { title: islandLabelTitle("forge", "forge") }]);

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/agathodaemon-sprite-awakens";
const STREAM = `${SHRINE}/breath.burns.its-own-residue`;
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/agathodaemon-sprite-awakens/breath.burns.its-own-residue`;

function islands(home: Record<string, string> | null) {
  const store = new Map<string, Record<string, string>>();
  const key = (recipe: unknown, title: unknown) => `${String(recipe)}|${String(title)}`;
  store.set(key("forge", STREAM), { title: STREAM, text: "orders\n", breath: "hum", "msg-to": ADDRESS, "msg-from": "hand" });
  if (home !== null) store.set(key("default", STREAM), { title: STREAM, ...home });
  const deletes: string[] = [];
  const door: SummonCtx["door"] = async (_label, verb, a) => {
    const k = key(a["recipe"], a["title"]);
    if (verb === "tiddler-get") { const r = store.get(k); return r === undefined ? { tiddler: null } : { tiddler: { fields: r, hash: `sha256-${JSON.stringify(r).length}` } }; }
    if (verb === "tiddler-put") {
      const next = { ...(store.get(k) ?? { title: String(a["title"]) }), ...(a["fields"] as Record<string, string>) };
      for (const name of (a["unset"] ?? []) as string[]) delete next[name];
      store.set(k, next);
      return { decision: "put" };
    }
    return {};
  };
  const ctx: SummonCtx = {
    door, face: () => null, hand: () => true, now: () => new Date("2026-12-16T00:00:00Z"), summoned: () => null,
    launch: (async () => { throw new Error("no launch"); }) as unknown as SummonCtx["launch"],
    soft: async (verb, a) => {
      if (verb === "call") return { ok: true, output: returnCard(a, { read: (t, at) => store.get(key(at ?? "default", t)), write: (t, f, at) => { store.set(key(at ?? "default", t), { title: t, ...f }); } }) } as never;
      const k = key(a["recipe"], a["title"]);
      if (verb === "tiddler-delete") {
        const r = store.get(k);
        if (r === undefined) return { ok: true, output: { decision: "absent" } } as never;
        if (a["base"] !== `sha256-${JSON.stringify(r).length}`) return { ok: true, output: { decision: "conflict" } } as never;
        store.delete(k); deletes.push(k);
        return { ok: true, output: { decision: "removed" } } as never;
      }
      const was = store.get(k);
      // The put door's create-only law: a `create` put onto a standing title answers `exists` and moves nothing.
      if (a["create"] === true && a["append"] === undefined && was !== undefined) return { ok: true, output: { decision: "exists" } } as never;
      const base = was ?? { title: String(a["title"]), text: "" };
      const text = typeof a["text"] === "string" ? a["text"] : `${base["text"] ?? ""}${String(a["append"] ?? "")}`;
      store.set(k, { ...base, ...((a["fields"] as Record<string, string> | undefined) ?? {}), text });
      return { ok: true, output: { decision: "put" } } as never;
    },
  };
  return { ctx, store, deletes, home: () => store.get(key("default", STREAM)), far: () => store.get(key("forge", STREAM)) };
}

const hum = (ctx: SummonCtx) => closeEdge(ctx, { pet: "agathodaemon-sprite-awakens", stream: ADDRESS, bearing: null, words: "landed" } as never);

describe("the crossing's twin burns at the far hum", () => {
  it("reads twin-only by msg-to alone, envelope aside", () => {
    expect(twinOnly({ title: STREAM, "msg-to": ADDRESS }, ADDRESS)).toBe(true);
    expect(twinOnly({ title: STREAM, "msg-to": ADDRESS, text: "", modified: "x", revision: "3" }, ADDRESS)).toBe(true);
    expect(twinOnly({ title: STREAM, "msg-to": ADDRESS, text: "words" }, ADDRESS)).toBe(false);
    expect(twinOnly({ title: STREAM, "msg-to": ADDRESS, breath: "om" }, ADDRESS)).toBe(false);
    expect(twinOnly({ title: STREAM, "msg-to": "lar://elsewhere/x" }, ADDRESS)).toBe(false);
  });
  it("the hum burns the home twin and keeps the far stream's words", async () => {
    const w = islands({ "msg-to": ADDRESS });
    await hum(w.ctx);
    expect(w.home()).toBeUndefined();
    expect(w.deletes).toEqual([`default|${STREAM}`]);
    // The hum lands as the far stream's last entry (ah.lands.as-its-own-entry): the head keeps its brief, the entry holds the words.
    expect(w.far()!["text"]).toBe("orders\n");
    const entries = [...w.store.entries()].filter(([k]) => k.startsWith(`forge|${STREAM}/ah/`));
    expect(entries).toHaveLength(1);
    expect(entries[0]![1]).toMatchObject({ text: "landed", breath: "hum", bearing: "breath.burns.its-own-residue" });
    expect(entries[0]![1]).not.toHaveProperty("writer");
    expect(w.far()!["returned"]).toBe("2026-12-16T00:00:00.000Z");
  });
  it("a home record holding its own words or fields stays", async () => {
    const w = islands({ "msg-to": ADDRESS, text: "a hand wrote here" });
    await hum(w.ctx);
    expect(w.home()).toBeDefined();
    const v = islands({ "msg-to": ADDRESS, act: "x" });
    await hum(v.ctx);
    expect(v.home()).toBeDefined();
  });
  it("no twin, no burn", async () => {
    const w = islands(null);
    await hum(w.ctx);
    expect(w.deletes).toEqual([]);
  });
});

describe("a refusal's residue burns at the next answer", () => {
  it("om and hum unset refused and why, a refusal or an ask keeps them, an answer naming its own why keeps that one", () => {
    expect(residueUnset({ breath: "om", pid: "1" })).toEqual(["refused", "why"]);
    expect(residueUnset({ breath: "hum" })).toEqual(["refused", "why"]);
    expect(residueUnset({ breath: "hum", why: "spawn ENOENT" })).toEqual(["refused"]);
    expect(residueUnset({ breath: "refused", refused: "x", why: "y" })).toEqual([]);
    expect(residueUnset({ breath: "ask" })).toEqual([]);
  });
});
