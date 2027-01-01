/**
 * devices-panel: a person reads which devices hold the face this tab wears, names them, and ends one they lost, from tiddlers alone
 * (`lar:///ha.ka.ba/lararium/tw5/ui/page-devices`).
 *
 * The pane sends one message, `tm-lares-device`, whose param names the press, and whose `device` names the key it means:
 *
 *   `read`  the list stands afresh
 *   `name`  the device takes the name typed beside it, and every other device of the face reads it too
 *   `lost`  the device loses its seat for good; the vessel asks for the face's card before anything moves
 *
 *   `$:/temp/lares/device/<key>`       one device: `name`, and `here`, `aside`, `seated` each `yes` or `no`
 *   `$:/temp/lares/device-name/<key>`  the name typed beside it
 *   `$:/temp/lares/devices/said`       the last press's `outcome` and words
 *
 * Nothing here rests: the list leaves with the page.
 */
import type { FaceDevicesReply } from "../vessel-protocol.js";
import type { JoinEngine } from "./join-panel.js";

export const DEVICE_MESSAGE = "tm-lares-device";
export const DEVICE_PREFIX = "$:/temp/lares/device/";
const NAME_PREFIX = "$:/temp/lares/device-name/", SAID = "$:/temp/lares/devices/said";

/** The vessel's port, as far as this pane asks it. */
export interface DevicesPort {
  faceDevices(personaGroup: string): Promise<FaceDevicesReply>;
  nameDevice(personaGroup: string, device: string, name: string): Promise<FaceDevicesReply>;
  endDevice(personaGroup: string, device: string): Promise<FaceDevicesReply>;
  /** The face this tab wears. */
  session(): { readonly face: string | null };
}
type Engine = Omit<JoinEngine, "rootWidget" | "wiki"> & {
  wiki: JoinEngine["wiki"] & { filterTiddlers(filter: string): string[] };
  rootWidget: { addEventListener(type: string, listener: (event: { param?: string; paramObject?: Record<string, unknown> }) => boolean): void };
};

/** Seat the pane's one listener on a standing engine, over the vessel `standing` names at each press. */
export function seatDevices(tw: Engine, standing: () => DevicesPort | null): { press(act: string, device?: string): Promise<void> } {
  const put = (title: string, fields: Record<string, unknown>): void => tw.wiki.addTiddler(new tw.Tiddler({ ...fields, title }));
  const yes = (on: boolean): string => on ? "yes" : "no";
  const draw = ({ devices }: FaceDevicesReply): void => {
    for (const title of tw.wiki.filterTiddlers(`[prefix[${DEVICE_PREFIX}]]`)) tw.wiki.deleteTiddler(title);
    for (const d of devices) put(`${DEVICE_PREFIX}${d.key}`, { key: d.key, name: d.name ?? "", here: yes(d.here), aside: yes(d.aside), seated: yes(d.seated) });
  };
  const acts: Record<string, (port: DevicesPort, face: string, device: string) => Promise<string>> = {
    read: async (port, face) => { draw(await port.faceDevices(face)); return ""; },
    name: async (port, face, device) => {
      const name = (tw.wiki.getTiddlerText(`${NAME_PREFIX}${device}`, "") ?? "").trim();
      if (name === "") throw new Error("Type a name for that device first.");
      draw(await port.nameDevice(face, device, name));
      tw.wiki.deleteTiddler(`${NAME_PREFIX}${device}`);
      return `That device goes by ${name} now. Your other devices read the name as each one connects.`;
    },
    lost: async (port, face, device) => {
      const reply = await port.endDevice(face, device), went = reply.ended?.went ?? 0;
      draw(reply);
      if (reply.ended?.did === "already-ended") return "That device holds no seat in this face already.";
      return `That device holds no seat in this face any longer. Words it read before stay with it. Your other devices hear of it as each one connects.${went === 0 ? "" : ` ${went} ${went === 1 ? "guest" : "guests"} it alone had let in left with it; invite them again from here.`}`;
    },
  };
  const press = async (act: string, device = ""): Promise<void> => {
    const run = Object.hasOwn(acts, act) ? acts[act] : undefined;
    if (!run) return;
    tw.wiki.deleteTiddler(SAID);
    try {
      const port = standing();
      if (!port) throw new Error("No vessel stands under this page yet.");
      const { face } = port.session();
      if (!face) throw new Error("This tab wears no face, so it has no devices to show. Make a face first.");
      put(SAID, { outcome: "done", act, text: await run(port, face, device) });
    } catch (error) { put(SAID, { outcome: "refused", act, text: error instanceof Error ? error.message : String(error) }); }
  };
  tw.rootWidget.addEventListener(DEVICE_MESSAGE, (event) => { const device = event.paramObject?.["device"]; void press(event.param ?? "", typeof device === "string" ? device : ""); return true; });
  return { press };
}
