#!/usr/bin/env node
/**
 * house-cli — A BENCH'S HOUSE CLI BUILDS FROM THE HOUSE'S SERVED REVISION (lar:///ha.ka.ba/kahua/memory/work/raise-follows, act 2).
 *
 * A bench's `lares` once ran the main checkout's CLI, built from develop, while the house still served an older image: its
 * host bridge stamped `writer=` and spoke `verdict=` to a vessel that refused them. So a bench speaks the house's own doors:
 *
 *   node tools/house-cli.mjs [bench=<dir>] [scratch=<dir>]
 *
 * reads the revision the running vessel's image label names (`org.opencontainers.image.revision`, the label the wave's nap
 * read binds too), builds ONE house CLI per served revision at `<scratch>/house-cli/<rev>` (a detached built tree through
 * tools/provision-worktree.mjs, on the floor; a stamped tree at that revision gets reused, so every bench shares it), and
 * seats it in the bench (`<bench>/.lares/house-cli`, the bin path and the revision). The committed bin
 * (packages/lares-cli/bin/lares.mjs) walks up from its working directory, finds that seat, and hands the call to the house CLI.
 *
 * A raise onto a newer image leaves the seat naming the older revision until this tool runs again; it prints the bin, so a
 * caller can also carry it as LARES_BIN.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The seat file a bench carries, relative to the bench root; the bin's walk-up reads the same name. */
export const HOUSE_CLI_FILE = ".lares/house-cli";
/** The stamp a built house CLI tree carries: the revision it built from. */
export const STAMP_FILE = ".house-cli-revision";
const DEFAULT_SCRATCH = join(process.env.HOME ?? "/tmp", ".lares-scratch");

const realSh = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error ? String(r.error.message) : "") };
};

/** The revision the running vessel's image serves; refuses as `house-cli-unserved` naming the cure. */
export function servedRevision({ sh = realSh } = {}) {
  const ps = sh("docker", ["ps", "-q", "--filter", "label=com.docker.compose.service=lares", "--filter", "status=running"]);
  const ids = ps.status === 0 ? ps.stdout.trim().split(/\s+/).filter(Boolean) : [];
  if (ids.length === 0) throw new Error("house-cli-unserved: no running vessel answers, so no served revision reads (cure: stand the house, `lares up`, then run this again)");
  if (ids.length > 1) throw new Error(`house-cli-unserved: ${ids.length} running vessels answer, so the served revision reads ambiguous (cure: leave one vessel standing)`);
  const label = sh("docker", ["inspect", "--format", '{{ index .Config.Labels "org.opencontainers.image.revision" }}', ids[0]]);
  const rev = label.status === 0 ? label.stdout.trim() : "";
  if (!/^[0-9a-f]{40}$/.test(rev)) throw new Error(`house-cli-unserved: the vessel's image names no revision${rev ? ` (${rev})` : ""} (cure: raise an image the shim stamped, \`lares rite kukulu\`)`);
  return rev;
}

export const houseCliDir = (scratch, rev) => join(scratch, "house-cli", rev);
export const houseCliBin = (dir) => join(dir, "packages/lares-cli/bin/lares.mjs");

/** Reuse a tree stamped at the served revision; build any other. */
export function houseCliPlan({ rev, stamp }) {
  return stamp === rev ? { act: "reuse" } : { act: "build" };
}

const readStamp = (dir) => { try { return readFileSync(join(dir, STAMP_FILE), "utf8").trim(); } catch { return null; } };

/** Build (or reuse) the house CLI at the served revision; the stamp lands only after the build answers. */
export function ensureHouseCli({ scratch = DEFAULT_SCRATCH, sh = realSh, provision, log = console.log } = {}) {
  const rev = servedRevision({ sh });
  const dir = houseCliDir(scratch, rev);
  const plan = houseCliPlan({ rev, stamp: readStamp(dir) });
  if (plan.act === "build") {
    mkdirSync(dirname(dir), { recursive: true });
    provision({ destination: dir, base: rev });
    writeFileSync(join(dir, STAMP_FILE), `${rev}\n`);
    log(`BUILT the house CLI at ${rev} in ${dir}`);
  } else log(`REUSED the house CLI at ${rev} in ${dir}`);
  return { rev, act: plan.act, dir, bin: houseCliBin(dir) };
}

/** Seat the house CLI in a bench: the bin path on the first line, the revision after it. */
export function seatHouseCli(bench, { bin, rev }) {
  mkdirSync(join(bench, ".lares"), { recursive: true });
  writeFileSync(join(bench, HOUSE_CLI_FILE), `${bin}\nrevision: ${rev}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = { bench: "", scratch: DEFAULT_SCRATCH };
  for (const a of process.argv.slice(2)) {
    const m = /^(bench|scratch)=(.+)$/.exec(a);
    if (!m) { console.error(`house-cli: unknown argument ${a}\nusage: node tools/house-cli.mjs [bench=<dir>] [scratch=<dir>]`); process.exit(2); }
    opts[m[1]] = resolve(m[2]);
  }
  const { enterFloor } = await import("./floor-held.mjs");
  // a reuse writes nothing heavy; only a build owes the floor
  let rev;
  try { rev = servedRevision(); } catch (error) { console.error(error.message); process.exit(1); }
  const fresh = houseCliPlan({ rev, stamp: readStamp(houseCliDir(opts.scratch, rev)) }).act === "reuse";
  if (fresh || enterFloor("house-cli.mjs", process.argv.slice(2)) === true) {
    try {
      const { provision } = await import("./provision-worktree.mjs");
      const out = ensureHouseCli({ scratch: opts.scratch, provision });
      if (opts.bench) { seatHouseCli(opts.bench, out); console.log(`SEATED ${out.bin} in ${join(opts.bench, HOUSE_CLI_FILE)}`); }
      console.log(out.bin);
    } catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
