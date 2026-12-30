/**
 * ceremony-page — THE BROKER STANDS ONLY OVER A PAGE IT CONTROLS (browser-vessel-lift slice 4; Gate-and-Glass, Sol 2026-11-06).
 *
 * On a first load the service worker activates before it claims the page: `registration.active` stands while
 * `navigator.serviceWorker.controller` still reads null, and the broker's `clients.matchAll({type:"window"})` reads controlled
 * windows alone, so a want for an uncontrolled page reaches nobody. The page's broker therefore waits on control.
 *
 *   CP1 RED   a first-load page whose worker stands active but has not claimed it: the broker does not stand until
 *             `controllerchange`, and then stands as the page's controller.
 *   CONTROL   a page already controlled stands its broker at once.
 *
 * AN ASK READS AS AN ASK. A boot may ask a person twice in a line (a founding's place card, then its first passphrase), and the
 * ceremony's window closes between the two. The page's notice and its boot status line carry the whole signal that the vessel
 * waits on the person, so each ask names itself on its own button and the status line says who the boot waits on.
 *
 *   CP2 RED   each ask kind's button names that ask; no two kinds share a label.
 *   CP3 RED   while an ask stands, the boot status line says it waits on the person and names the ask; a second ask after the
 *             first settles re-words it; the last settle hands the line back to the boot. The line carries no `warn` or `err`
 *             class (a harness reads those as a verdict).
 *   CONTROL   a page with no broker paints the refusal and no button, and the status line never says it waits on the person;
 *             a status another hand wrote while the ask stood stays as written.
 *
 * THE PAGE SAYS WHICH ASKS STILL STAND. The console door's `vessel read` names every ask the page shows, read off the notices
 * themselves, so a person who missed a second ask reads it by name.
 *
 *   CP4 RED   two asks painted in one boot both read standing, each with its kind; the one whose button was pressed reads
 *             `window-opened`, the other `button-waits`; a refused ask reads `refused` with its name; a settled ask reads absent.
 *
 * THE RESET ASK READS AS AN ASK OF ITS OWN (browser-vessel-lift#/the-reset). The page burns nothing: it paints the ask, and the
 * ask's button opens the ceremony document, which takes the typed confirmation.
 *
 *   CP5 RED   the reset ask's button names the reset and shares its label with no other kind; pressing it opens the ceremony
 *             document at `#reset=<askId>` in a window with no opener; a second reset ask answers the standing one's id and
 *             paints no second notice; the notice reads among the standing asks; "not now" takes it down.
 *   CONTROL   the boot status line never says the boot waits on a reset: the vessel boots on beneath it.
 *   CP6 RED   THE PAGE RECORDS THE RESET ASK IT RAISES, and the ceremony burns for no other (#/the-reset): painting the ask
 *             writes `lares:reset-ask:<id>` to the origin's record; each press writes it again before the ceremony opens;
 *             "not now" forgets it. A page whose storage withholds itself paints the refusal `reset-unrecorded` with no
 *             button to a ceremony that would refuse. CONTROL: a second ask in the same page records nothing new.
 *
 * A TAKEOVER SAYS WHY. A follower tab takes the vessel when the owner tab goes, holding no key.
 *
 *   CP7 RED   that tab's unlock notice leads with why it asks; a plain unlock notice says no such thing.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift
 */
import { expect, test } from "vitest";
import { openResetCeremony, paintCeremonyAsk, paintResetAsk, settleCeremonyAsk, standCeremonyBroker, standingAsks, type CeremonyBroker, type PageAsk } from "../src/ceremony-page.js";
import { resetAskHeld, resetAskStands, type AskRecord } from "../src/ceremony/reset-core.js";

/** The origin's ask record over a plain map. */
function recordOf() {
  const map = new Map<string, string>();
  const record: AskRecord = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => { map.set(k, v); }, removeItem: (k) => { map.delete(k); } };
  return { map, record };
}

function containerOf(active: ServiceWorker, controller: ServiceWorker | null) {
  const listeners = new Set<() => void>();
  const container = {
    controller,
    register: async () => ({ active }),
    ready: Promise.resolve({ active }),
    addEventListener(type: string, l: () => void) { if (type === "controllerchange") listeners.add(l); },
    removeEventListener(type: string, l: () => void) { if (type === "controllerchange") listeners.delete(l); },
  };
  return { container, claim(by: ServiceWorker) { container.controller = by; for (const l of [...listeners]) l(); } };
}
const worker = (name: string) => ({ name, postMessage() {} }) as unknown as ServiceWorker;

