/**
 * One whole scratch house on this host, raised and rested by the shim's own words: the vessel, the key keeper, the raise keeper and a
 * forge with no hands, each a real process, behind a docker that stands in for docker (`stand-in-docker.mjs`). Two lit faces, Ana (h0)
 * and Ben (h1), founded by the harness, and one kukulu lei strung at the founding, so a waking asks no password.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  runInit, runFoundTheFace, foundSeedCharter, larSealHome, seatWardGatherer, seatFaceCard, seatFaceRoute, FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir,
} from "../../dist/src/index.js";
import { pulamaAdmissions } from "../../dist/src/pulama-admit.js";
import { pulamaHandDoor } from "../../dist/src/pulama-hand.js";
import { hoalaDevice, hoalaDeviceDir } from "../../dist/src/pulama-hoala.js";
import { servePulama } from "../../dist/src/pulama-server.js";
import { pulamaImage, pulamaRecords } from "../../dist/src/pulama-state.js";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import { houseFaceCard } from "./test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);

const CHECKOUT = resolve(import.meta.dirname, "../../../.."), CLI = join("packages", "lares-cli", "bin", "lares.mjs");
const IMAGE = `sha256:${"1a".repeat(32)}`, CLOSURE = `sha256:${"d0".repeat(32)}`;
const route = [{ kind: "passphrase" as const, passphrase: TEST_PASSPHRASE }];

export interface Said { readonly code: number | null; readonly out: string; readonly err: string }
export interface Line { readonly child: ChildProcess; readonly said: Promise<Said>; /** Resolves once a stream has spoken the word. */ until(word: string): Promise<void> }

export interface WholeHouse {
  readonly house: string;
  /** One line a person types at this host's `lares`. */
  type(words: readonly string[], stdin?: string): Line;
  lares(...words: string[]): Promise<Said>;
  up(): Promise<Said>;
  /** Every process of this house that lives now, by the kernel's list: its folder stands in each one's environment or argv. */
  processes(): string[];
  /** Seat a program on this host's PATH and inside each container, with the login a harness reads beside it. */
  program(name: string, source: string): void;
  /** Every call the stand-in could not answer. */
  unknown(): string;
  log(service: string): string;
  close(): Promise<void>;
}

const freePort = (): Promise<number> => new Promise((done) => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const { port } = s.address() as AddressInfo; s.close(() => done(port)); }); });

/** Found the house and light its keeper once, by the test route; `returns` counts the wakings its lei carries. */
async function found(root: string, genesis: string, state: string, returns: number): Promise<void> {
  await withLarRoot(root, async () => {
    const storage = larDataDir();
    await direct(runInit)({ storageDir: storage, genesisDir: genesis, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } });
    await foundSeedCharter({ name: "whole house", readBack: async () => {} });
    for (const [handleIndex, petname] of [[0, "ana"], [1, "ben"]] as const) await direct(runFoundTheFace)({ storageDir: storage, genesisDir: genesis, handleIndex, petname });
    const homes = { identity: larIdentityDir(), storage, seal: larSealHome() };
    const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
    seatCustody(holder);
    const records = pulamaRecords(state);
    const door = pulamaHandDoor({
      holder, server: servePulama({ holder, gate: { admit: async () => { throw new Error("no vessel dials the founding"); } }, derives: [] }),
      image: pulamaImage(state), records, admissions: pulamaAdmissions(records), hoala: hoalaDevice(hoalaDeviceDir(state)), worn: () => 0, onLog: () => {},
    });
    for (const [frame, want] of [[{ op: "image", digest: IMAGE }, null], [{ op: "closure", digest: CLOSURE }, null], [{ op: "light", credentials: route, admit: true }, "opens"], [{ op: "hoala-string", returns, credentials: route }, "strung"]] as const) {
      const answer = await door(frame);
      if (want !== null && answer["reading"] !== want) throw new Error(`the founding's ${frame.op} read ${JSON.stringify(answer)}`);
    }
    await holder.lock();
  });
}

