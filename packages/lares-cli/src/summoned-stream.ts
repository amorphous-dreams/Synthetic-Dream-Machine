/**
 * summoned-stream — THE STREAM A SUMMONS STARTED THIS PROCESS UNDER (the carrier lar:///engine.msg.lands). The host launch cap
 * (`tools/summon-launch.mjs`) sets `LARES_SUMMONED` to the summoned Spirit's pet, then `@` and the address of the stream tiddler
 * the body serves (wake.burns.into-the-stream): `<pet>@lar://<island>/ha.ka.ba/shrine/spirit/<pet>/<stream>`, absolute where it
 * crosses (the stream breathes on another island than the body's own), never a recipe and never a wake record. A summoned
 * process's `lares msg` lands on its Spirit's one stream with none named, and `lares spirit ah` / `hum` (their words on stdin) land in the stream
 * the address names. Null where no summons started the process, or the word reads no pet.
 */
import { readStream } from "@lararium/tw5/breath-grammar";
import { spaceOfIsland, streamRefOf, type IslandBook, type StreamRef } from "@lararium/mesh/spirit-summons";

const split = (env: Readonly<Record<string, string | undefined>>): [string, string | undefined, number] => {
  const word = (env["LARES_SUMMONED"] ?? "").trim();
  const at = word.indexOf("@");
  return at < 0 ? [word, undefined, 0] : [word.slice(0, at), word.slice(at + 1), word.slice(at + 1).includes("@") ? 1 : 0];
};

export function summonedStream(env: Readonly<Record<string, string | undefined>>): string | null {
  const [pet, address, extra] = split(env);
  if (!pet || readStream(pet) === null || extra > 0) return null;
  if (address !== undefined && (streamRefOf(address) === null || streamRefOf(address)!.pet !== pet)) return null;
  return pet;
}

/** The address of the stream a summons started this process under (`<pet>@<address>`), or null where none rides whole. */
export function summonedAddress(env: Readonly<Record<string, string | undefined>>): string | null {
  const [, address, extra] = split(env);
  return summonedStream(env) === null || address === undefined || extra > 0 ? null : address;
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
