/**
 * e2e/meme-two-vessel-bag — two vessels preserve an author's `bag` field in their own live system books.
 *
 * `bag-is-user-space` proves it in one process over a memory store: an author's `bag` is user space,
 * `$origin-bag` is the host's provenance, residency rides the envelope. This witness stands the pair
 * the law is for — a founder A and a same-operator joiner B, each on its own root, port and key — and
 * carries a meme whose meta holds `bag = "backpack: rope, lantern"` through each vessel’s own lares book.
 *
 * THE RITE, every step through the built CLI:
 *   ① A founds (a place, a face)                          `found` on a marked scratch root · `persona new 0`
 *   ② B founds a place under its OWN root                 `found` on B's own marked scratch root
 *   ③ A offers its face's fleet; B requests over it       `fleet join offer` · `fleet join request`
 *   ④ A answers, naming A's dial; B lands the answer      `fleet join answer --sync-url …` · `fleet join land`
 *   ⑤ A stands; the meme lands on A's wiki                `put title=lar://lararium/…`
 *   ⑥ B stands dialing A                                  the pin `fleet join land` wrote (sync url · gate pin)
 *   ⑦ B measures no record from A's working layer (W24/W27 BOOK crossing)
 *   ⑨ the later grant lands as a RECORD on the PersonaGroup plane; B's kit takes the seat by its own act
 *
 * TWO SEATS THE PAIR RIDES, each measured 2026-09-11:
 *
 *   A JOINER STANDS BY ITS EDGE ALONE. The join copies no cap events (two-vessel-mesh asserts it as
 *   design), so B's veil holds no seat in the PersonaGroup until a face-join lands; B's first wiki-binding
 *   mint reads `faceSeated` false and stays on B's own key (`resolve-binding.ts`), and B boots. B's key
 *   mints under B's root when B founds as a place, before its fleet-join request names it.
 *
 *   THE SYSTEM-BAG WRITE DOOR. `recipe=lararium` writes the recipe's designated bag — the wiki's WORKING
 *   layer (`wikis/lararium/working`, `engine.residency.resolves` says so below), the doc the running wiki island mounts as
 *   its default writable, so the placement SURFACES in that wiki (its working layer projects to
 *   `wikis/lararium/` on disk); `recipe=lararium` READS the whole stack top-down (working shadows canon, canon
 *   answers when working holds nothing), and `recipe=lararium bag=lararium` reads the canon layer alone. A bare `bag=lararium` names
 *   a layer of the daemon wiki, whose stack holds no live `lares` document, so its put refuses.
 *   The house's own canon takes no write from any vessel: it serves from git.
 *
 * The crossing admits B to the fleet. W24/W27 owns the same-face BOOK crossing; until that step lands,
 * B reads no record from A’s live lares document. Each side reads its author’s `bag` line back byte-whole.
 */

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openStagedJoinee, wikiWorkspaceDir, type StagedJoinee, type LarInstance, type CliResult } from "../harness/instance.js";
import { faceJoinOutcome, requestFaceJoin } from "../harness/face-join-intent.js";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN   = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_MAIN = join(REPO_ROOT, "packages/lararium-node/dist/src/main.js");

const INVENTORY = "backpack: rope, lantern";
/** A `w.w.w/` loci root — the disk projection sites only carriers whose URI carries one. */
const PATH = "t.witness.npc/inventory";
const URI  = `lar:///${PATH}`;
const CANON_BAG = "lar:///ha.ka.ba/bags/lararium";
const WORKING_LARES = "lar:///ha.ka.ba/wikis/lararium/working";
const BAG  = ["bag=lararium"] as const;
/** The live lares document read as a layer: a bag rides one layer of a named wiki's stack (affordance#/takes, crest-2), and only
 *  the lares wiki stacks it on a house that follows no checkout (`householdCanonOf`), so the read names `recipe=lararium`. */
// Each read names `meme=true`: a read answers the record lens by default and `mu` rides beside a lens, never opens one
// (engine.record.reads, "the lens"), so the recomposed carrier rides at `data.meme.text` only under the meme lens.
/** The author's line as the canonical carrier aligns it — the VALUE is what must read back byte-whole. */
const BAG_LINE = new RegExp(`^bag\\s+= "${INVENTORY}"$`, "m");

