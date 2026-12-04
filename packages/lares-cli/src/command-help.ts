/**
 * command-help — the words behind `lares help <command>` and every door's usage refusal, read off the baked affordance pack.
 *
 * ONE HOME FOR A DOOR'S WORDS. Every door's affordances hold canon carriers, so a door's help reads its carriers through the
 * baked pack (`@lararium/tw5/affordance-pack`): the door's own entry (`doors.<door>`, one carrier's whole or an index of
 * several), or one verb's carrier whole where a spelling routes alone (`lares help law pin`). A command module that refuses
 * on a bad sub-verb draws its menu from HERE through `helpLines`, so the refusal and the help render identical bytes; a module
 * holding its own copy splits the two, and `tests/help-door-meme.test.ts` welds that split shut. No registry stands beside
 * the pack.
 *
 * PURE DATA, SO ANY VESSEL CAN HOLD IT. This module reads no `node:fs` and no environment; the pack rides as data. A door's
 * law lines ride its carriers' help (`Law:`), and `lares get title=<carrier> aperture=arc` reads any carrier whole.
 */
import { affordancePack, larBearing, packCompass, packDoor, packRender, packRoute, type AffordancePack, type CompassAxis } from "@lararium/tw5/affordance-pack";

/** The cure a word the pack has not baked names: the bake that gathers its carriers. */
const REBAKE_CURE = "re-bake: pnpm --filter @lararium/tw5 build";

/**
 * The door key for a help call: the verb a carrier skins (`"<door> <sub>"`) where one routes, the command otherwise, so a
 * sub-verb's own flags reach the reader instead of its parent's.
 */
export function helpDoor(command: string, positional: readonly string[]): string {
  const sub = positional[0];
  // A verb a carrier skins reads its own whole (`lares help law pin`).
  if (sub && packRoute("cli", `${command} ${sub}`) !== undefined) return `${command} ${sub}`;
  return command;
}

/**
 * A carried verb's one line, its carrier's role, for a door that keeps its own sub-verb table beside it: the table prints the
 * carrier's words and holds none of its own. Empty where the pack routes no carrier.
 */
export function verbRole(spelling: string): string {
  const address = packRoute("cli", spelling);
  return address === undefined ? "" : affordancePack().carriers[address]?.role ?? "";
}

/**
 * One door's help as LINES — the single home both the help render and a module's usage REFUSAL draw
 * from. A module that keeps its own copy of these words splits the two; the weld test refuses that.
 */
export function helpLines(door: string, summary?: string): string[] {
  const packed = packDoor(door);
  if (packed !== undefined) return [...packed.help];
  // AN ACT'S ADDRESS READS ITS OWN CARD: a carrier the pack holds answers at its address whether or not a spelling routes to it
  // (an act the terminal reaches only by `lares <bearing>` or the seat's tools).
  const own = Object.prototype.hasOwnProperty.call(affordancePack().carriers, door) ? packRender(door, "cli", "whole") : undefined;
  if (own !== undefined && own.length > 0) return [...own];
  const verb = packRoute("cli", door);
  const whole = verb === undefined ? undefined : packRender(verb, "cli", "whole");
  if (whole !== undefined) return [...whole];
  // A word no carrier skins (a door the pack has not baked yet) answers its row's account and the read that names the rest.
  const out = [`lares ${door}`, "", "Examples:", `  lares ${door}                 # usage`, `  lares help ${door}            # this account`];
  if (summary) out.push("", "About:", `  ${summary}`);
  out.push("", `  (no carrier skins \`lares ${door}\` in the baked pack; ${REBAKE_CURE})`);
  return out;
}

/** Render a command's help to stdout, the lines `helpLines` reads; a word no carrier skins answers its row's `summary`. */
export function renderCommandHelp(door: string, summary?: string): void {
  for (const line of helpLines(door, summary)) console.log(line);
}

/** The compass axes `lares help compass=<axis>` takes, with each one's name in the API root's own words. */
export const COMPASS_AXES: Readonly<Record<CompassAxis, string>> = { ha: "heading", ka: "angle", ba: "dynamic" };

/**
 * THE ACTS, FROM THE API SURFACE. Every carrier the pack baked wears the API tag (lar:///ha.ka.ba/lares/api), so the pack's
 * carriers ARE the tag's members; the compass facets them by one axis exactly as the API root does (`lar.ha`, `lar.ka`,
 * `lar.ba`, read from the title alone). One header per facet term with its count, then one line per act: its bearing and its
 * carrier's role. No list stands beside the pack: a carrier seated and rebaked appears here with no edit.
 */
export function compassHelpLines(axis: CompassAxis = "ha", pack: AffordancePack = affordancePack()): string[] {
  const out: string[] = [];
  for (const [facet, addresses] of packCompass(axis, pack)) {
    out.push(`${facet} (${addresses.length})`);
    for (const address of addresses) {
      const role = pack.carriers[address]?.role.trim() ?? "";
      out.push(role ? `  ${larBearing(address)}  ${role}` : `  ${larBearing(address)}`);
    }
  }
  return out;
}

/**
 * The address a help word names as an act: a full `lar:///<bearing>` or a bare bearing (`engine.record.reads`), where the pack
 * holds that carrier; undefined for any other word (a door name, a spelling no carrier bears).
 */
export function bearingAddress(word: string, pack: AffordancePack = affordancePack()): string | undefined {
  const address = word.startsWith("lar:///") ? word : `lar:///${word}`;
  return larBearing(address) !== null && Object.prototype.hasOwnProperty.call(pack.carriers, address) ? address : undefined;
}
