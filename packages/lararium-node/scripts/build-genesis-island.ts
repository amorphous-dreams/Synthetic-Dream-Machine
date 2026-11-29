/**
 * build-genesis-island — node I/O runner for genesis artifact construction.
 *
 * Layer A (this file): read blobs from disk, assemble GenesisInputs.
 * Layer B (mesh):      buildGenesisDoc(inputs) — platform-neutral Automerge construction.
 * Layer C (this file): write artifact bytes to disk.
 *
 * TWO BAKES, BY INTENT. Genesis carries CODE (the engine, the memetic-wikitext grammar, the boot shadows, the stock themes and
 * the floor's plugins offering) beside the FOUNDING FLOOR (one history-free snapshot per public house-canon bag, under one
 * manifest the seed names: the static floor every wiki's recipe composes read-only through `@oracle`, the fallback an offline
 * founding stands on and the vessel pin's starting point). The two move on different clocks:
 *
 *   · THE DEVELOP BAKE (`build:genesis`, the default, and every staged bake `lares vessel bake` runs) re-cuts the code and
 *     CARRIES the floor: `carryGenesisFloor` reads the snapshots the checkout's tracked `genesis/` names, byte for byte, and
 *     re-stamps only the manifest's code fields (`engine`, `plugins`). A canon edit on develop moves no genesis byte.
 *   · THE RELEASE BAKE (`build:genesis-release`, a `main` release's cut) re-cuts the floor from canon as well: `cutGenesisFloor`
 *     reads the checkout's tracked carriers (`bags/lares` and `bags/lararium` always; every other holding but the public board
 *     `crossroads`, and only where the bag's own `meta.mem` declares `cap-tier = "public"`).
 *
 * The LIVE house-canon documents stay outside both: they rest in the Kahu realm, a founding mints them, and no seed row or
 * catalog row names one. (lar:///ha.ka.ba/lararium/node/genesis-island#/the-floor-rides-releases)
 *
 * Determinism invariant:
 *   The KUPONO law (`genesis-actor-seed`): actorSeed folds ONLY what every Lararium shares and boots
 *   alike — the engine core, the plugin blobs this bake packs (read through the one shared
 *   `genesisPackedPluginFiles`) and the attestation it reads — each labelled by its path WITHIN the repo.
 *   Nothing per-operator or per-place folds: no bags/ working copy, no draft, no file on one machine
 *   alone. Two builds of one commit, from any checkout location, produce identical seed/CAS bytes.
 *
 * Run via:  pnpm --filter @lararium/node build:genesis            (the develop bake: code re-cut, floor carried)
 *           pnpm --filter @lararium/node build:genesis-release    (the release bake: code and floor re-cut)
 * Or via:   tsx scripts/build-genesis-island.ts [--release] [--genesis <dir>]
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "fs";
import { join, basename, resolve }                                          from "path";

import { repoRoot } from "@lararium/mesh/node";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { LARES_MEMETIC_WIKITEXT_PLUGIN_URI, LARES_LARARIUM_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import {
  isStockTw5PluginTitle,
  buildGenesisDoc,
  computeEngineCid,
  verifyGenesisArtifact,
  verifyPluginAttestation,
  type GenesisInputs,
  type GenesisPluginEntry,
  type GenesisBlobKind,
  type PluginBuildAttestation,
} from "@lararium/mesh/genesis-doc";
import { genesisFloorOffering } from "@lararium/mesh/floor-offering";

import { TW5_VERSION, TW5_CORE_SCRIPT_FILENAME, TW5_CORE_DIR } from "@lararium/tw5";
import { tw5PluginsRoot } from "@lararium/tw5/tw5-memes-root";
import { writeCasEntriesFs } from "../src/node-cas.js";
import { genesisSeedFileBytes } from "../src/genesis-artifact.js";
import { deriveGenesisActorSeed, genesisPackedPluginFiles } from "../src/genesis-actor-seed.js";
import { carryGenesisFloor, cutGenesisFloor } from "../src/genesis-floor.js";

// ---------------------------------------------------------------------------
// Path constants
// ---------------------------------------------------------------------------

// One root law: the repo IS the vessel — repoRoot from mesh, never path arithmetic.
const REPO_ROOT               = repoRoot;
const DEFAULT_GENESIS_DIR     = join(REPO_ROOT, "genesis");
const LARARIUM_TW5_DIST_PLUGIN = join(REPO_ROOT, "packages", "lararium-tw5", "dist-plugin");
const LARES_TW5_PLUGIN_ATTESTATION = join(LARARIUM_TW5_DIST_PLUGIN, "lares-memetic-wikitext.attestation.json");
// The house skin's own attestation: the bake reads, checks and folds each skin's beside the grammar's.
const LARES_LARARIUM_PLUGIN_ATTESTATION = join(LARARIUM_TW5_DIST_PLUGIN, "lares-lararium.attestation.json");
const SKIN_ATTESTATIONS = [LARES_TW5_PLUGIN_ATTESTATION, LARES_LARARIUM_PLUGIN_ATTESTATION] as const;

// ---------------------------------------------------------------------------
// Layer A helpers — filesystem only
// ---------------------------------------------------------------------------

function resolveGenesisDir(): string {
  const args  = process.argv.slice(2);
  const index = args.indexOf("--genesis");
  const flagged = index !== -1 ? args[index + 1] : undefined;
  return resolve(flagged ?? process.env["LAR_GENESIS"] ?? DEFAULT_GENESIS_DIR);
}

/** The release bake re-cuts the floor from canon; every other bake carries the floor the tracked genesis names. */
function releaseBake(): boolean {
  return process.argv.slice(2).includes("--release");
}

