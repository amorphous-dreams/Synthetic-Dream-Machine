/**
 * `lares herm` — stand a HERM (Lares Viales), the wiki-less wayfarer that STANDS the carriage crossroads
 * (Socket B) a family's hearths dial to carry sealed cad bodies between each other.
 *
 * This is a stand-up verb, NOT a fork of the boot: it spawns the SAME `main.js` the `lares vessel stand` path runs,
 * routed to `openNodeHerm` via `--recipe herm`, with the carriage relay standing when a relay port rides the
 * config (`--relay-port` / `LAR_HERM_RELAY_PORT`). Pi-deployable: a gate seed + a relay port + the http
 * FLOW-map read-face port. The relay gate rests in its own random, durable identity-home row.
 * `lares herm relay-rotate` replaces it and prints the pin hearths must adopt after restart.
 *
 * On a live stand it prints the crossroads' dial URL(s) + gate pubkey (echoed from the node's own attestation,
 * the single source of truth for the durable relay row) so the operator can hand a hearth what to dial.
 */

import { engineHeldByHost } from "../port-control.js";
import { existsSync, mkdirSync, openSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { builtRoot } from "@lararium/mesh/node";
import { rotateRelayGateSeed, fatalLine } from "@lararium/node";
import { larRoot, larBootstrapPath, larDataDir, larCasDir } from "../env.js";
import { emit, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";
import { awaitBootPhase } from "../stand-socket-wait.js";
import { watchChanges } from "../change-events.js";


/** The one verb the herm door answers (bare, it stands the herm). */
export const HERM_VERBS = ["relay-rotate"] as const;

export async function cmdHerm(args: ParsedArgs): Promise<number> {
  const port      = Number(args.options["port"]       ?? process.env["LAR_PORT"] ?? "8080");     // http FLOW-map read-face
  const relayPort = Number(args.options["relay-port"] ?? process.env["LAR_HERM_RELAY_PORT"] ?? "8090"); // Socket B crossroads
  const sub = args.positional[0];
  // A word the herm does not answer refuses before anything stands: a typo never raises a herm.
  if (sub !== undefined && !(HERM_VERBS as readonly string[]).includes(sub)) return refuseUsage(args, "herm", helpLines("herm"), `unknown sub-verb "${sub}"`);
  if (sub === HERM_VERBS[0]) {
    const gateKey = rotateRelayGateSeed();
    emit(args, { ok: true, data: { gateKey }, human: () => console.log(`relay gate rotated — hand hearths the new pin ${gateKey}; restart the herm to stand it`) });
    return 0;
  }
  const root      = larRoot();
  const bootstrap = larBootstrapPath();
  const dataDir   = larDataDir();

  const distMain = join(builtRoot,"packages", "lararium-node", "dist", "src", "main.js");
  const preflight: string | null =
    // Where the host holds the engine this door spawns nothing: a herm stands as the container's own service.
    engineHeldByHost()      ? "the host holds the engine — stand a herm from the host: docker compose -f docker-compose.surface.yml --profile herm up -d herm" :
    !existsSync(distMain)   ? "node dist not built — run `pnpm -r build`, then `lares herm`" :
    !existsSync(bootstrap)  ? "no bootstrap — run `lares vessel found` (or point LAR_ROOT at an initialized instance)" :
    null;

  const dialHint: string[] = [];
  let live = false;
  let note = "";

  if (preflight) {
    note = preflight;
  } else {
    mkdirSync(dataDir, { recursive: true });
    const log = join(dataDir, "herm-serve.log");
    const startOffset = existsSync(log) ? statSync(log).size : 0;
    const logFd = openSync(log, "a");
    const child = spawn("node", [distMain, "--recipe", "herm", "--port", String(port), "--root", root], {
      cwd: join(builtRoot, "packages", "lararium-node"),
      detached: true,
      windowsHide: true,
      stdio: ["ignore", logFd, logFd],
      env: {
        ...process.env,
        LAR_CAS: larCasDir(),
        LAR_HERM_RELAY_PORT: String(relayPort),
      },
    });
    child.unref();

    const readAttestation = (): string => {
      try { return readFileSync(log, "utf8").slice(startOffset); } catch { return ""; }
    };
    // Self-attested readiness (no web2 /health probe): the node writes `vessel-ready` on a live stand, `fatal:` on a
    // boot fault. The same wait `vessel stand` runs: each later boot milestone renews the silence span, a repeated or
    // earlier one renews nothing, and no fixed ceiling cuts a herm that keeps advancing.
    let childExited = false;
    const events = watchChanges([log], child);
    child.once("exit", () => { childExited = true; });
    const booted = await awaitBootPhase({ readAttestation, childExited: () => childExited, changed: events.changed });
    const phase: "starting" | "ready" | "fault" = booted === "ready" || booted === "fault" ? booted : "starting";
    live = phase === "ready";
    note = phase === "ready"
      ? `started detached (pid ${child.pid ?? "?"}); attested vessel-ready`
      : phase === "fault"
        // A boot fault keeps its own voice: the node's `fatal:` line names the fault and any cure.
        ? `started then attested a boot fault: ${fatalLine(readAttestation()) ?? "see " + log}`
        : booted === "exited"
          ? `child exited before ready (pid ${child.pid ?? "?"}) — see ${log}`
          : `starting detached (pid ${child.pid ?? "?"}); boot ended before vessel-ready — see ${log}`;

    // Echo the node's OWN carriage crossroads lines (dial URLs + gate key) — the node computes the gate key from the
    // durable row (single source of truth), so the printed pin matches the relay without a
    // second derivation here. The node logs the carriage lines AFTER it attests vessel-ready, so the read waits on the log's
    // own next milestone (`phase → daemon-ea`, logged after the banner), a fatal line or the child's exit, never a settle span.
    if (live) {
      while (!/phase → daemon-ea|fatal:/.test(readAttestation()) && !childExited) await events.changed();
      for (const line of readAttestation().split("\n")) {
        const m = /\[herm]\s+(dial → .*|gate key: .*)/.exec(line);
        if (m) dialHint.push(m[1]!.trim());
      }
    }
    events.close();
  }

  const ok = live;
  emit(args, {
    ok,
    data: {
      herm: { live, port, relayPort, note },
      relay: { port: relayPort, gateKey: dialHint.find((d) => d.startsWith("gate key:"))?.slice(9).trim() ?? null, dial: dialHint },
      root,
      bootstrap: existsSync(bootstrap) ? "present" : "absent",
      timestamp: new Date().toISOString(),
    },
    human: () => {
      console.log("lares herm — the carriage crossroads (Lares Viales)");
      console.log(`  herm:        ${live ? "live" : "down"} on read-face :${port}${note ? ` — ${note}` : ""}`);
      console.log(`  relay port:  ${relayPort}  (Socket B — hearths dial this to carry sealed cad bodies)`);
      if (dialHint.length > 0) {
        console.log("  hand a hearth one of these to dial:");
        for (const d of dialHint) console.log(`    ${d}`);
      }
      console.log(`  root:        ${root}`);
      console.log(`  bootstrap:   ${existsSync(bootstrap) ? "present" : "absent"}`);
    },
  });

  return 0; // the stand-up never hard-fails the session; `ok` carries the verdict.
}
