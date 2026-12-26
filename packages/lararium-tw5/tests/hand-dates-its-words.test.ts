import { expect, test } from "vitest";
import { expandMemeRefs } from "../src/deserializer.js";
import { doorOver, MEME, memeText, rig } from "./door-rig.js";

const DATE = /^\d{17}$/;

/** A door over one wiki, and the fields a title rests with. */
async function house() {
  const at = await rig({ relink: true });
  const fieldsOf = (title: string): Record<string, string> => at.wiki.getTiddler(title)!.getFieldStrings() as Record<string, string>;
  return { door: doorOver(at.opts), fieldsOf, at };
}

test("a put dates its words, a save that moves none keeps the date, and a date the writer names wins", async () => {
  const { door, fieldsOf } = await house();
  const title = "lar:///t/dated";
  expect(await door.put({ title, text: "one" })).toMatchObject({ created: true, changed: expect.not.arrayContaining(["modified"]) });
  const first = fieldsOf(title);
  expect([first["created"], first["modified"]]).toEqual([expect.stringMatching(DATE), expect.stringMatching(DATE)]);

  expect(await door.put({ title, text: "one" })).toMatchObject({ decision: "noop" });
  expect(fieldsOf(title)).toEqual(first);

  await door.put({ title, fields: { modified: "20010203040506007" }, text: "two" });
  expect(fieldsOf(title)).toMatchObject({ created: first["created"], modified: "20010203040506007", text: "two" });
  await door.put({ title, text: "three" });
  expect(fieldsOf(title)["modified"]! > "20010203040506007").toBe(true);
});

test("each section of a meme wears its own date, and the base a put answers lets its writer go on", async () => {
  const { door, fieldsOf } = await house();
  await door.put({ title: MEME, text: memeText(["a", "b"]) });
  const still = fieldsOf(`${MEME}#/b`);
  const put = await door.put({ title: `${MEME}#/a`, fields: { modified: "20010203040506007" } });
  expect(put).toMatchObject({ decision: "put" });
  const next = await door.put({ title: `${MEME}#/a`, text: "new words" });
  expect(next).toMatchObject({ decision: "put" });
  expect(fieldsOf(`${MEME}#/a`)["modified"]! > "20010203040506007").toBe(true);
  expect(fieldsOf(`${MEME}#/b`)).toEqual(still);
  expect(await door.put({ title: `${MEME}#/a`, text: "and on", base: String(next["canonicalHash"]) })).toMatchObject({ decision: "put" });
});

test("a meme put new wears one date with its sections, the writer's own where the writer names it", async () => {
  const { door, fieldsOf, at } = await house();
  const date = "20260101000000000", dated = memeText(["a", "b"]).replace("```toml meta\n", `\`\`\`toml meta\ncreated = "${date}"\nmodified = "${date}"\n`);
  expect(dated).toContain(date);
  await door.put({ title: MEME, text: dated });
  for (const title of [MEME, `${MEME}#/a`, `${MEME}#/b`]) expect(fieldsOf(title), title).toMatchObject({ created: date, modified: date });
  // The file says each date once, in the meme's own fence.
  expect(expandMemeRefs((title) => (at.wiki.tiddlerExists(title) ? fieldsOf(title) : undefined), MEME)!.split(date)).toHaveLength(3);
});
