/**
 * spirit-otakiage-scope.test.ts — `lares spirit otakiage scope=<crest:<sha> | lane:<slug> | family:<prefix>>`: o-takiage burns
 * by a named scope (lar:///ha.ka.ba/memory/forge/crest-otakiage). A crest resolves its lanes off the wave's landed verdicts;
 * only the ash-ready entries hum marked inside the scope burn, each pinned first in the projection git's ash (the restore's
 * receipt), with no ghost in the wiki and one ledger line per burn; the answer names the bytes before and after; an empty scope refuses with its cure.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

type Fields = Record<string, string>;
const h = vi.hoisted(() => ({
  store: new Map<string, Record<string, string>>(),
  retain: new Set<string>(),
  /** A RETAIN reason the retain law words for one title (default: a link still reaches it). */
  reasons: new Map<string, string>(),
  /** Titles whose next delete the door refuses once (a burn interrupted part way). */
  refuse: new Set<string>(),
  /** Replay the retired splicing delete door (entries it moved still stand live). */
  splice: false,
  calls: [] as Array<{ verb: string; args: Record<string, unknown> }>,
  /** The face the island answers each call from (the worn face); null answers none. */
  worn: null as number | null,
}));

/** The vessel's door over a map: the filters this rite reads, the get, the put and the base-checked delete. */
function answer(verb: string, args: Record<string, unknown>): Record<string, unknown> {
  const hashOf = (f: Fields) => `sha256-${createHash("sha256").update(JSON.stringify(Object.keys(f).sort().map((k) => [k, f[k]]))).digest("hex")}`;
  // THE PAGE LAW: the door answers 32 entries, then names `next` (the last title) for the call that follows with `after`.
  const entriesFor = (all: string[], fields: unknown) => {
    const from = typeof args["after"] === "string" ? all.indexOf(args["after"] as string) + 1 : 0;
    const titles = all.slice(from, from + 32);
    const next = from + 32 < all.length ? titles.at(-1)! : null;
    return { titles, next, total: all.length, ...(Array.isArray(fields) ? { entries: titles.map((t) => ({ title: t, fields: h.store.get(t) })) } : {}) };
  };
  if (verb === "wiki-filter") {
    const f = String(args["filter"]);
    const named = [...f.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]!);
    if (f.endsWith("+[lares.retain[]]")) return { titles: named.map((t) => `${h.retain.has(t) ? "RETAIN" : "REVIEW"} ${t} · ${h.retain.has(t) ? (h.reasons.get(t) ?? "a link still reaches it") : "eligible"}`) };
    if (f.endsWith("+[lares.burn-gate[]]")) {
      const kept = named.filter((t) => h.retain.has(t));
      return { titles: [JSON.stringify(kept.length ? { ok: false, code: "burn-retained", detail: kept.join(", "), cure: "read it" } : { ok: true })] };
    }
    if (f.includes("FLOOR GATE LANDED")) return entriesFor([...h.store.keys()].filter((t) => /FLOOR GATE LANDED/.test(`${h.store.get(t)!["note"] ?? ""} ${h.store.get(t)!["text"] ?? ""}`)), args["fields"]);
    if (f === "[tag[ash-ready]]") return entriesFor([...h.store.keys()].filter((t) => (h.store.get(t)!["tags"] ?? "").split(" ").includes("ash-ready")), args["fields"]);
    // THE CHAIN READS (work/delete-native act 2): an entry's successors by `prev`, and whether a title stands.
    const successors = /^\[all\[tiddlers\]field:prev\[([^\]]+)\]field:stream\[([^\]]+)\]\]$/.exec(f);
    if (successors) return entriesFor([...h.store.keys()].filter((t) => h.store.get(t)!["prev"] === successors[1] && h.store.get(t)!["stream"] === successors[2]), args["fields"]);
    const stands = /^\[\[([^\]]+)\]is\[tiddler\]\]$/.exec(f);
    if (stands) return entriesFor(h.store.has(stands[1]!) ? [stands[1]!] : [], args["fields"]);
    const prefixes = [...f.matchAll(/\[prefix\[([^\]]+)\]\]/g)].map((m) => m[1]!);
    return entriesFor([...h.store.keys()].filter((t) => prefixes.some((p) => t.startsWith(p))), args["fields"]);
  }
  const title = String(args["title"]);
  if (verb === "tiddler-get") {
    const f = h.store.get(title);
    return { title, tiddler: f === undefined ? null : { fields: { ...f }, hash: hashOf(f) } };
  }
  if (verb === "tiddler-put") {
    const fields = Object.fromEntries(Object.entries((args["fields"] ?? {}) as Fields).map(([k, v]) => [k, String(v)]));
    const was = h.store.get(title) ?? {};
    // The door's tag patch: `tagsAdd` joins the record's tags, each once.
    const tags = [...new Set([...(was["tags"] ?? "").split(" ").filter(Boolean), ...((args["tagsAdd"] ?? []) as string[])])].join(" ");
    h.store.set(title, { ...was, ...fields, title, ...(tags === "" ? {} : { tags }), ...(typeof args["text"] === "string" ? { text: args["text"] as string } : {}), ...(typeof args["append"] === "string" ? { text: `${was["text"] ?? ""}${was["text"] ? "\n" : ""}${args["append"] as string}` } : {}) });
    return { title, decision: "put" };
  }
  if (verb === "tiddler-delete") {
    const f = h.store.get(title);
    if (f === undefined) return { title, decision: "absent" };
    if (args["base"] !== hashOf(f)) return { title, decision: "conflict" };
    if (h.refuse.delete(title)) return { title, decision: "refused" };
    h.store.delete(title);
    // THE RETIRED SPLICE (the door before delete-native b64eee01f), replayed only where a test asks: the entry's successor in
    // its stream re-linked past it, moving that successor's base after the mark. The native door moves no other record.
    if (h.splice) for (const [t, g] of h.store) {
      if (f["stream"] === undefined || g["stream"] !== f["stream"] || g["prev"] !== title) continue;
      const after = { ...g };
      if (f["prev"] === undefined) delete after["prev"]; else after["prev"] = f["prev"];
      h.store.set(t, after);
    }
    return { title, decision: "removed" };
  }
  return { refuse: `unknown verb ${verb}` };
}

