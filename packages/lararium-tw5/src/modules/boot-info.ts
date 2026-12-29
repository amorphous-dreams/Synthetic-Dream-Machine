/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/boot-info
type: application/javascript
module-type: info
\*/
/**
 * What this browser and this boot said, as `$:/info/` tiddlers (TiddlyWiki's own home for facts about the running page).
 *
 *   $:/info/lares/storage          the browser's answer on this origin's storage: `persisted` (persistent, best-effort, unknown),
 *                                  `engine` (webkit, gecko, blink), `standalone` (yes where the page runs installed), and the
 *                                  floor in words as its text.
 *   $:/info/lares/boot/<kind>      the boot's latest note of each kind (crossing, kept-build, anchor, bundle, bundle-floor,
 *                                  floor-card), its `tone` and its words.
 *
 * The surface's script keeps both on `window.lares.boot` (`state()` and `on()`); a reading that arrives after the engine boots lands
 * through the `info` startup's own update callback.
 */
function engineOf(): string {
	var agent = (window.navigator && window.navigator.userAgent) || "";
	if(/Gecko\/\d/.test(agent)) {
		return "gecko";
	}
	if(/AppleWebKit\//.test(agent) && !/Chrome\/|Chromium\/|Edg\//.test(agent)) {
		return "webkit";
	}
	return "blink";
}

function standalone(): string {
	var installed = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || (window.navigator as unknown as { standalone?: boolean }).standalone === true;
	return installed ? "yes" : "no";
}

function storageFields(storage: any): Record<string, string> {
	return {
		title: "$:/info/lares/storage",
		persisted: storage ? storage.persistence : "unasked",
		engine: engineOf(),
		standalone: standalone(),
		reason: storage ? storage.reason : "",
		text: storage ? (storage.floor || "") : ""
	};
}

function noteFields(kind: string,note: any): Record<string, string> {
	return {title: "$:/info/lares/boot/" + kind, kind: kind, tone: note.tone, text: note.text};
}

export function getInfoTiddlerFields(updateInfoTiddlersCallback: (fields: Array<Record<string, string>>) => void): Array<Record<string, string>> {
	// Every platform asks the info modules, so a wiki with no window answers nothing.
	var boot = typeof window === "undefined" ? undefined : (window as unknown as { lares?: any }).lares?.boot,
		fields: Array<Record<string, string>> = [];
	if(!boot) {
		return fields;
	}
	var state = boot.state();
	fields.push(storageFields(state.storage));
	$tw.utils.each(state.notes,function(note: unknown,kind: string) {
		fields.push(noteFields(kind,note));
	});
	boot.on(function(event: any) {
		if(event.kind === "storage") {
			updateInfoTiddlersCallback([storageFields(event.storage)]);
		} else if(event.kind === "note") {
			updateInfoTiddlersCallback([noteFields(event.note,event)]);
		}
	});
	return fields;
}

declare const $tw: any;
