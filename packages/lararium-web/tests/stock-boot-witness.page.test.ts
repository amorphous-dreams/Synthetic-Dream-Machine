/**
 * THE STOCK-BOOT WITNESS, LEAN (plan step 0): the stock core boots over this page's own document with NO startup switched off, fed
 * the house's boot set and a handful of records before startup. The file COUNTS: each test prints its findings under
 * `[stock-witness]` and asserts only that the engine stood and the count came back non-empty. `stock-boot-rig.ts` names what this
 * page holds and lacks.
 */
import { afterAll, beforeAll, expect, test } from "vitest";
import { makeGlassPortAdaptor } from "@lararium/tw5/glass";
import { rig } from "./glass-rig.js";
import { report, startupLines, stockBoot } from "./stock-boot-rig.js";

const SIX = ["rootwidget", "story", "render", "favicon", "windows", "password"];
const records = [
  { title: "$:/DefaultTiddlers", fields: { text: "[[Witness Home]] [[Witness Skinny]]" } },
  { title: "$:/SiteTitle", fields: { text: "Stock Witness" } },
  // The two buttons `shore-writes.e2e.test.ts` presses, borrowed whole.
  { title: "Witness Home", fields: { text: `<$button class="press-probe"><$action-call $word="get" title="Press Probe" $result="$:/state/press-probe"/>press</$button><$button class="save-probe"><$action-call $word="put" title="Press Saved" text="by-button" $result="$:/state/save-probe"/>save</$button><p class="press-band">{{$:/state/press-probe!!band}} {{$:/state/press-probe!!refused}}</p>\n\n[[Witness Other]] <$button class="popup-probe" popup="$:/state/popup/witness">pop</$button><$reveal type="popup" state="$:/state/popup/witness"><div class="popup-body">popped</div></$reveal>` } },
  { title: "Witness Other", fields: { text: "another page" } },
  // A record whose body the port left on the far shore: TiddlyWiki reads it as `_is_skinny`, and `{Witness Skinny}` reads null.
  { title: "Witness Skinny", fields: { tags: "witness" }, omitted: ["text"] },
  // A record that never carried a text field at all.
  { title: "Witness Textless", fields: { tags: "witness" } },
];

let boot: Awaited<ReturnType<typeof stockBoot>>;
let splashBefore = false;
beforeAll(async () => {
  boot = await stockBoot({ records, answerCall: ask => ({ echoed: ask.subject, args: ask.args }),
    plant: () => {
      const splash = document.createElement("div");
      splash.className = "tc-remove-when-wiki-loaded witness-splash"; splash.textContent = "the house wakes";
      document.body.append(splash);
      splashBefore = !!document.querySelector(".witness-splash");
    } });
}, 120_000);
afterAll(() => boot?.close());

test("stock-witness 1: each startup ran, touched, threw (a count)", () => {
  const { tw, runs } = boot;
  const leftover = boot.leftover();
  report("1. startups, in run order", [
    ["disabledStartupModules", tw.boot.disabledStartupModules],
    ...startupLines(runs, leftover),
    ...SIX.map(name => { const run = runs.find(r => r.name === name); return `SIX ${name}: ${run ? (run.threw ? "THREW" : "ran clean") : `did not run (${leftover.find(r => r.name === name)?.why ?? "absent from the queue"})`}`; }),
    ["page traps after boot", boot.calls],
    ["house alerts", boot.alerts()],
    ["console during boot", boot.said],
    ["engine seats", { rootWidget: !!tw.rootWidget, pageWidgetNode: !!tw.pageWidgetNode, pageContainer: !!tw.pageContainer, styleElement: !!tw.styleElement,
      titlePublisher: !!tw.titlePublisher, popup: !!tw.popup, modal: !!tw.modal, notifier: !!tw.notifier, pageScroller: !!tw.pageScroller, keyboardManager: !!tw.keyboardManager,
      syncer: tw.syncer !== undefined, syncadaptor: tw.syncadaptor !== undefined, saverHandler: !!tw.saverHandler, savers: tw.saverHandler?.savers?.length ?? null,
      passwordPrompt: Object.keys(tw.passwordPrompt ?? {}), crypto: !!tw.crypto, browser: tw.browser, node: tw.node }],
    ["document after boot", { title: document.title, bodyClass: document.body.className, bodyChildren: Array.from(document.body.children, el => `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}`),
      headStyles: document.head.querySelectorAll("style").length, shadowRootChildren: boot.r.host.shadowRoot?.childElementCount ?? null, hash: location.hash,
      onbeforeunload: typeof window.onbeforeunload, onerror: typeof window.onerror, sjcl: "sjcl" in window, storeArea: !!document.querySelector("#storeArea") }],
  ]);
  expect(runs.length).toBeGreaterThan(0);
  expect(tw.boot.disabledStartupModules).toEqual([]);
});

