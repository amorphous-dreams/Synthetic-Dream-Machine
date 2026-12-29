/**
 * vessel-host-face-fence — EACH TAB REACHES ITS OWN FACE'S WIKI, AND TURNS ITSELF ALONE
 * (lar:///ha.ka.ba/memory/rulings/a-tab-wears-the-vessel-lights).
 *
 *   FF1 RED a session of a face lit beside the booted one places on the daemon surface under its own face, and its write lands.
 *       CONTROL: the booted face's own tab places under its own.
 *   FF2 RED a sibling's `call` on any surface reaches the door under its own face, and the mirror read and the wiki it opens do too.
 *   FF3 RED `vessel wear` turns the asking tab alone (`wearNext`): the opener ran once, no other tab hears a word, and the other
 *       tab still writes. A face it already wears moves nothing; a face this browser lacks stands no line.
 *   FF4 RED each face's frames, answers and home word reach that face's own tab alone, and a late tab catches up on its own face's.
 *   FF5 RED one ask pressed by two tabs under two faces answers the tab whose face's surface raised it.
 *   FF6 RED a tab that names no face opens under the face a person last chose here, though the vessel booted another.
 *       CONTROL: before any choice it opens under the booted one.
 *   FF7 RED each tab's status names its own face's trail.
 *
 * The vessel the host lights stands in for the real one: its ports keep what each surface's wiki took, and under which face.
 */
import { describe, expect, test } from "vitest";
import { DAEMON_SURFACE_ID } from "@lararium/browser";
import { boundFace, fakeVessel, hostOver, nameFaces, until } from "./vessel-host.rig.js";

type Asked = { type: string; portId: string; askId?: string; kind?: string; records?: Array<{ title: string }> };

type Hooks = { onFrame: (frame: unknown, faces: readonly (string | null)[]) => void; onHome: (face: string | null) => void; onControlResult: (surface: string, result: unknown, faces: readonly (string | null)[]) => void; glassWear: (face: string, pressed: string | null) => void };

/** Two faces, one worn and one lit beside it, over a vessel whose ports keep each placement by surface. */
async function twoLit(label: string) {
  const idbName = `host-fence-${label}-${crypto.randomUUID()}`;
  const worn = await boundFace(idbName), sibling = await boundFace(idbName);
  await nameFaces(idbName, [worn, sibling]);
  const log: string[] = [];
  const written: string[] = [];
  const reached: string[] = [];
  /** Each placement's binding and the face it ran under. */
  const under: string[] = [];
  const reads: string[] = [];
  const shown: string[] = [];
  let hooks!: Hooks;
  const lit = new Set<string>();
  const base = fakeVessel(log);
  const openVessel = async (o: { idbName: string; face?: string | null } & Hooks) => (hooks = o, log.push(`open ${o.face}`), {
    ...(await base(o)),
    mirrorInputs: (surface: string, face?: string | null) => { reads.push(`${surface} ${face}`); return { coreCid: `core of ${face}`, pluginCids: [] }; },
    openWiki: (slug: string, face?: string | null) => { shown.push(`open ${slug} ${face}`); return null; },
    setActiveSurface: (surface: string, face?: string | null) => { shown.push(`show ${surface} ${face}`); },
    litFaces: () => [...(o.face ? [o.face] : []), ...[...lit].filter((f) => f !== o.face)],
    siblingSeals: () => [],
    faceProviders: { lit: async (f: string) => { log.push(`lit ${f}`); lit.add(f); }, drop: async (f: string) => { lit.delete(f); } },
    ports: {
      place: (surface: string, binding: string, msg: Asked, face?: string | null) => {
        under.push(`${binding} ${face}`);
        reached.push(`${surface} ${binding} ${msg.type}${msg.kind ? ` ${msg.kind}` : ""}`);
        for (const record of msg.records ?? []) written.push(`${surface} ${record.title}`);
        return { ok: true };
      },
      close: () => undefined, wake: async () => null,
    },
  });
  const sit = hostOver(idbName, openVessel);
  const a = sit({ face: worn });
  await until("the worn face lit", () => log.includes(`lit ${worn}`));
  const b = sit({ face: sibling });
  await until("the sibling lit", () => log.includes(`lit ${sibling}`) && b.admitted());
  return { a, b, sit, idbName, worn, sibling, log, written, reached, under, reads, shown, hooks: () => hooks };
}

