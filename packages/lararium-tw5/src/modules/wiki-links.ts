/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/wiki-links
type: application/javascript
module-type: startup
\*/
/**
 * Links that name their wiki, in both directions, around the vendored TW5 core's `story` startup.
 *
 * IN: where the address bar's hash spells a house address (`#lar:///…`, `#lar://herm/…`, `#realm:lar://wiki/…`, raw or encoded),
 * this startup folds it to the title this wiki holds and hands `$tw.locationHash` that, so the core's `story` startup opens the
 * record. The fold runs through the `th-navigating` hook, where the house's one address reader already stands (`lar-navigate`). An
 * address that names another wiki goes to the core whole: the story holds it under that address, and the wiki it names opens beside
 * the page's own and draws it.
 *
 * OUT: the root widget calls every listener of a message in the order they were added, and each one reads the same event object.
 * This startup runs before `story`, so its `tm-permalink` and `tm-permaview` listeners run before the core's and rewrite
 * `event.param` to the record's address (the boot seed's `lar.address` cascade, with the wiki the pressed frame draws from: a wiki
 * beside the face inside its own frame, else the one this page stands in); the core's handler then writes the address bar and the clipboard as it always does.
 */
export const name = "lares-links";
export const platforms = ["browser"];
export const after = ["startup","lar-navigate"];
export const before = ["story"];
export const synchronous = true;

// A house address: an optional realm, then `lar://`.
var ADDRESS = /^([a-z0-9]+(-[a-z0-9]+)*:)?lar:\/\//i;

function decode(text: string): string {
	return $tw.utils.decodeURIComponentSafe(text);
}

// The title this wiki holds for `address`, or "" where the address names no record here.
function titleOf(address: string): string {
	var event = $tw.hooks.invokeHook("th-navigating",{navigateTo: address});
	return (event && typeof event.navigateTo === "string") ? event.navigateTo : "";
}

// How a wiki answers in an address: its word between the slashes, or the whole address it already gives (which ends in `/`).
function atOf(wiki: string): string {
	return wiki.charAt(wiki.length - 1) === "/" ? wiki : "lar://" + wiki + "/";
}

// Whether `address` names a wiki by its word, and one other than this page's own.
function namesAnother(address: string): boolean {
	var here = ($tw.lares && $tw.lares.here) || "";
	// A page that knows no wiki word of its own treats every wiki-worded address as another wiki.
	return /^lar:\/\/[^\/@:]+\//.test(address) && (here === "" || address.indexOf(atOf(here)) !== 0);
}

// Fold a location hash. Answers the hash to hand the core, or null where the hash spells no house address.
function foldHash(hash: string): string | null {
	if(!hash || hash.length < 2) {
		return null;
	}
	var raw = hash.substr(1),
		whole = decode(raw.trim()),
		target: string, story: string | null = null;
	if(ADDRESS.test(raw.trim())) {
		// A raw address, typed or pasted: all of it names the record (the core would split it at its first colon).
		target = whole;
	} else {
		var split = raw.indexOf(":");
		target = decode((split === -1 ? raw : raw.substr(0,split)).trim());
		story = split === -1 ? null : raw.substr(split + 1);
		if(!ADDRESS.test(target)) {
			return null;
		}
	}
	return "#" + encodeURIComponent(namesAnother(target) ? target : titleOf(target)) + (story === null ? "" : ":" + story);
}

// A title that rides the path: `lar:///` and a root of lowercase dotted terms (the boot seed's `lar.root.shape`).
var ROOT_SHAPE = /^lar:\/\/\/[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)*([\/#@]|$)/;

// The address of `title` as the wiki `wiki` holds it: the boot seed's `lar.address` cascade, rule for rule. A `lar:///` title on a
// root rides the path after the wiki; every other title rides the fragment. With no wiki named, or a title that already names its
// own, the title stands as written.
function addressOf(title: string,wiki: string): string {
	if(!title || !wiki || namesAnother(title)) {
		return title;
	}
	if(ROOT_SHAPE.test(title)) {
		return atOf(wiki) + title.substr("lar:///".length);
	}
	return atOf(wiki) + "#" + encodeURIComponent(title).replace(/%2F/g,"/").replace(/%24/g,"$");
}

export function startup(): void {
	// The wiki this page stands in, as the surface's script names it before the engine boots.
	$tw.lares = $tw.lares || {};
	if(!$tw.lares.here && house() && typeof house().here === "string") {
		$tw.lares.here = house().here;
	}
	var folded = foldHash($tw.locationHash);
	if(folded !== null) {
		$tw.locationHash = folded;
	}
	// A hash that changes under a standing page: fold it and let the core hear the folded one.
	window.addEventListener("hashchange",function(event: Event) {
		var current = $tw.utils.getLocationHash();
		// A hash the core itself just wrote (a permalink that carries its wiki) stands as written.
		if(current === $tw.locationHash) {
			return;
		}
		var next = foldHash(current);
		if(next !== null && next !== current) {
			event.stopImmediatePropagation();
			window.location.replace(window.location.toString().split("#")[0] + next);
		}
	},false);
	var carryAddress = function(event: any) {
		// `<$lar-wiki>` names the wiki it draws from to every widget inside it.
		var drawnFrom = event.widget && event.widget.getVariable && event.widget.getVariable("lar-wiki");
		event.param = addressOf(event.param || event.tiddlerTitle,drawnFrom || ($tw.lares && $tw.lares.here) || "");
		return true;
	};
	$tw.rootWidget.addEventListener("tm-permalink",carryAddress);
	$tw.rootWidget.addEventListener("tm-permaview",carryAddress);
}

/** The house surface this wiki stands on, where one does. */
function house(): any {
	return (window as unknown as { lares?: any }).lares;
}

declare const $tw: any;
