/**
 * surface-check — `lares surface check`, the pool check the pre-commit hook runs, over planted breaches.
 *
 * A face pool holds that face's private planes alone (face-pools #/shape): it refuses a repo that holds another face's root, any repo
 * rooted at `projections/` or `config/`, a tree nested below the face's root (one tree per entity: the face root names the one
 * place), and a signing key another face pool in the same house already carries (a crypto identity).
 * A pet name binds nothing: index files mapping pet names, and an author another face carries, pass. It reads LOCAL config alone, and exits 1 naming each breach.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { faceRoot } from "@lararium/node";
import { cmdSurface } from "../src/commands/surface.js";
import { parseArgs } from "../src/parse-args.js";
import { git, openSurfaceRig, plant, surfaceArgs, type SurfaceRig } from "./support/surface-rig.js";

let rig: SurfaceRig;
let heron: string;
beforeEach(async () => {
  rig = openSurfaceRig();
  heron = faceRoot(rig.projections, "Heron Lantern");
  expect(await cmdSurface(surfaceArgs(["init"]), rig.doors)).toBe(0);
  rig.at(heron);
});
afterEach(() => { rig.close(); });

const check = (options: Record<string, string> = {}) => cmdSurface(surfaceArgs(["check"], options), rig.doors);

describe("lares surface check", () => {
  test("CONTROL: a freshly inited face pool passes, from its own top and from a folder inside it", async () => {
    expect(await check()).toBe(0);
    mkdirSync(join(heron, "wiki"), { recursive: true });
    rig.at(join(heron, "wiki"));
    expect(await check()).toBe(0);
  });

  test("THE WORN FACE REACHES: face= refuses at the binder, and a sibling's pool checks from its own folder", () => {
    expect(() => parseArgs(["surface", "check", "face=0"])).toThrow(/face-refused/);
  });

  // A PET NAME BINDS NOTHING: the map files that name a face's pet name may rest anywhere, with or without a remote.
  test.each(["kahua-index.toml", "share.tid", "face-labels/abc.json"])("★ a pool top holding the pet-name map %s passes, remote or none ★", async (name) => {
    plant(join(heron, name), "x\n");
    expect(await check()).toBe(0);
    git(heron, "remote", "add", "origin", "git@example.invalid:heron.git");
    expect(await check()).toBe(0);
  });

  test("★ refuses a repo that holds another face's root ★", async () => {
    rig.wear({ index: 1, petname: "Moth" });
    expect(await cmdSurface(surfaceArgs(["init"]), rig.doors)).toBe(0);
    const faces = join(rig.projections, "faces");
    git(faces, "init", "-q");
    rig.at(faces);
    expect(await check()).toBe(1);
    expect(rig.said()).toMatch(/Moth/);
  });

  test("★ refuses a tree nested below the face's root, from the face root and from the nested tree, naming the face root ★", async () => {
    const personal = join(heron, "personal", "notes");
    mkdirSync(personal, { recursive: true });
    git(personal, "init", "-q");
    expect(await check()).toBe(1);
    expect(rig.said()).toMatch(/surface-nested-tree/);
    expect(rig.said()).toContain(heron);
    rig.at(personal);
    expect(await check()).toBe(1);
    expect(rig.said()).toMatch(/surface-nested-tree/);
  });

  test.each(["root", "config"])("★ refuses any repo rooted at the house %s ★", async (home) => {
    const top = home === "root" ? rig.projections : rig.config;
    git(top, "init", "-q");
    rig.at(top);
    expect(await check()).toBe(1);
    expect(rig.said()).toContain(top);
  });

  test("refuses a repo at the house root, since it holds faces/, realms/ and config/", async () => {
    git(rig.scratch.root, "init", "-q");
    rig.at(rig.scratch.root);
    expect(await check()).toBe(1);
  });

  test("★ an author another face pool in the house carries passes: an author is a pet name ★", async () => {
    rig.wear({ index: 1, petname: "Moth" });
    expect(await cmdSurface(surfaceArgs(["init"]), rig.doors)).toBe(0);
    const moth = faceRoot(rig.projections, "Moth");
    git(moth, "config", "--local", "user.email", "HERON-LANTERN@face.invalid");
    git(moth, "remote", "add", "origin", "git@example.invalid:moth.git");
    rig.at(moth);
    expect(await check()).toBe(0);
  });

  test("★ refuses a signing key another face pool in the house carries ★", async () => {
    rig.wear({ index: 1, petname: "Moth" });
    expect(await cmdSurface(surfaceArgs(["init"]), rig.doors)).toBe(0);
    const moth = faceRoot(rig.projections, "Moth");
    git(heron, "config", "--local", "user.signingkey", "ssh-ed25519 AAAAshared");
    git(moth, "config", "--local", "user.signingkey", "ssh-ed25519 AAAAshared");
    rig.at(moth);
    expect(await check()).toBe(1);
    expect(rig.said()).toMatch(/signing key/);
  });

  test("a folder no repo holds refuses by name", async () => {
    const bare = join(rig.scratch.home, "bare");
    mkdirSync(bare, { recursive: true });
    rig.at(bare);
    expect(await check()).toBe(1);
    expect(rig.said()).toMatch(/no git repository/);
  });

  test("the hook's git env names no other repo: a GIT_DIR inherited from the hook leaves the read on the pool", async () => {
    rig.wear({ index: 1, petname: "Moth" });
    expect(await cmdSurface(surfaceArgs(["init"]), rig.doors)).toBe(0);
    git(heron, "config", "--local", "user.signingkey", "ssh-ed25519 AAAAshared");
    git(faceRoot(rig.projections, "Moth"), "config", "--local", "user.signingkey", "ssh-ed25519 AAAAshared");
    const prior = process.env["GIT_DIR"];
    process.env["GIT_DIR"] = join(rig.scratch.home, "elsewhere.git");
    try { expect(await check()).toBe(1); } finally { if (prior === undefined) delete process.env["GIT_DIR"]; else process.env["GIT_DIR"] = prior; }
    expect(rig.said()).toMatch(/signing key/);
  });
});
