/**
 * unseated-pages — A PAGE WHOSE FACE HAS NO SEAT HERE YET stands on the herm, and hears once its own wiki can open.
 *
 * A face joined on another device waits for its circle to seat this one; until then its daemon wiki begins no layer, so the vessel
 * refuses the page's ask and the page falls to the herm. The seat arrives as news to the face's own hive. This keeper hears it and tells
 * that page once, after the herm stands there: the person reloads when they choose, and nothing they read or type gets cut off.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/page-island
 */
import type { EndableWait } from "@lararium/mesh/nalu";

export interface UnseatedPagesPorts {
  /** Hear the seat of that face land, once; answers the hand that stops hearing. */
  readonly onSeated: (atomKey: string, hear: () => void) => () => void;
  /** Tell one page that its own wiki can open. */
  readonly tell: (session: string) => void;
  /** The waits changed. */
  readonly moved: () => void;
}

export function unseatedPages(ports: UnseatedPagesPorts) {
  interface Waiting { readonly key: string; stands: boolean; seated: boolean; off: () => void }
  const pages = new Map<string, Waiting>();
  const drop = (session: string): void => {
    const page = pages.get(session);
    if (!page) return;
    pages.delete(session); page.off(); ports.moved();
  };
  const settle = (session: string): void => {
    const page = pages.get(session);
    if (!page?.seated || !page.stands) return;
    drop(session); ports.tell(session);
  };
  return {
    /** This page's face had no seat at its ask. */
    wait(session: string, atomKey: string): void {
      drop(session);
      const page: Waiting = { key: atomKey, stands: false, seated: false, off: () => {} };
      pages.set(session, page);
      const off = ports.onSeated(atomKey, () => { if (pages.get(session) !== page) return; page.seated = true; ports.moved(); settle(session); });
      if (pages.get(session) === page) page.off = off; else off();
      ports.moved();
    },
    /** The herm stands in this page, so a word can reach its person. */
    stood(session: string): void { const page = pages.get(session); if (page) { page.stands = true; settle(session); } },
    /** The page left, or its own wiki stands. */
    left: drop,
    /** One wait per face, however many of its tabs wait. */
    waits: (): EndableWait[] => [...new Set([...pages.values()].filter((page) => !page.seated).map((page) => page.key))].map((key) => ({
      wait: `face-unseated/${key.replace(/^0x/, "").slice(0, 12)}`,
      waitsOn: "the vessel to seat this page's face",
      blocker: null,
      ends: "the page stays on the herm and hears nothing when the face sits; a reload asks again",
      end: () => { for (const [session, page] of [...pages]) if (page.key === key) drop(session); return { stays: "herm" }; },
    })),
  };
}
