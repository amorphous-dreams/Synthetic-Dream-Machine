/**
 * vessel-host-which-tab — A PAGE SAYS WHICH TAB ASKED (lar:///ha.ka.ba/course/a-page-says-which-tab-asked).
 *
 * A daemon-surface button presses in one tab's page, and the ask carries that page's session all the way; the vessel answers on that connection.
 * Each tab here acts by a painted control event first, so a host that answers the tab that last gestured answers the wrong one.
 *
 *   WT1 RED a rekey asked by tab B answers tab B while tab A also holds a session.
 *   WT2 RED the asking tab closes before the answer: its rekey ends, no other tab receives it, and the vessel stands for the
 *       other tab. So does a tab that closes before the vessel's callback for its press arrives.
 *   WT3 RED a wear pressed by tab B turns tab B alone.
 *   WT4 RED a hand act pressed by tab B raises its ceremony on tab B alone.
 *   WT5 RED two tabs asking the same thing at once: each gets its own window.
 *   WT6 RED an ask no tab pressed refuses `hand-no-glass`, whichever tab gestured last.
 *   WT8 RED a password or a face's card asked for tab B's act opens on tab B, though tab A lit the vessel.
 *   WT9 RED the same two asks refuse `hand-no-glass` where the page left, or where no page asked, and no tab hears them.
 *
 * The vessel the host lights stands in for the real one; the keeper is the page's own worker.
 */
import { afterEach, describe, expect, test } from "vitest";
import { answerAt, boundFace, fakeVessel, hostOver, ROUTE, until } from "./vessel-host.rig.js";

const workers: Worker[] = [];
const timers: Array<ReturnType<typeof setInterval>> = [];
afterEach(() => { for (const t of timers.splice(0)) clearInterval(t); for (const w of workers.splice(0)) w.terminate(); });

type Seams = {
  askWardRoute: (act: string, kind: "open", page?: string) => Promise<unknown>;
  askNameRoot: (act: string, prefix: string, page?: string) => Promise<Uint8Array>;
  glassRekey: (pressed: string, page?: string) => Promise<unknown>;
  glassWear: (face: string, pressed: string, page?: string) => void;
  glassHand: (ask: { verb: string; args: Record<string, unknown>; act: string }, pressed: string, page?: string) => void;
};

/** Two tabs of one face over a vessel that keeps the host's glass seams; each hand act's state keeps the face it paints for. */
async function scene(label: string, beside = false) {
  const idbName = `host-which-${label}-${crypto.randomUUID()}`;
  const face = await boundFace(idbName), second = beside ? await boundFace(idbName) : face;
  const worker = new Worker(new URL("../src/workers/keeper.worker.ts", import.meta.url), { type: "module" });
  workers.push(worker);
  const { port1, port2 } = new MessageChannel();
  worker.postMessage({ t: "vessel", image: "c".repeat(64) }, [port2]);

  const states: Array<{ face: string; state: string }> = [];
  const acted: Array<{ face: string; verb: string }> = [];
  const switched: string[] = [];
  let seams!: Seams;
  const open = async (o: { idbName: string; face?: string | null } & Seams) => {
    seams = o;
    return {
      ...(await fakeVessel()(o)),
      litFaces: () => [...new Set([face, second])],
      proven: async (at: string, verb: string) => { acted.push({ face: at, verb }); return {}; },
      paintPanel: (at: string, verb: string, args: { state?: string }) => { if (verb === "hand-state") states.push({ face: at, state: args.state! }); },
      activeSurface: () => "s",
      ports: { place: (_surface: string, binding: string) => { switched.push(binding); return { ok: true }; }, close: () => undefined, wake: async () => null },
    };
  };
  const sit = hostOver(idbName, open, { keeper: Promise.resolve(port1) });
  // Each tab's unlock window answers until the tab stands; a test then opens the window its asking tab needs.
  const a = sit({ face, route: null });
  const offA = ceremony(a, []);
  await until("tab A admitted", a.admitted);
  offA();
  const b = sit({ face: second, route: null });
  const offB = ceremony(b, []);
  await until("tab B admitted", b.admitted);
  offB();
  return { a, b, idbName, face, second, acted, switched, states, seams: () => seams };
}

type Tab = Awaited<ReturnType<typeof scene>>["a"];
/** A tab places a port, supplying a live page act to distinguish it from the tab that asked. */
const gesture = (t: Tab, binding = "gesture"): void => t.send({ t: "port:place", surface: "s", binding, msg: { type: "port:open" } });
/** The session a tab's page asks under, as its greeting named it. */
const pageOf = (t: Tab): string => t.all("greeting").at(-1)!.sessionId;

