/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/end-waits
type: application/javascript
module-type: startup
\*/
/**
 * end-waits — the waits a person may end, as tiddlers, and the one message that ends one.
 *
 * Each wait the vessel stands (a store another connection holds, a wiki still on its way) rests as `$:/temp/lares/waits/<wait>`
 * with the fields `wait`, `waits-on`, `blocker` and `ends`, written and cleared as the vessel's board moves. A standing wait
 * raises no alert, since an alert covers what a person works on: the corner's quiet mark counts it and opens the board
 * (templates/hud/glyph, ui/wait-board). The board's list sends `tm-lares-end-wait` with the wait's name; the root widget's listener asks the vessel to end it, and the answer lands as an alert of its own.
 */
export const name = "lares-waits";
export const platforms = ["browser"];
export const after = ["startup"];
export const synchronous = true;

var PREFIX = "$:/temp/lares/waits/";

function write(waits: unknown): void {
	var standing: Record<string, boolean> = {};
	$tw.utils.each(waits,function(wait: any) {
		var title = PREFIX + wait.wait;
		standing[title] = true;
		$tw.wiki.addTiddler(new $tw.Tiddler({title: title, wait: wait.wait, "waits-on": wait.waitsOn, blocker: wait.blocker || "", ends: wait.ends}));
	});
	$tw.utils.each($tw.wiki.filterTiddlers("[all[tiddlers]prefix[" + PREFIX + "]]"),function(title: string) {
		if(!standing[title]) {
			$tw.wiki.deleteTiddler(title);
		}
	});
}

export function startup(): void {
	var house: any = (window as unknown as { lares?: unknown }).lares || {},
		boot = house.boot;
	if(boot) {
		write(boot.state().waits);
		boot.on(function(event: any) {
			if(event.kind === "waits") {
				write(event.waits);
			}
		});
	}
	$tw.rootWidget.addEventListener("tm-lares-end-wait",function(event: any) {
		var wait = event.param || (event.paramObject && event.paramObject.wait) || "",
			say = function(outcome: string,text: string) {
				$tw.wiki.addTiddler(new $tw.Tiddler({title: "$:/temp/lares/alert/wait-ended/" + wait, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(), wait: wait, outcome: outcome, text: text}));
			};
		if(!wait) {
			return true;
		}
		if(typeof house.endWait !== "function") {
			say("no-vessel","<$text text={{!!wait}}/> did not end: no vessel stands under this wiki.");
			return true;
		}
		house.endWait(wait).then(function(outcome: unknown) {
			say("ended","Ended <$text text={{!!wait}}/>: " + String(outcome));
		},function(error: any) {
			say("refused","<$text text={{!!wait}}/> did not end: " + String((error && error.message) || error));
		});
		return true;
	});
}

declare const $tw: any;
