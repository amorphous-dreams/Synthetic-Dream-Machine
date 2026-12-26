/**
 * The browser vessel's make-it-loud leg (open-browser-vessel): warnDroppedBrowserAlert, a wiki-alert with no live target and no
 * durable mailbox, must SPEAK (the browser's only observability floor is the console), never vanish invisibly. A lost catalog's
 * loud re-founding stands with mesh's `catalog-boot` law.
 */
import { describe, it, expect } from "vitest";
import { warnDroppedBrowserAlert } from "../src/open-browser-vessel.js";

describe("warnDroppedBrowserAlert", () => {
  it("surfaces the dropped alert with its slug, reason, message and cause", () => {
    const seen: string[] = [];
    warnDroppedBrowserAlert("home-wiki", "Disk ward refused a write", "disk-ward", "unmounted-no-mailbox", (m) => seen.push(m));
    expect(seen).toHaveLength(1);
    expect(seen[0]).toContain("DROPPED (unmounted-no-mailbox)");
    expect(seen[0]).toContain("home-wiki");
    expect(seen[0]).toContain("Disk ward refused a write");
    expect(seen[0]).toContain("disk-ward");
  });

  it("omits the cause suffix cleanly when absent", () => {
    const seen: string[] = [];
    warnDroppedBrowserAlert("w", "msg", undefined, "raced-cold", (m) => seen.push(m));
    expect(seen[0]).not.toContain("cause:");
  });
});
