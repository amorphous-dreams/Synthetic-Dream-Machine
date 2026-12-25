/*\
title: $:/plugins/lares/page/links.js
type: application/javascript
module-type: startup

Links that name their wiki, in both directions, around the vendored TW5 core's `story` startup.

IN: where the address bar's hash spells a house address (`#lar:///…`, `#lar://herm/…`, `#realm:lar://wiki/…`, raw or encoded),
this startup folds it to the title this wiki holds and hands `$tw.locationHash` that, so the core's `story` startup opens the
record. The fold runs through the `th-navigating` hook, where the house's one address reader already stands (`lar-navigate`): an
address that names another wiki says so on the alert rail there, and the story opens as if no target was named.

OUT: the root widget calls every listener of a message in the order they were added, and each one reads the same event object.
This startup runs before `story`, so its `tm-permalink` and `tm-permaview` listeners run before the core's and rewrite
`event.param` to the record's address (the boot seed's `lar.address` cascade, with the wiki this page stands in); the core's
handler then writes the address bar and the clipboard as it always does.
\*/

"use strict";

exports.name = "lares-links";
exports.platforms = ["browser"];
exports.after = ["startup","lar-navigate"];
exports.before = ["story"];
exports.synchronous = true;

// A house address: an optional realm, then `lar://`.
var ADDRESS = /^([a-z0-9]+(-[a-z0-9]+)*:)?lar:\/\//;

function decode(text) {
	return $tw.utils.decodeURIComponentSafe(text);
}

// The title this wiki holds for `address`, or "" where the address names no record here.
function titleOf(address) {
	var event = $tw.hooks.invokeHook("th-navigating",{navigateTo: address});
	return (event && typeof event.navigateTo === "string") ? event.navigateTo : "";
}

// Fold a location hash. Answers the hash to hand the core, or null where the hash spells no house address.
function foldHash(hash) {
	if(!hash || hash.length < 2) {
		return null;
	}
	var raw = hash.substr(1),
		whole = decode(raw.trim()),
		target, story = null;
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
	return "#" + encodeURIComponent(titleOf(target)) + (story === null ? "" : ":" + story);
}

// A title that rides the path: `lar:///` and a root of lowercase dotted terms (the boot seed's `lar.root.shape`).
var ROOT_SHAPE = /^lar:\/\/\/[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)*([\/#@]|$)/;

// The address of `title` as this page's wiki holds it: the boot seed's `lar.address` cascade, rule for rule. A wiki answers by
// its word or its whole address (an address ends in `/`); a `lar:///` title on a root rides the path after it; every other
// title rides the fragment. With no wiki named, the title stands as written.
function addressOf(title) {
	var here = ($tw.lares && $tw.lares.here) || "";
	if(!title || !here) {
		return title;
	}
	var at = here.charAt(here.length - 1) === "/" ? here : "lar://" + here + "/";
	if(ROOT_SHAPE.test(title)) {
		return at + title.substr("lar:///".length);
	}
	return at + "#" + encodeURIComponent(title).replace(/%2F/g,"/").replace(/%24/g,"$");
}

exports.startup = function() {
	// The wiki this page stands in, as the page's script names it before the engine boots.
	$tw.lares = $tw.lares || {};
	if(!$tw.lares.here && window.lares && typeof window.lares.here === "string") {
		$tw.lares.here = window.lares.here;
	}
	var folded = foldHash($tw.locationHash);
	if(folded !== null) {
		$tw.locationHash = folded;
	}
	// A hash that changes under a standing page: fold it and let the core hear the folded one.
	window.addEventListener("hashchange",function(event) {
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
	var carryAddress = function(event) {
		event.param = addressOf(event.param || event.tiddlerTitle);
		return true;
	};
	$tw.rootWidget.addEventListener("tm-permalink",carryAddress);
	$tw.rootWidget.addEventListener("tm-permaview",carryAddress);
};
