/**
 * entry — the served page's one script.
 *
 * It boots this tab's vessel (`vessel-boot.ts`), opens one record port on the wiki the vessel shows first (the herm), and stands
 * ONE stock TiddlyWiki engine over this document from that port's handoff (`stand-page.ts`). The page shell
 * (`lar:///ha.ka.ba/lararium/tw5/ui/page-shell`) carries a splash inside `tc-remove-when-wiki-loaded`; the core's own `render`
 * startup removes it when the wiki paints.
 *
 * WHAT THE PAGE SHOWS BEFORE THE WIKI STANDS: the splash, and where the vessel asks the person (an unlock, a place card), the
 * ceremony's own notice (`ceremony-page.ts`), since no vessel under custody opens without it. Every other reading of the boot
 * rests on `window.lares.boot` (`state()`, `on()`), for a tiddler surface to read later.
 */
import { paintCeremonyAsk, settleCeremonyAsk } from "../ceremony-page.js";
import { makePortTransport } from "../port-transport.js";
import { bootVessel } from "./vessel-boot.js";
import { standPage } from "./stand-page.js";

const boot = bootVessel();
const house = ((window as unknown as { lares?: Record<string, unknown> }).lares ??= {});
house["boot"] = boot;

let transport: ReturnType<typeof makePortTransport> | null = null;
/** A reading for a surface or a walk: how many port messages of each type the vessel's reply door carried to this page. */
const heard: Record<string, number> = {};
house["portHeard"] = heard;
/** The splash's own line: the boot's latest word, in the shell's splash where it stands. */
const say = (text: string, tone: "info" | "err" = "info"): void => {
  const line = document.querySelector<HTMLElement>(".tc-remove-when-wiki-loaded [data-lar-boot-line]");
  if (line) { line.textContent = text; line.dataset["tone"] = tone; }
};

boot.on((event) => {
  if (event.kind === "phase") say(event.phase);
  else if (event.kind === "ended") say(event.why, "err");
  else if (event.kind === "ask") paintCeremonyAsk(document, event.ask, { broker: event.broker, port: event.port, refused: event.refused });
  else if (event.kind === "ask-settled") settleCeremonyAsk(document, event.askId);
  // The vessel's reply door feeds the page's one transport, for its own binding alone.
  else if (event.kind === "port-message") {
    const type = String((event.msg as { type?: unknown } | null)?.type ?? "untyped");
    heard[type] = (heard[type] ?? 0) + 1;
    // The handoff's progress, in the splash's own line: the snapshot arrives in chunks, and a large wiki takes many.
    const chunk = event.msg as { i?: unknown; n?: unknown };
    if (type === "port:snapshot" && house["page"] === undefined && typeof chunk.i === "number" && typeof chunk.n === "number") say(`reading the wiki: ${chunk.i} of ${chunk.n}`);
    if (transport !== null && event.binding === transport.binding) transport.deliver(event.msg);
  }
});

void boot.stood.then(async (stood) => {
  const wiki = stood.activeWikiId;
  say(`asking the vessel for ${wiki}'s boot set`);
  const names = await stood.vessel.mirrorInputs(wiki);
  if (!names) throw new Error(`the vessel names no boot set for ${wiki}`);
  say(`waiting on ${wiki}'s handoff`);
  transport = makePortTransport({ doors: stood.vessel.ports, surface: () => wiki });
  const port = transport;
  const page = await standPage({
    names, wikiUri: wiki, actor: stood.did,
    transport: {
      send: message => port.send(message),
      onMessage: listener => port.onMessage(message => { if (message.type.startsWith("port:")) listener(message as never); }),
    },
  });
  house["page"] = page;
}).catch((error: unknown) => {
  const why = error instanceof Error ? error.message : String(error);
  console.error(`[page] the wiki did not stand: ${why}`);
  say(`the wiki did not stand: ${why}`, "err");
});
