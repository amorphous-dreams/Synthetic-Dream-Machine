/**
 * daemon-ui-tiddlers — the daemon UX widget (Layer 2 part a).
 *
 * The daemon inherits the wiki render cap (hasProjection), so it paints a real
 * TW5 story river. This module supplies the daemon-scoped CODE tiddlers that
 * compose the wiki-SWITCHER + recipe surface ON that river, and the worker verb
 * that feeds the switcher its LIVE state.
 *
 * SOVEREIGNTY SPLIT (hard rule):
 *   CODE  → born-from-source at daemon boot (setTiddler, deterministic per
 *           device). NOT bag-seeded — the $:/ live-surface filter (meme-provider)
 *           drops a $:/ put on the writing boot, so a bag-seed would not paint
 *           until a second boot. Born-from-source paints at once. The records
 *           rest in TiddlyWiki's shadow layer ({@link seedShadows}), never in a
 *           store, so no mirror receives a file the next boot would write over,
 *           and a hand's edit lands as an override the next seed leaves standing.
 *   STATE → LOCAL/unsynced. $:/temp/lares/surface (which panel) and $:/temp/lares/switcher
 *           (the live list) both route to the volatile temp slot through the bag-paths cascade's
 *           `$:/temp/` rule. Neither ever reaches a store, a disk, or another device.
 *
 * The parallel-cap surface is a LARES-owned switch — it never overloads TW5's
 * own $:/tags/Layout (that stays wiki-specific + untouched).
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/daemon-ui-tiddlers
 */

// Leaf subpath (NOT the barrel) — keeps automerge WASM out of any CJS plugin bundle this
// module's constants get pulled into (the reaction-router leaf-import rule).
import { LARES_DISPATCH_FIELD, LARES_VERB_ARG_PREFIX } from "@lararium/mesh/lar-uris";
import { NAMES_BOOK } from "@lararium/mesh/place-book";
import { WIKI_WORD } from "@lararium/mesh/realm-prefix";
import { SWITCHER_STATE_TITLE, userIdField } from "./beside-scope.js";
import type { TW5Engine } from "./tw5-vm.js";
import type { VerbReactor } from "./verb-dispatcher.js";

/** The volatile slot each daemon seed plugin's own tiddler rests in: device memory, no store, no mirror. */
export const DAEMON_SEED_PLUGIN_PREFIX = "$:/temp/lares/daemon-seed/";

/**
 * Lay one seed's born-from-source records into the shadow layer, as the plugin `name` under
 * {@link DAEMON_SEED_PLUGIN_PREFIX}. The records rest where no store and no mirror reaches them; each boot re-lays
 * them from source, and a hand's save of one writes an ordinary tiddler that overrides it.
 */
export function seedShadows(tw5: TW5Engine, name: string, records: ReadonlyArray<Record<string, string | string[]>>): void {
  tw5.setShadowTiddlers(`${DAEMON_SEED_PLUGIN_PREFIX}${name}`, records);
}

// ── Titles ─────────────────────────────────────────────────────────────────
/** The parallel-cap surface tag (organizational; the wrapper drives by state, not tag). */
export const LARES_SURFACE_TAG   = "$:/tags/Lares/Surface";
/** LOCAL state: which surface tiddler the wrapper shows (the volatile temp slot, never synced). */
export const LARES_SURFACE_STATE = "$:/temp/lares/surface";
/** LOCAL state: the live switcher list + pin/surface/recipe (volatile temp slot, never synced). */
export { SWITCHER_STATE_TITLE };
/** LOCAL state: the name typed for a wiki not made yet (volatile temp slot, never synced). */
const NEW_WIKI_STATE = "$:/temp/lares/state/new-realm";
const WRAPPER_TITLE   = "$:/lares/ui/surface-switch";
const WORKING_TITLE   = "$:/lares/ui/working-surface";
const PAGECTRL_TITLE  = "$:/lares/ui/PageControls/daemon";

