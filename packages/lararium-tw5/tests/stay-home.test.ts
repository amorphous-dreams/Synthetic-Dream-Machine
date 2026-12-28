/** Projection and door predicates share protected titles while live UI state reaches the door. */
import { describe, test, expect } from "vitest";
import { ALERT_READS, staysHome, withheldFromDoor } from "../src/stay-home.js";

describe("the projection and door predicates", () => {
  test("RED: a listed title holding a single ] stays whole", () => {
    expect(ALERT_READS["meme-orphan"]!.names("", { orphans: "[[a ] b]] c" })).toEqual(["a ] b", "c"]);
  });
  test("RED: temp, state, the volatile VM plane, control and secret homes and cap/** stay home; a plain title and a lar: meme leave", () => {
    for (const title of ["$:/temp/lares/alert/x", "$:/state/popup/y", "lar:///lararium.local.vm/verbs/r1", "$:/lares/hand/house-cap"]) expect(staysHome(title), title).toBe(true);
    for (const title of ["Note 01", "lar:///ha.ka.ba/lares/api/pono/meme"]) expect(staysHome(title), title).toBe(false);
    for (const title of ["$:/state/lares/x", "$:/status/x", "$:/StoryList", "$:/HistoryList"]) expect(withheldFromDoor(title), title).toBe(false);
    for (const title of ["$:/temp/lares/secret", "$:/info/browser/x", "$:/lares/hand/house-cap", "lar:///lararium.local.vm/verbs/r1", "lar:///ha.ka.ba/bags/secret/x", "lar:///ha.ka.ba/bags/daemon/cap/x"]) expect(withheldFromDoor(title), title).toBe(true);
  });
});