type Tab = Awaited<ReturnType<typeof twoLit>>["a"];
const place = (t: Tab, surface: string, binding: string, msg: Record<string, unknown>): void => t.send({ t: "port:place", surface, binding, msg: { portId: binding, ...msg } });
const write = (title: string) => ({ type: "port:write", records: [{ title, fields: { title, text: "owed" } }] });
const call = (askId: string) => ({ type: "port:ask", askId, kind: "call", subject: "wake", args: {} });
const refusals = (t: Tab, binding: string): string[] => t.all("port:refused").filter((m) => m.binding === binding).map((m) => m.reason);
const answers = (t: Tab, binding: string) => t.all("port-msg").filter((m) => m.binding === binding)
  .map((m) => m.msg as { type: string; askId?: string; status?: string; reason?: string });

const settled = (): Promise<void> => new Promise((r) => setTimeout(r, 150));
const turns = (t: Tab): string[] => t.all("status").flatMap((m) => (m.status.wearNext !== undefined ? [m.status.wearNext] : []));
const opens = (log: readonly string[]): string[] => log.filter((l) => l.startsWith("open "));
const wear = (t: Tab, ordinal: number) => t.call({ t: "verb", argv: ["vessel", "wear", `h${ordinal}`], readFace: "http://127.0.0.1:1" });

describe("each lit face's page reaches its own wiki", () => {
  test("FF1 RED a sibling's placements on the daemon surface run under its own face — CONTROL: the booted tab's run under its own", async () => {
    const s = await twoLit("daemon");
    place(s.b, DAEMON_SURFACE_ID, "sib", { type: "port:open" });
    place(s.b, DAEMON_SURFACE_ID, "sib", write("from the sibling"));
    await until("the sibling's write hears an end", () => refusals(s.b, "sib").length > 0 || s.written.length > 0);
    place(s.a, DAEMON_SURFACE_ID, "own", write("from the worn"));
    await until("the worn tab's write lands", () => s.written.length > 1);
    expect(refusals(s.b, "sib")).toEqual([]);
    expect(s.under).toEqual([`sib ${s.sibling}`, `sib ${s.sibling}`, `own ${s.worn}`]);
  });

  test("FF2 RED a sibling's call, mirror read and opened wiki run under its own face", async () => {
    const s = await twoLit("call");
    for (const [surface, binding] of [[DAEMON_SURFACE_ID, "sib-daemon"], ["notes", "sib-notes"]] as const) {
      place(s.b, surface, binding, call(`ask-${binding}`));
      await until(`the sibling's call on ${surface} hears an end`, () => answers(s.b, binding).length > 0 || s.under.includes(`${binding} ${s.sibling}`));
      expect([answers(s.b, binding), s.reached.at(-1)]).toEqual([[], `${surface} ${binding} port:ask call`]);
    }
    const read = await s.b.call({ t: "read:mirror-inputs", surface: DAEMON_SURFACE_ID });
    expect(read, JSON.stringify(read)).toMatchObject({ ok: true, value: { coreCid: `core of ${s.sibling}` } });
    expect(await s.b.call({ t: "open-wiki", surface: "notes" })).toMatchObject({ ok: true, value: null });
    s.b.send({ t: "set-surface", surface: "herm" });
    await until("the sibling's switch lands", () => s.shown.length > 1);
    expect([s.reads, s.shown]).toEqual([[`${DAEMON_SURFACE_ID} ${s.sibling}`], [`open notes ${s.sibling}`, `show herm ${s.sibling}`]]);
  });
});