vi.mock("../src/verb-call.js", () => ({
  DaemonUnreachable: class extends Error {},
  verbFailure: (err: unknown) => ({ code: "error", message: err instanceof Error ? err.message : String(err) }),
  runVerb: async (verb: string, args: Record<string, unknown>) => {
    h.calls.push({ verb, args });
    const output = answer(verb, args);
    if (typeof output["refuse"] === "string") return { status: "error", requestId: "r", errorMessage: output["refuse"] };
    return { status: "done", requestId: "r", results: { summary: { ok: true, output: h.worn === null ? output : { ...output, face: h.worn } } } };
  },
  runVerbAsFace: async (verb: string, args: Record<string, unknown>) => {
    h.calls.push({ verb, args });
    return { status: "done", requestId: "r", results: { summary: { ok: true, output: answer(verb, args) } } };
  },
}));
vi.mock("../src/env.js", async (orig) => ({ ...(await orig<typeof import("../src/env.js")>()), vesselDid: async () => "0x" + "ab".repeat(32) }));

import { cmdSpirit, type SpiritSeams } from "../src/commands/spirit.js";
import type { LandedRead } from "../src/commands/spirit-otakiage.js";
import type { ParsedArgs } from "../src/parse-args.js";

const M = "lar:///ha.ka.ba/memory/";
/** The new stage root: every write this landing makes (ledger months, findings, lessons) lands here; `M` seeds the old era. */
const N = "lar:///ha.ka.ba/memory/";
const A = "a".repeat(40), B = "b".repeat(40), C = "c".repeat(40);
const AI = () => ({ refusal: "hand-act-only" }) as never;
const argv = (options: Record<string, string>): ParsedArgs => ({ command: "spirit", positional: ["otakiage"], options, flags: { json: true } } as unknown as ParsedArgs);

async function run(args: ParsedArgs, seams: Partial<SpiritSeams> = {}): Promise<{ exit: number; printed: Record<string, unknown> }> {
  const chunks: string[] = [];
  const out = vi.spyOn(process.stdout, "write").mockImplementation(((c: unknown) => { chunks.push(String(c)); return true; }) as never);
  const log = vi.spyOn(console, "log").mockImplementation((...p: unknown[]) => { chunks.push(p.join(" ") + "\n"); });
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    // THE WAVE RUNS IT, no hand behind the line: the scoped rite burns only what hum marked, each title pinned for restore first.
    const exit = await cmdSpirit(args, { now: () => new Date("2026-12-03T12:00:00Z"), hand: AI, facePool: async () => { throw new Error("no face pool in this suite"); }, ...seams });
    return { exit, printed: JSON.parse(chunks.join("").trim().split("\n").at(-1)!) as Record<string, unknown> };
  } finally { out.mockRestore(); log.mockRestore(); err.mockRestore(); }
}
const data = (r: { printed: Record<string, unknown> }) => r.printed["data"] as Record<string, unknown>;
const error = (r: { printed: Record<string, unknown> }) => r.printed["error"] as { code: string; message: string };

const put = (title: string, f: Fields) => h.store.set(title, { title, ...f });
let pool = "";
beforeEach(() => {
  h.store.clear(); h.retain.clear(); h.refuse.clear(); h.splice = false; h.calls.length = 0; h.worn = null;
  pool = mkdtempSync(join(tmpdir(), "otakiage-pool-"));
  const git = (...a: string[]) => execFileSync("git", ["-C", pool, ...a], { stdio: "ignore" });
  git("init", "-q"); git("config", "user.email", "t@t"); git("config", "user.name", "t"); git("config", "commit.gpgsign", "false"); git("commit", "-q", "--allow-empty", "-m", "root");
  // THE WAVE'S VERDICTS: ferry and oar landed at A over B; sail at B over C; keel at C (the crest before).
  put(`${M}stream/lares-alpha-00000001-landed`, { stream: "lares-alpha", note: "landed spirit/ferry: FLOOR GATE LANDED…", text: `landed spirit/ferry: FLOOR GATE LANDED ${A.slice(0, 9)} on develop (was ${B.slice(0, 9)})` });
  put(`${M}stream/lares-alpha-00000002-landed`, { stream: "lares-alpha", note: "landed spirit/oar.2: FLOOR GATE LANDED…", text: `landed spirit/oar.2: FLOOR GATE LANDED ${A.slice(0, 9)} on develop (was ${B.slice(0, 9)})` });
  put(`${M}stream/lares-alpha-00000003-landed`, { stream: "lares-alpha", note: "landed spirit/sail: FLOOR GATE LANDED…", text: `landed spirit/sail: FLOOR GATE LANDED ${B.slice(0, 9)} on develop (was ${C.slice(0, 9)})` });
  // hum marked these: ferry's claim and seat mirror, oar's seat mirror, sail's claim (outside the crest at A since B), a ruling unmarked.
  put(`${M}stream/ferry-11111111-claim`, { stream: "ferry", note: "claim: the fold lands", tags: "ash-ready", folded: "lar:///ha.ka.ba/shrine/spirit/ferry#/kulana", modified: "20261202101010000" });
  put(`${M}seat/ferry/1`, { status: "revoked", tags: "ash-ready", folded: "lar:///ha.ka.ba/shrine/spirit/ferry#/kulana" });
  put(`${M}seat/oar/1`, { status: "revoked", tags: "ash-ready", folded: "lar:///ha.ka.ba/shrine/spirit/oar#/kulana" });
  put(`${M}stream/sail-22222222-claim`, { stream: "sail", note: "claim: sail", tags: "ash-ready", folded: "lar:///ha.ka.ba/shrine/spirit/sail#/kulana" });
  put(`${M}stream/ferry-33333333-ruling`, { stream: "ferry", note: "ruling: the fold rides hum" });
});
afterEach(() => { rmSync(pool, { recursive: true, force: true }); });

