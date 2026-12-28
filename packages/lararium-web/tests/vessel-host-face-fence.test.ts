/**
 * vessel-host-face-fence — A TAB WRITES ONLY ITS FACE (lar:///ha.ka.ba/lares/api/pono/session-contract#/rulings).
 *
 *   FF1 RED a session of a lit sibling face places on the daemon surface: `face-not-worn`, and the worn face's wiki holds
 *       nothing of its owed write. A session that wore the face before a wear turned the vessel refuses the same way.
 *       CONTROL: the worn face's own tab places, and its write lands.
 *   FF2 RED a sibling's `call` on any surface answers `face-not-worn` and reaches no door: the call runs in the daemon under
 *       the worn face, whatever wiki the button stands in. A sibling's plain placement on a named wiki still lands.
 *       CONTROL: the worn face's own call reaches the door.
 *   FF3 RED the word that a face got worn reaches that face's sessions alone: a tab wearing another face, the pressing tab
 *       among them, hears no `status{face}` from a wear. CONTROL: the newly worn face's own tab hears it.
 *
 * The vessel the host lights stands in for the real one: its ports keep what each surface's wiki took.
 */
import { describe, expect, test } from "vitest";
import { DAEMON_SURFACE_ID } from "@lararium/browser";
import { boundFace, fakeVessel, hostOver, until } from "./vessel-host.rig.js";

type Asked = { type: string; portId: string; askId?: string; kind?: string; records?: Array<{ title: string }> };

