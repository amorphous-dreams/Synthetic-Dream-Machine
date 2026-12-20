/** A miss says what stands beneath the address and near it, read from titles alone. */
import { describe, expect, test } from "vitest";
import { missWords } from "@lararium/mesh/wiki-title";
import { missOf } from "../src/miss.js";

const HOME = "lar:///ha.ka.ba";
const TITLES = [`${HOME}/lares/api/pono/meme`, `${HOME}/lares/api/pono/meme#/head`, `${HOME}/lares/api/mu`, `${HOME}/lares/docs/x`, `${HOME}/lares2/y`, "Room 4", "lar:///notes/x"];

describe("a miss names its kind, what stands beneath and what stands near", () => {
  test("RED: nothing at the address and nothing beneath", () => {
    expect(missOf(`${HOME}/absent`, TITLES)).toEqual({ kind: "nothing-here" });
    expect(missWords(`${HOME}/absent`, missOf(`${HOME}/absent`, TITLES))).toBe(`no meme/tiddler at ${HOME}/absent in this copy`);
  });

  test("RED: what stands beneath answers as the next path segments, each once, a slash at the end or none; a longer word never counts", () => {
    for (const asked of [`${HOME}/lares`, `${HOME}/lares/`]) expect(missOf(asked, TITLES), asked).toEqual({ kind: "beneath-only", beneath: { count: 2, names: ["api", "docs"] } });
    expect(missWords(`${HOME}/lares`, missOf(`${HOME}/lares`, TITLES))).toBe(`no meme/tiddler at ${HOME}/lares in this copy; 2 memes/tiddlers beneath: api · docs`);
    expect(missWords(`${HOME}/lares/api/pono`, missOf(`${HOME}/lares/api/pono`, TITLES))).toBe(`no meme/tiddler at ${HOME}/lares/api/pono in this copy; 1 meme/tiddler beneath: meme`);
    // A slot whose root left stands beneath that root.
    expect(missOf("lar:///a.b.c/gone", ["lar:///a.b.c/gone#/head", "lar:///a.b.c/gone#/head/deep"])).toMatchObject({ beneath: { count: 1, names: ["#/head"] } });
  });

  test("RED: the number counts the segments: every one listed while they fit, and a mark where the list runs on", () => {
    for (const n of [1, 2, 8, 9, 40]) {
      const miss = missOf("lar:///a.b.c/x", Array.from({ length: n }, (_, i) => [`lar:///a.b.c/x/s${i}/one`, `lar:///a.b.c/x/s${i}/two`]).flat());
      expect(miss.beneath!.count).toBe(n);
      expect(miss.beneath!.names.length).toBe(Math.min(n, 32));
      const said = missWords("x", miss).split("beneath: ")[1]!.split(" · ");
      expect(said.length, `${n}`).toBe(n <= 8 ? n : 9);
      expect(said.at(-1) === "…", `${n}`).toBe(n > 8);
    }
  });

  test.each([
    ["a three-term root further along the path", "lar:///kahu/ha.ka.ba/lares/api/mu", [`${HOME}/lares/api/mu`]],
    ["a plain title of these letters", "lar:///room%204", ["Room 4"]],
    ["the same path under the home root", "lar:///lares/api/mu", [`${HOME}/lares/api/mu`]],
    ["the same path under the home root, off another root", "lar:///breach.watch.fires/lares/api/mu", [`${HOME}/lares/api/mu`]],
    ["an address that stands only as what rests beneath it", "lar:///lares", [`${HOME}/lares`]],
    ["a word before a colon, over a full title that ends so", "todo:api/mu", [`${HOME}/lares/api/mu`]],
  ])("RED: near: %s", (_why, asked, near) => {
    expect(missOf(asked, TITLES).near).toEqual(near);
    expect(missWords(asked, missOf(asked, TITLES))).toBe(`no meme/tiddler at ${asked} in this copy; near it: ${near.join(" · ")}`);
  });
});