test("CP1 RED a first-load page's broker waits on the page's control, then stands as its controller", async () => {
  const sw = worker("broker");
  const c = containerOf(sw, null);
  let stood: unknown = "waiting";
  void standCeremonyBroker({ isSecureContext: true, container: c.container as never }).then((b) => { stood = b; });
  await new Promise((r) => setTimeout(r, 50));
  expect(stood, "an active worker that has not claimed the page stands no broker yet").toBe("waiting");
  c.claim(sw);
  await new Promise((r) => setTimeout(r, 10));
  expect(stood, "the claim stands the broker as the page's controller").toMatchObject({ worker: sw });
});

test("CONTROL a page already controlled stands its broker at once", async () => {
  const sw = worker("broker");
  const c = containerOf(sw, sw);
  await expect(standCeremonyBroker({ isSecureContext: true, container: c.container as never })).resolves.toMatchObject({ worker: sw });
});

test("CP1c RED a newer broker takes the page over: the page speaks to it, never to the one it loaded with, and each change tells", async () => {
  const old = worker("old"), next = worker("next"), c = containerOf(old, old);
  const broker = await standCeremonyBroker({ isSecureContext: true, container: c.container as never }) as Extract<CeremonyBroker, { worker: unknown }>;
  let told = 0;
  broker.renewed(() => { told++; });
  expect(broker.worker).toBe(old);
  c.claim(next);
  expect([broker.worker, told]).toEqual([next, 1]);
  c.container.controller = null;
  expect(broker.worker, "CONTROL: a page between two controllers keeps the last").toBe(next);
});

test("CP1b RED a page whose registration stands active and controls it not (revived after a reset, so no activation claims) asks the worker to claim, and stands", async () => {
  // After a reset's burn, a same-origin window that outlives it keeps the unregistered worker alive; the reloaded page loads
  // uncontrolled, its `register()` revives that registration, and the platform fires no `activate`, so no `controllerchange`
  // arrives by itself. The page asks the active worker for the claim it would otherwise wait on for ever.
  const heard: unknown[] = [];
  let c: ReturnType<typeof containerOf>;
  const sw = { name: "revived", postMessage(msg: unknown) { heard.push(msg); if ((msg as { t?: string }).t === "broker:claim") queueMicrotask(() => c.claim(sw as unknown as ServiceWorker)); } } as unknown as ServiceWorker;
  c = containerOf(sw, null);
  const stood = await Promise.race([
    standCeremonyBroker({ isSecureContext: true, container: c.container as never }),
    new Promise<string>((r) => setTimeout(() => r("still waiting"), 500)),   // instrument bound: the red reads a stand that never comes
  ]);
  expect(stood, "the page stands on the worker it asked to claim").toMatchObject({ worker: sw });
  expect(heard).toEqual([{ t: "broker:claim" }]);
  // CONTROL: a registration still installing (no active worker yet) hears no word; its own activation claims (CP1's wait).
  const installing = containerOf(null as unknown as ServiceWorker, null);
  let later: unknown = "waiting";
  void standCeremonyBroker({ isSecureContext: true, container: installing.container as never }).then((b) => { later = b; });
  await new Promise((r) => setTimeout(r, 30));
  expect(later).toBe("waiting");
  installing.claim(sw);
  await new Promise((r) => setTimeout(r, 10));
  expect(later).toMatchObject({ worker: sw });
});

/** A page as the vessel's boot leaves it: the status line inside the vessel panel, mid-boot. */
function bootPage(): { doc: Document; status: HTMLElement } {
  const doc = document.implementation.createHTMLDocument("vessel");
  doc.body.innerHTML = '<main><div id="vessel"><div class="line"><span class="k">status</span><span class="v" id="status">booting…</span></div></div></main>';
  return { doc, status: doc.getElementById("status")! };
}
const KINDS = ["unlock", "bind-first", "clear", "ward", "card"] as const;
const askOf = (kind: PageAsk["kind"], n = 1): PageAsk => ({ askId: `00000000-0000-4000-8000-00000000000${n}`, kind, act: "boot", words: "" });
const standing = (): Promise<CeremonyBroker> => Promise.resolve({ worker: worker("broker"), renewed() {} });
const doors = (broker: Promise<CeremonyBroker>, refused: string[] = []) => ({ broker, port: () => {}, refused: (r: string) => { refused.push(r); }, open: () => {} });

