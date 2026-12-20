/** container-target — the wiki and the layer a CLI record verb names. DAM: no clock, no state; imports the one address reader. */
import { namesWholeWiki, readQualifiedLar } from "@lararium/mesh/realm-prefix";
import type { ParsedArgs } from "./parse-args.js";

class ContainerTargetRefusal extends Error {
  constructor(message: string, readonly code: "no-container" | "wiki-not-anchored" = "no-container") { super(message); }
}

/**
 * A CONTAINER FLAG STANDING BARE NAMES NOTHING: `recipe=` or `bag=` with no value token at all (the parser reads it as
 * a flag) refuses, so the default reaches a call that names neither, never one that named a flag and dropped its slug. A value
 * token that reads blank stands as unnamed, as before.
 */
function refuseBare(args: ParsedArgs, verb: string): void {
  const bare = args.flags["recipe"] === true ? "recipe" : args.flags["bag"] === true ? "bag" : null;
  if (bare !== null) {
    throw new ContainerTargetRefusal(`lares ${verb}: no-container — ${bare}= takes a slug (\`${bare}=<slug>\`); name one, or name none and the worn face's daemon wiki answers.`);
  }
}

/** Whether a title carries its wiki (`lar://<wiki>/…`, `<realm>:lar:///…`) or names one whole (`lar:///`, here): the vessel's one fold then picks it. */
const namesItsWiki = (title: string | undefined): boolean => {
  const read = readQualifiedLar(title);
  // A MALFORMED PLACE STILL NAMES ONE, so it rides alone and the vessel refuses it by name.
  if (!read.ok) return read.refusal !== "not-lar" && !String(title).trim().startsWith("lar:///");
  return (read.lar.owner ?? read.lar.who ?? read.lar.slug) !== null || namesWholeWiki(title);
};

/**
 * Name the wiki a CLI record verb reads or writes, and the layer inside it: the address in its title names the wiki (naming none names the
 * worn face's daemon wiki), and `bag=<slug>` beside it (or alone, reading the default wiki) picks one layer of
 * that wiki's own stack. The door always carries a recipe; a bag its wiki does not stack refuses `wiki-layer-unstacked` there.
 */
export function containerArgs(args: ParsedArgs, verb: string, _direction: "read" | "write" = "read", title?: string): Record<string, string> {
  refuseBare(args, verb);
  const recipe = typeof args.options["recipe"] === "string" ? args.options["recipe"].trim() : "";
  const bag = typeof args.options["bag"] === "string" ? args.options["bag"].trim() : "";
  if (recipe === "" && namesItsWiki(title)) return bag ? { bag } : {};
  return { recipe: recipe || "default", ...(bag ? { bag } : {}) };
}

/**
 * Name the wiki an ENGINE verb runs in (`wiki render | parse | status`): the address in its title, the worn face's daemon wiki where none rides. A bag names one store and no
 * wiki, so these verbs refuse `bag=` before the wire and name the door that answers a bag: a read rides
 * `lares get title=… bag=<slug>` (one record; `aperture=arc` a meme whole) and `lares get meme=true bag=<slug>` (its roots); a write
 * rides `lares put title=… bag=<slug> because=<reason>` and `lares delete title=… bag=<slug>`, which take one bag through its store.
 */
export function engineContainerArgs(args: ParsedArgs, verb: string, direction: "read" | "write" = "read", title?: string): Record<string, string> {
  refuseBare(args, verb);
  const recipe = typeof args.options["recipe"] === "string" ? args.options["recipe"].trim() : "";
  const bag = typeof args.options["bag"] === "string" ? args.options["bag"].trim() : "";
  if (bag) {
    const door = direction === "write"
      ? "a bag takes a record through the plain put and delete: `lares put title=<title> bag=<slug> because=<reason>` · `lares delete title=<title> bag=<slug> because=<reason>`"
      : "a bag reads through its own doors: `lares get title=<title> bag=<slug>` (one record; `aperture=arc` a meme whole) · `lares get meme=true bag=<slug>` (its roots)";
    throw new ContainerTargetRefusal(`lares ${verb}: wiki-not-anchored — ${verb} runs in a wiki's own engine, and bag= names one bag and no wiki; ${door}. To use ${verb}, name the wiki in the address, lar://<wiki>/<path> (a hostless lar:///<path> names the daemon wiki), or with recipe=<slug> where the call carries no title.`, "wiki-not-anchored");
  }
  // AN ADDRESS NAMES ITS WIKI (shores-speak-the-address): a title that carries `lar://<wiki>/…` sends no default beside it, since the vessel's
  // one fold reads the wiki word from the title and a `recipe=default` beside it would read as a second, crossed word.
  if (recipe === "" && namesItsWiki(title)) return {};
  return { recipe: recipe || "default" };
}
