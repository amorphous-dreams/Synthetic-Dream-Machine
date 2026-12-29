/** Read-only daemon face intent surface and its volatile, capability-gated state. */
import { LARES_DISPATCH_FIELD } from "@lararium/mesh/lar-uris";
import type { IntentPaneModel } from "@lararium/mesh/intent-view";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { TW5Engine } from "./tw5-vm.js";
import type { VerbContext, VerbReactor } from "./verb-dispatcher.js";
import { LARES_SURFACE_STATE, LARES_SURFACE_TAG, seedShadows } from "./daemon-ui-tiddlers.js";

export const INTENT_VIEW_CAP = "$:/temp/lares/caps/intent-view";
export const INTENT_STATE_TITLE = "$:/temp/lares/face-intents";
export const INTENT_PANE_TITLE = "$:/lares/ui/face-intents";
const PAGECTRL_TITLE = "$:/lares/ui/PageControls/face-intents";
const VERB_TITLE = "lar:///lararium.local.vm/verb/intent-view";

const PANE_BODY = `\\whitespace trim
! daemon · Face intents
<div class="lares-daemon-surface" data-lares-surface="face-intents">
<$list filter="[[${INTENT_VIEW_CAP}]get[text]match[1]]" variable="cap" emptyMessage="<p data-lares-intent-gated='1'>hold the intent-view capability</p>">
<$button data-lares-intent-refresh="1"><$action-setfield $tiddler="${VERB_TITLE}" verb="intent-view" ${LARES_DISPATCH_FIELD}="1"/>refresh</$button>
<$list filter="[list[${INTENT_STATE_TITLE}]]" variable="n" emptyMessage="<p data-lares-intent-empty='1'>No face intents yet — press refresh.</p>">
<$let idField={{{ [[id-]addsuffix<n>] }}} verbField={{{ [[verb-]addsuffix<n>] }}} statusField={{{ [[status-]addsuffix<n>] }}} countField={{{ [[count-]addsuffix<n>] }}} reasonField={{{ [[reason-]addsuffix<n>] }}} winnersField={{{ [[winners-]addsuffix<n>] }}} duplicatesField={{{ [[duplicates-]addsuffix<n>] }}} unknownField={{{ [[unknown-]addsuffix<n>] }}} voidField={{{ [[void-]addsuffix<n>] }}}>
<$let winners={{{ [[${INTENT_STATE_TITLE}]get<winnersField>] }}} duplicates={{{ [[${INTENT_STATE_TITLE}]get<duplicatesField>] }}} unknowns={{{ [[${INTENT_STATE_TITLE}]get<unknownField>] }}} voids={{{ [[${INTENT_STATE_TITLE}]get<voidField>] }}}>
<div class="lares-intent-entry" data-lares-intent-entry=<<n>>>
<span class="lares-intent-id"><$text text={{{ [[${INTENT_STATE_TITLE}]get<idField>] }}}/></span>
<span class="lares-intent-verb"><$text text={{{ [[${INTENT_STATE_TITLE}]get<verbField>] }}}/></span>
<span class="lares-intent-status"><$text text={{{ [[${INTENT_STATE_TITLE}]get<statusField>] }}}/></span>
<span class="lares-intent-count">outcomes: <$text text={{{ [[${INTENT_STATE_TITLE}]get<countField>] }}}/></span>
<$list filter="[[${INTENT_STATE_TITLE}]get<reasonField>!is[blank]]" variable="reason"><span class="lares-intent-unknown">unknown — <$text text=<<reason>>/></span></$list>
<$list filter="[enlist<winners>]" variable="cid"><div class="lares-intent-winner">winner <$text text=<<cid>>/></div></$list>
<$list filter="[enlist<duplicates>]" variable="cid"><div class="lares-intent-duplicate">duplicate <$text text=<<cid>>/></div></$list>
<$list filter="[enlist<unknowns>]" variable="cid"><div class="lares-intent-unknown-outcome">unknown outcome <$text text=<<cid>>/></div></$list>
<$list filter="[enlist<voids>]" variable="cid"><div class="lares-intent-void-after-act">void-after-act <$text text=<<cid>>/></div></$list>
</div>
</$let>
</$let>
</$list>
<$list filter="[list[${INTENT_STATE_TITLE}!!strays]]" variable="cid"><div class="lares-intent-stray">stray answer <$text text=<<cid>>/></div></$list>
<$list filter="[list[${INTENT_STATE_TITLE}!!refused]]" variable="why"><div class="lares-intent-refused">refused <$text text=<<why>>/></div></$list>
</$list>
</div>`;

