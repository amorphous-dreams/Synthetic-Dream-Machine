// custody-census — read a root's custody the way a person does (`lares vault status json=true`, the built CLI) and
// name what it holds against the carrier table's law (lar:///ha.ka.ba/lararium/mesh/custody#/the-table).
//
// `custodyReading` answers the command's own `custody` object: one reading of each standing file the table names,
// and every private file it does not name. `custodyBreaches` turns a reading into one line per breach:
//   · a serving, hot or cold record that reads anything but sealed (a hive's file carries the hive's own format, so its fault mark alone speaks);
//   · a file outside the vessel key that breaks its own record's law (a seal no rotation re-seals, a name its bytes fail);
//   · a record outside the vessel key that names no law for resting bare;
//   · a private file no record names (an owner-only file, a file under the vessel key's seal, a writer's sidecar).
// The status only reads, so this module opens no key and writes nothing. The custody census witness and the live
// door tests share it, so each founded scratch vessel a harness stands answers to the same reading.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../", import.meta.url));
const cli = join(repo, "packages/lares-cli/dist/src/bin/lares.js");

/** The `custody` object `lares vault status json=true` answers for `root`. `env` adds a standing vessel's own settings. */
export function custodyReading(root, env = {}) {
  const r = spawnSync(process.execPath, [cli, "vault", "status", "json=true"], { cwd: repo, encoding: "utf8", env: { ...process.env, LAR_ROOT: root, ...env } });
  if (r.status !== 0) throw new Error(`lares vault status exited ${r.status}: ${r.stdout}${r.stderr}`);
  const answer = JSON.parse(r.stdout.trim().split("\n").pop());
  const custody = answer?.data?.custody;
  if (!custody || !Array.isArray(custody.entries) || !Array.isArray(custody.outside)) {
    throw new Error(`lares vault status answered no custody reading with entries and an outside list: ${r.stdout.slice(0, 400)}`);
  }
  return custody;
}

/** What a custody reading holds against the law: one line per breach, none when it stands clean. */
export function custodyBreaches(custody) {
  const out = [];
  for (const r of custody.entries) {
    // A face record rests under its own face custody key: sealed like an S key record, and it names no bare law.
    const underS = r.custody === "serving" || r.custody === "hot" || r.custody === "cold" || r.custody === "face-hot" || r.custody === "face-cold" || r.custody === "ward-cold";
    // A hive's file rests under that hive's own rest key, in the hive's own format: under a key, yet outside the S frame.
    const underKey = underS || r.custody === "hive";
    if (underS && r.reading !== "sealed") out.push(`unsealed: ${r.home}/${r.file} (${r.custody}) reads ${r.reading}`);
    if (underKey !== (r.bare === null)) out.push(`no law: ${r.home}/${r.file} (${r.custody}) ${underKey ? "names a law for resting bare" : "rests outside the vessel key and names no law"}`);
    if (underS && !r.fault && r.reading !== "sealed") out.push(`fault misread: ${r.home}/${r.file} (${r.custody}, ${r.reading}) reads fault=${r.fault}`);
    if (!underS && r.fault) out.push(`fault: ${r.home}/${r.file} (${r.custody}) reads ${r.reading} and breaks its record's law`);
  }
  for (const o of custody.outside) out.push(`outside: ${o.home}/${o.file} (${o.why})`);
  return out;
}
