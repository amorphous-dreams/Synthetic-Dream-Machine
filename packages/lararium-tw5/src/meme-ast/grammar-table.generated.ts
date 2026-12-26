/**
 * grammar-table.generated.ts — GENERATED. Do not hand-edit.
 *
 * Source of record: packages/lararium-tw5/tiddlers/sigil-*.tid (tag SharktoothSigil).
 * Regenerate: tsx scripts/build-grammar-table.ts
 * Check for drift: tsx scripts/build-grammar-table.ts --check
 */

import type { SigilRule, FamilyRule } from "./types.js";

/** Shared opener for bounded recovery, independent of any one sigil pattern. */
export const GENERATED_MARK_OPEN_SOURCE = "<<~\\s*(\\\\?[A-Za-z][\\w-]*)";

export const GENERATED_SIGILS: SigilRule[] = [
  { name: "ahu", kind: "child-slot", openPattern: "<<~[^>]*\\bahu\\s+slot=`(#\\/[\\wāēīōūʻ-]+(?:\\/[\\wāēīōūʻ-]+)*)`(?:\\s+to=`([^`]*)`)?\\s*>>", closePattern: "<<~\\/ahu\\s*>>", flow: "block" },
  { name: "aka", kind: "edge-sugar", pattern: "<<~\\s*aka\\s+([\\w-]+\\s+)?(?:uri|slot)=`([^`]*)`\\s*>>", defaultFamily: "observe" },
  { name: "branch", kind: "concurrency", pattern: "<<~\\s*branch\\s+to=`([^`]*)`\\s*>>", aliasFor: "lele" },
  { name: "confidence", kind: "metadata", pattern: "<<~\\s*confidence\\b([\\s\\S]*?)>>" },
  { name: "config", kind: "relation", pattern: "<<~\\s*config\\s+name=`([\\w.-]+)`(?:\\s+params=`([^`]*)`)?\\s*>>" },
  { name: "const", kind: "pragma-alias", openPattern: "<<~\\s*const\\s+name=`([\\w-]+)`\\s+value=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/const\\s*>>", pragmaPattern: "<<~!\\s*const\\s+name=`([\\w-]+)`\\s+value=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", aliasFor: "waiho" },
  { name: "constraint", kind: "edge-alias", pattern: "<<~\\s*constraint(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sslot=`([^`]*)`)|)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sfrom=`([^`]*)`)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sto=`([^`]*)`)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\srole=`([^`]*)`)|)(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>", aliasFor: "pono" },
  { name: "define", kind: "pragma-alias", openPattern: "<<~!?\\s*define\\s+name=`(~?[\\w-]+)`(?:\\s+params=`([^`]*)`)?(?:\\s+([^>]*?))?\\s*>>", closePattern: "<<~\\/define\\s*>>", aliasFor: "wehe" },
  { name: "dispatcher", kind: "edge-sugar" },
  { name: "elif", kind: "control", pattern: "<<~\\s*elif\\s+filter=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", aliasFor: "kahawai" },
  { name: "else", kind: "control", pattern: "<<~\\s*else\\s*>>", aliasFor: "mukuwai" },
  { name: "flows", kind: "relation", pattern: "<<~\\s*flows\\s+name=`([\\w.-]+)`(?:\\s+path=`([^`]*)`)?\\s*>>" },
  { name: "for", kind: "control", openPattern: "<<~\\s*for\\s+filter=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/for\\s*>>", aliasFor: "huli" },
  { name: "fragment", kind: "child-slot", openPattern: "<<fragment\\s+slot=`(#\\/[\\wāēīōūʻ-]+(?:\\/[\\wāēīōūʻ-]+)*)`(?:\\s+to=`([^`]*)`)?\\s*>>", closePattern: "<</fragment\\s*>>", aliasFor: "ahu", flow: "block" },
  { name: "frame-eot", kind: "frame", pattern: "<<\\^[^>\\n]*&#x0004;", flow: "block", code: "&#x0004;" },
  { name: "frame-etx", kind: "frame", pattern: "<<\\^[^>\\n]*&#x0003;", flow: "block", code: "&#x0003;" },
  { name: "frame-soh", kind: "frame", pattern: "<<\\^[^>\\n]*&#x0001;", flow: "block", code: "&#x0001;" },
  { name: "frame-soh2", kind: "frame", pattern: "<<\\^[^>\\n]*&#x0011;", flow: "block", code: "&#x0011;" },
  { name: "frame-stx", kind: "frame", pattern: "<<\\^[^>\\n]*&#x0002;", flow: "block", code: "&#x0002;" },
  { name: "function", kind: "pragma-alias", pattern: "<<~\\s*function\\s+name=`([\\w-]+)`(?:\\s+([^>]*?))?\\s*>>" },
  { name: "guard", kind: "edge-alias", pattern: "<<~\\s*guard\\s+scope=`([^`]*)`\\s*>>", aliasFor: "kapu" },
  { name: "hana", kind: "guest-grammar", openPattern: "<<~\\s*hana\\s+grammar=`([^`]*)`(?:\\s+body=`([^`]*)`)?\\s*>>", closePattern: "<<~\\/hana\\s*>>" },
  { name: "has", kind: "relation", pattern: "<<~\\s*has\\s+entity=`([\\w-]+)`(?:\\s+name=`([\\w.-]+)`)?(?:\\s+params=`([^`]*)`)?\\s*>>" },
  { name: "heihei", kind: "control", openPattern: "<<~\\s*heihei\\s+filter=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/heihei\\s*>>" },
  { name: "helu", kind: "pragma", openPattern: "<<~!?\\s*helu\\s+name=`([\\w-]+)`(?:\\s+params=`([^`]*)`)?(?:\\s+filter=`([^`]*)`)?\\s*>>", closePattern: "<<~\\/helu\\s*>>" },
  { name: "hoike", kind: "metadata", pattern: "<<~\\s*hoike(?=[\\s>])(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sslot=`([^`]*)`)|)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sheld=`([^`]*)`)|)(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>" },
  { name: "holo", kind: "concurrency", openPattern: "<<~\\s*holo\\s*>>", closePattern: "<<~\\/holo\\s*>>" },
  { name: "hoolele", kind: "concurrency", pattern: "<<~\\s*hoolele\\s+to=`([^`]*)`\\s*>>" },
  { name: "hui", kind: "concurrency", openPattern: "<<~\\s*hui\\s*>>", closePattern: "<<~\\/hui\\s*>>" },
  { name: "huli", kind: "control", openPattern: "<<~\\s*huli\\s+filter=`([^`]*)`(?:\\s+as=`([^`]*)`)?(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/huli\\s*>>" },
  { name: "if", kind: "control", openPattern: "<<~\\s*if\\s+filter=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/if\\s*>>", aliasFor: "wai" },
  { name: "import", kind: "edge-alias", pattern: "<<~\\s*import\\s+uri=`([^`]*)`(?:\\s+key=`([^`]*)`)?\\s*>>", aliasFor: "kahea" },
  { name: "integrity", kind: "relation", pattern: "<<~\\s*integrity\\s+name=`([\\w.-]+)`(?:\\s+params=`([^`]*)`)?\\s*>>" },
  { name: "kahawai", kind: "control", pattern: "<<~\\s*kahawai\\s+filter=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>" },
  { name: "kahea", kind: "edge-sugar", layer: "both", openPattern: "<<~\\s*kahea\\s+([a-z][\\w-]*)(?:\\s+([^>]*?))?\\s*>>", closePattern: "<<~\\/kahea\\s*>>", pattern: "<<~\\s*kahea(?:(?!(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sname=`)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\suri=`([^`]*)`)|(?!(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\suri=`)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sname=`([^`]*)`)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sparams=`([^`]*)`)|)|(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sfrom=`([^`]*)`)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sto=`([^`]*)`))(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>", defaultFamily: "dataflow" },
  { name: "kanawai", kind: "edge-sugar", pattern: "<<~\\s*kanawai\\s+([\\w-]+\\s+)?(?:uri|slot)=`([^`]*)`\\s*>>", defaultFamily: "observe" },
  { name: "kapu", kind: "edge-sugar", openPattern: "<<~\\s*kapu\\s+scope=`([^`]*)`(?:\\s+to=`([^`]*)`)?\\s*>>", closePattern: "<<~\\/kapu\\s*>>", pattern: "<<~\\s*kapu\\s+scope=`([^`]*)`(?:\\s+to=`([^`]*)`)?\\s*>>" },
  { name: "kau", kind: "child-slot", pattern: "<<~\\s*kau(?:\\s+slot=`(#[\\w-]+)`)?\\s+name=`([\\w][\\w.-]*)`(?:\\s+props=`([^`]*)`)?\\s*>>" },
  { name: "kue", kind: "metadata", pattern: "<<~\\s*kue(?=[\\s>])(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\svoice=`([^`]*)`)|)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\skey=`([^`]*)`)|)(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>" },
  { name: "kukali", kind: "leaf", pattern: "<<~\\s*kukali(?:\\s+trigger=`([^`]*)`)?\\s*>>" },
  { name: "kumu", kind: "pragma", openPattern: "<<~!?\\s*kumu\\s+name=`(~?[\\w-]+)`(?:\\s+params=`([^`]*)`)?(?:\\s+([^>]*?))?\\s*>>", closePattern: "<<~\\/kumu\\s*>>" },
  { name: "lares", kind: "frame", pattern: "<<~\\s*lares(?:\\s+(?:act=(?:`[^`]*`|<<~?\\s*[^\\s>`]+(?:\\s+(?:[\\w.-]+=(?:```[\\s\\S]*?```|`[^`]*`)|[^\\s>`=]+))*\\s*>>)|(?:get|put|delete|rename|filter|title|text|to|mu|aperture|recipe|face|slot|base|after)=`[^`]*`))*(?:\\s+emote=`([^`]*)`)?(?:\\s+(?:act=(?:`[^`]*`|<<~?\\s*[^\\s>`]+(?:\\s+(?:[\\w.-]+=(?:```[\\s\\S]*?```|`[^`]*`)|[^\\s>`=]+))*\\s*>>)|(?:get|put|delete|rename|filter|title|text|to|mu|aperture|recipe|face|slot|base|after)=`[^`]*`))*\\s*>>" },
  { name: "law", kind: "edge-alias", pattern: "<<~\\s*law\\s+uri=`([^`]*)`\\s*>>", aliasFor: "kanawai", weave: { tongue: "en" } },
  { name: "lele", kind: "concurrency", pattern: "<<~\\s*lele\\s+to=`([^`]*)`\\s*>>" },
  { name: "let", kind: "pragma-alias", openPattern: "<<~\\s*let\\s+name=`([\\w-]+)`\\s+value=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/let\\s*>>", aliasFor: "waiho" },
  { name: "link", kind: "edge-alias", pattern: "<<~\\s*link\\s+uri=`([^`]*)`\\s*>>", aliasFor: "loulou" },
  { name: "loops", kind: "frame", pattern: "<<~\\s*loops\\s+phases=`([^`]*)`\\s*>>" },
  { name: "loulou", kind: "edge-sugar", pattern: "<<~\\s*loulou\\s+uri=`([^`]*)`\\s*>>", defaultFamily: "relation" },
  { name: "meme", kind: "context", openPattern: "<<~\\s*meme\\s+uri=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/meme\\s*>>" },
  { name: "moolelo", kind: "metadata", pattern: "<<~\\s*moolelo(?=[\\s>])(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sheld=`([^`]*)`)|)(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>" },
  { name: "moves", kind: "relation", pattern: "<<~\\s*moves\\s+name=`([\\w.-]+)`(?:\\s+params=`([^`]*)`)?\\s*>>" },
  { name: "mu", kind: "relation", pattern: "<<~\\s*mu\\s+name=`([\\w.-]+)`(?:\\s+params=`([^`]*)`)?\\s*>>" },
  { name: "mukuwai", kind: "control", pattern: "<<~\\s*mukuwai\\s*>>" },
  { name: "operator", kind: "frame", pattern: "<<~\\s*operator\\s+emote=`([^`]*)`\\s*>>" },
  { name: "oracle", kind: "frame", pattern: "<<~\\s*oracle\\b([\\s\\S]*?)>>" },
  { name: "papalohe", kind: "edge-sugar", pattern: "<<~\\s*papalohe(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sslot=`([^`]*)`)|)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sfrom=`([^`]*)`)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sto=`([^`]*)`)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\slistenable=`([^`]*)`)|)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\ssubscribable=`([^`]*)`)|)(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>" },
  { name: "persona", kind: "relation", pattern: "<<~\\s*persona\\s+name=`([\\w.-]+)`(?:\\s+params=`([^`]*)`)?\\s*>>" },
  { name: "pin", kind: "edge-alias", pattern: "<<~\\s*pin\\s+uri=`([^`]*)`\\s*>>", aliasFor: "aka", weave: { tongue: "en" } },
  { name: "pono", kind: "edge-sugar", pattern: "<<~\\s*pono(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sslot=`([^`]*)`)|)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sfrom=`([^`]*)`)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sto=`([^`]*)`)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\srole=`([^`]*)`)|)(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>" },
  { name: "pranala", kind: "edge", inlinePattern: "<<~\\s*pranala(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sslot=`([^`]*)`)|)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sfrom=`([^`]*)`)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sto=`([^`]*)`)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sfamily=`([^`]*)`)|)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\srole=`([^`]*)`)|)(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>", blockPattern: "<<~\\s*pranala(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sslot=`([^`]*)`)|)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sfrom=`([^`]*)`)(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sto=`([^`]*)`)(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>([\\s\\S]*?)<<~\\/pranala\\s*>>", closePattern: "<<~\\/pranala\\s*>>", defaultFamily: "relation" },
  { name: "pranala-header", kind: "header", pattern: "<<~\\s*\\?\\s+to=`([^`]*)`\\s*>>" },
  { name: "procedure", kind: "pragma-alias", openPattern: "<<~!?\\s*procedure\\s+name=`(~?[\\w-]+)`(?:\\s+params=`([^`]*)`)?(?:\\s+([^>]*?))?\\s*>>", closePattern: "<<~\\/procedure\\s*>>", aliasFor: "wehe" },
  { name: "puka", kind: "concurrency", openPattern: "<<~\\s*puka\\s*>>", closePattern: "<<~\\/puka\\s*>>" },
  { name: "query", kind: "query-alias", pattern: "<<~\\s*query\\s+filter=`([^`]*)`\\s*>>", aliasFor: "ui" },
  { name: "race", kind: "concurrency-alias", openPattern: "<<~\\s*race\\s*>>", closePattern: "<<~\\/race\\s*>>", aliasFor: "holo" },
  { name: "rush", kind: "concurrency-alias", openPattern: "<<~\\s*rush\\s*>>", closePattern: "<<~\\/rush\\s*>>", aliasFor: "puka" },
  { name: "saksi", kind: "metadata", pattern: "<<~\\s*saksi(?=[\\s>])(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\svoice=`([^`]*)`)|)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sscope=`([^`]*)`)|)(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>" },
  { name: "scale", kind: "ordered-scale", pattern: "<<~\\s*scale\\s+name=`([\\w-]+)`(?:\\s+ranks=`([^`]*)`)?\\s*>>" },
  { name: "season", kind: "relation", pattern: "<<~\\s*season\\s+name=`([\\w.-]+)`(?:\\s+params=`([^`]*)`)?\\s*>>" },
  { name: "set", kind: "frame", pattern: "<<~\\s*set\\b((?:[^>]|>(?!>))*)>>" },
  { name: "shrine", kind: "relation", pattern: "<<~\\s*shrine\\s+name=`([\\w.-]+)`(?:\\s+params=`([^`]*)`)?\\s*>>" },
  { name: "stage", kind: "mask-summon", pattern: "<<~\\s*stage\\s+rank=`(\\d+)`(?:\\s+name=`([^`]*)`)?\\s*>>" },
  { name: "stance", kind: "stance", pattern: "<<~\\s*stance(?:\\s+named=`([^`]*)`)?\\s*>>" },
  { name: "status", kind: "metadata", pattern: "<<~\\s*status\\s+text=`([^`]*)`\\s*>>" },
  { name: "suspends", kind: "leaf", pattern: "<<~\\s*suspends(?:\\s+trigger=`([^`]*)`)?\\s*>>", aliasFor: "kukali" },
  { name: "syad", kind: "metadata", pattern: "<<~\\s*syad\\b([\\s\\S]*?)>>" },
  { name: "sync", kind: "concurrency-alias", openPattern: "<<~\\s*sync\\s*>>", closePattern: "<<~\\/sync\\s*>>", aliasFor: "hui" },
  { name: "talk-story", kind: "metadata", pattern: "<<~\\s*talk-story(?=[\\s>])(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sslot=`([^`]*)`)|)(?:(?=(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*?\\sground=`([^`]*)`)|)(?:```(?:(?!```)[\\s\\S])*```|`(?!``)[^`]*`|[^`>]|>(?!>))*>>" },
  { name: "task", kind: "guest-grammar-alias", openPattern: "<<~\\s*task\\s+grammar=`([^`]*)`(?:\\s+body=`([^`]*)`)?\\s*>>", closePattern: "<<~\\/task\\s*>>", aliasFor: "hana" },
  { name: "tick", kind: "concurrency", openPattern: "<<~\\s*tick\\s*>>", closePattern: "<<~\\/tick\\s*>>" },
  { name: "tiddler", kind: "context-alias", openPattern: "<<~\\s*tiddler\\s+uri=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/tiddler\\s*>>", aliasFor: "meme" },
  { name: "toml", kind: "data", pattern: "```toml(?:[ \\t]+([A-Za-z0-9_-]+))?[ \\t]*\\n([\\s\\S]*?)```" },
  { name: "transclude", kind: "edge-alias", pattern: "<<~\\s*transclude\\s+uri=`([^`]*)`(?:\\s+key=`([^`]*)`)?\\s*>>", aliasFor: "kahea", weave: { tongue: "en" } },
  { name: "type", kind: "pragma", openPattern: "<<~\\s*type\\s+name=`([\\w~-]+)`(?:\\s+([^>]*?))?\\s*>>", closePattern: "<<~\\/type\\s*>>" },
  { name: "typos", kind: "pragma", openPattern: "<<~\\s*typos\\s+name=`([\\w~-]+)`(?:\\s+([^>]*?))?\\s*>>", closePattern: "<<~\\/typos\\s*>>" },
  { name: "ui", kind: "query", pattern: "<<~\\s*ui\\s+filter=`([^`]*)`\\s*>>" },
  { name: "var", kind: "pragma-alias", openPattern: "<<~\\s*var\\s+name=`([\\w-]+)`\\s+value=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/var\\s*>>", aliasFor: "waiho" },
  { name: "wai", kind: "control", openPattern: "<<~\\s*wai\\s+filter=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/wai\\s*>>" },
  { name: "waiho", kind: "pragma", openPattern: "<<~\\s*waiho\\s+name=`([\\w-]+)`\\s+value=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>", closePattern: "<<~\\/waiho\\s*>>", pragmaPattern: "<<~!\\s*waiho\\s+name=`([\\w-]+)`\\s+value=`([^`]*)`(?:\\s+sigil=`[^`]*`)?\\s*>>" },
  { name: "ward", kind: "metadata", pattern: "Drift-Ward\\s*\\(" },
  { name: "wehe", kind: "pragma", openPattern: "<<~!?\\s*wehe\\s+name=`(~?[\\w-]+)`(?:\\s+params=`([^`]*)`)?(?:\\s+([^>]*?))?\\s*>>", closePattern: "<<~\\/wehe\\s*>>" },
  { name: "widget", kind: "pragma", openPattern: "<<~!?\\s*widget\\s+name=`(~?[\\w-]+)`(?:\\s+params=`([^`]*)`)?(?:\\s+([^>]*?))?\\s*>>", closePattern: "<<~\\/widget\\s*>>" },
];

