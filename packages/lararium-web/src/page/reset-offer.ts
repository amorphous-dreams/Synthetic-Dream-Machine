/**
 * reset-offer — THE WAY BACK TO THE FLOOR where the house could not stand (lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-reset).
 *
 * The boot page's quiet last button stands only while a boot ended short, beneath "Try again". Its press paints the reset ask, which
 * says what this browser would lose; the ceremony document asks for the confirmation and burns. Nothing here burns, and a boot
 * that tries again or stands takes the button away, and the ask with it.
 *
 * EVERY PAGE HEARS THE CEREMONY (`reset-tab.ts`), the one that asked and any other tab whose house stands well.
 */
import { paintResetAsk, settleCeremonyAsk, standingAsks } from "../ceremony-page.js";
import { RESET_CHANNEL } from "../ceremony-protocol.js";
import { forgetResetAsk, originAskLocks, originAskRecord, resetAskHeld } from "../ceremony/reset-core.js";
import { standResetTab } from "../reset-tab.js";

export interface ResetOfferPorts {
  readonly button: () => HTMLButtonElement | null;
  /** End this tab's vessel and its keeper. */
  readonly standDown: () => void;
  readonly say: (words: string) => void;
}

export function standResetOffer({ button, standDown, say }: ResetOfferPorts): (shown: boolean) => void {
  let asked: string | null = null;
  button()?.addEventListener("click", () => { asked = paintResetAsk(document); });
  if (typeof BroadcastChannel === "function") {
    const channel = new BroadcastChannel(RESET_CHANNEL);
    standResetTab({
      listen: (listener) => { channel.addEventListener("message", (event: MessageEvent) => { listener(event.data); }); },
      standDown, say, reload: () => { location.reload(); },
      session: (() => { try { return sessionStorage; } catch { return null; } })(),
      record: originAskRecord(), held: (askId) => resetAskHeld(originAskLocks(), askId),
      settle: (askId) => { settleCeremonyAsk(document, askId); },
      shows: (askId) => standingAsks(document).some((ask) => ask.kind === "reset" && ask.askId === askId),
    });
  }
  return (shown) => {
    const at = button();
    if (at) at.hidden = !shown;
    if (!shown && asked !== null) { forgetResetAsk(originAskRecord(), asked); settleCeremonyAsk(document, asked); asked = null; }
  };
}
