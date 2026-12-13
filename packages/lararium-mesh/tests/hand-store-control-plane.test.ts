import { describe, expect, test } from "vitest";
import { PROJECTION_FILTER_TEXT, projectionWithheld } from "../src/projection-filter.js";

describe("hand store title placement", () => {
  test("a hand store title follows its resting layer into the projection", () => {
    const title = "$:/lares/hand/house-cap";
    expect(projectionWithheld(title)).toBe(false);
    expect(PROJECTION_FILTER_TEXT.base).not.toContain("hand-store");
  });
});
