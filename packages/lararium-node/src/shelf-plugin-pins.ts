/**
 * THE SHELF PLUGINS THE BAKE CARRIES, SOURCED FROM THE LIBRARY REALM'S GIT. `scripts/shelf-plugin-pins.json` names each plugin
 * by `{id, repo, commit, path, sha256}`: the library realm's repository, a commit its main already carries at the remote, the
 * shelf body's path in that commit's tree, and the body's sha256 (with its version word and licence as the shelf index states
 * them). The bake reads each blob from the forge's mirror of that repository (`realms/forge/repos/<owner>-<repo>.git`, the road
 * the core's fork mirror rides), fetching once where the mirror lacks the commit, and checks the bytes against the sha256. A
 * miss at any step refuses the bake by the plugin's id: no seed bakes without a pinned body. The baked bytes rest in
 * `genesis/cas`, so a seat that only reads genesis (CI, a browser) needs no library. Each enters the seed as a `recipe-plugin`
 * blob, the class the forge plugin rides: outside the fixed boot set, mounted only where a wiki's `floor-plugins` names its id.
 * The pins sit outside the plugin root `deriveGenesisActorSeed` folds, so a pinned plugin moves no genesis identity.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { GenesisPluginEntry } from "@lararium/mesh/genesis-doc";

export interface ShelfPluginPin {
  readonly id:       string;
  /** The library realm's repository, `<owner>/<name>`. */
  readonly repo:     string;
  /** A commit that repository's main carries at its remote. */
  readonly commit:   string;
  /** The body's path in that commit's tree. */
  readonly path:     string;
  readonly sha256:   string;
  readonly version?: string;
  readonly license?: string;
}

/** The tracked pin file, beside the bake script that reads it. */
export const SHELF_PLUGIN_PINS = fileURLToPath(new URL("../scripts/shelf-plugin-pins.json", import.meta.url));

export function readShelfPluginPins(path: string = SHELF_PLUGIN_PINS): ShelfPluginPin[] {
  return JSON.parse(readFileSync(path, "utf8")) as ShelfPluginPin[];
}

/** The forge's mirror of `repo` under the realms home: `forge/repos/<owner>-<name>.git`. */
export function shelfMirrorOf(realms: string, repo: string): string {
  return join(realms, "forge", "repos", `${repo.replace("/", "-")}.git`);
}

const git = (mirror: string, args: readonly string[]): Buffer =>
  execFileSync("git", ["--git-dir", mirror, ...args], { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });

/**
 * The pinned body's bytes from the mirror, read by `<commit>:<path>`. Where the mirror lacks the commit it fetches the
 * repository's heads once (a mirror that stands absent forms bare first); a fetch that fails leaves the read to refuse.
 */
export function readShelfBody(pin: ShelfPluginPin, realms: string): Uint8Array {
  const mirror = shelfMirrorOf(realms, pin.repo);
  const holds = (): boolean => { try { git(mirror, ["cat-file", "-e", `${pin.commit}^{commit}`]); return true; } catch { return false; } };
  let fetched = "";
  if (!holds()) {
    try {
      if (!existsSync(mirror)) execFileSync("git", ["init", "-q", "--bare", mirror], { stdio: "ignore" });
      git(mirror, ["fetch", "-q", `git@github.com:${pin.repo}.git`, "+refs/heads/*:refs/heads/*"]);
    } catch (error) { fetched = `; the fetch failed: ${String((error as { stderr?: Buffer }).stderr ?? error).trim().split("\n").pop()}`; }
    if (!holds()) throw new Error(`[genesis] shelf-plugin-commit-absent: ${pin.id} pins ${pin.repo}@${pin.commit} and the mirror ${mirror} holds no such commit${fetched}`);
  }
  let blob: Uint8Array;
  try { blob = new Uint8Array(git(mirror, ["cat-file", "blob", `${pin.commit}:${pin.path}`])); }
  catch { throw new Error(`[genesis] shelf-plugin-absent: ${pin.id} pins ${pin.path} and ${pin.repo}@${pin.commit} holds no body there`); }
  const have = sha256HexBytesSync(blob);
  if (have !== pin.sha256) throw new Error(`[genesis] shelf-plugin-differs: ${pin.id} pins ${pin.sha256} and ${pin.repo}@${pin.commit}:${pin.path} hashes to ${have}`);
  return blob;
}

/** One `recipe-plugin` entry per pin, its body read from the library realm's git under `realms`. Any miss throws by the plugin's id. */
export function collectShelfPlugins(pins: readonly ShelfPluginPin[], realms: string): GenesisPluginEntry[] {
  return pins.map((pin) => ({
    id: pin.id, ...(pin.version && { version: pin.version }), sha256: pin.sha256, mimeType: "application/json", blob: readShelfBody(pin, realms),
    kind: "recipe-plugin" as const, ...(pin.license && { license: pin.license }),
  }));
}
