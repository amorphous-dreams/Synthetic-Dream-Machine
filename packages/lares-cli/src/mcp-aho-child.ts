/**
 * mcp-aho-child — the child `lares mcp aho` spawns when its line names none: the house's own surface, resolved at each spawn.
 *
 * A harness config records the bare verb (`resolveLaresMcp`), so the aho finds what stands beneath it here: the main clone this
 * CLI runs from, and the surface that clone's house answers through (`resolveLaresSurface`: the image's seat through the
 * compose file where the container house stands, else the clone's seat on the venv). A compose file that moves, an
 * interpreter that changes or a house that changes form reaches the next spawn with no config rewritten.
 *
 * Where neither python seat stands (a forge bench: no surface container, no venv holding `mcp`) and this disk holds the house's
 * socket, the child rides the door the CLI's own record calls ride (`resolveLaresDoor`, `mcp-door.ts`).
 *
 * This module loads the resolver's own imports, so the aho loads it only when its line names no child.
 */
import { repoRoot } from "@lararium/mesh/node";
import { resolveLaresDoor, resolveLaresSurface } from "./mcp-resolve.js";
import { mainCloneOf } from "./reality-tunnel/catalog.js";

/** The surface's argv and the env it adds, or null while none resolves. */
export function resolveAhoChild(): { argv: string[]; env: Record<string, string> } | null {
  // The python seat where one stands; else the door-riding child, over the house door the CLI rides (`mcp-door.ts`).
  const surface = resolveLaresSurface(mainCloneOf(repoRoot)) ?? resolveLaresDoor();
  return surface === null ? null : { argv: [surface.command, ...surface.args], env: surface.env };
}