// The volatile verb-summon namespace (mirrors mesh/lar-uris laresVerbUri). A button
// writes a tiddler titled `…/verb/<verb>` (PURE BEARING — the verb NAME, no args) carrying
// a `verb` field, the `lares-dispatch` MARKER (so the reaction-router fires — the loop-break,
// #48), and its per-invocation args as `arg-<name>` fields the router lifts into the
// structured payload. Kept as a literal here so the wikitext can build titles inline.
const VERB_PREFIX = "lar:///lararium.local.vm/verb/";

/** The LOCAL projection state: `uri` names the carrier root; `markdown` + `meta` hold the pair the
 *  button last projected. Routes to the volatile temp slot, never synced. */
export const PROJECT_STATE_TITLE = "$:/temp/lares/state/meme-project";

/** The button's action: the submission pair projected IN this wiki VM through the `meme-project`
 *  filter — the operator the face's `md` template renders through — so no verb leaves the VM. A uri
 *  that stands as no carrier root projects empty, and the fields read empty. */
export const PROJECT_ACTION =
  `<$action-setfield $tiddler="${PROJECT_STATE_TITLE}" markdown={{{ [{${PROJECT_STATE_TITLE}!!uri}meme-project[md]] }}} meta={{{ [{${PROJECT_STATE_TITLE}!!uri}meme-project[md.meta]] }}}/>`;

// ── The four CODE tiddlers ───────────────────────────────────────────────────

/** 1. The slot above the story — draws the panel $:/temp/lares/surface names, with a button that closes it, and draws
 *  nothing while it names none: a person who just arrived reads the welcome first. Driven by state, not by
 *  $:/tags/Layout. */
const WRAPPER_BODY = `<$list filter="[{${LARES_SURFACE_STATE}}!is[blank]]" variable="panel">
<$button class="lares-surface-close" tooltip="close this panel"><$action-deletetiddler $tiddler="${LARES_SURFACE_STATE}"/>close</$button>

<$transclude $tiddler=<<panel>> $mode="block"/>
</$list>`;

/** 2. The Working Surface — composes the wiki-switcher (live list + pin flags +
 *  on-select) TOGETHER WITH the recipe view/edit surface. */