test("CP2 RED each ask kind names itself on its button, and no two kinds share a label", async () => {
  const labels = new Map<string, string>();
  for (const kind of KINDS) {
    const { doc } = bootPage();
    paintCeremonyAsk(doc, askOf(kind), doors(standing()));
    labels.set(kind, doc.querySelector<HTMLElement>(".ceremony-ask button.ceremony-open")!.textContent ?? "");
  }
  expect(new Set(labels.values()).size, `every kind carries its own label: ${JSON.stringify([...labels])}`).toBe(KINDS.length);
  expect(labels.get("card")).toContain("card");
  expect(labels.get("bind-first")).toContain("first passphrase");
  // CONTROL: the unlock keeps the words a returning person knows.
  expect(labels.get("unlock")).toBe("open the unlock ceremony");
});

test("CP3 RED a standing ask turns the boot status line to the person, a second ask re-words it, and the last settle hands the line back", async () => {
  const { doc, status } = bootPage();
  const card = askOf("card", 1), bind = askOf("bind-first", 2);
  paintCeremonyAsk(doc, card, doors(standing()));
  expect(status.textContent, "the line says the boot waits on the person").toMatch(/^waiting on you/);
  expect(status.textContent).toContain("your card");
  expect([...status.classList], "no verdict class rides a waiting line").toEqual(["v", "ask"]);
  const first = status.textContent;
  settleCeremonyAsk(doc, card.askId);
  expect(status.textContent, "between two asks the boot runs on").toBe("booting…");
  expect([...status.classList]).toEqual(["v"]);
  paintCeremonyAsk(doc, bind, doors(standing()));
  expect(status.textContent).toMatch(/^waiting on you/);
  expect(status.textContent, "the second ask reads as another ask, never as the first one still standing").not.toBe(first);
  expect(status.textContent).toContain("first passphrase");
  expect(doc.querySelectorAll(".ceremony-ask").length).toBe(1);
  settleCeremonyAsk(doc, bind.askId);
  expect(status.textContent).toBe("booting…");
});

test("CONTROL a page with no broker paints the refusal with no button and no waiting line; a status another hand wrote stays as written", async () => {
  const { doc, status } = bootPage();
  const refused: string[] = [];
  paintCeremonyAsk(doc, askOf("unlock"), doors(Promise.resolve({ refusal: "ceremony-broker-absent" }), refused));
  await new Promise((r) => setTimeout(r, 0));
  expect(refused).toEqual(["ceremony-broker-absent"]);
  expect(doc.querySelector(".ceremony-ask")!.getAttribute("data-refusal")).toBe("ceremony-broker-absent");
  expect(doc.querySelector(".ceremony-ask button")).toBeNull();
  expect(status.textContent, "a refused ask waits on nobody").toBe("booting…");

  const live = bootPage();
  const ask = askOf("unlock", 3);
  paintCeremonyAsk(live.doc, ask, doors(standing()));
  live.status.textContent = "the vessel ended"; live.status.className = "v err";
  settleCeremonyAsk(live.doc, ask.askId);
  expect(live.status.textContent, "the settle never overwrites a verdict").toBe("the vessel ended");
  expect(live.status.className).toBe("v err");
  // A live page holds no boot status line at all (the vessel panel repainted): an ask there paints its notice alone.
  live.doc.getElementById("vessel")!.replaceChildren();
  expect(() => { paintCeremonyAsk(live.doc, askOf("ward", 4), doors(standing())); settleCeremonyAsk(live.doc, askOf("ward", 4).askId); }).not.toThrow();
});

test("CP4 RED the page names every ask it still shows: its kind, and whether its button waits, its window opened, or it refused", async () => {
  const { doc } = bootPage();
  const card = askOf("card", 1), bind = askOf("bind-first", 2), ward = askOf("ward", 3);
  paintCeremonyAsk(doc, card, doors(standing()));
  paintCeremonyAsk(doc, bind, doors(standing()));
  doc.querySelector<HTMLElement>(`.ceremony-ask[data-ask-id="${card.askId}"] button.ceremony-open`)!.click();
  await new Promise((r) => setTimeout(r, 0));
  expect(standingAsks(doc)).toEqual([
    { askId: bind.askId, kind: "bind-first", ceremony: "button-waits", refusal: null },
    { askId: card.askId, kind: "card", ceremony: "window-opened", refusal: null },
  ]);
  paintCeremonyAsk(doc, ward, doors(Promise.resolve({ refusal: "ceremony-broker-absent" })));
  await new Promise((r) => setTimeout(r, 0));
  expect(standingAsks(doc)[0]).toEqual({ askId: ward.askId, kind: "ward", ceremony: "refused", refusal: "ceremony-broker-absent" });
  // A settled ask reads absent: its notice left the page.
  settleCeremonyAsk(doc, card.askId);
  expect(standingAsks(doc).map((a) => a.kind)).toEqual(["ward", "bind-first"]);
});

