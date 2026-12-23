/**
 * A MIRROR MATCHER MUST ANSWER THE URIs THE MINTERS PRODUCE.
 *
 * This projection took a prefix that no minted URI could ever carry, so it answered `null` for
 * every input — and `null` is also the honest answer for "this URI names no mirror". A wrong matcher and
 * an absent mirror are indistinguishable from the outside, which is why nothing noticed: the function
 * has no caller yet, and the shore they publish would have handed its first caller silence.
 *
 * So the claim under test is REACHABILITY, not formatting: feed the matcher a URI built by the repo's own
 * minter and require a non-null answer. A prefix that drifts from the minter fails here loudly.
 */

import { describe, test, expect } from "vitest";
import { laresMirrorRelPath } from "../src/mirror-paths.js";
import { LARARIUM_DOC_URI, bagUri } from "../src/lar-uris.js";

describe("the mirror matchers answer minted URIs", () => {
  test("★ the lares projection reaches a URI its own minter produced ★", () => {
    const uri = `${LARARIUM_DOC_URI}/docs/pono/meme.mem`;
    // REACHABILITY IS THE CLAIM. The exact tail formatting is a separate contract this file does not
    // establish, and asserting it here would bind the matcher to a shape nobody has ruled on.
    expect(laresMirrorRelPath(uri)).not.toBeNull();
    expect(laresMirrorRelPath(uri)).toContain("docs/pono/meme");
  });

  test("a URI of ANOTHER bag still answers null — the matcher stays specific", () => {
    // The reachability claim must not be bought by matching everything.
    expect(laresMirrorRelPath(`${bagUri("sdm")}/docs/pono/meme.mem`)).toBeNull();
  });

  test("a non-lar string answers null rather than throwing", () => {
    expect(laresMirrorRelPath("bags/lararium/x.mem")).toBeNull();
    expect(laresMirrorRelPath("")).toBeNull();
  });
});