function readPluginAttestations(): Map<string, PluginBuildAttestation> {
  const out = new Map<string, PluginBuildAttestation>();
  for (const path of SKIN_ATTESTATIONS) {
    if (!existsSync(path)) continue;
    const att = JSON.parse(readFileSync(path, "utf8")) as PluginBuildAttestation;
    if (att.format !== "lararium-tw5-plugin-build") {
      throw new Error(`[genesis] the plugin attestation ${basename(path)} names the format ${JSON.stringify(att.format)}: it lacks the plugin build shape ("lararium-tw5-plugin-build")`);
    }
    out.set(att.canonicalTitle, att);
  }
  return out;
}

/**
 * Collect the vendored blobs from tw5PluginsRoot, EACH DECLARING WHAT IT IS.
 *
 * THE GLOB WAS THE BLUR. Reading every `.json` in one directory as "a plugin" swept three unrelated things
 * into one composition: the required GRAMMAR, the required BASE seed (`lararium-boot-shadows` — an ARRAY of
 * API/shadow tiddlers riding beside the lares + lararium bags, carrying no plugin envelope at all), and an
 * operator's own optional PLUGINS. A file with no envelope fell back to a filename-derived id and
 * `version: "unknown"` — the tell that it was never a plugin — and still rode the plugins region, so base
 * seed overturned an operator's plugin epoch.
 *
 * So the class reads from the DECLARATION, never the path: a plugin declares a plugin envelope (an object
 * with a `title`); anything else is base seed. The grammar is then recognised by its own canonical URI, and a stock TW5
 * plugin (`build-tw5-themes.ts`) by its title's TW5-reserved namespace (`isStockTw5PluginTitle`).
 */
