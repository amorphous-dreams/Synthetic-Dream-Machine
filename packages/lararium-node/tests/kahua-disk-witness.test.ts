/**
 * kahua-disk-witness — the ruled disk layout of the daemon VM's projections, read over the real projector and the
 * very mirror list the daemon VM hands its island (`daemonDiskMirrors`).
 *
 * THE LAYOUT (operator ruling, 2026-11-01, revised): the kahua wiki's working top (`wikis/daemon/working`) writes flat
 * files to `<projections>/faces/<pet name>/wikis/daemon`, as every wiki writes its working layer; a lift lands in `bags/kahua`, projected at
 * `<projections>/faces/<pet name>/bags/kahua/<title path>`; the daemon bag (`bags/daemon`) projects its AUTHORED records alone as the
 * daemon wiki's canon (`<projections>/bags/daemon`, operator 2026-11-08), so no control or house record (checkpoint,
 * persona act, cap event, group-secret seal, binding) ever reaches disk, and no `bags/daemon` dir stands while the bag
 * holds nothing authored, under the projections root or the workspace, even with the canon source (`LAR_BAGS`) at a
 * checkout-like tree.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { describe, test, expect, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, basename, dirname } from "node:path";
import { LarDiskProjector } from "../src/disk-projector.js";
import { daemonDiskMirrors, daemonWorkingMirror, kahuaStageMirror } from "../src/bag-paths.js";
import { CROSSROADS_DOC_URI, DAEMON_BAG_ID, PERSONAL_BINDINGS_PREFIX } from "@lararium/mesh/lar-uris";
import { KAHUA_BAG, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { OUTCOME_URI_PREFIX } from "@lararium/mesh/verb-tiddler";
import { PERSONA_ACT_ENTRY_PREFIX } from "@lararium/mesh/persona-act-board";
import { groupSecretSealTitle } from "@lararium/mesh/persona-group-secret";
import type { CarrierFile } from "@lararium/tw5";

type Flushable = { flush: (b: string, u: string) => Promise<void> };
const WORKING = wikiSlotUri("daemon", "working");
/** The worn face: its pet name names its root (`faces/Heron/`); its relation names its bags alone. */
const TAG = "7b0f6c1e-4a52-4d3b-9c18-2e5a6f0d8b31";
const SITE = { relation: TAG, segment: "Heron" };

/** One record of each control kind, titled as its writer titles it, every one resting in the daemon bag. */
const CONTROL_RECORDS: readonly string[] = [
  "lar:///ha.ka.ba/dreamnet/face-founding-checkpoint/c0ffee",          // a sealed checkpoint (ceremony-core)
  `${PERSONA_ACT_ENTRY_PREFIX}act-0001`,                               // a persona act
  `${DAEMON_BAG_ID}/cap/abc123/deadbeef`,                              // a cap event (`capEventTitle`)
  groupSecretSealTitle("lar:///ha.ka.ba/bags/persona-group/abc"),      // a group-secret seal
  `${PERSONAL_BINDINGS_PREFIX}/f1ng3rpr1nt`,                           // a binding
];

let base = "";
afterEach(() => { if (base) { rmSync(base, { recursive: true, force: true }); base = ""; } });

const carrier = async (uri: string): Promise<CarrierFile> => uri.startsWith("lar:")
  ? { ext: ".mem", body: "<<^ code=`&#x0001;`>>\n" }
  : { ext: ".tid", body: `title: ${uri}\n\nbody of ${uri}\n`, defaultRelPath: `${uri.replace(/\/|\\/g, "_")}.tid` };

/** A house: the canon source stands checkout-like (`<workspace>/bags/{lares,lararium,crossroads}` beside `wikis/`). */
function rig(canonDirs: readonly string[] = ["lares", "lararium", "crossroads"]): { projector: Flushable; state: string; workspace: string } {
  base = mkdtempSync(join(tmpdir(), "lar-kahua-disk-"));
  const state = join(base, "state"), workspace = join(base, "workspace");
  for (const d of canonDirs) mkdirSync(join(workspace, "bags", d), { recursive: true });
  mkdirSync(join(workspace, "wikis"), { recursive: true });
  const projector = new LarDiskProjector({
    mirrors: daemonDiskMirrors({ projectionRoot: state, canonBags: join(workspace, "bags"), face: SITE }),
    carrierFileFn: carrier,
  }) as unknown as Flushable;
  return { projector, state, workspace };
}

/** Every path under `dir` (files and dirs), relative; an absent dir walks empty. */
function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  const step = (d: string): void => {
    for (const name of readdirSync(d)) {
      const at = join(d, name);
      out.push(relative(dir, at));
      if (statSync(at).isDirectory()) step(at);
    }
  };
  step(dir);
  return out;
}

/** Every `bags/daemon` dir under `dir`. */
const daemonBagDirs = (dir: string): string[] =>
  walk(dir).filter((p) => basename(p) === "daemon" && basename(dirname(join(dir, p))) === "bags");

