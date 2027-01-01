/**
 * join-panel — how a person joins a face to this browser, or invites it onto another, from tiddlers alone
 * (`lar:///ha.ka.ba/lararium/tw5/ui/page-join`, `lar:///ha.ka.ba/course/the-join-road`).
 *
 * Three pieces of text cross by the people's own hands: the invitation, the reply, the welcome. The pane keeps each as a page-local
 * tiddler and sends one message, `tm-lares-join`, whose param names the press:
 *
 *   the one who joins   `offer`   the invitation and a pet name go in; the reply to send back comes out
 *                       `answer`  the welcome goes in; the vessel turns this tab, which loads again wearing the joined face
 *                       `finish`  a landed welcome whose unlock the person declined: this tab turns to that face again
 *                       `leave`   the join that waits leaves this browser
 *                       `house`   the house's card and key go in; this page loads again and reads what that house's Nexus released
 *   the one who invites `invite`  an invitation for the face this tab wears
 *                       `reply`   their reply goes in; the welcome to send them comes out
 *   the one who keeps   `backup`  this tab's face leaves as one sealed file, saved where the person's browser saves files
 *
 *   the one who returns `return`  a saved backup file goes in; its passphrase and the face's card bring that face back to this browser
 *
 *   `$:/temp/lares/join/{name,offer,answer,their-reply,house}`  what the person typed
 *   `$:/temp/lares/join/{request,invitation,welcome}`     what the person sends on
 *   `$:/temp/lares/join/state`                            `step`: `start`, `answer`, `boot` or `in`; `who` once in
 *   `$:/temp/lares/join/said`                             the last press's `outcome` and words
 *
 * `seatJoin` takes a standing engine and a send, and reads nothing else, so it stands over whichever engine the page boots.
 * `joinRoad` builds that send over the vessel's port. A pet name rests in this browser alone and rides no text that crosses.
 */
import type { WaitingFleetJoin } from "@lararium/browser";
import { defaultReadFace } from "../live-status.js";
import { keepFloorCarriage } from "./floor-carriage.js";
import { selectTabFace } from "../vessel-port.js";
import { faceWhoOf, petNameOf } from "./found-face.js";

export const JOIN_MESSAGE = "tm-lares-join";
export const JOIN_PREFIX = "$:/temp/lares/join/";
const JOINED_KEY = "lares:joined-as";
/** What the tab notes for a returning face: the file alone knows which face it holds, and no page reads it. */
const RETURNING = "returning";

export type JoinAsk =
  | { readonly act: "standing" }
  | { readonly act: "offer"; readonly text: string; readonly name: string }
  | { readonly act: "answer" | "reply" | "house"; readonly text: string }
  | { readonly act: "return"; readonly name?: string }
  | { readonly act: "finish" | "leave" | "invite" | "backup" };
/** `text` carries what the person sends on. `standing` answers what waits here, and the pet name of a face this tab just joined. */
export interface JoinSaid { readonly text?: string; readonly waits?: "answer" | "boot" | null; readonly joined?: string | null; /** Whether that face came back from its backup file. */ readonly back?: boolean }
export type JoinSend = (ask: JoinAsk) => Promise<JoinSaid>;

export interface JoinEngine {
  wiki: { addTiddler(tiddler: unknown): void; deleteTiddler(title: string): void; getTiddlerText(title: string, fallback?: string): string | undefined };
  Tiddler: new (fields: Record<string, unknown>) => unknown;
  rootWidget: { addEventListener(type: string, listener: (event: { param?: string }) => boolean): void };
}