test("stock-witness 2: the core's render startup removes a planted splash", () => {
  const after = !!document.querySelector(".witness-splash");
  const render = boot.runs.find(run => run.name === "render");
  report("2. splash (.tc-remove-when-wiki-loaded)", [["planted before boot", splashBefore], ["stands after boot", after], ["render ran", !!render], ["render threw", render?.threw ?? null]]);
  expect(splashBefore).toBe(true);
});

test("stock-witness 3: tiddlers with no text yet, read by filters and by the story", async () => {
  const { tw } = boot;
  const asked = () => boot.r.messages.filter(m => m.type === "port:ask" && m.kind === "load").map(m => m.subject);
  const before = asked().length;
  const lines: Array<[string, unknown]> = [];
  const lazy: string[] = [];
  const onLazy = (title: string) => lazy.push(title);
  tw.wiki.addEventListener("lazyLoad", onLazy);
  lines.push(["Witness Skinny fields at boot", Object.keys(tw.wiki.getTiddler("Witness Skinny")?.fields ?? {})]);
  lines.push(["getTiddlerText(Witness Skinny)", tw.wiki.getTiddlerText("Witness Skinny")]);
  lines.push(["getTiddlerText(Witness Textless)", tw.wiki.getTiddlerText("Witness Textless")]);
  for (const filter of ["[{Witness Skinny}]", "[all[tiddlers]prefix{Witness Skinny}limit[2]]", "[all[tiddlers]suffix{Witness Skinny}limit[2]]", "[[abc]search{Witness Skinny}]",
    "[[abc]match{Witness Skinny}]", "[[abc]addprefix{Witness Skinny}]", "[[abc]removeprefix{Witness Skinny}]", "[[abc]regexp{Witness Skinny}]", "[[abc]compare:string:eq{Witness Skinny}]",
    "[[abc]split{Witness Skinny}]", "[[abc]search-replace{Witness Skinny},[x]]", "[[Witness Skinny]get[text]]", "[all[tiddlers]prefix{Witness Textless}limit[2]]", "[all[tiddlers]prefix{Witness Missing}limit[2]]"]) {
    try { lines.push([`filter ${filter}`, tw.wiki.filterTiddlers(filter)]); }
    catch (error) { lines.push([`filter ${filter}`, `THROWS ${String(error).slice(0, 140)}`]); }
  }
  // The same read inside wikitext: a widget tree renders the throw as the core's own error text, or dies.
  for (const text of ["<$list filter='[all[tiddlers]prefix{Witness Skinny}limit[2]]'><<currentTiddler>> </$list>", "{{Witness Skinny}}", "<$text text={{Witness Skinny}}/>"]) {
    try { lines.push([`render ${text}`, String(tw.wiki.renderText("text/plain", "text/vnd.tiddlywiki", text)).slice(0, 160)]); }
    catch (error) { lines.push([`render ${text}`, `THROWS ${String(error).slice(0, 140)}`]); }
  }
  await boot.settle(50);
  const frame = document.body.querySelector('[data-tiddler-title="Witness Skinny"]');
  lines.push(["story frame for Witness Skinny on the page", frame ? (frame.textContent ?? "").replace(/\s+/g, " ").slice(0, 120) : null]);
  lines.push(["lazyLoad events during these reads", lazy]);
  lines.push(["port load asks placed (boot, then these reads)", { atBoot: before, now: asked() }]);
  lines.push(["new alerts", boot.alerts().map(alert => alert.title)]);
  tw.wiki.removeEventListener("lazyLoad", onLazy);
  report("3. tiddlers with no text yet", lines);
  expect(lines.length).toBeGreaterThan(0);
});

