/**
 * wait-glass — the glass's one surface for the vessel's wait board: every wait a person may end, listed as it stands, each
 * naming what it waits on, its blocker where it reads one, the outcome its end lands, and the console line that ends it
 * (`lares("vessel", "end", …)`). The list leaves the page once every wait settles. The glass names the end; the console door
 * holds it, so one door ends every wait.
 */
import { waitWords, type StandingWait } from "@lararium/mesh/nalu";

/** One wait as the glass words it, with the console call that ends it. */
export interface WaitGlassLine { readonly wait: string; readonly text: string; readonly endCall: string }

export function waitGlassLines(waits: readonly StandingWait[]): WaitGlassLine[] {
  return waits.map((w) => ({
    wait: w.wait,
    text: `${w.wait} waits on ${w.waitsOn}${w.blocker ? ` (${w.blocker})` : ""}; its end: ${w.ends}`,
    endCall: `lares(${["vessel", "end", ...waitWords(w.wait)].map((word) => JSON.stringify(word)).join(", ")})`,
  }));
}

/** Paint the board onto the page: `data-lar-waits` on the root carries the count, `#lar-waits` the list while any stands. */
export function paintWaits(doc: Document, waits: readonly StandingWait[]): void {
  doc.documentElement.dataset["larWaits"] = String(waits.length);
  let list = doc.getElementById("lar-waits");
  if (waits.length === 0) { list?.remove(); return; }
  if (!list) {
    list = doc.createElement("aside");
    list.id = "lar-waits";
    list.setAttribute("aria-label", "waits a person may end");
    list.setAttribute("aria-live", "polite");
    doc.body.append(list);
  }
  const heading = doc.createElement("p");
  heading.textContent = "The vessel stands waiting; the console door ends each wait by your word:";
  const items = doc.createElement("ul");
  for (const line of waitGlassLines(waits)) {
    const item = doc.createElement("li");
    item.dataset["larWait"] = line.wait;
    const words = doc.createElement("span");
    words.textContent = line.text;
    const call = doc.createElement("code");
    call.textContent = line.endCall;
    item.append(words, " — ", call);
    items.append(item);
  }
  list.replaceChildren(heading, items);
}
