/**
 * e2e/kahua-founding-stage — a face never stands without its kahua stage pinned: the founding signs the stage's `plane`
 * act under the operator's founding hand, and every boot adopts it; no act pins it after the founding.
 *
 * LEAD RUNS: found, boot, unlock, restart, and write both kahua layers of a staged vessel.
 * SECURITY CLASS (signed founding acts). The walk, through the test door (scratch marker, test custody, `found
 * hearth=true skip-build=true`, boot, unlock):
 *   RED      the unlocked hearth reads its stage: `lares kahua get` answers an empty stage (an unpinned face refuses
 *            `kahua-unpinned`), and the boot names the stage it adopted at the face's derived address; `kahua mint`
 *            stands burned (the usage refusal).
 *   CONTROL  after a restart of the same hearth the boot adopts the same pin and signs nothing.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { daemonWikiDir, kahuaStageDir, openStaged, stageDir, stagedTarget, type CliResult, type LarInstance } from "../harness/instance.js";
import { expectEntry } from "../harness/journal-expect.js";
import { kahuaStageDocUrl } from "../../packages/lararium-mesh/src/kahua-stage.js";
import { KAHUA_BAG } from "../../packages/lararium-mesh/src/wiki-recipe.js";
import { faceDaemonMirrors, privateTitlesProjected } from "../harness/placement-mirrors.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const built = existsSync(join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js")) && existsSync(join(REPO_ROOT, "packages/lararium-node/dist/src/main.js"));

let hearth: LarInstance | null = null;
let group = "";
let priorHome: string | undefined;
const said = (r: CliResult): string => `rc ${r.code}; stdout: ${r.stdout.slice(-600)}; stderr: ${r.stderr.slice(-600)}`;
const answer = (r: CliResult): Record<string, unknown> => JSON.parse(r.stdout.trim().split("\n").pop() ?? "{}") as Record<string, unknown>;
const adoptedLine = (log: string): string | null => /\[kahua\] the face's stage stands adopted: (automerge:\S+)/.exec(log)?.[1] ?? null;

describe.skipIf(!stagedTarget || !built)("the founding pins the face's kahua stage and the first boot adopts it", () => {
  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-kahua-found-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    hearth = await openStaged({
      root,
      tag: "kahua-found",
      found: async (cli, root) => {
        const found = await cli(["found", "hearth=true", "name=kahua-found", `root=${root}`, "skip-build=true", "json=true"]);
        if (found.code !== 0) throw new Error(`founding failed (${found.code}):\n${said(found)}`);
        group = String(((found.json?.["data"] ?? {}) as { personaGroupId?: string }).personaGroupId ?? "");
        if (!group) throw new Error(`the founding named no PersonaGroup:\n${said(found)}`);
      },
    });
  }, 600_000);
  afterAll(async () => {
    await hearth?.stop();
    if (priorHome === undefined) delete process.env["HOME"];
    else process.env["HOME"] = priorHome;
  });

  test("RED: the unlocked founding device reads an empty stage and names the stage it adopted at the face's derived address; `kahua mint` stands burned", async () => {
    const listed = await hearth!.cli(["kahua", "get"]);
    expect(listed.code, said(listed)).toBe(0);
    // The list names the face's relation beside its items: the folder name its private projections carry.
    expect(answer(listed)["items"]).toEqual([]);
    expect(Object.hasOwn(answer(listed), "relation")).toBe(true);
    expect(adoptedLine(hearth!.bootLog()), hearth!.bootLog().slice(-3000)).toBe(kahuaStageDocUrl(group));
    expect((await hearth!.cli(["kahua", "mint"])).code).toBe(2);
  }, 120_000);

  test("CONTROL: after a restart the boot adopts the same derived stage and pins nothing", async () => {
    await hearth!.stopDaemonOnly();
    hearth = await openStaged({ root: hearth!.root, port: hearth!.port, found: async () => {} });
    expect(hearth.bootLog()).not.toMatch(/\[kahua\] .*pins the face's stage/);
    expect(adoptedLine(hearth.bootLog()), hearth.bootLog().slice(-3000)).toBe(kahuaStageDocUrl(group));
  }, 600_000);

  test("a daemon-wiki write and a kahua lift each project under the face's kahua name, and the daemon bag projects no control or house title", async () => {
    // `vessel lay` reads the canon source, which a scratch LAR_ROOT holds empty, and the
    // fleet bag projects under its own bag id (`bags/kahua`), never a folder of its own beside the face root. A write to each layer drives
    // its projection; the face rides the folder name alone.
    const source = join(hearth!.root, "stage-tiddler.mem");
    const uri = "lar:///ha.ka.ba/kahua/memory/kahua-founding-stage-tiddler";
    writeFileSync(source, `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${uri.slice("lar:///".length)}"\n\`\`\`\n\n! A stage meme\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`);
    const put = await hearth!.cli(["put", `title=${uri}`, "recipe=default", `file=${source}`, "json=true"]);
    expect(put.json?.["ok"], said(put)).toBe(true);
    // LIVENESS: both event waits fail on a stalled projector; the journal names the completed mirror roots.
    await expectEntry(hearth!, { kind: "bag-projected", match: (event) => {
      const data = event.data as Record<string, unknown>;
      return data["bagId"] === "lar:///ha.ka.ba/wikis/daemon/working" && data["path"] === daemonWikiDir(hearth!.root);
    } }, { budgetMs: 60_000 });
    // A lift names a STAGED entry: the wiki's own put lands the body in the face's local canon (bags/daemon-<F>, F the relation
    // `kahua get` names; the kahua stage verb burned into the put), a lift naming no digest prints the preview, and the lift
    // names the digest it printed.
    const relation = String(answer(await hearth!.cli(["kahua", "get"]))["relation"] ?? "");
    expect(relation).toMatch(/^[0-9a-f-]{36}$/);
    const staged = await hearth!.cli(["put", "title=rites/founding-stage-tiddler", "recipe=default", `bag=daemon-${relation}`, "because=canon-copy-up", "text=the stage stands", "json=true"]);
    expect(staged.code, said(staged)).toBe(0);
    const sources = `sources=${JSON.stringify([{ title: uri, revision: "r1" }])}`;
    const preview = await hearth!.cli(["kahua", "lift", "rites/founding-stage-tiddler", "taint=none", sources]);
    const digest = /entry digest\s+([0-9a-f]{64})/.exec(preview.stderr)?.[1];
    expect(digest, said(preview)).toMatch(/^[0-9a-f]{64}$/);
    const lift = await hearth!.cli(["kahua", "lift", "rites/founding-stage-tiddler", `digest=${digest!}`, "taint=none", sources]);
    expect(lift.code, said(lift)).toBe(0);
    await expectEntry(hearth!, { kind: "bag-projected", match: (event) => {
      const data = event.data as Record<string, unknown>;
      return data["bagId"] === KAHUA_BAG && data["path"] === kahuaStageDir(hearth!.root);
    } }, { budgetMs: 60_000 });
    expect(existsSync(join(daemonWikiDir(hearth!.root), "ha.ka.ba/kahua/memory/kahua-founding-stage-tiddler.mem"))).toBe(true);
    expect(existsSync(kahuaStageDir(hearth!.root))).toBe(true);
    // CONTROL (placement over patterns): the daemon wiki's mirrors stand in the worn face's root alone, `faces/<pet name>/wikis/daemon`
    // and `faces/<pet name>/bags/daemon`; the daemon document and the control document name no mirror, so neither the tracked-shape
    // bags/ beside the root nor <root>/faces/<pet name>/bags/daemon holds anything, and no projected file names a private home.
    expect(faceDaemonMirrors(hearth!.root).working).toBe(daemonWikiDir(hearth!.root));
    expect(existsSync(join(hearth!.root, "bags", "daemon"))).toBe(false);
    expect(existsSync(join(hearth!.root, "bags", "daemon")), "the daemon document gained a mirror").toBe(false);
    expect(privateTitlesProjected(hearth!.root), "a control, secret or daemon-document title stands in a mirror").toEqual([]);
  });
});