/** Two faces, one worn and one lit beside it, over a vessel whose ports keep each placement by surface. */
async function twoLit(label: string) {
  const idbName = `host-fence-${label}-${crypto.randomUUID()}`;
  const worn = await boundFace(idbName), sibling = await boundFace(idbName);
  const log: string[] = [];
  const written: string[] = [];
  const reached: string[] = [];
  const lit = new Set<string>();
  const base = fakeVessel(log);
  const openVessel = async (o: { idbName: string; face?: string | null }) => ({
    ...(await base(o)),
    litFaces: () => [...(o.face ? [o.face] : []), ...[...lit].filter((f) => f !== o.face)],
    siblingSeals: () => [],
    faceProviders: { lit: async (f: string) => { log.push(`lit ${f}`); lit.add(f); }, drop: async (f: string) => { lit.delete(f); } },
    ports: {
      place: (surface: string, binding: string, msg: Asked) => {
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
  return { a, b, sit, idbName, worn, sibling, log, written, reached };
}

type Tab = Awaited<ReturnType<typeof twoLit>>["a"];
const place = (t: Tab, surface: string, binding: string, msg: Record<string, unknown>): void => t.send({ t: "port:place", surface, binding, msg: { portId: binding, ...msg } });
const write = (title: string) => ({ type: "port:write", records: [{ title, fields: { title, text: "owed" } }] });
const call = (askId: string) => ({ type: "port:ask", askId, kind: "call", subject: "wake", args: {} });
const refusals = (t: Tab, binding: string): string[] => t.all("port:refused").filter((m) => m.binding === binding).map((m) => m.reason);
const answers = (t: Tab, binding: string) => t.all("port-msg").filter((m) => m.binding === binding)
  .map((m) => m.msg as { type: string; askId?: string; status?: string; reason?: string });

describe("the daemon surface takes the worn face's sessions alone", () => {
  test("FF1 RED a sibling's placement on the daemon surface refuses face-not-worn and writes nothing — CONTROL: the worn tab's write lands", async () => {
    const s = await twoLit("daemon");
    place(s.b, DAEMON_SURFACE_ID, "sib", { type: "port:open" });
    place(s.b, DAEMON_SURFACE_ID, "sib", write("from the sibling"));
    await until("the sibling's write hears an end", () => refusals(s.b, "sib").length === 2 || s.written.length > 0);
    place(s.a, DAEMON_SURFACE_ID, "own", { type: "port:open" });
    place(s.a, DAEMON_SURFACE_ID, "own", write("from the worn"));
    await until("the worn tab's write lands", () => s.written.includes(`${DAEMON_SURFACE_ID} from the worn`));
    expect(s.written, "the worn face's wiki holds its own write alone").toEqual([`${DAEMON_SURFACE_ID} from the worn`]);
    expect(refusals(s.b, "sib"), "each placement refuses by code").toEqual(["face-not-worn", "face-not-worn"]);
    expect(s.reached.filter((r) => r.includes(" sib ")), "nothing of the sibling's reaches a port").toEqual([]);

    // THE TAB LEFT BEHIND: a wear turns the vessel to the sibling's face, and the port that wore the face places no more.
    const turned = await s.b.call({ t: "verb", argv: ["vessel", "wear", "h1"], readFace: "http://127.0.0.1:1" });
    expect((turned as { value?: unknown }).value, JSON.stringify(turned)).toMatchObject({ op: "wear", face: 1, held: true });
    place(s.a, DAEMON_SURFACE_ID, "own", write("owed past the wear"));
    await until("the left tab's write hears an end", () => refusals(s.a, "own").length > 0 || s.written.length > 1);
    expect(refusals(s.a, "own")).toEqual(["face-not-worn"]);
    expect(s.written).toEqual([`${DAEMON_SURFACE_ID} from the worn`]);
  });

  test("FF2 RED a sibling's call on any surface answers face-not-worn and reaches no door — CONTROL: the worn tab's call reaches it", async () => {
    const s = await twoLit("call");
    for (const [surface, binding] of [[DAEMON_SURFACE_ID, "sib-daemon"], ["notes", "sib-notes"]] as const) {
      place(s.b, surface, binding, call(`ask-${binding}`));
      await until(`the sibling's call on ${surface} hears an end`, () => answers(s.b, binding).length > 0 || refusals(s.b, binding).length > 0 || s.reached.some((r) => r.includes(` ${binding} `)));
      expect(s.reached.filter((r) => r.includes(` ${binding} `)), "no sibling call reaches a door").toEqual([]);
      expect(answers(s.b, binding), "the call itself answers by code").toEqual([{ type: "port:answer", portId: binding, askId: `ask-${binding}`, status: "refused", reason: "face-not-worn" }]);
    }
    // A named wiki's plain placement stays as it stood: a lit sibling reaches it.
    place(s.b, "notes", "sib-open", { type: "port:open" });
    await until("the sibling's named port placed", () => s.reached.includes("notes sib-open port:open"));

    place(s.a, DAEMON_SURFACE_ID, "own", call("ask-own"));
    await until("the worn tab's call reaches the door", () => s.reached.includes(`${DAEMON_SURFACE_ID} own port:ask call`));
  });
});

describe("a wear tells the face it wore", () => {
  test("FF3 RED a wear sends `status{face}` to the sessions wearing that face alone — CONTROL: that face's own tab hears it", async () => {
    const s = await twoLit("told");
    const third = await boundFace(s.idbName);
    const c = s.sit({ face: third });
    await until("the third face lit", () => s.log.includes(`lit ${third}`) && c.admitted());
    const faces = (t: Tab): string[] => t.all("status").flatMap((m) => (m.status.face !== undefined ? [m.status.face] : []));
    const before = [faces(s.a).length, faces(s.b).length, faces(c).length] as const;
    const turned = await s.a.call({ t: "verb", argv: ["vessel", "wear", "h2"], readFace: "http://127.0.0.1:1" });
    expect((turned as { value?: unknown }).value, JSON.stringify(turned)).toMatchObject({ op: "wear", face: 2, held: true });
    expect(faces(c).slice(before[2]), "CONTROL: the newly worn face's tab hears it").toEqual([third]);
    expect(faces(s.b).slice(before[1]), "a sibling tab hears no face to select").toEqual([]);
    expect(faces(s.a).slice(before[0]), "the pressing tab wears its own face and hears none").toEqual([]);
  });
});
