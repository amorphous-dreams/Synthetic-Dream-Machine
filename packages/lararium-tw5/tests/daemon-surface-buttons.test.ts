/**
 * daemon-surface-buttons — each button the daemon's own surface paints fires its verb when a person presses it, over a real
 * rendering of its pane: switcher and recipe, persona, circle, intent and roster, and `custody-clear`, which the root services
 * write after the person's yes.
 */
import { afterEach, describe, expect, test } from "vitest";
import {
  DAEMON_UI_TIDDLERS, DAEMON_PERSONA_TIDDLERS, DAEMON_CIRCLE_TIDDLERS, DAEMON_INTENT_TIDDLERS, DAEMON_ROSTER_TIDDLERS,
  SWITCHER_STATE_TITLE, PERSONA_STATE_TITLE, CIRCLE_STATE_TITLE, ROSTER_STATE_TITLE, INTENT_VIEW_CAP,
} from "../src/index.js";
import { PERSONA_MINT_NAME_TITLE } from "../src/daemon-persona-tiddlers.js";
import { recordSurface, type RecordedSurface } from "./recorded-surface.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

type Spec = Readonly<Record<string, string>>;
type Click = { readonly verb: string; readonly cls: string };

/** The pane in `specs` that paints the family's first button, transcluded as the root. */
function paneOf(specs: readonly Spec[], marker: string): string {
  const pane = specs.find((s) => (s["text"] ?? "").includes(marker));
  if (!pane) throw new Error(`no pane carries ${marker}`);
  return `<$transclude $tiddler="${pane["title"]}" $mode="block"/>`;
}

const FAMILIES: ReadonlyArray<{ name: string; specs: readonly Spec[]; marker: string; state: Array<Record<string, string>>; clicks: readonly Click[] }> = [
  {
    name: "switcher and recipe", specs: DAEMON_UI_TIDDLERS as readonly Spec[], marker: "lares-switch-btn",
    state: [{ title: SWITCHER_STATE_TITLE, list: "home", recipeSlug: "home", recipe: "lar:///b/one", availableBags: "lar:///b/two" }],
    clicks: [{ verb: "wiki-switch", cls: "lares-switch-btn" }, { verb: "remove-bag", cls: "lares-recipe-remove" }, { verb: "add-bag", cls: "lares-recipe-add-btn" }],
  },
  {
    name: "persona", specs: DAEMON_PERSONA_TIDDLERS as readonly Spec[], marker: "lares-persona-mint-btn",
    state: [{ title: PERSONA_STATE_TITLE, list: "0 1", active: "0", held: "0", others: "AFaceThisBrowserHolds", custody: "sealed", custodyClears: "face h0" }],
    clicks: [{ verb: "persona-wear", cls: "lares-persona-wear" }, { verb: "persona-mint", cls: "lares-persona-mint-btn" }, { verb: "custody-clear", cls: "lares-persona-clear-btn" }],
  },
  {
    name: "circle", specs: DAEMON_CIRCLE_TIDDLERS as readonly Spec[], marker: "lares-circle-unfollow",
    state: [{ title: CIRCLE_STATE_TITLE, list: "0", "nym-0": "nym-a", circle: "following" }],
    clicks: [{ verb: "circle-remove", cls: "lares-circle-unfollow" }],
  },
  {
    name: "intent", specs: DAEMON_INTENT_TIDDLERS as readonly Spec[], marker: "data-lares-intent-refresh",
    state: [{ title: INTENT_VIEW_CAP, text: "1" }],
    clicks: [{ verb: "intent-view", cls: "data-lares-intent-refresh" }],
  },
  {
    name: "roster", specs: DAEMON_ROSTER_TIDDLERS as readonly Spec[], marker: "lares-roster-refresh",
    // The hand verbs (harden · retire · un-retire · purge) render no button: each runs on a terminal alone (hitl-reads-a-hand).
    state: [
      { title: ROSTER_STATE_TITLE, list: "alpha", type: "application/json", text: JSON.stringify({ alpha: { lifecycle: "active" } }) },
    ],
    clicks: [
      { verb: "roster", cls: "lares-roster-refresh" }, { verb: "reconcile", cls: "lares-life-reconcile" },
    ],
  },
];

describe.skipIf(wikiSkip)(`every button of the daemon surface fires its verb${skipNote}`, () => {
  let surface: RecordedSurface | undefined;
  afterEach(() => { surface?.stop(); surface = undefined; });
  const stand = async (specs: readonly Spec[], marker: string, state: Array<Record<string, string>>): Promise<RecordedSurface> => {
    surface = await recordSurface(paneOf(specs, marker), [...specs.map((s) => ({ ...s })), ...state]);
    return surface;
  };
  const fired = (verb: string) => surface!.events.filter((e) => e["verb"] === verb);

  for (const family of FAMILIES) for (const click of family.clicks) {
    test(`${family.name} · ${click.verb}`, async () => {
      const s = await stand(family.specs, family.marker, family.state);
      // `custody-clear` asks the person to confirm: the person says yes.
      (s.engine as unknown as { $tw: { utils: { confirm?: unknown } } }).$tw.utils.confirm = () => true;
      expect(fired(click.verb), "CONTROL: nothing fires before the press").toEqual([]);
      expect(s.click(click.cls)).toBe(true);
      await s.flush();
      expect(fired(click.verb)).toHaveLength(1);
    });
  }

  test("persona-mint carries the pet name the person typed as `name`, and an empty field carries none", async () => {
    const mint = async (typed: string | null): Promise<Record<string, unknown> | undefined> => {
      const s = await stand(DAEMON_PERSONA_TIDDLERS as readonly Spec[], "lares-persona-mint-btn", [
        { title: PERSONA_STATE_TITLE, list: "", custody: "open" }, ...(typed === null ? [] : [{ title: PERSONA_MINT_NAME_TITLE, text: typed }])]);
      s.click("lares-persona-mint-btn");
      await s.flush();
      const asked = fired("persona-mint").at(-1);
      s.stop(); surface = undefined;
      return asked;
    };
    expect(await mint("gecko")).toMatchObject({ verb: "persona-mint", args: { name: "gecko" } });
    // With nothing typed the press still fires, and its `name` reads empty, which the vessel refuses by code.
    const bare = await mint(null);
    expect(bare).toMatchObject({ verb: "persona-mint" });
    expect(String((bare?.["args"] as Record<string, unknown> | undefined)?.["name"] ?? "")).toBe("");
  });
});