async function collectPlugins(attestations: Map<string, PluginBuildAttestation>): Promise<GenesisPluginEntry[]> {
  const entries: GenesisPluginEntry[] = [];
  if (!existsSync(tw5PluginsRoot)) return entries;

  for (const path of genesisPackedPluginFiles(tw5PluginsRoot)) {
    const file = basename(path);
    const blob = new Uint8Array(readFileSync(path));
    const sha  = sha256HexBytesSync(blob);
    let id      = basename(file, ".json");
    let version = "unknown";
    let author: string | undefined;
    let source: string | undefined;
    // No declared plugin envelope until one is READ — a bare tiddler array is base seed, not a plugin.
    let kind: GenesisBlobKind = "base";
    try {
      const parsed = JSON.parse(new TextDecoder().decode(blob)) as unknown;
      const meta = (Array.isArray(parsed) ? {} : parsed) as Record<string, unknown>;
      if (typeof meta["title"]   === "string") { id = meta["title"]; kind = "plugin"; }
      if (typeof meta["version"] === "string") version = meta["version"];
      if (typeof meta["author"]  === "string") author  = meta["author"];
      if (typeof meta["source"]  === "string") source  = meta["source"];
    } catch { /* unparseable — it declares nothing, so it stands as base seed */ }
    if (id === LARES_MEMETIC_WIKITEXT_PLUGIN_URI) kind = "grammar";
    // The house skin declares itself by its own URI as the grammar does: required, and its own ratchet.
    if (id === LARES_LARARIUM_PLUGIN_URI) kind = "lararium";
    // A stock TW5 plugin (the vanilla and snowwhite themes, packed from the core's own revision) declares itself by its title's
    // TW5-reserved namespace: it ships in the boot set and folds into no epoch region.
    if (kind === "plugin" && isStockTw5PluginTitle(id)) kind = "stock";

    const att = attestations.get(id);
    if (att && att.pluginJsonSha256 !== sha) {
      throw new Error(
        `[genesis] plugin attestation sha mismatch for ${id}: ` +
        `attestation=${att.pluginJsonSha256} blob=${sha}`,
      );
    }
    if (att) {
      // THE SHA BINDS BYTES AND BINDS PROVENANCE NOT AT ALL — anyone who can write the attestation can
      // write digests matching whatever they shipped. The SIGNATURE names who stood behind the build, the
      // one thing a reader could not have recomputed alone, so the build reads it and SAYS what it found.
      // It reports and never refuses: whether an unsigned or foreign-signed build may seed a hearth stays
      // the operator's policy, and a rule baked into a bake would decide every operator's trust from here.
      // The read verifies through the house's one Ed25519 door; no caller hands it a verifier.
      const provenance = await verifyPluginAttestation(att);
      const stood = provenance === "unsigned" ? "UNSIGNED (no builder stood behind it)"
                  : provenance === "forged"   ? "FORGED (a builder signature that does not verify)"
                  : `signed by ${provenance.signer.slice(0, 16)}…`;
      console.log(`[genesis] plugin attestation  ${id}  modules=${att.moduleCount}  manifest=${att.moduleManifestSha256.slice(0, 12)}…  provenance: ${stood}`);
    }
    console.log(`[genesis] vendored ${kind.padEnd(7)} ${id}  v${version}  sha=${sha.slice(0, 12)}…`);

    entries.push({
      id, version, sha256: sha, mimeType: "application/json", blob, license: "MIT", kind,
      ...(author      && { author }),
      ...(source      && { source }),
      ...(att         && { attestation: att }),
    });
  }
  return entries;
}

/** Remove every content-addressed member of `casDir` outside `named` (a 64-hex file name alone; nothing else is touched). */
function pruneGenesisCas(casDir: string, named: readonly string[]): string[] {
  if (!existsSync(casDir)) return [];
  const keep = new Set(named);
  const gone: string[] = [];
  for (const name of readdirSync(casDir).sort()) {
    if (!/^[0-9a-f]{64}$/.test(name) || keep.has(name)) continue;
    rmSync(join(casDir, name), { force: true });
    gone.push(name);
  }
  return gone;
}

