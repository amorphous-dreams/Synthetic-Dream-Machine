/**
 * summoned-stream — THE STREAM A SUMMONS STARTED THIS PROCESS UNDER (the carrier lar:///engine.msg.lands). The host launch cap
 * (`tools/summon-launch.mjs`) sets `LARES_SUMMONED` to the summoned Spirit's pet, then `@` and the address of the stream tiddler
 * the body serves (wake.burns.into-the-stream): `<pet>@lar://<realm>/ha.ka.ba/shrine/spirit/<pet>/<stream>`, absolute where it
 * crosses (the stream rests in another realm-wiki than the body's own), never a recipe and never a wake record. A summoned
 * process's `lares msg` lands on its Spirit's one stream with none named, and `lares spirit ah add=` / `hum` land in the stream
 * the address names. Null where no summons started the process, or the word reads no pet.
 */
import { readStream } from "@lararium/tw5/stream-entries";
import { recipeOfRealm, streamRefOf, type StreamRef } from "@lararium/mesh/spirit-summons";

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

/** The stream this body serves, read off its address: its title, its realm, and the recipe that reaches it; null where none rides. */
export function summonedStreamRef(env: Readonly<Record<string, string | undefined>>): (StreamRef & { readonly recipe: string }) | null {
  if (summonedStream(env) === null) return null;
  const ref = streamRefOf(split(env)[1]);
  return ref === null ? null : { ...ref, recipe: recipeOfRealm(ref.realm) };
}
