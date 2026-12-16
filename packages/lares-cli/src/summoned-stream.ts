/**
 * summoned-stream — THE STREAM A SUMMONS STARTED THIS PROCESS UNDER (the carrier lar:///engine.msg.lands). The host launch cap
 * (`tools/summon-launch.mjs`) sets `LARES_SUMMONED` to the summoned Spirit's pet, then `@` and the address of the stream tiddler
 * the body serves (wake.burns.into-the-stream): `<pet>@lar://<island>/ha.ka.ba/shrine/spirit/<pet>/<stream>`, absolute where it
 * crosses (the stream breathes on another island than the body's own), never a recipe and never a wake record. A summoned
 * process's `lares msg` lands on its Spirit's one stream with none named, and `lares spirit ah add=` / `hum` land in the stream
 * the address names. Null where no summons started the process, or the word reads no pet.
 */
import { readStream } from "@lararium/tw5/stream-entries";
import { LOCAL_ISLANDS, spaceOfIsland, streamRefOf, type IslandBook, type StreamRef } from "@lararium/mesh/spirit-summons";
import { liveRealmIndex, type RealmIndex } from "./realm-title.js";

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

/**
 * The stream this body serves, read off its address: its title, its authority, and the wiki this vessel runs to reach it (the one
 * its realm holds, else the island's space); null where none rides, where its realm holds several, or where it stands out of reach.
 */
export function summonedStreamRef(env: Readonly<Record<string, string | undefined>>, book: IslandBook = LOCAL_ISLANDS, index: RealmIndex = liveRealmIndex(env)): (StreamRef & { readonly recipe: string }) | null {
  if (summonedStream(env) === null) return null;
  const ref = streamRefOf(split(env)[1]);
  // A REALM NAMES A COLLECTION, NEVER A RECIPE (realm-title.ts): an authority naming a realm reads through its own wikis (the one it
  // holds; of several, this hand cannot tell which, so none); else the island's space.
  const wikis = ref === null || ref.island === null ? null : index.wikisOf(ref.island);
  const recipe = ref === null ? null : wikis !== null && wikis.length > 0 ? (wikis.length === 1 ? wikis[0]! : null) : spaceOfIsland(ref.island, "default", book);
  return ref === null || recipe === null ? null : { ...ref, recipe };
}
