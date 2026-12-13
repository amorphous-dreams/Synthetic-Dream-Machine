/**
 * `lares repo` · `lares home` — one door per radius over one reality-tunnel engine.
 *
 * `repo` keeps the checkout it runs in; `home` keeps every operator home the device carries. Each
 * answers the same four verbs, so the two read alike: `read` (both diffs, writes nothing), `tend`
 * (converges; writes only on difference), `verify` (what the hosts report loading), `undo [gen]`
 * (restores a generation). The radius never widens: neither door writes the other's ground.
 *
 * Meme: lar:///ha.ka.ba/lares/cli/reality-tunnel
 */
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { repoRoot } from "@lararium/mesh/node";
import { handRefusalOf, readOwnHand, type HandReading } from "@lararium/node";
import { EXIT, Ledger, exitOf, read, tend, undoLocked, type Item, type Reader, type Entry, type TendResult } from "../reality-tunnel/engine.js";
import { homeLedgerDir, repoLedgerDir } from "../reality-tunnel/places.js";
import { declared, homeItems, repoItems } from "../reality-tunnel/catalog.js";
import { resolveHomes } from "../reality-tunnel/homes.js";
import { hostLocker, radiusLock } from "../reality-tunnel/lock.js";
import { verifyLoads, type VerifyResult } from "../reality-tunnel/verify.js";
import { emit, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";

type Door = "repo" | "home";
export const TUNNEL_VERBS = ["read", "tend", "verify", "undo"] as const;

/** The index as a reader: what a commit carries, a link's target from its staged blob. */
export const indexReader = (repo: string): Reader => ({
  live(path) {
    const rel = path.startsWith(repo) ? path.slice(repo.length + 1) : path;
    const entry = execFileSync("git", ["-C", repo, "ls-files", "--stage", "--", rel], { encoding: "utf8" }).trim();
    if (!entry) return { kind: "absent" };
    const blob = execFileSync("git", ["-C", repo, "show", `:${rel}`], { encoding: "utf8" });
    return entry.startsWith("120000 ") ? { kind: "link", target: blob } : { kind: "file", bytes: blob };
  },
});

const GLYPH: Record<Entry["state"], string> = { aligned: "✓", drift: "~", foreign: "✗", unreachable: "!", absent: "·" };

/**
 * THE WAKE'S ONE LINE. Off the tunnel counts what the reading names off: drift, a foreign value, an unreachable home. Two kinds
 * of entry a hand changed since the house last wrote them (`touched`, a whole-file compare) read APART, each in its own clause,
 * never as drift and never dropped: one that still reads `aligned` holds what the tunnel asks (a harness rewrites its own
 * settings files at will), and one whose host now stands `absent` on this machine leaves the tunnel nothing to keep there, yet
 * the house once wrote it, so the line names it.
 */
export function briefLine(entries: readonly Entry[], door: Door = "home"): string {
  const off = entries.filter((r) => r.state === "drift" || r.state === "foreign" || r.state === "unreachable");
  const ids = (some: readonly Entry[]): string => some.map((r) => r.id).join(", ");
  const rewritten = entries.filter((r) => r.touched && r.state === "aligned");
  const gone = entries.filter((r) => r.touched && r.state === "absent");
  const apart = [
    ...(rewritten.length === 0 ? [] : [`${rewritten.length} aligned item(s) rewritten by another hand since the house wrote them: ${ids(rewritten)}`]),
    ...(gone.length === 0 ? [] : [`${gone.length} item(s) the house once wrote, changed since, on a host now absent here: ${ids(gone)}`]),
  ].join("; ");
  if (off.length === 0) return `reality tunnel: every item holds${apart ? ` (${apart})` : ""}`;
  // A house hook script no entry declares needs no reading to cure: the line names the act that lifts it.
  const stray = off.filter((r) => r.lifts !== undefined && r.state === "drift").sort((a, b) => a.id.localeCompare(b.id));
  const lift = stray.length === 0 ? "" : `; ${stray.length} item(s) name a house hook script no entry declares: ${ids(stray)} (lares home tend lifts each)`;
  return `reality tunnel: ${off.length} item(s) off the tunnel — ${ids(off)} (lares ${door} read)${apart ? `; ${apart}` : ""}${lift}`;
}

/** What a tend lifted, one line per target: the house hook scripts an entry named before the tend and no entry names after it. */
export function liftedLines(before: readonly Entry[], after: readonly Entry[]): string[] {
  const key = (r: Entry): string => `${r.id}\n${r.path}`;
  const held = new Set(after.filter((r) => r.state === "aligned").map(key));
  return before.filter((r) => r.lifts !== undefined && held.has(key(r))).map((r) => `  lifted ${r.lifts!.join(", ")} from ${r.path} (${r.id})`);
}

/**
 * What a tend did to each host-owned store (a git config key, a harness's own seat), one line per item: `set` when this
 * tend changed it, `already set` when it held before the tend. A store a tend could not reach names itself apart.
 */
export function externalLines(items: readonly Item[], r: Pick<TendResult, "entries" | "set">): string[] {
  const ext = new Set(items.filter((i) => i.external).map((i) => i.id));
  return r.entries.filter((entry) => ext.has(entry.id) && entry.state === "aligned")
    .map((entry) => `  ${r.set.includes(entry.id) ? "set" : "already set"} ${entry.detail} (${entry.id})`);
}

function show(entries: readonly Entry[], brief: boolean, door: Door = "home"): void {
  if (brief) { console.log(briefLine(entries, door)); return; }
  for (const r of entries) {
    console.log(`  ${GLYPH[r.state]} ${r.state.padEnd(11)} ${r.id.padEnd(30)} ${r.detail}${r.touched ? " · touched since the house last wrote it" : ""}`);
    console.log(`    ${" ".repeat(11)} ${r.path}`);
  }
}

async function consent(writes: readonly Entry[], args: ParsedArgs): Promise<boolean> {
  if (args.flags["yes"] === true) return true;
  if (!process.stdin.isTTY) {
    console.error("lares home tend: writes the operator's homes; pass yes=true to proceed without a terminal");
    return false;
  }
  console.log("lares home tend will write:");
  for (const r of writes) console.log(`  ${r.path}  (${r.id})`);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question("proceed? [y/N] ")).trim().toLowerCase();
  rl.close();
  return answer === "y" || answer === "yes";
}

