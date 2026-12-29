/**
 * vessel-host-which-tab — A PAGE SAYS WHICH TAB ASKED (lar:///ha.ka.ba/course/a-page-says-which-tab-asked).
 *
 * A daemon-surface button writes its summon over the pressing tab's own port; the vessel answers that ask on that connection.
 * Each tab here acts by a painted control event first, so a host that answers the tab that last gestured answers the wrong one.
 *
 *   WT1 RED a rekey asked by tab B answers tab B while tab A also holds a session.
 *   WT2 RED the asking tab closes before the answer: its rekey ends, no other tab receives it, and the vessel stands for the
 *       other tab. So does a tab that closes before the vessel's callback for its press arrives.
 *   WT3 RED a wear pressed by tab B turns tab B alone.
 *   WT4 RED a hand act pressed by tab B raises its ceremony on tab B alone.
 *   WT5 RED two tabs holding the same ask at once: the vessel guesses neither and refuses by code; a later press lands.
 *   WT6 RED an ask no tab's port carried refuses `hand-no-glass`, whichever tab gestured last.
 *
 * The vessel the host lights stands in for the real one; the keeper is the page's own worker.
 */
import { afterEach, describe, expect, test } from "vitest";
import { DAEMON_SURFACE_ID } from "@lararium/browser";
import { answerStore, answerRingOf } from "@lararium/mesh/answer-home";
import { OUTCOME_URI_PREFIX, VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { answerAt, boundFace, fakeVessel, hostOver, ROUTE, until } from "./vessel-host.rig.js";

const workers: Worker[] = [];
const timers: Array<ReturnType<typeof setInterval>> = [];
afterEach(() => { for (const t of timers.splice(0)) clearInterval(t); for (const w of workers.splice(0)) w.terminate(); });

type Seams = {
  glassRekey: (pressed: string) => Promise<unknown>;
  glassWear: (face: string, pressed: string) => void;
  glassHand: (ask: { verb: string; args: Record<string, unknown>; act: string }, pressed: string) => void;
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
  const answers = answerStore();
  const acted: Array<{ verb: string; requestedBy?: string; ordinal?: number }> = [];
  const daemon = {
    answers,
    placeVerb: (o: { verb: string; requestId: string; requestedBy?: string; ordinal?: number; args: { state?: string; code?: string } }) => {
      acted.push({ verb: o.verb, ...(o.requestedBy ? { requestedBy: o.requestedBy } : {}), ...(o.ordinal !== undefined ? { ordinal: o.ordinal } : {}) });
      queueMicrotask(() => answerRingOf(answers).put({ tiddler: { title: `${OUTCOME_URI_PREFIX}${o.requestId}`, status: "done", results: JSON.stringify({ [VERB_RESULT_KEY]: { output: {} } }) } }));
    },
  };
  const placed: string[] = [];
  const switched: string[] = [];
  let seams!: Seams;
  const open = async (o: { idbName: string; face?: string | null } & Seams) => {
    seams = o;
    return {
      ...(await fakeVessel()(o)),
      litFaces: () => [...new Set([face, second])],
      daemon,
      paintPanel: (at: string, verb: string, args: { state?: string }) => { if (verb === "hand-state") states.push({ face: at, state: args.state! }); },
      activeSurface: () => "s",
      setActiveSurface: (surface: string) => { switched.push(surface); },
      ports: { place: (_surface: string, binding: string) => { placed.push(binding); return { ok: true }; }, close: () => undefined, wake: async () => null },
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
  return { a, b, idbName, face, second, acted, placed, switched, states, seams: () => seams };
}

type Tab = Awaited<ReturnType<typeof scene>>["a"];
let pressed = 0;
/** The tab turns its surface: the gesture a host once read as "the tab that asked". */
const gesture = (t: Tab): void => t.send({ t: "set-surface", surface: "s" });
/** A daemon-surface `<$button>`: the summon tiddler it writes crosses this tab's own port. */
async function press(s: Awaited<ReturnType<typeof scene>>, t: Tab, verb: string, args: Record<string, string> = {}): Promise<void> {
  const binding = `press-${++pressed}`, title = `lar:///lararium.local.vm/verb/${verb}`;
  const fields = { title, verb, "lares-dispatch": "1", ...Object.fromEntries(Object.entries(args).map(([k, v]) => [`arg-${k}`, v])) };
  t.send({ t: "port:place", surface: DAEMON_SURFACE_ID, binding, msg: { type: "port:write", portId: binding, records: [{ title, fields }] } });
  await until("the press reaches the vessel's port", () => s.placed.includes(binding));
}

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
    await press(s, s.b, "custody-rekey");
    const stop = ceremony(s.b, [ROUTE, "a fresh fire", "a fresh fire"]);
    const out = watch(s.seams().glassRekey(s.face));
    await until("the rekey answers", () => out.value !== undefined || hands(s.a).length > 0);
    stop();
    expect(hands(s.a), "tab A hears no ask").toEqual([]);
    expect(hands(s.b), "tab B hears all three").toHaveLength(3);
    expect(s.states.at(-1)).toEqual({ face: s.face, state: "landed" });
  });

  test("WT2 RED the asking tab closes while its ask stands: the rekey ends, tab A hears nothing of it, the vessel stands", async () => {
    const s = await scene("closes");
    gesture(s.a);
    await press(s, s.b, "custody-rekey");
    const out = watch(s.seams().glassRekey(s.face));
    await until("tab B's ask stands", () => hands(s.b).length > 0 || hands(s.a).length > 0);
    s.b.send({ t: "page:life", life: "pagehide" });
    await until("the closed tab's rekey ends", () => out.value !== undefined);
    expect(out.value).toMatchObject({ refused: expect.any(String) });
    expect(hands(s.a)).toEqual([]);
    s.a.send({ t: "set-surface", surface: "still-standing" });
    await until("the vessel stands for tab A", () => s.switched.includes("still-standing"));
  });

  test("WT2b RED the asking tab closes before the vessel's callback: nothing throws and no other tab gets the ask", async () => {
    const s = await scene("gone");
    gesture(s.a);
    await press(s, s.b, "custody-rekey");
    s.b.send({ t: "page:life", life: "pagehide" });
    s.a.send({ t: "set-surface", surface: "after-the-close" });
    await until("the close settled", () => s.switched.includes("after-the-close"));
    await new Promise((r) => setTimeout(r, 100));
    const out = watch(s.seams().glassRekey(s.face));
    await until("the rekey answers", () => out.value !== undefined || hands(s.a).length > 0);
    expect(out.value).toEqual({ refused: "hand-no-glass" });
    s.seams().glassWear("another-face", s.face);
    expect(hands(s.a)).toEqual([]);
    expect(turns(s.a)).toEqual([]);
  });

  test("WT3 RED a wear tab B pressed turns tab B alone", async () => {
    const s = await scene("wear");
    await press(s, s.b, "persona-wear", { face: "another-face" });
    gesture(s.a);
    s.a.send({ t: "set-surface", surface: "after-the-gesture" });
    await until("tab A's gesture landed", () => s.switched.includes("after-the-gesture"));
    s.seams().glassWear("another-face", s.face);
    await until("tab B turns", () => turns(s.b).length > 0);
    expect(turns(s.a)).toEqual([]);
    expect(turns(s.b)).toEqual(["another-face"]);
  });

  test("WT4 RED a hand act tab B pressed raises its ceremony on tab B alone and lands", async () => {
    const s = await scene("hand");
    gesture(s.a);
    await press(s, s.b, "retire-wiki", { slug: "notes" });
    const stop = ceremony(s.b, [ROUTE]);
    s.seams().glassHand({ verb: "retire-wiki", args: { slug: "notes" }, act: "retire-wiki" }, s.face);
    await until("the hand act ends", () => s.states.some((x) => x.state === "landed" || x.state === "refused") || hands(s.a).length > 0);
    stop();
    expect(hands(s.a)).toEqual([]);
    expect(hands(s.b)).toHaveLength(1);
    expect(s.states.at(-1)).toEqual({ face: s.face, state: "landed" });
  });

  test("WT7 RED a hand act a second face pressed names that face, and paints its state in that face's wiki alone — CONTROL: the booted face's act keeps the glass's own name", async () => {
    const s = await scene("second", true);
    await press(s, s.b, "promote-commit", { recipe: "daemon" });
    const stopB = ceremony(s.b, [ROUTE]);
    s.seams().glassHand({ verb: "promote-commit", args: { recipe: "daemon" }, act: "promote-commit" }, s.second);
    await until("the second face's act lands", () => s.states.some((x) => x.state === "landed" || x.state === "refused"));
    stopB();
    expect(s.acted).toEqual([{ verb: "promote-commit", requestedBy: `0x${s.second}`, ordinal: 1 }]);
    expect([...new Set(s.states.map((x) => x.face))], "the booted face's wiki hears nothing").toEqual([s.second]);
    expect([hands(s.a).length, hands(s.b).length]).toEqual([0, 1]);
    await press(s, s.a, "promote-commit", { recipe: "daemon" });
    const stopA = ceremony(s.a, [ROUTE]);
    s.seams().glassHand({ verb: "promote-commit", args: { recipe: "daemon" }, act: "promote-commit" }, s.face);
    await until("the booted face's act lands", () => s.states.some((x) => x.face === s.face && (x.state === "landed" || x.state === "refused")));
    stopA();
    expect(s.acted[1]).toEqual({ verb: "promote-commit", requestedBy: "glass" });
  });

  test("WT5 RED two tabs holding one ask: neither gets guessed; the next press lands on its own tab", async () => {
    const s = await scene("both");
    await press(s, s.a, "custody-rekey");
    await press(s, s.b, "custody-rekey");
    const out = watch(s.seams().glassRekey(s.face));
    await until("the rekey answers", () => out.value !== undefined || hands(s.a).length + hands(s.b).length > 0);
    expect(out.value).toEqual({ refused: "hand-no-glass" });
    await press(s, s.a, "custody-rekey");
    void s.seams().glassRekey(s.face);
    await until("the later press raises its ask", () => hands(s.a).length + hands(s.b).length > 0);
    expect([hands(s.a).length, hands(s.b).length]).toEqual([1, 0]);
  });

  test("WT6 RED an ask no port carried refuses by code, whichever tab gestured last", async () => {
    const s = await scene("none");
    gesture(s.a);
    s.a.send({ t: "set-surface", surface: "after-the-gesture" });
    await until("tab A's gesture landed", () => s.switched.includes("after-the-gesture"));
    const out = watch(s.seams().glassRekey(s.face));
    await until("the rekey answers", () => out.value !== undefined || hands(s.a).length > 0);
    expect(out.value).toEqual({ refused: "hand-no-glass" });
    s.seams().glassWear("another-face", s.face);
    expect(turns(s.a)).toEqual([]);
  });
});
