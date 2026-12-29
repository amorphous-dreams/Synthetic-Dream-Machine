/*\
title: $:/plugins/lares/page/face.js
type: application/javascript
module-type: startup

The one message that makes a face in this browser, and what the page says of it.

Every face wears a pet name a person gave it. The form (`lar:///ha.ka.ba/lararium/tw5/ui/page-face`) keeps what the person
types in `$:/temp/lares/face/name` and sends `tm-lares-found-face` with it. The root widget's listener refuses a blank name
with words on the page and asks nothing; any other name goes to the page's founding door (`window.lares.foundFace`), which
decides whether the name fits, carries the ask to the next boot and loads the page again. What the page says rests in
`$:/temp/lares/face/said`, with the fields `outcome` (`asked` or `refused`), `who` (how the face will read, as
`<pet-name>@daemon`) and `text`. A refusal also raises a page alert.
\*/

"use strict";

exports.name = "lares-face";
exports.platforms = ["browser"];
exports.after = ["startup"];
exports.synchronous = true;

var SAID = "$:/temp/lares/face/said",
	BLANK = "A face needs a pet name. Type one, then ask again.";

exports.startup = function() {
	var house = window.lares || {},
		say = function(fields) {
			fields.title = SAID;
			$tw.wiki.addTiddler(new $tw.Tiddler(fields));
			// A refusal rides the alert rail too, so a press from any surface hears it.
			if(fields.outcome === "refused" && house.page) {
				house.page.alert("face",fields.text);
			}
		};
	$tw.rootWidget.addEventListener("tm-lares-found-face",function(event) {
		var typed = event.param || (event.paramObject && event.paramObject.name) || "",
			name = String(typed).trim();
		if(!name) {
			say({outcome: "refused", text: BLANK});
			return true;
		}
		if(typeof house.foundFace !== "function") {
			say({outcome: "refused", text: "No face was made: this page holds no door that makes one."});
			return true;
		}
		house.foundFace(name).then(function(answer) {
			say({outcome: "asked", who: answer.who, text: "Making " + answer.who + ". The page loads again and asks what the new face needs."});
		},function(error) {
			say({outcome: "refused", text: "No face was made: " + String((error && error.message) || error)});
		});
		return true;
	});
};