/**
 * THE HOME UNDO'S CONSENT. An undo puts back the bytes a tend replaced in the operator's homes, a settings file that lacks the
 * doors' deny list among them, so it takes `tend`'s consent and one gate more: the house hand gate reads the command's branch
 * before it reads any home or ledger (an AI seat refuses `hand-act-only`, an unread chain `hand-unattested`), a terminal asks,
 * and no terminal needs `yes=true`.
 */
async function undoConsent(args: ParsedArgs, hand: () => HandReading): Promise<boolean> {
  const read = hand();
  if ("refusal" in read) {
    const refused = handRefusalOf(read.refusal, { act: "an undo (it puts back the bytes a tend replaced in the operator's homes, a settings file that lacks the doors' deny list among them)", reads: "branch", line: "lares home undo [gen]" });
    console.error(`lares home undo: refused ${refused.message}`);
    return false;
  }
  if (args.flags["yes"] === true) return true;
  if (!process.stdin.isTTY) {
    console.error("lares home undo: restores the operator's homes; pass yes=true to proceed without a terminal");
    return false;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question(`lares home undo will restore ${args.positional[1] === undefined ? "the last generation" : `generation ${args.positional[1]}`} across the operator's homes; proceed? [y/N] `)).trim().toLowerCase();
  rl.close();
  return answer === "y" || answer === "yes";
}