test("stock-witness 4: $action-call buttons on a stock-booted page", async () => {
  const { tw } = boot;
  const lares = tw.lares ?? {};
  const lines: Array<[string, unknown]> = [["$tw.lares.callDoor", typeof lares.callDoor], ["$tw.lares.call", typeof lares.call], ["$tw.lares.here", lares.here ?? null]];
  const press = document.body.querySelector<HTMLButtonElement>("button.press-probe");
  lines.push(["press button rendered in document.body", !!press]);
  const asksBefore = boot.r.messages.filter(m => m.type === "port:ask" && m.kind === "call").length;
  press?.click();
  await boot.settle(100);
  const asks = boot.r.messages.filter(m => m.type === "port:ask" && m.kind === "call");
  lines.push(["call asks placed on the port by the press", asks.slice(asksBefore).map(m => ({ subject: m.subject, args: m.args }))]);
  lines.push(["$:/state/press-probe after the stub answered", tw.wiki.getTiddler("$:/state/press-probe")?.fields ?? null]);
  lines.push(["band shown on the page", document.body.querySelector(".press-band")?.textContent ?? null]);
  const save = document.body.querySelector<HTMLButtonElement>("button.save-probe");
  save?.click();
  await boot.settle(100);
  lines.push(["save press asks", boot.r.messages.filter(m => m.type === "port:ask" && m.kind === "call").slice(asksBefore + 1).map(m => ({ subject: m.subject, args: m.args }))]);
  lines.push(["$:/state/save-probe", tw.wiki.getTiddler("$:/state/save-probe")?.fields ?? null]);
  // The witness wiki holds no carrier that spells `get` or `put` (a real wiki's canon does), so the presses above end in the planner.
  // The seat itself, asked with a bound plan, shows whether the road from the page to the port stands.
  try {
    const answer = await lares.callDoor({ address: "lar:///engine.record.reads", params: { title: "Press Probe" }, said: { title: "Press Probe" } });
    lines.push(["callDoor with a bound plan -> the stub's answer", answer]);
  } catch (error) { lines.push(["callDoor with a bound plan", `THROWS ${String(error).slice(0, 200)}`]); }
  lines.push(["call asks on the port after the direct ask", boot.r.messages.filter(m => m.type === "port:ask" && m.kind === "call").map(m => ({ subject: m.subject, args: m.args }))]);
  lines.push(["new alerts", boot.alerts().map(alert => `${alert.title} :: ${alert.text}`)]);
  report("4. $action-call seats", lines);
  expect(lines.length).toBeGreaterThan(0);
});

test("stock-witness 6: time from boot start to first rendered story", () => {
  const { since } = boot;
  const frames = Array.from(document.body.querySelectorAll(".tc-story-river .tc-tiddler-frame"), el => el.getAttribute("data-tiddler-title"));
  report("6. timing (ms), lean boot set: core + two house plugins + 6 records", [
    ["begin -> engine instance (handoff + core eval)", since("begin", "instance")],
    ["instance -> first startup (kernel boot, plugin unpack)", since("instance", "startups-begin")],
    ["first startup -> story startup done", since("startups-begin", "after:story")],
    ["story -> render startup done (story in the DOM)", since("after:story", "after:render")],
    ["begin -> render startup done", since("begin", "after:render")],
    ["begin -> standMirror returned", since("begin", "stood")],
    ["begin -> two animation frames later", since("begin", "two-frames")],
    ["story frames in document.body", frames],
    ["userAgent", navigator.userAgent],
  ]);
  expect(since("begin", "stood")).not.toBeNull();
});