describe("a choice turns one tab", () => {
  test("FF3 RED a wear turns the asking tab alone, the vessel stands as it stood, and the other tab still writes", async () => {
    const s = await twoLit("turn");
    await until("each tab's own admission finished speaking", () => [s.a, s.b].every((t) => t.all("status").some((m) => m.status.seedRest !== undefined)));
    const heardB = s.b.heard.length;
    const turned = await wear(s.a, 1);
    expect((turned as { value?: unknown }).value, JSON.stringify(turned)).toEqual({ op: "wear", face: 1 });
    await settled();
    expect([turns(s.a), s.b.heard.slice(heardB), opens(s.log)]).toEqual([[s.sibling], [], [`open ${s.worn}`]]);
    place(s.b, DAEMON_SURFACE_ID, "kept", write("still mine"));
    await until("the other tab's write lands", () => s.under.includes(`kept ${s.sibling}`));
    expect((await wear(s.b, 1) as { value?: unknown }).value).toEqual({ op: "wear", face: 1, already: true });
    expect(turns(s.b)).toEqual([]);
    expect(JSON.stringify(await wear(s.b, 7))).toContain("verb-not-held");
  });

  test("FF6 RED a tab naming no face opens under the last chosen one — CONTROL: before a choice, under the booted one", async () => {
    const s = await twoLit("remembered");
    const named = (t: Tab): string[] => t.all("status").flatMap((m) => (m.status.face !== undefined ? [m.status.face] : []));
    const before = s.sit();
    await until("a fresh tab opens", () => before.admitted());
    expect(named(before)).toEqual([s.worn]);
    await wear(s.a, 1);
    const after = s.sit();
    await until("a later fresh tab opens", () => after.admitted());
    expect(named(after)).toEqual([s.sibling]);
  });
});

describe("each face's words reach its own tab", () => {
  test("FF4 RED frames, answers and the home word reach their own face's tab, and a late tab catches up on its own", async () => {
    const s = await twoLit("words");
    const frame = (html: string) => ({ type: "lar:frame", surface: DAEMON_SURFACE_ID, wikiUri: "lar:///w", cameraId: "lar:story", mountEpoch: 1, sensedRevision: {}, keys: [{ key: "k", rev: 1, html }] });
    const painted = (t: Tab): string[] => t.all("frame").map((m) => (m.frame as unknown as { keys: Array<{ html: string }> }).keys[0]!.html);
    s.hooks().onFrame(frame("a's page"), [s.worn]);
    s.hooks().onFrame(frame("b's page"), [s.sibling]);
    s.hooks().onHome(s.sibling);
    s.hooks().onControlResult(DAEMON_SURFACE_ID, { type: "lar:control-result", eventId: "e", cameraId: "lar:story", mountEpoch: 1, status: "applied" }, [s.sibling]);
    expect([painted(s.a), painted(s.b)]).toEqual([["a's page"], ["b's page"]]);
    expect([s.a.all("home").length, s.b.all("home").length]).toEqual([0, 1]);
    expect([s.a.all("control-result").length, s.b.all("control-result").length]).toEqual([0, 1]);
    const late = s.sit({ face: s.sibling });
    await until("the late tab catches up", () => painted(late).length > 0);
    expect(painted(late)).toEqual(["b's page"]);
  });

  test("FF5 RED one ask pressed under two faces answers the tab whose face raised it", async () => {
    const s = await twoLit("pressed");
    const press = (t: Tab, binding: string): void => place(t, DAEMON_SURFACE_ID, binding, { type: "port:write", records: [{ title: "summon", fields: { title: "summon", verb: "persona-wear", "lares-dispatch": "1", "arg-face": "third" } }] });
    press(s.a, "pa"); press(s.b, "pb");
    await until("both presses reach", () => s.under.length === 2 || refusals(s.b, "pb").length > 0);
    s.hooks().glassWear("third", s.sibling);
    await until("the sibling's tab turns", () => turns(s.b).length > 0);
    expect([turns(s.a), turns(s.b)]).toEqual([[], ["third"]]);
    s.hooks().glassWear("third", s.worn);
    await until("the booted face's tab turns by its own press", () => turns(s.a).length > 0);
  });

  test("FF7 RED each tab's status names its own face's trail", async () => {
    const s = await twoLit("trail");
    const trail = (t: Tab) => t.all("status").flatMap((m) => (m.status.vessel !== undefined ? [m.status.vessel.trailKey] : []));
    expect([trail(s.a), trail(s.b)]).toEqual([["0123456789ab"], [`trail of ${s.sibling}`]]);
  });
});
