/**
 * THE RECORD PORT CARRIES THE FACE STORY (face-story). The node island's handler (`localFilter`) and the browser glass's mirror
 * (`glassLocalTitle`) keep the LOCAL layout's `$:/StoryList` and `$:/HistoryList` on their own vessel, and both carry the FACE
 * layout's `$:/lares/story/face` and `$:/lares/history/face`, so a Lares's write on the node page reaches the glass's face river.
 * The layout switch `$:/layout` rides the port to the island, whose cascade rests it in the island's own temp layer.
 */
import { describe, expect, test } from "vitest";
import { localFilter } from "../src/record-port-projection.js";
import { glassLocalTitle } from "../src/glass-port-adaptor.js";

describe("the port's two ends agree on each layout's story titles", () => {
  test("the local layout's titles stay local at both ends; the face layout's ride at both ends", () => {
    for (const title of ["$:/StoryList", "$:/HistoryList"]) {
      expect(localFilter(title), title).toBe(true);
      expect(glassLocalTitle(title), title).toBe(true);
    }
    for (const title of ["$:/lares/story/face", "$:/lares/history/face", "$:/layout"]) {
      expect(localFilter(title), title).toBe(false);
      expect(glassLocalTitle(title), title).toBe(false);
    }
  });
});
