import { expect, test } from "vitest";
import { DAEMON, PERSONAL, rig } from "./door-rig.js";

test("a name in the reader's own book lands in the private layer, by the page and by the put door; a plain note beside it lands where saves land", async () => {
  const r = await rig({ as: "names-private", personal: true, shore: true });
  const DOOR = "$:/lares/names/ab12", PAGE = "$:/lares/names/cd34";
  await r.put({ title: DOOR, text: "Mara" });
  await r.put({ title: "Plain note", text: "words" });
  r.wiki.addTiddler({ title: PAGE, text: "Friend" });
  await new Promise((resolve) => setTimeout(resolve, 0));
  await r.landed();
  const at = async (title: string): Promise<unknown[]> => [await r.layer(PERSONAL, title), await r.layer(DAEMON, title)];
  expect({ door: await at(DOOR), page: await at(PAGE), note: await at("Plain note") }).toEqual({ door: ["Mara", null], page: ["Friend", null], note: [null, "words"] });
});
