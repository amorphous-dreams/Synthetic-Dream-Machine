/**
 * The plugins the operator centres, as boot-set preloads for the stock-boot witness and its control. Relink rides in the checkout;
 * the other four rest on the library realm's shelf, outside the checkout, so a hand copies them to `tests/witness-shelf/` (untracked;
 * Souk21's command palette 0.0.7 joins them there, lifted from the store of its project's own published wiki)
 * before a run: `cp $LARES_HOUSE/realms/library/shelves/plugins/*.json packages/lararium-web/tests/witness-shelf/`. A run that finds
 * none says so and counts Relink alone.
 */
import relink from "../../lararium-tw5/offerings/relink/relink-plugin.json";
import { report, stockBoot } from "./stock-boot-rig.js";

const shelf = import.meta.glob("./witness-shelf/*.json", { import: "default" }) as Record<string, () => Promise<unknown>>;
/** A shelf file holds one plugin tiddler, or a list with one. */
const one = (packed: unknown): Record<string, unknown> => (Array.isArray(packed) ? packed[0] : packed) as Record<string, unknown>;

export async function centredPlugins(): Promise<{ plugins: Record<string, unknown>[]; shelved: string[] }> {
  const shelved = await Promise.all(Object.values(shelf).map(async load => one(await load())));
  return { plugins: [one(relink), ...shelved], shelved: shelved.map(plugin => `${String(plugin["title"])} ${String(plugin["version"])}`) };
}

export const pluginRecords = [
  { title: "$:/DefaultTiddlers", fields: { text: "[[Witness Graph]] [[Witness Float]] [[$:/Mentat/Window]] [[Witness Links]]" } },
  { title: "Witness Graph", fields: { text: `<$graph><$node $tiddler="Alpha" label="Alpha"/><$node $tiddler="Beta" label="Beta"/><$edge $from="Alpha" $to="Beta"/></$graph>` } },
  { title: "Alpha", fields: { text: "a" } }, { title: "Beta", fields: { text: "b" } },
  // Volantis floats a tiddler that wears its functional tag.
  { title: "Witness Float", fields: { text: "I float.", tags: "$:/Volantis" } },
  // A Mentat window as its own page control mints one: both tags, the tabs in `list`, the body from the plugin's template.
  { title: "$:/Mentat/Window", fields: { tags: "$:/MentatWindow $:/Volantis", list: "[[Witness Tab One]] [[Witness Tab Two]]", "current-tab": "Witness Tab One", caption: "Mentat",
    text: "\\whitespace trim\n<$let mentatWindow=<<currentTiddler>>>\n{{$:/plugins/S_Wilson/Mentat_Mark_3/templates/window-body}}\n</$let>" } },
  { title: "Witness Tab One", fields: { text: "tab one body" } }, { title: "Witness Tab Two", fields: { text: "tab two body" } },
  // Relink's own ground: a link in prose, which the core alone leaves stale on a rename.
  { title: "Witness Links", fields: { text: "see [[Witness Target]] and {{Witness Target}}", list: "[[Witness Target]]" } },
  { title: "Witness Target", fields: { text: "target" } },
];

const rect = (el: Element | null | undefined) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };

