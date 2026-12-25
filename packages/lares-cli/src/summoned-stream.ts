/**
 * summoned-stream — THE STREAM A SUMMONS STARTED THIS PROCESS UNDER (the carrier lar:///engine.msg.lands). The host launch cap
 * (`tools/summon-launch.mjs`) sets `LARES_SUMMONED` to the summoned Spirit's pet, then `@` and the address of the stream tiddler
 * the body serves (wake.burns.into-the-stream): `<pet>@lar://<island>/ha.ka.ba/shrine/spirit/<pet>/<stream>`, absolute where it
 * crosses (the stream breathes on another island than the body's own), never a recipe and never a wake record. A summoned
 * process's `lares msg` hands the word whole to the vessel (`summoned=`), and `lares spirit ah` / `hum` (their words on stdin) land in the stream
 * the address names. Null where no summons started the process, or the word reads no pet.
 */
import { readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { readSessionName, readStream } from "@lararium/tw5/breath-grammar";
import { spaceOfIsland, streamRefOf, type IslandBook, type StreamRef } from "@lararium/mesh/spirit-summons";

/** The heads that reach the two msg cards: the verb word, which picks its card in the vessel, and each card's address. */
export const MSG_HEADS: ReadonlySet<string> = new Set(["msg", "lar:///engine.msg.lands", "lar:///engine.msg.wakes"]);

const split = (env: Readonly<Record<string, string | undefined>>): [string, string | undefined, number] => {
  const word = (env["LARES_SUMMONED"] ?? "").trim();
  const at = word.indexOf("@");
  return at < 0 ? [word, undefined, 0] : [word.slice(0, at), word.slice(at + 1), word.slice(at + 1).includes("@") ? 1 : 0];
};

/**
 * WHO WRITES A MSG: the word a summons laid (`LARES_SUMMONED`), else the stream a familiar's session title names, in the same shape
 * (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity). The hooks keep that title at `<house>/run/familiar/stop-<session>.json`;
 * Claude Code names the session in `CLAUDE_CODE_SESSION_ID`. Null where neither stands, and the msg then signs with its pet alone.
 */
export function writerWord(env: Readonly<Record<string, string | undefined>>): string | null {
  const summoned = env["LARES_SUMMONED"]?.trim();
  if (summoned) return summoned;
  const id = env["CLAUDE_CODE_SESSION_ID"] ?? "", house = [env["LAR_ROOT"], env["LARES_HOUSE"]].find((root) => root !== undefined && isAbsolute(root));
  if (house === undefined || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return null;
  let title: unknown;
  try { title = (JSON.parse(readFileSync(join(house, "run", "familiar", `stop-${id}.json`), "utf8")) as { title?: unknown }).title; } catch { return null; }
  const session = typeof title === "string" ? readSessionName(title) : null;
  return session === null ? null : `${session.pet}@lar:///ha.ka.ba/shrine/spirit/${session.pet}/${session.bearing}`;
}

export function summonedStream(env: Readonly<Record<string, string | undefined>>): string | null {
  const [pet, address, extra] = split(env);
  if (!pet || readStream(pet) === null || extra > 0) return null;
  if (address !== undefined && (streamRefOf(address) === null || streamRefOf(address)!.pet !== pet)) return null;
  return pet;
}

/**
 * The stream this body serves, read off its address: its title, its island, and the space this vessel runs to reach it; null where
 * none rides, or where its island stands out of the book's reach. The authority names a space, never a realm: with a `book` (its
 * label records, read through the door) the word reads through it; with none, the space's word names its recipe, and the door that
 * takes the write refuses a recipe no wiki answers by name.
 */
export function summonedStreamRef(env: Readonly<Record<string, string | undefined>>, book: IslandBook | null = null): (StreamRef & { readonly recipe: string }) | null {
  if (summonedStream(env) === null) return null;
  const ref = streamRefOf(split(env)[1]);
  const recipe = ref === null ? null : book === null ? (ref.island ?? "default") : spaceOfIsland(ref.island, "default", book);
  return ref === null || recipe === null ? null : { ...ref, recipe };
}
