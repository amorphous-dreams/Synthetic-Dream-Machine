/**
 * stand-page — the page's whole stand over one record port: the handoff, then the stock engine.
 *
 * A server hands a browser its store and the browser boots from it. Here the vessel's island hands the port its boot set
 * (`port:boot`: the engine blob, then each plugin blob) and its records (`port:snapshot`); the page verifies each blob against
 * the CID the vessel named and boots ONE stock TiddlyWiki engine from exactly that (`@lararium/tw5/page`). The page reads no
 * store of its own.
 */
import { glassPortOpen, makeBootHandoff, standStockPage, type GlassBootNames, type GlassJournal, type GlassTransport } from "@lararium/tw5/page";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";

/** How many times a boot asks afresh when the island answers an open with a reset, before it names the reason. */
const BOOT_RESETS = 3;

export interface StandPageOptions {
  /** The page's road to the vessel's island for this wiki. */
  readonly transport: GlassTransport;
  /** The CIDs the vessel names for this wiki's boot set. */
  readonly names: GlassBootNames;
  /** The word the wiki answers to (the vessel's surface name for it). */
  readonly wikiUri: string;
  readonly actor: string;
  /**
   * End a handoff that waits on a vessel that left (this tab's owner closed mid-handoff). Honoured until the engine starts to
   * boot; from `booting` on the stand runs to its end, since one document takes one engine.
   */
  readonly signal?: AbortSignal;
  /** The page's own plugin, preloaded beside the boot set; `localTitles` keeps them off the port. */
  readonly pageWiki?: readonly Record<string, unknown>[];
  readonly localTitles?: readonly string[];
  /** The handoff arrived whole and the engine starts to boot over the document. */
  readonly booting?: () => void;
  /** Where this wiki's unanswered writes rest for a later page (`unsent-writes.ts`). */
  readonly journal?: GlassJournal;
}

type Message = Parameters<Parameters<GlassTransport["onMessage"]>[0]>[0];

/** Stand the page's engine on `wikiUri`. Rejects by name where the handoff or the engine refuses. */
export async function standPage(options: StandPageOptions): ReturnType<typeof standStockPage> {
  for (let attempt = 1; ; attempt++) {
    const portId = crypto.randomUUID();
    const local = options.localTitles?.length ? { localFilter: [...options.localTitles] } : {};
    const hand = makeBootHandoff(options.names, portId, sha256HexBytesSync);
    let forward: ((message: Message) => void) | null = null;
    let whole = false;
    let reset: string | null = null;
    let gone: string | null = null;
    let wake = (): void => {};
    const arrived = new Promise<void>(resolve => { wake = resolve; });
    const off = options.transport.onMessage(message => {
      if (forward) { forward(message); return; }
      // An island that cannot serve this open says so by a reset: the boot asks afresh, then names the reason.
      if (message.type === "port:reset" && !whole) { reset = String((message as { reason?: unknown }).reason ?? "unnamed"); wake(); return; }
      // A vessel that refuses the open says so as the port gone, by name: the stand ends on that name and asks no more.
      const early = message as unknown as Record<string, unknown> & { readonly type: string };
      // A refusal that names ANOTHER port (a close sent for a port of an earlier stand) says nothing of this one.
      const others = typeof early["portId"] === "string" && early["portId"] !== portId;
      if ((early.type === "port:gone" || early.type === "transport:refused") && !whole && !others) { gone = String(early["reason"] ?? "unnamed"); wake(); return; }
      if (early.type.startsWith("transport:")) return;
      if (hand.take(message as never) && !whole) { whole = true; wake(); }
    });
    const quit = (why: string): Error => { off(); options.transport.send({ type: "port:close", portId }); return new Error(why); };
    const sent = options.transport.send(glassPortOpen({ portId, wikiUri: options.wikiUri, actor: options.actor, width: "full", ...local }, true)) as { ok?: boolean; reason?: string } | void;
    if (sent && sent.ok === false) throw quit(sent.reason ?? "port-refused");
    const aborted = new Promise<void>(resolve => { if (options.signal?.aborted) resolve(); else options.signal?.addEventListener("abort", () => resolve(), { once: true }); });
    await Promise.race([arrived, aborted]);
    // The vessel that held this port left, and the one that stands now never knew it: the stand ends with no close to send.
    if (options.signal?.aborted && !whole) { off(); throw new Error("stand-aborted"); }
    if (gone !== null) throw quit(`port-gone:${gone}`);
    if (reset !== null) {
      const failure = quit(`port-reset:${reset}`);
      if (attempt < BOOT_RESETS) continue;
      throw failure;
    }
    // The adaptor takes the road once the engine stands: what arrived while it booted reaches it first, in order.
    const heard = new Set<Parameters<GlassTransport["onMessage"]>[0]>();
    const facade: GlassTransport = {
      send: message => options.transport.send(message),
      // Every listener hears each message in the order it seated (the adaptor first, then the page stand's dirty mark). The adaptor
      // opens a lost port again itself, so the road's own words reach it as they came.
      onMessage(listener) {
        const first = heard.size === 0;
        heard.add(listener);
        if (first) {
          forward = message => { for (const each of [...heard]) each(message); };
          for (const message of hand.later()) listener(message as never);
        }
        return () => { heard.delete(listener); if (heard.size === 0) { forward = null; off(); } };
      },
    };
    options.booting?.();
    try {
      return await standStockPage({ inputs: hand.inputs(), opened: { records: hand.records() }, ...(options.pageWiki ? { pageWiki: options.pageWiki } : {}),
        port: { transport: facade, portId, wikiUri: options.wikiUri, actor: options.actor, width: "full", ...local, ...(options.journal ? { journal: options.journal } : {}) } });
    } catch (error) { throw quit(error instanceof Error ? error.message : String(error)); }
  }
}