test("stock-witness 1b: what the six do after boot (hash, popup, window, password, favicon, title)", async () => {
  const { tw } = boot;
  const lines: Array<[string, unknown]> = [];
  const attempt = async (label: string, act: () => unknown): Promise<void> => {
    try { lines.push([label, await act()]); } catch (error) { lines.push([label, `THROWS ${String((error as Error)?.stack ?? error).split("\n").slice(0, 3).join(" | ").slice(0, 300)}`]); }
  };
  // story: the address bar. Stock writes the hash only when `$:/config/Navigation/UpdateAddressBar` asks.
  await attempt("story: UpdateAddressBar config at boot", () => tw.wiki.getTiddlerText("$:/config/Navigation/UpdateAddressBar"));
  await attempt("story: hash after a navigate under 'permaview'", async () => {
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/config/Navigation/UpdateAddressBar", text: "permaview" }));
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/config/Navigation/UpdateHistory", text: "no" }));
    document.body.querySelector<HTMLAnchorElement>('a.tc-tiddlylink[href="#Witness%20Other"]')?.click();
    await boot.settle(100);
    return { hash: location.hash, storyList: tw.wiki.getTiddlerList("$:/StoryList"), replaceState: boot.calls["history.replaceState()"], pushState: boot.calls["history.pushState()"] };
  });
  await attempt("story: a typed hash opens its tiddler (hashchange)", async () => {
    location.hash = "#Witness%20Textless";
    await boot.settle(150);
    return { hash: location.hash, storyList: tw.wiki.getTiddlerList("$:/StoryList"), frameOnPage: !!document.body.querySelector('[data-tiddler-title="Witness Textless"]') };
  });
  await attempt("story: a lar:/// title rides the hash", async () => {
    tw.wiki.addTiddler(new tw.Tiddler({ title: "lar:///ha.ka.ba/witness/page", text: "a house page" }));
    tw.rootWidget.dispatchEvent({ type: "tm-navigate", navigateTo: "lar:///ha.ka.ba/witness/page" });
    await boot.settle(100);
    return { hash: location.hash, frameOnPage: !!document.body.querySelector('[data-tiddler-title="lar:///ha.ka.ba/witness/page"]') };
  });
  // rootwidget: popups, modals, notifications, each over the real body.
  await attempt("rootwidget: a popup button opens its reveal", async () => {
    document.body.querySelector<HTMLButtonElement>("button.popup-probe")?.click();
    await boot.settle(50);
    return { popupBody: !!document.body.querySelector(".popup-body"), state: tw.wiki.getTiddlerText("$:/state/popup/witness") ?? null };
  });
  await attempt("rootwidget: tm-notify paints a notification", async () => {
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Witness Note", text: "noted" }));
    tw.rootWidget.dispatchEvent({ type: "tm-notify", param: "Witness Note" });
    await boot.settle(50);
    return { notification: !!document.body.querySelector(".tc-notification") };
  });
  await attempt("rootwidget: tm-modal paints a modal", async () => {
    tw.rootWidget.dispatchEvent({ type: "tm-modal", param: "Witness Note" });
    await boot.settle(50);
    const modal = document.body.querySelector(".tc-modal-wrapper");
    const found = !!modal; modal?.remove(); document.body.classList.remove("tc-modal-displayed");
    return { modal: found };
  });
  // windows: stock opens a second browser window for a tiddler.
  await attempt("windows: tm-open-window", async () => {
    const opens = boot.calls["window.open()"];
    tw.rootWidget.dispatchEvent({ type: "tm-open-window", param: "Witness Other" });
    await boot.settle(50);
    return { windowOpenCalls: boot.calls["window.open()"]! - opens! };
  });
  // password: the house swaps the prompt after boot (`__larPageAfterBoot`), so the stock handler meets the house's refusal.
  await attempt("password: tm-set-password", async () => {
    tw.rootWidget.dispatchEvent({ type: "tm-set-password" });
    await boot.settle(50);
    return { promptForm: !!document.body.querySelector(".tc-password-wrapper"), refusedAlert: tw.wiki.tiddlerExists("$:/temp/lares/alert/refused/password"), promptCalls: boot.calls["prompt()"] };
  });
  // favicon and title follow their tiddlers.
  // favicon: stock writes into the `<link id="faviconLink">` its own HTML template carries; this page carries none at first.
  const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  await attempt("favicon: a $:/favicon.ico record, page WITHOUT #faviconLink", async () => {
    const heard = boot.said.length;
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/favicon.ico", type: "image/png", text: PNG }));
    await boot.settle(50);
    return { faviconLinkOnPage: !!document.getElementById("faviconLink"), heard: boot.said.slice(heard) };
  });
  await attempt("favicon: the same record, page WITH #faviconLink", async () => {
    const link = document.createElement("link"); link.id = "faviconLink"; link.rel = "shortcut icon"; document.head.append(link);
    const heard = boot.said.length;
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/favicon.ico", type: "image/png", text: PNG, revision: "2" }));
    await boot.settle(50);
    const href = link.getAttribute("href"); link.remove();
    return { href: href?.slice(0, 32) ?? null, heard: boot.said.slice(heard) };
  });
  await attempt("render: document.title follows $:/SiteTitle", async () => {
    const before = document.title;
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/SiteTitle", text: "Retitled" }));
    await boot.settle(50);
    return { before, after: document.title };
  });
  await attempt("render: a record landing through the port repaints the story", async () => {
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Witness Other", text: "another page, edited here" }));
    await boot.settle(50);
    return { painted: (document.body.querySelector('[data-tiddler-title="Witness Other"] .tc-tiddler-body')?.textContent ?? "").trim().slice(0, 60),
      writesSentToPort: boot.r.messages.filter(m => m.type === "port:write").length };
  });
  lines.push(["page traps at the end", boot.calls]);
  lines.push(["alerts at the end", boot.alerts().map(alert => `${alert.title} :: ${alert.text}`)]);
  lines.push(["console after boot", boot.said.slice(-12)]);
  history.replaceState(null, "", location.pathname + location.search);
  report("1b. the six after boot", lines);
  expect(lines.length).toBeGreaterThan(0);
});

