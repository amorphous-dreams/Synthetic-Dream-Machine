/**
 * e2e/session-wears-the-lit-face — the operator's CLI session over the 0600 rendezvous wears the face the island
 * mounts, and nothing else.
 *
 * The CLI names the PLACE as `requestedBy` (it holds no atom: the atom's seed rests sealed under the vessel key). A
 * founded hearth mints every bag on its face, so a verb that presents as the place reaches nothing the face owns.
 * Authority on the presence channel therefore comes from the CHANNEL: with a face lit, a local verb that names the
 * place presents as the mounted face's atom. The claim never decides:
 *
 *   S1 RED  the place's own CLI reads its face's wiki (cap-denied on the cut's parent)
 *   S2      CONTROL: a claim naming a stranger's DID stays that stranger, and the verifier refuses it
 */
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { targetInstance, awaitRendezvous, vesselStorageDir, openStaged, foundStagedHearth, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";
import { invokeLocal } from "../../packages/lares-cli/src/local-connector.js";
import { runVerbAsFace } from "../../packages/lares-cli/src/verb-call.js";
import { readVerbOutcome } from "../../packages/lares-cli/src/verb-result.js";
import { faceLabelsDir } from "../../packages/lararium-node/src/face-labels.js";

const URI = "lar:///ha.ka.ba/t/session/absent";
const TEST_DOOR = join(new URL("../..", import.meta.url).pathname, "tools/unlock-test-custody.mjs");
let lar: LarInstance;

// LIVENESS: the bound names a stalled staging only; the rendezvous event ends the wait. The staged boot measured ~149s alone and ~240s beside
// another e2e file under parallel load, so the bound stands at 360s (1.5x the loaded measure): a hang trips it, a loaded boot never does.
beforeAll(async () => {
  lar = await targetInstance();
  if (!(await awaitRendezvous(lar))) throw new Error(`the staged daemon bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
});
afterAll(async () => { await lar?.stop(); });

/** A title's address in another face's realm. */
const there = (face: string, title: string): string => title.startsWith("lar:///") ? `${face}:${title}` : `${face}:lar:///#${encodeURIComponent(title)}`;

describe("e2e/session-wears-the-lit-face", () => {
  test("S1 RED: the CLI, naming the place, reads its lit face's wiki as the face", async () => {
    const got = await lar.cli(["get", `title=${wikiTitle("lararium", URI)}`, "mu=!0", "json=true"]);
    expect(JSON.stringify(got.json), "the wiki answers not-found, never cap-denied").toContain("not-found");
    expect(JSON.stringify(got.json)).not.toContain("cap-denied");
  });

  test("S2 CONTROL: a claim naming a stranger's DID presents as that stranger and the content fence refuses it", async () => {
    const stranger = `0x${"11".repeat(32)}`;
    const r = await invokeLocal("tiddler-get", { title: URI, recipe: "lararium" }, stranger,
      { dataDir: vesselStorageDir(lar) }).catch((e: unknown) => ({ thrown: String(e) }));
    // The fence refuses before any cap check reads: the stranger is not the mounted face.
    expect(JSON.stringify(r)).toContain("content-mounted-only");
  });
});

/**
 * THE TWO-FACE WALK — a lit sibling's lane write and its engine's tiddler write land in the SIBLING's own daemon wiki
 * while another face stands worn (#384's owed proof; the 2026-11-14 measurement read a sibling's daemon canon and
 * working layer never opening under a worn face).
 *
 * Two faces stand lit on one vessel: persona zero (worn: the default reach) and a second face of the same operator.
 * A one-shot CLI line reaches the worn face alone and `face=` rides `lares wear` alone (rulings/the-worn-face-is-the-default-reach),
 * so each act of a face the house does not wear rides a live session of that face (`asFace`: session-contract, a live session
 * acts as its own face) and lands in that face's own layer; the worn face's acts ride the plain CLI line:
 *
 *   W1  a meme put (the lane) as face 1 lands in face 1's working layer; face 1 reads it back; the worn face reads absent
 *   W2  a record put (the sibling's own TW5 engine) as face 1 lands there; face 1 reads it back; the worn face reads absent
 *   W3  the worn face's own write lands in its own layer, and face 1 reads it absent
 *   W4  CONTROL: a face that stands shut refuses `face-not-open`, and nothing writes
 *   W1b EVERY LIT FACE PROJECTS ITS OWN WRITES (course item sibling-writes-wait-unprojected): face 1's lane write reaches
 *       plaintext under face 1's own root while face 0 stands worn, with no wear of face 1, and nothing of it reaches the worn root
 *   W5  a read of every face's names (`persona list`, the custody door's `selves.read`) leaves no save held in memory: the
 *       census reads no `held-save`, since the lit sibling's selves record seals under that sibling's own hive
 *   W6  EACH FACE LIVES ONE LIFE: a lock of the lit sibling closes it through its actor before its key locks; it then
 *       refuses work by name while the worn face keeps writing, and a fresh light serves it again
 *   W9  BOTH FACES ASK AT THE SAME MOMENT: puts and gets of one title cross together, and each face reads its own words; one question
 *       issued on both planes at once is answered once on each, by that face's own atom
 *   W7  EACH ARCHIVE NAMES ITS FACE (the 2026-11-20 custody incident): wear face 1 with face 0 lit beside it, stop the
 *       daemon, boot it again on the same root and wear face 1 again: face 1 stands (no `ArchiveIdentityMismatch`), and
 *       neither boot's log names a veil archive the seal refused, so no hive's Archive ever reached another face's record; a
 *       write the lit sibling (face 0) made before the stop reads back after the boot, so the stop dropped none of its saves
 *
 * THE READ-ACROSS LEG — A LIT FACE RECEIVES VISITS (operator ruling 2026-11-20, the cross-face reach): the worn face reads the
 * lit sibling standing, with no lei, by its address (`sibling-face:lar:///…`), and keeps the face it wears; the sibling's personal layer never answers.
 *
 *   RA1 RED: the worn face reads face 1's working record and its daemon canon by address, and every
 *       answer names the face it read and the face worn
 *   RA2 RED: a title only in face 1's personal layer reads absent to a visit's get, meme read and filter, and naming the
 *       personal bag refuses `cross-face-private`; face 1 itself still reads it. The other way round too (Sol H1): face 1's
 *       session visiting the worn face reads its working layer, and the worn face's personal layer never answers it
 *   RA3 RED: a face this house never held refuses by name, and a line that still says `target=` refuses `param-unknown`, writing nothing
 */
describe("e2e/two-face-walk: a lit sibling writes into its own layers while another face stands worn", () => {
  const MEME = "lar:///ha.ka.ba/memory/walk/sibling-lane";
  const WORN_MEME = "lar:///ha.ka.ba/memory/walk/worn-lane";
  const TID = "$:/walk/sibling-engine";
  const memeText = (uri: string, word: string): string =>
    `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${uri.replace("lar:///", "")}"\n\`\`\`\n\n` +
    `<<~ ahu slot=\`#/entry\`>>\n\n! ${word}\n\n${word} stands in its own layer.\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
  let walk: LarInstance;
  /** W7's second daemon over the walk's own root, after the stop. */
  let restand: LarInstance | null = null;
  /** Face 0's own daemon canon, the walk's first worn face. */
  let faceZeroBag = "";
  let scratch = "";
  /** The sibling's own daemon canon: its lane's one bag, by its own relation (`bags/daemon-<relation>`). */
  let siblingBag = "";

  beforeAll(async () => {
    const root = mkdtempSync(join(stageDir(), "lares-two-face-walk-"));
    // BOTH FACES FOUND IN THE ONE FOUNDING ACT (`faces=`): a host house opens no vessel key in a client process, so a face
    // founded after the founding meets the key unopened; the sibling founds beside the worn face, under the founding's route.
    walk = await openStaged({ root, tag: "two-face-walk", found: async (cli, staged) => {
      await foundStagedHearth(cli, staged, "worn-face", ["sibling-face"]);
    } });
    if (!(await awaitRendezvous(walk))) throw new Error(`the staged daemon bound no rendezvous:\n${walk.bootLog().slice(-800)}`);
    scratch = join(walk.root, "walk");
    mkdirSync(scratch, { recursive: true });
    // THE SIBLING'S OWN WEAR comes first: a face's daemon canon, relation and device slots stand where that face was worn
    // (lit-face-target: nothing mints a sibling's slot ahead of its wear). A product unlock gathers its credential from a
    // terminal alone, so the staged test door performs the acts: wear face 1, then wear face 0 again with face 1 lit beside it.
    const door = await import(TEST_DOOR) as { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
    const faceBagOf = (r: CliResult): string => ((data(r)["layers"] ?? []) as Array<{ bag: string }>).map((l) => l.bag).find((b) => /\/bags\/daemon-/.test(b)) ?? "";
    const wornBag = faceBagOf(await walk.cli(["wiki", "status", "title=lar:///", "json=true"]));
    faceZeroBag = wornBag;
    await door.unlockTestCustody(walk.root, "lock");
    const wearOne = await door.unlockTestCustody(walk.root, "unlock", 1);
    if ((wearOne as { wears?: number } | null)?.wears !== 1) throw new Error(`the test door never wore face 1: ${JSON.stringify(wearOne)}`);
    if (!(await awaitRendezvous(walk))) throw new Error(`the daemon bound no rendezvous after wearing face 1:\n${walk.bootLog().slice(-800)}`);
    for (let look = 0; look < 90 && (siblingBag === "" || siblingBag === wornBag); look++) {
      const status = await walk.cli(["wiki", "status", "title=lar:///", "json=true"]);
      siblingBag = status.code === 0 ? faceBagOf(status) : "";
      if (siblingBag === "" || siblingBag === wornBag) await new Promise((r) => setTimeout(r, 1000));
    }
    if (siblingBag === "" || siblingBag === wornBag) throw new Error(`face 1 stood no daemon canon of its own once worn: ${siblingBag}`);
    await door.unlockTestCustody(walk.root, "lock");
    const wearZero = await door.unlockTestCustody(walk.root, "unlock", 0);
    if ((wearZero as { wears?: number } | null)?.wears !== 0) throw new Error(`the test door never wore face 0 again: ${JSON.stringify(wearZero)}`);
    if (!(await awaitRendezvous(walk))) throw new Error(`the daemon bound no rendezvous after wearing face 0:\n${walk.bootLog().slice(-800)}`);
    for (let look = 0; look < 90; look++) {
      const status = await walk.cli(["wiki", "status", "title=lar:///", "json=true"]);
      if (status.code === 0 && faceBagOf(status) === wornBag) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
  });
  afterAll(async () => { await restand?.stopDaemonOnly(); await walk?.stop(); });

  /**
   * ONE ACT ON A FACE'S OWN SESSION: the words a CLI line would carry (`put title=… bag=…`, `wiki status title=…`), sent as
   * the call door's plan over a session of face `face`, and read back in the CLI's json shape. A `file=` crosses as its text,
   * and a get that answers no record reads `not-found`, as the CLI's get door words it.
   */
  const asFace = async (instance: LarInstance, face: number, words: readonly string[]): Promise<CliResult> => {
    const wiki = words[0] === "wiki";
    const head = wiki ? `wiki-${words[1]}` : words[0]!;
    const params: Record<string, string> = {};
    for (const word of words.slice(wiki ? 2 : 1)) { const at = word.indexOf("="); params[word.slice(0, at)] = word.slice(at + 1); }
    delete params["json"];
    if (params["file"] !== undefined) { params["text"] = readFileSync(params["file"], "utf8"); delete params["file"]; }
    const [verb, args] = wiki ? [head, params] : ["call", { verb: head, params, surface: "cli" }];
    const outcome = readVerbOutcome(await runVerbAsFace(verb, args, face, { dataDir: vesselStorageDir(instance) }));
    const named = outcome.ok ? null : /^([a-z][a-z0-9]*(?:-[a-z0-9]+)+):/.exec(outcome.error ?? "")?.[1] ?? null;
    const missed = outcome.ok && head === "get" && outcome.output["tiddler"] == null && outcome.output["meme"] === undefined && !Array.isArray(outcome.output["titles"]) && !Array.isArray(outcome.output["roots"]);
    const json: Record<string, unknown> = outcome.ok && !missed
      ? { ok: true, data: outcome.output }
      : { ok: false, data: outcome.output, error: { code: missed ? "not-found" : named === "face-not-open" || named === "face-closing" ? named : "verb-error", message: outcome.error ?? `no tiddler at ${params["title"]}`, ...(named === null ? {} : { hint: `refusal: ${named}` }) } };
    const text = JSON.stringify(json);
    return { code: json["ok"] === true ? 0 : 4, stdout: text, stderr: "", json };
  };
  const data = (r: CliResult): Record<string, unknown> => (r.json?.["data"] ?? {}) as Record<string, unknown>;
  const errCode = (r: CliResult): unknown => (r.json?.["error"] as { code?: unknown } | undefined)?.code;
  const out = (r: CliResult): string => `${r.stdout}\n${r.stderr}`;

  test("W0: the sibling's engine composes over its own daemon wiki: its daemon canon opens for reading (promotion-only) and its working layer takes a write", async () => {
    const s = await asFace(walk, 1, ["wiki", "status", "title=lar:///", "json=true"]);
    expect(s.code, out(s)).toBe(0);
    const status = data(s) as { working: string | null; layers: Array<{ bag: string; read?: boolean; write: boolean; mounted?: string; working?: boolean }> };
    expect(status["face" as never], "the answer names the sibling").toBe(1);
    expect(status.working, `the sibling's working layer never opened: ${JSON.stringify(status.layers)}`).not.toBeNull();
    expect(status.layers.find((l) => l.working), JSON.stringify(status.layers)).toMatchObject({ write: true });
    // A mounted canon layer reads `promotion-only`: writes reach canon by action verb alone, so the walk asks presence and a read.
    expect(status.layers.find((l) => l.bag === siblingBag), `the sibling daemon canon never opened: ${JSON.stringify(status.layers)}`).toMatchObject({ read: true, mounted: "promotion-only" });
  });

  test("W1: a meme put as face 1 lands in face 1's working layer, face 1 reads it back, the worn face reads absent", async () => {
    const file = join(scratch, "sibling-lane.mem");
    writeFileSync(file, memeText(MEME, "Sibling"));
    const put = await asFace(walk, 1, ["put", `title=${MEME}`, `bag=${siblingBag}`, `file=${file}`, "because=sibling-lane", "json=true"]);
    expect(put.code, out(put)).toBe(0);
    expect(data(put)["face"], "the answer names the face it landed in").toBe(1);
    const back = await asFace(walk, 1, ["get", `title=${MEME}`, `bag=${siblingBag}`, "meme=true", "mu=!0", "json=true"]);
    expect(back.code, out(back)).toBe(0);
    expect(out(back)).toContain("Sibling stands in its own layer");
    const worn = await walk.cli(["get", `title=${MEME}`, "meme=true", "mu=!0", "json=true"]);
    expect(out(worn), "the worn face never sees the sibling's working layer").not.toContain("Sibling stands in its own layer");
    expect(worn.code, out(worn)).not.toBe(0);
  });

  test("W1b RED: face 1's write reaches plaintext under its own face root while face 0 stands worn, and never the worn root", async () => {
    const projections = walk.root;
    const faces = join(projections, "faces");
    /** Each face's root by handle index, read off the face labels (`config/face-labels/<relation>.json`, `faceLabelsDir`). */
    const rootOf = (handleIndex: number): string => {
      const dir = faceLabelsDir(projections);
      for (const name of readdirSync(dir)) {
        if (!name.endsWith(".json") || name.endsWith(".bases.json")) continue;
        const label = JSON.parse(readFileSync(join(dir, name), "utf8")) as { petname?: unknown; handleIndex?: unknown };
        if (label.handleIndex === handleIndex && typeof label.petname === "string") return join(faces, label.petname);
      }
      throw new Error(`no face label names h${handleIndex}`);
    };
    /** The face roots under `faces/` whose files hold `word`. */
    const holding = (word: string): string[] => {
      if (!existsSync(faces)) return [];
      const holds = (dir: string): boolean => readdirSync(dir).some((name) => {
        if (name === ".git") return false;
        const p = join(dir, name);
        return statSync(p).isDirectory() ? holds(p) : readFileSync(p, "utf8").includes(word);
      });
      return readdirSync(faces).map((name) => join(faces, name)).filter((dir) => statSync(dir).isDirectory() && holds(dir));
    };
    let roots: string[] = [];
    for (let look = 0; look < 60 && roots.length === 0; look++) {
      roots = holding("Sibling stands in its own layer");
      if (roots.length === 0) await new Promise((r) => setTimeout(r, 1000));
    }
    expect(roots, "face 1's write reached plaintext under face 1's own root alone, while face 0 stood worn").toEqual([rootOf(1)]);
    expect(rootOf(1)).not.toBe(rootOf(0));
  });

  test("W2: a record put as face 1 (its engine) lands in face 1's layer, face 1 reads it back, the worn face reads absent", async () => {
    const put = await asFace(walk, 1, ["put", `title=${TID}`, "text=sibling engine word", "create=true", "json=true"]);
    expect(put.code, out(put)).toBe(0);
    expect(data(put)["decision"]).toBe("put");
    expect(data(put)["face"]).toBe(1);
    const back = await asFace(walk, 1, ["get", `title=${TID}`, "json=true"]);
    expect(back.code, out(back)).toBe(0);
    expect(JSON.stringify(back.json)).toContain("sibling engine word");
    const worn = await walk.cli(["get", `title=${TID}`, "json=true"]);
    expect(worn.code, out(worn)).not.toBe(0);
    expect(errCode(worn)).toBe("not-found");
    expect(JSON.stringify(worn.json)).not.toContain("sibling engine word");
  });

  test("W3: the worn face's own write still lands in its own layer, and the sibling reads it absent", async () => {
    const file = join(scratch, "worn-lane.mem");
    writeFileSync(file, memeText(WORN_MEME, "Worn"));
    const put = await walk.cli(["put", `title=${WORN_MEME}`, `file=${file}`, "json=true"]);
    expect(put.code, out(put)).toBe(0);
    const back = await walk.cli(["get", `title=${WORN_MEME}`, "meme=true", "mu=!0", "json=true"]);
    expect(back.code, out(back)).toBe(0);
    expect(out(back)).toContain("Worn stands in its own layer");
    const sibling = await asFace(walk, 1, ["get", `title=${WORN_MEME}`, "meme=true", "mu=!0", "json=true"]);
    expect(out(sibling), "the sibling never sees the worn face's working layer").not.toContain("Worn stands in its own layer");
    expect(sibling.code, out(sibling)).not.toBe(0);
    const tid = await walk.cli(["put", "title=$:/walk/worn-engine", "text=worn engine word", "create=true", "json=true"]);
    expect(tid.code, out(tid)).toBe(0);
    const seen = await asFace(walk, 1, ["get", "title=$:/walk/worn-engine", "json=true"]);
    expect(seen.code, out(seen)).not.toBe(0);
  });

  test("W5 RED: reading every face's names leaves the census clean of held saves: no selves record waits in memory", async () => {
    const list = await walk.cli(["persona", "list", "json=true"]);
    expect(list.code, out(list)).toBe(0);
    // A held save names itself at its refusal; give the sealed rest a beat to try the seal and refuse.
    await new Promise((r) => setTimeout(r, 3000));
    const census = await walk.cli(["vessel", "census", "json=true"]);
    const items = ((data(census)["census"] as { items?: Array<{ kind: string; bagId?: string | null }> } | undefined)?.items ?? []);
    expect(items.filter((i) => i.kind === "held-save"), `the census holds saves in memory: ${out(census)}`).toEqual([]);
  });

  test("W4 CONTROL: a face that stands shut refuses `face-not-open` on a meme put and a record put, and nothing writes", async () => {
    const file = join(scratch, "shut-lane.mem");
    writeFileSync(file, memeText("lar:///ha.ka.ba/memory/walk/shut-lane", "Shut"));
    const meme = await asFace(walk, 7, ["put", "title=lar:///ha.ka.ba/memory/walk/shut-lane", `file=${file}`, "json=true"]);
    expect(meme.code).not.toBe(0);
    expect(errCode(meme), out(meme)).toBe("face-not-open");
    const tid = await asFace(walk, 7, ["put", "title=$:/walk/shut-engine", "text=x", "create=true", "json=true"]);
    expect(tid.code).not.toBe(0);
    expect(errCode(tid), out(tid)).toBe("face-not-open");
  });

  test("RA1 RED: the worn face reads face 1's working record and daemon canon by its address, and each answer names both faces", async () => {
    const got = await walk.cli(["get", `title=${there("sibling-face", TID)}`, "json=true"]);
    expect(got.code, out(got)).toBe(0);
    expect(JSON.stringify(got.json)).toContain("sibling engine word");
    expect(data(got)).toMatchObject({ face: 1, worn: 0 });
    const meme = await walk.cli(["get", `title=${there("sibling-face", MEME)}`, "meme=true", "mu=!0", "json=true"]);
    expect(meme.code, out(meme)).toBe(0);
    expect(out(meme), "the sibling's daemon canon reads through its view").toContain("Sibling stands in its own layer");
    const filter = await walk.cli(["get", `filter=[[${TID}]is[tiddler]]`, "title=sibling-face:lar:///", "json=true"]);
    expect(filter.code, out(filter)).toBe(0);
    expect(data(filter)).toMatchObject({ titles: [TID], face: 1, worn: 0 });
    // A sibling's own session visits the worn face the same way (Sol H1): the worn face's working record answers, named both ways.
    const back = await asFace(walk, 1, ["get", `title=${there("worn-face", "$:/walk/worn-engine")}`, "json=true"]);
    expect(back.code, out(back)).toBe(0);
    expect(JSON.stringify(back.json)).toContain("worn engine word");
    expect(data(back)).toMatchObject({ face: 0, worn: 1, visit: true });
    // The worn face still reads its own wiki where its address names no face.
    const own = await walk.cli(["get", `title=${TID}`, "json=true"]);
    expect(errCode(own), out(own)).toBe("not-found");
  });

  test("RA2 RED: one person's faces read each other's private daemon layer, named or not; its drafts refuse cross-face-private", async () => {
    const PRIVATE = "lar:///ha.ka.ba/memory/walk/sibling-private";
    const PERSONAL = "lar:///ha.ka.ba/wikis/daemon/personal";
    const file = join(scratch, "sibling-private.mem");
    writeFileSync(file, memeText(PRIVATE, "Private"));
    const put = await asFace(walk, 1, ["put", `title=${PRIVATE}`, `bag=${PERSONAL}`, `file=${file}`, "because=sibling-lane", "json=true"]);
    expect(put.code, out(put)).toBe(0);
    expect(data(put)["face"]).toBe(1);
    const own = await asFace(walk, 1, ["get", `title=${PRIVATE}`, `bag=${PERSONAL}`, "meme=true", "mu=!0", "json=true"]);
    expect(own.code, `face 1 reads its own personal layer: ${out(own)}`).toBe(0);
    expect(out(own)).toContain("Private stands in its own layer");
    const visit = await walk.cli(["get", `title=${there("sibling-face", PRIVATE)}`, "meme=true", "mu=!0", "json=true"]);
    expect(out(visit), "a visit reads the sibling's private daemon layer").toContain("Private stands in its own layer");
    expect(visit.code, out(visit)).toBe(0);
    const tid = await walk.cli(["get", `title=${there("sibling-face", PRIVATE)}`, "json=true"]);
    expect(tid.code, out(tid)).toBe(0);
    const filter = await walk.cli(["get", `filter=[[${PRIVATE}]is[tiddler]] [search:text:literal[Private stands in its own layer]]`, "title=sibling-face:lar:///", "json=true"]);
    expect(filter.code, out(filter)).toBe(0);
    expect(data(filter)["titles"], "the filter finds the private record").toContain(PRIVATE);
    const named = await walk.cli(["get", `title=${there("sibling-face", PRIVATE)}`, `bag=${PERSONAL}`, "meme=true", "mu=!0", "json=true"]);
    expect(named.code, out(named)).toBe(0);
    const drafts = await walk.cli(["get", `title=${there("sibling-face", PRIVATE)}`, "bag=lar:///ha.ka.ba/wikis/daemon/draft", "meme=true", "mu=!0", "json=true"]);
    expect(drafts.code).not.toBe(0);
    expect(out(drafts), "naming the draft bag refuses before any read").toContain("cross-face-private");
    // The worn face's own private daemon layer answers face 1's visit the same way.
    const WORN_PRIVATE = "lar:///ha.ka.ba/memory/walk/worn-private";
    const wornFile = join(scratch, "worn-private.mem");
    writeFileSync(wornFile, memeText(WORN_PRIVATE, "WornPrivate"));
    const wornPut = await walk.cli(["put", `title=${WORN_PRIVATE}`, `bag=${PERSONAL}`, `file=${wornFile}`, "because=custody", "json=true"]);
    expect(wornPut.code, out(wornPut)).toBe(0);
    const wornOwn = await walk.cli(["get", `title=${WORN_PRIVATE}`, `bag=${PERSONAL}`, "meme=true", "mu=!0", "json=true"]);
    expect(out(wornOwn), "the worn face reads its own personal layer").toContain("WornPrivate stands in its own layer");
    const siblingVisit = await asFace(walk, 1, ["get", `title=${there("worn-face", WORN_PRIVATE)}`, "meme=true", "mu=!0", "json=true"]);
    expect(out(siblingVisit), "face 1's visit reads the worn face's private daemon layer").toContain("WornPrivate stands in its own layer");
    expect(siblingVisit.code, out(siblingVisit)).toBe(0);
  });

  test("RA3 RED: a face this house never held refuses by name, and a line that still says target= refuses param-unknown and writes nothing", async () => {
    const stranger = await walk.cli(["get", `title=${there("nobody", TID)}`, "json=true"]);
    expect(stranger.code).not.toBe(0);
    expect(out(stranger)).toContain("address-owner-unknown");
    const write = await walk.cli(["put", "title=$:/walk/visitor-write", "text=visitor word", "create=true", "target=1", "json=true"]);
    expect(write.code).not.toBe(0);
    expect(out(write)).toContain("param-unknown");
    for (const face of [null, 1]) {
      const words = ["get", "title=$:/walk/visitor-write", "json=true"];
      const seen = face === null ? await walk.cli(words) : await asFace(walk, face, words);
      expect(errCode(seen), `nothing landed (${face === null ? "worn" : `h${face}`}): ${out(seen)}`).toBe("not-found");
    }
  });

  test("W8 VOTA ON THE SIBLING'S OWN TURN: a ddate votum on the lit sibling's plane is answered by its own door, under its own atom, while face 0 stands worn; the same word again names the same votum and lands no second outcome", async () => {
    const word = ["intent", "issue", "ddate", "face=1", "every=true", `args=${JSON.stringify({ today: { year: 2026, month: 11, day: 21 } })}`];
    const doorLines = (): string => walk.bootLog().split('\n').filter((l) => /intent door|lit-set|planes mount|face-intent/.test(l)).slice(-16).join('\n');
    const issued = await walk.cli(word);
    expect(issued.code, `${out(issued)}\n${doorLines()}`).toBe(0);
    const id = issued.stdout.trim().split("\n").at(-1)!.trim();
    expect(id, out(issued)).toMatch(/^[0-9a-f]{64}$/);
    type Shown = { outcomes?: Array<{ cause: string; signer: string; winner: boolean; result: Record<string, unknown> }> };
    let shown: Shown = {};
    for (let look = 0; look < 90; look++) {
      const show = await walk.cli(["intent", "show", "face=1", "json=true"]);
      shown = show.code === 0 ? JSON.parse(show.stdout.trim().split("\n").at(-1)!) as Shown : {};
      if ((shown.outcomes ?? []).some((o) => o.cause === id)) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    const answered = (shown.outcomes ?? []).filter((o) => o.cause === id);
    expect(answered, `the sibling's door never answered: ${JSON.stringify(shown)}\n${doorLines()}`).toHaveLength(1);
    expect(answered[0]!.result).toMatchObject({ status: "done" });
    expect(typeof answered[0]!.result["text"], JSON.stringify(answered[0])).toBe("string");
    // The worn face's plane carries no word of it.
    const worn = await walk.cli(["intent", "show", "face=0", "json=true"]);
    expect(worn.code, out(worn)).toBe(0);
    expect(worn.stdout, "the sibling's votum never reaches the worn face's plane").not.toContain(id);
    // IDEMPOTENT BY INTENT: the same word names the same votum, and a later pass lands no second outcome.
    const again = await walk.cli(word);
    expect(again.code, out(again)).toBe(0);
    expect(again.stdout.trim().split("\n").at(-1)!.trim()).toBe(id);
    await new Promise((r) => setTimeout(r, 3000));
    const after = await walk.cli(["intent", "show", "face=1", "json=true"]);
    const outcomes = (JSON.parse(after.stdout.trim().split("\n").at(-1)!) as Shown).outcomes ?? [];
    expect(outcomes.filter((o) => o.cause === id)).toHaveLength(1);
  });

  test("W9 BOTH FACES ASK AT THE SAME MOMENT: each one's words land in its own layer under one shared title, and each one's votum is answered once, by its own door", async () => {
    const TITLE = "$:/walk/asked-together", ROUNDS = 4, FACES = [0, 1] as const;
    const words = (face: number, n: number): string => `face ${face} speaks, round ${n}`;
    const together = await Promise.all(Array.from({ length: ROUNDS }, (_, n) => FACES.map(async (face) => {
      const put = await asFace(walk, face, ["put", `title=${TITLE}/${n}`, `text=${words(face, n)}`, "create=true", "json=true"]);
      expect(put.code, out(put)).toBe(0);
      expect(data(put)["face"], out(put)).toBe(face);
      return await asFace(walk, face, ["get", `title=${TITLE}/${n}`, "json=true"]);
    })).flat());
    together.forEach((back, at) => {
      const n = Math.floor(at / 2), face = FACES[at % 2]!;
      expect(back.code, out(back)).toBe(0);
      expect(out(back), "each face reads its own words").toContain(words(face, n));
      expect(out(back), "and none of the other's").not.toContain(words(1 - face, n));
    });
    // THE SAME QUESTION ON BOTH PLANES AT ONCE: two vota, two doors, one outcome each.
    const args = `args=${JSON.stringify({ today: { year: 2026, month: 11, day: 22 } })}`;
    const issued = await Promise.all(FACES.map((face) => walk.cli(["intent", "issue", "ddate", `face=${face}`, "every=true", args])));
    const ids = issued.map((r) => { expect(r.code, out(r)).toBe(0); return r.stdout.trim().split("\n").at(-1)!.trim(); });
    type Outcome = { cause: string; signer: string; result: Record<string, unknown> };
    const answers = async (face: number): Promise<Outcome[]> => {
      const show = await walk.cli(["intent", "show", `face=${face}`, "json=true"]);
      const all = show.code === 0 ? (JSON.parse(show.stdout.trim().split("\n").at(-1)!) as { outcomes?: Outcome[] }).outcomes ?? [] : [];
      return all.filter((o) => ids.includes(o.cause));
    };
    let answered: Outcome[][] = [[], []];
    for (let look = 0; look < 90 && answered.some((a) => a.length === 0); look++) {
      answered = await Promise.all(FACES.map(answers));
      if (answered.some((a) => a.length === 0)) await new Promise((r) => setTimeout(r, 1000));
    }
    for (const face of FACES) {
      expect(answered[face]!.map((o) => o.cause), `face ${face}'s plane holds one outcome, for its own votum`).toEqual([ids[face]]);
      expect(answered[face]![0]!.result).toMatchObject({ status: "done" });
    }
    expect(ids[0], "two planes, two vota").not.toBe(ids[1]);
    expect(answered[0]![0]!.signer, "each face's own atom signs its answer").not.toBe(answered[1]![0]!.signer);
  });

  test("W6 EACH FACE LIVES ONE LIFE: a lock of the lit sibling closes it through its actor before its key locks; it then refuses work by name while the worn face keeps writing, and a fresh light serves it again", async () => {
    const door = await import(TEST_DOOR) as { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
    const locked = await door.unlockTestCustody(walk.root, "lock", 1);
    expect(locked, JSON.stringify(locked)).toMatchObject({ locked: true, face: 1 });
    const file = join(scratch, "closed-lane.mem");
    writeFileSync(file, memeText("lar:///ha.ka.ba/memory/walk/closed-lane", "Closed"));
    const shut = await asFace(walk, 1, ["put", "title=lar:///ha.ka.ba/memory/walk/closed-lane", `bag=${siblingBag}`, `file=${file}`, "because=sibling-lane", "json=true"]);
    expect(shut.code, out(shut)).not.toBe(0);
    expect(["face-not-open", "face-closing"], out(shut)).toContain(errCode(shut));
    const wornFile = join(scratch, "worn-after-close.mem");
    writeFileSync(wornFile, memeText("lar:///ha.ka.ba/memory/walk/worn-after-close", "Worn"));
    const worn = await walk.cli(["put", "title=lar:///ha.ka.ba/memory/walk/worn-after-close", `file=${wornFile}`, "json=true"]);
    expect(worn.code, out(worn)).toBe(0);
    // The light again: the unlock lights the sibling under a fresh opening, and its lane takes a write.
    await door.unlockTestCustody(walk.root, "unlock", 0);
    let relit: CliResult | null = null;
    for (let look = 0; look < 60; look++) {
      relit = await asFace(walk, 1, ["get", `title=${MEME}`, `bag=${siblingBag}`, "meme=true", "mu=!0", "json=true"]);
      if (relit.code === 0) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    expect(relit?.code, relit ? out(relit) : "never asked").toBe(0);
  });

  test("W7 RED: wear face 1 with face 0 lit, stop, boot, wear face 1 again: it stands, and no Archive reached another face's record", async () => {
    const door = await import(TEST_DOOR) as { unlockTestCustody: (root: string, act?: string, face?: number) => Promise<Record<string, unknown> | null> };
    const faceBagOf = (r: CliResult): string => ((data(r)["layers"] ?? []) as Array<{ bag: string }>).map((l) => l.bag).find((b) => /\/bags\/daemon-/.test(b)) ?? "";
    const wornBagOf = async (instance: LarInstance): Promise<string> => {
      for (let look = 0; look < 90; look++) {
        const status = await instance.cli(["wiki", "status", "title=lar:///", "json=true"]);
        if (status.code === 0 && faceBagOf(status) === siblingBag) return siblingBag;
        await new Promise((r) => setTimeout(r, 1000));
      }
      return "";
    };
    const refusedSeal = /veil archive for face [0-9a-f]{8}… refused/;
    // THE WEAR: face 1 worn, face 0 lit beside it (the walk's beforeAll left face 0 worn with face 1 lit).
    await door.unlockTestCustody(walk.root, "lock");
    const wearOne = await door.unlockTestCustody(walk.root, "unlock", 1);
    expect((wearOne as { wears?: number } | null)?.wears, JSON.stringify(wearOne)).toBe(1);
    expect(await awaitRendezvous(walk), walk.bootLog().slice(-800)).toBe(true);
    expect(await wornBagOf(walk), "face 1 never stood worn before the stop").toBe(siblingBag);
    // THE LIT SIBLING WRITES BEFORE THE STOP: face 0, lit beside the worn face 1, lands a meme in its own layer.
    const SIB_MEME = "lar:///ha.ka.ba/memory/walk/sibling-before-stop";
    const sibFile = join(scratch, "sibling-before-stop.mem");
    writeFileSync(sibFile, memeText(SIB_MEME, "Before-stop"));
    const sibPut = await asFace(walk, 0, ["put", `title=${SIB_MEME}`, `bag=${faceZeroBag}`, `file=${sibFile}`, "because=sibling-lane", "json=true"]);
    expect(sibPut.code, out(sibPut)).toBe(0);
    // Before the stop the sibling's save rests sealed: the census names no save held in memory. A sibling's push this island
    // never asked for may wait for a name (`save-unnamed`); it reads under `unasked`, never as an item, since the pushing
    // face keeps its copy, and the read-back after the boot below proves that copy survived.
    const preStop = await walk.cli(["vessel", "census", "json=true"]);
    const heldBefore = ((data(preStop)["census"] as { items?: Array<{ kind: string; bagId?: string | null }> } | undefined)?.items ?? []).filter((i) => i.kind === "held-save");
    expect(heldBefore, `a save waits in memory before the stop: ${out(preStop)}`).toEqual([]);
    // THE STOP: every seat that rolls at the stand-down rests its Archive in its own face's record, or nowhere.
    await walk.stopDaemonOnly();
    expect(walk.bootLog(), "the stop sealed no Archive into another face's record").not.toMatch(refusedSeal);
    const stopLines = walk.bootLog().split("\n").filter((l) => /held|waits|unsealed|teardown|shutdown/.test(l)).slice(-30).join("\n");
    // THE BOOT over the same root (the harness unlocks face 0), then face 1 worn again.
    restand = await openStaged({ root: walk.root, port: walk.port, tag: "two-face-walk-restand", found: async () => {} });
    if (!(await awaitRendezvous(restand))) throw new Error(`the restood daemon bound no rendezvous:\n${restand.bootLog().slice(-800)}`);
    await door.unlockTestCustody(walk.root, "lock");
    const wearAgain = await door.unlockTestCustody(walk.root, "unlock", 1);
    expect((wearAgain as { wears?: number; held?: boolean } | null)?.wears, `face 1 refused to stand again: ${JSON.stringify(wearAgain)}\n${restand.bootLog().slice(-1600)}`).toBe(1);
    expect((wearAgain as { held?: boolean } | null)?.held, JSON.stringify(wearAgain)).not.toBe(false);
    expect(await awaitRendezvous(restand), restand.bootLog().slice(-800)).toBe(true);
    expect(await wornBagOf(restand), `face 1 never stood worn after the boot:\n${restand.bootLog().slice(-1600)}`).toBe(siblingBag);
    expect(restand.bootLog(), "face 1's record restores its own identity").not.toContain("ArchiveIdentityMismatch");
    expect(restand.bootLog()).not.toMatch(/archive restores identity .* and the seed derives/);
    expect(restand.bootLog()).not.toMatch(refusedSeal);
    // THE SIBLING'S WRITE SURVIVED THE STOP: face 0, lit again beside face 1, reads it back from its own layer.
    let back: CliResult | null = null;
    for (let look = 0; look < 30; look++) {
      back = await asFace(restand, 0, ["get", `title=${SIB_MEME}`, `bag=${faceZeroBag}`, "meme=true", "mu=!0", "json=true"]);
      if (back.code === 0 && out(back).includes("Before-stop stands in its own layer")) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    expect(out(back!), `the sibling's write before the stop did not survive the boot; the stop said:\n${stopLines}`).toContain("Before-stop stands in its own layer");
  });
});