const PAGECTRL_BODY = `\\whitespace trim
<$button class="tc-btn-invisible lares-pagecontrol" data-lares-summon="face-intents" tooltip="Open face intents">
<$action-setfield $tiddler="${LARES_SURFACE_STATE}" text="${INTENT_PANE_TITLE}"/>
{{$:/core/images/list-bullet}} intents
</$button>`;

interface TiddlerSpec { readonly [field: string]: string }
export const DAEMON_INTENT_TIDDLERS: readonly TiddlerSpec[] = [
  { title: INTENT_PANE_TITLE, type: "text/vnd.tiddlywiki", tags: LARES_SURFACE_TAG, text: PANE_BODY, caption: "intents" },
  { title: PAGECTRL_TITLE, type: "text/vnd.tiddlywiki", tags: "$:/tags/PageControls", text: PAGECTRL_BODY },
];

export function seedDaemonIntentTiddlers(tw5: TW5Engine): void {
  seedShadows(tw5, "intent", DAEMON_INTENT_TIDDLERS);
}

/**
 * PAINT ONE FACE'S INTENTS on the pane's volatile state, in the engine of whoever holds one: the verb answers data alone. Null says the
 * face holds no read there, and clears what an earlier answer left.
 */
export function paintIntents(tw5: Pick<TW5Engine, "setTiddler">, answer: Readonly<Record<string, unknown>> | null): void {
  tw5.setTiddler({ title: INTENT_VIEW_CAP, text: answer === null ? "0" : "1" });
  if (answer === null) { tw5.setTiddler({ title: INTENT_STATE_TITLE, text: "", list: "", strays: "", refused: "" }); return; }
  const { entries = [], strayAnswers = [], refused = [] } = answer as { entries?: IntentPaneModel["entries"]; strayAnswers?: readonly string[]; refused?: readonly { readonly refusal: string }[] };
  const fields: Record<string, string> = {
    title: INTENT_STATE_TITLE, list: entries.map((_, n) => String(n)).join(" "),
    strays: strayAnswers.join(" "), refused: refused.map((one) => one.refusal).join(" "),
  };
  entries.forEach((entry, n) => {
    fields[`id-${n}`] = entry.id.slice(0, 12);
    fields[`verb-${n}`] = entry.verb;
    fields[`status-${n}`] = entry.status;
    fields[`count-${n}`] = String(entry.outcomeCount);
    fields[`reason-${n}`] = entry.unknownReason ?? "";
    fields[`winners-${n}`] = entry.unknown ? "" : entry.winners.join(" ");
    fields[`duplicates-${n}`] = entry.duplicates.join(" ");
    fields[`unknown-${n}`] = entry.unknownOutcomes.join(" ");
    fields[`void-${n}`] = entry.voidAfterAct.join(" ");
  });
  tw5.setTiddler(fields);
}

/** The intent plane a caller's own face holds: its bag, its index, and the whole fold of it (`intentShowModel`). */
export interface IntentSeat { readonly bag: string; readonly face: number | null; readonly show: (target?: string) => Promise<Record<string, unknown>> }

/** `intent-view`: the caller's own face reads the plane of what it vowed, once its read cap on that bag stands. */
export function makeIntentViewReactor(seatOf: (context: VerbContext) => IntentSeat): VerbReactor {
  return async (args, context) => {
    const seat = seatOf(context);
    if (!(await context.cap("read", seat.bag)).ok) throw new VerbRefusal("intent-view-no-capability", "intent-view-no-capability: this face holds no read on its own intents");
    // `face=` names the face whose plane the store holder reads; this verb holds the asking face's plane alone.
    if (args["face"] !== undefined && Number(args["face"]) !== seat.face)
      throw new VerbRefusal("face-not-worn", `face-not-worn: this house reads the asking face's own intent plane; \`lares intent show face=${String(args["face"])}\` reads another from the terminal`);
    // THE ANSWER A CARD'S PAGE DRAWS: the whole fold, narrowed to `target` where the call names one.
    return { title: INTENT_STATE_TITLE, ...(await seat.show(typeof args["target"] === "string" && args["target"] !== "" ? args["target"] : undefined)) };
  };
}