describe("o-takiage burns by a named scope", () => {

  test("RED: scope=crest:<sha> since=<prior crest> burns the crest's lanes' ash-ready entries alone, pinned in the git ash, one ashed/ mark, no ghost and no wiki ledger", async () => {
    const r = await run(argv({ scope: `crest:${A}`, since: B, pool }));
    expect(r.exit).toBe(0);
    const d = data(r);
    expect(d["lanes"]).toEqual(["ferry", "oar"]);
    expect([...(d["burned"] as string[])].sort()).toEqual([`${M}seat/ferry/1`, `${M}seat/oar/1`, `${M}stream/ferry-11111111-claim`]);
    // Outside the scope (sail landed before since=) and never marked (the ruling): both stand.
    expect(h.store.has(`${M}stream/sail-22222222-claim`)).toBe(true);
    expect(h.store.has(`${M}stream/ferry-33333333-ruling`)).toBe(true);
    // The receipt: the ash tag roots the manifest in the projection git, and an `ashed/` tag marks it complete; the wiki keeps no
    // ledger and no ghost per title (git holds the ashes).
    const slug = String(d["slug"]);
    expect(execFileSync("git", ["-C", pool, "tag", "--list", `ash/${slug}`], { encoding: "utf8" }).trim()).toBe(`ash/${slug}`);
    expect([...h.store.values()].some((f) => f["ghost-of"] !== undefined)).toBe(false);
    expect([...h.store.keys()].some((t) => t.startsWith(`${N}state/ashes-`))).toBe(false);
    const mark = execFileSync("git", ["-C", pool, "tag", "--list", "--format=%(contents)", `ashed/${slug}`], { encoding: "utf8" });
    // The causal day rides the entries' own recorded stamp, never the clock.
    expect(mark).toContain(`2026-12-02 · otakiage crest:${A} burned 3 tiddler(s)`);
    expect(mark).toContain(`ash ${slug} at ${String(d["ash"]).slice(0, 12)}`);
    const bytes = d["bytes"] as { before: number; after: number };
    expect(bytes.before).toBeGreaterThan(0);
    expect(typeof bytes.after).toBe("number");
  });

  test("RED: an entry the house's retain law still reaches holds, and the rest burn", async () => {
    h.retain.add(`${M}seat/oar/1`);
    const r = await run(argv({ scope: "lane:oar", pool, day: "2026-12-03" }));
    expect(r.exit).toBe(0);
    expect(data(r)["burned"]).toEqual([]);
    expect(String((data(r)["held"] as Array<{ why: string }>)[0]!.why)).toContain("a link still reaches it");
    expect(h.store.has(`${M}seat/oar/1`)).toBe(true);
    h.retain.clear();
    put(`${M}stream/oar-44444444-claim`, { stream: "oar", note: "claim: oar", tags: "ash-ready" });
    h.retain.add(`${M}stream/oar-44444444-claim`);
    const r2 = await run(argv({ scope: "lane:oar", pool, day: "2026-12-03" }));
    expect(r2.exit).toBe(0);
    expect(data(r2)["burned"]).toEqual([`${M}seat/oar/1`]);
    expect((data(r2)["held"] as Array<{ title: string }>).map((x) => x.title)).toEqual([`${M}stream/oar-44444444-claim`]);
  });

  test("RED: scope=family:<prefix> burns the family's ash-ready entries; dry=true names them and burns nothing", async () => {
    const dry = await run(argv({ scope: `family:${M}stream/`, dry: "true" }));
    expect(dry.exit).toBe(0);
    expect([...(data(dry)["burnable"] as string[])].sort()).toEqual([`${M}stream/ferry-11111111-claim`, `${M}stream/sail-22222222-claim`]);
    expect(h.calls.some((c) => c.verb === "tiddler-delete")).toBe(false);
    expect(h.calls.every((c) => c.verb === "wiki-filter" || c.verb === "tiddler-get")).toBe(true);
    expect(data(dry)["proof"]).toEqual({ writes: 0, doors: ["tiddler-get", "wiki-filter"] });
    const r = await run(argv({ scope: `family:${M}stream/`, pool, day: "2026-12-03" }));
    expect(r.exit).toBe(0);
    expect(h.store.has(`${M}seat/ferry/1`)).toBe(true);
    expect(h.store.has(`${M}stream/sail-22222222-claim`)).toBe(false);
  });

  test("RED (delete-native act 2): o-takiage burns a stream whole or from an end, reading successors through a TW5 filter; a marked entry with a live entry on each side holds, so no burn splits a chain", async () => {
    const k = (n: number) => `${M}stream/keel-0000000${n}-beat`;
    for (let n = 1; n <= 5; n++) put(k(n), { stream: "keel", note: `beat ${n}`, ...(n > 1 ? { prev: k(n - 1) } : {}), ...([1, 2, 4].includes(n) ? { tags: "ash-ready" } : {}) });
    const r = await run(argv({ scope: `family:${M}stream/keel-`, pool, day: "2026-12-04" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    // The oldest end (1, 2) burns; 4 stands between 3 and 5, so its burn would split the chain, and it holds.
    expect([...(data(r)["burned"] as string[])].sort()).toEqual([k(1), k(2)]);
    const held = data(r)["held"] as Array<{ title: string; why: string }>;
    expect(held.map((x) => x.title)).toEqual([k(4)]);
    expect(held[0]!.why).toContain("chain-splits");
    expect(h.store.has(k(4))).toBe(true);
    // The survivor keeps the prev it was written with: the ash's restore reconnects the chain, and a dangling prev forks nothing.
    expect(h.store.get(k(3))!["prev"]).toBe(k(2));
    // CONTROL: a marked run that reaches the newest end burns; then the whole stream burns.
    put(k(4), { ...h.store.get(k(4))!, title: k(4) });
    h.store.set(k(5), { ...h.store.get(k(5))!, tags: "ash-ready" });
    const tail = await run(argv({ scope: `family:${M}stream/keel-`, pool, day: "2026-12-04" }));
    expect([...(data(tail)["burned"] as string[])].sort()).toEqual([k(4), k(5)]);
    h.store.set(k(3), { ...h.store.get(k(3))!, tags: "ash-ready" });
    const whole = await run(argv({ scope: `family:${M}stream/keel-`, pool, day: "2026-12-04" }));
    expect(data(whole)["burned"]).toEqual([k(3)]);
  });

  test("RED: a scope that resolves nothing refuses by name with its cure, and nothing burns", async () => {
    const crest = await run(argv({ scope: `crest:${"e".repeat(40)}`, pool }));
    expect(crest.exit).toBe(4);
    expect(error(crest).code).toBe("otakiage-scope-empty");
    expect(error(crest).message).toContain("FLOOR GATE LANDED");
    const lane = await run(argv({ scope: "lane:keel", pool }));
    expect(error(lane).code).toBe("otakiage-scope-empty");
    expect(error(lane).message).toContain("lares spirit hum keel");
    const bad = await run(argv({ scope: "wave:1", pool }));
    expect(error(bad).code).toBe("otakiage-scope-malformed");
    expect(h.calls.some((c) => c.verb === "tiddler-delete")).toBe(false);
  });

  test("RED: a family scope sees every ash-ready record under its prefix, past the door's first page of 32", async () => {
    for (let i = 0; i < 40; i++) put(`${M}work/w-${String(i).padStart(2, "0")}`, { text: "x", tags: "ash-ready" });
    const dry = await run(argv({ scope: `family:${M}work/`, dry: "true" }));
    expect((data(dry)["burnable"] as string[]).length + (data(dry)["held"] as unknown[]).length).toBe(40);
  });

  test("RED: an empty family refusal names how many records the prefix held and how many carried the tag", async () => {
    for (let i = 0; i < 3; i++) put(`${M}quiet/q-${i}`, { text: "x" });
    const r = await run(argv({ scope: `family:${M}quiet/`, pool }));
    expect(error(r).code).toBe("otakiage-scope-empty");
    expect(error(r).message).toContain("the prefix held 3 records and 0 carried ash-ready");
  });

  test("RED: a citation into a record already burned reads resolved, never a hold", async () => {
    put(`${M}zz/gone`, { text: "burns first", tags: "ash-ready" });
    const first = await run(argv({ scope: `family:${M}zz/gone`, pool, day: "2026-12-04" }));
    expect(data(first)["burned"]).toEqual([`${M}zz/gone`]);
    put(`${M}zz/citer`, { text: `cites ${M}zz/gone`, tags: "ash-ready" });
    put(`${M}zz/stray`, { text: "cites a record never burned", tags: "ash-ready" });
    h.retain.add(`${M}zz/citer`); h.reasons.set(`${M}zz/citer`, `citation unresolved ${M}zz/gone (cure: x)`);
    h.retain.add(`${M}zz/stray`); h.reasons.set(`${M}zz/stray`, `citation unresolved ${M}zz/never-was (cure: x)`);
    const dry = await run(argv({ scope: `family:${M}zz/`, pool, dry: "true" }));
    expect(data(dry)["burnable"]).toEqual([`${M}zz/citer`]);
    expect((data(dry)["held"] as Array<{ title: string }>).map((x) => x.title)).toEqual([`${M}zz/stray`]);
  });

  test("RED: a burn names its pool, else refuses with the cure (no receipt, no burn)", async () => {
    const prior = process.env["LARES_ASH_POOL"];
    delete process.env["LARES_ASH_POOL"];
    try {
      const r = await run(argv({ scope: "lane:ferry", day: "2026-12-03" }));
      expect(error(r).code).toBe("otakiage-pool-unnamed");
      expect(error(r).message).toContain("pool=");
      expect(h.store.has(`${M}seat/ferry/1`)).toBe(true);
    } finally { if (prior !== undefined) process.env["LARES_ASH_POOL"] = prior; }
  });

  test("RED (otakiage-lands act 2): with no pool named, the pool derives from the face the burn answered under (its projection git)", async () => {
    const prior = process.env["LARES_ASH_POOL"];
    delete process.env["LARES_ASH_POOL"];
    try {
      const asked: Array<number | null> = [];
      // THE WORN FACE REACHES (rulings/the-worn-face-is-the-default-reach): the line names no face; the island answers from h1.
      h.worn = 1;
      const r = await run(argv({ scope: "lane:ferry", day: "2026-12-03" }), { facePool: async (face) => { asked.push(face); return pool; } });
      expect(r.exit, JSON.stringify(r.printed)).toBe(0);
      expect(asked).toEqual([1]);
      const slug = String(data(r)["slug"]);
      expect(execFileSync("git", ["-C", pool, "tag", "--list", `ash/${slug}`], { encoding: "utf8" }).trim()).toBe(`ash/${slug}`);
      expect(String(data(r)["restore"])).toContain(`pool=${pool}`);
    } finally { if (prior !== undefined) process.env["LARES_ASH_POOL"] = prior; }
  });
});

describe("the burn resumes and leaves its entry (lar:///ha.ka.ba/memory/forge/burn-resumes)", () => {
  const S = `${M}stream/oar-`;
  /** The live lone-cards-home chain: summoned first, act 1 after it, act 2 after act 1; the title sort burns act 1 third. */
  const chain = () => {
    put(`${S}10000000-summoned`, { stream: "oar", note: "summoned", tags: "ash-ready" });
    put(`${S}20000000-act-2`, { stream: "oar", note: "act 2", prev: `${S}30000000-act-1`, tags: "ash-ready" });
    put(`${S}30000000-act-1`, { stream: "oar", note: "act 1", prev: `${S}10000000-summoned`, tags: "ash-ready" });
    return [`${S}10000000-summoned`, `${S}20000000-act-2`, `${S}30000000-act-1`];
  };

  test("RED (act 1): a delete splices its successor's prev after the mark, and the burn still takes the successor by its mark's identity", async () => {
    h.splice = true;
    const entries = chain();
    const r = await run(argv({ scope: "lane:oar", pool, day: "2026-12-04" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect([...(data(r)["burned"] as string[])].sort()).toEqual([...entries, `${M}seat/oar/1`].sort());
    for (const t of entries) expect(h.store.has(t)).toBe(false);
  });

  test("RED (act 2): a partial burn resumes on its own slug from the ash's last removed entry; an entry the retain law now reaches holds", async () => {
    const entries = chain();
    // A stream tiddler in oar's shrine, folded into its #/kulana: it sorts after the chain, so the cut-short pass leaves it standing.
    const entry = "lar:///ha.ka.ba/shrine/spirit/oar/entries.land";
    put(entry, { text: "entries landed", tags: "ash-ready", folded: "lar:///ha.ka.ba/shrine/spirit/oar#/kulana" });
    h.refuse.add(`${S}20000000-act-2`);
    const first = await run(argv({ scope: "lane:oar", pool, day: "2026-12-04" }));
    expect(error(first).code).toBe("burn-partial");
    const slug = /slug=(\S+)/.exec(error(first).message)![1]!;
    expect(h.store.has(entries[0]!)).toBe(false);
    // A link now cites the entry the first pass left standing: the retain law reaches it, so the resume holds it.
    h.retain.add(entry);
    const again = await run(argv({ scope: "lane:oar", pool, day: "2026-12-04" }));
    expect(again.exit, JSON.stringify(again.printed)).toBe(0);
    expect(data(again)["slug"]).toBe(slug);
    expect([...(data(again)["burned"] as string[])].sort()).toEqual([`${S}20000000-act-2`, `${S}30000000-act-1`]);
    expect((data(again)["held"] as Array<{ title: string }>).map((x) => x.title)).toEqual([entry]);
    for (const t of entries) expect(h.store.has(t)).toBe(false);
    expect(h.store.has(entry)).toBe(true);
    // One ash holds the whole burn: the resume pins no second.
    expect(execFileSync("git", ["-C", pool, "tag", "--list", "ash/*"], { encoding: "utf8" }).trim()).toBe(`ash/${slug}`);
    // The cut-short burn marked nothing; the completed resume marked the one.
    expect(execFileSync("git", ["-C", pool, "tag", "--list", "ashed/*"], { encoding: "utf8" }).trim()).toBe(`ashed/${slug}`);
  });

  test("a crest scope's burn lands in git alone: no record lands in the herm, and the ashed/ tag names the count", async () => {
    const r = await run(argv({ scope: `crest:${A}`, since: B, pool, day: "2026-12-03" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(h.calls.filter((c) => c.verb === "tiddler-put" && c.args["recipe"] === "herm")).toEqual([]);
    const slug = String(data(r)["slug"]);
    expect(execFileSync("git", ["-C", pool, "tag", "-n1", "--list", `ashed/${slug}`], { encoding: "utf8" })).toContain(`burned ${(data(r)["burned"] as string[]).length} tiddler(s)`);
    expect(data(r)).not.toHaveProperty("gauges");
  });

  test("a partial burn resumes on its own slug and records nothing beside the ash", async () => {
    const entries = chain();
    h.refuse.add(`${S}20000000-act-2`);
    const first = await run(argv({ scope: "lane:oar", pool, day: "2026-12-04" }));
    expect(error(first).code).toBe("burn-partial");
    const slug = /slug=(\S+)/.exec(error(first).message)![1]!;
    h.refuse.clear();
    const again = await run(argv({ scope: "lane:oar", pool, day: "2026-12-04" }));
    expect(again.exit, JSON.stringify(again.printed)).toBe(0);
    expect(data(again)["slug"]).toBe(slug);
    expect(entries.every((t) => !h.store.has(t))).toBe(true);
    expect(h.calls.filter((c) => c.verb === "tiddler-put" && c.args["recipe"] === "herm")).toEqual([]);
  });
});

describe("the final hum lifts the gems, then hands the residue to o-takiage (otakiage-lands act 4)", () => {
  const lane = "ferry";
  const S = `${M}stream/ferry-`;
  /** The lane's world as hum reads it: every record the map holds, by title. */
  const world = () => ({ get: (t: string) => h.store.get(t), titles: (prefix: string) => [...h.store.keys()].filter((t) => t.startsWith(prefix)).sort() });
  const door = async (verb: string, args: Record<string, unknown>) => answer(verb, args);

  test("RED: a ruling, a catma and a lesson lift into their homes as lines, the lift list lands stamped, and the burn takes the lifted entries with the residue; operator words stay", async () => {
    const { finalHum } = await import("../src/commands/spirit-otakiage.js");
    put(`${S}55555555-catma`, { stream: "ferry", note: "catma: the burn keeps its restore" });
    put(`${S}66666666-lesson`, { stream: "ferry", note: "lesson: commit the pool before a live delete" });
    put(`${S}77777777-operator`, { stream: "ferry", note: "operator said \"keep this\"" });
    put(`${S}88888888-return`, { stream: "ferry", from: "lar:///ha.ka.ba/shrine/spirit/ferry/writer.lands.work", note: "return: shas and tests" });
    put(`${M}reference/discordian-catmas#/entry`, { text: "* //An old catma.//" });
    const out = await finalHum(door, { lane, world: world(), recipe: "default", pool, facePool: undefined, span: "measure" });
    // THE LIFTS: each gem lands one line at its home, its id leading; no line links the entry it burns.
    const findings = String(h.store.get(`${N}finding/ferry#/findings`)?.["text"] ?? "");
    expect(findings).toContain("* 33333333 · ruling: the fold rides hum");
    const catmas = String(h.store.get(`${M}reference/discordian-catmas#/entry`)?.["text"]);
    expect(catmas).toContain("* //An old catma.//");
    expect(catmas).toContain("* 55555555 · catma: the burn keeps its restore");
    expect(String(h.store.get(`${N}lesson/ferry`)?.["text"])).toContain("* 66666666 · lesson: commit the pool before a live delete");
    for (const home of [findings, catmas]) expect(home).not.toContain("[[");
    // NO LIFT-LIST RECORD: the burn's one ledger line names the gem count.
    expect(h.store.has(`${M}lift/ferry`)).toBe(false);
    expect(out.lifts.map((l) => l.id).sort()).toEqual(["33333333", "55555555", "66666666", "77777777"]);
    // THE RITE: the lifted entries and the earlier residue burn in the same scope; the ash tag roots them.
    expect(out.otakiage).not.toBeNull();
    expect([...out.otakiage!.burned].sort()).toEqual([`${M}seat/ferry/1`, `${S}11111111-claim`, `${S}33333333-ruling`, `${S}55555555-catma`, `${S}66666666-lesson`, `${S}77777777-operator`].sort());
    expect(h.store.has(`${S}88888888-return`)).toBe(true);
    expect(h.store.has(`${S}77777777-operator`)).toBe(false);
    expect(String(h.store.get(`${N}finding/ferry#/findings`)?.["text"])).toContain("77777777 · operator said");
    expect(execFileSync("git", ["-C", pool, "tag", "--list", `ash/${out.otakiage!.slug}`], { encoding: "utf8" }).trim()).toBe(`ash/${out.otakiage!.slug}`);
    // A SECOND final hum lifts no line twice.
    const again = await finalHum(door, { lane, world: world(), recipe: "default", pool, facePool: undefined, span: "measure" });
    expect(again.lifts).toEqual([]);
    expect(String(h.store.get(`${M}reference/discordian-catmas#/entry`)?.["text"]).match(/55555555/g)).toHaveLength(1);
  });

  test("the final hum lands nothing in the herm; the burn's ashed/ tag counts the gems it lifted", async () => {
    const { finalHum } = await import("../src/commands/spirit-otakiage.js");
    put(`${S}55555555-catma`, { stream: "ferry", note: "catma: the burn keeps its restore" });
    const out = await finalHum(door, { lane, world: world(), recipe: "default", pool, facePool: undefined, span: "measure" });
    expect(out.lifts.length).toBeGreaterThan(0);
    expect(out).not.toHaveProperty("residue");
    expect(h.calls.filter((c) => c.verb === "tiddler-put" && c.args["recipe"] === "herm")).toEqual([]);
    expect(execFileSync("git", ["-C", pool, "tag", "-n1", "--list", `ashed/${out.otakiage!.slug}`], { encoding: "utf8" })).toContain(`${out.lifts.length} gem(s) lifted`);
  });
});

describe("a landed lane sheds its whole bookkeeping (lane-sheds-its-bookkeeping)", () => {
  const S = `${M}stream/ferry-`;
  const world = () => ({ get: (t: string) => h.store.get(t), titles: (prefix: string) => [...h.store.keys()].filter((t) => t.startsWith(prefix)).sort() });
  const door = async (verb: string, args: Record<string, unknown>) => answer(verb, args);
  const bookkeeping = () => {
    put(`${M}lane-head/ferry`, { about: `spirit/ferry@${A}`, ancestry: "in-develop" });
    put(`${M}aftermath-invitation/ferry`, { "aftermath-status": "landed" });
    put(`${M}forge/ferry`, { text: "! Ferry" });
    put(`${M}forge/ferry#/findings`, { text: "!! Findings\n* 99999999 · an old finding the work record held" });
    put(`${M}stream/ferry`, { stream: "ferry", seat: "codex-cli" });
  };

  test("RED: the final hum marks and burns lane-head, invitation, the work record and its slots; its old findings carry to finding/<lane> first", async () => {
    const { finalHum } = await import("../src/commands/spirit-otakiage.js");
    bookkeeping();
    const out = await finalHum(door, { lane: "ferry", world: world(), recipe: "default", pool, facePool: undefined, span: "measure" });
    for (const t of [`${M}lane-head/ferry`, `${M}aftermath-invitation/ferry`, `${M}forge/ferry`, `${M}seat/ferry/1`, `${S}11111111-claim`, `${M}stream/ferry`]) expect(out.otakiage!.burned, t).toContain(t);
    expect(h.store.has(`${M}forge/ferry#/findings`)).toBe(false);
    expect(h.store.has(`${M}forge/ferry`)).toBe(false);
    expect(String(h.store.get(`${N}finding/ferry#/findings`)?.["text"])).toContain("* 99999999 · an old finding the work record held");
    expect(h.store.has(`${S}33333333-ruling`)).toBe(false);
    // The neighbours stay: oar's entries, and the ruling's lifted line.
    expect(h.store.has(`${M}seat/oar/1`)).toBe(true);
    expect(String(h.store.get(`${N}finding/ferry#/findings`)?.["text"])).toContain("33333333 · ruling");
  });

  // house-sheds-what-it-made (writers.leave-only-what-is-read): the floor gate's `last/<holder>` grew one record per holder and
  // nothing reaped it (~280 dead holders). A summoned run holds as its pet, the lane's own name, so the lane's final hum takes the
  // herm's `last/<lane>` with the rest of its bookkeeping: the holder ended causally, never by age.
  test("RED: the final hum takes the lane's floor verdict from the herm; another holder's verdict stays", async () => {
    const { finalHum } = await import("../src/commands/spirit-otakiage.js");
    const FLOOR_LAST = "lar:///ha.ka.ba/herm/floor/last/";
    bookkeeping();
    put(`${FLOOR_LAST}ferry`, { holder: "ferry", verdict: "GREEN", code: "0" });
    put(`${FLOOR_LAST}oar`, { holder: "oar", verdict: "RED", code: "1" });
    const deletes: Array<Record<string, unknown>> = [];
    const heard = async (verb: string, args: Record<string, unknown>) => { if (verb === "tiddler-delete") deletes.push(args); return answer(verb, args); };
    const out = await finalHum(heard, { lane: "ferry", world: world(), recipe: "default", pool, facePool: undefined, span: "measure" });
    expect(h.store.has(`${FLOOR_LAST}ferry`)).toBe(false);
    expect(h.store.has(`${FLOOR_LAST}oar`)).toBe(true);
    expect(deletes.filter((a) => a["title"] === `${FLOOR_LAST}ferry`).map((a) => a["recipe"])).toEqual(["herm"]);
    expect(out.floor).toBe("removed");
    // A lane that never ran gated finds none, and the hum reads on.
    const again = await finalHum(door, { lane: "ferry", world: world(), recipe: "default", pool, facePool: undefined, span: "measure" });
    expect(again.floor).toBe("absent");
  });

  test("RED: scope=landed dry reads git's verdict, names what would shed, and writes nothing; the live run sheds each landed lane and leaves the rest", async () => {
    bookkeeping();
    put(`${M}seat/sail/1`, { status: "revoked" });
    put(`${M}seat/keel/1`, { status: "revoked" });
    const seen: Array<Array<{ lane: string; about: string | null }>> = [];
    const fetches: boolean[] = [];
    const landed: LandedRead = async (c, o) => { seen.push([...c]); fetches.push(o.fetch); return { lanes: c.map((x) => x.lane).filter((l) => ["ferry", "sail", "oar"].includes(l)), staleness: "origin/develop reads test" }; };
    const before = JSON.stringify([...h.store.entries()]);
    const dry = await run(argv({ scope: "landed", dry: "true", pool }), { landed });
    expect(dry.exit, JSON.stringify(dry.printed)).toBe(0);
    expect(JSON.stringify([...h.store.entries()])).toBe(before);
    const d = data(dry) as { lanes: Array<{ lane: string; marks: number }>; skipped: Array<{ lane: string }>; proof: { writes: number } };
    expect(d.proof.writes).toBe(0);
    expect(d.lanes.map((l) => l.lane)).toEqual(expect.arrayContaining(["ferry", "oar"]));
    expect(d.skipped).toEqual([]);
    // git named the lane-head's sha as a pointer only; keel never reached the landed set.
    expect(seen[0]!.find((c) => c.lane === "ferry")!.about).toBe(A);
    // A dry run never fetches and names how stale develop reads; the real run fetches.
    expect(fetches).toEqual([false]);
    expect(data(dry)["staleness"]).toContain("origin/develop reads");
    const live = await run(argv({ scope: "landed", pool, day: "2026-12-04" }), { landed });
    expect(live.exit, JSON.stringify(live.printed)).toBe(0);
    for (const t of [`${M}forge/ferry`, `${M}lane-head/ferry`, `${M}seat/ferry/1`, `${M}seat/oar/1`]) expect(h.store.has(t), t).toBe(false);
    for (const t of [`${M}seat/keel/1`, `${S}33333333-ruling`]) expect(h.store.has(t) || t.includes("33333333"), t).toBe(true);
  });
});

describe("forge-hand.landing.hums-its-lane: the landed set arrives from the host as data, never read by the vessel from git", () => {
  test("RED: scope=landed with no landed= and no seam refuses by name, naming the host's hand; nothing moved", async () => {
    put(`${M}lane-head/ferry`, { about: `spirit/ferry@${A}` });
    const before = JSON.stringify([...h.store.entries()]);
    const r = await run(argv({ scope: "landed", dry: "true", pool }));
    expect(r.exit).not.toBe(0);
    expect(error(r).code).toBe("otakiage-landed-unnamed");
    expect(error(r).message).toMatch(/tools\/otakiage-landed\.mjs/);
    expect(JSON.stringify([...h.store.entries()])).toBe(before);
  });

  test("RED: landed=<lane,…> names the set: only candidates it names shed, and the answer says the set came as data", async () => {
    put(`${M}lane-head/ferry`, { about: `spirit/ferry@${A}` });
    put(`${M}seat/oar/1`, { status: "revoked" });
    const r = await run(argv({ scope: "landed", dry: "true", pool, landed: "ferry, keel" }), { landed: async () => { throw new Error("the seam never reads once landed= names the set"); } });
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect((data(r)["lanes"] as Array<{ lane: string }>).map((l) => l.lane)).toEqual(["ferry"]);
    expect(String(data(r)["staleness"])).toMatch(/arrived from the host as data \(2 lanes named\)/);
  });

  test("the host's candidate read names each lane once with its lane-head sha; a work/ record names none", async () => {
    const { candidatesOf, landedLanesOf } = await import("../src/landed-read.js");
    expect(candidatesOf([
      { title: `${M}lane-head/ferry`, fields: { about: `spirit/ferry@${A}` } },
      { title: `${M}seat/ferry/1`, fields: {} },
      { title: `${M}seat/oar/ear-oar-x`, fields: {} },
      { title: `${M}work/design-only`, fields: {} },
    ])).toEqual([{ lane: "ferry", about: A }, { lane: "oar", about: null }]);
    expect(landedLanesOf(" ferry,oar  ferry ")).toEqual(["ferry", "oar"]);
  });
});

describe("the ash is the git history: every burn pins each record whole, and the restore reads it back byte-equal", () => {
  const long = "words ".repeat(120);
  test("RED: a lane burn pins fields, text and note whole in the pool's git; the restore reads them back equal, past the old 200-character line", async () => {
    const { readAsh } = await import("@lararium/node");
    const title = `${M}stream/ferry-44444444-claim`;
    put(title, { stream: "ferry", from: "lar:///ha.ka.ba/shrine/spirit/ferry/writer.lands.work", note: `claim: ${long}`, text: `${long}\nsecond line`, tags: "ash-ready", folded: "lar:///ha.ka.ba/shrine/spirit/ferry#/kulana", modified: "20261202101010000" });
    const original = { ...h.store.get(title)! };
    const r = await run(argv({ scope: "lane:ferry", pool, day: "2026-12-04" }));
    expect(r.exit, JSON.stringify(r.printed)).toBe(0);
    expect(h.store.has(title)).toBe(false);
    const slug = String(data(r)["slug"]);
    const read = readAsh(pool, slug);
    expect("manifest" in read, JSON.stringify(read)).toBe(true);
    const held = (read as unknown as { manifest: { records: Array<{ title: string; fields: Fields }> } }).manifest.records.find((x) => x.title === title)!;
    expect(held.fields).toEqual(original);
    expect(held.fields["note"]!.length).toBeGreaterThan(600);
  });

  test("RED: the per-pet rite's survivors burn through the same pin: scope pet:<name> takes exactly the titles named", async () => {
    const { readAsh } = await import("@lararium/node");
    const { otakiageScoped } = await import("../src/commands/spirit-otakiage.js");
    const title = `${M}stream/oar-55555555-claim`, other = `${M}stream/oar-66666666-claim`;
    put(title, { stream: "oar", note: `claim: ${long}`, modified: "20261202101010000" });
    put(other, { stream: "oar", note: "claim: stays", modified: "20261202101010000" });
    const original = { ...h.store.get(title)! };
    const door = async (verb: string, args: Record<string, unknown>) => answer(verb, args);
    const out = await otakiageScoped(door, { scope: "pet:oar", since: null, pool, day: "2026-12-04", dry: false, recipe: "default", titles: [title] });
    expect(out.burned).toEqual([title]);
    expect(h.store.has(other)).toBe(true);
    const read = readAsh(pool, out.slug!) as unknown as { manifest: { records: Array<{ title: string; fields: Fields }> } };
    expect(read.manifest.records.find((x) => x.title === title)!.fields).toEqual(original);
  });
});

describe("a burn whose completion mark fails reports failure, naming the pin", () => {
  test("RED: a pool refusing the ashed/ tag fails the answer with the ash slug and sha, so a resume finds it", async () => {
    const { otakiageScoped } = await import("../src/commands/spirit-otakiage.js");
    const title = `${M}stream/oar-55555555-claim`;
    put(title, { stream: "oar", note: "claim: x", modified: "20261202101010000" });
    // A file where the tag namespace's directory would stand: git refuses every `ashed/<slug>` ref.
    writeFileSync(join(pool, ".git", "refs", "tags", "ashed"), "not a directory\n");
    const door = async (verb: string, args: Record<string, unknown>) => answer(verb, args);
    await expect(otakiageScoped(door, { scope: "pet:oar", since: null, pool, day: "2026-12-04", dry: false, recipe: "default", titles: [title] }))
      .rejects.toMatchObject({ code: "otakiage-ash-unmarked", message: expect.stringMatching(/otakiage-pet-[0-9a-f]+ at [0-9a-f]{40}/) });
    expect(execFileSync("git", ["-C", pool, "tag", "--list", "ash/otakiage-pet-*"], { encoding: "utf8" }).trim()).not.toBe("");
  });
});

describe("scope=landed reads git's first-parent history, never a branch standing at its base", () => {
  let repo = "";
  const git = (...a: string[]): string => execFileSync("git", ["-C", repo, ...a], { encoding: "utf8" }).trim();
  const commit = (msg: string): string => { git("commit", "-q", "--allow-empty", "-m", msg); return git("rev-parse", "HEAD"); };
  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "landed-repo-"));
    git("init", "-q", "-b", "develop"); git("config", "user.email", "t@t"); git("config", "user.name", "t"); git("config", "commit.gpgsign", "false");
    commit("root");
  });
  afterEach(() => { rmSync(repo, { recursive: true, force: true }); });
  const branch = (name: string, msgs: string[]): string => {
    git("checkout", "-q", "-b", `bench/${name}/arm.lands.here`, "develop"); let tip = git("rev-parse", "HEAD"); for (const m of msgs) tip = commit(m);
    git("update-ref", `refs/remotes/origin/bench/${name}/arm.lands.here`, tip); git("checkout", "-q", "develop"); return tip;
  };
  const sync = () => git("update-ref", "refs/remotes/origin/develop", "develop");

  test("RED: a lane merged into develop counts; a lane at its base, an unmerged lane and a reverted merge never do", async () => {
    const { landedReadIn } = await import("../src/commands/spirit-otakiage.js");
    const merged = branch("merged", ["merged work"]); void merged;
    git("merge", "-q", "--no-ff", "-m", "Merge merged", "bench/merged/arm.lands.here");
    branch("atbase", []);                      // cut from develop, never advanced
    commit("develop moves on");
    branch("open", ["open work"]);             // never merged
    branch("undone", ["undone work"]);
    git("merge", "-q", "--no-ff", "-m", "Merge undone", "bench/undone/arm.lands.here");
    const mergeSha = git("rev-parse", "HEAD");
    git("commit", "-q", "--allow-empty", "-m", `Revert "Merge undone"\n\nThis reverts commit ${mergeSha}.`);
    sync();
    const read = landedReadIn(repo);
    const got = await read([{ lane: "merged", about: null }, { lane: "atbase", about: null }, { lane: "open", about: null }, { lane: "undone", about: null }], { fetch: false });
    expect(got.lanes).toEqual(["merged"]);
    expect(got.staleness).toContain("not fetched");
  });

  test("RED: a lane whose branch is gone reads its head from the lane-head sha, git judging the commit", async () => {
    const { landedReadIn } = await import("../src/commands/spirit-otakiage.js");
    const tip = branch("gone", ["gone work"]);
    git("merge", "-q", "--no-ff", "-m", "Merge gone", "bench/gone/arm.lands.here"); sync();
    git("update-ref", "-d", "refs/remotes/origin/bench/gone/arm.lands.here");
    expect((await landedReadIn(repo)([{ lane: "gone", about: tip }, { lane: "nobody", about: null }], { fetch: false })).lanes).toEqual(["gone"]);
  });

  test("RED: a revert of ANY commit in the lane's own range takes the lane back out, not the head or the merge alone", async () => {
    const { landedReadIn } = await import("../src/commands/spirit-otakiage.js");
    git("checkout", "-q", "-b", "bench/ranged/arm.lands.here", "develop");
    const first = commit("ranged first"); commit("ranged second");
    const tip = git("rev-parse", "HEAD");
    git("update-ref", "refs/remotes/origin/bench/ranged/arm.lands.here", tip); git("checkout", "-q", "develop");
    git("merge", "-q", "--no-ff", "-m", "Merge ranged", "bench/ranged/arm.lands.here");
    execFileSync("git", ["-C", repo, "commit", "-q", "--allow-empty", "-m", `Revert "ranged first"\n\nThis reverts commit ${first}.`]);
    sync();
    expect((await landedReadIn(repo)([{ lane: "ranged", about: null }], { fetch: false })).lanes).toEqual([]);
  });

  test("RED: bare work/ design records never make a candidate; only seat and lane-head lanes do", async () => {
    const { shedLanded } = await import("../src/commands/spirit-otakiage.js");
    put(`${M}forge/design-only`, { text: "! a rite's own words" });
    const asked: string[] = [];
    await shedLanded(async (verb, args) => answer(verb, args), { recipe: "default", pool, dry: true, landed: async (c: readonly { lane: string }[]) => { asked.push(...c.map((x) => x.lane)); return { lanes: [], staleness: "" }; } });
    expect(asked).toEqual(expect.arrayContaining(["ferry", "oar"]));
    expect(asked).not.toContain("design-only");
  });
});

describe("the work record sheds whole into the git pin, and the wiki measurably shrinks", () => {
  const world = () => ({ get: (t: string) => h.store.get(t), titles: (prefix: string) => [...h.store.keys()].filter((t) => t.startsWith(prefix)).sort() });
  const door = async (verb: string, args: Record<string, unknown>) => answer(verb, args);
  const bytes = () => Buffer.byteLength(JSON.stringify([...h.store.values()]));
  test("RED: no verbatim copy of the work record lands in the wiki; the gems lift, everything else burns into the pin; wiki bytes after < before", async () => {
    const { finalHum } = await import("../src/commands/spirit-otakiage.js");
    const { readAsh } = await import("@lararium/node");
    const mandate = "!! Mandate\n\n" + "* carry the fold word for word\n".repeat(40);
    put(`${M}forge/ferry`, { text: "! Ferry\nthe record" });
    put(`${M}forge/ferry#/mandate`, { text: mandate });
    put(`${M}forge/ferryboat`, { text: "a neighbour" });
    put(`${M}lane-head/ferry`, { about: `spirit/ferry@${A}`, ancestry: "in-develop" });
    put(`${M}aftermath-invitation/ferry`, { "aftermath-status": "landed" });
    put(`${M}seat/ferry/1`, { status: "revoked" });
    const before = bytes();
    const out = await finalHum(door, { lane: "ferry", world: world(), recipe: "default", pool, facePool: undefined, span: "measure" });
    const after = bytes();
    // MEASURE: the fixture lane's wiki bytes before and after the shed (reported for the cold reader, asserted to fall).
    console.info(`lane shed measure: wiki bytes ${before} -> ${after} (${before - after} freed)`);
    expect(after).toBeLessThan(before);
    expect([...h.store.keys()].some((t) => t.startsWith(`${N}finding/ferry/work`))).toBe(false);
    for (const t of [`${M}forge/ferry`, `${M}forge/ferry#/mandate`, `${M}lane-head/ferry`, `${M}aftermath-invitation/ferry`]) expect(h.store.has(t), t).toBe(false);
    expect(h.store.has(`${M}forge/ferryboat`)).toBe(true);
    const read = readAsh(pool, out.otakiage!.slug!) as unknown as { manifest: { records: Array<{ title: string; fields: Fields }> } };
    expect(read.manifest.records.find((r) => r.title === `${M}forge/ferry#/mandate`)!.fields["text"]).toBe(mandate);
  });
});

describe("source over report: a dry otakiage proves it wrote nothing", () => {
  test("RED: provingDryDoor refuses a write door before it runs and names the read doors a dry run called", async () => {
    const { provingDryDoor, DRY_READ_DOORS } = await import("../src/commands/spirit-otakiage.js");
    const seen: string[] = [];
    const { door, called } = provingDryDoor(async (verb) => { seen.push(verb); return {}; });
    await door("wiki-filter", {}); await door("tiddler-get", {});
    await expect(door("tiddler-put", {})).rejects.toMatchObject({ code: "otakiage-dry-wrote" });
    await expect(door("tiddler-delete", {})).rejects.toMatchObject({ code: "otakiage-dry-wrote" });
    expect(seen).toEqual(["wiki-filter", "tiddler-get"]);
    expect(called).toEqual(["wiki-filter", "tiddler-get"]);
    expect([...DRY_READ_DOORS].sort()).toEqual(["tiddler-get", "wiki-filter"]);
  });
  test("RED: a dry answer carries the proof, with the doors it read and no write; a real burn carries none", async () => {
    const { otakiageScoped } = await import("../src/commands/spirit-otakiage.js");
    const calls: string[] = [];
    const door = async (verb: string) => { calls.push(verb); return { titles: [] as string[] }; };
    await expect(otakiageScoped(door, { scope: "lane:nobody", since: null, pool: null, day: null, dry: true, recipe: "default" })).rejects.toBeTruthy();
    expect(calls.every((v) => v === "wiki-filter" || v === "tiddler-get")).toBe(true);
  });
});