/** The NPC meme: the author's `bag` rides the meta, the named slots ride the body. */
const meme = (slots: readonly string[]): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${PATH}"\nbag = "${INVENTORY}"\n\`\`\`\n\n` +
  slots.map((s) => `<<~ ahu slot=\`#/${s}\`>>\n\n! ${s}\n\n<<~/ahu>>\n`).join("\n") +
  `\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

function missing(): string[] {
  const out: string[] = [];
  if (!existsSync(CLI_BIN))   out.push(`built CLI at ${CLI_BIN} (pnpm --filter @lares/cli build)`);
  if (!existsSync(NODE_MAIN)) out.push(`built node vessel at ${NODE_MAIN} (pnpm --filter @lararium/node build)`);
  if (process.env["LAR_TARGET"] === "live") out.push("a STAGED target — this witness founds two vessels, and never writes to a live hearth");
  return out;
}

const said = (r: { stdout: string; stderr: string }): string => `${r.stdout}\n${r.stderr}`;

const gaps = missing();
if (gaps.length > 0) console.error(`meme-two-vessel-bag: SKIPPED — missing ${gaps.join("; ")}`);

let pair: StagedJoinee | null = null;
let A: LarInstance | null = null;
let B: LarInstance | null = null;
let rootB = "";
let admitted: CliResult | null = null;
/** The door that names which layers hold a title in the lararium wiki. */
const LAYERS = ["lar://lararium/engine.residency.resolves"];
/** Why B never stood — the daemon's own words; empty when B stands. */
let joinGate = "";
let draftA = "";

describe.skipIf(gaps.length > 0)("★ each vessel keeps its own lares book and author bag field ★", () => {
  beforeAll(async () => {
    // The joinee rite — one door in the harness (A founds · B mints under its own root · A signs · B founds
    // by the payload · B dials A by its pin). ⑤ lands the meme on A before B stands.
    pair = await openStagedJoinee({ tag: "bag", beforeB: async (a) => {
      const f = join(a.root, "npc.mem");
      writeFileSync(f, meme(["a"]));
      const put = await a.cli(["put", `title=${wikiTitle("lararium", URI)}`, `file=${f}`, "json=true"]);
      if (put.json?.["ok"] !== true) throw new Error(`A: put refused\n${said(put)}`);
    } });
    A = pair.A; B = pair.B; rootB = pair.rootB; admitted = pair.admitted; joinGate = pair.joinGate ?? "";
    if (!B) console.error(`meme-two-vessel-bag: B never stood — the sync vectors SKIP. The daemon said:\n  ${joinGate}`);
  });

  afterAll(async () => { await pair?.stop(); });

  test("④ the admit ceremony crosses: B founds by A's signed edge, holding its own key", () => {
    expect(admitted?.code, said(admitted ?? { stdout: "", stderr: "no founding ran" })).toBe(0);
    // The admit lands through the fleet-join door (`lares fleet join land`), which names the face standing on this vessel.
    expect(admitted?.stdout).toContain("landed — the face stands on this vessel");
    expect(existsSync(join(rootB, "hearth/vessel/social-bootstrap.json"))).toBe(true);
  });

  test("⑤ on A: `get` hands the author's `bag` line back byte-whole", async () => {
    const r = await A!.cli(["get", `title=${wikiTitle("lararium", URI)}`, "meme=true", "mu=!0", "json=true"]);
    expect(r.json?.["ok"], said(r)).toBe(true);
    const text = String(((r.json?.["data"] as Record<string, unknown>)["meme"] as Record<string, unknown>)["text"]);
    expect(text).toMatch(BAG_LINE);
    expect(text).not.toContain("$origin-bag");
  });

  test("⑤ on A: the recipe seat lands the meme in the wiki's WORKING layer — the live write layer its island mounts", async () => {
    const r = await A!.cli([...LAYERS, `title=${URI}`, "json=false"]);
    expect(r.code, said(r)).toBe(0);
    draftA = /→ (\S+)/.exec(r.stdout)?.[1] ?? "";
    expect(draftA).toBe(WORKING_LARES);
  });

  test("★ ⑤ on A: the placement SURFACES in A's running wiki — the working layer projects it to wikis/lararium/ ★", async () => {
    // The wiki island mounts the SAME working doc the recipe seat wrote (the ONE slot-doc resolver), and
    // its disk mirror sites the working layer under wikis/{slug}/ — a file here is the running wiki's own
    // projection of the placement, never the daemon's.
    const f = join(wikiWorkspaceDir(A!.root, "lararium"), `${PATH}.mem`);
    const deadline = Date.now() + 60_000;
    while (!existsSync(f)) {
      if (Date.now() > deadline) throw new Error(`A's running wiki never surfaced the placement at ${f}`);
      await new Promise((r) => setTimeout(r, 1000));
    }
    const text = readFileSync(f, "utf8");
    expect(text).toContain("<<~ ahu slot=`#/a`>>");
    expect(text).toMatch(BAG_LINE);
  });

  test("★ ⑤ on A: the daemon wiki holds its own WORKING layer above its bag ★ — and MEASURE where the anchor lands", async () => {
    // Operator ruling: working layers for ALL wikis — the daemon reads as a wiki. Its working doc
    // resolves through the same resolver under the same binding law, late-attached above the daemon
    // bag as the default writable, and the cascade's `current-wiki-bag` re-seeds to it.
    expect(A!.bootLog()).toContain("[daemon] working layer attached: lar:///ha.ka.ba/wikis/daemon/working");
    // MEASURED: the explicit `recipe=default` places through the live `$tw.wiki`, and the same
    // `change` listener every other wiki edit rides (`outbound-bridge.ts`, wired in `sovereign-kernel.ts`)
    // carries it OUT to `IslandAdaptor.saveTiddler`. `engine.residency.resolves` below reads where it landed.
    const anchorUri = "lar:///t.witness.npc/anchor";
    const f = join(A!.root, "anchor.mem");
    writeFileSync(f, meme(["a"]).replaceAll(URI, anchorUri).replace(`uri-path = "${PATH}"`, `uri-path = "t.witness.npc/anchor"`));
    const put = await A!.cli(["put", `title=${anchorUri}`, `file=${f}`, "json=true"]);
    expect(put.json?.["ok"], said(put)).toBe(true);
    await new Promise((r) => setTimeout(r, 1500));
    const which = await A!.cli(["lar:///engine.residency.resolves", `title=${anchorUri}`, "json=false"]);
    console.error(`meme-two-vessel-bag MEASURE A: anchor put → the layers of ${anchorUri}\n${which.stdout.trim()}`);
  });

  test("⑥ B stands, dialing A — the founder's persona doc resolved over the crossing", () => {
    expect(B, joinGate).not.toBeNull();
    expect(B!.bootLog()).toContain("[lar-leaf] verdict OK — crossing open, syncing");
    expect(B!.bootLog()).toContain("pinned, not yet seated");
  });

  test("⑥ MEASURE: what each vessel mounts writable, and where the recipe seat writes", async () => {
    // Laid flat for the operator, never ruled here: the recipe record designates `wikis/lararium/working`
    // (genesis-doc.ts `systemRecipe`); `engine.residency.resolves` reads the working doc the ONE resolver names; the
    // daemon's `bag stats` names what each vessel holds resident.
    for (const [tag, v] of [["A", A!], ["B", B!]] as const) {
      const stats = await v.cli(["wiki", "status", "json=false"]);
      const which = await v.cli([...LAYERS, `title=${URI}`, "json=false"]);
      console.error(`meme-two-vessel-bag MEASURE ${tag}: bag stats\n${stats.stdout.trim()}\nthe layers of ${URI}\n${which.stdout.trim()}`);
    }
    // CONTROL for the projection witness below: nothing sits on B's disk.
    expect(existsSync(join(B!.root, "bags/lararium", `${PATH}.mem`))).toBe(false);
    const refused = await A!.cli(["put", `title=${URI}`, ...BAG, `file=${join(A!.root, "npc.mem")}`, "json=true"]);
    console.error(`meme-two-vessel-bag MEASURE A: put bag=lararium →${said(refused).trim().slice(0, 300)}`);
    expect(refused.json?.["ok"]).toBe(false);
  });

  test("★ ⑦ MEASURE on B: A's live lares record stays in A's own book ★", async () => {
    // W24/W27 owns the same-face BOOK crossing. B's lares book does not carry A's live system record.
    const bag = await B!.cli(["get", `title=${wikiTitle("lararium", URI)}`, "bag=lararium", "meme=true", "mu=!0", "json=true"]);
    const wiki = await B!.cli(["get", `title=${wikiTitle("lararium", URI)}`, "meme=true", "mu=!0", "json=true"]);
    const which = await B!.cli([...LAYERS, `title=${URI}`, "json=false"]);
    console.error(`meme-two-vessel-bag MEASURE B: bag → ${said(bag).trim().slice(0, 240)}; wiki → ${said(wiki).trim().slice(0, 240)}`);
    expect(String((((bag.json?.["data"] as Record<string, unknown> | undefined)?.["meme"]) as Record<string, unknown> | undefined)?.["text"] ?? "")).not.toContain("<<~ ahu slot=`#/a`>>");
    expect(String((((wiki.json?.["data"] as Record<string, unknown> | undefined)?.["meme"]) as Record<string, unknown> | undefined)?.["text"] ?? "")).not.toContain("<<~ ahu slot=`#/a`>>");
    expect(which.code, said(which)).toBe(0);
    expect(which.stdout).toContain("Residency for");
    expect(which.stdout).not.toContain(`  ${CANON_BAG}`);
    expect(existsSync(join(B!.root, "bags/lararium", `${PATH}.mem`))).toBe(false);
  });

  // THE LATER GRANT (basket-one #/the-later-grant, ruled 2026-09-11). A's door answers B's `face-join` intent and seats B in the group
  // AND writes the grant as a SIGNED RECORD on the PersonaGroup plane (the doc both sync by membership).
  // B's own kit, on its next present (a put at `lar://lararium/…` resolves the binding → `faceSeated`),
  // reads the record, verifies it offline against the persona root it pinned at admit and A's root-signed
  // edge, ingests the cap events by its own act, and the face reads SEATED; `regrantOnSeat` then rewrites
  // B's `vessel-only` binding to `face`. Reading alone re-cuts nothing (the keyhive control witnesses a
  // tampered / other-root record refused). No daemon verb acts on the remote joinee.
  test("⑨ the later grant lands as a record on the PersonaGroup plane; B's kit takes the seat; a put rides the face", async () => {
    const before = B!.bootLog();
    expect(before, "CONTROL: B stood pinned, not seated").toMatch(/pinned, not yet seated/);
    // JOIN = INTENT (the Founding Walk, W4, 2026-10-29): B's own daemon island issues the one face-join summons the moment it
    // stands joined and unseated, pinned to the founding hearth (`face-seat-summons`); the hand step below REPLAYS it and
    // answers the standing intent's id, so the plane holds one summons of B however many times a hand asks.
    const summonsDeadline = Date.now() + 90_000;
    while (!/the seat summons issued/.test(B!.bootLog()) && Date.now() < summonsDeadline) await new Promise((res) => setTimeout(res, 1000));
    // B's boot log is the only witness of which bind holds a summons back: a summons that never issues names it here.
    const summonsLines = B!.bootLog().split("\n").filter((l) => /summons|face intent door|face-join|nexus-join|\[realm\]|lar-leaf/.test(l)).slice(-16).join("\n  ");
    expect(B!.bootLog(), `B's own island summoned its seat:\n  ${summonsLines}`).toMatch(/the seat summons issued/);
    // THE DIAL'S SEAT, kept in the run's log (road `P26`): the relation B's own records proved for the hearth it dials.
    console.error(`meme-two-vessel-bag MEASURE B: the dial's seat and the summons\n  ${summonsLines}`);
    expect(B!.bootLog(), "B seats its dialed hearth as its face's own").toMatch(/the dialed hearth \S+ seats as same-face/);
    const requested = await requestFaceJoin(B!);
    const grant = await faceJoinOutcome(B!, requested);
    console.error(`meme-two-vessel-bag MEASURE A: face-join → admitted ${String(grant["admitted"])} · reKeyed ${String(grant["reKeyed"])} · reSealed ${String(grant["reSealedCount"] ?? "(none)")} · record ${String(grant["recordTitle"] ?? "(none)")} ${grant["reason"] ? `· reason ${String(grant["reason"])}` : ""}`);
    expect(grant["admitted"], JSON.stringify(grant).slice(0, 400)).toBe(true);
    expect(typeof grant["recordTitle"], "the grant landed on no plane — A's log names why").toBe("string");
    // B's next present: the binding resolves, the kit reads the record and takes the seat by its own act.
    const f = join(B!.root, "npc-seated.mem");
    writeFileSync(f, meme(["a", "b", "c"]));
    const deadline = Date.now() + 90_000;
    let taken = false;
    while (Date.now() < deadline) {
      const put = await B!.cli(["put", `title=${wikiTitle("lararium", URI)}`, `file=${f}`, "json=true"]);
      console.error(`meme-two-vessel-bag MEASURE B: put title=lar://lararium/… (after the grant) → ${said(put).trim().slice(0, 200)}`);
      if (/grant record taken .* SEATED/.test(B!.bootLog())) { taken = true; break; }
      await new Promise((res) => setTimeout(res, 3000));
    }
    const log = B!.bootLog();
    const tail = log.split("\n").filter((l) => /face-join|pinned|grant record|face-reach|re-grant|regrant/.test(l)).slice(-8).join("\n  ");
    console.error(`meme-two-vessel-bag MEASURE B: seat lines\n  ${tail}`);
    expect(taken, `B's kit never took the seat from the record:\n  ${tail}`).toBe(true);
    // The pinned posture stops naming itself once the seat stands: the LAST pinned line precedes the take.
    expect(log.lastIndexOf("pinned, not yet seated")).toBeLessThan(log.lastIndexOf("grant record taken"));
  });
});