test("CP5 RED the reset ask names itself, opens the ceremony at #reset=<askId> with no opener, stands once, and never words the boot line", () => {
  const { doc, status } = bootPage();
  const RESET = "00000000-0000-4000-8000-0000000000aa";
  const opened: string[][] = [];
  const open = (askId: string): void => openResetCeremony(askId, (url, target, features) => { opened.push([url, target, features]); return null; });
  const { record } = recordOf();
  expect(paintResetAsk(doc, () => RESET, open, record)).toBe(RESET);
  const button = doc.querySelector<HTMLElement>(".ceremony-ask[data-ask=\"reset\"] button.ceremony-open")!;
  expect(button.textContent).toBe("Continue to reset");
  for (const kind of KINDS) {
    const other = bootPage();
    paintCeremonyAsk(other.doc, askOf(kind), doors(standing()));
    expect(other.doc.querySelector<HTMLElement>(".ceremony-ask button.ceremony-open")!.textContent, `${kind} carries another label`).not.toBe(button.textContent);
  }
  // CONTROL: the vessel boots on beneath a reset ask, so the boot line keeps its own words.
  expect(status.textContent).toBe("booting…");
  expect(opened, "painting opens nothing: the person's press does").toEqual([]);
  button.click();
  expect(opened).toEqual([[`/ceremony.html#reset=${RESET}`, "_blank", "noopener"]]);
  expect(standingAsks(doc)).toEqual([{ askId: RESET, kind: "reset", ceremony: "window-opened", refusal: null }]);
  // ONE DOOR OPENS THE CEREMONY: `button.ceremony-open` names it alone, so a driver that presses "the ceremony's button" (the
  // harness's test door, a person's assistive tool) never meets two; "not now" carries its own class and opens nothing.
  expect([...doc.querySelectorAll(".ceremony-ask[data-ask=\"reset\"] button.ceremony-open")].map((b) => b.textContent), "the reset ask holds one opening door").toEqual([button.textContent]);
  expect(doc.querySelector<HTMLElement>(".ceremony-ask button.ceremony-withdraw")!.textContent, "CONTROL: the decline still stands beside it").toBe("Not now");
  // A second ask answers the standing one and paints no second notice.
  expect(paintResetAsk(doc, () => "00000000-0000-4000-8000-0000000000bb", open, record)).toBe(RESET);
  expect(doc.querySelectorAll(".ceremony-ask").length).toBe(1);
  doc.querySelector<HTMLElement>(".ceremony-ask button.ceremony-withdraw")!.click();
  expect(doc.querySelector(".ceremony-ask")).toBeNull();
});

test("CP6 RED the page records the reset ask it raises, records it again at each press, forgets it at not-now, and refuses reset-unrecorded where storage withholds itself", () => {
  const { doc } = bootPage();
  const RESET = "00000000-0000-4000-8000-0000000000aa";
  const { map, record } = recordOf();
  const stoodAtOpen: boolean[] = [];
  const open = (askId: string): void => { stoodAtOpen.push(resetAskStands(record, askId)); };
  expect(paintResetAsk(doc, () => RESET, open, record)).toBe(RESET);
  expect([...map.keys()], "the paint records the ask under the vessel's own prefix").toEqual([`lares:reset-ask:${RESET}`]);
  // CONTROL: a second ask answers the standing one and records nothing new.
  paintResetAsk(doc, () => "00000000-0000-4000-8000-0000000000bb", open, record);
  expect([...map.keys()]).toEqual([`lares:reset-ask:${RESET}`]);
  // A record another hand removed (a decline in an earlier ceremony window, a cleared storage) returns at the press.
  map.clear();
  doc.querySelector<HTMLElement>(".ceremony-ask[data-ask=\"reset\"] button.ceremony-open")!.click();
  expect(stoodAtOpen, "the ask stands recorded as its ceremony opens").toEqual([true]);
  doc.querySelector<HTMLElement>(".ceremony-ask button.ceremony-withdraw")!.click();
  expect([...map.keys()], "not now forgets the ask, so its id stands no ceremony").toEqual([]);

  // A storage that withholds itself, on an engine with no locks: the ceremony would refuse, so the page says so and offers no button to it.
  const dark = bootPage();
  const withheld: AskRecord = { getItem: () => null, setItem: () => { throw new Error("SecurityError"); }, removeItem: () => {} };
  const opened: string[] = [];
  paintResetAsk(dark.doc, () => RESET, (askId) => { opened.push(askId); }, withheld, null, null);
  const notice = dark.doc.querySelector<HTMLElement>(".ceremony-ask[data-ask=\"reset\"]")!;
  expect(notice.dataset["refusal"]).toBe("reset-unrecorded");
  expect(notice.querySelector("button.ceremony-open")).toBeNull();
  expect(standingAsks(dark.doc)).toEqual([{ askId: RESET, kind: "reset", ceremony: "refused", refusal: "reset-unrecorded" }]);
  expect(opened).toEqual([]);
});

