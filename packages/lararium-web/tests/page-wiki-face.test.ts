/**
 * page-wiki-face — the page plugin's `face.js` startup, run over a small stand-in for `$tw`, with the page's own founding door
 * (`found-face.ts`) behind it over a stand-in for the tab's sessionStorage: `tm-lares-found-face` with a pet name carries one
 * founding act to the next boot, whose hello asks the vessel for a face wearing that name, and the page says `<name>@daemon`;
 * a blank name carries nothing and the page says why. (The vessel's own founding rides `openBrowserVessel`; its suites walk it.)
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { foundingHello, makeFoundingDoor, takeStashedFounding } from "../src/page/found-face.js";

type Fields = Record<string, unknown>;
const SAID = "$:/temp/lares/face/said";

function rig(standing: readonly string[] | Error = []) {
  const store = new Map<string, Fields>();
  const listeners = new Map<string, (event: Fields) => unknown>();
  const kept = new Map<string, string>();
  const storage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); }, removeItem: (key: string) => { kept.delete(key); } };
  let reloads = 0;
  const door = makeFoundingDoor({
    storage: () => storage,
    standing: () => standing instanceof Error ? Promise.reject(standing) : Promise.resolve(standing),
    reload: () => { reloads += 1; },
  });
  const tw = {
    Tiddler: class { fields: Fields; constructor(fields: Fields) { this.fields = fields; } },
    wiki: {
      addTiddler: (tiddler: { fields: Fields }) => { store.set(String(tiddler.fields["title"]), tiddler.fields); },
      deleteTiddler: (title: string) => { store.delete(title); },
    },
    rootWidget: { addEventListener: (type: string, listener: (event: Fields) => unknown) => { listeners.set(type, listener); } },
  };
  const window = { lares: { foundFace: door } };
  const exports: { startup?: () => void } = {};
  const source = readFileSync(fileURLToPath(new URL("../src/page/wiki/face.js", import.meta.url)), "utf8");
  new Function("exports", "$tw", "window", source)(exports, tw, window);
  exports.startup!();
  const settle = async (): Promise<void> => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
  return { store, storage, send: async (event: Fields) => { listeners.get("tm-lares-found-face")!(event); await settle(); }, reloads: () => reloads };
}

test("a pet name makes a face that reads <name>@daemon: the act rides one boot, and that boot's hello asks for a face wearing the name", async () => {
  const r = rig();
  await r.send({ param: "  gecko " });
  expect(r.store.get(SAID)).toMatchObject({ outcome: "asked", who: "gecko@daemon" });
  expect(r.reloads()).toBe(1);
  const act = takeStashedFounding(r.storage);
  expect(act).toEqual({ name: "gecko", beside: [] });
  expect(foundingHello(act!)).toEqual({ foundFace: true, faceName: "gecko" });
  // The act rides exactly one boot: a second read finds nothing.
  expect(takeStashedFounding(r.storage)).toBeNull();
});

test("a face made beside the faces that stand names them, and still wears its own name", async () => {
  const r = rig(["group-a", "group-b"]);
  await r.send({ paramObject: { name: "moth" } });
  expect(r.store.get(SAID)).toMatchObject({ outcome: "asked", who: "moth@daemon" });
  expect(foundingHello(takeStashedFounding(r.storage)!)).toEqual({ foundFace: { beside: ["group-a", "group-b"] }, faceName: "moth" });
});

test("a blank name makes no face, and the page says why", async () => {
  const r = rig();
  for (const event of [{}, { param: "" }, { param: "   " }]) {
    await r.send(event);
    expect(r.store.get(SAID)).toMatchObject({ outcome: "refused" });
    expect(String(r.store.get(SAID)?.["text"])).toMatch(/pet name/);
    expect(r.store.get(SAID)?.["who"]).toBeUndefined();
  }
  expect(r.reloads()).toBe(0);
  expect(takeStashedFounding(r.storage)).toBeNull();
  // The door itself refuses a blank too, for a caller that reaches it past the message.
  await expect(makeFoundingDoor({ storage: () => r.storage, standing: () => Promise.resolve([]), reload: () => { throw new Error("no reload"); } })(" ")).rejects.toThrow(/pet name/);
});

test("a name that could not stand in an address refuses, and so does a roster the vessel did not read", async () => {
  const r = rig();
  await r.send({ param: "a b@c" });
  expect(r.store.get(SAID)).toMatchObject({ outcome: "refused" });
  expect(takeStashedFounding(r.storage)).toBeNull();
  const unread = rig(new Error("the vessel named no faces"));
  await unread.send({ param: "gecko" });
  expect(unread.store.get(SAID)).toMatchObject({ outcome: "refused" });
  expect(String(unread.store.get(SAID)?.["text"])).toMatch(/the vessel named no faces/);
  expect(unread.reloads()).toBe(0);
});
