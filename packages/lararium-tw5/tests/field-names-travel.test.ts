import { expect, test } from "vitest";
import { doorOver, MEME, memeText, rig } from "./door-rig.js";
import { rootMetaFence } from "@lararium/memetic-frame";
import { readMeme, wikiMemeSink } from "../src/place-meme.js";
import { alignMetaTomlColumns } from "../src/meme-normalize.js";

test.each(["$mood", "two words", "dot.ted", "a/b", "ʻōlelo", 'says "hi"', "back\\slash", "#x", "lar:///t/f"])("a field named %s reaches a meme's file and reads back", async (name) => {
  const { opts, wiki } = await rig({ relink: true });
  const door = doorOver(opts);
  await door.put({ title: MEME, text: memeText(["a"]) });
  expect(await door.put({ title: MEME, fields: { [name]: "blue" } })).toMatchObject({ decision: "put", changed: [name] });
  const { text } = (await readMeme(MEME, wikiMemeSink(wiki as never)))!;
  const body = rootMetaFence(text)!.body;
  expect(alignMetaTomlColumns(body)).toBe(body);

  await door.del({ title: MEME, family: true });
  expect(await door.put({ title: MEME, text })).toMatchObject({ decision: "put", created: true });
  expect(wiki.getTiddler(MEME)!.fields[name]).toBe("blue");
});