/** The index as text: what a commit carries, a file the index lacks reading as absent. */
export const indexText = (repo: string) => (rel: string): string | null => {
  try { return execFileSync("git", ["-C", repo, "show", `:${rel}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); }
  catch { return null; }
};

export function itemsFor(door: Door, staged = false, persist = false, familiar: string | null = null, repo: string = repoRoot): { items: Item[]; ledger: Ledger; root: string } {
  if (door === "repo") {
    // `staged=true` reads the carrier and the seed the commit carries, never the working tree's.
    const items = staged ? repoItems(repo, declared(repo, indexText(repo)), indexText(repo), { staged: true }) : repoItems(repo);
    return { items, ledger: new Ledger(repoLedgerDir(repo)), root: repo };
  }
  return { items: homeItems({ repo: repoRoot, homes: resolveHomes({ persist }), familiar }), ledger: new Ledger(homeLedgerDir()), root: homedir() };
}

/** How the house hand gate reads the command's own branch (`readOwnHand`); a suite names another reading. */
const ownHand = (): HandReading => readOwnHand({ proveRoute: false });

export async function cmdTunnelDoor(door: Door, args: ParsedArgs, hand: () => HandReading = ownHand): Promise<number> {
  const verb = args.positional[0];
  if (verb === undefined || !(TUNNEL_VERBS as readonly string[]).includes(verb)) {
    return refuseUsage(args, door, helpLines(door), verb === undefined ? "name a sub-verb" : `unknown sub-verb "${verb}"`);
  }
  if (args.flags["staged"] === true && !(door === "repo" && verb === "read")) {
    console.error(`lares ${door} ${verb}: staged=true reads the index, and only \`lares repo read\` reads it`);
    return EXIT.usage;
  }
  // `familiar=<pet>` names the familiar whose hooks a home tend seats; absent, the one already seated stands.
  const familiar = typeof args.options["familiar"] === "string" && args.options["familiar"].trim() !== "" ? args.options["familiar"].trim() : null;
  if (familiar !== null && door !== "home") {
    console.error(`lares ${door} ${verb}: familiar= names a home's familiar; run \`lares home ${verb} familiar=${familiar}\``);
    return EXIT.usage;
  }
  // `root=<dir>` names the checkout the repo door keeps; a commit gate names the repository the commit runs in. Absent, the
  // checkout this CLI lives in stands (`repoRoot`, a walk up from the module's own install path).
  const rootOpt = typeof args.options["root"] === "string" && args.options["root"].trim() !== "" ? resolve(args.options["root"].trim()) : null;
  if (rootOpt !== null && door !== "repo") {
    console.error(`lares ${door} ${verb}: root= names a checkout, and only \`lares repo\` keeps one; run \`lares repo ${verb} root=${rootOpt}\``);
    return EXIT.usage;
  }
  if (rootOpt !== null && !(existsSync(rootOpt) && statSync(rootOpt).isDirectory())) {
    console.error(`lares repo ${verb}: root=${rootOpt} names no directory; run \`lares repo ${verb} root="$(git rev-parse --show-toplevel)"\` from inside the checkout`);
    return EXIT.usage;
  }
  const repo = rootOpt ?? repoRoot;
  if (door === "home" && verb === "undo" && !(await undoConsent(args, hand))) return EXIT.usage;
  const selector = args.options["item"] ?? (args.flags["item"] === undefined ? undefined : String(args.flags["item"]));
  let selected: Set<string> | undefined;
  if (selector !== undefined) {
    if (door !== "home" || (verb !== "read" && verb !== "tend")) {
      console.error(`lares ${door} ${verb}: item= belongs to lares home read and lares home tend`);
      return EXIT.usage;
    }
    const known = declared(repoRoot).home.map((item) => item.id);
    const names = selector.split(",").map((name) => name.trim());
    const unknown = names.filter((name) => !known.includes(name));
    if (unknown.length) {
      console.error(`lares home ${verb}: unknown item ${unknown.map((name) => JSON.stringify(name)).join(", ")}; known ids: ${known.join(", ")}`);
      return EXIT.usage;
    }
    selected = new Set(names);
  }
  const resolved = itemsFor(door, args.flags["staged"] === true, (verb === "tend" && selected === undefined) || verb === "undo", familiar, repo);
  const { ledger, root } = resolved;
  const items = selected === undefined ? resolved.items : resolved.items.filter((item) =>
    [...selected].some((id) => item.id === id || item.id.startsWith(`${id}@`) || item.id.startsWith(`${id}:`)));

  if (verb === "read") {
    const reader = args.flags["staged"] === true ? indexReader(repo) : undefined;
    const entries = read(items, ledger, reader);
    const code = exitOf(entries);
    // `brief=true` prints the one line a hook reads, terminal or none: the wake hook calls it with no TTY.
    if (args.flags["brief"] === true) { show(entries, true, door); return code; }
    // `root` names the tree the reading judged, so a gate's refusal shows which checkout it read.
    emit(args, { ok: code === 0, data: { radius: door, root, entries, exit: code }, human: () => show(entries, false) });
    return code;
  }

  if (verb === "tend") {
    const before = read(items, ledger);
    const writes = before.filter((r) => r.state === "drift" || (r.state === "foreign" && args.flags["force"] === true));
    if (door === "home" && writes.length > 0 && !(await consent(writes, args))) return EXIT.usage;
    const r = await tend(items, ledger, { force: args.flags["force"] === true, lock: hostLocker, radiusLock });
    const code = r.refused.length > 0 ? EXIT.foreign : r.failed.length > 0 ? EXIT.unreachable : exitOf(r.entries);
    const lifted = liftedLines(before, r.entries);
    const stores = externalLines(items, r);
    emit(args, {
      ok: code === 0,
      data: { radius: door, wrote: r.wrote, set: r.set, stores: stores.map((x) => x.trim()), lifted: lifted.map((x) => x.trim()), refused: r.refused, generation: r.generation?.gen ?? null, entries: r.entries, exit: code },
      human: () => {
        console.log(r.wrote.length ? `tended ${r.wrote.length} target(s)${r.generation ? ` · generation ${r.generation.gen}` : ""}` : "every item already holds; nothing written");
        const setIds = new Set(r.set);
        for (const w of r.wrote) if (![...setIds].some((id) => w.endsWith(` (${id})`))) console.log(`  wrote ${w}`);
        for (const x of stores) console.log(x);
        for (const x of lifted) console.log(x);
        for (const f of r.refused) console.log(`  refused ${f.path}: ${f.detail} (force=true takes it; the ledger keeps its bytes)`);
        for (const f of r.failed) console.log(`  unreachable ${f.id}: ${f.detail}`);
        const off = r.entries.filter((x) => x.state !== "aligned" && x.state !== "absent");
        if (off.length) show(off, false);
      },
    });
    return code;
  }

  if (verb === "undo") {
    const n = args.positional[1] === undefined ? undefined : Number(args.positional[1]);
    if (n !== undefined && !Number.isInteger(n)) { console.error(`lares ${door} undo: a generation is a whole number`); return EXIT.usage; }
    let r;
    const externals = new Map(items.filter((i) => i.external).map((i) => [i.id, i.external!] as const));
    try { r = await undoLocked(ledger, n, { force: args.flags["force"] === true, externals, radiusLock }); }
    catch (e) { console.error(`lares ${door} undo: ${(e as Error).message}`); return EXIT.usage; }
    const g = r.generation;
    emit(args, { ok: r.refused.length === 0, data: { radius: door, generation: g?.gen ?? null, undoes: g?.undoes ?? n ?? null, restored: g?.entries.map((e) => e.path) ?? [], refused: r.refused }, human: () => {
      if (g) console.log(`restored generation ${g.undoes} · recorded as generation ${g.gen}`);
      for (const e of g?.entries ?? []) console.log(`  restored ${e.path}`);
      for (const p of r.refused) console.log(`  refused ${p}: a hand changed it after that generation wrote it (force=true restores it anyway)`);
    } });
    if (r.refused.length > 0) return EXIT.foreign;
    return EXIT.aligned;
  }

  const v: VerifyResult = verifyLoads({ door, repo, home: homedir(), probe: args.flags["probe"] === true });
  emit(args, { ok: v.ok, data: { radius: door, ...v }, human: () => {
    console.log(v.ok ? "verify: every host loads the seed once" : "verify: a host's loads read off the tunnel");
    for (const line of v.lines) console.log(`  ${line}`);
  } });
  return v.ok ? EXIT.aligned : EXIT.drift;
}

export const cmdRepo = (args: ParsedArgs): Promise<number> => cmdTunnelDoor("repo", args);
export const cmdHome = (args: ParsedArgs): Promise<number> => cmdTunnelDoor("home", args);
