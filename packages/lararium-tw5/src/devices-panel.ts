/**
 * devices-panel: the devices that hold a face, as state tiddlers a page draws from.
 *
 * `$:/temp/lares/devices` lists one tiddler for each device that still holds a seat, in the order a person reads them, and each says
 * `key`, `name`, and `here` (`yes` on the device that draws it).
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/devices-panel
 */
import type { TW5Engine } from "./tw5-vm.js";

export const DEVICES_STATE_TITLE = "$:/temp/lares/devices", DEVICES_STATE_VERB = "devices-state";
interface PaintedDevice { readonly key: string; readonly name?: string; readonly here: boolean; readonly seated: boolean }

/** Draw every device anew. One that lost its seat takes its tiddler with it. An answer of another shape paints nothing. */
export function paintDevices(tw5: Pick<TW5Engine, "$tw" | "setTiddler">, { devices }: Readonly<Record<string, unknown>>): void {
  if (!Array.isArray(devices)) return;
  const { wiki } = tw5.$tw, held = (devices as readonly PaintedDevice[]).filter(({ seated }) => seated)
    .sort((a, b) => Number(b.here) - Number(a.here) || (a.name ?? "").localeCompare(b.name ?? "") || a.key.localeCompare(b.key));
  const drawn = new Map(held.map(({ key, name, here }) => [`${DEVICES_STATE_TITLE}/${key}`, { key, name: name ?? "", here: here ? "yes" : "no" }]));
  for (const title of wiki.filterTiddlers(`[all[tiddlers]prefix[${DEVICES_STATE_TITLE}/]]`)) if (!drawn.has(title)) wiki.deleteTiddler(title);
  for (const [title, fields] of drawn) tw5.setTiddler({ title, ...fields });
  tw5.setTiddler({ title: DEVICES_STATE_TITLE, list: [...drawn.keys()] });
}