export async function standWholeHouse(returns = 12): Promise<WholeHouse> {
  const at = mkdtempSync(join(tmpdir(), "a-whole-house-")), house = join(at, "house"), docker = join(at, "docker"), bin = join(at, "bin"), home = join(at, "home"), root = join(at, "lar");
  const genesis = join(at, "genesis"), state = join(at, "keeper", "state");
  for (const dir of ["hearth/pulama", "sensoriums", "faces", "config", "forge", "cli"]) mkdirSync(join(house, dir), { recursive: true });
  for (const dir of ["realms/herm/wikis/herm", "realms/forge/wikis/forge"]) mkdirSync(join(root, dir), { recursive: true });
  for (const dir of [docker, bin, join(home, ".lares"), join(root, "run"), join(at, "keeper", "device"), join(at, "workspace")]) mkdirSync(dir, { recursive: true });
  // THE ROOT INSIDE, as the compose file binds it: the house's own folders, and a run room apart from the host's.
  for (const dir of ["hearth", "sensoriums", "faces", "config"]) symlinkSync(join(house, dir), join(root, dir));
  // A helper's room admits no link on its way from the root, and a bind is none: the realms' true folder stands inside, the host's name links to it.
  symlinkSync(join(root, "realms"), join(house, "realms"));
  // The harness staged this root: the vessel takes the lent hand (`test-hand`), so a share or a retire reaches this house anywhere it runs.
  writeFileSync(join(root, ".lar-test-scratch"), "");
  symlinkSync(join(house, "hearth", "pulama"), state);
  symlinkSync(CHECKOUT, join(house, "cli", "current"));
  cpSync(join(CHECKOUT, "genesis"), genesis, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
  const port = await freePort();
  writeFileSync(join(docker, "house.json"), JSON.stringify({ house, root, state, checkout: CHECKOUT, genesis, port, image: IMAGE, closure: CLOSURE }));
  writeFileSync(join(home, ".lares", "lares-surface.env"), `COMPOSE_PROJECT_NAME=a-whole-house\nLARES_HOUSE=${house}\nLARES_WORKSPACE=${join(at, "workspace")}\nLARES_PORT=${port}\n`);
  const script = (name: string, file: string): void => { writeFileSync(join(bin, name), `#!/bin/sh\nexec '${process.execPath}' '${file}' "$@"\n`); chmodSync(join(bin, name), 0o755); };
  script("docker", join(import.meta.dirname, "stand-in-docker.mjs"));
  script("lares", join(CHECKOUT, CLI));
  await found(root, genesis, state, returns);

  const { LAR_ROOT: _root, NODE_OPTIONS: _options, ...outer } = process.env;
  const env = { ...outer, HOME: home, PATH: `${bin}:${process.env["PATH"] ?? ""}`, LARES_STAND_IN: docker, TMPDIR: at, DOCKER_HOST: `unix://${join(at, "no-docker")}` };
  const run = (command: string, args: readonly string[], stdin?: string): Line => {
    const child = spawn(command, [...args], { cwd: home, env, detached: true, stdio: [stdin === undefined ? "ignore" : "pipe", "pipe", "pipe"] });
    let out = "", err = "";
    const hearings = new Set<() => void>();
    child.stdout!.on("data", (d: Buffer) => { out += d; for (const hears of hearings) hears(); });
    child.stderr!.on("data", (d: Buffer) => { err += d; for (const hears of hearings) hears(); });
    if (stdin !== undefined) child.stdin!.end(stdin);
    const said = new Promise<Said>((done) => child.on("exit", (code) => done({ code, out, err })));
    return { child, said, until: (word) => new Promise((done, fail) => {
      const hears = (): void => { if (`${out}\n${err}`.includes(word)) { hearings.delete(hears); done(); } };
      hearings.add(hears); hears();
      void said.then(({ code }) => fail(new Error(`it ended (${code}) and never said "${word}":\n${out}\n${err}`)));
    }) };
  };
  const type = (words: readonly string[], stdin?: string): Line => run(join(bin, "lares"), words, stdin);
  const processes = (): string[] => readdirSync("/proc").filter((n) => /^\d+$/.test(n) && Number(n) !== process.pid).flatMap((pid) => {
    try {
      const line = readFileSync(`/proc/${pid}/cmdline`, "utf8"), held = readFileSync(`/proc/${pid}/environ`, "utf8");
      return line !== "" && (line.includes(at) || held.includes(at)) ? [`${pid} ${line.replaceAll("\0", " ").trim().slice(0, 160)}`] : [];
    } catch { return []; }
  });
  return {
    house, type, processes,
    lares: (...words) => type(words).said,
    up: () => run(join(CHECKOUT, "tools", "lares-container.sh"), ["up"]).said,
    program: (name, source) => {
      writeFileSync(join(bin, `${name}.cjs`), source); script(name, join(bin, `${name}.cjs`));
      const login = join(docker, "inside", `.${name}`);
      mkdirSync(login, { recursive: true }); writeFileSync(join(login, ".credentials.json"), "{}");
    },
    unknown: () => (existsSync(join(docker, "unknown.log")) ? readFileSync(join(docker, "unknown.log"), "utf8") : ""),
    log: (service) => { try { return readFileSync((JSON.parse(readFileSync(join(docker, `${service}.json`), "utf8")) as { log: string }).log, "utf8"); } catch { return `no ${service} stands`; } },
    close: async () => {
      for (let left = processes(); left.length > 0; left = processes()) {
        for (const line of left) try { process.kill(Number(line.split(" ")[0]), "SIGKILL"); } catch { /* it ended */ }
        await new Promise((r) => setTimeout(r, 100));
      }
      rmSync(at, { recursive: true, force: true });
    },
  };
}
