/*\
title: $:/plugins/lares/page/waits.js
type: application/javascript
module-type: startup

The waits a person may end, as tiddlers, and the one message that ends one.

Each wait the vessel stands (a store another connection holds, a wiki still on its way) rests as `$:/temp/lares/waits/<wait>`
with the fields `wait`, `waits-on`, `blocker` and `ends`, written and cleared as the vessel's board moves. While any stands, one
alert (`$:/temp/lares/alert/waits`) shows the list with a button beside each. The button sends `tm-lares-end-wait` with the
wait's name; the root widget's listener asks the vessel to end it, and the answer lands as an alert of its own.
\*/

"use strict";

exports.name = "lares-waits";
exports.platforms = ["browser"];
exports.after = ["startup"];
exports.synchronous = true;

var PREFIX = "$:/temp/lares/waits/",
	ALERT = "$:/temp/lares/alert/waits",
	LIST = "lar:///ha.ka.ba/lararium/tw5/ui/page-waits";

function write(waits) {
	var standing = {};
	$tw.utils.each(waits,function(wait) {
		var title = PREFIX + wait.wait;
		standing[title] = true;
		$tw.wiki.addTiddler(new $tw.Tiddler({title: title, wait: wait.wait, "waits-on": wait.waitsOn, blocker: wait.blocker || "", ends: wait.ends}));
	});
	$tw.utils.each($tw.wiki.filterTiddlers("[all[tiddlers]prefix[" + PREFIX + "]]"),function(title) {
		if(!standing[title]) {
			$tw.wiki.deleteTiddler(title);
		}
	});
	if(waits.length > 0) {
		if(!$tw.wiki.tiddlerExists(ALERT)) {
			$tw.wiki.addTiddler(new $tw.Tiddler({title: ALERT, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(), text: "{{" + LIST + "}}"}));
		}
	} else {
		$tw.wiki.deleteTiddler(ALERT);
	}
}

exports.startup = function() {
	var house = window.lares || {},
		boot = house.boot;
	if(boot) {
		write(boot.state().waits);
		boot.on(function(event) {
			if(event.kind === "waits") {
				write(event.waits);
			}
		});
	}
	$tw.rootWidget.addEventListener("tm-lares-end-wait",function(event) {
		var wait = event.param || (event.paramObject && event.paramObject.wait) || "",
			say = function(outcome,text) {
				$tw.wiki.addTiddler(new $tw.Tiddler({title: "$:/temp/lares/alert/wait-ended/" + wait, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(), wait: wait, outcome: outcome, text: text}));
			};
		if(!wait) {
			return true;
		}
		if(typeof house.endWait !== "function") {
			say("no-vessel","<$text text={{!!wait}}/> did not end: no vessel stands under this page.");
			return true;
		}
		house.endWait(wait).then(function(outcome) {
			say("ended","Ended <$text text={{!!wait}}/>: " + String(outcome));
		},function(error) {
			say("refused","<$text text={{!!wait}}/> did not end: " + String((error && error.message) || error));
		});
		return true;
	});
};
