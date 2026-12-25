/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/perf-switch
type: application/javascript
module-type: startup
\*/
/**
 * perf-switch: TiddlyWiki's performance switch acts the moment it moves. The core reads `$:/config/Performance/Instrumentation`
 * once, as it boots; a wiki whose own layers join after its engine stands (the daemon wiki) would never hear a switch that rests
 * there. A move builds the engine's `Performance` again and lets go of the compiled filters, so each compiles under the new one.
 */
type Changes = Readonly<Record<string, unknown>>;
declare const $tw: {
  perf: { readonly enabled: boolean };
  readonly Performance: new (enabled: boolean) => { readonly enabled: boolean };
  readonly wiki: {
    filterCache?: unknown;
    getTiddlerText(title: string, fallback: string): string;
    addEventListener(type: "change", hear: (changes: Changes) => void): void;
  };
};

const SWITCH = "$:/config/Performance/Instrumentation";

export const name = "lararium-perf-switch";
export const after = ["load-modules"];
export const synchronous = true;

export function startup(): void {
  $tw.wiki.addEventListener("change", (changes) => {
    if (!Object.hasOwn(changes, SWITCH)) return;
    const on = $tw.wiki.getTiddlerText(SWITCH, "no") === "yes";
    if (on === $tw.perf.enabled) return;
    $tw.perf = new $tw.Performance(on);
    $tw.wiki.filterCache = undefined;
  });
}
