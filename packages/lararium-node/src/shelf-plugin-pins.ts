/**
 * THE SHELF PLUGINS THE BAKE CARRIES, SOURCED FROM THE LIBRARY REALM'S GIT. `scripts/shelf-plugin-pins.json` names each plugin
 * by `{id, repo, commit, path, sha256}`: the library realm's repository, a commit its main already carries at the remote, the
 * shelf body's path in that commit's tree, and the body's sha256 (with its version word and licence as the shelf index states
 * them). The bake reads each blob from its own bare cache of that repository (`realms/forge/pins/<custody>/<content>.git`), fetching once where the mirror lacks the commit, and checks the bytes against the sha256. A
 * miss at any step refuses the bake by the plugin's id: no seed bakes without a pinned body. The baked bytes rest in
 * `genesis/cas`, so a seat that only reads genesis (CI, a browser) needs no library, and a later bake reads a body the
 * committed `genesis/cas` already holds from there, asking the mirror only for a pin that moved. Each enters the seed as a `recipe-plugin`
 * blob, the class the forge plugin rides: outside the fixed boot set, mounted where the selection names its id (every wiki names the shelf six: `unnamedFloorPlugins`).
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
  /** An SPDX expression, never prose. */
  readonly license?: string;
  /** Where the license word comes from, when the plugin's own repository states none. */
  readonly licenseNote?: string;
}

/** The tracked pin file, beside the bake script that reads it. */
export const SHELF_PLUGIN_PINS = fileURLToPath(new URL("../scripts/shelf-plugin-pins.json", import.meta.url));

export function readShelfPluginPins(path: string = SHELF_PLUGIN_PINS): ShelfPluginPin[] {
  return JSON.parse(readFileSync(path, "utf8")) as ShelfPluginPin[];
}

/**
 * The bake's cache of `repo` under the realms home: `forge/pins/<custody>/<content>.git`, custody leading as every house name does. "Shelves" names the library's bodies alone, and this cache holds a repository the bake reads pinned bodies from. It rests outside `forge/repos/`, since
 * the forge walks every `*.git` there for branches to hear.
 */
export function shelfMirrorOf(realms: string, repo: string): string {
  return join(realms, "forge", "pins", `${repo}.git`);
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

/**
 * One `recipe-plugin` entry per pin. A body the committed `genesis/cas` (`cas`) already holds under the pinned sha256, hashing
 * to it, serves with no mirror and no house root: a hand bake on a plain bench reads the tree alone. Only a pin whose body the
 * tree lacks (a pin that moved) asks the library realm's git under `realms()`. Where neither gives the body the bake refuses
 * by the plugin's id.
 */
export function collectShelfPlugins(pins: readonly ShelfPluginPin[], realms: () => string, cas?: string): GenesisPluginEntry[] {
  return pins.map((pin) => {
    const held = cas ? join(cas, pin.sha256) : null;
    let blob: Uint8Array | null = held && existsSync(held) ? new Uint8Array(readFileSync(held)) : null;
    if (blob && sha256HexBytesSync(blob) !== pin.sha256) blob = null;
    if (!blob) {
      let home: string;
      try { home = realms(); }
      catch (error) { throw new Error(`[genesis] shelf-plugin-unreachable: ${pin.id} pins ${pin.sha256}, genesis/cas holds no such body, and no house root names a mirror: ${String(error)}`); }
      blob = readShelfBody(pin, home);
    }
    return {
      id: pin.id, ...(pin.version && { version: pin.version }), sha256: pin.sha256, mimeType: "application/json", blob,
      kind: "recipe-plugin" as const, ...(pin.license && { license: pin.license }),
    };
  });
}