const WORKING_BODY = `\\whitespace trim
\\function wiki.field() [<wiki>addprefix[name-]]
\\function wiki.reads(wiki) [<wiki>addprefix[${NAMES_BOOK}]get[caption]trim[]!is[blank]] ~[[${SWITCHER_STATE_TITLE}]get<wiki.field>!is[blank]] ~[<wiki>]
\\function wiki.page() [<currentTiddler>addprefix[${NAMES_BOOK}]]
\\function wikis.loose() [list[${SWITCHER_STATE_TITLE}]] :filter[function[wiki.page]get[names]else[]!match[realm]] :filter[function[wiki.page]tags[]field:names[realm]count[]match[0]]
\\function wikis.in(realm) [list[${SWITCHER_STATE_TITLE}]] :filter[function[wiki.page]tags[]match<realm>]
\\function words.all() [list[${SWITCHER_STATE_TITLE}]] :map[function[wiki.reads],<currentTiddler>] [prefix[${NAMES_BOOK}]field:names[realm]get[caption]] +[lowercase[]]
\\function words.in(realm) [function[wikis.in],<realm>] [function[wikis.loose]] :map[function[wiki.reads],<currentTiddler>] [<realm>get[caption]] +[lowercase[]]
\\procedure wiki-entry(wikiSlug)
<$let heldHit={{{ [enlist{${SWITCHER_STATE_TITLE}!!held}] +[match<wikiSlug>] }}} surfaceHit={{{ [{${SWITCHER_STATE_TITLE}!!surface}match<wikiSlug>] }}} awakeHit={{{ [enlist{${SWITCHER_STATE_TITLE}!!awake}] +[match<wikiSlug>] }}}>
<div class="lares-switcher-entry">
<$button class="lares-switch-btn" data-lares-wiki=<<wikiSlug>>>
<$action-setfield $tiddler="${VERB_PREFIX}wiki-switch" verb="wiki-switch" ${LARES_DISPATCH_FIELD}="1" ${LARES_VERB_ARG_PREFIX}slug=<<wikiSlug>>/>
<$text text={{{ [function[wiki.reads],<wikiSlug>] }}}/><$list filter="[<awakeHit>minlength[1]]" variable="_">&#32;<span class="lares-awake-mark" data-lares-awake=<<wikiSlug>>>awake</span></$list><$list filter="[<heldHit>minlength[1]]" variable="_">&#32;<span class="lares-pin" data-lares-pin=<<wikiSlug>>>📌</span></$list><$list filter="[<surfaceHit>minlength[1]]" variable="_">&#32;<span class="lares-surface-mark">◀</span></$list>
</$button>
</div>
</$let>
\\end
\\procedure wiki-maker(typed taken into says hint)
<$let word="${WIKI_WORD.source}" slug={{{ [<typed>get[slug]trim[]] }}} result={{{ [<typed>addsuffix[/answer]] }}}>
<$edit-text tiddler=<<typed>> field="slug" tag="input" placeholder=<<hint>>/>&#32;<$list filter="[<slug>regexp<word>] -[subfilter<taken>]" variable="_" emptyMessage="""<$list filter="[<slug>!is[blank]]" variable="_"><span class="lares-wiki-new-why"><$text text={{{ [subfilter<taken>match<slug>then[stands already]] ~[[small letters, digits and dashes, with no space]] }}}/></span></$list>""">
<$button class="lares-wiki-new-btn" data-lares-new-wiki=<<slug>> data-lares-new-in={{{ [<into>!is[blank]] ~[<slug>] }}}>
<$action-call $word="lar:///engine.place.makes" title={{{ [<into>!is[blank]addsuffix[:lar://]addsuffix<slug>addsuffix[/]] ~[<slug>addsuffix[:lar:///]] }}} create="true" $result=<<result>> $request=<<result>>/>
<$text text=<<says>>/>&#32;<$text text=<<slug>>/>
</$button>
</$list>
<$list filter="[<result>get[band]match[void]]" variable="_"><$transclude $variable="lares-call-card" result=<<result>> request=<<result>>/></$list>
</$let>
\\end
! daemon · Working Surface

<div class="lares-daemon-surface" data-lares-surface="working">

<h2 class="lares-switcher-title">Wikis</h2>
<div class="lares-switcher-list">
<$list filter="[list[${SWITCHER_STATE_TITLE}]limit[1]]" variable="_" emptyMessage="<p class='lares-empty' data-lares-empty='wikis'>No wikis yet. Make a realm below.</p>"/>
<$list filter="[function[wikis.loose]]" variable="one"><<wiki-entry wikiSlug=\`$(one)$\`>></$list>
</div>
<$list filter="[prefix[${NAMES_BOOK}]field:names[realm]sort[caption]]" variable="realm">
<$let home={{{ [<realm>removeprefix[${NAMES_BOOK}]] }}}>
<div class="lares-realm" data-lares-realm=<<home>>>
<$list filter="[list[${SWITCHER_STATE_TITLE}]match<home>]" variable="_" emptyMessage="<h3><$text text={{{ [<realm>get[caption]] }}}/></h3>"><<wiki-entry wikiSlug=\`$(home)$\`>></$list>
<div class="lares-realm-wikis" style="padding-left:1.5em">
<$list filter="[function[wikis.in],<realm>]" variable="one"><<wiki-entry wikiSlug=\`$(one)$\`>></$list>
<div class="lares-wiki-here"><$transclude $variable="wiki-maker" typed={{{ [<home>addprefix[${NEW_WIKI_STATE}/]] }}} taken="[function[words.in],<realm>]" into=<<home>> says="make the wiki" hint={{{ [[a new wiki in]] [<realm>get[caption]] +[join[ ]] }}}/></div>
</div>
</div>
</$let>
</$list>
<$list filter="[{${SWITCHER_STATE_TITLE}!!refused}!is[blank]]" variable="why"><p class="lares-switcher-refused" data-lares-refused><$text text=<<why>>/></p></$list>
<div class="lares-wiki-new"><$transclude $variable="wiki-maker" typed="${NEW_WIKI_STATE}" taken="[function[words.all]]" says="make the realm" hint="a new realm, like garden"/></div>

<h2 class="lares-recipe-title">Recipe —&#32;<$text text={{{ [{${SWITCHER_STATE_TITLE}!!recipeSlug}!is[blank]] :map[function[wiki.reads],<currentTiddler>] ~[[(none)]] }}}/></h2>
<div class="lares-recipe" data-lares-recipe={{${SWITCHER_STATE_TITLE}!!recipeSlug}}>
<div class="lares-recipe-list">
<$list filter="[enlist{${SWITCHER_STATE_TITLE}!!recipe}]" variable="bagUri" emptyMessage="<p class='lares-empty' data-lares-empty='recipe'>(recipe empty — add a bag below)</p>">
<div class="lares-recipe-entry"><span class="lares-recipe-bag"><$text text=<<bagUri>>/></span>&#32;<$button class="lares-recipe-remove" data-lares-remove=<<bagUri>>><$action-setfield $tiddler="${VERB_PREFIX}remove-bag" verb="remove-bag" ${LARES_DISPATCH_FIELD}="1" ${LARES_VERB_ARG_PREFIX}slug={{${SWITCHER_STATE_TITLE}!!recipeSlug}} ${LARES_VERB_ARG_PREFIX}bagUrl=<<bagUri>>/>remove</$button></div>
</$list>
</div>
<div class="lares-recipe-add">
<p class="lares-recipe-add-label">Add a bag:</p>
<$list filter="[enlist{${SWITCHER_STATE_TITLE}!!availableBags}]" variable="bagUri" emptyMessage="<p class='lares-empty' data-lares-empty='available'>(no other bags to add)</p>">
<div class="lares-recipe-entry"><span class="lares-recipe-bag"><$text text=<<bagUri>>/></span>&#32;<$button class="lares-recipe-add-btn" data-lares-add=<<bagUri>>><$action-setfield $tiddler="${VERB_PREFIX}add-bag" verb="add-bag" ${LARES_DISPATCH_FIELD}="1" ${LARES_VERB_ARG_PREFIX}slug={{${SWITCHER_STATE_TITLE}!!recipeSlug}} ${LARES_VERB_ARG_PREFIX}bagUrl=<<bagUri>>/>add</$button></div>
</$list>
</div>
</div>

<h2 class="lares-project-title">Project a submission</h2>
<div class="lares-project" data-lares-project>
<p class="lares-project-label">Render one carrier the daemon's wiki holds to its markdown + meta pair — the in-VM projection, the same law&#32;<code>$tw.lares.meme.project(uri, "md")</code>&#32;carries; the pair lands on the projection state tiddler:</p>
<div class="lares-project-entry">uri:&#32;<$edit-text tiddler="${PROJECT_STATE_TITLE}" field="uri" tag="input" placeholder="lar:///… carrier address"/></div>
<$button class="lares-project-btn" data-lares-project-btn>
${PROJECT_ACTION}
project
</$button>
<$list filter="[[${PROJECT_STATE_TITLE}]has[markdown]]" variable="_">
<pre class="lares-project-markdown" data-lares-project-markdown><$text text={{${PROJECT_STATE_TITLE}!!markdown}}/></pre>
<pre class="lares-project-meta" data-lares-project-meta><$text text={{${PROJECT_STATE_TITLE}!!meta}}/></pre>
</$list>
</div>

</div>`;

