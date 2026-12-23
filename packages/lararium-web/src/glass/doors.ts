import type { GlassDoor } from "@lararium/tw5/glass";
import type { LarServiceKind } from "@lararium/mesh/lar-camera";
import { PAGE_DOORS } from "../page-doors.js";
import { routeFragment } from "../route-hash.js";

export { routeFragment };

/** What the mirror's `route` door moves: the surface owns the address and the mirror's own life, never TW5's hash handling. */
export interface MirrorRoute {
  /** Boot the mirror afresh from a new handoff (stock's "refresh the page"): the page stays, the engine goes and comes back. */
  reload(): void | Promise<void>;
  /** Walk this pane to another wiki at one of its titles; a wiki that stays shut throws why. */
  open?(wiki: string, title: string): Promise<void>;
}

/**
 * THE MIRROR'S HOST DOORS (`d3-glass-lane#/the-doors`). The mirror's engine runs on the page, so an ask reaches the page's own
 * door in the task of the person's act and the browser's transient activation gates it; no token crosses a thread. One act asks
 * one door, and every ask settles once: `ok`, or the named refusal the engine paints on the alert rail.
 *
 *   clipboard · download · print · fullscreen · open-external   the page's own doors (`page-doors.ts`), shared with the floor.
 *   route   `reload` boots the mirror afresh; `open` walks the pane to another wiki and answers in words where that wiki stays shut; `permalink` and `permaview` hand the link to the clipboard (the address bar belongs to
 *           the surface, and its fragment already carries the floor's own words).
 *   open-surface   no second surface opens from this page yet: `page-action-unavailable`.
 */
export function makeMirrorDoor(opts: { host: HTMLElement; route: MirrorRoute; story: () => readonly string[];
  /** How a title reads outside this glass (its wiki carried in); absent, the title rides as written. */
  address?: (title: string) => string;
  doors?: Partial<Record<LarServiceKind, (args: Record<string, string | number | boolean>, host: HTMLElement) => void | Promise<void>>> }): GlassDoor {
  const doors = { ...PAGE_DOORS, ...(opts.doors ?? {}) };
  const link = (fragment: string): string => `${location.href.split("#")[0]}${fragment}`;
  return {
    ask(kind, args, settle) {
      let settled = false;
      const once = (status: string): void => { if (!settled) { settled = true; settle(status); } };
      const run = async (): Promise<void> => {
        if (kind === "route") {
          const action = String(args["action"] ?? "");
          if (action === "reload") { await opts.route.reload(); return; }
          if (action === "open" && opts.route.open) {
            await opts.route.open(String(args["wiki"] ?? ""), String(args["title"] ?? "")).catch((err: unknown) => once(err instanceof Error ? err.message : String(err)));
            return;
          }
          if (action === "permalink" || action === "permaview") {
            const title = String(args["title"] ?? "");
            await doors.clipboard!({ text: link(routeFragment((opts.address ?? ((t: string) => t))(title), action === "permaview" ? opts.story() : null)) }, opts.host);
            return;
          }
          throw new Error(`route names no action: ${action}`);
        }
        const door = doors[kind as LarServiceKind];
        if (!door || kind === "open-surface") throw new Error("no door");
        await door(args, opts.host);
      };
      run().then(() => once("ok"), () => once("page-action-unavailable"));
    },
  };
}