// ---------------------------------------------------------------------------
// Main — assemble inputs, call mesh builder, write outputs
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log("[genesis] build-genesis-island starting");
  const genesisDir  = resolveGenesisDir();
  const coreJsPath  = join(TW5_CORE_DIR, TW5_CORE_SCRIPT_FILENAME);

  if (!existsSync(coreJsPath)) {
    throw new Error(
      `[genesis] TW5 core not found: ${coreJsPath}\n  → the engine epoch moves by an ACT: run pnpm --filter @lararium/tw5 build:tw5-vendor, then bake again`,
    );
  }

  // The actor seed folds this attestation BY NAME (deriveGenesisActorSeed's own law reads an absent
  // path as "folds nothing" — correct for a seed derivation that must never throw on a partial tree,
  // but wrong for a BAKE: a bake that proceeds anyway mints a different, unattested seed and calls it
  // the same act. Refuse here, before the fold, rather than mint silently.
  for (const path of SKIN_ATTESTATIONS) {
    if (!existsSync(path)) {
      throw new Error(
        `[genesis] plugin build attestation missing: ${path}\n` +
        `  → the actor seed folds it; baking without it would silently mint an unattested seed\n` +
        `  → run: pnpm --filter @lararium/tw5 build:plugin`,
      );
    }
  }

  // Layer A: read files + derive actor seed.
  console.log("[genesis] deriving actor seed from content hash …");
  const actorSeed        = deriveGenesisActorSeed({
    root:             REPO_ROOT,
    corePath:         coreJsPath,
    pluginsRoot:      tw5PluginsRoot,
    attestationPaths: [...SKIN_ATTESTATIONS],
  });
  console.log(`[genesis] actorSeed = ${actorSeed.slice(0, 16)}…`);

  const coreBlob         = new Uint8Array(readFileSync(coreJsPath));
  const coreSha256       = sha256HexBytesSync(coreBlob);
  console.log(`[genesis] TW5 core  v${TW5_VERSION}  sha=${coreSha256.slice(0, 12)}…`);
  // ── THIS SHA IS THE HEARTH'S TRUE NAME, AND IT SAYS SO WHERE THE HAND LANDS ──────────────────
  // `computeEngineCid` folds exactly these bytes, and the result rides INSIDE the signed preimage of
  // every device-delegation edge. NOTHING RE-BINDS THEM. `hearthTrueName` resolves to the engine
  // content-CID alone (`genesis-artifact`) — TW5 core and version, deliberately not the plugins, so a
  // plugin change never perturbs it and an engine change always does. A vessel's edge reads "Operator O
  // delegates to Device D AT PLACE P"; move the engine and every signed edge names a P this place no
  // longer answers to. The edges stay valid signatures over a name that stopped being true, the Binding
  // Gate refuses them, and no path in this codebase re-signs them. A fleet returns by RE-ADMISSION.
  //
  // WHAT DOES NOT MOVE, and the distinction is the whole of it: the true-name is the hearth's PUBLIC
  // face. The private face is a secret root minted per-founding, never derived from this content. An
  // engine change does not touch a single key — it changes which place the keys were sworn to.
  //
  // The danger is that the ACT looks like hygiene. `git submodule update --remote` moves this pointer
  // with the same three-second gesture that harmlessly fast-forwards every other submodule in the tree,
  // and nothing else here distinguishes the one whose movement evicts a fleet. Saying it at the moment
  // the bytes get hashed costs one line; discovering it from a fleet of refusals costs a re-founding.
  console.log(`[genesis]   ↳ the ENGINE CID below becomes hearthTrueName — moving the TW5 submodule after`);
  console.log(`[genesis]     a founding strands EVERY device-delegation edge; nothing re-binds them, and a`);
  console.log(`[genesis]     fleet returns only by re-admission. An epoch act, never an upgrade.`);

  const attestations     = readPluginAttestations();
  const plugins          = await collectPlugins(attestations);

  for (const required of [LARES_MEMETIC_WIKITEXT_PLUGIN_URI, LARES_LARARIUM_PLUGIN_URI]) {
    if (!plugins.some(p => p.id === required)) {
      throw new Error(
        `[genesis] packed Lares TW5 skin ${required} missing from ${tw5PluginsRoot}\n` +
        `  → run: pnpm --filter @lararium/tw5 build:plugin`,
      );
    }
  }

  // Layer B: build genesis doc — pure mesh, no fs.
  // Region folds are pure over the exact inputs buildGenesisDoc consumes, so the floor can name them without a provisional second bake.
  // THE FLOOR'S PLUGINS OFFERING: every blob the mount loads beside the core, signed by the hand the actor seed derives
  // (`genesisOfferorSeed`), so one tree bakes one offering. Provenance names what is immutable without re-minting genesis at
  // each checkout commit: a stock theme rides the core's own revision (the core blob's sha256); a house-built blob names the
  // content address of the tree it packs from (its attestation's manifest digest, else its own bytes); its path is where its
  // bytes rest in this tree's genesis CAS.
  const offering = await genesisFloorOffering({
    actorSeed, plugins,
    provenanceOf: (p) => ({
      source:  p.source ?? "lar:///ha.ka.ba/lararium/genesis",
      commit:  p.kind === "stock" ? coreSha256 : (p.attestation?.sourceManifestSha256 ?? p.attestation?.moduleManifestSha256 ?? p.sha256),
      path:    `genesis/cas/${p.sha256}`,
      licence: p.license ?? "MIT",
      ...(p.author ? { author: p.author } : {}),
    }),
  });
  // THE FLOOR RIDES RELEASES: a release bake cuts it from canon; a develop bake carries the snapshots the checkout's tracked
  // genesis names (read before any write, so a bake into that same dir reads the floor it replaces) and re-stamps the code fields.
  const release = releaseBake();
  const floorArgs = { engine: computeEngineCid(coreSha256), plugins: offering.cid };
  const cut = release
    ? cutGenesisFloor({ repoRoot: REPO_ROOT, ...floorArgs })
    : carryGenesisFloor({ genesisDir: DEFAULT_GENESIS_DIR, ...floorArgs });
  console.log(release
    ? "[genesis] RELEASE BAKE: the floor re-cuts from the checkout's canon carriers"
    : `[genesis] develop bake: the floor carries forward from ${DEFAULT_GENESIS_DIR} (snapshots byte for byte; a release bake re-cuts them)`);
  const floor = { ...cut, offering: { bytes: offering.bytes, cid: offering.cid } };
  console.log(`[genesis] floor plugins offering = ${offering.cid}  (${offering.offering.blobs.length} blob(s), offeror ${offering.offering.offeror.slice(0, 16)}…)`);
  const inputs: GenesisInputs = {
    floor,
    actorSeed,
    coreBlob,
    coreVersion: TW5_VERSION,
    coreSha256,
    plugins,
  };
  const artifact = buildGenesisDoc(inputs);
  console.log(`[genesis] engineCid (true-name) = ${artifact.engineCid}`);
  console.log(`[genesis] grammarCid            = ${artifact.grammarCid}   (required grammar — kāhuli's fast ratchet)`);
  // L5 / Streams retirement — genesis bakes `pluginsCid` over the BOOT SET ALONE now (no optional
  // plugin ever rides the immutable seed again); an operator's own collection travels as a signed
  // offering announced on the Crossroads board and selected per wiki recipe (R3), never baked here.
  console.log(`[genesis] pluginsCid            = ${artifact.pluginsCid}   (boot-set-only fold; operator offerings travel via nexus publish, never baked in)`);

  // Verify integrity before writing (recomputes + matches all three region CIDs).
  const counts = verifyGenesisArtifact(artifact);

  // Layer C: write the production bundle. The deterministic Automerge bytes remain
  // an in-memory verification witness; production carries plain seed data plus the
  // seed-derived CAS plane.
  mkdirSync(genesisDir, { recursive: true });

  // The PLAIN-DATA oracle seed — THE boot artifact. The boot materializes the
  // oracle CRDT fresh from this JSON under the deterministic doc id. These bytes
  // ARE the published seed: its CID (genesisSeedCid) names the bulb a herm serves
  // and the seed a lararium's Pronaos names.
  writeFileSync(join(genesisDir, "seed.json"), genesisSeedFileBytes(artifact.seed));
  const casDir   = join(genesisDir, "cas");
  const casWrote = writeCasEntriesFs(artifact.casEntries, casDir);
  // THE BAKE OWNS genesis/ WHOLE (genesis follows the tree, no hand between): every CAS member the new seed stops naming leaves
  // with the bake, so the floor door's commit-build carries the superseded blob's removal beside the new one, and the retired
  // declaration (`unbaked.json`, the "next labelled re-bake" a hand owed) leaves too.
  const pruned = pruneGenesisCas(casDir, [...artifact.casEntries.map((e) => e.cid), ...Object.values(artifact.seed.blobs).map((b) => b.sha256)]);
  if (pruned.length > 0) console.log(`[genesis] ✓ genesis/cas  ${pruned.length} superseded blob(s) pruned: ${pruned.map((c) => c.slice(0, 12)).join(", ")}`);
  const unbaked = join(genesisDir, "unbaked.json");
  if (existsSync(unbaked)) { rmSync(unbaked); console.log("[genesis] ✓ genesis/unbaked.json retired: the floor door bakes genesis as a build write"); }

  console.log(`[genesis] ✓ floor (${release ? "cut" : "carried"})  ${floor.manifestCid}  ${Object.keys(floor.snapshots).sort().map((slug) => `${slug}=${floor.snapshots[slug]!.cid} (${floor.rows[slug]} rows)`).join("  ")}`);
  console.log(`[genesis] ✓ genesis/cas  ${artifact.casEntries.length} blob file(s) by CID (${casWrote} newly written)`);
  console.log(`[genesis] ✓ seed.json  PLAIN-DATA oracle seed (the boot artifact)  tiddlers=${Object.keys(artifact.seed.tiddlers).length}  blobs=${Object.keys(artifact.seed.blobs).length}`);
  console.log(`[genesis] ✓ blobs(meta)=${counts.blobCount}  tiddlers=${counts.tiddlerCount}`);
  console.log(`[genesis] ✓ sha256=${artifact.sha256}  cid=${artifact.cid}`);
  console.log(`[genesis] ✓ engineCid=${artifact.engineCid}  grammarCid=${artifact.grammarCid}  pluginsCid=${artifact.pluginsCid}`);
  console.log(`[genesis] wrote ${join(genesisDir, "seed.json")} + genesis/cas/<cid>`);
  console.log("[genesis] S5 gate A satisfied — blob metadata + three region witness tiddlers injected; bytes shipped to CAS.");
}

main().catch((err: unknown) => {
  console.error("[genesis] FATAL:", err);
  process.exit(1);
});
