import { describe, expect, test } from "vitest";
import { containerArgs, engineContainerArgs } from "../src/container-target.js";
import type { ParsedArgs } from "../src/parse-args.js";
import { ADDRESSES, PLAIN, REFUSED } from "../../lararium-mesh/tests/address-doors.js";

const args = (options: Record<string, string> = {}): ParsedArgs => ({
  command: "meme", positional: [], options, flags: {},
}) as unknown as ParsedArgs;

/** The refusal a container read throws, caught whole. */
function refusal(run: () => unknown): Error & { code?: string } {
  try { run(); } catch (err) { return err as Error & { code?: string }; }
  throw new Error("expected a container refusal");
}

describe("containerArgs", () => {
  test("★ naming no container reads the worn face's daemon wiki: the recipe default reaches every call, a read or a write ★", () => {
    expect(containerArgs(args(), "meme project")).toEqual({ recipe: "default" });
    expect(containerArgs(args(), "meme project", "write")).toEqual({ recipe: "default" });
    expect(containerArgs(args({ recipe: "  ", bag: " " }), "meme project")).toEqual({ recipe: "default" });
  });

  test("returns exactly the named container: a bag rides beside its wiki, the default where none gets named", () => {
    expect(containerArgs(args({ recipe: " lararium " }), "meme project")).toEqual({ recipe: "lararium" });
    expect(containerArgs(args({ bag: " sd m " }), "meme project", "write")).toEqual({ recipe: "default", bag: "sd m" });
    expect(containerArgs(args({ recipe: "lararium", bag: "sdm" }), "meme project")).toEqual({ recipe: "lararium", bag: "sdm" });
  });

  test("ONE SHORE: realm= names no container; the bag reads as a layer of the named wiki alone", () => {
    expect(containerArgs(args({ bag: "lararium", realm: "a".repeat(64) }), "meme project")).toEqual({ recipe: "default", bag: "lararium" });
    expect(containerArgs(args({ realm: "a".repeat(64) }), "meme project")).toEqual({ recipe: "default" });
  });

  test("an address that names a place, or a wiki whole, sends no recipe beside it, malformed places included; a title here sends the default", () => {
    for (const title of ["lar://herm/x", "lar://iris@/x", "forge:lar:///x", "lar:///", "lar://herm/#Room 4", "lar://my.wiki/x", "Kahu:lar://notes/x"]) expect(containerArgs(args(), "get", "read", title), title).toEqual({});
    for (const title of ["lar:///x", "lar:///#Room 4", "Room 4", "$:/config/x", "lar:///Foo/x"]) expect(containerArgs(args(), "get", "read", title), title).toEqual({ recipe: "default" });
  });
});

describe("engineContainerArgs", () => {
  test("★ naming no wiki runs in the worn face's daemon wiki (recipe default); a named recipe rides as named ★", () => {
    expect(engineContainerArgs(args(), "wiki render")).toEqual({ recipe: "default" });
    expect(engineContainerArgs(args({ recipe: "lararium" }), "wiki render")).toEqual({ recipe: "lararium" });
  });

  test("a bag refuses wiki-not-anchored and names the calls that read and write one bag", () => {
    const read = refusal(() => engineContainerArgs(args({ bag: "lararium" }), "wiki render"));
    expect(read).toMatchObject({ code: "wiki-not-anchored" });
    expect(read.message).toContain("`lares get title=<title> bag=<slug>`");
    expect(read.message).toContain("`lares get meme=true bag=<slug>`");
    const write = refusal(() => engineContainerArgs(args({ bag: "lararium" }), "wiki render", "write"));
    expect(write.message).toContain("`lares put title=<title> bag=<slug> because=<reason>` · `lares delete title=<title> bag=<slug> because=<reason>`");
  });

});

test("the CLI reads the shared address table: a word that names a place rides alone, a malformed one too, and a title here sends the default", () => {
  const sent = (title: string) => containerArgs(args(), "get", "read", title);
  for (const { word, place } of ADDRESSES) expect(sent(word), word).toEqual(Object.values(place).some((part) => part !== null) ? {} : { recipe: "default" });
  for (const [word] of REFUSED) expect(sent(word), word).toEqual({});
  for (const word of PLAIN) expect(sent(word), word).toEqual({ recipe: "default" });
});
