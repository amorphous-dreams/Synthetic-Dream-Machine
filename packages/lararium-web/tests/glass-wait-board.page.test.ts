/**
 * glass-wait-board — the boards' standing waits stand in the mirror's own engine as `$:/temp/lares/waits/<wait>` tiddlers, the
 * lararium plugin's wait board lists them in the pane, and its button ends a wait through the house's own act road (the
 * `lares-dispatch` field the reaction router fires) to the same `vessel end <wait>` door the console calls
 * (lar:///glass.reads-green/waits-end-in-the-wiki). One act, two hands.
 */
import { afterEach, beforeEach, expect, test } from "vitest";
import { standPageMirror } from "../src/page-mirror.js";
import { createWaits, WAIT_END_TITLE, WAIT_ENDED_PREFIX, WAIT_TIDDLER_PREFIX } from "../src/wait-glass.js";
import type { ConsoleResult } from "../src/console-verbs.js";
import { forgetEvidence, rig } from "./glass-rig.js";

beforeEach(forgetEvidence); afterEach(forgetEvidence);
const inputs = async () => ({ coreCid: "0".repeat(64), pluginCids: [] as string[] });
const until = async (what: string, ok: () => boolean): Promise<void> => {
  for (let i = 0; i < 400 && !ok(); i++) await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  if (!ok()) throw new Error(`never: ${what}`);
};

test("RED: a standing wait renders as its tiddler in the pane; its button's dispatch ends it by `vessel end <wait>` with its named outcome, and the tiddler clears; CONTROL: a refusal lands by name and the wait stands", async () => {
  const waits = createWaits();
  const files = { wait: "files", waitsOn: "this tab's vessel worker to let go of its files", blocker: null, ends: "the worker ends cold and the files' hold frees" };
  const wiki = { wait: "wiki/notes", waitsOn: "its wake (ready, then ea)", blocker: "a tight wasm loop", ends: "its wait ends by name" };
  waits.set([files, wiki]);
  const calls: string[][] = [];
  const end = async (argv: readonly string[]): Promise<ConsoleResult> => {
    calls.push([...argv]);
    if (argv[2] === "wiki") return { ok: false, error: { code: "verb-not-held", message: "verb-not-held: no such line" } };
    waits.set([wiki]);   // the board clears the wait its end settled
    return { ok: true, data: { ended: "files", outcome: { ended: "vessel worker" } } };
  };
  const r = await rig();
  try {
    const result = await standPageMirror({ port: r.port, host: r.host, actor: "a", surface: () => "notes", mirrorInputs: inputs, waits: { model: waits, end } }, r.seams) as any;
    await result.settled;
    const wikiOf = result.tw.wiki;
    expect(wikiOf.getTiddler(WAIT_TIDDLER_PREFIX + "files")?.fields).toMatchObject({ wait: "files", "waits-on": files.waitsOn, ends: files.ends, console: 'lares("vessel", "end", "files")' });
    expect(wikiOf.getTiddler(WAIT_TIDDLER_PREFIX + "wiki/notes")?.fields).toMatchObject({ blocker: "a tight wasm loop", console: 'lares("vessel", "end", "wiki", "notes")' });
    const pane = r.host.shadowRoot!;
    await until("the wait board lists both waits", () => pane.querySelectorAll(".lar-wait-board .lar-wait").length === 2);
    expect(pane.querySelector('.lar-wait[data-lar-wait="wiki/notes"]')?.textContent).toContain("a tight wasm loop");

    (pane.querySelector('button[data-lar-wait-end="files"]') as HTMLElement).click();
    await until("the files wait ended", () => wikiOf.tiddlerExists(WAIT_ENDED_PREFIX + "files"));
    expect(calls).toEqual([["vessel", "end", "files"]]);
    expect(wikiOf.getTiddler(WAIT_ENDED_PREFIX + "files")?.fields).toMatchObject({ outcome: "ended", text: 'ended files: {"ended":"vessel worker"}' });
    expect(wikiOf.tiddlerExists(WAIT_TIDDLER_PREFIX + "files")).toBe(false);
    await until("the board lists the one wait left", () => pane.querySelectorAll(".lar-wait-board .lar-wait").length === 1);

    // CONTROL: a refused end lands its refusal by name, and the wait stands.
    (pane.querySelector('button[data-lar-wait-end="wiki/notes"]') as HTMLElement).click();
    await until("the wiki wait's refusal", () => wikiOf.tiddlerExists(WAIT_ENDED_PREFIX + "wiki/notes"));
    expect(calls[1]).toEqual(["vessel", "end", "wiki", "notes"]);
    expect(wikiOf.getTiddler(WAIT_ENDED_PREFIX + "wiki/notes")?.fields.outcome).toBe("verb-not-held");
    expect(wikiOf.tiddlerExists(WAIT_TIDDLER_PREFIX + "wiki/notes")).toBe(true);

    // The glass's verb and its waits stay in the tab: no port write carries either.
    expect(JSON.stringify(r.messages.filter((m) => m.type === "port:write"))).not.toMatch(new RegExp(`${WAIT_TIDDLER_PREFIX.replace(/[$/]/g, "\\$&")}|${WAIT_END_TITLE}`));
    // Every wait settled, the board leaves the pane.
    waits.set([]);
    await until("the board leaves", () => pane.querySelector(".lar-wait-board") === null);
    result.unmount();
  } finally { r.host.remove(); }
});