export const GENERATED_FAMILIES: FamilyRule[] = [
  { name: "constraint", dagRequired: false, roleRecommended: false, confidenceBounded: false },
  { name: "control", dagRequired: true, roleRecommended: true, confidenceBounded: false },
  { name: "dataflow", dagRequired: false, roleRecommended: true, confidenceBounded: false },
  { name: "frame", dagRequired: false, roleRecommended: false, confidenceBounded: false },
  { name: "message", dagRequired: false, roleRecommended: true, confidenceBounded: false },
  { name: "observe", dagRequired: false, roleRecommended: false, confidenceBounded: true },
  { name: "reaction", dagRequired: false, roleRecommended: true, confidenceBounded: false },
  { name: "relation", dagRequired: false, roleRecommended: false, confidenceBounded: false },
  { name: "spatial", dagRequired: false, roleRecommended: true, confidenceBounded: false },
];

/** MIRROR -> CANONICAL: a mirror sigil name -> its canonical sigil name (lar-mirror-of). */
export const GENERATED_ALIAS_MAP: Record<string, string> = {
  "branch": "lele",
  "const": "waiho",
  "constraint": "pono",
  "define": "wehe",
  "elif": "kahawai",
  "else": "mukuwai",
  "for": "huli",
  "fragment": "ahu",
  "guard": "kapu",
  "if": "wai",
  "import": "kahea",
  "law": "kanawai",
  "let": "waiho",
  "link": "loulou",
  "pin": "aka",
  "procedure": "wehe",
  "query": "ui",
  "race": "holo",
  "rush": "puka",
  "suspends": "kukali",
  "sync": "hui",
  "task": "hana",
  "tiddler": "meme",
  "transclude": "kahea",
  "var": "waiho",
};