/** The action the sidebar button fires: name the Working Surface as the active panel.
 *  It does NOT $action-navigate — the wrapper already sits open in the daemon story
 *  (seeded at boot), and navigation in a headless Worker references `window`. Toggling
 *  $:/temp/lares/surface just re-transcludes the wrapper in place — no story navigation. */
const SUMMON_ACTION = `<$action-setfield $tiddler="${LARES_SURFACE_STATE}" text="${WORKING_TITLE}"/>`;

/** 3. The $:/tags/PageControls sidebar button. */
const PAGECTRL_BODY = `\\whitespace trim
<$button class="tc-btn-invisible lares-pagecontrol" data-lares-summon="daemon" tooltip="Open the daemon working surface">
${SUMMON_ACTION}
{{$:/core/images/list-bullet}} daemon
</$button>`;

interface TiddlerSpec { readonly [field: string]: string }

/**
 * The born-from-source daemon CODE tiddlers: the parallel-cap wrapper switch, the
 * Working Surface (switcher + recipe), and the $:/tags/PageControls sidebar button.
 *
 * The in-daemon KEYBOARD shortcut is deliberately NOT seeded: adding a
 * $:/tags/KeyboardShortcut tiddler at runtime wakes TW5's keyboard manager, which
 * touches `window`/`document` — undefined in the daemon's headless Worker, a fatal
 * boot fault. The UNIVERSAL summon (the app-shell Ctrl+Shift+D, main.ts) covers the
 * keyboard affordance from EVERY wiki anyway — the reachability caveat — so the chord
 * lives on the host chrome (where `window` exists), not inside the worker-bound wiki.
 */