/** Seat the pane's one listener on a standing engine, and say where a join stands here. */
export function seatJoin(tw: JoinEngine, send: JoinSend): { readonly standing: Promise<void>; press(act: string): Promise<void> } {
  const put = (name: string, fields: Record<string, unknown>): void => tw.wiki.addTiddler(new tw.Tiddler({ ...fields, title: `${JOIN_PREFIX}${name}` }));
  const typed = (name: string): string => (tw.wiki.getTiddlerText(`${JOIN_PREFIX}${name}`, "") ?? "").trim();
  const needs = (name: string, words: string): string => { const text = typed(name); if (text === "") throw new Error(words); return text; };
  const drop = (...names: string[]): void => { for (const name of names) tw.wiki.deleteTiddler(`${JOIN_PREFIX}${name}`); };

  const stand = async (): Promise<void> => {
    const { waits, joined, back } = await send({ act: "standing" });
    if (!joined) { put("state", { step: waits ?? "start" }); return; }
    const who = faceWhoOf(joined);
    put("state", { step: "in", who, ...(back ? { back: "yes" } : {}) });
    // The tab loaded again to join, so the words that end the walk stand where any page shows them.
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/temp/lares/alert/joined", tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(), who, text: "You are in, as <$text text={{!!who}}/>." }));
  };
  const acts: Record<string, () => Promise<string>> = {
    offer: async () => {
      const named = petNameOf(typed("name"));
      if ("refused" in named) throw new Error(named.refused);
      const { text = "" } = await send({ act: "offer", name: named.name, text: needs("offer", "Paste the invitation first.") });
      put("request", { text }); put("state", { step: "answer" });
      return "Your reply stands below. Send it to the one who invited you.";
    },
    answer: async () => {
      await send({ act: "answer", text: needs("answer", "Paste the welcome they sent first.") });
      return "Welcome. The page loads again and asks for the passphrase you chose.";
    },
    finish: async () => { await send({ act: "finish" }); return "The page loads again and asks for the passphrase you chose."; },
    leave: async () => { await send({ act: "leave" }); drop("request", "answer", "offer"); put("state", { step: "start" }); return "The join left this browser."; },
    house: async () => (await send({ act: "house", text: needs("house", "Paste the house's card or its key first.") })).text ?? "",
    invite: async () => { put("invitation", { text: (await send({ act: "invite" })).text ?? "" }); drop("welcome", "their-reply"); return "The invitation stands below. Send it to the one who joins."; },
    backup: async () => (await send({ act: "backup" })).text ?? "",
    return: async () => {
      const typedName = typed("return-name"), named = typedName === "" ? null : petNameOf(typedName);
      if (named !== null && "refused" in named) throw new Error(named.refused);
      await send({ act: "return", ...(named === null ? {} : { name: named.name }) });
      return "Your face came back. The page loads again and asks for the passphrase you chose.";
    },
    reply: async () => { put("welcome", { text: (await send({ act: "reply", text: needs("their-reply", "Paste their reply first.") })).text ?? "" }); return "The welcome stands below. Send it, and they are in."; },
  };
  const press = async (act: string): Promise<void> => {
    const run = Object.hasOwn(acts, act) ? acts[act] : undefined;
    if (!run) return;
    drop("said");
    try { put("said", { outcome: "done", act, text: await run() }); }
    catch (error) { put("said", { outcome: "refused", act, text: error instanceof Error ? error.message : String(error) }); }
  };
  tw.rootWidget.addEventListener(JOIN_MESSAGE, (event) => { void press(event.param ?? ""); return true; });
  const standing = stand().catch((error: unknown) => { put("state", { step: "start" }); console.warn(`[page] where a join stands here went unread: ${error instanceof Error ? error.message : String(error)}`); });
  return { standing, press };
}

/** The vessel's port, as far as a join asks it. */
export interface JoinPort {
  joinOffer(text: string, name?: string): Promise<{ readonly text: string }>;
  joinAnswer(text: string): Promise<unknown>;
  joinAbandon(face: string): Promise<unknown>;
  /** Bring a face back from its backup file, under `name` or the pet name the file carries. */
  returnFace(file: Uint8Array, name?: string): Promise<unknown>;
  readonly fleetRoot: { offer(personaGroup: string): Promise<string>; answer(personaGroup: string, text: string): Promise<string> };
  /** One face's backup, sealed; `people` reads null where its names book stands on another device. */
  backUpFace(personaGroup: string): Promise<{ readonly file: Uint8Array; readonly people: number | null }>;
  /** The face this tab wears, and the joins that wait in this browser. */
  session(): { readonly face: string | null; readonly joins: readonly WaitingFleetJoin[] };
  verb(argv: readonly string[], readFace: string): Promise<unknown>;
}
export interface JoinRoadEnv {
  /** Turn this tab to a face and load it again. */
  readonly wear: (face: string) => void;
  readonly readFace: () => string;
  /** Keep a house's card or key for this page's own origin, and say which of the two rest here. */
  readonly keepHouse: (text: string) => { readonly card: boolean; readonly anchor: boolean };
  /** Hand the person a file to save. */
  readonly save: (name: string, bytes: Uint8Array) => void;
  /** Ask the person for one file; null where they chose none. */
  readonly open: () => Promise<Uint8Array | null>;
  /** Load this page again. */
  readonly again: () => void;
  /** This tab's sessionStorage, or null where the browser withholds it. */
  readonly storage: () => Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
}