describe("the daemon VM's mirror list names the ruled layout", () => {
  test("the daemon working top, the kahua stage and crossroads mirror; the control families rest in the unmirrored control document", () => {
    const state = "/house/state";
    const mirrors = daemonDiskMirrors({ projectionRoot: state, canonBags: "/house/workspace/bags-absent", face: SITE });
    expect(mirrors.map((m) => [m.bagId, m.mirrorRoot])).toEqual([
      [WORKING, join(state, "faces", "Heron", "wikis", "daemon")],
      [KAHUA_BAG, join(state, "faces", "Heron", "bags", "kahua")],
      [CROSSROADS_DOC_URI, join(state, "bags", "crossroads")],
    ]);
    expect(mirrors.some((m) => m.bagId === DAEMON_BAG_ID), "the legacy daemon bag carries no canon mirror").toBe(false);
    expect(mirrors.some((m) => m.mirrorRoot.startsWith("/house/workspace")), "a mirror roots in the workspace").toBe(false);
    expect(mirrors.find((m) => m.bagId === CROSSROADS_DOC_URI)).toMatchObject({ bagId: CROSSROADS_DOC_URI, mirrorRoot: join(state, "bags", "crossroads") });
  });

  test("CONTROL: the working top and the stage mirror by their own minters", () => {
    expect(daemonWorkingMirror("/s", SITE)).toEqual({ bagId: WORKING, mirrorRoot: join("/s", "faces", "Heron", "wikis", "daemon") });
    expect(kahuaStageMirror("/s", SITE)).toEqual({ bagId: KAHUA_BAG, mirrorRoot: join("/s", "faces", "Heron", "bags", "kahua"), titlePaths: true });
  });
});

describe("the kahua disk witnesses", () => {
  test("(a) a write in the kahua wiki lands as a flat file under <projections>/faces/<pet name>/wikis/daemon", async () => {
    const { projector, state, workspace } = rig();
    await projector.flush(WORKING, "Plain Note");
    await projector.flush(WORKING, "lar:///ha.ka.ba/t/kahua/note");
    expect(readFileSync(join(state, "faces", "Heron", "wikis", "daemon", "Plain Note.tid"), "utf8")).toContain("title: Plain Note");
    expect(existsSync(join(state, "faces", "Heron", "wikis", "daemon", "ha.ka.ba", "t", "kahua", "note.mem"))).toBe(true);
    expect(walk(join(workspace, "wikis")), "the private working top reached the workspace wikis/").toEqual([]);
  });

  test("(b) a lift lands under <projections>/faces/<pet name>/bags/kahua/<title path>", async () => {
    const { projector, state, workspace } = rig();
    await projector.flush(KAHUA_BAG, "lares-dev/notes/stage");
    expect(readFileSync(join(state, "faces", "Heron", "bags", "kahua", "lares-dev", "notes", "stage.tid"), "utf8")).toContain("title: lares-dev/notes/stage");
    expect(existsSync(join(workspace, "faces")), "the stage reached the workspace bags/").toBe(false);
    expect(existsSync(join(state, "bags", "kahua")), "an untagged stage folder").toBe(false);
  });

  test("(c) no control record and no bags/daemon dir reaches disk, under state or the checkout-like workspace", async () => {
    const { projector, state, workspace } = rig();
    for (const title of CONTROL_RECORDS) await projector.flush(DAEMON_BAG_ID, title);
    // The live layers beside it still write, so the silence above reads against projections that run.
    await projector.flush(WORKING, "Plain Note");
    await projector.flush(KAHUA_BAG, "lares-dev/notes/stage");
    expect(walk(state).length, "the positive writes never landed: the zero below proves nothing").toBeGreaterThan(0);
    expect(daemonBagDirs(state), "a bags/daemon dir under state").toEqual([]);
    expect(daemonBagDirs(workspace), "a bags/daemon dir under the workspace").toEqual([]);
    const everything = [...walk(state), ...walk(workspace)];
    for (const leaf of ["face-founding-checkpoint", "persona-act", "cap", "group-secret", "personal-bindings"]) {
      expect(everything.filter((p) => p.split("/").includes(leaf)), `a control record (${leaf}) on disk`).toEqual([]);
    }
  });

  test("a control-shaped title projects when this selected mirror holds the record", async () => {
    const { projector, state } = rig();
    await projector.flush(WORKING, `${OUTCOME_URI_PREFIX}req-0001`);
    await projector.flush(WORKING, `${DAEMON_BAG_ID}/flows/couple`);
    await projector.flush(WORKING, "Plain Note");
    const kahua = walk(join(state, "faces", "Heron", "wikis", "daemon"));
    expect(kahua).toContain("Plain Note.tid");
    expect(kahua).toContain("ha.ka.ba/vessel/answers/outcomes/req-0001.mem");
    expect(kahua).toContain("ha.ka.ba/bags/daemon/flows/couple.mem");
  });

  test("CONTROL (c): a canon source holding stale daemon/ and kahua/ dirs receives nothing into them", async () => {
    const { projector, state, workspace } = rig(["lares", "crossroads", "daemon", "kahua"]);
    for (const title of CONTROL_RECORDS) await projector.flush(DAEMON_BAG_ID, title);
    await projector.flush(WORKING, "Plain Note");
    await projector.flush(KAHUA_BAG, "lares-dev/notes/stage");
    expect(readdirSync(join(workspace, "bags", "daemon"))).toEqual([]);
    expect(readdirSync(join(workspace, "bags", "kahua"))).toEqual([]);
    expect(daemonBagDirs(state)).toEqual([]);
    expect(existsSync(join(state, "faces", "Heron", "bags", "kahua", "lares-dev", "notes", "stage.tid"))).toBe(true);
  });
});
