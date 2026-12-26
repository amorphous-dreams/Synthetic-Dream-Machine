/**
 * wikis-beside-ports — one record port per wiki that stands beside the face, each on a transport of its own.
 *
 * The page's first transport serves the face's own wiki (`entry.ts`). Every wiki the person opens beside it takes another
 * transport with a binding of its own, placed through the same vessel doors under that wiki's word, so its records cross by the
 * record port alone and never touch the face's road. This module makes those transports and routes the vessel's replies to
 * them by binding; `standWikisBeside` (`@lararium/tw5/page`) seats the store and the port adaptor on each.
 *
 * The adaptor on each road opens its own lost port again, so every message reaches it as it came.
 */
import type { PortPlacement } from "@lararium/mesh/port-lease";
import type { BesidePort, GlassJournal } from "@lararium/tw5/page";
import { makePortTransport } from "../port-transport.js";

/** The vessel doors a wiki's port needs: the three the face's transport already uses, and the wake. */
export interface WikiPortVessel {
  place(surface: string, binding: string, msg: unknown): PortPlacement;
  close(binding: string): void;
  /** Wake the wiki in the vessel: null once it stands, else why it stays shut. */
  openWiki(surface: string): Promise<string | null>;
}

export interface WikiPortsOptions {
  /** The vessel that stands under the tab now, or null while none does. */
  readonly vessel: () => WikiPortVessel | null;
  /** Who writes (the worn face's did). */
  readonly actor: () => string;
  /** Where a wiki's unanswered writes rest for a later page (`unsent-writes.ts`); absent, or where it answers nothing, they rest in memory alone. */
  readonly journal?: (word: string) => GlassJournal | undefined;
  readonly mint?: () => string;
}

/** Make the ports for the wikis beside the face. Spread `options` into `standWikisBeside`; feed `deliver` and `rebound` from the boot's events. */
export function makeWikiPorts(opts: WikiPortsOptions) {
  const mint = opts.mint ?? (() => crypto.randomUUID());
  const roads = new Map<string, ReturnType<typeof makePortTransport>>();
  const port = (word: string): BesidePort => {
    roads.get(word)?.close();
    const road = makePortTransport({
      doors: {
        place: (surface, binding, msg) => opts.vessel()?.place(surface, binding, msg) ?? { ok: false, reason: "vessel-absent" },
        close: (binding) => opts.vessel()?.close(binding),
      },
      surface: () => word, mint,
    });
    roads.set(word, road);
    const portId = mint();
    const journal = opts.journal?.(word);
    return {
      portId, wikiUri: word, actor: opts.actor(), width: "full", ...(journal ? { journal } : {}),
      transport: {
        send: (message) => road.send(message),
        onMessage: (listener) => road.onMessage((message) => listener(message as never)),
      },
    };
  };
  return {
    /** The three doors `standWikisBeside` asks. */
    options: {
      port,
      wake: (word: string): Promise<string | null> => { const vessel = opts.vessel(); return vessel ? vessel.openWiki(word) : Promise.resolve("vessel-absent"); },
      released: (word: string): void => { roads.get(word)?.close(); roads.delete(word); },
    },
    /** A reply from the vessel: it reaches the wiki whose binding it names. True where one took it. */
    deliver(binding: string, msg: unknown): boolean {
      for (const road of roads.values()) if (road.binding === binding) { road.deliver(msg); return true; }
      return false;
    },
    /** Another vessel stands under the tab: every wiki's port opens again on it. */
    rebound(reason: string): void { for (const road of roads.values()) road.deliver({ type: "transport:rebound", reason }); },
    bindings: (): string[] => [...roads.values()].map((road) => road.binding),
  };
}