/** A tab's ceremony window: each unlock takes the face's words; each hand ask takes the next of `words`, or stands unanswered. */
function ceremony(t: ReturnType<ReturnType<typeof hostOver>>, words: string[]): () => void {
  let seen = 0;
  const timer = setInterval(() => {
    for (const ask of t.asks().slice(seen)) {
      seen++;
      const said = ask.kind === "hand" ? words.shift() : ROUTE;
      if (said === undefined) continue;
      const channel = new MessageChannel();
      answerAt(channel.port2, said);
      t.send({ t: "ceremony:port", askId: ask.askId, port: channel.port1 });
    }
  }, 10);
  timers.push(timer);
  return () => clearInterval(timer);
}

const hands = (t: Tab) => t.asks().filter((q) => q.kind === "hand");
const turns = (t: Tab): string[] => t.all("status").flatMap((m) => (m.status.wearNext !== undefined ? [m.status.wearNext] : []));
/** A settled rekey's answer, or "standing" while it waits. */
const watch = (p: Promise<unknown>) => { const seen: { value?: unknown } = {}; void p.then((v) => { seen.value = v; }, (e) => { seen.value = e; }); return seen; };

describe("the vessel answers the tab that asked", () => {
  test("WT1 RED a rekey tab B asked raises its ceremony on tab B alone and lands", async () => {
    const s = await scene("rekey");
    gesture(s.a);
    const stop = ceremony(s.b, [ROUTE, "a fresh fire", "a fresh fire"]);
    const out = watch(s.seams().glassRekey(s.face, pageOf(s.b)));
    await until("the rekey answers", () => out.value !== undefined || hands(s.a).length > 0);
    stop();
    expect(hands(s.a), "tab A hears no ask").toEqual([]);
    expect(hands(s.b), "tab B hears all three").toHaveLength(3);
    expect(s.states.at(-1)).toEqual({ face: s.face, state: "landed" });
  });

  test("WT2 RED the asking tab closes while its ask stands: the rekey ends, tab A hears nothing of it, the vessel stands", async () => {
    const s = await scene("closes");
    gesture(s.a);
    const out = watch(s.seams().glassRekey(s.face, pageOf(s.b)));
    await until("tab B's ask stands", () => hands(s.b).length > 0 || hands(s.a).length > 0);
    s.b.send({ t: "page:life", life: "pagehide" });
    await until("the closed tab's rekey ends", () => out.value !== undefined);
    expect(out.value).toMatchObject({ refused: expect.any(String) });
    expect(hands(s.a)).toEqual([]);
    gesture(s.a, "still-standing");
    await until("the vessel stands for tab A", () => s.switched.includes("still-standing"));
  });

  test("WT2b RED the asking tab closes before the vessel's callback: nothing throws and no other tab gets the ask", async () => {
    const s = await scene("gone");
    gesture(s.a);
    const page = pageOf(s.b);
    s.b.send({ t: "page:life", life: "pagehide" });
    gesture(s.a, "after-the-close");
    await until("the close settled", () => s.switched.includes("after-the-close"));
    await new Promise((r) => setTimeout(r, 100));
    const out = watch(s.seams().glassRekey(s.face, page));
    await until("the rekey answers", () => out.value !== undefined || hands(s.a).length > 0);
    expect(out.value).toEqual({ refused: "hand-no-glass" });
    s.seams().glassWear("another-face", s.face, page);
    expect(hands(s.a)).toEqual([]);
    expect(turns(s.a)).toEqual([]);
  });

  test("WT3 RED a wear tab B pressed turns tab B alone", async () => {
    const s = await scene("wear");
    gesture(s.a);
    gesture(s.a, "after-the-gesture");
    await until("tab A's gesture landed", () => s.switched.includes("after-the-gesture"));
    s.seams().glassWear("another-face", s.face, pageOf(s.b));
    await until("tab B turns", () => turns(s.b).length > 0);
    expect(turns(s.a)).toEqual([]);
    expect(turns(s.b)).toEqual(["another-face"]);
  });

  test("WT4 RED a hand act tab B pressed raises its ceremony on tab B alone and lands", async () => {
    const s = await scene("hand");
    gesture(s.a);
    const stop = ceremony(s.b, [ROUTE]);
    s.seams().glassHand({ verb: "retire-wiki", args: { slug: "notes" }, act: "retire-wiki" }, s.face, pageOf(s.b));
    await until("the hand act ends", () => s.states.some((x) => x.state === "landed" || x.state === "refused") || hands(s.a).length > 0);
    stop();
    expect(hands(s.a)).toEqual([]);
    expect(hands(s.b)).toHaveLength(1);
    expect(s.states.at(-1)).toEqual({ face: s.face, state: "landed" });
  });

  test("WT7 RED a hand act a second face pressed names that face, and paints its state in that face's wiki alone — CONTROL: the booted face's act runs under its own", async () => {
    const s = await scene("second", true);
    const stopB = ceremony(s.b, [ROUTE]);
    s.seams().glassHand({ verb: "promote-commit", args: { recipe: "daemon" }, act: "promote-commit" }, s.second, pageOf(s.b));
    await until("the second face's act lands", () => s.states.some((x) => x.state === "landed" || x.state === "refused"));
    stopB();
    expect(s.acted).toEqual([{ face: s.second, verb: "promote-commit" }]);
    expect([...new Set(s.states.map((x) => x.face))], "the booted face's wiki hears nothing").toEqual([s.second]);
    expect([hands(s.a).length, hands(s.b).length]).toEqual([0, 1]);
    const stopA = ceremony(s.a, [ROUTE]);
    s.seams().glassHand({ verb: "promote-commit", args: { recipe: "daemon" }, act: "promote-commit" }, s.face, pageOf(s.a));
    await until("the booted face's act lands", () => s.states.some((x) => x.face === s.face && (x.state === "landed" || x.state === "refused")));
    stopA();
    expect(s.acted[1]).toEqual({ face: s.face, verb: "promote-commit" });
  });

  test("WT5 RED two tabs asking the same thing at once: each gets its own window", async () => {
    const s = await scene("both");
    void s.seams().glassRekey(s.face, pageOf(s.a));
    await until("tab A's window stands", () => hands(s.a).length > 0);
    void s.seams().glassRekey(s.face, pageOf(s.b));
    await until("tab B's window stands beside it", () => hands(s.b).length > 0);
    expect([hands(s.a).length, hands(s.b).length]).toEqual([1, 1]);
  });

  test("WT6 RED an ask no tab pressed refuses by code, whichever tab gestured last", async () => {
    const s = await scene("none");
    gesture(s.a);
    gesture(s.a, "after-the-gesture");
    await until("tab A's gesture landed", () => s.switched.includes("after-the-gesture"));
    const out = watch(s.seams().glassRekey(s.face));
    await until("the rekey answers", () => out.value !== undefined || hands(s.a).length > 0);
    expect(out.value).toEqual({ refused: "hand-no-glass" });
    s.seams().glassWear("another-face", s.face);
    expect(turns(s.a)).toEqual([]);
  });

  /** What a tab's windows asked for, past the ask that let it in. */
  const windows = (t: Tab) => t.asks().filter((q) => q.kind === "ward" || q.kind === "card").map((q) => q.kind);

  test("WT8 RED a password or a card for tab B's act opens on tab B, though tab A lit the vessel", async () => {
    const s = await scene("windows");
    const before = [windows(s.a), windows(s.b)];
    expect(before, "no such window stands yet").toEqual([[], []]);
    void s.seams().askWardRoute("publish face h0", "open", pageOf(s.b)).catch(() => undefined);
    await until("the password window stands", () => windows(s.a).length + windows(s.b).length > 0);
    expect([windows(s.a), windows(s.b)]).toEqual([[], ["ward"]]);
    void s.seams().askNameRoot("publish", "a-prefix", pageOf(s.b)).catch(() => undefined);
    await until("the card window stands", () => windows(s.a).length + windows(s.b).length > 1);
    expect([windows(s.a), windows(s.b)]).toEqual([[], ["ward", "card"]]);
  });

  test("WT9 RED a window for a page that left, or for no page, opens nowhere and refuses by code", async () => {
    const s = await scene("no-window");
    const page = pageOf(s.b);
    s.b.send({ t: "page:life", life: "pagehide" });
    gesture(s.a, "after-the-close");
    await until("the close settled", () => s.switched.includes("after-the-close"));
    const code = (e: unknown): string => (e as { refusal?: string }).refusal ?? String(e);
    for (const at of [page, undefined]) {
      expect(await s.seams().askWardRoute("publish face h0", "open", at).then(() => "opened", code)).toBe("hand-no-glass");
      expect(await s.seams().askNameRoot("publish", "a-prefix", at).then(() => "opened", code)).toBe("hand-no-glass");
    }
    expect([windows(s.a), windows(s.b)]).toEqual([[], []]);
  });
});