/** every sigil name that is NOT an alias (canonical sigils only). */
export const GENERATED_CANONICAL_NAMES: string[] = ["ahu","aka","confidence","config","dispatcher","flows","frame-eot","frame-etx","frame-soh","frame-soh2","frame-stx","function","hana","has","heihei","helu","hoike","holo","hoolele","hui","huli","integrity","kahawai","kahea","kanawai","kapu","kau","kue","kukali","kumu","lares","lele","loops","loulou","meme","moolelo","moves","mu","mukuwai","operator","oracle","papalohe","persona","pono","pranala","pranala-header","puka","saksi","scale","season","set","shrine","stage","stance","status","syad","talk-story","tick","toml","type","typos","ui","wai","waiho","ward","wehe","widget"];

/**
 * CANONICAL x TONGUE -> PRIMARY MIRROR: the one name a tongue weaves a canonical sigil
 * as (`lar-weave: primary`), e.g. `GENERATED_PRIMARY_WEAVE.kahea.en === "transclude"`.
 * A canonical/tongue pair with no primary mirror is simply absent — never an empty string.
 */
export const GENERATED_PRIMARY_WEAVE: Record<string, Record<string, string>> = {
  "aka": { "en": "pin" },
  "kahea": { "en": "transclude" },
  "kanawai": { "en": "law" },
};