/** Boot with the centred plugins and count, per plugin, what stood. `ground` names where widgets painted (the body, or the mirror's shadow root). */
export async function countPlugins(mode: "stock" | "mirror") {
  const { plugins, shelved } = await centredPlugins();
  const boot = await stockBoot({ mode, plugins, records: pluginRecords });
  const { tw, ground } = boot;
  const lines: Array<string | [string, unknown]> = [];
  try {
    await boot.settle(400);
    lines.push(["mode", mode], ["shelf plugins found", shelved.length ? shelved : "NONE: tests/witness-shelf/ stands empty, Relink counted alone"]);
    lines.push(["plugins the engine registered", (tw.wiki.filterTiddlers("[plugin-type[plugin]]") as string[]).map(title => `${title} ${tw.wiki.getTiddler(title)?.fields.version ?? ""}`)]);
    for (const run of boot.runs.filter(run => !["load-modules", "info", "plugins", "startup", "story", "rootwidget", "render", "favicon", "windows", "password", "confirm", "eventbus", "browser-messaging"].includes(run.name)))
      lines.push(`plugin/house startup ${run.name} | ${run.ms}ms | ${run.threw ? `THREW ${run.threw}` : "clean"} | ${run.touched.join("; ") || "no page touch"}`);
    for (const run of boot.leftover()) lines.push(`startup ${run.name} DID NOT RUN (${run.why})`);
    lines.push(["alerts after boot", boot.alerts().map(alert => `${alert.title} :: ${alert.text}`)]);
    lines.push(["console during boot", boot.said]);

    // TW5-Graph + vis-network: a canvas with pixels.
    const graphFrame = ground.querySelector('[data-tiddler-title="Witness Graph"]');
    const canvas = graphFrame?.querySelector("canvas") as HTMLCanvasElement | null | undefined;
    let inked: number | string | null = null;
    if (canvas) try {
      await boot.settle(600);
      const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0; for (let at = 3; at < data.length; at += 4) if (data[at] !== 0) count++;
      inked = count;
    } catch (error) { inked = `THROWS ${String(error).slice(0, 120)}`; }
    lines.push(["graph: widgets defined", ["graph", "node", "edge", "properties"].map(name => `$${name}:${!!tw.modules.types?.widget && Object.keys(tw.modules.types.widget).some(title => title.endsWith(`/${name}.js`))}`)]);
    lines.push(["graph: engines registered", Object.keys(tw.modules.types?.graphengine ?? {})]);
    lines.push(["graph: frame painted", !!graphFrame], ["graph: canvas", canvas ? { rect: rect(canvas), width: canvas.width, height: canvas.height, inkedPixels: inked } : null]);
    lines.push(["graph: frame text (an error shows here)", (graphFrame?.querySelector(".tc-tiddler-body")?.textContent ?? "").replace(/\s+/g, " ").slice(0, 200)]);

    // Volantis: the tagged tiddler floats, fixed against the viewport.
    const float = ground.querySelector<HTMLElement>('[data-tiddler-title="Witness Float"]');
    const styleOf = (el: Element | null) => (el ? { position: getComputedStyle(el).position, zIndex: getComputedStyle(el).zIndex, classes: String(el.className).split(/\s+/).filter(c => /volantis|mentat/.test(c)) } : null);
    lines.push(["volantis: frame painted", !!float], ["volantis: frame style", styleOf(float)], ["volantis: frame rect", rect(float)],
      ["volantis: viewport", { w: window.innerWidth, h: window.innerHeight }], ["volantis: resize handles", float?.querySelectorAll("[class*='volantis'][class*='resize'], [class*='volantis-handle']").length ?? 0]);
    // A drag by the title, in pointer and mouse events both: the frame should move.
    if (float) {
      const title = float.querySelector<HTMLElement>(".tc-titlebar .tc-title, .tc-title") ?? float;
      const from = title.getBoundingClientRect(); const x = from.x + 8, y = from.y + 8;
      const fire = (target: EventTarget, type: string, dx: number, dy: number) => {
        const init = { bubbles: true, cancelable: true, composed: true, clientX: x + dx, clientY: y + dy, button: 0, buttons: type.endsWith("up") ? 0 : 1, pointerId: 1, isPrimary: true, pointerType: "mouse" };
        target.dispatchEvent(type.startsWith("pointer") ? new PointerEvent(type, init) : new MouseEvent(type, init));
      };
      const before = rect(float);
      try {
        fire(title, "pointerdown", 0, 0); fire(title, "mousedown", 0, 0);
        for (const step of [10, 30, 60]) { fire(document, "pointermove", step, step); fire(document, "mousemove", step, step); fire(title, "pointermove", step, step); }
        fire(document, "pointerup", 60, 60); fire(document, "mouseup", 60, 60); fire(title, "pointerup", 60, 60);
        await boot.settle(100);
        lines.push(["volantis: drag by the title (synthetic events)", { before, after: rect(ground.querySelector('[data-tiddler-title="Witness Float"]')) }]);
      } catch (error) { lines.push(["volantis: drag", `THROWS ${String(error).slice(0, 160)}`]); }
    }

    // Mentat: a window that floats and holds tabs; a click on the second tab selects it.
    const mentat = ground.querySelector<HTMLElement>('[data-tiddler-title="$:/Mentat/Window"]');
    const tabs = () => Array.from(ground.querySelectorAll<HTMLElement>('[data-tiddler-title="$:/Mentat/Window"] .mentat-tab'), tab => `${tab.getAttribute("data-mentat-tab")}${tab.classList.contains("mentat-tab-selected") ? "*" : ""}`);
    lines.push(["mentat: frame painted", !!mentat], ["mentat: frame style", styleOf(mentat)], ["mentat: frame rect", rect(mentat)], ["mentat: tabs (* selected)", tabs()]);
    try {
      ground.querySelector<HTMLElement>('[data-tiddler-title="$:/Mentat/Window"] [data-mentat-tab="Witness Tab Two"] .mentat-tab-select')?.click();
      await boot.settle(100);
      lines.push(["mentat: after a click on tab two", { tabs: tabs(), currentTab: tw.wiki.getTiddler("$:/Mentat/Window")?.fields["current-tab"] ?? null,
        bodyShows: (ground.querySelector('[data-tiddler-title="$:/Mentat/Window"] .mentat-window')?.textContent ?? "").includes("tab two body") }]);
    } catch (error) { lines.push(["mentat: tab click", `THROWS ${String(error).slice(0, 160)}`]); }
    lines.push(["mentat: frame text head", (mentat?.querySelector(".tc-tiddler-body")?.textContent ?? "").replace(/\s+/g, " ").slice(0, 160)]);

    // Relink: a rename carries the link in prose and the transclusion with it.
    try {
      const relinkWidgets = Object.keys(tw.modules.types?.relinkoperator ?? {}).length;
      tw.wiki.renameTiddler("Witness Target", "Witness Renamed");
      await boot.settle(100);
      const links = tw.wiki.getTiddler("Witness Links")?.fields ?? {};
      lines.push(["relink: operators registered", relinkWidgets], ["relink: Witness Links after the rename", { text: links.text, list: links.list }],
        ["relink: writes the rename placed on the port", boot.r.messages.filter(m => m.type === "port:write").length]);
    } catch (error) { lines.push(["relink: rename", `THROWS ${String((error as Error)?.stack ?? error).split("\n").slice(0, 3).join(" | ").slice(0, 300)}`]); }

    // Souk21's command palette: Ctrl+P on the document opens it through the stock keyboard manager; typing lists results.
    try {
      const palette = () => ground.querySelector<HTMLElement>(".commandpalette");
      const shown = () => (palette() ? getComputedStyle(palette()!).display : null);
      const before = shown();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "p", code: "KeyP", keyCode: 80, which: 80, ctrlKey: true, bubbles: true, cancelable: true } as KeyboardEventInit));
      await boot.settle(100);
      const afterKey = shown();
      if (afterKey === "none" || afterKey === null) { tw.rootWidget?.dispatchEvent({ type: "open-command-palette" }); await boot.settle(100); }
      const input = palette()?.querySelector<HTMLInputElement>("input");
      if (input) { input.value = "Witness"; input.dispatchEvent(new Event("input", { bubbles: true })); await boot.settle(150); }
      lines.push(["palette: plugin in the boot set", tw.wiki.tiddlerExists("$:/plugins/souk21/commandpalette") || !!tw.wiki.getTiddler("$:/plugins/souk21/commandpalette")],
        ["palette: element painted", !!palette()], ["palette: display before / after Ctrl+P on document / after the message", [before, afterKey, shown()]],
        ["palette: rect when open", rect(palette())], ["palette: input holds focus", !!input && (document.activeElement === input || (ground as ShadowRoot).activeElement === input)],
        ["palette: results for 'Witness'", Array.from(palette()?.querySelectorAll(".commandpaletteresult") ?? [], el => (el.textContent ?? "").trim().slice(0, 30)).slice(0, 6)]);
      if (input) { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, which: 27, bubbles: true })); await boot.settle(50); lines.push(["palette: display after Escape", shown()]); }
    } catch (error) { lines.push(["palette", `THROWS ${String((error as Error)?.stack ?? error).split("\n").slice(0, 3).join(" | ").slice(0, 300)}`]); }

    // WHERE EACH PLUGIN KEPT ITS STATE through the acts above (a drag, a tab click, a rename, a palette search): the titles this
    // engine now holds under the state-like prefixes, and the titles the adaptor sent across the port as writes.
    const titled = (filter: string) => (tw.wiki.filterTiddlers(filter) as string[]).slice(0, 24);
    lines.push(["state: document.querySelectorAll('.volantis-window') (Volantis's startups and reset/return read the document this way)", document.querySelectorAll(".volantis-window").length]);
    lines.push(["state: titles under $:/config/S_Wilson/", titled("[prefix[$:/config/S_Wilson/]]").map(title => `${title} ${JSON.stringify(Object.fromEntries(Object.entries(tw.wiki.getTiddler(title)?.fields ?? {}).filter(([key]) => !["title", "created", "modified"].includes(key)))).slice(0, 200)}`)]);
    lines.push(["state: titles under $:/state/", titled("[prefix[$:/state/]]")], ["state: titles under $:/temp/ (house alerts aside)", titled("[prefix[$:/temp/]] -[prefix[$:/temp/lares/]]")]);
    lines.push(["state: other $:/ titles the acts made (no shadow beneath)", titled("[all[tiddlers]prefix[$:/]] -[is[shadow]] -[prefix[$:/state/]] -[prefix[$:/temp/]] -[prefix[$:/config/S_Wilson/]] -[plugin-type[plugin]] -[[$:/DefaultTiddlers]] -[[$:/Mentat/Window]]")]);
    lines.push(["state: fields on the floated tiddler", Object.keys(tw.wiki.getTiddler("Witness Float")?.fields ?? {})], ["state: fields on the Mentat window", tw.wiki.getTiddler("$:/Mentat/Window")?.fields ? Object.fromEntries(Object.entries(tw.wiki.getTiddler("$:/Mentat/Window").fields).filter(([key]) => key !== "text").map(([key, value]) => [key, String(value).slice(0, 60)])) : null]);
    lines.push(["state: titles WRITTEN ACROSS THE PORT", [...new Set(boot.r.messages.filter(m => m.type === "port:write").flatMap(m => (m.records ?? []).map((record: { title: string }) => record.title)))]]);

    lines.push(["alerts at the end", boot.alerts().map(alert => `${alert.title} :: ${alert.text}`)]);
    lines.push(["console after boot", boot.said.slice(-10)]);
    lines.push(["timing ms", { "begin->instance": boot.since("begin", "instance"), "instance->first startup": boot.since("instance", "startups-begin"),
      "begin->render done": boot.since("begin", "after:render"), "begin->stood": boot.since("begin", "stood"), "begin->two frames": boot.since("begin", "two-frames") }]);
    lines.push(["boot set bytes", { plugins: plugins.map(plugin => `${String(plugin["title"]).split("/").pop()}:${String(plugin["text"] ?? "").length}`) }]);
    report(`5. the centred plugins, ${mode === "stock" ? "STOCK boot over document.body" : "CONTROL: today's mirror in its shadow root"}`, lines);
    return { boot, shelved, canvas: !!canvas, lines };
  } catch (error) { boot.close(); throw error; }
}
