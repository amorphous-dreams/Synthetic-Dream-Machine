/**
 * found-hearth-door — `lares found hearth=true`, THE STABLE FOUNDING ACT at the CLI door (one act under one route).
 *
 *   D1 · on a staged root the act answers the hearth's Nexus AID, its one seat's fingerprint and posture PRIVATE, and
 *        its JSON carries the card's code (the read-back stood in); persona zero stands as a held root.
 *   D2 · with no label for persona zero the act refuses by name before any byte lands.
 *   D3 · off a staged root, a JSON run refuses the card (a live card prints on the terminal alone) and seats no
 *        charter and founds no face.
 *   D4 · `persona new 0` on a place with no seed charter refuses, naming the act — CONTROL: after the act it answers.
 *   D5 · `restore=<bundle>` takes no name=, opens the bundle under its own route in this process, and refuses by
 *        name before the founding's charter or root moves: a file that reads as no bundle, a route that opens no
 *        slot, and a body that opens and reads as no face (the restore's own `bundle-inconsistent`).
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// The suite stands as the person at the terminal: a hearth founded over a place whose custody already stands reads no route,
// so its root split (every founding splits each face's root) asks the person's ward (seat-harness#/the-ward).
seatSuiteWard();
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cpSync, existsSync, writeFileSync } from "node:fs";
import { closeScratch, openScratch, type Scratch } from "../../lararium-node/tests/support/scratch-fixture.js";
import { join } from "node:path";
import { cmdPersona } from "../src/commands/persona.js";
import { cmdFound, setFoundingBundleRoute } from "../src/commands/found.js";
import type { ParsedArgs } from "../src/parse-args.js";
import { larSealHome } from "../src/env.js";
import { listPersonaRoots, readNexusDoc, seatReadBackStandIn } from "@lararium/node";
import { NEXUS_AID_PATTERN } from "@lararium/mesh/wax-stamp";
import { bindBundleRoutes, encodeFaceBundle, mintBundleKey, sealFaceBundleBody } from "@lararium/mesh/face-bundle";
import { nexusAidOf } from "@lararium/mesh/nexus-seal-seed";
import { nativeKdf } from "@lararium/mesh/node";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
vi.mock("../src/sealed-act-door.js", () => import("./support/node-holder-door.js"));

const found = (options: Record<string, string>, flags: Record<string, boolean> = {}): ParsedArgs =>
  ({ command: "found", positional: [], options, flags: { json: true, ...flags } });
const lastJson = (lines: string[]): Record<string, any> =>
  JSON.parse(lines.filter((l) => l.trim().startsWith("{")).at(-1) ?? "{}");

describe("lares found hearth=true", () => {
  let house: Scratch;
  let root: string;
  let wire: string[];
  beforeEach(() => {
    seatReadBackStandIn(true); // Explicit harness authority for the positive founding/read-back controls.
    house = openScratch();
    root = house.root;
    cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), join(root, "genesis"), { recursive: true });
    wire = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => { wire.push(String(chunk)); return true; });
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    seatReadBackStandIn(false);
    vi.restoreAllMocks();
    closeScratch(house);
  });

  test("D1 — on a staged root it answers the AID, one seat, PRIVATE, and the stood-in card's code; persona zero stands", async () => {
    writeFileSync(join(root, ".lar-test-scratch"), "");
    expect(await cmdFound(found({ name: "keeper" }, { hearth: true }))).toBe(0);
    const data = lastJson(wire)["data"];
    expect(data.nexusAid).toMatch(NEXUS_AID_PATTERN);
    expect(data.nexusAid).toBe(nexusAidOf(readNexusDoc(larSealHome())));
    expect(data.posture).toBe("private");
    expect(data.seatFingerprint).toMatch(/^[0-9a-f]{4}(-[0-9a-f]{4}){4}$/);
    expect(data.cards).toHaveLength(1);
    expect(data.cards[0].code).toMatch(/^[0-9a-f-]+$/);
    expect(data.cards[0].digest).toBe(data.nextDigest);
    expect(await listPersonaRoots()).toEqual([0]);
  });

  test("D2 — no label for persona zero refuses by name before any byte lands", async () => {
    writeFileSync(join(root, ".lar-test-scratch"), "");
    expect(await cmdFound(found({}, { hearth: true }))).not.toBe(0);
    expect(existsSync(join(root, "hearth", "vessel", "social-bootstrap.json"))).toBe(false);
    expect(readNexusDoc(larSealHome())).toBeNull();
  });

  test("D3 — off a staged root a JSON run refuses the card, seats no charter and founds no face", async () => {
    seatReadBackStandIn(false);
    const errors: string[] = [];
    vi.mocked(console.error).mockImplementation((line: unknown) => { errors.push(String(line)); });
    expect(await cmdFound(found({ name: "keeper" }, { hearth: true }))).not.toBe(0);
    expect(errors.join("\n")).toMatch(/CardReadBackRefused: .*prints each chair's cold-key card on the terminal/);
    expect(readNexusDoc(larSealHome())).toBeNull();
    expect(await listPersonaRoots()).toEqual([]);                  // the place card refuses first, so no persona root stood
  });

  test("D4 — persona new 0 on a place refuses and names the act — CONTROL: after the act it answers", async () => {
    writeFileSync(join(root, ".lar-test-scratch"), "");
    expect(await cmdFound(found({}))).toBe(0);
    const persona: ParsedArgs = { command: "persona", positional: ["new", "0"], options: { name: "keeper" }, flags: { json: true } };
    expect(await cmdPersona(persona)).not.toBe(0);
    expect(wire.join("\n")).toMatch(/no seed charter stands here/);
    expect(await cmdFound(found({ name: "keeper" }, { hearth: true }))).toBe(0);              // CONTROL
    expect(await cmdPersona(persona)).toBe(0);
  });

  test("D5 — restore= opens the bundle under its own route and refuses by name before the charter or a root moves", async () => {
    writeFileSync(join(root, ".lar-test-scratch"), "");
    const errors: string[] = [];
    vi.mocked(console.error).mockImplementation((line: unknown) => { errors.push(String(line)); });
    const ROUTE = "the-bundle-route-for-a-founding-test";
    const bundleKey = mintBundleKey();
    const file = join(root, "face.bundle");
    writeFileSync(file, encodeFaceBundle(await bindBundleRoutes(bundleKey, [{ t: 1, pins: [{ kind: "passphrase", passphrase: ROUTE }] }], nativeKdf), sealFaceBundleBody(new TextEncoder().encode("{}"), bundleKey)));
    writeFileSync(join(root, "junk.bundle"), "no bundle here");
    try {
      setFoundingBundleRoute(async () => [{ kind: "passphrase", passphrase: ROUTE }]);
      expect(await cmdFound(found({ restore: join(root, "absent.bundle") }, { hearth: true }))).not.toBe(0);
      expect(await cmdFound(found({ restore: join(root, "junk.bundle") }, { hearth: true }))).not.toBe(0);
      expect(await cmdFound(found({ restore: file }, { hearth: true }))).not.toBe(0);
      setFoundingBundleRoute(async () => [{ kind: "passphrase", passphrase: "another-route" }]);
      expect(await cmdFound(found({ restore: file }, { hearth: true }))).not.toBe(0);
    } finally { setFoundingBundleRoute(async () => { throw new Error("no bundle route in this suite"); }); }
    const said = errors.join("\n");
    expect(said).toMatch(/bundle-unreadable/);
    expect(said).toMatch(/bundle-malformed/);
    expect(said).toMatch(/bundle-inconsistent/);
    expect(said).toMatch(/no-slot-opens/);
    expect(said).not.toMatch(/needs a private label/);
    expect(readNexusDoc(larSealHome())).toBeNull();
    expect(await listPersonaRoots()).toEqual([]);
  });
});