test("stock-witness 7: a second record port on the one page store (a count of who writes what)", async () => {
  const { tw } = boot;
  // A second wiki's port beside the first, as today's adaptor stands: its stub hands one page titled by full address.
  const herm = await rig({ records: [{ title: "lar://herm/ha.ka.ba/herm/witness", fields: { text: "a herm page" } }] });
  const writes = (r: { messages: Record<string, any>[] }) => r.messages.filter(m => m.type === "port:write").flatMap(m => (m.records ?? []).map((record: { title: string }) => record.title));
  const firstBefore = writes(boot.r).length;
  const lines: Array<[string, unknown]> = [];
  let second: ReturnType<typeof makeGlassPortAdaptor> | undefined;
  try {
    second = makeGlassPortAdaptor({ wiki: tw.wiki, Tiddler: tw.Tiddler, wikiUri: "herm", actor: "actor", width: "full", portId: crypto.randomUUID(), mintTx: () => crypto.randomUUID(),
      transport: { send: (message: unknown) => herm.port.send(message as never), onMessage: (listener: (message: never) => void) => herm.port.onMessage(message => { if (message.type.startsWith("port:")) listener(message as never); }) } } as never);
    await boot.settle(100);
    lines.push(["the herm page landed in the one store", tw.wiki.getTiddlerText("lar://herm/ha.ka.ba/herm/witness") ?? null]);
    lines.push(["its landing, written by the FIRST adaptor to the active wiki's port (a cross-write)", writes(boot.r).slice(firstBefore)]);
    const firstMid = writes(boot.r).length, hermMid = writes(herm).length;
    tw.wiki.addTiddler(new tw.Tiddler({ title: "lar://herm/ha.ka.ba/herm/witness", text: "a herm page, edited on the page" }));
    await boot.settle(100);
    lines.push(["an edit of the herm page -> herm port", writes(herm).slice(hermMid)], ["the same edit -> active wiki's port (a cross-write)", writes(boot.r).slice(firstMid)]);
    const firstLate = writes(boot.r).length, hermLate = writes(herm).length;
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Witness Other", text: "an active-wiki page, edited" }));
    await boot.settle(100);
    lines.push(["an edit of an active-wiki page -> active wiki's port", writes(boot.r).slice(firstLate)], ["the same edit -> herm port (a cross-write)", writes(herm).slice(hermLate)]);
  } catch (error) { lines.push(["second adaptor", `THROWS ${String((error as Error)?.stack ?? error).split("\n").slice(0, 3).join(" | ").slice(0, 300)}`]); }
  finally { second?.close(); herm.host.remove(); }
  report("7. two record ports, one store", lines);
  expect(lines.length).toBeGreaterThan(0);
});
