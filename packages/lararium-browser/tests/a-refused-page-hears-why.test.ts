/** A page whose wiki the vessel refuses hears the vessel's own reason, so the sentence it shows names the cause; an end with no reason keeps its plain words. */
import { expect, test } from "vitest";
import { pageIslandBody, standPageIsland } from "../src/page-island.js";

test.each([["working-layer-absent: this vessel holds no working layer of daemon for this page yet", "working-layer-absent: this vessel holds no working layer of daemon for this page yet"], [undefined, "the vessel ended this page's island"]])("ended with %s, the page hears %s", async (why, heard) => {
  const { port1, port2 } = new MessageChannel(), ends: string[] = [];
  const body = pageIslandBody(port2, null), standing = standPageIsland({ port: port1, ended: () => { ends.push("ended"); } });
  body.terminate(why);
  await expect(standing).rejects.toThrow(heard);
  expect(ends).toEqual(["ended"]);
});