test("CP6b RED the notice lists what a reset loses: counted lines only above zero, the uncounted line in their place, the lines for other tabs and for faces always", () => {
  const listed = (holds: Parameters<typeof paintResetAsk>[4]): string[] => { const { doc } = bootPage(); paintResetAsk(doc, undefined, () => {}, recordOf().record, holds); return [...doc.querySelectorAll(".ceremony-ask li")].map((item) => item.textContent!); };
  const over = (keys: string[]) => ({ length: keys.length, key: (i: number) => keys[i] ?? null });
  const piece = "lares:sealed:lares-hive-ab/pieces/s1/p", uncounted = "This browser may hold words that never reached another device.", tabs = "Anything half-typed in another open tab of this site", face = "Any face that lives only here, with no recovery sheet";
  expect(listed(over([`${piece}1`, `${piece}2`, "lares:sealed:lares-hive-ab/archive", "lares:unsent:tab:herm:Note", "lares:boot-began"]))).toEqual(["2 saves still waiting for room", "1 change an earlier page never sent", tabs, face]);
  expect(listed(over([`${piece}1`]))).toEqual(["1 save still waiting for room", tabs, face]);
  expect(listed(over(["lares:unsent:a", "lares:unsent:b"]))).toEqual(["2 changes an earlier page never sent", tabs, face]);
  for (const holds of [over([]), null, { get length(): number { throw new Error("SecurityError"); }, key: () => null }]) expect(listed(holds)).toEqual([uncounted, tabs, face]);
  const { doc } = bootPage(); paintResetAsk(doc, undefined, () => {}, recordOf().record, null);
  expect([...doc.querySelectorAll(".ceremony-ask button")].map((b) => b.textContent)).toEqual(["Not now", "Continue to reset"]);
});

test("CP6c RED a storage with no byte left leaves the ask to a lock: the ceremony stands for it, and not-now or a settle ends it", async () => {
  const full: AskRecord = { getItem: () => null, setItem: () => { throw new DOMException("no room", "QuotaExceededError"); }, removeItem: () => {} };
  const until = async (id: string, want: boolean): Promise<void> => { for (let i = 0; i < 200 && await resetAskHeld(navigator.locks, id) !== want; i++) await new Promise((r) => setTimeout(r, 5)); expect(await resetAskHeld(navigator.locks, id)).toBe(want); };
  const OTHER = "00000000-0000-4000-8000-0000000000bb";
  for (const [end, id] of [["not now", "00000000-0000-4000-8000-0000000000d1"], ["a settle", "00000000-0000-4000-8000-0000000000d2"]] as const) {
    const { doc } = bootPage(), opened: string[] = [];
    paintResetAsk(doc, () => id, (askId) => { opened.push(askId); }, full);
    await until(id, true);
    expect(await resetAskHeld(navigator.locks, OTHER), "a held ask names no other id").toBe(false);
    doc.querySelector<HTMLElement>("button.ceremony-open")!.click();
    expect(opened).toEqual([id]);
    if (end === "not now") doc.querySelector<HTMLElement>("button.ceremony-withdraw")!.click(); else settleCeremonyAsk(doc, id);
    await until(id, false);
  }
});

const TAKEOVER = "The tab that held this browser's vessel closed or loaded again, so this tab holds it now.";

test("CP7 RED a takeover's unlock ask leads with why this tab asks; a plain unlock ask says no such thing", () => {
  const noticeOf = (ask: PageAsk): string => {
    const { doc } = bootPage();
    paintCeremonyAsk(doc, ask, doors(standing()));
    return doc.querySelector(".ceremony-ask > div")!.textContent ?? "";
  };
  const taken = noticeOf({ ...askOf("unlock"), takeover: true });
  expect(taken.startsWith(`${TAKEOVER} `), taken).toBe(true);
  expect(taken, "the ask's own words follow").toContain("asks for a passphrase");
  expect(noticeOf(askOf("unlock"))).not.toContain("closed or loaded again");
});
