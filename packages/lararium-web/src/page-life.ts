/**
 * The page's life signals, fed to the vessel. The page alone reads its `document` and its own `pagehide`; the vessel reads
 * only what this feed hands it (the lift's `page:life`), so its modules run on any thread.
 */
import type { PageLife, PageLifeFeed } from "@lararium/browser/page";

/** Subscribe a vessel listener to a page's hide and leave: a hidden page answers `hidden`, a page seen again `visible`, a leaving one `pagehide`. */
export function pageLifeOf(page: EventTarget, doc: EventTarget & { readonly visibilityState: string }): PageLifeFeed {
  return (listener: (life: PageLife) => void) => {
    const onVisibility = (): void => { if (doc.visibilityState === "hidden") listener("hidden"); else if (doc.visibilityState === "visible") listener("visible"); };
    const onHide = (): void => listener("pagehide");
    doc.addEventListener("visibilitychange", onVisibility);
    page.addEventListener("pagehide", onHide);
    return () => { doc.removeEventListener("visibilitychange", onVisibility); page.removeEventListener("pagehide", onHide); };
  };
}