export const DAEMON_UI_TIDDLERS: readonly TiddlerSpec[] = [
  // The wrapper renders via $:/tags/AboveStory — a standard always-visible page slot
  // ABOVE the story river. This deliberately avoids the story river: opening a tiddler
  // in $:/StoryList fires the navigator's scroll path, which references `window`
  // (undefined in the headless Worker). AboveStory renders like any boot content.
  { title: WRAPPER_TITLE, type: "text/vnd.tiddlywiki", tags: "$:/tags/AboveStory", text: WRAPPER_BODY },
  { title: WORKING_TITLE, type: "text/vnd.tiddlywiki", tags: LARES_SURFACE_TAG, text: WORKING_BODY, caption: "daemon" },
  { title: PAGECTRL_TITLE, type: "text/vnd.tiddlywiki", tags: "$:/tags/PageControls", text: PAGECTRL_BODY },
];

/**
 * Seed the born-from-source daemon UI tiddlers into the live TW5 wiki's shadow layer.
 * Idempotent (each call re-lays the shadow plugin).
 *
 * MUST run before the first render (the daemon island's onEa): the wrapper rides `$:/tags/AboveStory`, so seeded
 * pre-render the switcher paints like any boot content. On a headless daemon the tiddlers simply rest.
 */
export function seedDaemonUiTiddlers(tw5: TW5Engine): void {
  seedShadows(tw5, "ui", DAEMON_UI_TIDDLERS);
}

// ── The switcher-state worker verb (the IN path: main → LOCAL push) ──────────

/**
 * makeSwitcherStateReactor — the `switcher-state` worker verb. Main pushes the live
 * activation state (the wikis it names · the awake ones · held pins · projection surface · home recipe) and
 * this writes the LOCAL, volatile $:/temp/lares/switcher tiddler so the projected
 * switcher re-renders. Reactive (fired on every activation change + summon), never a
 * poll. The tiddler lives in the volatile temp slot — it never syncs cross-device.
 */
export function makeSwitcherStateReactor(tw5: TW5Engine): VerbReactor {
  return async (args) => {
    const str = (k: string): string => (typeof args[k] === "string" ? (args[k] as string) : "");
    // A wiki another face handed over runs under its maker's id; `name-<slug>` holds the word a person reads for it.
    const names = Object.entries((args["names"] ?? {}) as Record<string, unknown>).flatMap(([slug, word]) => (typeof word === "string" && word !== "" ? [[`name-${slug}`, word]] : []));
    // Whom this face signs as in each wiki (`userIdOf`), as `user-id-<slug>`; a wiki it signs nowhere in carries no field.
    const userIds = Object.entries((args["userIds"] ?? {}) as Record<string, unknown>).flatMap(([slug, id]) => (typeof id === "string" && id !== "" ? [[userIdField(slug), id]] : []));
    tw5.setTiddler({
      ...Object.fromEntries([...names, ...userIds]) as Record<string, string>,
      title:      SWITCHER_STATE_TITLE,
      list:          str("wikis"),       // every wiki this vessel names — the switcher iterates [list[…]]
      handed:        JSON.stringify(Array.isArray(args["handed"]) ? args["handed"] : []), // the wikis somebody handed over, each with its maker and that maker's words
      awake:         str("active"),      // the ones whose island stands now
      held:          str("held"),
      surface:       str("surface"),
      refused:       str("refused"),     // why the wiki last asked for stayed shut, blank once one opens
      recipeSlug:    str("recipeSlug"),
      recipe:        str("recipe"),
      availableBags: str("availableBags"),
      ts:            new Date().toISOString(),
    });
    return { seeded: true, title: SWITCHER_STATE_TITLE };
  };
}