const thisTab: JoinRoadEnv = {
  wear: (face) => { selectTabFace(face); location.reload(); },
  readFace: () => defaultReadFace(location),
  keepHouse: (text) => keepFloorCarriage(() => localStorage, location.origin, text),
  save: (name, bytes) => {
    const at = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/octet-stream" })), link = document.createElement("a");
    link.href = at; link.download = name; link.click(); URL.revokeObjectURL(at);
  },
  open: () => new Promise((resolve, reject) => {
    const pick = document.createElement("input");
    pick.type = "file"; pick.accept = ".bundle";
    pick.addEventListener("cancel", () => { resolve(null); });
    pick.addEventListener("change", () => { const file = pick.files?.[0]; if (!file) { resolve(null); return; } file.arrayBuffer().then((bytes) => { resolve(new Uint8Array(bytes)); }, reject); });
    pick.click();
  }),
  again: () => { location.reload(); },
  storage: () => { try { return sessionStorage; } catch { return null; } },
};

/** The send a page hands `seatJoin`: each press over the vessel `standing` names at that moment, or null where none stands. */
export function joinRoad(standing: () => JoinPort | null, env: JoinRoadEnv = thisTab): JoinSend {
  const port = (): JoinPort => { const at = standing(); if (!at) throw new Error("No vessel stands under this page yet."); return at; };
  const waiting = (): WaitingFleetJoin => { const [join] = port().session().joins; if (!join) throw new Error("No join waits in this browser."); return join; };
  const mine = (): string => { const { face } = port().session(); if (!face) throw new Error("This tab wears no face, so it has none to invite onto another browser. Make a face first."); return face; };
  const wears = async (): Promise<string | null> => {
    const read = await port().verb(["vessel", "faces"], env.readFace()) as { faces?: ReadonlyArray<{ mine?: boolean; name?: string }> } | null;
    return read?.faces?.find((one) => one.mine)?.name ?? null;
  };
  return async (ask) => {
    switch (ask.act) {
      case "standing": {
        const { face } = port().session(), noted = env.storage()?.getItem(JOINED_KEY), joined = face !== null && (noted === face || noted === RETURNING) ? await wears() : null;
        if (joined !== null) env.storage()?.removeItem(JOINED_KEY);
        return { waits: port().session().joins[0]?.waitsOn ?? null, joined, back: joined !== null && noted === RETURNING };
      }
      case "offer": return { text: (await port().joinOffer(ask.text, ask.name)).text };
      case "answer": {
        // The welcome turns this tab before any answer reaches the page, so the tab notes which face it joins ahead of the ask.
        const at = port(), face = (JSON.parse(ask.text) as { personaGroup?: unknown } | null)?.personaGroup;
        if (typeof face === "string") env.storage()?.setItem(JOINED_KEY, face);
        try { await at.joinAnswer(ask.text); } catch (error) { env.storage()?.removeItem(JOINED_KEY); throw error; }
        return {};
      }
      case "return": {
        const at = port(), file = await env.open();
        if (file === null) throw new Error("You chose no file, so nothing moved.");
        env.storage()?.setItem(JOINED_KEY, RETURNING);
        try { await at.returnFace(file, ask.name); } catch (error) { env.storage()?.removeItem(JOINED_KEY); throw error; }
        return {};
      }
      case "finish": { const { face } = waiting(); env.storage()?.setItem(JOINED_KEY, face); env.wear(face); return {}; }
      case "leave": await port().joinAbandon(waiting().face); return {};
      case "house": {
        const kept = env.keepHouse(ask.text);
        if (kept.card && kept.anchor) { env.again(); return { text: "Both rest here. The page loads again and reads what this house's Nexus released." }; }
        return { text: kept.card ? "The card rests here. It counts once the house's key stands beside it; ask for the key by another road." : "The key rests here. Paste the house's card too." };
      }
      case "invite": return { text: await port().fleetRoot.offer(mine()) };
      case "backup": {
        const at = port(), face = mine(), { file, people } = await at.backUpFace(face), name = `${await wears() ?? "face"}.bundle`;
        env.save(name, file);
        const who = people === null ? "Its names book has not reached this browser, so this file brings back nobody the face follows. Save another once it has."
          : people === 0 ? "The face follows nobody yet." : `It brings back ${people} ${people === 1 ? "person" : "people"} the face follows or keeps in a circle.`;
        return { text: `Your browser saves ${name}. The face comes back from this file, the passphrase you just typed and its card, all three together. Keep the card apart from the other two. ${who}` };
      }
      case "reply": return { text: await port().fleetRoot.answer(mine(), ask.text) };
    }
  };
}
